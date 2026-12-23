import {
  familyOf,
  isKeyDefender,
  isKeySkill,
  isManCoverage,
  lookKey,
  oppLookKey,
  oppPlayKey,
  playKey,
  playerFits,
  pressureLabel,
  schemeRate,
  slotsForConcept,
  slotsForLook,
} from "@/lib/catalog";
import type {
  ConceptId,
  Context,
  CoverageId,
  Family,
  GameType,
  Look,
  Perspective,
  Play,
  Player,
  Position,
  Pressure,
  Result,
  SituationId,
  Suggestion,
  Weather,
  Duel,
} from "@/lib/types";

export type EvalInput = {
  play: Play;
  look: Look;
  gameType: GameType;
  perspective: Perspective;
  context: Context;
  players: Player[];
  assignments: Record<string, Record<string, string>>;
};

const PRESSURE: Record<Pressure, Record<Family, number>> = {
  none: { run: 0, perimeter: 0, quick: 0, drop: 0, deep: 0, pa: 0, rpo: 0, trick: 0, kick: 0, return: 0 },
  sim: { run: -1, perimeter: -1, quick: 1, drop: -2, deep: -3, pa: 0, rpo: 1, trick: -1, kick: 0, return: 0 },
  five: { run: -5, perimeter: -3, quick: 3, drop: -6, deep: -8, pa: -3, rpo: -1, trick: -3, kick: 0, return: 0 },
  six: { run: -8, perimeter: -5, quick: 4, drop: -10, deep: -12, pa: -5, rpo: -2, trick: -5, kick: 0, return: 0 },
  allout: { run: -11, perimeter: -6, quick: 3, drop: -14, deep: -16, pa: -7, rpo: -4, trick: -6, kick: 0, return: 0 },
};

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

export function strengthAdjust(our: number, opp: number): number {
  return clamp(Math.round((our - opp) * 1.15), -8, 8);
}

function boxCount(front: string): number {
  const f = front.toLowerCase().replace(/\s+/g, "");
  if (f.includes("bear") || f.includes("goal")) return 9;
  if (f.includes("dime")) return 5;
  if (f.includes("nickel") || f.includes("4-2-5") || f.includes("425")) return 6;
  if (f.includes("6-2") || f.includes("62") || f.includes("5-3") || f.includes("53")) return 8;
  if (f.includes("3-3-5") || f.includes("335")) return 6;
  return 7;
}

function frontMod(front: string, family: Family, coverage: CoverageId): number {
  if (coverage === "bear") return 0;
  if (family === "kick" || family === "return" || family === "trick") return 0;
  const d = boxCount(front) - 7;
  if (d === 0) return 0;
  if (family === "run") return Math.round(-1.6 * d);
  if (family === "perimeter") return Math.round(-1.2 * d);
  if (family === "drop" || family === "deep") return Math.round(0.9 * d);
  if (family === "quick" || family === "pa" || family === "rpo") return Math.round(0.5 * d);
  return 0;
}

function pressureMod(concept: ConceptId, family: Family, pressure: Pressure): number {
  if (family === "kick" || family === "return") return 0;
  let mod = PRESSURE[pressure][family];
  if (concept === "draw") {
    mod = pressure === "none" ? -2 : Math.round(-mod * 0.7) + 1;
  } else if (concept === "counter" && mod < 0) {
    mod = Math.round(mod * 0.6);
  }
  if (concept === "screen" && pressure !== "none") mod += pressure === "sim" ? 1 : 3;
  return mod;
}

function packageMod(personnel: string, family: Family): number {
  if (family === "kick" || family === "return") return 0;
  const p = personnel.toLowerCase();
  const heavy = /21|22|jumbo|heavy|wing/.test(p);
  const empty = p.includes("empty") || p.includes("5-wide") || p.trim() === "10";
  if (heavy && (family === "run" || family === "perimeter")) return 2;
  if (heavy && (family === "deep" || family === "drop")) return -2;
  if (empty && (family === "quick" || family === "deep" || family === "drop" || family === "rpo")) return 1;
  if (empty && family === "run") return -2;
  return 0;
}

function rulesMod(gameType: GameType, concept: ConceptId, family: Family, coverage: CoverageId): number {
  if (family === "kick" || family === "return") return 0;
  let rules = 0;
  if (gameType === "flag") {
    if (concept === "read" || concept === "jet") rules += 2;
    else if (family === "run") rules -= 7;
    else if (family === "perimeter") rules -= 2;
    else if (family === "quick" || family === "rpo") rules += 3;
    else if (family === "deep" || family === "pa") rules += 2;
    if (coverage !== "prevent" && !coverage.startsWith("f")) rules -= 3;
  } else if (coverage.startsWith("f")) {
    rules -= 3;
  }
  return rules;
}

function weatherMod(weather: Weather, family: Family, concept: ConceptId): number {
  if (weather === "clear") return 0;
  if (weather === "rain") {
    if (concept === "fg") return -10;
    if (family === "kick") return -6;
    if (family === "deep" || family === "drop" || family === "pa") return -6;
    if (family === "quick" || family === "rpo") return -3;
    if (family === "return") return -4;
    return -1;
  }
  if (weather === "wind") {
    if (concept === "fg" || concept === "punt" || concept === "ko") return -12;
    if (family === "deep") return -8;
    if (family === "pa") return -3;
    if (family === "return") return -2;
    return 0;
  }
  if (weather === "cold") {
    if (family === "kick") return -4;
    if (family === "deep" || family === "quick") return -2;
    return -1;
  }
  return -1;
}

function situationMod(play: Play, situation: SituationId | ""): number {
  if (!situation) return 0;
  const family = familyOf(play.concept);
  let mod = 0;
  if (play.situations.includes(situation)) mod += 4;
  else if (play.situations.length > 0) mod -= 2;
  if (situation === "goalline" && (family === "deep" || family === "drop")) mod -= 4;
  if (situation === "goalline" && play.concept === "gl") mod += 3;
  if (situation === "twomin" && family === "run") mod -= 3;
  if (situation === "twomin" && (family === "quick" || family === "deep")) mod += 2;
  if (situation === "backed" && family === "deep") mod -= 4;
  if (situation === "backed" && (play.concept === "izone" || play.concept === "power" || family === "quick")) mod += 2;
  if (situation === "3rdLong" && family === "run") mod -= 4;
  if (situation === "3rdShort" && (play.concept === "gl" || play.concept === "power" || play.concept === "izone" || play.concept === "rpo" || play.concept === "duo")) {
    mod += 2;
  }
  if (situation === "redzone" && (family === "quick" || family === "pa" || family === "rpo")) mod += 2;
  if (situation === "redzone" && family === "deep") mod -= 2;
  return mod;
}

function ratingBump(rating: number, key: boolean): number {
  const step = Math.round((rating - 78) / 5);
  return key ? step * 2 : step;
}

function rosterMod(
  players: Player[],
  assignment: Record<string, string> | undefined,
  slots: { key: string; pos: Position }[],
  keyFor: (pos: Position) => boolean,
): { delta: number; filled: number } {
  if (!assignment) return { delta: 0, filled: 0 };
  let delta = 0;
  let filled = 0;
  for (const slot of slots) {
    const id = assignment[slot.key];
    if (!id) continue;
    const player = players.find((p) => p.id === id);
    if (!player) continue;
    filled += 1;
    delta += ratingBump(player.rating, keyFor(player.pos));
  }
  return { delta: clamp(delta, -14, 14), filled };
}

function statMod(
  players: Player[],
  assignment: Record<string, string> | undefined,
  family: Family,
  side: "offense" | "defense",
): number {
  if (!assignment) return 0;
  const group = Object.values(assignment)
    .map((id) => players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  if (!group.length) return 0;
  if (side === "defense") {
    const tackles = group.reduce((s, p) => s + p.tackles, 0);
    const sacks = group.reduce((s, p) => s + p.sacks, 0);
    let hit = 0;
    if (tackles >= 140) hit += 2;
    else if (tackles >= 70) hit += 1;
    if (sacks >= 6) hit += 1;
    return -Math.min(3, hit);
  }
  const yards = group.reduce((s, p) => s + p.yards, 0);
  const catches = group.reduce((s, p) => s + p.catches, 0);
  let hit = 0;
  if (family === "run" || family === "perimeter") {
    const rb = group.find((p) => p.pos === "RB");
    if (rb && rb.yards >= 1000) hit += 2;
    else if (rb && rb.yards >= 450) hit += 1;
  } else if (family !== "kick" && family !== "return") {
    if (yards >= 1600) hit += 2;
    else if (yards >= 700) hit += 1;
    if (catches >= 40) hit += 1;
  } else {
    const specialist = group.find((p) => p.pos === "K" || p.pos === "P" || p.pos === "RET" || p.pos === "RB");
    if (specialist && specialist.rating >= 84) hit += 1;
  }
  return Math.min(3, hit);
}

function weatherLabel(weather: Weather): string {
  if (weather === "rain") return "Rain";
  if (weather === "wind") return "Wind";
  if (weather === "cold") return "Cold";
  if (weather === "heat") return "Heat";
  return "Weather";
}

export function formatHeight(inches: number | null): string {
  if (inches == null || !Number.isFinite(inches) || inches <= 0) return "";
  const whole = Math.round(inches);
  return `${Math.floor(whole / 12)}'${whole % 12}"`;
}

export function parseHeight(raw: string): number | null {
  const text = raw.trim().toLowerCase().replace(/\u2033|\u201d|"/g, "").replace(/\u2032|\u2019/g, "'");
  if (!text) return null;
  const split = text.match(/^(\d)\s*['\- ]\s*(\d{1,2})$/);
  if (split) {
    const inches = Number(split[1]) * 12 + Number(split[2]);
    return inches >= 48 && inches <= 90 ? inches : null;
  }
  const n = Number(text);
  if (Number.isFinite(n) && n >= 48 && n <= 90) return Math.round(n);
  return null;
}
