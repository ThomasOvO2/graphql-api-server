import { timingSafeEqual } from "node:crypto";
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { depthLimit } from "@graphile/depth-limit";
import { GraphQLError } from "graphql";
import { typeDefs } from "./schema.ts";
import { resolvers } from "./resolvers.ts";

export async function startApi(token: string | undefined, port: number) {
  if (!token || !/^[-A-Za-z0-9._~+/]+=*$/.test(token))
    throw new Error("Set a valid API_TOKEN in .env or the environment.");
  if (!Number.isInteger(port) || port < 0 || port > 65535)
    throw new Error("Invalid PORT.");
  const expected = Buffer.from(token);

  const server = new ApolloServer({
    typeDefs,
    resolvers,
    includeStacktraceInErrorResponses: false,
    // 最多查 6 层父节点，再给 responses 到 variations 的 4 层列表留出空间。
    validationRules: [
      depthLimit({
        maxDepth: 12,
        maxListDepth: 10,
        maxSelfReferentialDepth: 6,
      }),
    ],
  });

  const { url } = await startStandaloneServer(server, {
    listen: { host: "127.0.0.1", port },
    context: async ({ req, res }) => {
      const header = req.headers.authorization ?? "";
      const match = /^Bearer +(.+)$/i.exec(header);
      const supplied = Buffer.from(match?.[1] ?? "");
      if (
        supplied.length !== expected.length ||
        !timingSafeEqual(supplied, expected)
      ) {
        res.setHeader("WWW-Authenticate", "Bearer");
        throw new GraphQLError("Valid Bearer token required.", {
          extensions: { code: "UNAUTHENTICATED", http: { status: 401 } },
        });
      }
      return {};
    },
  });
  return { url, server };
}
