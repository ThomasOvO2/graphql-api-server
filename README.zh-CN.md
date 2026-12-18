# 聊天机器人节点查询 API

[English](README.md)

给定一个节点 ID，就可以查到它的上游节点、触发条件、回复内容和关联动作。服务启动时会读取 [data 目录](data/)里的 5 份 JSON 文件，不用另装数据库。

## 在本地运行

建议使用 Node.js 24 和 npm。第一次运行前，先在项目根目录把 `.env.example` 复制为 `.env`。如果已经有自己的配置，保留原文件即可。

```sh
npm ci
npm run build
npm start
```

启动后打开 [http://127.0.0.1:4000/](http://127.0.0.1:4000/)。开发时可以用 `npm run dev`，修改 TypeScript 文件后服务会自动重启。

如果 PowerShell 提示无法加载 `npm.ps1`，把命令里的 `npm` 换成 `npm.cmd` 即可。比如已经安装依赖并编译过，直接运行 `npm.cmd start` 就能启动服务。

## Bearer Token（接口测试令牌）

下面是本地测试用的 **API 令牌**，对应 [`.env.example`](.env.example) 中的 `API_TOKEN`。

```text
aea0400bee17b6bfd8ca83840bbb28dc1e0a
```

如果客户端有专门的 **Bearer Token** 输入框，只需粘贴上面的令牌。手动填写 HTTP 请求头时，需要在令牌前加上 `Bearer` 和一个空格。

```http
Authorization: Bearer aea0400bee17b6bfd8ca83840bbb28dc1e0a
```

在 Apollo Sandbox 的 **Headers** 里点击 **New Header**，键名填 `Authorization`，值填上面冒号后从 `Bearer` 开始的全部内容。如果改过 `API_TOKEN`，请使用你配置的令牌。漏填或填错令牌时，接口会返回 HTTP 401，错误码为 `UNAUTHENTICATED`。

## 从邮箱节点开始查

保持服务运行，另开一个终端，在项目根目录执行 `npm run demo`。[示例查询](examples/node.graphql)从 **User's Email** 出发，往上两级可以看到用户先收到欢迎消息，然后选择报名研讨会。返回结果里还能看到识别邮箱的触发器和发送邮件的动作。接口只读取配置，查询时不会真的发邮件，也不会执行模板里的代码。

在 **Operation** 里运行下面这条查询，就能看到邮箱节点和它直接关联的对象。

```graphql
query {
  node(nodeId: "6297172e70a0c165b989cd10") {
    name
    parents {
      name
    }
    trigger {
      name
    }
    actions {
      name
    }
  }
}
```

返回结果

```json
{
  "data": {
    "node": {
      "name": "User's Email",
      "parents": [{ "name": "Sign up Webinar" }],
      "trigger": { "name": "Email Trigger" },
      "actions": [{ "name": "Send Email Action" }]
    }
  }
}
```

想看两个消息平台上的欢迎语有什么区别，可以换一个节点试试。

```sh
npm run demo -- 6296be3470a0c1052f89cccb
```

## 对照原始数据看结果

对照 [GraphQL 类型定义](src/schema.ts) 和 JSON 文件，有三处容易产生疑问。

**父节点怎么查？** 入口参数 `nodeId` 对应节点的 `_id`，而 `parents` 里存的是父节点的 `compositeId`。例如，邮箱节点的 `parentIds` 里有个值叫 `rCMUtmL3aOULyqBL`，它对应 **Sign up Webinar** 的 `compositeId`。因此[数据层](src/repository.ts)给这两个字段分别建了索引。

**为什么原文件里 actions 为空，查询却能看到邮件动作？** 这条动作放在了 `postActions` 里。接口只提供一组动作字段，所以这里按 `preActions`、`actions`、`postActions` 的顺序合并，保留重复项。三项都为 `null` 时返回 `null`，明确给出的空列表则保留为 `[]`。

**两个模板的创建时间为什么相同？** 两份触发器模板都缺少必填的 `createdAt`。[解析器](src/resolvers.ts)用 ObjectId 里的时间估算，两条记录都得到 `1642707488000` 毫秒。这个值只反映 ID 的生成时间，实际创建时间可能有差异。原文件有时间戳时直接用原值。

一次查询最多可以连续查 6 层父节点，列表嵌套上限为 10 层，选择集深度上限为 12 层。如果用 `npm start` 运行编译后的服务，改过 JSON 文件后要重新执行 `npm run build` 并重启服务。

## 运行测试

`npm test` 会先编译再运行测试。接口测试使用独立令牌和临时端口，可以和本地服务同时运行。提交前运行 `npm run check`，还会检查代码和两份 README 的格式。
