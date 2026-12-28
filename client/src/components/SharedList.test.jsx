import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SharedList from "./SharedList";

const json = (body, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const detail = (role, extra = {}) => ({
  list_id: 7,
  name: "Flat chores",
  owner: "sam",
  role,
  you: 2,
  members: [
    { user_id: 1, username: "sam", role: "owner" },
    { user_id: 2, username: "aryan", role: role === "owner" ? "owner" : role },
  ],
  todos: [
    {
      todo_id: 5,
      description: "take out the bins",
      due_date: null,
      priority: "Low",
      category: null,
      completed: false,
      created_by: "sam",
    },
  ],
  ...extra,
});

beforeEach(() => {
  localStorage.clear();
  globalThis.fetch = vi.fn();
});

const show = () => render(<SharedList listId={7} onChanged={vi.fn()} onGone={vi.fn()} />);

test("a viewer sees the tasks and who made them but gets no add form and cannot tick", async () => {
  globalThis.fetch.mockReturnValue(json(detail("viewer")));
  show();
  expect(await screen.findByText("take out the bins")).toBeInTheDocument();
  expect(screen.getByText("by sam")).toBeInTheDocument();
  expect(screen.getByText("Can view")).toBeInTheDocument();
  expect(screen.queryByLabelText("New task")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Mark take out the bins as done")).toBeDisabled();
  expect(screen.getByText(/Ask sam for edit access/)).toBeInTheDocument();
});

test("an editor adds a task: the request goes to the list and the list is reloaded", async () => {
  globalThis.fetch.mockImplementation((url, options = {}) =>
    options.method === "POST" ? json({ todo_id: 6 }, 201) : json(detail("editor"))
  );
  show();
  await userEvent.type(await screen.findByLabelText("New task"), "buy bin bags");
  await userEvent.click(screen.getByRole("button", { name: "Add" }));
  await waitFor(() => {
    const post = globalThis.fetch.mock.calls.find(([, o]) => o && o.method === "POST");
    expect(post[0]).toMatch(/\/lists\/7\/todos$/);
    expect(JSON.parse(post[1].body)).toMatchObject({
      description: "buy bin bags",
      priority: "Low",
    });
  });
});

test("a member who is not the owner can leave; the owner sees the invite form instead", async () => {
  globalThis.fetch.mockReturnValue(json(detail("editor")));
  const { unmount } = show();
  await userEvent.click(await screen.findByRole("button", { name: /People/ }));
  expect(screen.getByRole("button", { name: "Leave this list" })).toBeInTheDocument();
  expect(screen.queryByLabelText("Username to invite")).not.toBeInTheDocument();
  unmount();
  globalThis.fetch.mockReturnValue(json(detail("owner")));
  show();
  await userEvent.click(await screen.findByRole("button", { name: /People/ }));
  expect(screen.getByLabelText("Username to invite")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete this list" })).toBeInTheDocument();
});

test("a failed load shows the server's message with a retry", async () => {
  globalThis.fetch.mockReturnValue(json({ error: "List not found" }, 404));
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("List not found");
  expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
});

test("an editor changes a task: the request carries what the edit started from", async () => {
  globalThis.fetch.mockImplementation((url, options = {}) =>
    options.method === "PUT"
      ? json({ todo_id: 5, replaced: { priority: "Medium" } })
      : json(detail("editor"))
  );
  show();
  await userEvent.click(await screen.findByRole("button", { name: "Edit take out the bins" }));
  const sheet = within(screen.getByRole("dialog"));
  await userEvent.selectOptions(sheet.getByLabelText("Priority"), "High");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("priority"));
  const [url, options] = globalThis.fetch.mock.calls.find(([, o]) => o && o.method === "PUT");
  expect(url).toMatch(/\/lists\/7\/todos\/5$/);
  const body = JSON.parse(options.body);
  expect(body.priority).toBe("High");
  expect(body.base.priority).toBe("Low");
});

test("an editor assigns a task to a member from its card", async () => {
  globalThis.fetch.mockImplementation((url, options = {}) =>
    options.method === "PUT" ? json({ todo_id: 5 }) : json(detail("editor"))
  );
  show();
  await userEvent.selectOptions(await screen.findByLabelText("Assign take out the bins"), "sam");
  await waitFor(() => {
    const put = globalThis.fetch.mock.calls.find(([, o]) => o && o.method === "PUT");
    expect(put[0]).toMatch(/\/lists\/7\/todos\/5\/assignee$/);
    expect(JSON.parse(put[1].body)).toEqual({ userId: 1 });
  });
});
