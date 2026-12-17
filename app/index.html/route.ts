import { readFileSync } from "node:fs";

export const dynamic = "force-static";

export function GET() {
  return new Response(readFileSync("agent_temp/page.html", "utf8"), {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
