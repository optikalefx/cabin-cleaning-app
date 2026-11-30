const KNOWN: Record<string, string> = {
  Creekside: "#1d6a8a",
  "Trout Run": "#c4652d",
  "Log Cabin": "#3d6b3a",
};

const PALETTE = ["#1d6a8a", "#c4652d", "#3d6b3a", "#6b4c9a", "#8a5a44", "#2f6f6a"];

export function cabinColor(cabin: string): string {
  const known = KNOWN[cabin];
  if (known) return known;
  let hash = 0;
  for (const ch of cabin) hash = (hash * 33 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

export function cabinSort(a: string, b: string): number {
  const order = ["Creekside", "Trout Run", "Log Cabin"];
  const ai = order.indexOf(a);
  const bi = order.indexOf(b);
  if (ai !== -1 || bi !== -1) {
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  }
  return a.localeCompare(b);
}
