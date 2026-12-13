/**
 * Keyboard movement inside the version filmstrip (QA-046). The filmstrip is ONE Tab stop (roving tabindex); arrow keys
 * move between cards: Left/Right along a lane, Up/Down to the nearest card in the next lane that has one, Home/End to
 * the ends of the lane. Pure so it can be tested without a DOM.
 */
export interface NavItem {
  key: string;
  lane: number;
  col: number;
}

export type NavKey = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Home" | "End";

export function isNavKey(key: string): key is NavKey {
  return key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown" || key === "Home" || key === "End";
}

function laneItems(items: readonly NavItem[], lane: number): NavItem[] {
  return items.filter((i) => i.lane === lane).sort((a, b) => a.col - b.col);
}

/** The item the key moves to, or null when there is nowhere to go (focus stays put). */
export function nextNavItem(items: readonly NavItem[], currentKey: string, key: NavKey): NavItem | null {
  const cur = items.find((i) => i.key === currentKey);
  if (!cur) return null;
  const lane = laneItems(items, cur.lane);
  switch (key) {
    case "ArrowRight":
      return lane.find((i) => i.col > cur.col) ?? null;
    case "ArrowLeft":
      return [...lane].reverse().find((i) => i.col < cur.col) ?? null;
    case "Home":
      return lane[0] === cur ? null : (lane[0] ?? null);
    case "End":
      return lane[lane.length - 1] === cur ? null : (lane[lane.length - 1] ?? null);
    case "ArrowDown":
    case "ArrowUp": {
      const lanes = [...new Set(items.map((i) => i.lane))].sort((a, b) => a - b);
      const target = key === "ArrowDown" ? lanes.find((l) => l > cur.lane) : [...lanes].reverse().find((l) => l < cur.lane);
      if (target === undefined) return null;
      // Nearest column; on a tie the earlier version, so moving down and back up returns to the same card.
      return laneItems(items, target).reduce((best, i) => (Math.abs(i.col - cur.col) < Math.abs(best.col - cur.col) ? i : best));
    }
  }
}
