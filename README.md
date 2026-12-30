<p align="center">
  <img src="docs/images/logo.svg" width="88" alt="todo-app-pern logo">
</p>

<h1 align="center">todo-app-pern</h1>

<p align="center">
  A todo app with accounts: PostgreSQL, Express, React and Node, deployed on free tiers.<br>
  Log in, add tasks with a due date, priority and category, tick them off, filter, and export or import them as JSON.
</p>

<p align="center">
  <a href="https://todo-app-pern-gamma.vercel.app"><strong>Live demo</strong></a>
  &middot;
  <a href="#try-it-live">Demo login</a>
  &middot;
  <a href="#how-it-works">How it works</a>
  &middot;
  <a href="#run-it-locally">Run locally</a>
  &middot;
  <a href="#api-reference">API reference</a>
</p>

<p align="center">
  <a href="https://github.com/A-RYAN-1/todo-app-pern/actions/workflows/ci.yml"><img src="https://github.com/A-RYAN-1/todo-app-pern/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/A-RYAN-1/todo-app-pern/actions/workflows/uptime.yml"><img src="https://github.com/A-RYAN-1/todo-app-pern/actions/workflows/uptime.yml/badge.svg" alt="Uptime"></a>
  <img src="https://img.shields.io/badge/Node-22-5FA04E?logo=nodedotjs&logoColor=white" alt="Node 22">
  <img src="https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white" alt="Express 4">
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black" alt="React 18">
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 16">
  <img src="https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 3">
  <img src="https://img.shields.io/badge/Vercel-client-000000?logo=vercel&logoColor=white" alt="Vercel">
  <img src="https://img.shields.io/badge/Render-API-46E3B7?logo=render&logoColor=black" alt="Render">
  <img src="https://img.shields.io/badge/Neon-database-00E599?logo=neon&logoColor=black" alt="Neon">
</p>

<p align="center">
  <a href="https://todo-app-pern-gamma.vercel.app">
    <img src="docs/images/list.png" width="90%" alt="The todo list on desktop: a sidebar of smart lists and categories with counts, a reminders banner, the add form and task cards with due, priority and category chips">
  </a>
</p>

<p align="center"><sub>Last updated: 2026-12-30 &middot; Live on free tiers (Vercel, Render, Neon), Fill form (AI helper with a rules fallback), repeating tasks, reminders, subtasks, your own order, shared lists with assignees and offline use</sub></p>

---

## Contents

- [About](#about)
- [Try it live](#try-it-live)
- [Features](#features)
- [Why it exists](#why-it-exists)
- [How it works](#how-it-works)
- [API reference](#api-reference)
- [Engineering quality](#engineering-quality)
- [Run it locally](#run-it-locally)
- [Environment variables](#environment-variables)
- [Deployment](#deployment)
- [Status and roadmap](#status-and-roadmap)
- [Credits](#credits)

## About

A todo list is only useful if it is yours and it is there when you come back. This app gives every person their own account and list: tasks carry a due date, a priority (Low, Medium, High) and a category, overdue ones are outlined in red, and the list can be searched and filtered.

Around that core sit the parts a real service needs: passwords stored as bcrypt hashes, logins that expire, per-user data isolation enforced in every SQL query, input validation on every route, a login rate limit, a health endpoint, an uptime check and a test suite that runs on every push.

## Try it live

Open **https://todo-app-pern-gamma.vercel.app** and sign in:

| Username | Password |
|---|---|
| `demo` | `demo-pass-123` |

This is a public demo account; anything you add there is visible to other visitors, so use your own account (Register on the login page) for anything else. The API runs on Render's free tier and sleeps when idle: the first request after a quiet period takes up to a minute. The page starts waking it as soon as it opens, and the sign-in form says when it is waiting and carries on by itself once the API answers.

Things to try in the first two minutes:

1. Tick **Review the pull request on the API** off and back on: the request goes to `PUT /todos/:id` and the list reloads from the database.
2. Type `re` in the search box and set the priority filter to High: the list narrows on the client.
3. Click the pencil on **Book a dentist appointment**, change the priority and save.
4. Press **Export Todos** to download your list as JSON, then **Import Todos** with the same file to add it back (all or nothing: one bad item rejects the whole file).
5. Log out, then register a new user: you start with an empty list and cannot see the demo user's tasks.

<table>
  <tr>
    <td width="50%"><img src="docs/images/login.png" alt="The login and register page"><p align="center"><sub>Login and register, with the server's message on a failure (<a href="#api-reference">API reference</a>)</sub></p></td>
    <td width="50%"><img src="docs/images/filtered.png" alt="The list filtered by the search text report, with the sidebar and counts unchanged"><p align="center"><sub>Search and priority filter (<a href="#features">features</a>)</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/edit.png" alt="The edit sheet over the list, with description, date, priority, repeat and category fields"><p align="center"><sub>Edit sheet, with the Repeat choice (<a href="#how-it-works">how it works</a>)</sub></p></td>
    <td width="50%"><img src="docs/images/list.png" alt="The full list with one task ticked off"><p align="center"><sub>A completed task struck through (<a href="#engineering-quality">tests</a>)</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/fill-form.png" alt="The add form after typing one sentence and pressing Fill form: description, due date, priority and category are filled in, with a note that the AI helper filled them and that nothing is saved until Add"><p align="center"><sub>Fill form: one sentence fills the fields, nothing is saved until Add (<a href="#features">features</a>, <a href="server/eval/README.md">evaluation</a>)</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/shared-list.png" alt="A shared list called Offsite planning in the sidebar under Shared, opened as an invited editor: two tasks with their priority, author and an assignee picker, edit and delete buttons, and a People button"><p align="center"><sub>A shared list as an invited editor sees it: each card says who added it and who does it (<a href="#features">features</a>)</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/offline.png" alt="The list opened without a network: a banner says you are offline and how many changes are saved on this device, above the add form and the saved tasks"><p align="center"><sub>Offline: the saved list, with a change waiting to be sent (<a href="#features">features</a>)</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/reminders.png" alt="The account sheet with Reminders on this device turned on, above the export and import buttons"><p align="center"><sub>Reminders on this device, turned on from the account sheet (<a href="#features">features</a>)</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/api-docs.png" alt="Swagger UI at /docs listing the API routes grouped as Auth, Todos and Data, with an Authorize button for the token"><p align="center"><sub>Swagger UI at <code>/docs</code>, built from <code>/openapi.json</code> (<a href="#api-reference">API reference</a>)</sub></p></td>
  </tr>
</table>

<sub>Screenshots taken from the live site with the demo account on 2026-12-07 at 1440 px, light theme (sign-in, list, filter, edit sheet and Fill form). Nothing was saved to take them. The shared list was taken on 2026-12-28 the same way, signed in as a second demo account with edit access; the list was deleted straight after. The offline picture was taken on 2026-12-24 with the network switched off; its waiting task was never sent. The earlier screenshots of reminders with a repeat and of subtasks showed the old layout and were removed: the demo account has no subtasks or repeating tasks, so they are not retaken yet. The reminders picture was taken on 2026-12-25; reminders were turned off again straight after.</sub>

## Features

- **A new layout (2026-12-07)**: a top bar with search and account menu, a sidebar of smart lists (All, Today, Upcoming, Overdue, Completed) and your categories with counts, a bottom bar on phones, light and dark themes, an edit sheet, and empty and error states. A reload keeps you signed in. Import, export and log out are in the account menu.

- **Accounts**: register and log in; passwords are hashed with bcrypt; a login is a signed token that expires (7 days by default).
- **Shared lists (2026-12-08)**: make a list, invite another account by username as an editor (can add, tick and delete tasks) or a viewer (read only), change a role or remove someone at any time. A person who was not invited gets 404 and cannot tell the list exists; a viewer who writes gets 403; removing someone cuts access at once. Only the owner invites, removes and deletes; anyone else can leave. Every card shows who added it. Shared lists are flat: no subtasks, repeats or reordering. An owner or editor can assign a task to anyone in the list; that person gets one push on the devices where they turned reminders on, and removing someone clears their assignments. An editor can change a task's text, date, priority and category; the open list refreshes every 5 seconds, and two people changing different fields both keep theirs.
- **Offline use (2026-12-24)**: the app opens without a network and shows your last saved list. You can add, edit, tick and delete tasks; each waits on the device, marked "Not sent yet", over reloads too, and is sent in order when the connection is back. A task added offline lands once even when the first answer was lost. If you edited an old copy, only the fields you changed are written; when you and another device changed the same field, the later one wins and a note shows what it replaced. Logging out removes the saved data from the device, after a warning if something was not sent.
- **Private lists**: every query is scoped to the logged-in user; another user's todo id returns 404, not their data.
- **Tasks**: description, due date, priority, category and a done flag; create, edit, tick, delete.
- **Your own categories**: Work, Personal and Shopping are always there; choose "New category..." in the add or edit form to type your own (up to 50 characters). Every category you have used appears in the forms and the filter, with no setup.
- **Fill from one sentence**: type "call mum friday 5pm high priority" and press Fill form; the description, due date, priority and category are filled in for you to check. Nothing is saved until you press Add. A Gemini model reads the sentence when a key is configured, with a plain rule-based parser as the fallback, and the page says which one filled the form. Measured in [`server/eval`](server/eval/README.md).
- **Search and filters**: by text, priority and category.
- **Subtasks**: a todo can have up to 50 subtasks, each with its own done box; the todo shows how many are done (`1/3 subtasks`) and the API returns the same count as `progress`. A subtask cannot have subtasks of its own. Deleting a todo deletes its subtasks in the same statement.
- **Your own order**: put the todos in the order you want with the up and down buttons or by dragging a card onto another. The order is stored per user, so it is the same after you log in again; new todos go to the end. Ordering is switched off while a search or filter narrows the list, so a move is never ambiguous.
- **Repeating tasks**: give a task a due date and choose daily, weekly or monthly. Ticking it done creates the next one, due one step after the date it was due (not the day you ticked it), so a weekly task ticked late does not drift. Untick and tick again and no second copy appears. A monthly task keeps its day of the month and clamps to a shorter month (31 Jan becomes 28 Feb).
- **Done or Tomorrow from the notification**: where the browser shows buttons on a notification, a reminder can be
  ticked off or moved to tomorrow with the site closed. Each button carries a signed token that works once and
  expires after 48 hours. Not yet tried on a real device.
- **Reminders**: a panel at the top lists what is overdue, due today and due tomorrow, worked out by the server from your own date. Turn on reminders for a phone or laptop (asked only when you press the button) and due and overdue tasks arrive as notifications with the site closed: from 8 in the morning your time, once a day per task, overdue ones for a week, at most five at a time. A click opens the task. Logging out turns them off for that device. Overdue tasks also get a red outline and tasks due within a day a badge.
- **Export and import**: your todos as JSON; import is validated item by item and applied in one transaction.
- **API docs**: an OpenAPI 3 spec at `/openapi.json` and Swagger UI at `/docs`, served by the API itself with no external scripts. A test fails when a route is added or removed without the spec changing.
- **Operations**: `/health` checks the database, requests carry an id, logs are JSON lines.

## Why it exists

A first full-stack project: a relational schema, a REST API with token login and a React client. It is being used as a worked example of taking a small app from "runs on my machine" to something deployed, tested and monitored, and the history shows each step: secrets out of the repo, then the deploy, then validation, tests, CI and an audit-clean dependency tree.

## How it works

```mermaid
flowchart LR
    U[Browser] -->|HTTPS| V
    subgraph V[Vercel - free]
        C[React client<br/>static Vite build]
    end
    U -->|fetch + token| R
    subgraph R[Render - free]
        A[Express API<br/>helmet, rate limit, validation]
    end
    A -->|pg, TLS| N[(Neon Postgres<br/>free)]
    G[GitHub Actions<br/>CI + uptime check] -.->|tests, health ping| A
```

What happens when you tick a task (`PUT /todos/:id`):

```mermaid
sequenceDiagram
    actor User
    participant Client as React client
    participant API as Express API
    participant DB as PostgreSQL
    User->>Client: tick the checkbox
    Client->>API: PUT /todos/12 (authorization token, full todo with completed flipped)
    API->>API: verify token, validate id and body
    API->>DB: UPDATE todo ... WHERE todo_id = 12 AND user_id = token user
    DB-->>API: updated row, or none
    API-->>Client: 200 todo, or 404 if it is not yours
    Client->>API: GET /todos
    API-->>Client: the list, in your own order, with subtasks
```

Both queries carry `user_id` from the verified token, so a todo that belongs to someone else behaves exactly like one that does not exist.

### Tech stack

| Layer | Technology |
|---|---|
| API | Node 22, Express 4, `pg`, bcrypt, jsonwebtoken, helmet, express-rate-limit |
| Database | PostgreSQL 16 (Docker locally, Neon in production) |
| Client | React 18, Vite 8, Tailwind CSS 3 compiled at build time |
| Tests and checks | `node:test` and supertest (API), Vitest and Testing Library (client), ESLint, Prettier |
| CI and monitoring | GitHub Actions: CI on every push, an uptime check every 30 minutes |
| Hosting | Vercel (client), Render free web service (API), Neon free Postgres |
| Local setup | Docker Compose for Postgres, `mise.toml` pins Node 22 |

### Design decisions

1. **Validation lives in one module** (`server/validation.js`) that returns either an error message or a normalised value, so every route, including import, applies the same rules and the rules are unit-tested without a database. Trade-off: hand-written rules instead of a schema library; fine for four fields, would not scale to many.
2. **Wrong password and unknown user get the same 401**, and both go through the same rate limit, so the login route does not reveal which usernames exist. Trade-off: slightly less helpful error text.
3. **Import is one transaction.** A 300-item file with a bad item 200 changes nothing, instead of leaving half a list. Trade-off: the whole request is held in memory (capped at 500 items and 200 kB).
4. **DATE columns are returned as plain `YYYY-MM-DD` strings.** The default driver behaviour builds a local-time `Date`, and JSON serialisation then shifts the day by the server's timezone offset. Trade-off: the string is not a `Date` object in server code, which nothing needs.
5. **Tests run against a real PostgreSQL**, not a mock: the queries and the per-user scoping are the point of the app. Trade-off: the API tests need a database (Docker Compose locally, a service container in CI).
6. **The offline queue lives in `localStorage`, and the merge is done by the server.** An edit is sent with the values it started from (`base`), and the server compares three versions inside one transaction, so no version column or client clock is needed. Trade-off: `localStorage` is small (about 5 MB) and readable by scripts on the page, like the login token.

<details>
<summary><strong>Project structure</strong></summary>

```
server/
  app.js          routes, middleware, error handling (createApp)
  validation.js   input rules for credentials, todos and ids
  merge.js        merges an edit made on an older copy
  config.js       reads and checks environment variables
  logger.js       JSON log lines
  index.js        starts the server
  migrate.js      applies database.sql (idempotent)
  seed.js         creates the demo account
  database.sql    schema
  test/           unit tests (validation) and API tests (real database)
client/
  src/App.jsx             state, filters, export and import
  src/components/         Login, InputTodo, ListTodos, EditTodo, CategorySelect, Icon
  src/sync.js, useTodoSync.js   saved list, queue of unsent changes, sending
  public/sw.js            opens the app without a network
  src/categories.js       the category list shown in forms and filter
  src/api.js, config.js   auth header, error messages, API URL
  src/*.test.jsx          client tests
docker-compose.yml        local Postgres with the schema loaded
.github/workflows/        ci.yml, uptime.yml
docs/images/              screenshots used in this README
```

</details>

## API reference

Every route except `/health`, `/register` and `/login` needs the token from `/login` in the `authorization` header (a `Bearer ` prefix is accepted). Errors are JSON: `{ "error": "message" }`. The same routes are described in `server/openapi.json`, served at `/openapi.json`, and can be tried in Swagger UI at `/docs` (press Authorize and paste the token from `/login`).

| Method and path | What it does | Success | Failures |
|---|---|---|---|
| `GET /health` | Database check | 200 `{status}` | 503 |
| `POST /register` | Create an account: username 3-50, password 8-72 characters | 201 `{user_id, username}` | 400, 409 taken, 429 |
| `POST /login` | Exchange credentials for a token | 200 `{token}` | 400, 401, 429 |
| `GET /todos` | Your todos in your own order, each with `subtasks` (in order) and `progress` (`{done, total}`); subtasks are not listed as todos | 200 list | 401 |
| `POST /todos/parse` | `{ text, today }` (`today` is the caller's date, `YYYY-MM-DD`, within two days of the server's): returns `description`, `due_date`, `priority`, `category`, `source` (`model` or `rules`) and `limited`. Saves nothing | 200 | 400, 401, 429 |
| `GET /todos/reminders?today=` | Your open todos that are overdue, due today or due tomorrow by the caller's date (`today`, `YYYY-MM-DD`, within two days of the server's): `{ overdue, today, tomorrow }` | 200 | 400, 401 |
| `GET /push/key`, `POST` and `DELETE /push/subscriptions` | Turn web push on or off for this device | 200, 201 | 400, 401, 503 |
| `POST /push/run` | Scheduler only (`Authorization: Bearer CRON_SECRET`): send what is due | 200 | 401, 503 |
| `POST /todos` | Create: `description` (1-300), optional `due_date` (`YYYY-MM-DD`), `priority` (Low, Medium, High), `category` (up to 50, trimmed; any text, so it can be a custom one), `completed`, `recurrence` (`daily`, `weekly`, `monthly`, `none` or absent; needs a due date), `client_id` (a UUID made by the client: sent again, it returns the todo it already made) | 201 todo, 200 if already created | 400, 401, 409 |
| `PUT /todos/order` | `{ ids, parent_id? }`: the ids (1 to 500, each once) take, in the order sent, the positions those ids hold now, so todos left out keep theirs. With `parent_id` the ids are the subtasks of that todo | 200 `{ordered}` | 400, 401, 404 if any id is not yours or not in that scope |
| `POST /todos/:id/subtasks` | `{ description }` (1-300): add a subtask to one of your todos; at most 50 each, and not to a subtask | 201 subtask | 400, 401, 404 |
| `PATCH /subtasks/:id` | `{ description?, completed? }` on one of your subtasks | 200 subtask | 400, 401, 404 |
| `PUT /todos/:id` | Replace the editable fields of one of your todos. Ticking a repeating todo done also creates the next one and returns it as `next`. With `base` (the values the edit started from) only the fields that differ from it are written, and `replaced` holds newer values this edit overwrote | 200 todo | 400, 401, 404 |
| `DELETE /todos/:id` | Delete one of your todos or subtasks; a todo takes its subtasks with it | 200 `{deleted}` | 400, 401, 404 |
| `GET /lists` | Lists you own or were invited to, with your `role` and the open count | 200 list | 401 |
| `POST /lists` | `{ name }`: create a list you own | 201 list | 400, 401 |
| `GET /lists/:id` | The list with `members`, your `role`, and its todos | 200 | 401, 404 if you are not a member |
| `DELETE /lists/:id` | Delete the list and its todos (owner only) | 200 `{deleted}` | 401, 403, 404 |
| `POST /lists/:id/members` | `{ username, role }` (`editor` or `viewer`): invite an existing account (owner only) | 201 member | 400, 401, 403, 404, 409 |
| `PATCH /lists/:id/members/:userId` | `{ role }`: change a role (owner only) | 200 member | 400, 401, 403, 404 |
| `DELETE /lists/:id/members/:userId` | Remove a member (owner only), or leave the list yourself | 200 `{removed}` | 401, 403, 404 |
| `POST /lists/:id/todos` | Add a todo to the list (editor or owner): `description`, optional `due_date`, `priority`, `category` | 201 todo | 400, 401, 403, 404 |
| `PUT /lists/:id/todos/:todoId` | Change or tick a list todo (editor or owner) | 200 todo | 400, 401, 403, 404 |
| `PUT /lists/:id/todos/:todoId/assignee` | `{ userId }` (or `null`): assign a list todo to the owner or a member (editor or owner) | 200 todo | 400, 401, 403, 404 |
| `DELETE /lists/:id/todos/:todoId` | Delete a list todo (editor or owner) | 200 `{deleted}` | 401, 403, 404 |
| `GET /export` | Your todos without ids (top-level only; subtasks are not exported) | 200 list | 401 |
| `POST /import` | `{ "todos": [...] }`, 1 to 500 items, all or nothing | 201 `{imported}` | 400, 401 |

## Engineering quality

| Area | What is in place |
|---|---|
| Tests | 90 server tests (push subscriptions, one send a day and dead devices, validation, repeated creates and the merge of old edits, the rule parser, model-answer checks, quota, the Gemini client, evaluation scoring, date arithmetic for repeating tasks, and API tests against Postgres: subtasks, manual order and the migration, auth, validation, per-user isolation, import rollback, repeat-once on ticking, reminder buckets, rate limit, health) and 73 client tests (signing in while the API wakes, offline reload, queue, lost answers, conflicts, logout, subtasks, moving todos, the order helpers, login errors, token storage, ticking a task, expired token, categories, Fill form, the Reminders panel, the repeat choice and badge). Client tests all passing on 2026-12-25. |
| CI | GitHub Actions on every push and pull request: ESLint, Prettier, migrations, tests (including the check that `server/openapi.json` is valid OpenAPI 3 and matches the served routes) and `npm audit` for the API; ESLint, Prettier, tests, build and `npm audit` for the client. |
| Monitoring | An uptime workflow requests `/health` and the client every 30 minutes; a failure emails the repository owner. |
| Security | Passwords hashed with bcrypt, tokens expire, helmet headers, CORS limited to the client origin, login and register rate limited, every query parameterised and scoped to the user, secrets only from the environment. `npm audit` for production dependencies: 0 vulnerabilities on 2026-10-17 (server and client). |
| Logs | One JSON line per request (id, method, path, status, duration) and per error (id, code); no passwords, tokens or todo text. |
| Measured | Lighthouse on the live login page, 2026-10-17: mobile 99 performance, 100 accessibility, 100 best practices, 100 SEO (LCP 1.5 s); desktop 100 in all four (LCP 0.3 s). The logged-in screens were not audited. |

Run them:

```bash
docker compose up -d                  # Postgres for the API tests
cd server && npm ci && npm run lint && npm test
cd ../client && npm ci && npm run lint && npm test
```

## Run it locally

Works on Windows (Git Bash), macOS and Linux. You need **Node 22** (pinned in `mise.toml`; `mise install` picks it up) and **Docker** (for PostgreSQL).

```bash
git clone https://github.com/A-RYAN-1/todo-app-pern.git
cd todo-app-pern

# 1. Database: starts Postgres 16 and loads server/database.sql on first start
docker compose up -d

# 2. API on http://localhost:5000
cd server
cp .env.example .env     # set JWT_SECRET, see Environment variables
npm install
npm run seed             # optional: demo / demo-pass-123 with two todos
npm start

# 3. Client on http://localhost:3000 (second terminal, from the repo root)
cd client
cp .env.example .env
npm install
npm run dev
```

It is ready when this returns `{"status":"ok"}`:

```bash
curl http://localhost:5000/health
```

<details>
<summary><strong>Common problems</strong></summary>

- `Missing required environment variable JWT_SECRET`: copy `server/.env.example` to `server/.env` and set a value of 32 or more characters.
- `ECONNREFUSED 127.0.0.1:5432`: Postgres is not running; start Docker and run `docker compose up -d`.
- `relation "users" does not exist`: the schema was not loaded (an old volume); run `cd server && npm run migrate`.
- The page loads but every request fails with a CORS error: `CORS_ORIGIN` in `server/.env` must match the address the client is served from (default `http://localhost:3000`).

</details>

<details>
<summary><strong>Without Docker</strong></summary>

Install PostgreSQL 16, create a database, run `psql <database> -f server/database.sql`, and put its connection string in `DATABASE_URL` in `server/.env`.

</details>

## Environment variables

API (`server/.env`, template `server/.env.example`):

| Variable | What it is | Local value / Needed |
|---|---|---|
| `DATABASE_URL` | Postgres connection string | `postgres://postgres:postgres@localhost:5432/todos` locally; the Neon string in production (required) |
| `DATABASE_SSL` | `true` for hosts that require TLS | `false` locally, `true` on Neon |
| `JWT_SECRET` | Token signing secret, 32 or more characters | Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` (required) |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Web push key pair; without it the reminder option is hidden | `npx web-push generate-vapid-keys` |
| `CRON_SECRET` | Secret the scheduler sends to `POST /push/run` | Any long random string; also set on the Worker in `scheduler/` |
| `JWT_EXPIRES_IN` | Login lifetime | `7d` |
| `PORT` | API port | `5000` |
| `CORS_ORIGIN` | The client origin allowed to call the API | `http://localhost:3000`; the Vercel URL in production |
| `GEMINI_API_KEY` | Optional. Lets a Gemini model read the Fill form sentence; without it the rule-based parser is used | empty locally; a free-tier key in production |
| `GEMINI_MODEL` | Model for the helper | `gemini-3.5-flash-lite` |
| `NL_DAILY_USER_LIMIT` / `NL_DAILY_TOTAL_LIMIT` | Model calls per user and in total per UTC day; past them the rules answer | `30` / `300` |

Client (`client/.env`, template `client/.env.example`):

| Variable | What it is | Local value / Needed |
|---|---|---|
| `VITE_API_URL` | API base URL, no trailing slash, read at build time | `http://localhost:5000`; the Render URL in production |

Never commit a real `.env` file; only the `.example` files are tracked.

## Deployment

Everything runs on free tiers. Pushing to `main` deploys both parts.

| Part | Host | Deploys | Variables the host needs |
|---|---|---|---|
| Client | Vercel Hobby, project `todo-app-pern`, root directory `client`, framework Vite | On push to `main` | `VITE_API_URL` |
| API | Render free web service `todo-app-pern-api`, root directory `server`, Singapore | On push to `main`; build runs `npm ci && npm run migrate`, health check on `/health` | `DATABASE_URL`, `DATABASE_SSL`, `JWT_SECRET`, `CORS_ORIGIN`, `NODE_VERSION`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET` |
| Scheduler | Cloudflare Worker `todo-push-scheduler` with an hourly cron, free plan | `npx wrangler deploy` in `scheduler/` | `RUN_URL` in `wrangler.toml`, secret `CRON_SECRET` |
| Database | Neon free Postgres in Singapore, created through Vercel Storage | Schema applied by `npm run migrate` on every API build | none |

Free-tier limits a visitor notices (checked 2026-10-17): Render's free service sleeps after 15 minutes without traffic, so the first request takes up to a minute; Neon suspends an idle database and wakes it on the next query.

<details>
<summary><strong>Recreate the deploy from nothing</strong></summary>

1. Create a Neon database and copy its direct connection string.
2. Render: new web service from this repo, root directory `server`, runtime Node, plan Free, build command `npm ci && npm run migrate`, start command `node index.js`, health check path `/health`, and the variables above.
3. Vercel: import the repo, root directory `client`, framework Vite, install `npm ci`, build `npm run build`, output `dist`, and `VITE_API_URL` set to the Render URL.
4. Set `CORS_ORIGIN` on Render to the Vercel URL and redeploy the API.
5. Optional: `npm run seed` against the production database for the demo account.

</details>

## Status and roadmap

**Reached:** live on free tiers since 2026-10-16 and through the production-grade checklist on 2026-10-17: validation, tests and CI, security headers and rate limit, audit-clean dependencies, uptime check, measured Lighthouse scores. Checked on the live site on 2026-10-17 in a real browser: login, listing, ticking and unticking a task, the search and priority filter, opening the inline editor and the validation message on a too-short description; and the API from the Vercel origin.

**Known limitations**

- Tokens are kept in `localStorage`, so a script injected into the page could read them; there is no refresh token or "log out everywhere".
- No password reset and no email: a forgotten password cannot be recovered.
- Rate limiting covers login and register only, and counts per IP address.
- Device reminders are web push: on an iPhone the site has to be added to the home screen first, and there is no email. The sender runs hourly, so a task added after 8 is notified within the hour. A real push was received on 2026-12-25 in desktop Edge on the live app; an automated Chrome run had it accepted by the push service but showed nothing, and no phone was tried. A repeating task is created when you tick it, so a task nobody ticks does not repeat. A monthly task clamps to a shorter month and stays on the clamped day afterwards (31 Jan, 28 Feb, 28 Mar).
- Subtasks are one level deep, are not exported or imported, and have no due date, priority or reordering in the page (the API can reorder them with `parent_id`). Dragging a card does not work on a touch screen; the up and down buttons do.
- Offline use was checked on the live site on 2026-12-24 in desktop Chrome with the demo account: open without a network, add once, conflict note, axe 0 violations at 390 and 1440 px. Not checked: Safari, Firefox or a real phone. It covers your own tasks. Subtasks, ordering, shared lists, turning reminders on or off, Fill form, import and export need a connection. The first visit and sign-in need one too. If the login expired while you were offline, the changes wait on the device until you sign in again. Without storage (some private windows) unsent changes last only until the tab closes.
- The order is last write wins: two tabs that reorder at the same time end with whichever request arrived last.
- Subtasks and ordering were checked on the live site with the demo account on 2026-11-23 (add, tick, 1/3 badge, move up, drag, order kept after a new login); the test data was removed afterwards. Not checked: a phone, a slow connection, or two people using one account.
- Shared lists: invite is by username because accounts have no email, so the owner must know it exactly. Shared todos have no subtasks, repeats or order, and they are not in the export, the reminders or the smart lists. Two people changing the same field of one task end with whichever request arrived last, and that person is told what they replaced. Others' changes appear by polling every 5 seconds, not pushed. The assignment push is tested against a stand-in push service, not yet seen on a real device. Assigning was checked on the live site on 2026-12-28 with two accounts. Checked on the live API on 2026-12-08 with two accounts (read as a non-member 404, viewer write 403, promote, editor add 201, revoke then 404, delete); the lists were removed afterwards. Not checked live: more than two people, a phone, a slow connection.
- Categories cannot be renamed or deleted in one step; a category disappears from the list when no task uses it, and renaming means editing each task.
- Lighthouse was run on the login page only. axe on the logged-in list at 390 and 1440 px found 0 violations on 2026-12-07; the dark theme and the edit sheet were checked in a mocked-API run, not on the live site. Swipe actions and touch drag are not built or checked.
- Fill from one sentence: on a fixed set of 85 hand-labelled sentences (today fixed to Monday 2026-11-09), the model with prompt `nl-task-v2` got description, due date and priority all right in 94.1% of them, and the rule parser 95.3%; the rule parser was written with those sentences in view, so that tie flatters it. On 25 differently worded sentences written afterwards and run once without tuning, the model got 84% and the rules 68% (a small sample). The prompt was tuned on 64 of the 85; the other 21 were held back (model 100%, but the prompt moved little between versions). Category is reported apart (model 63.5%, rules 80%) because the labels are partly a matter of taste. "next friday" on a Monday means the Friday of the same week by this project's rule. Measured 2026-11-09 on `gemini-3.5-flash-lite`; the quota is in memory, so it resets when the API restarts.

**Planned**

- [ ] Move the token to an httpOnly cookie
- [ ] Per-user rate limit on todo routes
- [x] Custom categories (2026-10-22)
- [ ] Lighthouse for the logged-in screens
- [x] Fill a todo from one sentence (2026-11-09)
- [x] Due-date reminders and recurring tasks (2026-11-13)
- [x] OpenAPI spec and Swagger UI, checked against the routes in CI (2026-11-16)
- [x] Subtasks and manual ordering (2026-11-23)
- [x] Shared lists with viewer and editor roles (2026-12-08)
- [x] Offline use with sync (2026-12-24)
- [x] Web push reminders (2026-12-25)
- [x] Assign a shared task to a member (2026-12-28)

## Credits

Built by [Aryan Deshmukh](https://github.com/A-RYAN-1).
