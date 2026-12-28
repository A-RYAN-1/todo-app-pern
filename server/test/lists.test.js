// Shared lists against a real Postgres (DATABASE_URL, schema applied): roles, invitations,
// revocation and the wall between shared and personal todos.
const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.JWT_SECRET = process.env.JWT_SECRET || "t".repeat(40);
process.env.DATABASE_URL =
  process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/todos";

const { createApp } = require("../app");
const pool = require("../connect_server_and_database");

const sent = [];
const sender = { publicKey: "public-key", send: async (_, payload) => sent.push(payload) };
const app = createApp({ authLimit: 1000, sender });
const suffix = Date.now().toString(36);
const names = {
  owner: `own_${suffix}`,
  editor: `edi_${suffix}`,
  viewer: `vie_${suffix}`,
  other: `oth_${suffix}`,
};
const PASSWORD = "correct-horse-1";
const tokens = {};
const ids = {};

const as = (who) => ({ Authorization: `Bearer ${tokens[who]}` });

async function signup(who) {
  const username = names[who];
  const reg = await request(app)
    .post("/register")
    .send({ username, password: PASSWORD })
    .expect(201);
  ids[who] = reg.body.user_id;
  const res = await request(app).post("/login").send({ username, password: PASSWORD }).expect(200);
  tokens[who] = res.body.token;
}

async function newList(name = "Flat") {
  const res = await request(app).post("/lists").set(as("owner")).send({ name }).expect(201);
  return res.body.list_id;
}

const share = (listId, who, role) =>
  request(app)
    .post(`/lists/${listId}/members`)
    .set(as("owner"))
    .send({ username: names[who], role });

test.before(async () => {
  for (const who of Object.keys(names)) await signup(who);
});

test.after(async () => {
  const users = "(SELECT user_id FROM users WHERE username = ANY($1))";
  const params = [Object.values(names)];
  await pool.query(`DELETE FROM todo_list WHERE owner_id IN ${users}`, params);
  await pool.query(`DELETE FROM todo_list_member WHERE user_id IN ${users}`, params);
  await pool.query(`DELETE FROM todo WHERE user_id IN ${users}`, params);
  await pool.query("DELETE FROM users WHERE username = ANY($1)", params);
  await pool.end();
});

test("creating a list needs a name and a login, and the owner sees it with the owner role", async () => {
  await request(app).post("/lists").send({ name: "x" }).expect(401);
  await request(app).post("/lists").set(as("owner")).send({ name: "  " }).expect(400);
  await request(app)
    .post("/lists")
    .set(as("owner"))
    .send({ name: "x".repeat(51) })
    .expect(400);
  const listId = await newList("Holiday");
  const lists = await request(app).get("/lists").set(as("owner")).expect(200);
  const mine = lists.body.find((l) => l.list_id === listId);
  assert.equal(mine.role, "owner");
  assert.equal(mine.name, "Holiday");
  assert.equal(mine.open_count, 0);
});

test("a user never sees a list they were not invited to, on any route", async () => {
  const listId = await newList("Private");
  const todo = await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("owner"))
    .send({ description: "secret" })
    .expect(201);
  const base = `/lists/${listId}`;
  await request(app).get(base).set(as("other")).expect(404);
  await request(app).delete(base).set(as("other")).expect(404);
  await request(app).post(`${base}/todos`).set(as("other")).send({ description: "x" }).expect(404);
  await request(app)
    .put(`${base}/todos/${todo.body.todo_id}`)
    .set(as("other"))
    .send({ description: "x" })
    .expect(404);
  await request(app).delete(`${base}/todos/${todo.body.todo_id}`).set(as("other")).expect(404);
  await request(app)
    .post(`${base}/members`)
    .set(as("other"))
    .send({ username: names.other, role: "editor" })
    .expect(404);
  const lists = await request(app).get("/lists").set(as("other")).expect(200);
  assert.ok(!lists.body.some((l) => l.list_id === listId));
  await request(app).get("/lists/999999999").set(as("owner")).expect(404);
  await request(app).get("/lists/abc").set(as("owner")).expect(400);
});

test("inviting: unknown username, yourself, a bad role and a repeat are refused", async () => {
  const listId = await newList();
  await share(listId, "editor", "editor").expect(201);
  const unknown = await request(app)
    .post(`/lists/${listId}/members`)
    .set(as("owner"))
    .send({ username: `nobody_${suffix}`, role: "viewer" })
    .expect(404);
  assert.match(unknown.body.error, /No account/);
  await share(listId, "owner", "editor").expect(400);
  await share(listId, "viewer", "admin").expect(400);
  await share(listId, "editor", "viewer").expect(409);
});

test("only the owner manages members and the list itself", async () => {
  const listId = await newList();
  await share(listId, "editor", "editor").expect(201);
  await share(listId, "viewer", "viewer").expect(201);
  for (const who of ["editor", "viewer"]) {
    await request(app)
      .post(`/lists/${listId}/members`)
      .set(as(who))
      .send({ username: names.other, role: "viewer" })
      .expect(403);
    await request(app)
      .patch(`/lists/${listId}/members/${ids.viewer}`)
      .set(as(who))
      .send({ role: "editor" })
      .expect(403);
    await request(app)
      .delete(`/lists/${listId}/members/${ids.viewer === ids[who] ? ids.editor : ids.viewer}`)
      .set(as(who))
      .expect(403);
    await request(app).delete(`/lists/${listId}`).set(as(who)).expect(403);
  }
});

test("a viewer reads but cannot add, change or delete (403)", async () => {
  const listId = await newList();
  await share(listId, "viewer", "viewer").expect(201);
  const todo = await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("owner"))
    .send({ description: "buy milk" })
    .expect(201);
  const detail = await request(app).get(`/lists/${listId}`).set(as("viewer")).expect(200);
  assert.equal(detail.body.role, "viewer");
  assert.equal(detail.body.todos.length, 1);
  assert.equal(detail.body.todos[0].created_by, names.owner);
  await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("viewer"))
    .send({ description: "x" })
    .expect(403);
  await request(app)
    .put(`/lists/${listId}/todos/${todo.body.todo_id}`)
    .set(as("viewer"))
    .send({ description: "x", completed: true })
    .expect(403);
  await request(app)
    .delete(`/lists/${listId}/todos/${todo.body.todo_id}`)
    .set(as("viewer"))
    .expect(403);
  const after = await request(app).get(`/lists/${listId}`).set(as("owner")).expect(200);
  assert.equal(after.body.todos[0].description, "buy milk");
  assert.equal(after.body.todos[0].completed, false);
});

test("an editor adds, ticks, edits and deletes; the todo remembers who created it", async () => {
  const listId = await newList();
  await share(listId, "editor", "editor").expect(201);
  const created = await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("editor"))
    .send({ description: "book table", priority: "High", due_date: "2026-12-24" })
    .expect(201);
  assert.equal(created.body.created_by, names.editor);
  assert.equal(created.body.due_date, "2026-12-24");
  const ticked = await request(app)
    .put(`/lists/${listId}/todos/${created.body.todo_id}`)
    .set(as("owner"))
    .send({ description: "book table", priority: "High", due_date: "2026-12-24", completed: true })
    .expect(200);
  assert.equal(ticked.body.completed, true);
  assert.equal(ticked.body.created_by, names.editor);
  await request(app)
    .put(`/lists/${listId}/todos/${created.body.todo_id}`)
    .set(as("editor"))
    .send({ description: "" })
    .expect(400);
  await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("editor"))
    .send({ description: "x", due_date: "2026-12-24", recurrence: "weekly" })
    .expect(400);
  await request(app)
    .delete(`/lists/${listId}/todos/${created.body.todo_id}`)
    .set(as("editor"))
    .expect(200);
  await request(app)
    .delete(`/lists/${listId}/todos/${created.body.todo_id}`)
    .set(as("editor"))
    .expect(404);
});

test("a todo is reachable only through its own list", async () => {
  const a = await newList("A");
  const b = await newList("B");
  const inB = await request(app)
    .post(`/lists/${b}/todos`)
    .set(as("owner"))
    .send({ description: "in b" })
    .expect(201);
  await request(app)
    .put(`/lists/${a}/todos/${inB.body.todo_id}`)
    .set(as("owner"))
    .send({ description: "moved" })
    .expect(404);
  await request(app).delete(`/lists/${a}/todos/${inB.body.todo_id}`).set(as("owner")).expect(404);
});

test("changing a role takes effect at once, both ways", async () => {
  const listId = await newList();
  await share(listId, "viewer", "viewer").expect(201);
  await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("viewer"))
    .send({ description: "x" })
    .expect(403);
  await request(app)
    .patch(`/lists/${listId}/members/${ids.viewer}`)
    .set(as("owner"))
    .send({ role: "editor" })
    .expect(200);
  await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("viewer"))
    .send({ description: "x" })
    .expect(201);
  await request(app)
    .patch(`/lists/${listId}/members/${ids.viewer}`)
    .set(as("owner"))
    .send({ role: "viewer" })
    .expect(200);
  await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("viewer"))
    .send({ description: "y" })
    .expect(403);
  await request(app)
    .patch(`/lists/${listId}/members/${ids.viewer}`)
    .set(as("owner"))
    .send({ role: "owner" })
    .expect(400);
  await request(app)
    .patch(`/lists/${listId}/members/${ids.other}`)
    .set(as("owner"))
    .send({ role: "viewer" })
    .expect(404);
});

test("removing a member revokes access at once; a member can leave on their own", async () => {
  const listId = await newList();
  await share(listId, "editor", "editor").expect(201);
  await share(listId, "viewer", "viewer").expect(201);
  await request(app).get(`/lists/${listId}`).set(as("editor")).expect(200);
  await request(app).delete(`/lists/${listId}/members/${ids.editor}`).set(as("owner")).expect(200);
  await request(app).get(`/lists/${listId}`).set(as("editor")).expect(404);
  await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("editor"))
    .send({ description: "x" })
    .expect(404);
  const gone = await request(app).get("/lists").set(as("editor")).expect(200);
  assert.ok(!gone.body.some((l) => l.list_id === listId));
  await request(app).delete(`/lists/${listId}/members/${ids.viewer}`).set(as("viewer")).expect(200);
  await request(app).get(`/lists/${listId}`).set(as("viewer")).expect(404);
  await request(app).delete(`/lists/${listId}/members/${ids.viewer}`).set(as("owner")).expect(404);
});

test("the invited see the list with their role, and the detail lists the owner and members", async () => {
  const listId = await newList("Trip");
  await share(listId, "editor", "editor").expect(201);
  await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("owner"))
    .send({ description: "tickets" })
    .expect(201);
  const lists = await request(app).get("/lists").set(as("editor")).expect(200);
  const seen = lists.body.find((l) => l.list_id === listId);
  assert.equal(seen.role, "editor");
  assert.equal(seen.owner, names.owner);
  assert.equal(seen.open_count, 1);
  const detail = await request(app).get(`/lists/${listId}`).set(as("editor")).expect(200);
  assert.deepEqual(
    detail.body.members.map((m) => [m.username, m.role]),
    [
      [names.owner, "owner"],
      [names.editor, "editor"],
    ]
  );
});

test("shared todos never leak into the personal list, reminders, export or personal routes", async () => {
  const listId = await newList();
  await share(listId, "editor", "editor").expect(201);
  const today = new Date().toISOString().slice(0, 10);
  const shared = await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("editor"))
    .send({ description: "shared only", due_date: today })
    .expect(201);
  const mine = await request(app).get("/todos").set(as("editor")).expect(200);
  assert.ok(!mine.body.some((t) => t.description === "shared only"));
  const reminders = await request(app)
    .get(`/todos/reminders?today=${today}`)
    .set(as("editor"))
    .expect(200);
  assert.equal(reminders.body.today.length, 0);
  const exported = await request(app).get("/export").set(as("editor")).expect(200);
  assert.ok(!exported.body.some((t) => t.description === "shared only"));
  const body = { description: "hijack" };
  await request(app).put(`/todos/${shared.body.todo_id}`).set(as("editor")).send(body).expect(404);
  await request(app).delete(`/todos/${shared.body.todo_id}`).set(as("editor")).expect(404);
  await request(app)
    .post(`/todos/${shared.body.todo_id}/subtasks`)
    .set(as("editor"))
    .send(body)
    .expect(404);
  const personal = await request(app)
    .post("/todos")
    .set(as("editor"))
    .send({ description: "mine" })
    .expect(201);
  assert.equal(personal.body.position, 1, "shared todos do not take personal positions");
});

test("deleting the list removes its todos and memberships in one go", async () => {
  const listId = await newList();
  await share(listId, "editor", "editor").expect(201);
  await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("editor"))
    .send({ description: "x" })
    .expect(201);
  await request(app).delete(`/lists/${listId}`).set(as("owner")).expect(200);
  const todos = await pool.query("SELECT 1 FROM todo WHERE list_id = $1", [listId]);
  const members = await pool.query("SELECT 1 FROM todo_list_member WHERE list_id = $1", [listId]);
  assert.equal(todos.rows.length + members.rows.length, 0);
  await request(app).get(`/lists/${listId}`).set(as("editor")).expect(404);
});

test("a person can own at most 20 lists", async () => {
  await pool.query("DELETE FROM todo_list WHERE owner_id = $1", [ids.other]);
  for (let i = 0; i < 20; i++)
    await request(app)
      .post("/lists")
      .set(as("other"))
      .send({ name: `l${i}` })
      .expect(201);
  const over = await request(app)
    .post("/lists")
    .set(as("other"))
    .send({ name: "one too many" })
    .expect(400);
  assert.match(over.body.error, /at most 20/);
});

test("two people editing different fields of one task both keep their change", async () => {
  const listId = await newList("Merge");
  await share(listId, "editor", "editor").expect(201);
  const path = `/lists/${listId}/todos`;
  const made = await request(app)
    .post(path)
    .set(as("owner"))
    .send({ description: "book the hall" })
    .expect(201);
  const base = { description: "book the hall", priority: "Low", completed: false };
  const put = (who, change) =>
    request(app)
      .put(`${path}/${made.body.todo_id}`)
      .set(as(who))
      .send({ ...base, ...change, base })
      .expect(200);
  await put("owner", { priority: "High" });
  const second = await put("editor", { description: "book the big hall" });
  assert.equal(second.body.priority, "High");
  assert.equal(second.body.description, "book the big hall");
  assert.equal(second.body.replaced, undefined);
  const third = await put("editor", { priority: "Medium" });
  assert.equal(third.body.replaced.priority, "High");
});

test("assigning: editors assign members only, one push per change, removal clears it", async () => {
  const listId = await newList("Chores");
  await share(listId, "editor", "editor").expect(201);
  await share(listId, "viewer", "viewer").expect(201);
  await request(app)
    .post("/push/subscriptions")
    .set(as("viewer"))
    .send({
      endpoint: `https://fcm.googleapis.com/fcm/send/assign-${suffix}`,
      keys: { p256dh: "p".repeat(80), auth: "a".repeat(22) },
      timeZone: "UTC",
    })
    .expect(201);
  const todo = await request(app)
    .post(`/lists/${listId}/todos`)
    .set(as("owner"))
    .send({ description: "bins" })
    .expect(201);
  const assign = (who, userId) =>
    request(app)
      .put(`/lists/${listId}/todos/${todo.body.todo_id}/assignee`)
      .set(as(who))
      .send({ userId });

  await assign("viewer", ids.viewer).expect(403);
  await assign("other", ids.viewer).expect(404);
  await assign("editor", ids.other).expect(400);
  await assign("editor", "x").expect(400);
  sent.length = 0;
  const done = await assign("editor", ids.viewer).expect(200);
  assert.equal(done.body.assignee, names.viewer);
  await assign("owner", ids.viewer).expect(200);
  assert.deepEqual(sent, [
    { title: "Assigned to you in Chores", body: "bins", taskId: todo.body.todo_id, listId },
  ]);
  await assign("editor", ids.editor).expect(200); // yourself: no push
  assert.equal(sent.length, 1);

  await assign("owner", ids.viewer).expect(200);
  await request(app).delete(`/lists/${listId}/members/${ids.viewer}`).set(as("owner")).expect(200);
  const after = await request(app).get(`/lists/${listId}`).set(as("owner")).expect(200);
  assert.equal(after.body.todos[0].assigned_to, null);
});
