import { useState } from "react";
import { API_URL } from "../config";
import { authHeader, errorMessage } from "../api";
import { Button, IconButton, inputClass } from "../ui";

const Subtasks = ({ todo, getTodos }) => {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const subtasks = Array.isArray(todo.subtasks) ? todo.subtasks : [];

  const send = async (url, method, body) => {
    setError("");
    try {
      const response = await fetch(`${API_URL}${url}`, {
        method,
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) throw new Error(await errorMessage(response, "Could not save the subtask"));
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
              />
            </li>
          ))}
        </ul>
      )}
      {subtasks.length === 0 && !adding ? (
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
