import {
  SMART_LISTS,
  canEdit,
  categoryView,
  countIn,
  friendlyDate,
  inView,
  sharedIdOf,
  sharedView,
  viewTitle,
} from "./lists";

const TODAY = "2026-12-07";
const t = (due_date, extra = {}) => ({ due_date, completed: false, category: "Work", ...extra });

test("today holds open tasks due today, with or without a time part", () => {
  expect(inView(t("2026-12-07"), "today", TODAY)).toBe(true);
  expect(inView(t("2026-12-07T00:00:00.000Z"), "today", TODAY)).toBe(true);
  expect(inView(t("2026-12-07", { completed: true }), "today", TODAY)).toBe(false);
  expect(inView(t("2026-12-08"), "today", TODAY)).toBe(false);
});

test("upcoming is after today, overdue is before it, and neither takes undated or finished tasks", () => {
  expect(inView(t("2026-12-08"), "upcoming", TODAY)).toBe(true);
  expect(inView(t("2026-12-06"), "overdue", TODAY)).toBe(true);
  expect(inView(t(null), "upcoming", TODAY)).toBe(false);
  expect(inView(t(null), "overdue", TODAY)).toBe(false);
  expect(inView(t("2026-12-06", { completed: true }), "overdue", TODAY)).toBe(false);
});

test("completed and all and category views", () => {
  expect(inView(t(null, { completed: true }), "done", TODAY)).toBe(true);
  expect(inView(t(null), "done", TODAY)).toBe(false);
  expect(inView(t(null), "all", TODAY)).toBe(true);
  expect(inView(t(null, { category: "Gym" }), categoryView("Gym"), TODAY)).toBe(true);
  expect(inView(t(null), categoryView("Gym"), TODAY)).toBe(false);
});

test("counts follow the same rules as the lists", () => {
  const todos = [t("2026-12-07"), t("2026-12-01"), t("2026-12-09"), t(null, { completed: true })];
  expect(countIn(todos, "today", TODAY)).toBe(1);
  expect(countIn(todos, "overdue", TODAY)).toBe(1);
  expect(countIn(todos, "upcoming", TODAY)).toBe(1);
  expect(countIn(todos, "all", TODAY)).toBe(4);
});

test("titles come from the smart list or the category name", () => {
  expect(viewTitle("today")).toBe("Today");
  expect(viewTitle(categoryView("Gym"))).toBe("Gym");
  expect(SMART_LISTS[0].id).toBe("all");
});

test("friendly dates name today, tomorrow and yesterday across a month end", () => {
  expect(friendlyDate("2026-12-07", TODAY)).toBe("Today");
  expect(friendlyDate("2026-12-08", TODAY)).toBe("Tomorrow");
  expect(friendlyDate("2026-12-06", TODAY)).toBe("Yesterday");
  expect(friendlyDate("2026-12-01", "2026-11-30")).toBe("Tomorrow");
  expect(friendlyDate("2026-11-12", TODAY)).toBe("12 Nov");
  expect(friendlyDate(null, TODAY)).toBe("");
});

test("a shared list is its own view: the id round-trips and no other view is mistaken for one", () => {
  expect(sharedView(12)).toBe("list:12");
  expect(sharedIdOf("list:12")).toBe(12);
  for (const other of ["all", "today", "cat:list:3", "list:", "list:abc", "list:1x"]) {
    expect(sharedIdOf(other)).toBeNull();
  }
  expect(inView(t("2026-12-07"), "list:12", TODAY)).toBe(false);
});

test("owners and editors can edit a shared list, viewers cannot", () => {
  expect(canEdit("owner")).toBe(true);
  expect(canEdit("editor")).toBe(true);
  expect(canEdit("viewer")).toBe(false);
  expect(canEdit(undefined)).toBe(false);
});
