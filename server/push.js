// Web push reminders: each device opts in, a scheduled call to /push/run sends what is due.
const crypto = require("crypto");
const express = require("express");
const webpush = require("web-push");
const { actionTokens, readToken, applyAction } = require("./pushActions");

const MAX_DEVICES = 10;
// Local hour from which a day's reminders go out, so nobody is woken at midnight.
const FROM_HOUR = 8;
// An overdue task is repeated for a week, then left alone.
const OVERDUE_DAYS = 7;
const PER_DEVICE = 5;

// The server posts to whatever address a browser hands over, so only the real push services are taken.
const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)$/;
const BASE64URL = /^[A-Za-z0-9_-]{10,200}$/;

function validateSubscription(body) {
  const { endpoint, keys, timeZone } = body || {};
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    return { error: "A push endpoint is required" };
  }
  if (url.protocol !== "https:" || !PUSH_HOSTS.test(url.hostname) || endpoint.length > 1000) {
    return { error: "This push service is not supported" };
  }
  if (!BASE64URL.test(keys?.p256dh || "") || !BASE64URL.test(keys?.auth || "")) {
    return { error: "The subscription keys are missing or malformed" };
  }
  try {
    if (typeof timeZone !== "string") throw new Error("missing");
    new Intl.DateTimeFormat("en", { timeZone });
  } catch {
    return { error: "A valid time zone is required" };
  }
  return { value: { endpoint, p256dh: keys.p256dh, auth: keys.auth, timeZone } };
}

// null when no VAPID keys are set: the routes then answer 503 and the app hides the option.
function createSender({ publicKey, privateKey, subject }) {
  if (!publicKey || !privateKey) return null;
  const options = { vapidDetails: { subject, publicKey, privateKey }, TTL: 12 * 3600 };
  return {
    publicKey,
    send: (subscription, payload) =>
      webpush.sendNotification(subscription, JSON.stringify(payload), options),
  };
}

const sameSecret = (given, expected) => {
  const digest = (value) => crypto.createHash("sha256").update(value).digest();
  return crypto.timingSafeEqual(digest(given), digest(expected));
};

// One message to every device of one person, sent now. A failure never fails the request behind it.
async function notify({ pool, sender, logger }, userId, payload) {
  if (!sender) return;
  try {
    const devices = await pool.query(
      "SELECT subscription_id, endpoint, p256dh, auth FROM push_subscription WHERE user_id = $1",
      [userId]
    );
    await Promise.all(
      devices.rows.map(async (d) => {
        try {
          await sender.send(
            { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
            payload
          );
        } catch (err) {
          if (err.statusCode !== 404 && err.statusCode !== 410) throw err;
          await pool.query("DELETE FROM push_subscription WHERE subscription_id = $1", [
            d.subscription_id,
          ]);
        }
      })
    );
  } catch (err) {
    logger.warn("push failed", { status: err.statusCode, error: err.message });
  }
}

function pushRouter(deps) {
  const { pool, authenticate, fail, serverError, sender, cronSecret, logger, secret } = deps;
  const router = express.Router();
  const off = (res) => fail(res, 503, "Reminders on this device are not available");

  router.get("/push/key", authenticate, (req, res) =>
    sender ? res.json({ publicKey: sender.publicKey }) : off(res)
  );

  router.post("/push/subscriptions", authenticate, async (req, res) => {
    if (!sender) return off(res);
    const { error, value } = validateSubscription(req.body);
    if (error) return fail(res, 400, error);
    try {
      // A browser has one endpoint; whoever turned it on last gets its reminders.
      await pool.query(
        `INSERT INTO push_subscription (user_id, endpoint, p256dh, auth, time_zone)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (endpoint) DO UPDATE
           SET user_id = $1, p256dh = $3, auth = $4, time_zone = $5, created_at = now()`,
        [req.user.id, value.endpoint, value.p256dh, value.auth, value.timeZone]
      );
      await pool.query(
        `DELETE FROM push_subscription WHERE user_id = $1 AND subscription_id NOT IN
           (SELECT subscription_id FROM push_subscription WHERE user_id = $1
             ORDER BY created_at DESC, subscription_id DESC LIMIT $2)`,
        [req.user.id, MAX_DEVICES]
      );
      res.status(201).json({ saved: true });
    } catch (err) {
      return serverError(req, res, err, "subscribe failed");
    }
  });

  router.delete("/push/subscriptions", authenticate, async (req, res) => {
    try {
      await pool.query("DELETE FROM push_subscription WHERE user_id = $1 AND endpoint = $2", [
        req.user.id,
        String(req.body?.endpoint || ""),
      ]);
      res.json({ removed: true });
    } catch (err) {
      return serverError(req, res, err, "unsubscribe failed");
    }
  });

  // A button on a reminder. No session: the signed token says who, which task and what to do.
  router.post("/push/act", async (req, res) => {
    const claims = readToken(secret, req.body?.token);
    if (!claims) return fail(res, 401, "This reminder is no longer valid");
    try {
      if (!(await applyAction(pool, claims))) {
        return fail(res, 409, "This reminder was already used");
      }
      res.json({ done: claims.a });
    } catch (err) {
      return serverError(req, res, err, "push action failed");
    }
  });

  // Called by the scheduler. One push per task, device and day; safe to call any number of times.
  router.post("/push/run", async (req, res) => {
    if (!sender || !cronSecret) return off(res);
    const given = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!sameSecret(given, cronSecret)) return fail(res, 401, "Access denied");
    const done = { sent: 0, removed: 0, failed: 0 };
    try {
      const due = await pool.query(
        `SELECT * FROM (
           SELECT s.subscription_id, s.endpoint, s.p256dh, s.auth, t.todo_id, t.description,
                  s.user_id, s.time_zone,
                  to_char(local.day, 'YYYY-MM-DD') AS day, t.due_date < local.day AS overdue,
                  row_number() OVER (PARTITION BY s.subscription_id ORDER BY t.due_date DESC, t.todo_id) AS n
             FROM push_subscription s
            CROSS JOIN LATERAL (SELECT (now() AT TIME ZONE s.time_zone)::date AS day,
                   extract(hour FROM now() AT TIME ZONE s.time_zone) AS hour) local
             JOIN todo t ON t.user_id = s.user_id AND t.list_id IS NULL AND NOT t.completed
              AND t.due_date BETWEEN local.day - $1::int AND local.day
            WHERE local.hour >= $2
              AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.subscription_id = s.subscription_id
                    AND p.todo_id = t.todo_id AND p.day = local.day)
         ) due WHERE n <= $3
         ORDER BY subscription_id, n`,
        [OVERDUE_DAYS, FROM_HOUR, PER_DEVICE]
      );
      const gone = new Set();
      for (const row of due.rows) {
        if (gone.has(row.subscription_id)) continue;
        const key = [row.subscription_id, row.todo_id, row.day];
        // Claimed before sending, so two runs at once cannot both send it.
        const claim = await pool.query(
          "INSERT INTO push_sent (subscription_id, todo_id, day) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
          key
        );
        if (claim.rowCount === 0) continue;
        try {
          await sender.send(
            { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
            {
              title: row.overdue ? "Overdue task" : "Due today",
              body: row.description,
              taskId: row.todo_id,
              actions: actionTokens(secret, {
                userId: row.user_id,
                taskId: row.todo_id,
                timeZone: row.time_zone,
              }),
            }
          );
          done.sent += 1;
        } catch (err) {
          if (err.statusCode === 404 || err.statusCode === 410) {
            gone.add(row.subscription_id);
            await pool.query("DELETE FROM push_subscription WHERE subscription_id = $1", [
              row.subscription_id,
            ]);
            done.removed += 1;
          } else {
            await pool.query(
              "DELETE FROM push_sent WHERE subscription_id = $1 AND todo_id = $2 AND day = $3",
              key
            );
            done.failed += 1;
            logger.warn("push failed", { id: req.id, status: err.statusCode });
          }
        }
      }
      res.json(done);
    } catch (err) {
      return serverError(req, res, err, "push run failed");
    }
  });

  return router;
}

module.exports = { pushRouter, createSender, validateSubscription, notify };
