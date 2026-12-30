// Needs the same Postgres as api.test.js. The push service is replaced by a function.
const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.JWT_SECRET = process.env.JWT_SECRET || "t".repeat(40);
process.env.DATABASE_URL =
  process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/todos";

const { createApp } = require("../app");
const pool = require("../connect_server_and_database");
const { validateSubscription } = require("../push");
const { actionTokens } = require("../pushActions");

const sent = [];
let answer = null;
const sender = {
  publicKey: "public-key",
  send: async (subscription, payload) => {
    if (answer) throw Object.assign(new Error("push service"), { statusCode: answer });
    sent.push({ endpoint: subscription.endpoint, ...payload });
  },
};
const app = createApp({ authLimit: 1000, sender, cronSecret: "cron-secret" });
const name = `push_${Date.now().toString(36)}`;
const endpoint = `https://fcm.googleapis.com/fcm/send/${name}`;
// Etc zones are named backwards: "Etc/GMT+5" is five hours behind UTC.
const noonZone = () => {
  const behind = new Date().getUTCHours() - 12;
  return `Etc/GMT${behind < 0 ? "-" : "+"}${Math.abs(behind)}`;
};
const subscription = {
  endpoint,
  keys: { p256dh: "p".repeat(80), auth: "a".repeat(22) },
  // A zone where it is about noon now, whenever the test runs.
  timeZone: noonZone(),
};
const dayIn = (timeZone, shift = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone }).format(Date.now() + shift * 86400000);

test.after(async () => {
  await pool.query(
    "DELETE FROM todo WHERE user_id IN (SELECT user_id FROM users WHERE username = $1)",
    [name]
  );
  await pool.query("DELETE FROM users WHERE username = $1", [name]);
  await pool.end();
});

test("only real push services and complete subscriptions are accepted", () => {
  assert.ok(validateSubscription(subscription).value);
  for (const bad of [
    "http://fcm.googleapis.com/x",
    "https://localhost/x",
    "https://169.254.169.254/latest",
    "https://fcm.googleapis.com.evil.example/x",
  ]) {
    assert.ok(validateSubscription({ ...subscription, endpoint: bad }).error, bad);
  }
  assert.ok(validateSubscription({ ...subscription, keys: {} }).error);
  assert.ok(validateSubscription({ ...subscription, timeZone: "Mars/Base" }).error);
});

test("a due task is pushed once a day, and a dead subscription is removed", async () => {
  const run = () =>
    request(app).post("/push/run").set("Authorization", "Bearer cron-secret").expect(200);
  const password = "correct-horse-1";
  await request(app).post("/register").send({ username: name, password }).expect(201);
  const login = await request(app).post("/login").send({ username: name, password }).expect(200);
  const as = (req) => req.set("Authorization", login.body.token);

  await request(app).post("/push/subscriptions").send(subscription).expect(401);
  await as(request(app).post("/push/subscriptions")).send(subscription).expect(201);
  await as(request(app).post("/push/subscriptions")).send(subscription).expect(201);

  const zone = subscription.timeZone;
  for (const [description, shift, completed] of [
    ["today", 0, false],
    ["old", -3, false],
    ["ancient", -30, false],
    ["tomorrow", 1, false],
    ["done", 0, true],
  ]) {
    await as(request(app).post("/todos"))
      .send({ description, due_date: dayIn(zone, shift), completed })
      .expect(201);
  }

  await request(app).post("/push/run").expect(401);
  await request(app).post("/push/run").set("Authorization", "Bearer wrong").expect(401);

  answer = 500;
  assert.equal((await run()).body.failed, 2);
  answer = null;
  assert.deepEqual((await run()).body, { sent: 2, removed: 0, failed: 0 });
  assert.deepEqual(
    sent.map((p) => [p.title, p.body]),
    [
      ["Due today", "today"],
      ["Overdue task", "old"],
    ]
  );
  assert.equal((await run()).body.sent, 0);

  await as(request(app).post("/todos"))
    .send({ description: "late addition", due_date: dayIn(zone) })
    .expect(201);
  answer = 410;
  assert.equal((await run()).body.removed, 1);
  const left = await pool.query("SELECT 1 FROM push_subscription WHERE endpoint = $1", [endpoint]);
  assert.equal(left.rowCount, 0);
});

test("turning it off removes only the caller's own device", async () => {
  const login = await request(app)
    .post("/login")
    .send({ username: name, password: "correct-horse-1" })
    .expect(200);
  const as = (req) => req.set("Authorization", login.body.token);
  await as(request(app).post("/push/subscriptions")).send(subscription).expect(201);
  await as(request(app).delete("/push/subscriptions")).send({ endpoint }).expect(200);
  const left = await pool.query("SELECT 1 FROM push_subscription WHERE endpoint = $1", [endpoint]);
  assert.equal(left.rowCount, 0);
});

test("a reminder's buttons work without signing in, once", async () => {
  const user = await pool.query("SELECT user_id FROM users WHERE username = $1", [name]);
  const id = user.rows[0].user_id;
  const day = dayIn(subscription.timeZone);
  const add = async (description, recurrence) =>
    (
      await pool.query(
        `INSERT INTO todo (user_id, description, due_date, priority, category, completed, recurrence, position)
         VALUES ($1, $2, $3, 'Medium', 'Personal', FALSE, $4, 1) RETURNING todo_id`,
        [id, description, day, recurrence]
      )
    ).rows[0].todo_id;
  const water = await add("water the plants", "daily");
  const bill = await add("pay the bill", null);
  const token = (taskId) =>
    actionTokens(process.env.JWT_SECRET, { userId: id, taskId, timeZone: subscription.timeZone });
  const act = (value) => request(app).post("/push/act").send({ token: value });

  const first = token(water);
  await act(first.done).expect(200);
  await act(first.done).expect(409);
  await act(first.tomorrow).expect(409);
  await act(`${first.done}x`).expect(401);
  const copies = await pool.query(
    "SELECT completed FROM todo WHERE user_id = $1 AND description = 'water the plants' ORDER BY todo_id",
    [id]
  );
  assert.deepEqual(
    copies.rows.map((r) => r.completed),
    [true, false]
  );

  await act(token(bill).tomorrow).expect(200);
  const moved = await pool.query("SELECT due_date FROM todo WHERE todo_id = $1", [bill]);
  assert.equal(moved.rows[0].due_date, dayIn(subscription.timeZone, 1));
});
