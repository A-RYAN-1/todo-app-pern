// What offline clients rely on: creates that can be sent twice, and edits made on an older copy.
// The API tests need a Postgres with the schema applied (DATABASE_URL).
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const request = require("supertest");

process.env.JWT_SECRET = process.env.JWT_SECRET || "t".repeat(40);
process.env.DATABASE_URL =
  process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/todos";

const { createApp } = require("../app");
const { mergeEdit } = require("../merge");
const pool = require("../connect_server_and_database");

const app = createApp({ authLimit: 1000 });
const suffix = Date.now().toString(36);
const names = [`off_a_${suffix}`, `off_b_${suffix}`];
const PASSWORD = "correct-horse-1";

const BASE = {
  description: "pay rent",
  due_date: "2026-12-20",
  priority: "Low",
  category: "Home",
  completed: false,
  recurrence: null,
};

async function signup(username) {
  await request(app).post("/register").send({ username, password: PASSWORD }).expect(201);
  const res = await request(app).post("/login").send({ username, password: PASSWORD }).expect(200);
  return res.body.token;
}
const create = (token, body) => request(app).post("/todos").set("Authorization", token).send(body);
const edit = (token, id, body) =>
  request(app).put(`/todos/${id}`).set("Authorization", token).send(body);
const list = async (token) =>
  (await request(app).get("/todos").set("Authorization", token).expect(200)).body;

let a;
let b;
test.before(async () => {
  a = await signup(names[0]);
  b = await signup(names[1]);
});

test.after(async () => {
  await pool.query(
    "DELETE FROM todo WHERE user_id IN (SELECT user_id FROM users WHERE username = ANY($1))",
    [names]
  );
  await pool.query("DELETE FROM users WHERE username = ANY($1)", [names]);
  await pool.end();
});

test("merge keeps the other side's change to a field this edit left alone", () => {
  const { merged, replaced } = mergeEdit({
    base: BASE,
    current: { ...BASE, description: "pay rent and water" },
    sent: { ...BASE, completed: true },
  });
  assert.equal(merged.description, "pay rent and water");
  assert.equal(merged.completed, true);
  assert.deepEqual(replaced, {});
});

test("merge takes this edit and reports what it overwrote when both changed one field", () => {
  const { merged, replaced } = mergeEdit({
    base: BASE,
    current: { ...BASE, description: "theirs", priority: "High" },
    sent: { ...BASE, description: "mine" },
  });
  assert.equal(merged.description, "mine");
  assert.equal(merged.priority, "High");
  assert.deepEqual(replaced, { description: "theirs" });
});

test("merge drops a repeat when the other side removed the due date", () => {
  const { merged } = mergeEdit({
    base: BASE,
    current: { ...BASE, due_date: null },
    sent: { ...BASE, recurrence: "weekly" },
  });
  assert.equal(merged.due_date, null);
  assert.equal(merged.recurrence, null);
});

test("a create sent twice, or twice at once, makes one todo", async () => {
  const client_id = crypto.randomUUID();
  const first = await create(a, { ...BASE, client_id }).expect(201);
  const again = await create(a, { ...BASE, client_id }).expect(200);
  assert.equal(again.body.todo_id, first.body.todo_id);

  const other = crypto.randomUUID();
  const both = await Promise.all([1, 2].map(() => create(a, { ...BASE, client_id: other })));
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 201]);
  assert.equal((await list(a)).filter((t) => t.client_id === other).length, 1);

  // The id belongs to one user: someone else sending it gets a todo of their own.
  const foreign = await create(b, { ...BASE, client_id }).expect(201);
  assert.notEqual(foreign.body.todo_id, first.body.todo_id);
});

test("client_id must be a UUID and stays optional", async () => {
  await create(a, { ...BASE, client_id: "abc" }).expect(400);
  await create(a, { ...BASE, client_id: 5 }).expect(400);
  await create(a, BASE).expect(201);
  await create(a, BASE).expect(201);
});

test("ticking from an old copy keeps a newer text", async () => {
  const { todo_id } = (await create(a, BASE).expect(201)).body;
  await edit(a, todo_id, { ...BASE, description: "pay rent today" }).expect(200);
  const res = await edit(a, todo_id, { ...BASE, completed: true, base: BASE }).expect(200);
  assert.equal(res.body.description, "pay rent today");
  assert.equal(res.body.completed, true);
  assert.equal(res.body.replaced, undefined);
});

test("two edits of one field: the later one wins and is told what it replaced, once", async () => {
  const { todo_id } = (await create(a, BASE).expect(201)).body;
  await edit(a, todo_id, { ...BASE, description: "from the laptop" }).expect(200);
  const mine = { ...BASE, description: "from the phone", base: BASE };
  const res = await edit(a, todo_id, mine).expect(200);
  assert.equal(res.body.description, "from the phone");
  assert.deepEqual(res.body.replaced, { description: "from the laptop" });
  // The same request again (the first answer was lost) is not a conflict with itself.
  const retry = await edit(a, todo_id, mine).expect(200);
  assert.equal(retry.body.replaced, undefined);
});

test("ticking a repeating todo twice from the same copy creates one next todo", async () => {
  const daily = { ...BASE, description: `daily ${suffix}`, recurrence: "daily" };
  const { todo_id } = (await create(a, daily).expect(201)).body;
  const tick = { ...daily, completed: true, base: daily };
  assert.ok((await edit(a, todo_id, tick).expect(200)).body.next);
  assert.equal((await edit(a, todo_id, tick).expect(200)).body.next, undefined);
  assert.equal((await list(a)).filter((t) => t.description === daily.description).length, 2);
});

test("a bad base is refused and changes nothing", async () => {
  const { todo_id } = (await create(a, BASE).expect(201)).body;
  await edit(a, todo_id, { ...BASE, completed: true, base: {} }).expect(400);
  await edit(a, todo_id, { ...BASE, completed: true, base: null }).expect(400);
  assert.equal((await list(a)).find((t) => t.todo_id === todo_id).completed, false);
});
