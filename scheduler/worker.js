// Once an hour: asks the API to send due reminders. The free API may be asleep, so it tries again.
export default {
  async scheduled(event, env) {
    let last;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const res = await fetch(env.RUN_URL, {
        method: "POST",
        headers: { authorization: `Bearer ${env.CRON_SECRET}` },
        signal: AbortSignal.timeout(90_000),
      }).catch((err) => ({ ok: false, status: err.name }));
      if (res.ok) return console.log("push run", await res.text());
      last = res.status;
      await new Promise((done) => setTimeout(done, 30_000));
    }
    throw new Error(`push run failed: ${last}`);
  },
};
