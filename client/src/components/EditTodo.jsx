import { API_URL } from "../config";
import { useState } from "react";
import { authHeader, errorMessage } from "../api";
import CategorySelect from "./CategorySelect";
import { REPEAT_OPTIONS } from "../repeat";
import { Button, Sheet, inputClass } from "../ui";

const EditTodo = ({ todo, todos, getTodos, setEditingTodoId }) => {
  const [description, setDescription] = useState(todo.description);
  const [dueDate, setDueDate] = useState(todo.due_date ? todo.due_date.split("T")[0] : "");
  const [priority, setPriority] = useState(todo.priority || "Low");
  const [category, setCategory] = useState(todo.category || "Personal");
  const [completed, setCompleted] = useState(todo.completed || false);
  const [recurrence, setRecurrence] = useState(todo.recurrence || "none");
  const [error, setError] = useState("");

  const updateDescription = async (e) => {
    e.preventDefault();
    if (!description.trim()) {
      setError("Description cannot be empty.");
      return;
    }
    if (description.trim().length < 3) {
      setError("Description must be at least 3 characters long.");
      return;
    }
    try {
      const body = {
        description,
        due_date: dueDate,
        priority,
        category,
        completed,
        recurrence: dueDate ? recurrence : "none",
      };
      const response = await fetch(`${API_URL}/todos/${todo.todo_id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...authHeader(),
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(await errorMessage(response, "Failed to update todo"));
      setError("");
      setEditingTodoId(null);
      getTodos();
    } catch (err) {
      setError(err.message || "An error occurred. Please try again.");
    }
  };

  const cancelEdit = () => {
    setDescription(todo.description);
    setDueDate(todo.due_date ? todo.due_date.split("T")[0] : "");
    setPriority(todo.priority || "Low");
    setCategory(todo.category || "Personal");
    setCompleted(todo.completed || false);
    setRecurrence(todo.recurrence || "none");
    setError("");
    setEditingTodoId(null);
  };

  const field = "block text-sm font-medium text-muted";

  return (
    <Sheet title="Edit task" onClose={cancelEdit}>
      <form onSubmit={updateDescription} className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger"
          >
            {error}
          </p>
        )}
        <label className={field}>
          Task
          <input
            type="text"
            aria-label="Todo description"
            className={`${inputClass} mt-1`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={field}>
            Due date
            <input
              type="date"
              aria-label="Due date"
              className={`${inputClass} mt-1`}
              value={dueDate}
              onChange={(e) => {
                setDueDate(e.target.value);
                // A repeat needs a due date; clearing the date clears the repeat too.
                if (!e.target.value) setRecurrence("none");
              }}
            />
          </label>
          <label className={field}>
            Priority
            <select
              className={`${inputClass} mt-1`}
              value={priority}
              aria-label="Priority"
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </label>
          <label className={field}>
            Repeat
            <select
              className={`${inputClass} mt-1 disabled:opacity-50`}
              value={dueDate ? recurrence : "none"}
              aria-label="Repeat"
              disabled={!dueDate}
              onChange={(e) => setRecurrence(e.target.value)}
            >
              {REPEAT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <div className={field}>
            Category
            <div className="mt-1">
              <CategorySelect
                className={inputClass}
                value={category}
                onChange={setCategory}
                todos={todos}
              />
            </div>
          </div>
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            className="check"
            checked={completed}
            onChange={(e) => setCompleted(e.target.checked)}
          />
          Completed
        </label>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1" aria-label="Save changes">
            Save
          </Button>
          <Button tone="outline" onClick={cancelEdit} aria-label="Cancel editing">
            Cancel
          </Button>
        </div>
      </form>
    </Sheet>
  );
};

export default EditTodo;
