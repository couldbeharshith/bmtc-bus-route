import { gzipSync, gunzipSync } from "node:zlib";

const [names, routes]: [string[], [string, number[]][]] = JSON.parse(
  gunzipSync(await Bun.file("routes.json.gz").arrayBuffer()).toString(),
);
// Group similar fields for compression. One code unit per stop, above JSON control characters.
if (names.length > 0xd800 - 64) throw Error("Stop index exceeds packed range");
const packed = JSON.stringify([
  names,
  routes.map(([label]) => label),
  routes.map(([, ids]) => String.fromCharCode(...ids.map((id) => id + 64))),
]);
const data = gzipSync(packed, { level: 9 }).toString("base64");
const build = await Bun.build({
  entrypoints: ["client.ts"],
  minify: true,
  format: "iife",
});
if (!build.success) throw new AggregateError(build.logs);
const script = await build.outputs[0].text();
const html = (await Bun.file("page.html").text())
  .replace("{{routes}}", data)
  .replace("{{script}}", () => script);
if (!html.includes(script) || html.includes("{{"))
  throw Error("Incomplete page template");
await Bun.write("agent_temp/page.html", html);
