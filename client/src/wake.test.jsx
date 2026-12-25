import { act, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import { WAKE_DELAYS_MS } from "./wake";

const json = (body, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
const refused = () => Promise.reject(new TypeError("Failed to fetch"));
const paths = () => globalThis.fetch.mock.calls.map(([url]) => new URL(url).pathname);
const pass = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  globalThis.fetch = vi.fn();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function signIn(button = "Login") {
  render(<App />);
  fireEvent.change(screen.getByLabelText("Username"), { target: { value: "demo" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "demo-pass-123" } });
  fireEvent.click(screen.getByRole("button", { name: button }));
  await pass(0);
}

test("a refused sign-in says the server is waking, then signs in once it answers", async () => {
  let awake = false;
  globalThis.fetch.mockImplementation((url) => {
    if (!awake) return refused();
    return url.endsWith("/login") ? json({ token: "tok" }) : json([]);
  });
  await signIn();
  expect(screen.getByRole("status")).toHaveTextContent("Waking the server");
  expect(screen.getByRole("button", { name: "Signing in..." })).toBeDisabled();
  await pass(WAKE_DELAYS_MS[0]);
  expect(paths()).toEqual(["/login", "/health"]);
  awake = true;
  await pass(WAKE_DELAYS_MS[1]);
  expect(localStorage.getItem("token")).toBe("tok");
});

test("a new account is sent again only after the server is known to be up", async () => {
  let refusals = 2;
  globalThis.fetch.mockImplementation((url) => {
    if (refusals-- > 0) return refused();
    return url.endsWith("/login") ? json({ token: "tok" }) : json([]);
  });
  await signIn("Register");
  await pass(WAKE_DELAYS_MS[0] + WAKE_DELAYS_MS[1]);
  expect(paths().slice(0, 5)).toEqual(["/register", "/health", "/health", "/register", "/login"]);
});

test("a server that never wakes ends in a message and a usable form", async () => {
  globalThis.fetch.mockImplementation(refused);
  await signIn();
  await pass(WAKE_DELAYS_MS.reduce((a, b) => a + b));
  expect(screen.getByRole("alert")).toHaveTextContent("did not wake up");
  expect(screen.getByRole("button", { name: "Login" })).toBeEnabled();
});

test("without a connection it says so at once and does not keep trying", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  globalThis.fetch.mockImplementation(refused);
  await signIn();
  expect(screen.getByRole("alert")).toHaveTextContent("You are offline");
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});

test("the API's own refusal is shown and not retried", async () => {
  globalThis.fetch.mockReturnValue(json({ error: "Too many attempts" }, 429));
  await signIn();
  expect(screen.getByRole("alert")).toHaveTextContent("Too many attempts");
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});

test("a slow answer is explained after a few seconds", async () => {
  globalThis.fetch.mockReturnValue(new Promise(() => {}));
  await signIn();
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  await pass(3000);
  expect(screen.getByRole("status")).toHaveTextContent("Waking the server");
});
