import { API_URL } from "./config";
import { useState, useCallback, useEffect } from "react";
import InputTodo from "./components/InputTodo";
import ListTodos from "./components/ListTodos";
import Reminders from "./components/Reminders";
import Login from "./components/Login";
import { AccountSheet, BottomBar, ListNav, TopBar } from "./components/Shell";
import { authHeader, call, errorMessage, localDate } from "./api";
import { inView, sharedIdOf, viewTitle } from "./lists";
import SharedList, { NewListSheet } from "./components/SharedList";
import { applyTheme, getTheme } from "./theme";
import { ErrorState, Sheet, Skeleton, ToastProvider } from "./ui";

const USER_KEY = "todo-user";

const App = () => {
  const [todos, setTodos] = useState([]);
  const [lists, setLists] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [view, setView] = useState("all");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [notice, setNotice] = useState("");
  const [theme, setTheme] = useState(getTheme);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem(USER_KEY);
    setIsAuthenticated(false);
    setUser(null);
    setTodos([]);
    setLists([]);
    setView("all");
    setLoaded(false);
    setSheet(null);
  }, []);

  const getTodos = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/todos`, { headers: authHeader() });
      if (response.status === 401) {
        logout();
        return false;
      }
      if (!response.ok) throw new Error(await errorMessage(response, "Could not load todos"));
      setTodos(await response.json());
      setLoadError("");
      setLoaded(true);
      return true;
    } catch (err) {
      setLoadError(err.message);
      return false;
    }
  }, [logout]);

  // The lists shared with this user; a failure leaves the sidebar as it was.
  const getLists = useCallback(async () => {
    try {
      setLists(await call("/lists"));
    } catch {
      // the personal list still works without the sidebar section
    }
  }, []);

  // A reload keeps the login: a stored token is tried before the sign-in form is shown.
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;
    (async () => {
      if (await getTodos()) {
        setUser(localStorage.getItem(USER_KEY) || "you");
        setIsAuthenticated(true);
        getLists();
      }
    })();
  }, [getTodos, getLists]);

  const login = (username, token) => {
    localStorage.setItem("token", token);
    localStorage.setItem(USER_KEY, username);
    setIsAuthenticated(true);
    setUser(username);
    getTodos().then((ok) => ok && getLists());
  };

  const today = localDate();
  const filteredTodos = todos.filter((todo) => {
    const description = todo.description || "";
    const matchesSearch = description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesPriority = priorityFilter === "All" || todo.priority === priorityFilter;
    return matchesSearch && matchesPriority && inView(todo, view, today);
  });

  const filtering = searchTerm !== "" || priorityFilter !== "All" || view !== "all";

  const exportTodos = async () => {
    const response = await fetch(`${API_URL}/export`, { headers: authHeader() });
    if (!response.ok) {
      setNotice(await errorMessage(response, "Export failed"));
      return;
    }
    const data = await response.json();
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
    const response = await fetch(`${API_URL}/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeader() },
      body: JSON.stringify({ todos: imported }),
    });
    if (!response.ok) {
      setNotice(await errorMessage(response, "Import failed"));
      return;
    }
    getTodos();
    setSheet(null);
  };

  const sharedId = sharedIdOf(view);
  const title = sharedId ? "" : viewTitle(view);
  const newList = () => setSheet("new-list");

  const pick = (id) => {
    setView(id);
    setSheet(null);
  };

  if (!isAuthenticated) return <Login login={login} />;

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
              {loadError && loaded && (
                <p
                  role="alert"
                  className="mb-4 rounded-xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger"
                >
                  {loadError}
                </p>
              )}
              <Reminders todos={todos} onOpenOverdue={() => pick("overdue")} />
              <InputTodo getTodos={getTodos} todos={todos} />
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
                  canReorder={!filtering}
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
          onExport={exportTodos}
          onImport={importTodos}
          onLogout={logout}
          onClose={() => setSheet(null)}
        />
      )}
    </ToastProvider>
  );
};

export default App;
