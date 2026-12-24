import { useState } from "react";
import { call } from "../api";
import { Button, IconButton, inputClass } from "../ui";

const Subtasks = ({ todo, getTodos, disabled = false }) => {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const subtasks = Array.isArray(todo.subtasks) ? todo.subtasks : [];

  const send = async (url, method, body) => {
    setError("");
    try {
      await call(url, { method, body });
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };

  const add = async (event) => {
    event.preventDefault();
    if (!text.trim()) return;
    if (await send(`/todos/${todo.todo_id}/subtasks`, "POST", { description: text })) {
      setText("");
      setAdding(false);
      getTodos();
    }
  };

  const toggle = async (subtask) => {
    if (await send(`/subtasks/${subtask.todo_id}`, "PATCH", { completed: !subtask.completed })) {
      getTodos();
    }
  };

  const remove = async (subtask) => {
    if (await send(`/todos/${subtask.todo_id}`, "DELETE")) getTodos();
  };

  return (
    <div className="pb-2 pl-12 pr-2">
      {subtasks.length > 0 && (
        <ul className="mb-1">
          {subtasks.map((subtask) => (
            <li key={subtask.todo_id} className="flex items-center gap-1">
              <span className="grid h-11 w-9 place-items-center">
                <input
                  type="checkbox"
                  checked={subtask.completed}
                  onChange={() => toggle(subtask)}
                  disabled={disabled}
                  aria-label={`Mark ${subtask.description} as done`}
                  className="check"
                />
              </span>
              <span
                className={`flex-1 text-sm ${subtask.completed ? "text-muted line-through" : ""}`}
              >
                {subtask.description}
              </span>
              <IconButton
                icon="close"
                label={`Delete subtask ${subtask.description}`}
                onClick={() => remove(subtask)}
                disabled={disabled}
              />
            </li>
          ))}
        </ul>
      )}
      {disabled ? null : subtasks.length === 0 && !adding ? (
        <Button
          tone="quiet"
          className="-ml-3 text-muted"
          onClick={() => setAdding(true)}
          aria-label={`Add a subtask to ${todo.description}`}
        >
          Add a subtask
        </Button>
      ) : (
        <form onSubmit={add} className="flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={300}
            placeholder="Add a subtask"
            aria-label={`Add a subtask to ${todo.description}`}
            autoFocus={subtasks.length === 0}
            className={inputClass}
          />
          <Button type="submit" tone="outline" aria-label={`Add subtask to ${todo.description}`}>
            Add
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
};

export default Subtasks;
