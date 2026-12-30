const test = require("node:test");
const assert = require("node:assert/strict");
const { actionTokens, readToken } = require("../pushActions");

const secret = "s".repeat(40);
const who = { userId: 1, taskId: 2, timeZone: "Asia/Kolkata" };

test("a token says what it allows, until it expires", () => {
  const { done, tomorrow } = actionTokens(secret, who, 1000);
  assert.equal(readToken(secret, done, 2000).a, "done");
  assert.equal(readToken(secret, tomorrow, 2000).a, "tomorrow");
  assert.equal(readToken(secret, done, 2000).n, readToken(secret, tomorrow, 2000).n);
  assert.equal(readToken(secret, done, 1000 + 49 * 3600 * 1000), null);
});

test("a forged or changed token is refused", () => {
  const { done, tomorrow } = actionTokens(secret, who);
  assert.equal(readToken("x".repeat(40), done), null);
  assert.equal(readToken(secret, `${done.split(".")[0]}.${tomorrow.split(".")[1]}`), null);
  for (const bad of ["", "abc", `${done}.extra`, null]) assert.equal(readToken(secret, bad), null);
});
