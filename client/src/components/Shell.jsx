import Icon from "./Icon";
import { SMART_LISTS, categoryView, countIn, sharedView } from "../lists";
import { categoryOptions } from "../categories";
import { Button, Sheet, inputClass } from "../ui";

const itemClass = (active) =>
  `flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors ${
    active ? "bg-accent/10 font-semibold text-ink" : "text-ink hover:bg-sunken"
  }`;

// Smart lists, then the user's categories, each with a count of open or matching tasks.
export const ListNav = ({ label, todos, view, onPick, today, shared = [], onNewList }) => (
  <nav aria-label={label} className="space-y-1">
    {SMART_LISTS.map((list) => (
      <button
        key={list.id}
        type="button"
        className={itemClass(view === list.id)}
        aria-current={view === list.id ? "page" : undefined}
        onClick={() => onPick(list.id)}
      >
        <Icon name={list.icon} className="h-5 w-5" />
        <span className="flex-1">{list.label}</span>
        <span className="text-xs text-muted">{countIn(todos, list.id, today)}</span>
      </button>
    ))}
    <p className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted">Lists</p>
    {categoryOptions(todos).map((name) => {
      const id = categoryView(name);
      return (
        <button
          key={name}
          type="button"
          className={itemClass(view === id)}
          aria-current={view === id ? "page" : undefined}
          onClick={() => onPick(id)}
        >
          <Icon name="tag" className="h-5 w-5" />
          <span className="flex-1">{name}</span>
          <span className="text-xs text-muted">{countIn(todos, id, today)}</span>
        </button>
      );
    })}
    <p className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted">
      Shared
    </p>
    {shared.map((list) => {
      const id = sharedView(list.list_id);
      return (
        <button
          key={list.list_id}
          type="button"
          className={itemClass(view === id)}
          aria-current={view === id ? "page" : undefined}
          onClick={() => onPick(id)}
        >
          <Icon name="users" className="h-5 w-5" />
          <span className="flex-1 truncate">{list.name}</span>
          <span className="text-xs text-muted">{list.open_count}</span>
        </button>
      );
    })}
    <button type="button" className={`${itemClass(false)} text-muted`} onClick={onNewList}>
      <Icon name="plus" className="h-5 w-5" />
      New shared list
    </button>
  </nav>
);

export const TopBar = ({ search, onSearch, user, onAccount }) => (
  <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
    <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2">
      <span className="flex items-center gap-2 font-bold">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-accent-ink">
          <Icon name="done" className="h-5 w-5" />
        </span>
        <span className="hidden sm:inline">Tasks</span>
      </span>
      <label className="relative flex-1">
        <Icon
          name="search"
          className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-muted"
        />
        <input
          type="search"
          className={`${inputClass} pl-10`}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search tasks"
          aria-label="Search todos"
        />
      </label>
      <button
        type="button"
        onClick={onAccount}
        aria-label={`Account: ${user}`}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sunken font-bold uppercase text-ink hover:opacity-80"
      >
        {(user || "?").charAt(0)}
      </button>
    </div>
  </header>
);

const BAR_ITEMS = [
  { id: "today", label: "Today", icon: "today" },
  { id: "upcoming", label: "Upcoming", icon: "calendar" },
];

export const BottomBar = ({ view, onPick, onLists, onAccount }) => {
  const tab = (active) =>
    `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium ${
      active ? "text-accent" : "text-muted"
    }`;
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {BAR_ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={tab(view === item.id)}
          aria-current={view === item.id ? "page" : undefined}
          onClick={() => onPick(item.id)}
        >
          <Icon name={item.icon} className="h-6 w-6" />
          {item.label}
        </button>
      ))}
      <button type="button" className={tab(false)} onClick={onLists}>
        <Icon name="list" className="h-6 w-6" />
        Lists
      </button>
      <button type="button" className={tab(false)} onClick={onAccount}>
        <Icon name="user" className="h-6 w-6" />
        Account
      </button>
    </nav>
  );
};

const THEMES = [
  { id: "system", label: "System" },
  { id: "light", label: "Light", icon: "sun" },
  { id: "dark", label: "Dark", icon: "moon" },
];

export const AccountSheet = ({
  user,
  theme,
  waiting,
  push,
  onTheme,
  onExport,
  onImport,
  onLogout,
  onClose,
}) => (
  <Sheet title="Account" onClose={onClose}>
    <p className="mb-5 text-sm text-muted">
      Signed in as <span className="font-semibold text-ink">{user}</span>
    </p>
    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Theme</p>
    <div role="group" aria-label="Theme" className="mb-5 grid grid-cols-3 gap-2">
      {THEMES.map((t) => (
        <Button
          key={t.id}
          tone={theme === t.id ? "primary" : "outline"}
          aria-pressed={theme === t.id}
          onClick={() => onTheme(t.id)}
        >
          {t.label}
        </Button>
      ))}
    </div>
    {push && push.state !== "unavailable" && (
      <div className="mb-5">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
          Reminders on this device
        </p>
        {push.state === "blocked" ? (
          <p className="text-sm text-muted">
            Notifications are blocked for this site. Allow them in the browser to get reminders.
          </p>
        ) : (
          <>
            <Button tone="outline" className="w-full" disabled={push.busy} onClick={push.toggle}>
              {push.state === "on" ? "Turn off reminders" : "Turn on reminders"}
            </Button>
            <p className="mt-2 text-xs text-muted">
              {push.state === "on" ? "On. " : ""}Due and overdue tasks notify this device from 8 in
              the morning, even with the app closed.
            </p>
          </>
        )}
      </div>
    )}
    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Your data</p>
    <div className="mb-5 space-y-1">
      <button
        type="button"
        className={itemClass(false)}
        onClick={onExport}
        title="Export your todos as a JSON file"
      >
        <Icon name="download" className="h-5 w-5" />
        Export todos
      </button>
      <input type="file" accept=".json" onChange={onImport} className="hidden" id="import-input" />
      <label
        htmlFor="import-input"
        className={`${itemClass(false)} cursor-pointer`}
        title="Import todos from a JSON file"
      >
        <Icon name="upload" className="h-5 w-5" />
        Import todos
      </label>
    </div>
    {waiting > 0 && (
      <p className="mb-3 text-sm text-danger">
        {waiting === 1 ? "1 change has" : `${waiting} changes have`} not reached the server. Logging
        out removes {waiting === 1 ? "it" : "them"} from this device.
      </p>
    )}
    <Button tone="outline" className="w-full text-danger" onClick={onLogout}>
      <Icon name="logout" className="h-5 w-5" />
      {waiting > 0 ? "Logout and discard" : "Logout"}
    </Button>
  </Sheet>
);
