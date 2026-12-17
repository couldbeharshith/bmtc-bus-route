# BMTC Route Finder

- Use Bun and TypeScript. Run `bun run build` then `bun start` for the local preview.
- Next.js exports the static page. Deploy `out/index.html`, `out/sw.js`, `out/app.webmanifest` and both exported PNG icons together over HTTPS. The HTML file also works on its own from disk.
- Keep the two-input lookup local, with no network calls for searches, external assets, or client framework runtime.
- Keep `routes.json.gz` in Git. Run `bun run refresh` to regenerate from the pinned Vonter/bmtc-gtfs CSV. When changing the revision in refresh.ts, update the source link and snapshot date in page.html. Retain ODbL attribution for the derived database.
- Ignore /temp/ completely. Use /agent_temp/ for disposable build files.
- Keep bus suggestions and stop search offline. Store home and favourites by stop name in browser storage so dataset refreshes can reorder stop IDs.
- Keep the page monochrome except for temporary green or red result feedback. Respect reduced motion. Follow the system colour scheme by default, fall back to dark and apply saved theme choices before first paint.
- Use pure black for the dark background. Use labels.ts when importing data and displaying saved stops. Bus labels are uppercase without hyphens, and stop names use spaces instead of hyphens.
- Keep route previews compact with original stop positions. Render full stop lists only when a route is opened.
- Keep the packed route encoding in bundle.ts and client.ts in sync. Serve the exported HTML unchanged so the offline installer can verify its hash and reuse the first download.
- Vercel builds the static out directory using vercel.json. Revalidate online navigations and fall back to the offline copy on failure.
