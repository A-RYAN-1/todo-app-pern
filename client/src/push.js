// Web push for this device: opt in, opt out, and whose reminders this browser is getting.
import { useCallback, useEffect, useState } from "react";
import { call } from "./api";

const OWNER_KEY = "todo-push";

export const pushSupported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export function keyBytes(base64url) {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4)), (c) =>
    c.charCodeAt(0)
  );
}

// Undefined where there is no service worker (development), never a promise that waits for one.
async function manager() {
  if (!pushSupported()) return undefined;
  return (await navigator.serviceWorker.getRegistration())?.pushManager;
}

async function turnOn(user) {
  if ((await Notification.requestPermission()) !== "granted") return "blocked";
  const push = await manager();
  const { publicKey } = await call("/push/key");
  // An older subscription may be tied to another key, so start clean.
  await (await push.getSubscription())?.unsubscribe();
  const subscription = await push.subscribe({
    userVisibleOnly: true,
    applicationServerKey: keyBytes(publicKey),
  });
  await call("/push/subscriptions", {
    method: "POST",
    body: {
      ...subscription.toJSON(),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  });
  localStorage.setItem(OWNER_KEY, user);
  return "on";
}

// The browser forgets the subscription first, so this works offline; a server that was not told
// drops it the next time the push service answers that it is gone.
export async function turnOff() {
  localStorage.removeItem(OWNER_KEY);
  const subscription = await (await manager())?.getSubscription();
  if (!subscription) return;
  const { endpoint } = subscription;
  await subscription.unsubscribe();
  await call("/push/subscriptions", { method: "DELETE", body: { endpoint } });
}

// state: "unavailable" (say nothing), "off", "on" or "blocked".
export function usePush(user, onError) {
  const [state, setState] = useState("unavailable");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const push = await manager();
      if (!push) return;
      if (Notification.permission === "denied") return live && setState("blocked");
      const subscription = await push.getSubscription();
      if (subscription && localStorage.getItem(OWNER_KEY) === user) return live && setState("on");
      await call("/push/key"); // fails where the server has no keys, and the option stays hidden
      if (live) setState("off");
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [user]);

  const toggle = useCallback(async () => {
    setBusy(true);
    try {
      if (state === "on") {
        await turnOff();
        setState("off");
      } else setState(await turnOn(user));
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }, [state, user, onError]);

  return { state, busy, toggle };
}
