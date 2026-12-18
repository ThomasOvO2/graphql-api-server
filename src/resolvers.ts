import { GraphQLScalarType, GraphQLError, Kind } from "graphql";
import { GraphQLJSON } from "graphql-type-json";
import { actionIds, resolveIds, store, type NodeRecord } from "./repository.ts";

function safeLong(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value))
    throw new GraphQLError("Long requires a safe integer.");
  return value;
}

export function templateCreatedAt(template: {
  _id: string;
  createdAt?: number | null;
}) {
  if (template.createdAt != null) return template.createdAt;
  // 两份模板缺少创建时间。用 ObjectId 的生成时间估算，秒换算成毫秒。
  if (!/^[a-f0-9]{24}$/i.test(template._id))
    throw new GraphQLError("Missing template creation time.");
  return Number.parseInt(template._id.slice(0, 8), 16) * 1000;
}

function resourceTemplate(row: { resourceTemplateId?: string | null }) {
  if (!row.resourceTemplateId) return null;
  return store.templates.get(row.resourceTemplateId) ?? null;
}

export const resolvers = {
  Long: new GraphQLScalarType({
    name: "Long",
    description:
      "Integer in JavaScript's safe range, used for epoch milliseconds.",
    serialize: safeLong,
    parseValue: safeLong,
    parseLiteral(ast) {
      return safeLong(ast.kind === Kind.INT ? Number(ast.value) : null);
    },
  }),
  JSON: GraphQLJSON,
  Query: {
    node(_: unknown, { nodeId }: { nodeId?: string | null }) {
      if (!nodeId) return null;
      return store.nodes.get(nodeId) ?? null;
    },
  },
  NodeObject: {
    parentIds: (node: NodeRecord) => node.parents,
    parents: (node: NodeRecord) =>
      resolveIds(node.parents, store.nodesByCompositeId),
    triggerId: (node: NodeRecord) => node.trigger,
    trigger(node: NodeRecord) {
      if (!node.trigger) return null;
      return store.triggers.get(node.trigger) ?? null;
    },
    responseIds: (node: NodeRecord) => node.responses,
    responses: (node: NodeRecord) =>
      resolveIds(node.responses, store.responses),
    actionIds,
    actions: (node: NodeRecord) => resolveIds(actionIds(node), store.actions),
  },
  Trigger: { resourceTemplate },
  Action: { resourceTemplate },
  ResourceTemplate: { createdAt: templateCreatedAt },
  ResponseLocaleGroup: {
    localeGroupId: (group: { localeGroup: string }) => group.localeGroup,
  },
};
