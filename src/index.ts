import { startApi } from "./server.ts";

const { url } = await startApi(
  process.env.API_TOKEN,
  Number(process.env.PORT ?? 4000),
);

console.log(`GraphQL ready at ${url}`);
