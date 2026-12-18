import nodes from "../data/node.json" with { type: "json" };
import actions from "../data/action.json" with { type: "json" };
import triggers from "../data/trigger.json" with { type: "json" };
import responses from "../data/response.json" with { type: "json" };
import templates from "../data/resourceTemplate.json" with { type: "json" };

type Ids = string[] | null;

export interface NodeRecord {
  _id: string;
  compositeId: string | null;
  parents: Ids;
  trigger: string | null;
  responses: Ids;
  preActions: Ids;
  actions: Ids;
  postActions: Ids;
}

function indexBy<T extends { _id: string }>(
  rows: T[],
  key: (row: T) => string | null = (row) => row._id,
): ReadonlyMap<string, T> {
  const map = new Map<string, T>();
  for (const row of rows) {
    const id = key(row);
    if (id === null) continue;
    if (map.has(id)) throw new Error("Duplicate index key: " + id);
    map.set(id, row);
  }
  return map;
}

export const store = {
  nodes: indexBy(nodes),
  // parents 里存的是父节点的 compositeId，入口查询用的则是 _id。
  nodesByCompositeId: indexBy(nodes, (node) => node.compositeId),
  triggers: indexBy(triggers),
  responses: indexBy(responses),
  actions: indexBy(actions),
  templates: indexBy(templates),
};

export function actionIds(
  node: Pick<NodeRecord, "preActions" | "actions" | "postActions">,
): Ids {
  // 邮件动作挂在 postActions 下。合并时保留执行顺序，也保留重复的动作。
  const groups = [node.preActions, node.actions, node.postActions].filter(
    (group) => group != null,
  );
  return groups.length ? groups.flat() : null;
}

export function resolveIds<T>(ids: Ids, lookup: ReadonlyMap<string, T>) {
  return ids?.map((id) => lookup.get(id) ?? null) ?? null;
}
