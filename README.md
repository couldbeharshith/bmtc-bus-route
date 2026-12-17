# BMTC Route Finder

[Open the route finder](https://bmtc-bus-route.vercel.app/)

On Android, open the site in Chrome and choose **Add to Home screen** → **Install**. On iPhone, use **Share** → **Add to Home Screen** in Safari. Wait for **Available offline** before disconnecting.

Check whether a Bengaluru BMTC bus serves your destination. Enter a number such as **500D** and choose **Central Silk Board**. Check the direction and route variant, then tap a timeline to see every stop. The number beside each stop is its position from the start of that trip.

The Plan a trip tab lists direct buses for the selected direction, sorted by the fewest stops. Enable **Include connecting buses** for suggested trips with one change at a shared stop. Suggestions use stop order and count, without live schedules or transfer times. Select either field to use Home or Starred stops.

Pin a bus in **Check a bus** or choose two stops and save the journey in **Plan a trip**. Use ⇅ to reverse the stops and × to clear a field. Each tab keeps its five most recent searches on this device. Clear recent searches from the shortcuts menu without removing pinned buses or saved trips.

The route finder accepts lowercase letters and hyphenated numbers. It suggests similar buses and lets you save a home stop and favourites in your browser. No account or location permission is needed.

## Offline use

Wait for **Available offline** on your first visit. Searches run on the device. When you reopen the page online, it checks for an updated version. If the connection fails or takes too long, the service worker uses the saved page.

## Run locally

Install [Bun](https://bun.sh/) and a current Node.js LTS release, then run

```sh
bun install --frozen-lockfile
bun run build
bun start
```

Open [localhost:3000](http://127.0.0.1:3000). The build embeds the full lookup table and client code in `out/index.html`. You can copy that file alone for offline use. For a hosted copy, serve it alongside `out/sw.js`, `out/app.webmanifest`, `out/192.png` and `out/512.png` over HTTPS.

## Deployment

Vercel uses `vercel.json` to build and serve the static export. The production branch is `main`. Pushes to `main` automatically trigger a production deployment. For a manual production deployment from a linked checkout, run `vercel --prod`.

## Data and licence

The [December 2026 snapshot](https://github.com/Vonter/bmtc-gtfs/tree/9932a4feec2df3d6586e16501cafb132e5d62fc8) contains 8,359 route records and 5,061 distinct stop names. It comes from an unofficial community dataset based on Namma BMTC. Service can change. Check the destination board before boarding. The app has no live arrivals or vehicle tracking.

To refresh the database, update the pinned revision in `refresh.ts`, run `bun run refresh`, and rebuild. Update the source links, date and counts alongside `routes.json.gz`. Routine builds use the checked-in snapshot.

The application code uses the [MIT licence](LICENSE). The [derived route database](DATA-LICENSE) remains under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
