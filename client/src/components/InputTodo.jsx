import { useState } from "react";
import { call, localDate } from "../api";
import { createOp, fieldsOf } from "../sync";
import CategorySelect from "./CategorySelect";
import { REPEAT_OPTIONS } from "../repeat";
import { Button, inputClass } from "../ui";

const InputTodo = ({ mutate, todos }) => {
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("Low");
  const [category, setCategory] = useState("Personal");
  const [recurrence, setRecurrence] = useState("none");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [sentence, setSentence] = useState("");
  const [filling, setFilling] = useState(false);
  const [fillNote, setFillNote] = useState("");

  // Fills the form below from one typed sentence. Nothing is saved until Add is pressed.
  const onFill = async (e) => {
    e.preventDefault();
    if (!sentence.trim()) return;
    setFilling(true);
    setFillNote("");
    try {
      const parsed = await call("/todos/parse", {
        method: "POST",
        body: { text: sentence, today: localDate() },
      });
      setDescription(parsed.description);
      setDueDate(parsed.due_date || "");
      setPriority(parsed.priority);
      if (parsed.category) setCategory(parsed.category);
      setSentence("");
      setError("");
      setFillNote(
        parsed.source === "model"
          ? "Filled by the AI helper. Check the fields, then press Add."
          : "Filled by simple rules. Check the fields, then press Add."
      );
    } catch (err) {
      setError(err.message || "An error occurred. Please try again.");
    } finally {
      setFilling(false);
    }
  };

  const onSubmitForm = async (e) => {
    e.preventDefault();
    if (!description.trim()) {
      setError("Description cannot be empty.");
      return;
    }
    if (description.trim().length < 3) {
      setError("Description must be at least 3 characters long.");
      return;
    }
    setSaving(true);
    try {
      await mutate(
        createOp(fieldsOf({ description, due_date: dueDate, priority, category, recurrence }))
      );
      setDescription("");
      setDueDate("");
      setPriority("Low");
      setCategory("Personal");
      setRecurrence("none");
      setFormKey((key) => key + 1);
      setError("");
    } catch (err) {
      setError(err.message || "An error occurred. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const chip =
    "min-h-11 rounded-full border border-line bg-surface px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50";

  return (
    <section aria-label="Add a todo" className="mb-5 rounded-2xl border border-line bg-surface p-3">
      {error && (
        <p
          role="alert"
          className="mb-3 rounded-xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger"
        >
          {error}
        </p>
      )}
      <form onSubmit={onSubmitForm} className="flex gap-2">
        <input
          type="text"
          className={inputClass}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Add a new todo"
          aria-label="New todo description"
        />
        <Button type="submit" className="shrink-0" disabled={saving}>
          Add
        </Button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          type="date"
          aria-label="Due date"
          className={chip}
          value={dueDate}
          onChange={(e) => {
            setDueDate(e.target.value);
            // A repeat needs a due date; clearing the date clears the repeat too.
            if (!e.target.value) setRecurrence("none");
          }}
        />
        <select
          className={chip}
          value={priority}
          aria-label="Priority"
          onChange={(e) => setPriority(e.target.value)}
        >
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
        </select>
        <select
          className={chip}
          value={dueDate ? recurrence : "none"}
          aria-label="Repeat"
          title={dueDate ? "Repeat" : "Pick a due date to repeat"}
          disabled={!dueDate}
          onChange={(e) => setRecurrence(e.target.value)}
        >
          {REPEAT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <CategorySelect
          key={formKey}
          className={chip}
          value={category}
          onChange={setCategory}
          todos={todos}
        />
      </div>
      <form onSubmit={onFill} className="mt-3 flex gap-2 border-t border-line pt-3">
        <input
          type="text"
          className={inputClass}
          value={sentence}
          maxLength={300}
          onChange={(e) => setSentence(e.target.value)}
          placeholder="Or type it in one line: call mum friday 5pm high priority"
          aria-label="Describe the todo in one sentence"
        />
        <Button
          type="submit"
          tone="outline"
          disabled={filling || !sentence.trim()}
          className="shrink-0"
        >
          {filling ? "Reading..." : "Fill form"}
        </Button>
      </form>
      {fillNote && (
        <p role="status" className="mt-2 text-sm text-muted">
          {fillNote}
        </p>
      )}
    </section>
  );
};

export default InputTodo;
