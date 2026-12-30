// "Done" and "Tomorrow" on a reminder. The notification carries one signed token per button, so the
// service worker can act with no session. Both share one nonce: a reminder can be acted on once.
const crypto = require("crypto");
const { spawnNext } = require("./spawn");

const LIFE_MS = 48 * 3600 * 1000;
const ACTIONS = ["done", "tomorrow"];

// A key of its own, so a sign-in token can never pass for an action or the other way round.
const keyFrom = (secret) => crypto.createHmac("sha256", secret).update("push-action").digest();
const mac = (secret, body) =>
  crypto.createHmac("sha256", keyFrom(secret)).update(body).digest("base64url");

function actionTokens(secret, { userId, taskId, timeZone }, now = Date.now()) {
  const nonce = crypto.randomBytes(12).toString("base64url");
  return Object.fromEntries(
    ACTIONS.map((action) => {
      const claims = { n: nonce, u: userId, t: taskId, a: action, z: timeZone, x: now + LIFE_MS };
      const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
      return [action, `${body}.${mac(secret, body)}`];
    })
  );
}

// The claims of a genuine, unexpired token, or null.
function readToken(secret, token, now = Date.now()) {
  const [body, given, extra] = String(token || "").split(".");
  if (!body || !given || extra !== undefined) return null;
  const expected = Buffer.from(mac(secret, body));
  const actual = Buffer.from(given);
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  const claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  return claims.x > now ? claims : null;
}

// Returns false when the reminder was already acted on.
async function applyAction(pool, claims) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const first = await client.query(
      "INSERT INTO push_action_used (nonce) VALUES ($1) ON CONFLICT DO NOTHING",
      [claims.n]
    );
    if (first.rowCount === 0) {
      await client.query("ROLLBACK");
      return false;
    }
    const mine = "todo_id = $1 AND user_id = $2 AND list_id IS NULL AND NOT completed";
    if (claims.a === "done") {
      const done = await client.query(
        `UPDATE todo SET completed = TRUE WHERE ${mine}
         RETURNING description, to_char(due_date, 'YYYY-MM-DD') AS due_date, priority, category, recurrence`,
        [claims.t, claims.u]
      );
      if (done.rows[0]?.recurrence) await spawnNext(client, claims.u, done.rows[0]);
    } else {
      await client.query(
        `UPDATE todo SET due_date = (now() AT TIME ZONE $3)::date + 1 WHERE ${mine}`,
        [claims.t, claims.u, claims.z]
      );
    }
    await client.query("COMMIT");
    return true;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { actionTokens, readToken, applyAction };
