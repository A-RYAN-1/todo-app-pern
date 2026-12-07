import { API_URL } from "../config";
import { useState } from "react";
import EditTodo from "./EditTodo";
import Subtasks from "./Subtasks";
import { authHeader, localDate } from "../api";
import { repeatLabel } from "../repeat";
import { reorderIds, stepIds, progressOf } from "../order";
import { friendlyDate } from "../lists";
import { Chip, EmptyState, IconButton, useToast } from "../ui";

const PRIORITY_DOT = { High: "bg-danger", Medium: "bg-warn", Low: "bg-info" };

const ListTodos = ({ todos, allTodos, getTodos, canReorder = false, emptyTitle, emptyHint }) => {
  const [editingTodoId, setEditingTodoId] = useState(null);
  const [draggedId, setDraggedId] = useState(null);
  const toast = useToast();
  const today = localDate();

  const send = async (url, options, failure) => {
    try {
      const response = await fetch(`${API_URL}${url}`, options);
      if (!response.ok) throw new Error(failure);
      getTodos();
    } catch (err) {
      toast(err.message || failure);
    }
  };

  const saveOrder = (ids) => {
    if (!ids) return;
    send(
      "/todos/order",
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({ ids }),
      },
      "Could not save the order"
    );
  };

  const drop = (targetId) => {
    saveOrder(reorderIds(todos, draggedId, targetId));
    setDraggedId(null);
  };

  const deleteTodo = (id) =>
    send(`/todos/${id}`, { method: "DELETE", headers: authHeader() }, "Could not delete the task");

  const toggleComplete = (id, completed) => {
    const todoToUpdate = todos.find((t) => t.todo_id === id);
    send(
      `/todos/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({ ...todoToUpdate, completed: !completed }),
      },
      "Could not update the task"
    );
  };

  if (todos.length === 0) {
    return (
      <EmptyState icon="done" title={emptyTitle || "No tasks yet"}>
        {emptyHint || "Add one above."}
      </EmptyState>
    );
  }

  const editing = todos.find((t) => t.todo_id === editingTodoId);

  return (
    <>
      <ul className="space-y-2">
        {todos.map((todo, index) => {
          const day = todo.due_date ? todo.due_date.split("T")[0] : null;
          const overdue = Boolean(day && day < today && !todo.completed);
          const progress = progressOf(todo);
          const repeat = repeatLabel(todo.recurrence);
          return (
            <li
              key={todo.todo_id}
              className={`rounded-2xl border border-line bg-surface ${draggedId === todo.todo_id ? "opacity-50" : ""}`}
              draggable={canReorder && editingTodoId === null}
              onDragStart={() => setDraggedId(todo.todo_id)}
              onDragEnd={() => setDraggedId(null)}
              onDragOver={(e) => draggedId !== null && e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                drop(todo.todo_id);
              }}
            >
              <div className="flex items-start gap-1 pr-2">
                <label className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center">
                  <input
                    type="checkbox"
                    checked={todo.completed}
                    onChange={() => toggleComplete(todo.todo_id, todo.completed)}
                    aria-label={`Mark ${todo.description} as done`}
                    className="check"
                  />
                </label>
                <div className="min-w-0 flex-1 py-2.5">
                  <p
                    className={`break-words font-medium ${todo.completed ? "text-muted line-through" : ""}`}
                  >
                    {todo.description || "Untitled"}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {day && (
                      <Chip tone={overdue ? "danger" : "neutral"}>{friendlyDate(day, today)}</Chip>
                    )}
                    {todo.priority && (
                      <Chip>
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-full ${PRIORITY_DOT[todo.priority]}`}
                        />
                        {todo.priority}
                      </Chip>
                    )}
                    {todo.category && <Chip>{todo.category}</Chip>}
                    {repeat && <Chip>{repeat}</Chip>}
                    {progress.total > 0 && (
                      <Chip title="Subtasks done">
                        {progress.done}/{progress.total} subtasks
                      </Chip>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center">
                  {canReorder && (
                    <>
                      <IconButton
                        icon="up"
                        label={`Move ${todo.description} up`}
                        onClick={() => saveOrder(stepIds(todos, todo.todo_id, -1))}
                        disabled={index === 0}
                      />
                      <IconButton
                        icon="down"
                        label={`Move ${todo.description} down`}
                        onClick={() => saveOrder(stepIds(todos, todo.todo_id, 1))}
                        disabled={index === todos.length - 1}
                      />
                    </>
                  )}
                  <IconButton
                    icon="edit"
                    label={`Edit ${todo.description}`}
                    onClick={() => setEditingTodoId(todo.todo_id)}
                  />
                  <IconButton
                    icon="trash"
                    tone="danger"
                    label={`Delete ${todo.description}`}
                    onClick={() => deleteTodo(todo.todo_id)}
                  />
                </div>
              </div>
              <Subtasks todo={todo} getTodos={getTodos} />
            </li>
          );
        })}
      </ul>
      {editing && (
        <EditTodo
          todo={editing}
          todos={allTodos}
          getTodos={getTodos}
          setEditingTodoId={setEditingTodoId}
        />
      )}
    </>
  );
};

export default ListTodos;
