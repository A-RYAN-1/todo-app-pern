// Shared lists: a list has an owner and members who are editors or viewers. People who are not in a
// list get 404, so they cannot learn which lists exist; a viewer who tries to change one gets 403.
const express = require("express");
const { mergeEdit } = require("./merge");
const { notify } = require("./push");
const {
  validateTodo,
  validateListName,
  validateMember,
  validateRole,
  parseId,
  MAX_LISTS,
  MAX_MEMBERS,
} = require("./validation");

const TODO_COLUMNS = `t.todo_id, t.description, to_char(t.due_date, 'YYYY-MM-DD') AS due_date,
                      t.priority, t.category, t.completed, u.username AS created_by, t.assigned_to,
                      (SELECT username FROM users WHERE user_id = t.assigned_to) AS assignee`;

function listsRouter({ pool, authenticate, fail, serverError, sender, logger }) {
  const router = express.Router();
  router.use("/lists", authenticate);

  // "owner", "editor", "viewer", or null when the list is missing or the user is not in it.
  async function roleOf(listId, userId) {
    const result = await pool.query(
      `SELECT CASE WHEN l.owner_id = $2 THEN 'owner' ELSE m.role END AS role
         FROM todo_list l
         LEFT JOIN todo_list_member m ON m.list_id = l.list_id AND m.user_id = $2
        WHERE l.list_id = $1`,
      [listId, userId]
    );
    return result.rows[0] ? result.rows[0].role : null;
  }

  const RANK = { viewer: 1, editor: 2, owner: 3 };
  const NEEDS = { editor: "edit this list", owner: "manage this list" };

  // Resolves the caller's role on :id, or answers 400, 404 or 403 and returns null.
  async function need(req, res, minimum) {
    const listId = parseId(req.params.id);
    if (!listId) {
      fail(res, 400, "Invalid list id");
      return null;
    }
    const role = await roleOf(listId, req.user.id);
    if (!role) {
      fail(res, 404, "List not found");
      return null;
    }
    if (minimum && RANK[role] < RANK[minimum]) {
      fail(res, 403, `You cannot ${NEEDS[minimum]}`);
      return null;
    }
    return { listId, role };
  }

  const guard = (what, handler) => async (req, res) => {
    try {
      await handler(req, res);
    } catch (err) {
      return serverError(req, res, err, what);
    }
  };

  router.post(
    "/lists",
    guard("create list failed", async (req, res) => {
      const { error, value } = validateListName(req.body);
      if (error) return fail(res, 400, error);
      const owned = await pool.query(
        "SELECT COUNT(*)::int AS n FROM todo_list WHERE owner_id = $1",
        [req.user.id]
      );
      if (owned.rows[0].n >= MAX_LISTS) {
        return fail(res, 400, `You can own at most ${MAX_LISTS} lists`);
      }
      const result = await pool.query(
        "INSERT INTO todo_list (owner_id, name) VALUES ($1, $2) RETURNING list_id, name",
        [req.user.id, value.name]
      );
      res.status(201).json({ ...result.rows[0], role: "owner" });
    })
  );

  router.get(
    "/lists",
    guard("list lists failed", async (req, res) => {
      const result = await pool.query(
        `SELECT l.list_id, l.name, o.username AS owner,
                CASE WHEN l.owner_id = $1 THEN 'owner' ELSE m.role END AS role,
                (SELECT COUNT(*)::int FROM todo t
                  WHERE t.list_id = l.list_id AND t.completed = FALSE) AS open_count
           FROM todo_list l
           JOIN users o ON o.user_id = l.owner_id
           LEFT JOIN todo_list_member m ON m.list_id = l.list_id AND m.user_id = $1
          WHERE l.owner_id = $1 OR m.user_id IS NOT NULL
          ORDER BY l.name, l.list_id`,
        [req.user.id]
      );
      res.json(result.rows);
    })
  );

  router.get(
    "/lists/:id",
    guard("get list failed", async (req, res) => {
      const access = await need(req, res);
      if (!access) return;
      const list = await pool.query(
        "SELECT l.list_id, l.name, o.username AS owner FROM todo_list l JOIN users o ON o.user_id = l.owner_id WHERE l.list_id = $1",
        [access.listId]
      );
      const members = await pool.query(
        `SELECT o.user_id, o.username, 'owner' AS role, 0 AS sort
           FROM todo_list l JOIN users o ON o.user_id = l.owner_id WHERE l.list_id = $1
         UNION ALL
         SELECT u.user_id, u.username, m.role, 1
           FROM todo_list_member m JOIN users u ON u.user_id = m.user_id WHERE m.list_id = $1
         ORDER BY sort, username`,
        [access.listId]
      );
      const todos = await pool.query(
        `SELECT ${TODO_COLUMNS}
           FROM todo t JOIN users u ON u.user_id = t.user_id
          WHERE t.list_id = $1
          ORDER BY t.position ASC NULLS LAST, t.todo_id ASC`,
        [access.listId]
      );
      res.json({
        ...list.rows[0],
        role: access.role,
        you: req.user.id,
        members: members.rows.map(({ sort, ...member }) => member), // eslint-disable-line no-unused-vars
        todos: todos.rows,
      });
    })
  );

  router.delete(
    "/lists/:id",
    guard("delete list failed", async (req, res) => {
      const access = await need(req, res, "owner");
      if (!access) return;
      await pool.query("DELETE FROM todo_list WHERE list_id = $1", [access.listId]);
      res.json({ deleted: access.listId });
    })
  );

  router.post(
    "/lists/:id/members",
    guard("add member failed", async (req, res) => {
      const access = await need(req, res, "owner");
      if (!access) return;
      const { error, value } = validateMember(req.body);
      if (error) return fail(res, 400, error);
      const target = await pool.query("SELECT user_id, username FROM users WHERE username = $1", [
        value.username,
      ]);
      if (target.rows.length === 0) return fail(res, 404, "No account with that username");
      const user = target.rows[0];
      if (user.user_id === req.user.id) return fail(res, 400, "You already own this list");
      const count = await pool.query(
        "SELECT COUNT(*)::int AS n FROM todo_list_member WHERE list_id = $1",
        [access.listId]
      );
      if (count.rows[0].n >= MAX_MEMBERS) {
        return fail(res, 400, `A list can have at most ${MAX_MEMBERS} members`);
      }
      const added = await pool.query(
        `INSERT INTO todo_list_member (list_id, user_id, role) VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING RETURNING user_id`,
        [access.listId, user.user_id, value.role]
      );
      if (added.rows.length === 0) return fail(res, 409, "Already a member of this list");
      res.status(201).json({ user_id: user.user_id, username: user.username, role: value.role });
    })
  );

  router.patch(
    "/lists/:id/members/:userId",
    guard("change role failed", async (req, res) => {
      const access = await need(req, res, "owner");
      if (!access) return;
      const memberId = parseId(req.params.userId);
      if (!memberId) return fail(res, 400, "Invalid user id");
      const { error, value } = validateRole(req.body);
      if (error) return fail(res, 400, error);
      const result = await pool.query(
        "UPDATE todo_list_member SET role = $1 WHERE list_id = $2 AND user_id = $3 RETURNING user_id, role",
        [value.role, access.listId, memberId]
      );
      if (result.rows.length === 0) return fail(res, 404, "Member not found");
      res.json(result.rows[0]);
    })
  );

  // The owner removes anyone; a member can remove themselves (leave the list).
  router.delete(
    "/lists/:id/members/:userId",
    guard("remove member failed", async (req, res) => {
      const access = await need(req, res);
      if (!access) return;
      const memberId = parseId(req.params.userId);
      if (!memberId) return fail(res, 400, "Invalid user id");
      if (access.role !== "owner" && memberId !== req.user.id) {
        return fail(res, 403, "You cannot manage this list");
      }
      // Removal also clears what was assigned to them, in the same statement.
      const result = await pool.query(
        `WITH gone AS (
           DELETE FROM todo_list_member WHERE list_id = $1 AND user_id = $2 RETURNING user_id),
         cleared AS (
           UPDATE todo SET assigned_to = NULL
            WHERE list_id = $1 AND assigned_to IN (SELECT user_id FROM gone))
         SELECT user_id FROM gone`,
        [access.listId, memberId]
      );
      if (result.rows.length === 0) return fail(res, 404, "Member not found");
      res.json({ removed: memberId });
    })
  );

  router.post(
    "/lists/:id/todos",
    guard("create list todo failed", async (req, res) => {
      const access = await need(req, res, "editor");
      if (!access) return;
      const { error, value } = validateTodo(req.body);
      if (error) return fail(res, 400, error);
      if (value.recurrence)
        return fail(res, 400, "Repeating todos are not available in shared lists");
      const result = await pool.query(
        `WITH inserted AS (
           INSERT INTO todo (user_id, list_id, description, due_date, priority, category, completed, position)
           VALUES ($1, $2, $3, $4, $5, $6, $7,
                   (SELECT COALESCE(MAX(position), 0) + 1 FROM todo WHERE list_id = $2))
           RETURNING *)
         SELECT t.todo_id, t.description, to_char(t.due_date, 'YYYY-MM-DD') AS due_date,
                t.priority, t.category, t.completed, u.username AS created_by
           FROM inserted t JOIN users u ON u.user_id = t.user_id`,
        [
          req.user.id,
          access.listId,
          value.description,
          value.due_date,
          value.priority,
          value.category,
          value.completed,
        ]
      );
      res.status(201).json(result.rows[0]);
    })
  );

  router.put(
    "/lists/:id/todos/:todoId",
    guard("update list todo failed", async (req, res) => {
      const access = await need(req, res, "editor");
      if (!access) return;
      const todoId = parseId(req.params.todoId);
      if (!todoId) return fail(res, 400, "Invalid todo id");
      const { error, value: sent } = validateTodo(req.body);
      if (error) return fail(res, 400, error);
      if (sent.recurrence)
        return fail(res, 400, "Repeating todos are not available in shared lists");
      // Optional: what the edit started from, so two people changing different fields both keep theirs.
      const base = req.body.base === undefined ? null : validateTodo(req.body.base);
      if (base && base.error) return fail(res, 400, `base: ${base.error}`);
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const before = await client.query(
          `SELECT description, to_char(due_date, 'YYYY-MM-DD') AS due_date, priority, category,
                  completed, recurrence
             FROM todo WHERE todo_id = $1 AND list_id = $2 AND parent_id IS NULL FOR UPDATE`,
          [todoId, access.listId]
        );
        if (before.rows.length === 0) {
          await client.query("ROLLBACK");
          return fail(res, 404, "Todo not found");
        }
        const { merged: value, replaced } = base
          ? mergeEdit({ current: before.rows[0], base: base.value, sent })
          : { merged: sent, replaced: {} };
        const result = await client.query(
          `WITH updated AS (
             UPDATE todo SET description = $1, due_date = $2, priority = $3, category = $4, completed = $5
              WHERE todo_id = $6
              RETURNING *)
           SELECT ${TODO_COLUMNS}
             FROM updated t JOIN users u ON u.user_id = t.user_id`,
          [
            value.description,
            value.due_date,
            value.priority,
            value.category,
            value.completed,
            todoId,
          ]
        );
        await client.query("COMMIT");
        res.json({ ...result.rows[0], ...(Object.keys(replaced).length > 0 && { replaced }) });
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    })
  );

  // Who does it: the owner or a member of the list, or nobody (null). A real change sends one push.
  router.put(
    "/lists/:id/todos/:todoId/assignee",
    guard("assign todo failed", async (req, res) => {
      const access = await need(req, res, "editor");
      if (!access) return;
      const todoId = parseId(req.params.todoId);
      if (!todoId) return fail(res, 400, "Invalid todo id");
      const userId = req.body?.userId === null ? null : parseId(req.body?.userId);
      if (userId === null && req.body?.userId !== null) return fail(res, 400, "Invalid user id");
      if (userId && !(await roleOf(access.listId, userId))) {
        return fail(res, 400, "That person is not in this list");
      }
      const changed = await pool.query(
        `UPDATE todo SET assigned_to = $1
          WHERE todo_id = $2 AND list_id = $3 AND assigned_to IS DISTINCT FROM $1
          RETURNING description`,
        [userId, todoId, access.listId]
      );
      const found = await pool.query(
        `SELECT ${TODO_COLUMNS}, l.name AS list_name
           FROM todo t JOIN users u ON u.user_id = t.user_id
           JOIN todo_list l ON l.list_id = t.list_id
          WHERE t.todo_id = $1 AND t.list_id = $2`,
        [todoId, access.listId]
      );
      if (found.rows.length === 0) return fail(res, 404, "Todo not found");
      const { list_name, ...todo } = found.rows[0];
      if (changed.rows.length > 0 && userId && userId !== req.user.id) {
        await notify({ pool, sender, logger }, userId, {
          title: `Assigned to you in ${list_name}`,
          body: todo.description,
          taskId: todoId,
          listId: access.listId,
        });
      }
      res.json(todo);
    })
  );

  router.delete(
    "/lists/:id/todos/:todoId",
    guard("delete list todo failed", async (req, res) => {
      const access = await need(req, res, "editor");
      if (!access) return;
      const todoId = parseId(req.params.todoId);
      if (!todoId) return fail(res, 400, "Invalid todo id");
      const result = await pool.query(
        "DELETE FROM todo WHERE todo_id = $1 AND list_id = $2 RETURNING todo_id",
        [todoId, access.listId]
      );
      if (result.rows.length === 0) return fail(res, 404, "Todo not found");
      res.json({ deleted: todoId });
    })
  );

  return router;
}

module.exports = { listsRouter };
