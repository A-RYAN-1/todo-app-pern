import { useState } from "react";
import { errorMessage } from "../api";
import { fetchWhenAwake } from "../wake";
import Icon from "./Icon";
import { Button, inputClass } from "../ui";

// Past this, a sign-in is slow enough that the person should be told why.
const SLOW_MS = 3000;

const Login = ({ login }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [waking, setWaking] = useState(false);

  const post = (path) =>
    fetchWhenAwake(
      path,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      },
      () => setWaking(true)
    );

  // Runs one sign-in attempt: the buttons are held, and a slow server is explained.
  const attempt = async (work, fallback) => {
    setError("");
    setBusy(true);
    const slow = setTimeout(() => setWaking(true), SLOW_MS);
    try {
      await work();
    } catch (err) {
      setError(err.message || fallback);
    } finally {
      clearTimeout(slow);
      setBusy(false);
      setWaking(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    return attempt(async () => {
      const response = await post("/login");
      if (!response.ok) throw new Error(await errorMessage(response, "Login failed"));
      const data = await response.json();
      login(username, data.token);
    }, "An error occurred. Please try again.");
  };

  const handleRegister = (e) => {
    e.preventDefault();
    if (!username || !password) {
      setError("Username and password are required for registration.");
      return undefined;
    }
    return attempt(async () => {
      const registerResponse = await post("/register");
      if (!registerResponse.ok)
        throw new Error(await errorMessage(registerResponse, "Registration failed"));

      const loginResponse = await post("/login");
      if (!loginResponse.ok) throw new Error("Login after registration failed");
      const data = await loginResponse.json();
      login(username, data.token);
    }, "An error occurred during registration. Please try again.");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-ink">
            <Icon name="done" className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-bold leading-tight">Tasks</h1>
            <p className="text-sm text-muted">Sign in to see your list</p>
          </div>
        </div>
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger"
          >
            {error}
          </p>
        )}
        <p role="status" className={waking ? "mb-4 rounded-xl bg-sunken px-3 py-2 text-sm" : ""}>
          {waking && "Waking the server. It sleeps when idle, so this can take up to a minute."}
        </p>
        <form onSubmit={onSubmit} className="space-y-3">
          <input
            type="text"
            className={inputClass}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username"
            aria-label="Username"
            autoComplete="username"
            autoCapitalize="off"
          />
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              className={`${inputClass} pr-14`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              aria-label="Password"
              autoComplete="current-password"
            />
            <button
              type="button"
              className="absolute right-1 top-1 min-h-9 rounded-lg px-3 text-xs font-semibold text-muted hover:text-ink"
              aria-pressed={showPassword}
              onClick={() => setShowPassword((shown) => !shown)}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Signing in..." : "Login"}
          </Button>
        </form>
        <p className="mt-5 text-center text-sm text-muted">
          Don&apos;t have an account?{" "}
          <button
            type="button"
            className="min-h-11 font-semibold text-accent underline underline-offset-2 disabled:opacity-50"
            disabled={busy}
            onClick={handleRegister}
          >
            Register
          </button>
        </p>
      </div>
    </main>
  );
};

export default Login;
