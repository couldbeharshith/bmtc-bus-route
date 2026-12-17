import { busLabel, stopLabel } from "./labels";
import { gunzipSync, strFromU8 } from "fflate";

type Route = [string, number[]];
const raw = atob(document.getElementById("data")!.textContent!);
const [names, routeLabels, paths]: [string[], string[], string[]] = JSON.parse(
  strFromU8(gunzipSync(Uint8Array.from(raw, (c) => c.charCodeAt(0)))),
);
const bus = document.querySelector<HTMLInputElement>("#bus")!;
const stop = document.querySelector<HTMLInputElement>("#stop")!;
const start = document.querySelector<HTMLInputElement>("#start")!;
let editing = stop;
let between = false;
const routes: Route[] = [];
const answer = document.getElementById("answer")!;
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const stopKeys = names.map(key);
const initials = new Map<string, number[]>();
names.forEach((name, i) => {
  const abbreviation = key(name.split(/\s+/).map(word => word[0]).join(""));
  if (abbreviation.length < 2) return;
  const ids = initials.get(abbreviation) || [];
  ids.push(i);
  initials.set(abbreviation, ids);
});
const numbers = new Map<string, string>();
const baseNumbers = new Map<string, string>();
const groups = new Map<string, Route[]>();
for (const [index, name] of routeLabels.entries()) {
  const route: Route = [
    name,
    Array.from(paths[index], (c) => c.charCodeAt(0) - 64),
  ];
  routes.push(route);
  const first = name.split(" ")[0];
  const base = /\d/.test(first) ? first : name;
  baseNumbers.set(key(base), base);
  for (const label of new Set([base, name])) {
    numbers.set(key(label), label);
    const id = key(label);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(route);
  }
}
function element<T extends keyof HTMLElementTagNameMap>(tag: T, text = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

const byId = (id: string) => document.getElementById(id)!;
const similar = byId("similar");

function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    let diagonal = row[0];
    row[0] = i + 1;
    for (let j = 0; j < b.length; j++) {
      const previous = row[j + 1];
      row[j + 1] = Math.min(
        previous + 1,
        row[j] + 1,
        diagonal + Number(a[i] !== b[j]),
      );
      diagonal = previous;
    }
  }
  return row[b.length];
}

function choice(label: string, action: () => void) {
  const button = element("button", label);
  button.type = "button";
  button.onclick = action;
  return button;
}

function showNumbers() {
  similar.textContent = "";
  const q = key(bus.value).slice(0, 48);
  if (!q) return;
  const digits = q.replace(/\D/g, "");
  const candidates = /\s/.test(bus.value.trimStart()) ? numbers : baseNumbers;
  const ranked: { id: string; score: number }[] = [];
  let best = Infinity;
  for (const id of candidates.keys()) {
    if (id === q) continue;
    const prefix = id.startsWith(q);
    const diff = Math.abs(id.length - q.length);
    if (!prefix && diff > best + 2) continue;
    const edits = prefix ? diff : distance(q, id);
    best = Math.min(best, edits);
    const sameNumber = digits === id.replace(/\D/g, "");
    const penalty = Math.min(
      20,
      Math.abs(id.charCodeAt(id.length - 1) - q.charCodeAt(q.length - 1)),
    );
    const score =
      (q.length < 3 && !prefix ? 10000 : 0) +
      edits * 100 +
      (sameNumber ? 0 : 50) +
      Math.min(diff, 2) * 10 +
      penalty;
    ranked.push({ id, score });
  }
  ranked.sort((a, b) => a.score - b.score);
  if (!ranked.length) return;
  similar.append(element("span", groups.has(q) ? "Similar" : "Try"));
  for (const { id } of ranked.slice(0, 16)) {
    const label = candidates.get(id)!;
    similar.append(
      choice(label, () => {
        showSaved(false);
        bus.value = label;
        busChanged();
        if (!stop.value) stop.focus();
        else if (selectedStop()) document.forms[0].requestSubmit();
      }),
    );
  }
}

const homeButton = byId("home");
const star = byId("star");
const favourites = byId("favourites");
const saved = byId("saved");
const notice = byId("notice");
const storageKey = "bmtc.savedStops.v1";
let home = "";
const stars = new Set<string>();
try {
  const data = JSON.parse(localStorage.getItem(storageKey) || "{}");
  const savedHome = stopLabel(data.home || "");
  if (names.includes(savedHome)) home = savedHome;
  if (Array.isArray(data.stars))
    for (const name of data.stars.map(stopLabel))
      if (names.includes(name)) stars.add(name);
} catch {
  notice.textContent = "Saved stops could not be loaded.";
}

function selectedStop(input = stop) {
  if (names.includes(input.value)) return input.value;
  const q = key(input.value);
  const exact = stopKeys.indexOf(q);
  if (exact >= 0) return names[exact];
  const ids = initials.get(q);
  return ids?.length === 1 ? names[ids[0]] : "";
}
function showActions() {
  const name = selectedStop(editing);
  const caption = byId("editing");
  caption.hidden = !between;
  caption.textContent = (editing === start ? "Starting stop" : "Destination stop") +
    (name ? " · " + name : "");
  byId("actions").hidden = !name;
  homeButton.querySelector("span")!.textContent =
    name === home ? "Home" : "Set home";
  homeButton.title = name === home ? "Remove home" : "Set as home";
  homeButton.setAttribute("aria-pressed", String(name === home));
  star.querySelector("span")!.textContent = stars.has(name)
    ? "Starred"
    : "Star";
  star.title = stars.has(name) ? "Remove favourite" : "Add favourite";
  star.setAttribute("aria-pressed", String(stars.has(name)));
}
function showSaved(open: boolean) {
  saved.hidden = !open;
  document.querySelector<HTMLButtonElement>("button[type=submit]")!.disabled =
    open;
  byId("destination").hidden = open && !between;
  byId("origin").hidden = !between;
  byId("actions").hidden = open || !selectedStop(editing);
  favourites.querySelector("span")!.textContent = open
    ? "Close favourites"
    : "Favourites";
  favourites.setAttribute("aria-expanded", String(open));
  saved.textContent = "";
  if (!open) return;
  const available = between ? undefined : groups.get(key(bus.value));
  const served = new Set(
    available?.flatMap(([, ids]) => ids.slice(1).map((i) => names[i])),
  );
  const list = [...stars].filter((name) => name !== home);
  list.sort(
    (a, b) =>
      Number(served.has(b)) - Number(served.has(a)) || a.localeCompare(b),
  );
  if (home) list.unshift(home);
  if (!list.length)
    saved.append(
      element(
        "p",
        "Search for a stop, select it and tap Star to save it here.",
      ),
    );
  for (const name of list) {
    const button = choice(name, () => {
      editing.value = name;
      stopChanged();
      if (!between && !bus.value) bus.focus();
    });
    if (name === selectedStop(editing)) button.setAttribute("aria-current", "true");
    const notes = [];
    if (name === home) notes.push("Home");
    if (served.has(name)) notes.push("On " + bus.value.trim());
    if (notes.length) button.append(element("small", notes.join(" · ")));
    saved.append(button);
  }
}
function save() {
  showActions();
  showSaved(false);
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ home, stars: [...stars] }),
    );
    notice.textContent = "";
  } catch {
    notice.textContent =
      "Browser storage is unavailable. Changes last only until you close or reload this page.";
  }
}
homeButton.onclick = () => {
  const name = selectedStop(editing);
  home = home === name ? "" : name;
  save();
};
star.onclick = () => {
  const name = selectedStop(editing);
  if (!stars.delete(name)) stars.add(name);
  save();
};
favourites.onclick = () => showSaved(Boolean(saved.hidden));
function clearResult() {
  answer.textContent = "";
  document.querySelector(".pulse")?.remove();
}
function stopChanged() {
  updateTools();
  clearResult();
  showActions();
  showSaved(false);
}
function busChanged() {
  clearResult();
  showNumbers();
  showSaved(!saved.hidden);
  updateTools();
}
bus.oninput = () => {
  const value = busLabel(bus.value);
  if (bus.value !== value) {
    const cursor = busLabel(
      bus.value.slice(0, bus.selectionStart ?? bus.value.length),
    ).length;
    bus.value = value;
    bus.setSelectionRange(cursor, cursor);
  }
  busChanged();
};
bus.onkeydown = (event) => {
  if (event.key === "ArrowDown" && similar.firstElementChild) {
    event.preventDefault();
    similar.querySelector("button")?.focus();
  }
};
similar.onkeydown = (event) => {
  const buttons = Array.from(similar.querySelectorAll("button"));
  const index = buttons.indexOf(event.target as HTMLButtonElement);
  const columns = getComputedStyle(similar).gridTemplateColumns.split(" ").length;
  const steps: Record<string, number> = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ArrowDown: columns,
    ArrowUp: -columns,
  };
  if (event.key === "Escape" || (event.key === "ArrowUp" && index < columns)) {
    event.preventDefault();
    bus.focus();
  } else if (steps[event.key]) {
    event.preventDefault();
    buttons[index + steps[event.key]]?.focus();
  }
};
stop.value = home;
showActions();

function suggestStops(input: HTMLInputElement) {
  const list = element("div");
  list.className = "suggestions";
  list.hidden = true;
  list.id = input.id + "-choices";
  list.setAttribute("role", "listbox");
  input.parentElement!.append(list);
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-controls", list.id);
  input.setAttribute("aria-autocomplete", "list");
  let active = -1;
  function close() {
    active = -1;
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }
  close();
  function select(option: Element) {
    input.value = option.textContent!;
    close();
    stopChanged();
  }
  function update() {
    close();
    const q = key(input.value);
    if (!q || stopKeys.includes(q)) return;
    const served = new Set<number>();
    if (!between) {
      for (const [, ids] of groups.get(key(bus.value)) || [])
        ids.forEach((id) => served.add(id));
    }
    const abbreviated = initials.get(q);
    const ranked: number[][] = [[], [], [], [], [], []];
    stopKeys.forEach((k, i) => {
      const pos = k.indexOf(q);
      const initialMatch = abbreviated?.includes(i);
      if (pos < 0 && !initialMatch) return;
      const rank = initialMatch
        ? Number(!served.has(i))
        : (served.has(i) ? 2 : 4) + Number(pos > 0);
      if (ranked[rank].length < 7) ranked[rank].push(i);
    });
    list.textContent = "";
    for (const i of ranked.flat().slice(0, 7)) {
      const option = element("div", names[i]);
      option.id = list.id + i;
      option.setAttribute("role", "option");
      option.onmousedown = (e) => e.preventDefault();
      option.onclick = () => select(option);
      list.append(option);
    }
    if (list.childElementCount) {
      list.hidden = false;
      list.scrollTop = 0;
      input.setAttribute("aria-expanded", "true");
    }
  }
  input.oninput = () => {
    stopChanged();
    update();
  };
  input.onfocus = update;
  input.onblur = close;
  input.onkeydown = (e) => {
    if (e.key === "Escape") close();
    if (list.hidden) return;
    if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      select(list.children[active]);
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = list.childElementCount;
      active =
        e.key === "ArrowDown"
          ? (active + 1) % n
          : active <= 0
            ? n - 1
            : active - 1;
      Array.from(list.children).forEach((el, i) =>
        el.setAttribute("aria-selected", String(i === active)),
      );
      const option = list.children[active];
      input.setAttribute("aria-activedescendant", option.id);
      option.scrollIntoView({ block: "nearest" });
    }
  };
}
for (const input of [start, stop]) {
  suggestStops(input);
  input.addEventListener("focus", () => {
    editing = input;
    showSaved(false);
    showActions();
    if (selectedStop(input)) input.select();
  });
}

const transfers = byId("transfers");
let includeTransfers = false;
transfers.onclick = () => {
  includeTransfers = !includeTransfers;
  transfers.setAttribute("aria-checked", String(includeTransfers));
  if (answer.childElementCount) {
    clearResult();
    findBuses();
  }
};

function setMode(trip: boolean) {
  if (between === trip) return;
  between = trip;
  transfers.hidden = !trip;
  editing = trip ? start : stop;
  bus.disabled = trip;
  start.disabled = !trip;
  byId("number").hidden = trip;
  byId("by-bus").setAttribute("aria-pressed", String(!trip));
  byId("between").setAttribute("aria-pressed", String(trip));
  byId("hint").textContent = trip
    ? "Choose your starting stop and destination."
    : "Check if your bus stops at your destination.";
  document.querySelector("button[type=submit]")!.textContent =
    trip ? "Find buses" : "Check route";
  answer.classList.toggle("direct", trip);
  if (trip) similar.textContent = "";
  else showNumbers();
  stopChanged();
}
byId("between").onclick = () => setMode(true);
byId("by-bus").onclick = () => setMode(false);

function pulse(match: boolean) {
  const layer = element("div");
  layer.className = match ? "pulse match" : "pulse";
  layer.onanimationend = (event) => {
    if (event.animationName === "fade") layer.remove();
  };
  document.body.prepend(layer);
}

function search() {
  const available = groups.get(key(bus.value));
  const q = key(selectedStop() || stop.value);
  if (!available) {
    answer.append(
      element("h2", "Bus number not found"),
      element("p", "Check the letters and numbers or pick a suggested bus."),
    );
    return;
  }
  const abbreviated = initials.get(q);
  if (!q || (!abbreviated && !stopKeys.some((k) => k.includes(q)))) {
    answer.append(
      element("h2", "Stop not found"),
      element("p", "Try part of the stop name and choose a suggestion."),
    );
    return;
  }
  const exact = stopKeys.includes(q);
  const matches = (id: number) =>
    exact ? stopKeys[id] === q : stopKeys[id].includes(q) || abbreviated?.includes(id);
  const found = available.filter(([, ids]) => ids.slice(1).some(matches));
  pulse(found.length > 0);
  if (!found.length) {
    const starts = available.some(([, ids]) => matches(ids[0]));
    answer.append(
      element(
        "h2",
        starts
          ? "This stop is a starting point only"
          : "No matching stop on this bus",
      ),
      element("p", "Check the stop name or try another bus number."),
    );
    return;
  }
  const main = found.filter(([name]) => key(name) === key(bus.value));
  answer.append(
    element(
      "h2",
      !exact
        ? "Possible stop matches"
        : main.length
          ? "Yes, this bus stops here"
          : "Only some variants stop here",
    ),
    element("p", "Tap a route to see all stops."),
  );
  renderRoutes([...main, ...found.filter((r) => !main.includes(r))],
    (id, i) => i > 0 && matches(id) ? (exact ? "Your stop" : "Match") : "");
}

type Leg = { bus: string; stops: number; towards: string };

function showConnections(from: number, to: number) {
  // Two distinct first buses suffice to find the shortest change at each stop,
  // even when the best first and second legs have the same bus number.
  const first = new Map<number, Leg[]>();
  for (const [bus, ids] of routes) {
    let board = ids.indexOf(from);
    if (board < 0) continue;
    for (let i = board + 1; i < ids.length && ids[i] !== to; i++) {
      const id = ids[i];
      if (id === from) {
        board = i;
        continue;
      }
      const options = first.get(id) || [];
      const old = options.findIndex(leg => leg.bus === bus);
      const stops = i - board;
      if (old >= 0 && options[old].stops <= stops) continue;
      if (old >= 0) options.splice(old, 1);
      options.push({ bus, stops, towards: names[ids[ids.length - 1]] });
      options.sort((a, b) => a.stops - b.stops);
      if (options.length > 2) options.pop();
      first.set(id, options);
    }
  }

  const changes = new Map<number, { a: Leg; b: Leg; total: number; via: string }>();
  for (const [bus, ids] of routes) {
    let exit = ids.lastIndexOf(to);
    for (let i = exit - 1; i >= 0 && ids[i] !== from; i--) {
      const id = ids[i];
      if (id === to) {
        exit = i;
        continue;
      }
      const a = first.get(id)?.find(leg => leg.bus !== bus);
      if (!a) continue;
      const total = a.stops + exit - i;
      if (total >= (changes.get(id)?.total ?? Infinity)) continue;
      const b = { bus, stops: exit - i, towards: names[ids[ids.length - 1]] };
      changes.set(id, { a, b, total, via: names[id] });
    }
  }

  const list = element("section");
  list.id = "connections";
  list.append(element("h2", changes.size ? "One transfer" : "No one-transfer routes"));
  answer.append(list);
  if (!changes.size) return;
  list.append(element("p", "Fewest stops first. Transfer times aren’t available."));
  const seen = new Set<string>();
  const options = [...changes.values()].sort((x, y) => x.total - y.total)
    .filter(({ a, b }) => {
      const pair = a.bus + " → " + b.bus;
      if (seen.has(pair)) return false;
      seen.add(pair);
      return true;
    });
  const more = choice("More connections", next);
  function next() {
    for (const { a, b, via, total } of options.splice(0, 5)) {
      const card = element("details");
      const summary = element("summary");
      const heading = element("span");
      heading.className = "route-heading";
      heading.append(element("strong", a.bus + " → " + b.bus), element("span", total + " stops"));
      summary.append(heading, element("p", "Change at " + via));
      card.append(summary);
      for (const [leg, end] of [[a, via], [b, names[to]]] as const) {
        card.append(element("p", leg.bus + " towards " + leg.towards + " · " +
          leg.stops + (leg.stops === 1 ? " stop to " : " stops to ") + end));
      }
      list.append(card);
    }
    if (options.length) list.append(more);
    else more.remove();
  }
  next();
}

function findBuses() {
  const from = names.indexOf(selectedStop(start));
  const to = names.indexOf(selectedStop(stop));
  if (from < 0 || to < 0 || from === to) {
    answer.append(element("h2", from < 0 || to < 0
      ? "Choose both stops from the suggestions"
      : "Choose two different stops"));
    return;
  }
  // Keep the shortest direct ride for each bus label, including loop routes.
  const rides = new Map<string, { route: Route; board: number; exit: number }>();
  for (const route of routes) {
    const [name, ids] = route;
    let board = -1;
    for (let i = 0; i < ids.length; i++) {
      if (ids[i] === from) board = i;
      if (board < 0 || ids[i] !== to) continue;
      const previous = rides.get(name);
      if (!previous || i - board < previous.exit - previous.board)
        rides.set(name, { route, board, exit: i });
    }
  }
  if (includeTransfers) showConnections(from, to);
  if (!rides.size) {
    answer.append(element("h2", "No direct buses in this direction"));
    return;
  }
  const sorted = [...rides.values()].sort(
    (a, b) => (a.exit - a.board) - (b.exit - b.board),
  );
  answer.append(
    element("h2", rides.size + (rides.size === 1 ? " direct bus" : " direct buses")),
    element("p", "Fewest stops first. Tap a bus to see its route."),
  );
  renderRoutes(sorted.map(ride => ride.route), (_, i, name) => {
    const { board, exit } = rides.get(name)!;
    return i === board ? "Board here" : i === exit ? "Get off here" : "";
  }, name => {
    const { board, exit } = rides.get(name)!;
    return exit - board;
  });
}

function renderRoutes(
  results: Route[],
  marker: (id: number, index: number, name: string) => string,
  rideLength?: (name: string) => number,
) {
  const fragment = document.createDocumentFragment();
  for (const [name, ids] of results) {
    const count = rideLength ? rideLength(name) : ids.length;
    const details = element("details");
    const summary = element("summary");
    const heading = element("span");
    heading.className = "route-heading";
    heading.append(
      element("strong", name),
      element("span", count + (count === 1 ? " stop" : " stops")),
    );
    summary.append(heading);

    function timeline(full: boolean) {
      const line = element(full ? "ol" : "span");
      line.className = "timeline";
      let previous = -1;
      ids.forEach((id, i) => {
        const hit = marker(id, i, name);
        const end = i === ids.length - 1;
        if (!full && i && !hit && !end) return;
        const point = element(full ? "li" : "span");
        point.className = "point";
        if (i - previous > 1) point.classList.add("gap");
        previous = i;
        const label = element("span", names[id]);
        if (hit) {
          point.classList.add("hit");
          label.append(
            element(
              "small",
              hit + (end ? " · Last stop" : ""),
            ),
          );
        }
        point.append(label, element("span", String(i + 1)));
        line.append(point);
      });
      return line;
    }
    if (!rideLength) summary.append(timeline(false));
    details.append(summary);
    details.ontoggle = () => {
      if (!details.open || details.childElementCount > 1) return;
      const collapse = choice("Collapse route", () => {
        details.open = false;
        summary.focus({ preventScroll: true });
        summary.scrollIntoView({ block: "nearest" });
      });
      details.append(timeline(true), collapse);
    };
    fragment.append(details);
  }
  answer.append(fragment);
}
type Search = [string, string];
const quickKey = "bmtc.shortcuts.v1";
const pins = new Set<string>();
const trips: Search[] = [];
const recentTrips: Search[] = [];
const recentBuses: Search[] = [];
try {
  const data = JSON.parse(localStorage.getItem(quickKey) || "{}");
  for (const label of data.pins || [])
    if (typeof label === "string" && numbers.has(key(label))) pins.add(label);
  for (const [field, target] of Object.entries({ trips, recentTrips, recentBuses })) {
    for (const pair of data[field] || []) {
      if (!Array.isArray(pair) || pair.length !== 2) continue;
      const [a, b] = pair;
      if (typeof a !== "string" || typeof b !== "string") continue;
      if (field === "recentBuses" ? numbers.has(key(a)) : names.includes(a) && names.includes(b))
        target.push([a, b]);
    }
  }
} catch {
  notice.textContent = "Shortcuts could not be loaded.";
}

const library = byId("library");
const shortcuts = byId("shortcuts");
const keep = byId("keep");
const swap = byId("swap");
function currentSearch(): Search {
  return [
    between ? selectedStop(start) : numbers.get(key(bus.value)) || "",
    selectedStop() || (between ? "" : stop.value.trim()),
  ];
}
function indexOfPair(list: Search[], [a, b]: Search) {
  return list.findIndex(([x, y]) => x === a && y === b);
}
function updateTools() {
  const pair = currentSearch();
  const saved = between ? indexOfPair(trips, pair) >= 0 : pins.has(pair[0]);
  keep.hidden = !pair[0] || (between && (!pair[1] || pair[0] === pair[1]));
  keep.textContent = between
    ? saved ? "Unsave trip" : "Save trip"
    : saved ? "Unpin bus" : "Pin bus";
  library.textContent = between ? "Saved & recent" : "Pinned & recent";
  swap.hidden = !between;
  shortcuts.hidden = true;
  library.setAttribute("aria-expanded", "false");
}
function storeTools() {
  try {
    localStorage.setItem(quickKey, JSON.stringify({ pins: [...pins], trips, recentTrips, recentBuses }));
  } catch {
    notice.textContent = "Shortcuts are only available until you reload.";
  }
}
keep.onclick = () => {
  const pair = currentSearch();
  if (between) {
    const i = indexOfPair(trips, pair);
    if (i < 0) trips.unshift(pair);
    else trips.splice(i, 1);
  } else if (!pins.delete(pair[0])) pins.add(pair[0]);
  storeTools();
  updateTools();
};
swap.onclick = () => {
  [start.value, stop.value] = [stop.value, start.value];
  stopChanged();
};
for (const input of [bus, start, stop]) {
  const clear = choice("×", () => {
    input.value = "";
    input.focus();
    input.dispatchEvent(new Event("input"));
  });
  clear.className = "clear";
  clear.setAttribute("aria-label", "Clear " + input.labels![0].textContent!.toLowerCase());
  input.after(clear);
}

function showTools() {
  showSaved(false);
  shortcuts.replaceChildren();
  shortcuts.hidden = false;
  library.setAttribute("aria-expanded", "true");
  const recent = between ? recentTrips : recentBuses;
  function addSearch([first, destination]: Search) {
    const button = choice(first + " → " + destination, () => {
      (between ? start : bus).value = first;
      stop.value = destination;
      stopChanged();
      if (!between) showNumbers();
      document.forms[0].requestSubmit();
    });
    button.className = "entry";
    shortcuts.append(button);
  }
  if (between && trips.length) {
    shortcuts.append(element("p", "Saved trips"));
    trips.forEach(addSearch);
  } else if (!between && pins.size) {
    shortcuts.append(element("p", "Pinned buses"));
    for (const label of pins) {
      const button = choice(label, () => {
        bus.value = label;
        busChanged();
        if (selectedStop()) document.forms[0].requestSubmit();
        else stop.focus();
      });
      button.className = "pin";
      shortcuts.append(button);
    }
  }
  if (recent.length) {
    shortcuts.append(element("p", "Recent searches"));
    recent.forEach(addSearch);
    const erase = choice("Clear recent searches", () => {
      recent.length = 0;
      storeTools();
      showTools();
      library.focus();
    });
    erase.className = "erase";
    shortcuts.append(erase);
  }
  if (!shortcuts.childElementCount)
    shortcuts.append(element("p", between
      ? "Choose two stops to save a trip. Recent searches will appear here."
      : "Enter a bus number to pin it. Recent searches will appear here."));
}
library.onclick = () => shortcuts.hidden ? showTools() : updateTools();
updateTools();

document.forms[0].onsubmit = (e) => {
  e.preventDefault();
  showSaved(false);
  bus.blur();
  stop.blur();
  clearResult();
  start.blur();
  updateTools();
  const pair = currentSearch();
  if (pair[0] && pair[1] && (!between || pair[0] !== pair[1])) {
    const recent = between ? recentTrips : recentBuses;
    const i = indexOfPair(recent, pair);
    if (i >= 0) recent.splice(i, 1);
    recent.unshift(pair);
    if (recent.length > 5) recent.pop();
    storeTools();
  }
  if (between) findBuses();
  else search();
};
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker
    .register("./sw.js")
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      document.getElementById("offline")!.textContent = "Available offline";
    })
    .catch(() => {});
}
