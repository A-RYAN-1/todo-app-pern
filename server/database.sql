CREATE TABLE IF NOT EXISTS users (
    user_id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS todo (
    todo_id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(user_id),
    description VARCHAR(300),
    due_date DATE,
    priority VARCHAR(10) DEFAULT 'Low' CHECK (priority IN ('Low', 'Medium', 'High')),
    category VARCHAR(50),
    completed BOOLEAN DEFAULT FALSE
);

-- Added with recurring todos. Safe to run again.
ALTER TABLE todo ADD COLUMN IF NOT EXISTS recurrence VARCHAR(10)
    CHECK (recurrence IN ('daily', 'weekly', 'monthly'));

-- Added with subtasks and manual order. Safe to run again.
-- A subtask is a todo row with parent_id set; deleting the parent deletes its subtasks in the same statement.
-- position orders the top-level todos of a user, and the subtasks of one parent.
ALTER TABLE todo ADD COLUMN IF NOT EXISTS parent_id INTEGER REFERENCES todo(todo_id) ON DELETE CASCADE
    CHECK (parent_id <> todo_id);
ALTER TABLE todo ADD COLUMN IF NOT EXISTS position INTEGER;
CREATE INDEX IF NOT EXISTS todo_parent_idx ON todo (parent_id);
-- Existing todos keep the order they were listed in (due date, then id).
UPDATE todo SET position = ranked.n
  FROM (SELECT todo_id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY due_date ASC NULLS LAST, todo_id ASC) AS n
          FROM todo WHERE position IS NULL AND parent_id IS NULL) ranked
 WHERE todo.todo_id = ranked.todo_id;

-- Added with shared lists. Safe to run again.
-- A todo with list_id set belongs to that list (user_id is who created it); list_id NULL is a personal todo.
-- The owner is todo_list.owner_id; everyone else with access has a row in todo_list_member.
CREATE TABLE IF NOT EXISTS todo_list (
    list_id SERIAL PRIMARY KEY,
    owner_id INTEGER NOT NULL REFERENCES users(user_id),
    name VARCHAR(50) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS todo_list_member (
    list_id INTEGER NOT NULL REFERENCES todo_list(list_id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    role VARCHAR(6) NOT NULL CHECK (role IN ('viewer', 'editor')),
    PRIMARY KEY (list_id, user_id)
);
ALTER TABLE todo ADD COLUMN IF NOT EXISTS list_id INTEGER REFERENCES todo_list(list_id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS todo_list_idx ON todo (list_id);

-- Added with offline use. Safe to run again.
-- client_id is made on the device, so a create that is sent twice (the first answer was lost) adds one row.
ALTER TABLE todo ADD COLUMN IF NOT EXISTS client_id UUID;
CREATE UNIQUE INDEX IF NOT EXISTS todo_client_idx ON todo (user_id, client_id);

-- Added with push reminders. Safe to run again.
CREATE TABLE IF NOT EXISTS push_subscription (
    subscription_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    time_zone TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- What has been sent, so a task is pushed once a day to each device.
CREATE TABLE IF NOT EXISTS push_sent (
    subscription_id INTEGER NOT NULL REFERENCES push_subscription(subscription_id) ON DELETE CASCADE,
    todo_id INTEGER NOT NULL REFERENCES todo(todo_id) ON DELETE CASCADE,
    day DATE NOT NULL,
    PRIMARY KEY (subscription_id, todo_id, day)
);

-- Added with assignment in shared lists. Safe to run again.
ALTER TABLE todo ADD COLUMN IF NOT EXISTS assigned_to INTEGER REFERENCES users(user_id) ON DELETE SET NULL;

-- Added with the buttons on reminders. One row per reminder acted on. Safe to run again.
CREATE TABLE IF NOT EXISTS push_action_used (
    nonce TEXT PRIMARY KEY,
    used_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
