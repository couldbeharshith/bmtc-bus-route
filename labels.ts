const hyphens = /[-\u2010-\u2015\u2212]/g;

export function busLabel(value: string) {
  return value.replace(hyphens, "").toUpperCase();
}

export function stopLabel(value: string) {
  return value.replace(hyphens, " ").replace(/\s+/g, " ").trim();
}
