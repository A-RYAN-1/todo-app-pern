// The offline side of the personal list. Per user, this browser keeps the last list the server sent and a queue
// of changes not sent yet. The page shows the list with the queue applied; the queue is sent in order.
import { API_URL } from "./config";
import { authHeader, errorMessage } from "./api";

export const USER_KEY = "todo-user";
const EMPTY = { todos: null, queue: [], notes: [] };
const storeKey = (user) => `todo-store:${user}`;
const memory = new Map(); // used when the browser refuses storage: changes last until the tab closes

export function readStore(user) {
  if (memory.has(user)) return memory.get(user);
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(storeKey(user)) || "{}") };
  } catch {
    return EMPTY;
  }
}

export const signedInUser = () =>
  localStorage.getItem("token") ? (localStorage.getItem(USER_KEY) ?? "") : null;

// Always reads the stored value first, because another tab may have changed it. After a sign-out nothing is
// written, so an answer that arrives late cannot bring the removed data back.
export function updateStore(user, change) {
  if (signedInUser() !== user) return;
  const next = { ...readStore(user), ...change(readStore(user)) };
  try {
    localStorage.setItem(storeKey(user), JSON.stringify(next));
    memory.delete(user);
  } catch {
    memory.set(user, next);
  }
}

export function clearStore(user) {
  memory.delete(user);
  localStorage.removeItem(storeKey(user));
}

export const isStoreKey = (key, user) => key === storeKey(user);

// The six values an edit can change, in the form the API takes and gives.
export const fieldsOf = (todo) => ({
  description: todo.description,
  due_date: todo.due_date ? todo.due_date.slice(0, 10) : null,
  priority: todo.priority || "Low",
  category: todo.category || null,
  completed: Boolean(todo.completed),
  recurrence: todo.recurrence && todo.recurrence !== "none" ? todo.recurrence : null,
});

const localId = (clientId) => `local-${clientId}`;

const uuid = () => crypto.randomUUID();

export const createOp = (fields) => {
  const client_id = uuid();
  return { key: uuid(), type: "create", id: localId(client_id), client_id, fields };
};
export const updateOp = (id, fields, base) => ({ key: uuid(), type: "update", id, fields, base });
export const deleteOp = (todo) => ({
  key: uuid(),
  type: "delete",
  id: todo.todo_id,
  fields: { description: todo.description },
});

// The server's list with the waiting changes on top.
export function applyQueue(todos, queue) {
  let list = todos || [];
  const real = new Map(); // creates the server already has although its answer never arrived
  for (const op of queue) {
    const id = real.get(op.id) ?? op.id;
    if (op.type === "create") {
      const known = list.find((t) => t.client_id === op.client_id);
      if (known) real.set(op.id, known.todo_id);
      else list = [...list, { todo_id: op.id, ...op.fields, subtasks: [], pending: true }];
    } else if (op.type === "update") {
      list = list.map((t) => (t.todo_id === id ? { ...t, ...op.fields, pending: true } : t));
    } else {
      list = list.filter((t) => t.todo_id !== id);
    }
  }
  return list;
}

function requestOf(op) {
  if (op.type === "create") return ["POST", "/todos", { ...op.fields, client_id: op.client_id }];
  if (op.type === "update") return ["PUT", `/todos/${op.id}`, { ...op.fields, base: op.base }];
  return ["DELETE", `/todos/${op.id}`];
}

// Takes one answered change out of the queue and brings the kept list and later changes in line with the answer.
function settle(user, op, response, body, message) {
  updateStore(user, ({ todos, queue, notes }) => {
    let rest = queue.filter((o) => o.key !== op.key);
    let list = todos || [];
    const note = (kind, extra) => ({
      id: op.key,
      kind,
      description: op.fields.description,
      ...extra,
    });
    if (response.ok) {
      if (op.type === "delete") {
        list = list.filter((t) => t.todo_id !== op.id);
      } else if (body && body.todo_id) {
        const { replaced, next, ...row } = body;
        list = list.some((t) => t.todo_id === row.todo_id)
          ? list.map((t) => (t.todo_id === row.todo_id ? { ...t, ...row } : t))
          : [...list, { subtasks: [], ...row }];
        if (next) list = [...list, { subtasks: [], ...next }];
        if (replaced) notes = [...notes, note("replaced", { replaced })];
        rest = rest.map((o) => (o.id === op.id ? { ...o, id: row.todo_id } : o));
      }
    } else if (response.status === 404) {
      // Deleted on another device: a delete got what it wanted, an edit has nothing left to change.
      list = list.filter((t) => t.todo_id !== op.id);
      rest = rest.filter((o) => o.id !== op.id);
      if (op.type === "update") notes = [...notes, note("gone")];
    } else {
      if (op.type === "create") rest = rest.filter((o) => o.id !== op.id);
      if (message) notes = [...notes, note("refused", { message })];
    }
    return { todos: todos && list, queue: rest, notes };
  });
}

// Someone on this page is waiting for these changes and shows a refusal itself, so no note is left.
const watched = new Map();

// Longer than the free API host needs to wake up. A request that hangs must not hold the queue for ever.
export const TIMEOUT_MS = 70000;

const RETRY_LATER = (status) => status >= 500 || status === 429 || status === 408;

async function drain(user, onChange) {
  for (;;) {
    const op = readStore(user).queue[0];
    if (!op) return "done";
    // Signed out, or someone else signed in, while this was running.
    if (signedInUser() !== user) return "stopped";
    const [method, path, body] = requestOf(op);
    let response;
    try {
      response = await fetch(`${API_URL}${path}`, {
        method,
        headers: { ...(body && { "Content-Type": "application/json" }), ...authHeader() },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      return "offline";
    }
    if (response.status === 401) return "expired";
    if (RETRY_LATER(response.status)) return "later";
    if (response.ok) {
      settle(user, op, response, await response.json().catch(() => null));
    } else {
      const message = await errorMessage(response, "The server refused this change");
      const isWatched = watched.has(op.key) && response.status !== 404;
      if (isWatched) watched.set(op.key, message);
      settle(user, op, response, null, isWatched ? null : message);
    }
    onChange();
  }
}

// One run at a time in this tab, and across tabs where the browser has locks. Resolves with how it ended.
let tail = Promise.resolve();
export function sendQueue(user, onChange) {
  const run = () =>
    navigator.locks
      ? navigator.locks.request("todo-sync", () => drain(user, onChange))
      : drain(user, onChange);
  tail = tail.then(run, run);
  return tail;
}

// Queues one change and tries to send it. Resolves when it is saved or safely waiting; rejects if refused.
export async function change(user, op, send) {
  watched.set(op.key, null);
  updateStore(user, ({ queue }) => ({ queue: [...queue, op] }));
  try {
    await send();
    const refusal = watched.get(op.key);
    if (refusal) throw new Error(refusal);
  } finally {
    watched.delete(op.key);
  }
}
