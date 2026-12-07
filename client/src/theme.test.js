import { applyTheme, getTheme, resolveTheme } from "./theme";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

test("the system setting decides only when no choice was made", () => {
  expect(resolveTheme("system", true)).toBe("dark");
  expect(resolveTheme("system", false)).toBe("light");
  expect(resolveTheme("light", true)).toBe("light");
  expect(resolveTheme("dark", false)).toBe("dark");
});

test("a chosen theme is stored and applied; choosing system forgets it", () => {
  applyTheme("dark");
  expect(getTheme()).toBe("dark");
  expect(document.documentElement.dataset.theme).toBe("dark");
  applyTheme("system");
  expect(getTheme()).toBe("system");
});
