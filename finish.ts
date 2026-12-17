import { createHash } from "node:crypto";
const html = await Bun.file("out/index.html").text();
if (html !== (await Bun.file("agent_temp/page.html").text()))
  throw Error("Incomplete export");
const version = createHash("sha256").update(html).digest("base64");
await Bun.write(
  "out/sw.js",
  (await Bun.file("worker.js").text()).replace("{{version}}", version),
);
console.log("Standalone page", Buffer.byteLength(html), "bytes");

