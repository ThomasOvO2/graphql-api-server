import { readFile } from "node:fs/promises";

const port = Number(process.env.PORT ?? 4000);
const query = await readFile(
  new URL("./node.graphql", import.meta.url),
  "utf8",
);
const nodeId = process.argv[2] ?? "6297172e70a0c165b989cd10";
const response = await fetch(`http://127.0.0.1:${port}/`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${process.env.API_TOKEN}`,
  },
  body: JSON.stringify({ query, variables: { nodeId } }),
});

const result = await response.json();
console.log(JSON.stringify(result, null, 2));
if (!response.ok || result.errors) process.exitCode = 1;
