import { busLabel, stopLabel } from "./labels";
import { gunzipSync, strFromU8 } from "fflate";

type Route = [string, number[]];
const raw = atob(document.getElementById("data")!.textContent!);
const [names, routeLabels, paths]: [string[], string[], string[]] = JSON.parse(
  strFromU8(gunzipSync(Uint8Array.from(raw, (c) => c.charCodeAt(0)))),
);
const bus = document.querySelector<HTMLInputElement>("#bus")!;
const stop = document.querySelector<HTMLInputElement>("#stop")!;
const answer = document.getElementById("answer")!;
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const stopKeys = names.map(key);
const numbers = new Map<string, string>();
const baseNumbers = new Map<string, string>();
const groups = new Map<string, Route[]>();
for (const [index, name] of routeLabels.entries()) {
  const route: Route = [
    name,
    Array.from(paths[index], (c) => c.charCodeAt(0) - 64),
  ];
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

function selectedStop() {
  if (names.includes(stop.value)) return stop.value;
  return names[stopKeys.indexOf(key(stop.value))] || "";
}
function showActions() {
  const name = selectedStop();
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
  byId("destination").hidden = open;
  byId("actions").hidden = open || !selectedStop();
  favourites.querySelector("span")!.textContent = open
    ? "Close favourites"
    : "Favourites";
  favourites.setAttribute("aria-expanded", String(open));
  saved.textContent = "";
  if (!open) return;
  const available = groups.get(key(bus.value));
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
      stop.value = name;
      stopChanged();
      if (!bus.value) bus.focus();
    });
    if (name === selectedStop()) button.setAttribute("aria-current", "true");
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
  const name = selectedStop();
  home = home === name ? "" : name;
  save();
};
star.onclick = () => {
  const name = selectedStop();
  if (!stars.delete(name)) stars.add(name);
  save();
};
favourites.onclick = () => showSaved(Boolean(saved.hidden));
function clearResult() {
  answer.textContent = "";
  document.querySelector(".pulse")?.remove();
}
function stopChanged() {
  clearResult();
  showActions();
  showSaved(false);
}
function busChanged() {
  clearResult();
  showNumbers();
  showSaved(!saved.hidden);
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
    {
      for (const [, ids] of groups.get(key(bus.value)) || [])
        ids.forEach((id) => served.add(id));
    }
    const ranked: number[][] = [[], [], [], [], []];
    stopKeys.forEach((k, i) => {
      const pos = k.indexOf(q);
      if (pos < 0) return;
      const rank = k === q ? 0 : (served.has(i) ? 1 : 3) + Number(pos > 0);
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
suggestStops(stop);
stop.addEventListener("focus", () => {
  if (selectedStop()) stop.select();
});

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
  const q = key(stop.value);
  if (!available) {
    answer.append(
      element("h2", "Bus number not found"),
      element("p", "Check the letters and numbers or pick a suggested bus."),
    );
    return;
  }
  if (!q || !stopKeys.some((k) => k.includes(q))) {
    answer.append(
      element("h2", "Stop not found"),
      element("p", "Try part of the stop name and choose a suggestion."),
    );
    return;
  }
  const exact = stopKeys.includes(q);
  const matches = (id: number) =>
    exact ? stopKeys[id] === q : stopKeys[id].includes(q);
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
  const fragment = document.createDocumentFragment();
  for (const [name, ids] of [
    ...main,
    ...found.filter((r) => !main.includes(r)),
  ]) {
    const details = element("details");
    const summary = element("summary");
    const heading = element("span");
    heading.className = "route-heading";
    heading.append(
      element("strong", name),
      element("span", ids.length + " stops"),
    );
    summary.append(heading);

    function timeline(full: boolean) {
      const line = element(full ? "ol" : "span");
      line.className = "timeline";
      let previous = -1;
      ids.forEach((id, i) => {
        const hit = i > 0 && matches(id);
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
              (exact ? "Your stop" : "Match") + (end ? " · Last stop" : ""),
            ),
          );
        }
        point.append(label, element("span", String(i + 1)));
        line.append(point);
      });
      return line;
    }
    summary.append(timeline(false));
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
document.forms[0].onsubmit = (e) => {
  e.preventDefault();
  showSaved(false);
  bus.blur();
  stop.blur();
  clearResult();
  search();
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
