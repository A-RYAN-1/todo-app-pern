import { API_URL } from "../config";
import { useEffect, useState } from "react";
import { authHeader, localDate } from "../api";
import { normalizeReminders } from "../repeat";
import Icon from "./Icon";
import { Button } from "../ui";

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
// Reminders on the device are opt-in (src/push.js). `onOpenOverdue` jumps to the Overdue list.
const Reminders = ({ todos, push, onOpenOverdue }) => {
  const [reminders, setReminders] = useState(normalizeReminders(null));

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
      } catch {
        // reminders are a convenience; the list itself still works
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [todos]);

  const total = reminders.overdue.length + reminders.today.length + reminders.tomorrow.length;
  if (total === 0) return null;

  return (
    <section
      aria-label="Reminders"
      className="mb-4 rounded-2xl border border-line bg-surface p-3 pl-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="flex min-w-0 gap-3 py-2">
          <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-warn" />
          <ul className="space-y-1">
            <Group title="Overdue" todos={reminders.overdue} tone="text-danger" />
            <Group title="Due today" todos={reminders.today} tone="text-warn" />
            <Group title="Due tomorrow" todos={reminders.tomorrow} tone="text-info" />
          </ul>
        </div>
        <div className="flex shrink-0 flex-col gap-1 pl-8 sm:pl-0">
          {reminders.overdue.length > 0 && onOpenOverdue && (
            <Button tone="outline" onClick={onOpenOverdue}>
              View overdue
            </Button>
          )}
          {push?.state === "off" && (
            <Button tone="quiet" disabled={push.busy} onClick={push.toggle}>
              Remind me on this device
            </Button>
          )}
        </div>
      </div>
    </section>
  );
};

export default Reminders;
