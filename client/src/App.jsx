import { useState, useCallback, useEffect } from "react";
import InputTodo from "./components/InputTodo";
import ListTodos from "./components/ListTodos";
import Reminders from "./components/Reminders";
import Login from "./components/Login";
import { AccountSheet, BottomBar, ListNav, TopBar } from "./components/Shell";
import { call, localDate } from "./api";
import { inView, sharedIdOf, viewTitle, sharedView } from "./lists";
import SharedList, { NewListSheet } from "./components/SharedList";
import SyncStatus from "./components/SyncStatus";
import { USER_KEY, clearStore, signedInUser } from "./sync";
import { useTodoSync } from "./useTodoSync";
import { turnOff, usePush } from "./push";
import { applyTheme, getTheme } from "./theme";
import { ErrorState, Sheet, Skeleton, ToastProvider } from "./ui";

const App = () => {
  // A stored token keeps the login over a reload; the server's 401 is what ends it.
  const [user, setUser] = useState(signedInUser);

  // Signing in or out in another tab applies to this one too.
  useEffect(() => {
    const onStorage = (event) => event.key === USER_KEY && setUser(signedInUser());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  const login = (username, token) => {
    const name = username.trim();
    localStorage.setItem("token", token);
    localStorage.setItem(USER_KEY, name);
    setUser(name);
  };

  if (user === null) return <Login login={login} />;
  return <Home key={user} user={user} onSignOut={signOut} />;
};

const Home = ({ user, onSignOut }) => {
  const [lists, setLists] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  // A push about a shared list opens it: "/?list=7" when the app was closed.
  const [view, setView] = useState(() => {
    const id = Number(new URLSearchParams(window.location.search).get("list"));
    return id ? sharedView(id) : "all";
  });
  const [sheet, setSheet] = useState(null);
  const [notice, setNotice] = useState("");
  const [theme, setTheme] = useState(getTheme);
  // The task a reminder was about: from the address when the app was closed, from the worker when open.
  const [openTask, setOpenTask] = useState(
    () => Number(new URLSearchParams(window.location.search).get("task")) || null
  );
  const push = usePush(user, setNotice);
  // An expired login keeps the saved list and waiting changes for the next sign-in; Logout removes them.
  const sync = useTodoSync(user, onSignOut);
  const { todos, loaded, loadError, offline, waiting, mutate, refresh: getTodos } = sync;

  useEffect(() => {
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
    const onMessage = (event) => {
      if (event.data?.openList) return setView(sharedView(event.data.openList));
      if (!event.data?.openTask) return;
      setView("all");
      setSearchTerm("");
      setPriorityFilter("All");
      setOpenTask(event.data.openTask);
    };
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", onMessage);
  }, []);

  const logout = async () => {
    // Whoever uses this browser next must not get these reminders.
    if (push.state === "on") await turnOff().catch(() => {});
    clearStore(user);
    onSignOut();
  };

  // The lists shared with this user; a failure leaves the sidebar as it was.
  const getLists = useCallback(async () => {
    try {
      setLists(await call("/lists"));
    } catch {
      // the personal list still works without the sidebar section
    }
  }, []);

  // After the first load, and again when the connection is back.
  useEffect(() => {
    const start = async () => {
      if (loaded && !offline) await getLists();
    };
    start();
  }, [loaded, offline, getLists]);

  const today = localDate();
  const filteredTodos = todos.filter((todo) => {
    const description = todo.description || "";
    const matchesSearch = description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesPriority = priorityFilter === "All" || todo.priority === priorityFilter;
    return matchesSearch && matchesPriority && inView(todo, view, today);
  });

  const filtering = searchTerm !== "" || priorityFilter !== "All" || view !== "all";

  const exportTodos = async () => {
    let data;
    try {
      data = await call("/export");
    } catch (err) {
      setNotice(err.message);
      setSheet(null);
      return;
    }
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "todos.json";
    a.click();
  };

  const importTodos = async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    let imported;
    try {
      imported = JSON.parse(await file.text());
    } catch {
      setNotice("That file is not valid JSON");
      return;
    }
    setSheet(null);
    try {
      await call("/import", { method: "POST", body: { todos: imported } });
    } catch (err) {
      setNotice(err.message);
      return;
    }
    setNotice("");
    getTodos();
  };

  const sharedId = sharedIdOf(view);
  const title = sharedId ? "" : viewTitle(view);
  const newList = () => setSheet("new-list");

  const pick = (id) => {
    setView(id);
    setSheet(null);
  };

  const emptyCopy =
    searchTerm || priorityFilter !== "All"
      ? { title: "Nothing matches", hint: "Clear the search or the priority filter." }
      : view === "all"
        ? { title: "No tasks yet", hint: "Add your first task above." }
        : { title: "Nothing here", hint: "Tasks that fit this list will show up here." };

  return (
    <ToastProvider>
      <TopBar
        search={searchTerm}
        onSearch={setSearchTerm}
        user={user}
        onAccount={() => setSheet("account")}
      />
      <div className="mx-auto flex max-w-5xl gap-8 px-4 pb-28 pt-6 md:pb-10">
        <aside className="sticky top-20 hidden h-fit w-56 shrink-0 md:block">
          <ListNav
            label="Lists"
            todos={todos}
            view={view}
            onPick={pick}
            today={today}
            shared={lists}
            onNewList={newList}
          />
        </aside>
        <main className="min-w-0 max-w-2xl flex-1">
          {sharedId ? (
            <SharedList
              key={sharedId}
              listId={sharedId}
              onChanged={getLists}
              onGone={() => {
                setView("all");
                getLists();
              }}
            />
          ) : (
            <>
              <div className="mb-4 flex items-end justify-between gap-3">
                <h1 className="text-2xl font-bold">{title}</h1>
                <select
                  className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm text-ink"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  title="Filter by priority"
                  aria-label="Filter by priority"
                >
                  <option value="All">All priorities</option>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
              {notice && (
                <p
                  role="alert"
                  className="mb-4 rounded-xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger"
                >
                  {notice}
                </p>
              )}
              {loadError && loaded && !offline && (
                <p
                  role="alert"
                  className="mb-4 rounded-xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger"
                >
                  {loadError}
                </p>
              )}
              <SyncStatus
                offline={offline}
                sending={sync.sending}
                serverDown={sync.serverDown}
                loaded={loaded}
                waiting={waiting}
                notes={sync.notes}
                onRetry={getTodos}
                onDismiss={sync.dismissNote}
              />
              {loaded && !offline && (
                <Reminders todos={todos} push={push} onOpenOverdue={() => pick("overdue")} />
              )}
              <InputTodo mutate={mutate} todos={todos} />
              {!loaded && loadError ? (
                <ErrorState message={loadError} onRetry={getTodos} />
              ) : !loaded ? (
                <div className="space-y-2" aria-label="Loading tasks">
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                </div>
              ) : (
                <ListTodos
                  todos={filteredTodos}
                  allTodos={todos}
                  getTodos={getTodos}
                  openTask={openTask}
                  onOpened={() => setOpenTask(null)}
                  mutate={mutate}
                  offline={offline}
                  canReorder={!filtering && !offline && waiting === 0}
                  emptyTitle={emptyCopy.title}
                  emptyHint={emptyCopy.hint}
                />
              )}
            </>
          )}
        </main>
      </div>
      <BottomBar
        view={view}
        onPick={pick}
        onLists={() => setSheet("lists")}
        onAccount={() => setSheet("account")}
      />
      {sheet === "lists" && (
        <Sheet title="Lists" onClose={() => setSheet(null)}>
          <ListNav
            label="All lists"
            todos={todos}
            view={view}
            onPick={pick}
            today={today}
            shared={lists}
            onNewList={newList}
          />
        </Sheet>
      )}
      {sheet === "new-list" && (
        <NewListSheet
          onClose={() => setSheet(null)}
          onCreated={(id) => {
            getLists();
            setView(`list:${id}`);
            setSheet(null);
          }}
        />
      )}
      {sheet === "account" && (
        <AccountSheet
          user={user}
          theme={theme}
          onTheme={(choice) => {
            applyTheme(choice);
            setTheme(choice);
          }}
          push={push}
          onExport={exportTodos}
          onImport={importTodos}
          waiting={waiting}
          onLogout={logout}
          onClose={() => setSheet(null)}
        />
      )}
    </ToastProvider>
  );
};

export default App;
