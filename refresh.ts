import { busLabel, stopLabel } from "./labels";
import { parse } from "csv-parse/sync";

const revision = process.argv[2] || "9932a4feec2df3d6586e16501cafb132e5d62fc8";
const url =
  "https://raw.githubusercontent.com/Vonter/bmtc-gtfs/" +
  revision +
  "/csv/routes.csv";
const response = process.argv[3] ? Bun.file(process.argv[3]) : await fetch(url);
if (response instanceof Response && !response.ok)
  throw Error(response.statusText);
const rows = parse(await response.text(), { columns: true }) as Record<
  string,
  string
>[];
const stops = new Map<string, number>();
const routes = rows.map((row): [string, number[]] => {
  const names = Array.from(
    row.stop_list.matchAll(/'([^']*)'|"([^"]*)"/g),
    (m) => stopLabel(m[1] ?? m[2]),
  );
  if (
    !names.length ||
    names.length !== Number(row.stop_count) ||
    names.includes("")
  )
    throw Error(row.name);
  return [
    busLabel(row.name).trim().replace(/\s+/g, " "),
    names.map((name) => {
      if (!stops.has(name)) stops.set(name, stops.size);
      return stops.get(name)!;
    }),
  ];
});
routes.sort((a, b) => a[0].localeCompare(b[0], "en", { numeric: true }));
console.log(routes.length, stops.size);
await Bun.write(
  "routes.json.gz",
  Bun.gzipSync(JSON.stringify([[...stops.keys()], routes]), { level: 9 }),
);
