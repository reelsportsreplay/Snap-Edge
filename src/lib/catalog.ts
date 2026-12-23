import type {
  ConceptId,
  CoverageId,
  Family,
  League,
  Player,
  Position,
  Pressure,
  SituationId,
  Weather,
} from "@/lib/types";

export type Slot = { key: string; pos: Position; label: string };

type ConceptInfo = {
  id: ConceptId;
  label: string;
  family: Family;
  blurb: string;
  aliases: string[];
};

type CoverageInfo = {
  id: CoverageId;
  label: string;
  man: boolean;
  aliases: string[];
};

export const CONCEPTS: ConceptInfo[] = [
  { id: "izone", label: "Inside zone", family: "run", blurb: "Downhill, A and B gaps", aliases: ["inside zone", "iz", "zone"] },
  { id: "ozone", label: "Outside zone", family: "perimeter", blurb: "Stretch the edge", aliases: ["outside zone", "stretch", "oz"] },
  { id: "power", label: "Power", family: "run", blurb: "Down block and kick-out", aliases: ["power", "gap"] },
  { id: "counter", label: "Counter", family: "run", blurb: "Misdirection, two pulls", aliases: ["counter", "counter trey"] },
  { id: "duo", label: "Duo", family: "run", blurb: "Vertical double teams", aliases: ["duo"] },
  { id: "draw", label: "Draw", family: "run", blurb: "Sell pass, hit the backers", aliases: ["draw"] },
  { id: "read", label: "QB read", family: "run", blurb: "Give or keep off the end", aliases: ["read", "zone read", "qb read", "keeper"] },
  { id: "jet", label: "Jet / sweep", family: "perimeter", blurb: "Speed at the edge", aliases: ["jet", "sweep", "jet sweep"] },
  { id: "screen", label: "Screen", family: "quick", blurb: "Let the rush come", aliases: ["screen", "tunnel", "bubble"] },
  { id: "quick", label: "Quick game", family: "quick", blurb: "Three-step, defined reads", aliases: ["quick", "stick", "hitch", "quick game"] },
  { id: "mesh", label: "Mesh / shallow", family: "quick", blurb: "Crossers under man", aliases: ["mesh", "shallow", "cross"] },
  { id: "inter", label: "Intermediate", family: "drop", blurb: "Digs, outs, curls", aliases: ["intermediate", "curl", "dig", "dropback"] },
  { id: "shot", label: "Shot", family: "deep", blurb: "Verticals and posts", aliases: ["shot", "verts", "four verts", "fade", "yankee"] },
  { id: "pa", label: "Play action", family: "pa", blurb: "Fake the run, then throw", aliases: ["play action", "pa", "boot", "play-action"] },
  { id: "rpo", label: "RPO", family: "rpo", blurb: "Run with a built-in throw", aliases: ["rpo", "glance"] },
  { id: "trick", label: "Trick", family: "trick", blurb: "Gadget, lower floor", aliases: ["trick", "gadget", "reverse"] },
  { id: "gl", label: "Goal-line run", family: "run", blurb: "Sneak, wedge, or power", aliases: ["goal line", "sneak", "qb sneak", "wedge"] },
  { id: "ko", label: "Kickoff", family: "kick", blurb: "Hang time and coverage", aliases: ["kickoff", "ko"] },
  { id: "punt", label: "Punt", family: "kick", blurb: "Protection and net", aliases: ["punt"] },
  { id: "kr", label: "Kick return", family: "return", blurb: "Middle or sideline", aliases: ["kick return", "kr"] },
  { id: "pr", label: "Punt return", family: "return", blurb: "Wall or fair catch", aliases: ["punt return", "pr"] },
  { id: "fg", label: "Field goal", family: "kick", blurb: "Operation and range", aliases: ["field goal", "fg", "pat"] },
];

export const COVERAGES: CoverageInfo[] = [
  { id: "c0", label: "Cover 0", man: true, aliases: ["cover 0", "c0", "cov 0", "cover0"] },
  { id: "c1", label: "Cover 1", man: true, aliases: ["cover 1", "c1", "cov 1", "cover1", "man free"] },
  { id: "c2", label: "Cover 2", man: false, aliases: ["cover 2", "c2", "cov 2", "cover2"] },
  { id: "c3", label: "Cover 3", man: false, aliases: ["cover 3", "c3", "cov 3", "cover3"] },
  { id: "c4", label: "Cover 4", man: false, aliases: ["cover 4", "c4", "quarters", "cover4"] },
  { id: "c6", label: "Cover 6", man: false, aliases: ["cover 6", "c6", "quarter quarter half", "cover6"] },
  { id: "tampa", label: "Tampa 2", man: false, aliases: ["tampa", "tampa 2", "tampa2"] },
  { id: "prevent", label: "Prevent", man: false, aliases: ["prevent", "prevent defense"] },
  { id: "bear", label: "Bear / goal line", man: true, aliases: ["bear", "goal line", "goalline"] },
  { id: "fzone", label: "Flag zone", man: false, aliases: ["flag zone", "fzone", "zone flag"] },
  { id: "fman", label: "Flag man", man: true, aliases: ["flag man", "fman", "man flag"] },
  { id: "fpress", label: "Flag press", man: true, aliases: ["flag press", "fpress", "press"] },
];

export const SITUATIONS: { id: SituationId; label: string; hint: string }[] = [
  { id: "1st10", label: "1st & 10", hint: "Openers" },
  { id: "2ndMed", label: "2nd & medium", hint: "4\u20136 yards" },
  { id: "2ndLong", label: "2nd & long", hint: "7+" },
  { id: "3rdShort", label: "3rd & short", hint: "1\u20132" },
  { id: "3rdMed", label: "3rd & medium", hint: "3\u20136" },
  { id: "3rdLong", label: "3rd & long", hint: "7+" },
  { id: "redzone", label: "Red zone", hint: "Inside the 20" },
  { id: "goalline", label: "Goal line", hint: "Inside the 5" },
  { id: "twomin", label: "2-minute", hint: "Clock and sideline" },
  { id: "backed", label: "Backed up", hint: "Own 10 or worse" },
  { id: "kickoff", label: "Kickoff", hint: "Special teams" },
  { id: "punt", label: "Punt", hint: "Special teams" },
];

export const PRESSURES: { id: Pressure; label: string; aliases: string[] }[] = [
  { id: "none", label: "No extra pressure", aliases: ["none", "base", "four", "4", "rush 4"] },
  { id: "sim", label: "Simulated", aliases: ["sim", "simulated", "sim pressure"] },
  { id: "five", label: "5-man", aliases: ["five", "5", "5-man", "5 man", "blitz"] },
  { id: "six", label: "6-man", aliases: ["six", "6", "6-man", "6 man", "fire"] },
  { id: "allout", label: "All-out", aliases: ["allout", "all-out", "all out", "zero blitz", "cover 0 blitz"] },
];

export const WEATHERS: { id: Weather; label: string }[] = [
  { id: "clear", label: "Clear" },
  { id: "rain", label: "Rain" },
  { id: "wind", label: "Wind" },
  { id: "cold", label: "Cold" },
  { id: "heat", label: "Heat" },
];

export const POSITIONS: Position[] = ["QB", "RB", "WR", "TE", "OL", "DL", "LB", "CB", "S", "K", "P", "RET"];

const COVERAGE_ORDER: CoverageId[] = [
  "c0",
  "c1",
  "c2",
  "c3",
  "c4",
  "c6",
  "tampa",
  "prevent",
  "bear",
  "fzone",
  "fman",
  "fpress",
];

/** Scheme chart: estimated offense success before modifiers. Columns follow COVERAGE_ORDER. */
const SCHEME: Record<ConceptId, number[]> = {
  izone: [56, 52, 63, 50, 64, 58, 60, 70, 36, 48, 52, 46],
  ozone: [54, 55, 60, 64, 61, 62, 58, 68, 32, 50, 55, 44],
  power: [58, 54, 60, 48, 58, 54, 56, 66, 40, 46, 50, 44],
  counter: [57, 55, 66, 54, 62, 59, 63, 66, 38, 47, 50, 44],
  duo: [60, 55, 58, 52, 57, 55, 56, 64, 42, 45, 48, 42],
  draw: [46, 50, 56, 60, 54, 55, 57, 50, 34, 44, 46, 40],
  read: [50, 54, 60, 66, 63, 61, 58, 64, 40, 58, 60, 52],
  jet: [52, 56, 58, 63, 60, 62, 57, 66, 30, 54, 58, 46],
  screen: [70, 66, 46, 52, 48, 50, 47, 44, 60, 49, 64, 58],
  quick: [44, 50, 66, 63, 60, 62, 64, 55, 42, 64, 52, 40],
  mesh: [68, 64, 54, 56, 55, 55, 53, 50, 40, 56, 66, 58],
  inter: [40, 48, 58, 50, 64, 57, 60, 46, 30, 58, 50, 42],
  shot: [34, 42, 63, 38, 54, 48, 58, 26, 22, 55, 48, 36],
  pa: [48, 60, 62, 68, 58, 60, 61, 40, 28, 54, 52, 46],
  rpo: [52, 56, 64, 66, 62, 63, 61, 48, 36, 60, 55, 48],
  trick: [46, 48, 44, 50, 42, 45, 44, 38, 30, 42, 46, 40],
  gl: [48, 46, 44, 45, 40, 42, 41, 58, 42, 40, 44, 38],
  ko: [64, 64, 64, 64, 64, 64, 64, 64, 64, 64, 64, 64],
  punt: [63, 63, 63, 63, 63, 63, 63, 63, 63, 63, 63, 63],
  kr: [50, 50, 50, 50, 50, 50, 50, 50, 50, 48, 50, 50],
  pr: [48, 48, 48, 48, 48, 48, 48, 48, 48, 46, 48, 48],
  fg: [74, 74, 74, 74, 74, 74, 74, 74, 74, 74, 74, 74],
};

const RUN_SLOTS: Slot[] = [
  { key: "lt", pos: "OL", label: "Left tackle" },
  { key: "rt", pos: "OL", label: "Right tackle" },
  { key: "ol", pos: "OL", label: "Interior" },
  { key: "te", pos: "TE", label: "TE" },
  { key: "rb", pos: "RB", label: "RB" },
  { key: "wr1", pos: "WR", label: "Edge WR" },
  { key: "qb", pos: "QB", label: "QB" },
];

const PASS_SLOTS: Slot[] = [
  { key: "lt", pos: "OL", label: "Left tackle" },
  { key: "rt", pos: "OL", label: "Right tackle" },
  { key: "ol", pos: "OL", label: "Interior" },
  { key: "qb", pos: "QB", label: "QB" },
  { key: "wr1", pos: "WR", label: "X" },
  { key: "wr2", pos: "WR", label: "Z" },
  { key: "wr3", pos: "WR", label: "Slot" },
  { key: "rb", pos: "RB", label: "RB" },
];

const KICK_SLOTS: Slot[] = [
  { key: "k", pos: "K", label: "Kicker" },
  { key: "p", pos: "P", label: "Punter" },
  { key: "ol", pos: "OL", label: "Protectors" },
];

const RETURN_SLOTS: Slot[] = [
  { key: "ret", pos: "RET", label: "Returner" },
  { key: "wr1", pos: "WR", label: "Jammer" },
  { key: "ol", pos: "OL", label: "Wall" },
];

const DEF_SLOTS: Slot[] = [
  { key: "de", pos: "DL", label: "End" },
  { key: "dl", pos: "DL", label: "Tackle" },
  { key: "de2", pos: "DL", label: "Other end" },
  { key: "lb", pos: "LB", label: "Linebacker" },
  { key: "cb", pos: "CB", label: "Corner" },
  { key: "cb2", pos: "CB", label: "Other corner" },
  { key: "s", pos: "S", label: "Safety" },
];

export function conceptById(id: ConceptId): ConceptInfo {
  return CONCEPTS.find((c) => c.id === id) ?? CONCEPTS[0];
}

export function coverageById(id: CoverageId): CoverageInfo {
  return COVERAGES.find((c) => c.id === id) ?? COVERAGES[0];
}

export function familyOf(id: ConceptId): Family {
  return conceptById(id).family;
}

export function sideOf(id: ConceptId): "offense" | "special" {
  const family = familyOf(id);
  return family === "kick" || family === "return" ? "special" : "offense";
}

export function schemeRate(concept: ConceptId, coverage: CoverageId): number {
  const col = COVERAGE_ORDER.indexOf(coverage);
  const row = SCHEME[concept];
  if (!row || col < 0) return 50;
  return row[col] ?? 50;
}

export function situationLabel(id: SituationId): string {
  return SITUATIONS.find((s) => s.id === id)?.label ?? id;
}

export function pressureLabel(id: Pressure): string {
  return PRESSURES.find((p) => p.id === id)?.label ?? id;
}

export function slotsForConcept(concept: ConceptId): Slot[] {
  const family = familyOf(concept);
  if (family === "kick") return KICK_SLOTS;
  if (family === "return") return RETURN_SLOTS;
  if (family === "run" || family === "perimeter") return RUN_SLOTS;
  return PASS_SLOTS;
}

export function slotsForLook(): Slot[] {
  return DEF_SLOTS;
}

export function playKey(id: string): string {
  return `p:${id}`;
}

export function lookKey(id: string): string {
  return `d:${id}`;
}

export function oppPlayKey(id: string): string {
  return `po:${id}`;
}

export function oppLookKey(id: string): string {
  return `do:${id}`;
}

export function assignmentId(key: string): string {
  const parts = key.split(":");
  return parts[parts.length - 1] ?? "";
}

export function assignmentClub(key: string): "us" | "opp" {
  return key.startsWith("po:") || key.startsWith("do:") ? "opp" : "us";
}

export function playerFits(player: Player, pos: Position): boolean {
  if (player.pos === pos) return true;
  if (pos === "RET" && (player.pos === "RB" || player.pos === "WR")) return true;
  return false;
}

export function autoFill(slots: Slot[], players: Player[]): Record<string, string> {
  const used = new Set<string>();
  const out: Record<string, string> = {};
  for (const slot of slots) {
    const best = players
      .filter((p) => !used.has(p.id) && playerFits(p, slot.pos))
      .sort((a, b) => b.rating - a.rating)[0];
    if (!best) continue;
    used.add(best.id);
    out[slot.key] = best.id;
  }
  return out;
}

export function leagueOk(league: League, gameType: "hs" | "flag"): boolean {
  return league === "both" || league === gameType;
}

export function parseConcept(raw: string): ConceptId | null {
  const t = raw.trim().toLowerCase();
  if (!t) return null;
  const hit = CONCEPTS.find((c) => c.id === t || c.label.toLowerCase() === t || c.aliases.includes(t));
  return hit?.id ?? null;
}

export function parseCoverage(raw: string): CoverageId | null {
  const t = raw.trim().toLowerCase();
  if (!t) return null;
  const hit = COVERAGES.find((c) => c.id === t || c.label.toLowerCase() === t || c.aliases.includes(t));
  return hit?.id ?? null;
}

export function parsePressure(raw: string): Pressure | null {
  const t = raw.trim().toLowerCase();
  if (!t) return "none";
  const hit = PRESSURES.find((p) => p.id === t || p.label.toLowerCase() === t || p.aliases.includes(t));
  return hit?.id ?? null;
}

export function parseSituation(raw: string): SituationId | null {
  const t = raw.trim().toLowerCase();
  if (!t) return null;
  const hit = SITUATIONS.find((s) => s.id.toLowerCase() === t || s.label.toLowerCase() === t);
  return hit?.id ?? null;
}

export function parseSituations(raw: string): SituationId[] {
  if (!raw.trim()) return [];
  const parts = raw.split(/[|;]/).map((p) => p.trim()).filter(Boolean);
  const out: SituationId[] = [];
  for (const part of parts) {
    const id = parseSituation(part);
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

export function parseLeague(raw: string): League | null {
  const t = raw.trim().toLowerCase();
  if (!t || t === "both" || t === "either") return "both";
  if (t === "hs" || t === "tackle" || t === "high school" || t === "11") return "hs";
  if (t === "flag" || t === "flags") return "flag";
  return null;
}

export function parsePosition(raw: string): Position | null {
  const t = raw.trim().toUpperCase();
  if (t === "RETURNER" || t === "KR" || t === "PR") return "RET";
  if ((POSITIONS as string[]).includes(t)) return t as Position;
  return null;
}

export function sideForPosition(pos: Position): Player["side"] {
  if (pos === "K" || pos === "P" || pos === "RET") return "special";
  if (pos === "DL" || pos === "LB" || pos === "CB" || pos === "S") return "defense";
  return "offense";
}

export function playFitsSituation(concept: ConceptId, side: "offense" | "special", situation: SituationId | ""): boolean {
  if (!situation) return true;
  if (situation === "kickoff") return concept === "ko" || concept === "kr";
  if (situation === "punt") return concept === "punt" || concept === "pr" || concept === "fg";
  return side === "offense";
}

export function defaultSituations(): SituationId[] {
  return ["1st10", "3rdShort", "3rdMed", "3rdLong", "redzone", "goalline", "twomin"];
}

export function isManCoverage(id: CoverageId): boolean {
  return coverageById(id).man;
}

export function isKeySkill(pos: Position, family: Family): boolean {
  if (family === "kick") return pos === "K" || pos === "P";
  if (family === "return") return pos === "RET" || pos === "RB" || pos === "WR";
  if (family === "run" || family === "perimeter") return pos === "RB" || pos === "OL" || pos === "TE";
  return pos === "QB" || pos === "WR";
}

export function isKeyDefender(pos: Position, family: Family): boolean {
  if (family === "run" || family === "perimeter" || family === "kick") return pos === "DL" || pos === "LB";
  if (family === "return") return pos === "CB" || pos === "S";
  return pos === "CB" || pos === "S" || pos === "DL";
}
