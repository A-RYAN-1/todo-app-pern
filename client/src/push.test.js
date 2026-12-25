import { keyBytes } from "./push";

test("a base64url server key becomes its bytes", () => {
  expect(Array.from(keyBytes("-_8"))).toEqual([251, 255]);
  expect(keyBytes("B".repeat(87))).toHaveLength(65);
});
