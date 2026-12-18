import { test } from "node:test";
import assert from "node:assert/strict";
import { actionIds, resolveIds } from "../dist/src/repository.js";
import { templateCreatedAt, resolvers } from "../dist/src/resolvers.js";
import { startApi } from "../dist/src/server.js";

test("Action order and duplicates survive normalization", () => {
  assert.deepEqual(
    actionIds({ preActions: ["a"], actions: ["b"], postActions: ["a"] }),
    ["a", "b", "a"],
  );
});

test("Empty action list differs from null", () => {
  assert.deepEqual(
    actionIds({ preActions: null, actions: [], postActions: null }),
    [],
  );
});

test("A missing reference retains its list position", () => {
  assert.deepEqual(resolveIds(["a", "missing", "a"], new Map([["a", 1]])), [
    1,
    null,
    1,
  ]);
});

test("Invalid template ID cannot produce a timestamp", () => {
  assert.throws(() => templateCreatedAt({ _id: "invalid" }), /creation time/);
});

test("Long rejects fractions and unsafe numbers", () => {
  for (const n of [1.5, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => resolvers.Long.serialize(n), /safe integer/);
});

test("Missing or malformed server token prevents startup", async () => {
  for (const token of [undefined, "", "two words"])
    await assert.rejects(startApi(token, 0), /API_TOKEN/);
});
