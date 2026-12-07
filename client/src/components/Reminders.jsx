import { API_URL } from "../config";
import { useEffect, useState } from "react";
import { authHeader, localDate } from "../api";
import { normalizeReminders, toNotify } from "../repeat";
import Icon from "./Icon";
import { Button } from "../ui";

const NOTIFIED_KEY = "todo-notified";
const notificationsSupported = () => typeof window !== "undefined" && "Notification" in window;

// Ids already notified today, kept in this browser only.
function readNotified(day) {
  try {
    const stored = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || "null");
    return stored && stored.day === day && Array.isArray(stored.ids) ? stored.ids : [];
  } catch {
    return [];
  }
}

function writeNotified(day, ids) {
  try {
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify({ day, ids }));
  } catch {
    // storage unavailable: the worst case is a repeated notification
  }
}

const Group = ({ title, todos, tone }) =>
  todos.length === 0 ? null : (
    <li className="text-sm">
      <span className={`font-semibold ${tone}`}>
        {title} ({todos.length})
      </span>
      <span className="text-muted"> {todos.map((t) => t.description).join(", ")}</span>
    </li>
  );

// Overdue, due today and due tomorrow, worked out by the server from the user's own date.
// Browser notifications are opt-in and sent once a day. `onOpenOverdue` jumps to the Overdue list.
const Reminders = ({ todos, onOpenOverdue }) => {
  const [reminders, setReminders] = useState(normalizeReminders(null));
  const [permission, setPermission] = useState(
    notificationsSupported() ? Notification.permission : "denied"
  );

  useEffect(() => {
    let cancelled = false;
    const day = localDate();
    (async () => {
      try {
        const response = await fetch(`${API_URL}/todos/reminders?today=${day}`, {
          headers: authHeader(),
        });
        if (!response.ok || cancelled) return;
        const data = normalizeReminders(await response.json());
        if (cancelled) return;
        setReminders(data);
        if (notificationsSupported() && Notification.permission === "granted") {
          const seen = readNotified(day);
          const fresh = toNotify(data, seen);
          fresh.forEach((todo) => {
            new Notification(`Todo reminder: ${todo.description}`, {
              body: `Due ${todo.due_date} | Priority ${todo.priority}`,
            });
          });
          if (fresh.length) writeNotified(day, [...seen, ...fresh.map((t) => t.todo_id)]);
        }
      } catch {
        // reminders are a convenience; the list itself still works
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [todos]);

  const turnOn = async () => setPermission(await Notification.requestPermission());

  const total = reminders.overdue.length + reminders.today.length + reminders.tomorrow.length;
  const canAsk = notificationsSupported() && permission === "default";
  if (total === 0 && !canAsk) return null;

  return (
    <section
      aria-label="Reminders"
      className="mb-4 rounded-2xl border border-line bg-surface p-3 pl-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="flex min-w-0 gap-3 py-2">
          <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-warn" />
          {total === 0 ? (
            <p className="text-sm text-muted">Nothing is overdue or due by tomorrow.</p>
          ) : (
            <ul className="space-y-1">
              <Group title="Overdue" todos={reminders.overdue} tone="text-danger" />
              <Group title="Due today" todos={reminders.today} tone="text-warn" />
              <Group title="Due tomorrow" todos={reminders.tomorrow} tone="text-info" />
            </ul>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-1 pl-8 sm:pl-0">
          {reminders.overdue.length > 0 && onOpenOverdue && (
            <Button tone="outline" onClick={onOpenOverdue}>
              View overdue
            </Button>
          )}
          {canAsk && (
            <Button tone="quiet" onClick={turnOn}>
              Turn on browser reminders
            </Button>
          )}
        </div>
      </div>
    </section>
  );
};

export default Reminders;
