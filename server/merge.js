const { validateTodo } = require("./validation");

const FIELDS = ["description", "due_date", "priority", "category", "completed", "recurrence"];

// Merges an edit made on an older copy into the row as it is now. `base` is the copy the edit started from.
// A field the editor left alone keeps its current value. A field both sides changed takes the editor's value,
// and `replaced` holds what it overwrote, so the client can say so. All three are validateTodo values.
function mergeEdit({ current, base, sent }) {
  const merged = {};
  const replaced = {};
  for (const field of FIELDS) {
    const edited = sent[field] !== base[field];
    merged[field] = edited ? sent[field] : current[field];
    if (edited && current[field] !== base[field] && current[field] !== sent[field]) {
      replaced[field] = current[field];
    }
  }
  // One side added a repeat while the other removed the due date it needs.
  if (validateTodo(merged).error) merged.recurrence = null;
  return { merged, replaced };
}

module.exports = { mergeEdit };
