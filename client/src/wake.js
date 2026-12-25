import { API_URL } from "./config";
import { TIMEOUT_MS } from "./sync";

// About a minute in all, with growing gaps: the host refuses for longer when it is asked too often.
export const WAKE_DELAYS_MS = [2000, 4000, 8000, 10000, 15000, 20000];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Any answer, even an error status, means the API itself is running.
const isAwake = () =>
  fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(TIMEOUT_MS) }).then(
    () => true,
    () => false
  );

// fetch for the sign-in screen, where the free API host is often asleep. While it wakes, the host itself may
// answer 429 without our CORS header, which the browser reports as a failed connection, not as a status.
export async function fetchWhenAwake(path, options, onWaiting) {
  const send = () => fetch(`${API_URL}${path}`, options);
  try {
    return await send();
  } catch {
    if (navigator.onLine === false)
      throw new Error("You are offline. Connect to the internet to sign in.");
  }
  onWaiting();
  for (const delay of WAKE_DELAYS_MS) {
    await sleep(delay);
    if (await isAwake()) return send();
  }
  throw new Error("The server did not wake up. Please try again in a minute.");
}
