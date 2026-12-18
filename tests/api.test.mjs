import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { startApi } from "../dist/src/server.js";
import nodes from "../data/node.json" with { type: "json" };
import templates from "../data/resourceTemplate.json" with { type: "json" };
import responses from "../data/response.json" with { type: "json" };

const query = await readFile(
  new URL("../examples/node.graphql", import.meta.url),
  "utf8",
);
const token = "test-key";
const emailNodeId = "6297172e70a0c165b989cd10";

let api;

before(async () => {
  api = await startApi(token, 0);
});
after(async () => {
  await api?.server.stop();
});

async function request(body, authorization = "Bearer " + token) {
  const headers = { "Content-Type": "application/json" };
  if (authorization) headers.Authorization = authorization;
  const response = await fetch(api.url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return {
    status: response.status,
    headers: response.headers,
    body: await response.json(),
  };
}

async function getNode(nodeId) {
  const { body, status } = await request({ query, variables: { nodeId } });
  assert.equal(status, 200);
  assert.equal(body.errors, undefined, JSON.stringify(body.errors));
  return body.data.node;
}

for (const header of [
  "",
  "Bearer",
  "Basic test-key",
  "Bearer test-KeY",
  "Bearer test-key extra",
]) {
  test("Rejects " + (header || "missing credentials"), async () => {
    const { status, headers, body } = await request(
      { query: "{__typename}" },
      header,
    );
    assert.equal(status, 401);
    assert.equal(headers.get("www-authenticate"), "Bearer");
    assert.equal(body.errors[0].extensions.code, "UNAUTHENTICATED");
    assert.equal(body.errors[0].extensions.stacktrace, undefined);
    assert.equal(body.data, undefined);
  });
}
test("Accepts case-insensitive auth scheme", async () => {
  const { body } = await request({ query: "{__typename}" }, "bearer " + token);
  assert.deepEqual(body, { data: { __typename: "Query" } });
});

for (const row of nodes) {
  test("Resolves " + row.name, async () => {
    const n = await getNode(row._id);
    for (const key of [
      "_id",
      "name",
      "createdAt",
      "updatedAt",
      "description",
      "root",
      "global",
      "compositeId",
      "priority",
      "colour",
    ]) {
      assert.equal(n[key], row[key] ?? null, key);
    }
    assert.equal(n.triggerId, row.trigger);
    assert.equal(n.trigger?._id ?? null, row.trigger);
    assert.deepEqual(n.parentIds, row.parents);
    assert.deepEqual(n.parents?.map((p) => p.compositeId) ?? null, row.parents);
    assert.deepEqual(n.responseIds, row.responses);
    assert.deepEqual(n.responses?.map((r) => r._id) ?? null, row.responses);
    assert.deepEqual(
      n.actions?.map((action) => action._id) ?? null,
      n.actionIds,
    );
  });
}

test("Traverses two composite references", async () => {
  const [parent] = (await getNode(emailNodeId)).parents;
  assert.equal(parent.name, "Sign up Webinar");
  assert.equal(parent.parents[0].name, "Greeting Message");
});

test("Returns trigger template JSON, original source and inferred timestamp", async () => {
  const { trigger } = await getNode(emailNodeId);
  assert.equal(trigger.name, "Email Trigger");
  assert.equal(trigger.updatedAt, null);
  const t = trigger.resourceTemplate;
  assert.equal(t._id, trigger.resourceTemplateId);
  assert.equal(t.createdAt, 1642707488000);
  const original = templates.find((row) => row._id === t._id);
  assert.deepEqual(t.schema, original.schema);
  assert.equal(t.functionString, original.functionString);
});

test("Resolves post-action and preserves explicit template time", async () => {
  const node = await getNode(emailNodeId);
  assert.deepEqual(node.actionIds, ["6530933e6a1690d2f0c78a92"]);
  const [action] = node.actions;
  assert.equal(action.name, "Send Email Action");
  assert.equal(action.resourceTemplate.name, "Send Email");
  assert.equal(action.resourceTemplate.createdAt, 1654758039590);
});

test("Preserves platforms, locale ID and message arrays", async () => {
  const [reply] = (await getNode("6296be3470a0c1052f89cccb")).responses;
  assert.deepEqual(
    reply.platforms.map((p) => p.build),
    [1, 2],
  );
  const raw = responses.find((r) => r._id === reply._id);
  reply.platforms.forEach((p, i) => {
    assert.equal(p.localeGroups[0].localeGroupId, "default");
    assert.deepEqual(
      p.localeGroups[0].variations,
      raw.platforms[i].localeGroups[0].variations,
    );
  });
});

for (const id of ["unknown", null, undefined]) {
  test(`Returns null for ${id}`, async () => {
    assert.equal(await getNode(id), null);
  });
}

test("Rejects fields outside the contract", async () => {
  const result = await request({ query: "{node{postActions}}" });
  assert.equal(
    result.body.errors[0].extensions.code,
    "GRAPHQL_VALIDATION_FAILED",
  );
});

test("Reads the messages attached to a parent node", async () => {
  const { body } = await request({
    query: `query ParentMessages($id: ID) {
      node(nodeId: $id) {
        parents { responses { platforms { localeGroups { variations { name } } } } }
      }
    }`,
    variables: { id: emailNodeId },
  });
  assert.equal(body.errors, undefined);
  const [reply] = body.data.node.parents[0].responses;
  assert.equal(
    reply.platforms[0].localeGroups[0].variations[0].name,
    "Standard",
  );
});

function parentQuery(depth) {
  let fields = "name";
  for (let i = 0; i < depth; i++) fields = `parents { ${fields} }`;
  return { query: `{ node { ${fields} } }` };
}

test("Allows six parent levels", async () => {
  const { body } = await request(parentQuery(6));
  assert.equal(body.errors, undefined);
});

test("Rejects a seventh parent level", async () => {
  const result = await request(parentQuery(7));
  assert.equal(
    result.body.errors[0].extensions.code,
    "GRAPHQL_VALIDATION_FAILED",
  );
});
