import { parseRoute } from "@/lib/route";

it.each([
  ["", { page: "boards" }],
  ["#/", { page: "boards" }],
  ["#/boards/12", { page: "board", boardId: 12 }],
  ["#/boards/x", { page: "boards" }],
  ["#/boards/1/2", { page: "boards" }],
  ["#/users", { page: "users" }],
  ["#/account", { page: "account" }],
])("reads %j", (hash, route) => {
  expect(parseRoute(hash)).toEqual(route);
});
