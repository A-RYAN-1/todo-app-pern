// Lets the app itself open without a network. Only this site's page and its build files are kept here;
// the API is another origin and is never touched (the tasks are kept by src/sync.js).
const CACHE = "todo-app";
const PAGE = "/";

// Keeps the page together with the files it names, and drops files of older builds.
async function keep(response) {
  const html = await response.clone().text();
  const files = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
  const cache = await caches.open(CACHE);
  const missing = [];
  for (const file of files) if (!(await cache.match(file))) missing.push(file);
  await cache.addAll(missing); // all or nothing, so a page is never kept without its files
  await cache.put(PAGE, response);
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url);
    if (pathname !== PAGE && !files.includes(pathname)) await cache.delete(request);
  }
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(fetch(PAGE, { cache: "no-cache" }).then(keep));
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const isPage = new URL(request.url).pathname === PAGE;
          if (response.ok && isPage) event.waitUntil(keep(response.clone()).catch(() => {}));
          return response;
        })
        .catch(async () => (await caches.match(PAGE)) || Response.error())
    );
    return;
  }
  event.respondWith(caches.match(request).then((kept) => kept || fetch(request)));
});

// Reminders sent by the API (server/push.js). Where the API lives comes in this file's address.
const API = new URL(self.location.href).searchParams.get("api");
self.addEventListener("push", (event) => {
  const { title, body, taskId, listId, actions } = event.data.json();
  const buttons = actions && API;
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag: `task-${taskId}`,
      icon: "/favicon.ico",
      data: { taskId, listId, tokens: actions },
      // Browsers without buttons ignore these, and a tap still opens the task.
      actions: buttons
        ? [
            { action: "done", title: "Done" },
            { action: "tomorrow", title: "Tomorrow" },
          ]
        : [],
    })
  );
});

// Does a reminder's button with the app closed, and says so only when it did not work.
async function act(token) {
  try {
    const response = await fetch(`${API}/push/act`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (!response.ok) throw new Error(String(response.status));
  } catch {
    await self.registration.showNotification("That did not work", {
      body: "Open the app to change the task.",
      icon: "/favicon.ico",
      data: {},
    });
  }
}

// Opens the task in the tab that is already there, or in a new one.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { taskId, listId, tokens } = event.notification.data;
  if (event.action && tokens?.[event.action]) {
    event.waitUntil(act(tokens[event.action]));
    return;
  }
  // A shared task opens its list; a personal one opens the task itself.
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((tabs) => {
      if (tabs.length === 0) {
        return self.clients.openWindow(listId ? `/?list=${listId}` : `/?task=${taskId}`);
      }
      tabs[0].postMessage(listId ? { openList: listId } : { openTask: taskId });
      return tabs[0].focus();
    })
  );
});
