// Smart lists: which tasks belong to Today, Upcoming, Overdue and so on. Dates are YYYY-MM-DD strings
// on the user's own clock, so comparing them as text is comparing days.
export const SMART_LISTS = [
  { id: "all", label: "All tasks", icon: "inbox" },
  { id: "today", label: "Today", icon: "today" },
  { id: "upcoming", label: "Upcoming", icon: "calendar" },
  { id: "overdue", label: "Overdue", icon: "alert" },
  { id: "done", label: "Completed", icon: "done" },
];

export const categoryView = (name) => `cat:${name}`;

// A shared list is a view of its own: "list:12". sharedIdOf gives the id back, or null for any other view.
export const sharedView = (id) => `list:${id}`;
export const sharedIdOf = (view) => (/^list:\d+$/.test(view) ? Number(view.slice(5)) : null);

export const canEdit = (role) => role === "owner" || role === "editor";

const dayOf = (todo) => (todo.due_date ? todo.due_date.split("T")[0] : null);

export function inView(todo, view, today) {
  const day = dayOf(todo);
  switch (view) {
    case "all":
      return true;
    case "today":
      return !todo.completed && day === today;
    case "upcoming":
      return !todo.completed && day !== null && day > today;
    case "overdue":
      return !todo.completed && day !== null && day < today;
    case "done":
      return Boolean(todo.completed);
    default:
      return view.startsWith("cat:") && todo.category === view.slice(4);
  }
}

export const countIn = (todos, view, today) => todos.filter((t) => inView(t, view, today)).length;

export function viewTitle(view) {
  const smart = SMART_LISTS.find((l) => l.id === view);
  return smart ? smart.label : view.replace(/^cat:/, "");
}

const addDays = (day, n) => {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + n));
  return date.toISOString().slice(0, 10);
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "Today", "Tomorrow", "Yesterday", otherwise "12 Nov".
export function friendlyDate(day, today) {
  if (!day) return "";
  if (day === today) return "Today";
  if (day === addDays(today, 1)) return "Tomorrow";
  if (day === addDays(today, -1)) return "Yesterday";
  const [, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}
