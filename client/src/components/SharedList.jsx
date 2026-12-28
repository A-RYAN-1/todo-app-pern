import { useCallback, useEffect, useState } from "react";
import { call, localDate } from "../api";
import { friendlyDate, canEdit } from "../lists";
import { fieldsOf } from "../sync";
import EditTodo from "./EditTodo";
import Icon from "./Icon";
import {
  Button,
  Chip,
  EmptyState,
  ErrorState,
  IconButton,
  Sheet,
  Skeleton,
  inputClass,
} from "../ui";

const PRIORITY_TONE = { High: "danger", Medium: "warn", Low: "info" };
// How often an open list asks for what the others changed.
export const POLL_MS = 5000;
const ROLE_LABEL = { owner: "Owner", editor: "Can edit", viewer: "Can view" };

// One shared list: its todos, and for an editor the form to add and tick them. `onChanged` tells the
// app to reload the sidebar counts; `onGone` is called when the list is deleted or the user leaves it.
const SharedList = ({ listId, onChanged, onGone }) => {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [members, setMembers] = useState(false);
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("Low");
  const [editingId, setEditingId] = useState(null);

  const load = useCallback(async () => {
    try {
      setDetail(await call(`/lists/${listId}`));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [listId]);

  // First load, as in Reminders: the state is set after the request resolves, and only if still wanted.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await call(`/lists/${listId}`);
        if (!cancelled) setDetail(data);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [listId]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  const act = async (work) => {
    setNotice("");
    try {
      await work();
      await load();
      onChanged();
    } catch (err) {
      setNotice(err.message);
    }
  };

  if (error && !detail) return <ErrorState message={error} onRetry={load} />;
  if (!detail) {
    return (
      <div className="space-y-2" aria-label="Loading list">
        <Skeleton className="h-10" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    );
  }

  const editable = canEdit(detail.role);
  const today = localDate();
  const base = `/lists/${listId}`;
  // `from` is what the change started from; the server keeps what others changed in other fields.
  const save = async (todoId, fields, from) => {
    const saved = await call(`${base}/todos/${todoId}`, {
      method: "PUT",
      body: { ...fields, base: from },
    });
    await load();
    onChanged();
    if (saved.replaced) {
      const names = Object.keys(saved.replaced).map((f) => f.replace("_", " "));
      setNotice(`Your change replaced a newer one from someone else: ${names.join(", ")}.`);
    }
  };
  const editing = editable && detail.todos.find((t) => t.todo_id === editingId);

  const add = (e) => {
    e.preventDefault();
    if (!description.trim()) {
      setNotice("Description cannot be empty.");
      return;
    }
    act(async () => {
      await call(`${base}/todos`, {
        method: "POST",
        body: { description, due_date: dueDate || null, priority },
      });
      setDescription("");
      setDueDate("");
      setPriority("Low");
    });
  };

  return (
    <>
      <div className="mb-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">{detail.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Chip tone={detail.role === "viewer" ? "neutral" : "ok"}>
              {ROLE_LABEL[detail.role]}
            </Chip>
            Shared by {detail.owner}, {detail.members.length}{" "}
            {detail.members.length === 1 ? "person" : "people"}
          </p>
        </div>
        <Button tone="outline" onClick={() => setMembers(true)}>
          <Icon name="users" className="h-5 w-5" />
          People
        </Button>
      </div>
      {notice && (
        <p
          role="alert"
          className="mb-4 rounded-xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger"
        >
          {notice}
        </p>
      )}
      {editable ? (
        <form onSubmit={add} className="mb-4 rounded-2xl border border-line bg-surface p-3">
          <div className="flex gap-2">
            <input
              className={inputClass}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a task to this list"
              aria-label="New task"
              maxLength={300}
            />
            <Button type="submit">Add</Button>
          </div>
          <div className="mt-2 flex gap-2">
            <input
              type="date"
              className={`${inputClass} w-auto`}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              aria-label="Due date"
            />
            <select
              className={`${inputClass} w-auto`}
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              aria-label="Priority"
            >
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
            </select>
          </div>
        </form>
      ) : (
        <p className="mb-4 rounded-xl bg-sunken px-3 py-2 text-sm text-muted">
          You can view this list. Ask {detail.owner} for edit access to add or tick tasks.
        </p>
      )}
      {detail.todos.length === 0 ? (
        <EmptyState icon="list" title="Nothing here yet">
          {editable ? "Add the first task above." : "Tasks added to this list will show up here."}
        </EmptyState>
      ) : (
        <ul className="space-y-2">
          {detail.todos.map((todo) => (
            <li
              key={todo.todo_id}
              className="flex items-start gap-1 rounded-2xl border border-line bg-surface pr-2"
            >
              <label className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center">
                <input
                  type="checkbox"
                  className="check"
                  checked={todo.completed}
                  disabled={!editable}
                  onChange={() =>
                    save(
                      todo.todo_id,
                      { ...fieldsOf(todo), completed: !todo.completed },
                      fieldsOf(todo)
                    ).catch((err) => setNotice(err.message))
                  }
                  aria-label={`Mark ${todo.description} as done`}
                />
              </label>
              <div className="min-w-0 flex-1 py-2.5">
                <p
                  className={`break-words font-medium ${todo.completed ? "text-muted line-through" : ""}`}
                >
                  {todo.description}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {todo.due_date && (
                    <Chip tone={!todo.completed && todo.due_date < today ? "danger" : "neutral"}>
                      {friendlyDate(todo.due_date, today)}
                    </Chip>
                  )}
                  <Chip tone={PRIORITY_TONE[todo.priority]}>{todo.priority}</Chip>
                  {todo.category && <Chip>{todo.category}</Chip>}
                  <Chip>by {todo.created_by}</Chip>
                  {!editable && todo.assignee && <Chip>for {todo.assignee}</Chip>}
                </div>
                {editable && (
                  <select
                    className="mt-1.5 min-h-11 max-w-full rounded-xl border border-line bg-surface px-2 text-sm"
                    value={todo.assigned_to ?? ""}
                    aria-label={`Assign ${todo.description}`}
                    onChange={(e) =>
                      act(() =>
                        call(`${base}/todos/${todo.todo_id}/assignee`, {
                          method: "PUT",
                          body: { userId: Number(e.target.value) || null },
                        })
                      )
                    }
                  >
                    <option value="">Unassigned</option>
                    {detail.members.map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.user_id === detail.you ? "Me" : m.username}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {editable && (
                <IconButton
                  icon="edit"
                  label={`Edit ${todo.description}`}
                  onClick={() => {
                    setNotice("");
                    setEditingId(todo.todo_id);
                  }}
                />
              )}
              {editable && (
                <IconButton
                  icon="trash"
                  label={`Delete ${todo.description}`}
                  tone="danger"
                  onClick={() =>
                    act(() => call(`${base}/todos/${todo.todo_id}`, { method: "DELETE" }))
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <EditTodo
          key={editing.todo_id}
          todo={editing}
          todos={detail.todos}
          noRepeat
          mutate={(op) => save(op.id, op.fields, op.base)}
          setEditingTodoId={setEditingId}
        />
      )}
      {members && (
        <MembersSheet
          detail={detail}
          onClose={() => setMembers(false)}
          onChanged={() => act(async () => {})}
          onGone={() => {
            setMembers(false);
            onChanged();
            onGone();
          }}
        />
      )}
    </>
  );
};

// Who is in the list. The owner invites by username, changes roles, removes people and deletes the
// list; everyone else can leave.
const MembersSheet = ({ detail, onClose, onChanged, onGone }) => {
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("editor");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const base = `/lists/${detail.list_id}`;
  const isOwner = detail.role === "owner";

  const run = async (work, afterwards = onChanged) => {
    setError("");
    try {
      await work();
      await afterwards();
    } catch (err) {
      setError(err.message);
    }
  };

  const invite = (e) => {
    e.preventDefault();
    run(async () => {
      await call(`${base}/members`, { method: "POST", body: { username, role } });
      setUsername("");
    });
  };

  return (
    <Sheet title="People" onClose={onClose}>
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger"
        >
          {error}
        </p>
      )}
      <ul className="mb-5 space-y-1">
        {detail.members.map((m) => (
          <li key={m.user_id} className="flex min-h-11 items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{m.username}</span>
            {isOwner && m.role !== "owner" ? (
              <>
                <select
                  className="min-h-11 rounded-xl border border-line bg-surface px-2 text-sm"
                  value={m.role}
                  aria-label={`Role of ${m.username}`}
                  onChange={(e) =>
                    run(() =>
                      call(`${base}/members/${m.user_id}`, {
                        method: "PATCH",
                        body: { role: e.target.value },
                      })
                    )
                  }
                >
                  <option value="editor">Can edit</option>
                  <option value="viewer">Can view</option>
                </select>
                <IconButton
                  icon="close"
                  label={`Remove ${m.username}`}
                  tone="danger"
                  onClick={() =>
                    run(() => call(`${base}/members/${m.user_id}`, { method: "DELETE" }))
                  }
                />
              </>
            ) : (
              <Chip>{ROLE_LABEL[m.role]}</Chip>
            )}
          </li>
        ))}
      </ul>
      {isOwner ? (
        <>
          <form onSubmit={invite} className="mb-5">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
              Invite by username
            </p>
            <input
              className={inputClass}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Their username"
              aria-label="Username to invite"
              maxLength={50}
            />
            <div className="mt-2 flex gap-2">
              <select
                className={inputClass}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                aria-label="Role to give"
              >
                <option value="editor">Can edit</option>
                <option value="viewer">Can view</option>
              </select>
              <Button type="submit">Invite</Button>
            </div>
          </form>
          {confirmDelete ? (
            <div className="flex gap-2">
              <Button tone="outline" className="flex-1" onClick={() => setConfirmDelete(false)}>
                Keep list
              </Button>
              <Button
                tone="outline"
                className="flex-1 border-danger text-danger"
                onClick={() => run(() => call(base, { method: "DELETE" }), onGone)}
              >
                Delete for everyone
              </Button>
            </div>
          ) : (
            <Button
              tone="outline"
              className="w-full text-danger"
              onClick={() => setConfirmDelete(true)}
            >
              Delete this list
            </Button>
          )}
        </>
      ) : (
        <Button
          tone="outline"
          className="w-full text-danger"
          onClick={() =>
            run(() => call(`${base}/members/${detail.you}`, { method: "DELETE" }), onGone)
          }
        >
          Leave this list
        </Button>
      )}
    </Sheet>
  );
};

export const NewListSheet = ({ onClose, onCreated }) => {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    try {
      const created = await call("/lists", { method: "POST", body: { name } });
      onCreated(created.list_id);
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <Sheet title="New shared list" onClose={onClose}>
      <form onSubmit={submit}>
        <input
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Flat chores, Holiday, Team launch"
          aria-label="List name"
          maxLength={50}
          autoFocus
        />
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-danger">
            {error}
          </p>
        )}
        <Button type="submit" className="mt-3 w-full">
          Create list
        </Button>
      </form>
    </Sheet>
  );
};

export default SharedList;
