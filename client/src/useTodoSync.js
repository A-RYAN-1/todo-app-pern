import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_URL } from "./config";
import { authHeader, errorMessage } from "./api";
import {
  applyQueue,
  change,
  isStoreKey,
  readStore,
  sendQueue,
  TIMEOUT_MS,
  updateStore,
} from "./sync";

const RETRY_MS = 30000;

// The signed-in user's personal list: what to show, whether it is up to date, and how to change it.
export function useTodoSync(user, onExpired) {
  const [store, setStore] = useState(() => readStore(user));
  const [offline, setOffline] = useState(() => navigator.onLine === false);
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [serverDown, setServerDown] = useState(false);
  const newestLoad = useRef(0);

  const reread = useCallback(
    () =>
      setStore((shown) => {
        const stored = readStore(user);
        return JSON.stringify(stored) === JSON.stringify(shown) ? shown : stored;
      }),
    [user]
  );

  // Sends the waiting changes. True when the server could be reached with a valid login.
  const send = useCallback(async () => {
    reread();
    setSending(true);
    const end = await sendQueue(user, reread);
    setSending(false);
    setServerDown(end === "later");
    if (end === "expired") onExpired();
    if (end === "offline") setOffline(true);
    return end === "done" || end === "later";
  }, [user, reread, onExpired]);

  const load = useCallback(async () => {
    const id = ++newestLoad.current;
    let response;
    try {
      response = await fetch(`${API_URL}/todos`, {
        headers: authHeader(),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      setOffline(true);
      setLoadError("No connection, and this device has no saved copy of your tasks yet.");
      return;
    }
    setOffline(false);
    if (response.status === 401) {
      onExpired();
      return;
    }
    if (!response.ok) {
      setLoadError(await errorMessage(response, "Could not load todos"));
      return;
    }
    const todos = await response.json();
    // An older answer must not replace a newer one.
    if (id !== newestLoad.current) return;
    updateStore(user, () => ({ todos }));
    setLoadError("");
    reread();
  }, [user, reread, onExpired]);

  const refresh = useCallback(async () => {
    if (await send()) await load();
  }, [send, load]);

  const mutate = useCallback(
    (op) =>
      change(user, op, async () => {
        // The list is fetched again in the background; the change itself is already settled.
        if (await send()) load();
      }),
    [user, send, load]
  );

  useEffect(() => {
    const start = async () => {
      await null; // state changes belong after the first paint, not inside the effect
      await refresh();
      // Offline with nothing saved: load() is what words the error.
      if (readStore(user).todos === null) await load();
    };
    start();
  }, [refresh, load, user]);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const onStorage = (event) => isStoreKey(event.key, user) && reread();
    window.addEventListener("online", refresh);
    window.addEventListener("offline", goOffline);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("storage", onStorage);
    };
  }, [refresh, reread, user]);

  const waiting = store.queue.length;
  useEffect(() => {
    if (!offline && waiting === 0) return undefined;
    const timer = setInterval(refresh, RETRY_MS);
    return () => clearInterval(timer);
  }, [offline, waiting, refresh]);

  const dismissNote = (id) => {
    updateStore(user, ({ notes }) => ({ notes: notes.filter((n) => n.id !== id) }));
    reread();
  };

  return {
    todos: useMemo(() => applyQueue(store.todos, store.queue), [store]),
    loaded: store.todos !== null,
    loadError,
    offline,
    sending,
    serverDown,
    waiting,
    notes: store.notes,
    dismissNote,
    refresh,
    mutate,
  };
}
