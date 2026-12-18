# Chatbot node GraphQL API

[简体中文](README.zh-CN.md)

This read-only API lets you look up a chatbot node and follow its links to other nodes, messages, triggers and actions. Apollo Server reads the five JSON files in [data/](data/) at startup. There's no database to set up.

## Run it locally

Use Node.js 24 and npm. From the project root, copy `.env.example` to `.env` unless you already have one. Then run:

```sh
npm ci
npm run build
npm start
```

The server listens on [http://127.0.0.1:4000/](http://127.0.0.1:4000/). For development, `npm run dev` watches the TypeScript files and restarts the server when you edit them. If PowerShell blocks `npm.ps1`, use `npm.cmd` in place of `npm`.

## Bearer token

**API token for local testing** (the `API_TOKEN` value in [`.env.example`](.env.example))

```text
aea0400bee17b6bfd8ca83840bbb28dc1e0a
```

If your client has a **Bearer Token** field, paste just the token above. For a manual HTTP header, include the `Bearer` prefix and a space.

```http
Authorization: Bearer aea0400bee17b6bfd8ca83840bbb28dc1e0a
```

In Apollo Sandbox, open **Headers** and enter `Authorization` as the key. Copy everything after the colon into the value field. If you changed `API_TOKEN`, use your own token. Missing or incorrect credentials return HTTP 401 with the code `UNAUTHENTICATED`.

## Try the email node

With the server running, open another terminal and run `npm run demo`. The [demo query](examples/node.graphql) starts at **User's Email** and follows two levels of parents. It also shows which trigger recognizes the email and which action handles it. The API only reads the configuration, so running the query won't send an email or execute any stored code.

For a shorter example, run this query in Apollo Sandbox.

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

Expected result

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

To compare the greeting on two messaging platforms, run `npm run demo -- 6296be3470a0c1052f89cccb`.

## Notes on the sample data

Three details in the files affect the result of the [node query](src/schema.ts).

- **Parent IDs.** The query takes a node's `_id`, but the values in `parents` refer to `compositeId`. The [repository](src/repository.ts) indexes both. For example, the email node's `parentIds` contains `rCMUtmL3aOULyqBL`, the composite ID of **Sign up Webinar**.
- **Actions.** The only email action appears in `postActions`. The schema exposes one action list, so the API combines `preActions`, `actions` and `postActions` in that order. It keeps duplicates and distinguishes an empty list from `null`.
- **Template timestamps.** Two trigger templates lack the required `createdAt`. The [resolver](src/resolvers.ts) uses the time encoded in each ObjectId as an estimate. That gives `1642707488000` ms for both templates. The actual creation times may differ. An explicit timestamp always takes precedence.

The server allows up to six nested `parents` fields, ten nested lists and a selection depth of twelve. If you change a JSON file, rebuild and restart the compiled server so it picks up the new data.

## Tests

Run `npm test` to build and test the API. The HTTP tests use their own token and a temporary local port, so you can leave the demo running. `npm run check` also checks formatting, including both READMEs.
