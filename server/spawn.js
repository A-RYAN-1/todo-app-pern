const { nextDueDate } = require("./recurrence");

// Ticking a repeating task done creates the next one, unless an identical open one already exists
// (untick and tick again must not pile them up). Null when nothing was created.
async function spawnNext(client, userId, task) {
  const created = await client.query(
    `INSERT INTO todo (user_id, description, due_date, priority, category, completed, recurrence, position)
     SELECT $1::int, $2::varchar, $3::date, $4::varchar, $5::varchar, FALSE, $6::varchar,
            (SELECT COALESCE(MAX(position), 0) + 1 FROM todo WHERE user_id = $1 AND parent_id IS NULL AND list_id IS NULL)
      WHERE NOT EXISTS (
        SELECT 1 FROM todo
         WHERE user_id = $1 AND list_id IS NULL AND description = $2 AND due_date = $3
           AND recurrence = $6 AND completed = FALSE)
     RETURNING *`,
    [
      userId,
      task.description,
      nextDueDate(task.due_date, task.recurrence),
      task.priority,
      task.category,
      task.recurrence,
    ]
  );
  return created.rows[0] || null;
}

module.exports = { spawnNext };
