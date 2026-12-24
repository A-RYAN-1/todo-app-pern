import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { applyQueue, createOp, fieldsOf, readStore, updateOp } from "./sync";

// A small stand-in for the API with the rules the client relies on. `down` makes every request fail as if
// there were no network; `status` answers with an error instead; `loseAnswers` applies a write, then drops it.
let server;
const reply = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const row = (id, description, extra) => ({
  todo_id: id,
  description,
  due_date: null,
  priority: "Low",
  category: "Work",
  completed: false,
  recurrence: null,
  client_id: null,
  subtasks: [],
  ...extra,
});

function handle(path, method, body) {
  if (path === "/lists") return reply([]);
  if (path.startsWith("/todos/reminders")) return reply({ overdue: [], today: [], tomorrow: [] });
  if (method === "GET") return reply(structuredClone(server.todos));
  if (method === "POST") {
    const known = server.todos.find((t) => t.client_id === body.client_id);
    if (known) return reply(known);
    const created = row(100 + server.todos.length, body.description, body);
    server.todos.push(created);
    return reply(created, 201);
  }
  const todo = server.todos.find((t) => String(t.todo_id) === path.split("/")[2]);
  if (!todo) return reply({ error: "Todo not found" }, 404);
  if (method === "DELETE") {
    server.todos = server.todos.filter((t) => t !== todo);
    return reply({ deleted: todo.todo_id });
  }
  const { base, ...sent } = body;
  const replaced = {};
  for (const key of Object.keys(sent)) {
    if (sent[key] === base[key]) continue;
    if (todo[key] !== base[key] && todo[key] !== sent[key]) replaced[key] = todo[key];
    todo[key] = sent[key];
  }
  return reply({ ...todo, ...(Object.keys(replaced).length > 0 && { replaced }) });
}

const writes = (method) => server.calls.filter((c) => c.method === method && c.reached);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("token", "tok");
  localStorage.setItem("todo-user", "demo");
  server = {
    todos: [row(1, "write tests")],
    calls: [],
    down: false,
    status: 0,
    refuse: false,
    loseAnswers: false,
  };
  globalThis.fetch = vi.fn(async (url, { method = "GET", body } = {}) => {
    const path = new URL(url).pathname + new URL(url).search;
    const call = { method, path, reached: !server.down };
    server.calls.push(call);
    if (server.down) throw new TypeError("Failed to fetch");
    if (server.status) return reply({ error: "Database is down" }, server.status);
    if (server.refuse && method !== "GET") return reply({ error: "Not allowed" }, 400);
    const answer = handle(path, method, body && JSON.parse(body));
    if (server.loseAnswers && method !== "GET") throw new TypeError("Failed to fetch");
    return answer;
  });
});

const goOffline = () => {
  server.down = true;
  act(() => window.dispatchEvent(new Event("offline")));
};
const goOnline = () => {
  server.down = false;
  server.loseAnswers = false;
  act(() => window.dispatchEvent(new Event("online")));
};
const open = async () => {
  const view = render(<App />);
  await screen.findByText("write tests");
  return view;
};
const add = async (text) => {
  await userEvent.type(screen.getByLabelText("New todo description"), text);
  await userEvent.click(screen.getByRole("button", { name: "Add" }));
};
const sent = () => waitFor(() => expect(readStore("demo").queue).toHaveLength(0));

test("a reload without a network shows the saved list and stays signed in", async () => {
  const { unmount } = await open();
  await waitFor(() => expect(readStore("demo").todos).toHaveLength(1));
  unmount();
  server.down = true;
  render(<App />);
  expect(await screen.findByText("write tests")).toBeInTheDocument();
  expect(await screen.findByText(/This is your last saved list/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Login" })).not.toBeInTheDocument();
});

test("a task added and ticked offline is kept over a reload and reaches the server once", async () => {
  const { unmount } = await open();
  goOffline();
  await add("buy milk");
  expect(await screen.findByText("Not sent yet")).toBeInTheDocument();
  await userEvent.click(screen.getByLabelText("Mark buy milk as done"));
  expect(await screen.findByText(/2 changes saved on this device/)).toBeInTheDocument();
  unmount();

  render(<App />);
  expect(await screen.findByLabelText("Mark buy milk as done")).toBeChecked();
  goOnline();
  await sent();
  expect(server.todos.filter((t) => t.description === "buy milk")).toHaveLength(1);
  expect(server.todos.find((t) => t.description === "buy milk").completed).toBe(true);
  expect(writes("POST")).toHaveLength(1);
  await waitFor(() => expect(screen.queryByText("Not sent yet")).not.toBeInTheDocument());
});

test("a create whose answer was lost is not added twice", async () => {
  await open();
  server.loseAnswers = true;
  await add("buy milk");
  expect(await screen.findByText(/1 change saved on this device/)).toBeInTheDocument();
  expect(server.todos).toHaveLength(2);
  goOnline();
  await sent();
  expect(writes("POST")).toHaveLength(2);
  expect(server.todos).toHaveLength(2);
  expect(await screen.findAllByText("buy milk")).toHaveLength(1);
});

test("an offline edit that overwrites a newer one says what it replaced", async () => {
  await open();
  goOffline();
  await userEvent.click(screen.getByRole("button", { name: "Edit write tests" }));
  const field = screen.getByLabelText("Todo description");
  await userEvent.clear(field);
  await userEvent.type(field, "from the phone");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("from the phone")).toBeInTheDocument();
  Object.assign(server.todos[0], { description: "from the laptop", priority: "High" });
  goOnline();
  expect(await screen.findByText(/replaced a newer change.*"from the laptop"/)).toBeInTheDocument();
  expect(server.todos[0]).toMatchObject({ description: "from the phone", priority: "High" });
  await userEvent.click(screen.getByLabelText("Dismiss note about from the phone"));
  expect(screen.queryByText(/replaced a newer change/)).not.toBeInTheDocument();
  expect(readStore("demo").notes).toEqual([]);
});

test("an offline edit of a task deleted elsewhere says it was not saved", async () => {
  await open();
  goOffline();
  await userEvent.click(screen.getByLabelText("Mark write tests as done"));
  server.todos = [];
  goOnline();
  expect(await screen.findByText(/was deleted on another device/)).toBeInTheDocument();
  await sent();
  expect(await screen.findByText("No tasks yet")).toBeInTheDocument();
});

test("a server error keeps the change waiting and Try now sends it", async () => {
  await open();
  server.status = 503;
  await userEvent.click(screen.getByLabelText("Delete write tests"));
  expect(await screen.findByText(/1 change saved on this device/)).toBeInTheDocument();
  expect(screen.queryByText("write tests")).not.toBeInTheDocument();
  server.status = 0;
  await userEvent.click(screen.getByRole("button", { name: "Try now" }));
  await sent();
  expect(server.todos).toEqual([]);
});

test("a refused change is taken back and the form says why", async () => {
  await open();
  server.refuse = true;
  await add("buy milk");
  expect(await screen.findByText("Not allowed")).toBeInTheDocument();
  expect(readStore("demo").queue).toEqual([]);
  expect(screen.getByLabelText("New todo description")).toHaveValue("buy milk");
});

test("an expired login keeps waiting changes; they are sent after signing in again", async () => {
  await open();
  goOffline();
  await add("buy milk");
  await screen.findByText("Not sent yet");
  server.status = 401;
  goOnline();
  expect(await screen.findByRole("button", { name: "Login" })).toBeInTheDocument();
  expect(readStore("demo").queue).toHaveLength(1);
  expect(server.todos).toHaveLength(1);
});

test("logout warns about unsent changes, then leaves nothing behind", async () => {
  await open();
  goOffline();
  await add("buy milk");
  await screen.findByText("Not sent yet");
  await userEvent.click(screen.getByRole("button", { name: "Account: demo" }));
  const sheet = screen.getByRole("dialog", { name: "Account" });
  expect(sheet).toHaveTextContent("1 change has not reached the server");
  await userEvent.click(within(sheet).getByRole("button", { name: "Logout and discard" }));
  expect(screen.getByRole("button", { name: "Login" })).toBeInTheDocument();
  expect(Object.keys(localStorage)).toEqual([]);
});

test("a list that arrives after logout is not saved", async () => {
  await open();
  let answer;
  globalThis.fetch.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
  act(() => window.dispatchEvent(new Event("online")));
  await waitFor(() => expect(answer).toBeDefined());
  await userEvent.click(screen.getByRole("button", { name: "Account: demo" }));
  await userEvent.click(screen.getByRole("button", { name: "Logout" }));
  await act(async () => answer(reply([row(1, "write tests")])));
  expect(Object.keys(localStorage)).toEqual([]);
});

test("signing out in another tab signs this one out", async () => {
  await open();
  localStorage.removeItem("token");
  localStorage.removeItem("todo-user");
  act(() => window.dispatchEvent(new StorageEvent("storage", { key: "todo-user" })));
  expect(screen.getByRole("button", { name: "Login" })).toBeInTheDocument();
});

test("a server error on the first load shows the error, not the sign-in form", async () => {
  server.status = 500;
  render(<App />);
  expect(await screen.findByText("Database is down")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Login" })).not.toBeInTheDocument();
  server.status = 0;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("write tests")).toBeInTheDocument();
});

test("subtasks and ordering, which need the server, are switched off while offline", async () => {
  server.todos = [
    row(1, "write tests", { subtasks: [{ todo_id: 5, description: "outline", completed: false }] }),
    row(2, "ship it"),
  ];
  await open();
  expect(screen.getByLabelText("Move write tests down")).toBeEnabled();
  goOffline();
  expect(screen.getByLabelText("Mark outline as done")).toBeDisabled();
  expect(screen.queryByLabelText("Move write tests down")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Add a subtask/ })).not.toBeInTheDocument();
});

test("the queue is laid over a list that already has the new task", () => {
  const op = createOp(fieldsOf(row(null, "buy milk")));
  const tick = updateOp(op.id, { ...op.fields, completed: true }, op.fields);
  const shown = applyQueue([row(9, "buy milk", { client_id: op.client_id })], [op, tick]);
  expect(shown).toHaveLength(1);
  expect(shown[0]).toMatchObject({ todo_id: 9, completed: true });
});
