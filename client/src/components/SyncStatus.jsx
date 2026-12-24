import Icon from "./Icon";
import { friendlyDate } from "../lists";
import { repeatLabel } from "../repeat";
import { localDate } from "../api";
import { Button, IconButton } from "../ui";

const changes = (n) => `${n} ${n === 1 ? "change" : "changes"}`;

const REPLACED = {
  description: (v) => `text "${v}"`,
  due_date: (v) => (v ? `due date ${friendlyDate(v.slice(0, 10), localDate())}` : "no due date"),
  priority: (v) => `priority ${v}`,
  category: (v) => (v ? `category ${v}` : "no category"),
  completed: (v) => (v ? "marked done" : "not done"),
  recurrence: (v) => repeatLabel(v).toLowerCase() || "no repeat",
};

function noteText(note) {
  if (note.kind === "gone") {
    return `"${note.description}" was deleted on another device, so your edit was not saved.`;
  }
  if (note.kind === "refused") return `"${note.description}" was not saved: ${note.message}.`;
  const values = Object.entries(note.replaced).map(([field, value]) => REPLACED[field](value));
  return `Your edit of "${note.description}" replaced a newer change from another device: ${values.join(", ")}.`;
}

// Says when the list is a saved copy, how many changes wait on this device, and what a late sync overwrote.
const SyncStatus = ({
  offline,
  serverDown,
  loaded,
  sending,
  waiting,
  notes,
  onRetry,
  onDismiss,
}) => (
  <section aria-label="Sync status" aria-live="polite">
    {((offline && (loaded || waiting > 0)) || (serverDown && waiting > 0)) && (
      <div className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-sunken p-3 pl-4">
        <Icon name="offline" className="h-5 w-5 shrink-0 text-muted" />
        <p className="min-w-0 flex-1 text-sm">
          <span className="font-semibold">
            {navigator.onLine ? "Cannot reach the server. " : "You are offline. "}
          </span>
          {waiting > 0
            ? `${changes(waiting)} saved on this device, to be sent when the connection is back.`
            : "This is your last saved list. You can still add and edit tasks."}
        </p>
        <Button tone="outline" className="shrink-0" onClick={onRetry} disabled={sending}>
          Try now
        </Button>
      </div>
    )}
    {notes.map((note) => (
      <div
        key={note.id}
        className="mb-4 flex items-start gap-3 rounded-2xl border border-line bg-surface p-3 pl-4"
      >
        <Icon name="alert" className="mt-3 h-5 w-5 shrink-0 text-warn" />
        <p className="min-w-0 flex-1 break-words py-3 text-sm">{noteText(note)}</p>
        <IconButton
          icon="close"
          label={`Dismiss note about ${note.description}`}
          onClick={() => onDismiss(note.id)}
        />
      </div>
    ))}
  </section>
);

export default SyncStatus;
