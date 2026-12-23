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
  const text = raw.trim().toLowerCase().replace(/″|”|"/g, "").replace(/′|’/g, "'");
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

type PairKind = "edge" | "interior" | "receiver" | "back";
type Phase = "run" | "edge-run" | "pass" | "kick";

const PAIRS: { label: string; kind: PairKind; off: string[]; def: string[] }[] = [
  { label: "Left tackle vs end", kind: "edge", off: ["lt"], def: ["de"] },
  { label: "Right tackle vs end", kind: "edge", off: ["rt"], def: ["de2"] },
  { label: "Interior vs tackle", kind: "interior", off: ["ol"], def: ["dl"] },
  { label: "Receiver vs corner", kind: "receiver", off: ["wr1"], def: ["cb"] },
  { label: "Z vs corner", kind: "receiver", off: ["wr2"], def: ["cb2"] },
  { label: "Back vs linebacker", kind: "back", off: ["rb"], def: ["lb"] },
];

function phaseOf(family: Family): Phase {
  if (family === "kick" || family === "return") return "kick";
  if (family === "run") return "run";
  if (family === "perimeter") return "edge-run";
  return "pass";
}

function traitEdge(off: number | null, def: number | null, per: number, cap: number, lowerBetter = false): number | null {
  if (off == null || def == null || !Number.isFinite(off) || !Number.isFinite(def) || per <= 0) return null;
  const diff = lowerBetter ? def - off : off - def;
  if (diff === 0) return null;
  return clamp(diff / per, -cap, cap);
}

function liftAvg(player: Player): number | null {
  const lifts = [player.bench, player.squat, player.clean].filter((n): n is number => n != null && n > 0);
  if (!lifts.length) return null;
  return lifts.reduce((sum, n) => sum + n, 0) / lifts.length;
}

function lastName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts[parts.length - 1] || name;
}

function bodyText(player: Player): string {
  const height = formatHeight(player.height);
  const weight = player.weight ? `${player.weight} lb` : "";
  return [height, weight].filter(Boolean).join(", ");
}

function playerIn(players: Player[], group: Record<string, string> | undefined, keys: string[], used: Set<string>): Player | undefined {
  if (!group) return undefined;
  for (const key of keys) {
    const id = group[key];
    if (!id || used.has(id)) continue;
    const player = players.find((item) => item.id === id);
    if (player) return player;
  }
  return undefined;
}

function pairStory(off: Player, def: Player, kind: PairKind, phase: Phase): string {
  const bits: string[] = [];
  if (off.weight && def.weight && Math.abs(off.weight - def.weight) >= 15) {
    const gap = Math.abs(off.weight - def.weight);
    const bigger = off.weight > def.weight ? off : def;
    bits.push(`${lastName(bigger.name)} has ${gap} lb`);
  }
  if (off.ten != null && def.ten != null && Math.abs(off.ten - def.ten) >= 0.05) {
    const fasterTime = Math.min(off.ten, def.ten);
    const faster = off.ten < def.ten ? off : def;
    bits.push(`${lastName(faster.name)} wins the 10-yard (${fasterTime.toFixed(2)})`);
  } else if (off.shuttle != null && def.shuttle != null && Math.abs(off.shuttle - def.shuttle) >= 0.1) {
    const fasterTime = Math.min(off.shuttle, def.shuttle);
    const faster = off.shuttle < def.shuttle ? off : def;
    bits.push(`${lastName(faster.name)} wins the shuttle (${fasterTime.toFixed(2)})`);
  }
  if (kind === "edge" && off.weight && def.weight && off.weight - def.weight >= 40) {
    bits.push(phase === "pass" ? "A light end can still win the rush when he is faster" : "The heavy tackle should be able to move him on a run");
  } else if (kind === "edge" && off.weight && def.weight && def.weight - off.weight >= 40) {
    bits.push(phase === "pass" ? "That is a long day in protection" : "That is a hard edge to run at");
  }
  return bits.join(". ");
}

export function scoreMatchups(input: {
  players: Player[];
  offenseGroup: Record<string, string> | undefined;
  defenseGroup: Record<string, string> | undefined;
  family: Family;
  gameType: GameType;
}): { trench: number; skill: number; note: string; rows: Duel[] } {
  const phase = phaseOf(input.family);
  if (phase === "kick") return { trench: 0, skill: 0, note: "", rows: [] };
  const flag = input.gameType === "flag" ? 0.35 : 1;
  const usedOff = new Set<string>();
  const usedDef = new Set<string>();
  const rows: Duel[] = [];

  for (const pair of PAIRS) {
    const off = playerIn(input.players, input.offenseGroup, pair.off, usedOff);
    const def = playerIn(input.players, input.defenseGroup, pair.def, usedDef);
    if (!off || !def) continue;
    const bits: number[] = [];
    if (pair.kind === "edge" || pair.kind === "interior") {
      const per = phase === "run" ? 18 : phase === "edge-run" ? 24 : 30;
      const cap = phase === "run" ? 3.5 : phase === "edge-run" ? 2.2 : 1.8;
      const weight = traitEdge(off.weight, def.weight, per, cap);
      if (weight != null) bits.push(weight * flag);
      if (pair.kind === "edge" && phase === "run") {
        const leverage = traitEdge(off.height, def.height, 2, 1.2, true);
        if (leverage != null) bits.push(leverage * flag);
      }
      if (pair.kind === "edge" && phase === "pass") {
        const length = traitEdge(off.height, def.height, 3, 1.2);
        if (length != null) bits.push(length);
      }
      const strength = traitEdge(liftAvg(off), liftAvg(def), phase === "pass" ? 50 : 40, phase === "pass" ? 1.2 : 1.5);
      if (strength != null) bits.push(strength * flag);
      const tenCap = phase === "pass" ? 3 : phase === "edge-run" ? 2.4 : 1.2;
      const ten = traitEdge(off.ten, def.ten, phase === "pass" ? 0.06 : 0.08, tenCap, true);
      if (ten != null) bits.push(ten);
      const shuttleCap = phase === "pass" ? 2 : phase === "edge-run" ? 1.6 : 1;
      const shuttle = traitEdge(off.shuttle, def.shuttle, phase === "pass" ? 0.12 : 0.15, shuttleCap, true);
      if (shuttle != null) bits.push(shuttle);
    } else if (pair.kind === "receiver") {
      const ten = traitEdge(off.ten, def.ten, 0.05, 3, true);
      if (ten != null) bits.push(ten);
      const shuttle = traitEdge(off.shuttle, def.shuttle, 0.1, 2, true);
      if (shuttle != null) bits.push(shuttle);
      const heightCap = phase === "pass" ? 1.5 : 0.6;
      const height = traitEdge(off.height, def.height, 2, heightCap);
      if (height != null) bits.push(height * (phase === "pass" ? 1 : 0.5));
    } else {
      const ten = traitEdge(off.ten, def.ten, 0.06, phase === "pass" ? 0.8 : 2.5, true);
      if (ten != null) bits.push(ten);
      const shuttle = traitEdge(off.shuttle, def.shuttle, 0.12, phase === "pass" ? 0.6 : 1.5, true);
      if (shuttle != null) bits.push(shuttle);
      const weight = traitEdge(off.weight, def.weight, 20, phase === "run" ? 1.5 : 0.4);
      if (weight != null) bits.push(weight * flag);
    }
    const points = Math.round(clamp(bits.reduce((sum, n) => sum + n, 0), -4, 4));
    if (!points && !bits.length) continue;
    usedOff.add(off.id);
    usedDef.add(def.id);
    const detail = pairStory(off, def, pair.kind, phase);
    rows.push({
      label: pair.label,
      offName: off.name,
      defName: def.name,
      offBody: bodyText(off),
      defBody: bodyText(def),
      points,
      detail,
    });
  }

  rows.sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  const trench = clamp(
    rows.filter((row) => row.label.includes("tackle") || row.label.includes("Interior") || row.label.startsWith("Right") || row.label.startsWith("Left")).reduce((sum, row) => sum + row.points, 0),
    -6,
    6,
  );
  const skill = clamp(
    rows.filter((row) => row.label.includes("corner") || row.label.includes("linebacker") || row.label.startsWith("Z") || row.label.startsWith("Receiver") || row.label.startsWith("Back")).reduce((sum, row) => sum + row.points, 0),
    -4,
    4,
  );
  const note = rows
    .filter((row) => row.detail || row.offBody || row.defBody)
    .slice(0, 2)
    .map((row) => {
      const bodies = [row.offBody && `${row.offName} (${row.offBody})`, row.defBody && `${row.defName} (${row.defBody})`]
        .filter(Boolean)
        .join(" vs ");
      const sentence = `${row.label}: ${bodies || `${row.offName} vs ${row.defName}`}. ${row.detail}`.trim();
      return sentence.endsWith(".") ? sentence : `${sentence}.`;
    })
    .join(" ");
  return { trench, skill, note, rows };
}

export function rateWord(perspective: Perspective): string {
  return perspective === "offense" ? "success" : "stop";
}

export function evaluate(input: EvalInput): Result {
  const { play, look, gameType, perspective, context, players, assignments } = input;
  const family = familyOf(play.concept);
  const skill = family !== "kick" && family !== "return";
  const base = play.baseOverride ?? schemeRate(play.concept, look.coverage);
  const usingChart = play.baseOverride == null;

  const mods: { label: string; amount: number }[] = [];
  const push = (label: string, amount: number) => {
    if (amount !== 0) mods.push({ label, amount });
  };

  push(look.front ? `Front (${look.front})` : "Front", skill ? frontMod(look.front, family, look.coverage) : 0);
  push(`Pressure (${pressureLabel(look.pressure)})`, pressureMod(play.concept, family, look.pressure));
  push("Package", packageMod(play.personnel, family));
  push(gameType === "flag" ? "Flag adjustment" : "Look fit", rulesMod(gameType, play.concept, family, look.coverage));

  const motionOn = context.motion && skill;
  const man = isManCoverage(look.coverage);
  if (motionOn) {
    const press = look.coverage === "fpress";
    push("Motion", press ? 5 : man ? 4 : 1);
  }

  const edge = strengthAdjust(context.ourStrength, context.oppStrength);
  push("Team strength", perspective === "offense" ? edge : -edge);

  const offAsg = assignments[playKey(play.id)];
  const defAsg = assignments[lookKey(look.id)];
  const offRoster =
    perspective === "offense"
      ? rosterMod(players, offAsg, slotsForConcept(play.concept), (pos) => isKeySkill(pos, family))
      : { delta: 0, filled: 0 };
  const defRoster =
    perspective === "defense"
      ? rosterMod(players, defAsg, slotsForLook(), (pos) => isKeyDefender(pos, family))
      : { delta: 0, filled: 0 };
  // Defender bumps are stored as positive "good defender" and then subtracted from offense success.
  push("Our roster", perspective === "offense" ? offRoster.delta : -defRoster.delta);

  const duel = scoreMatchups({
    players,
    offenseGroup: perspective === "offense" ? offAsg : assignments[oppPlayKey(play.id)],
    defenseGroup: perspective === "defense" ? defAsg : assignments[oppLookKey(look.id)],
    family,
    gameType,
  });
  push("Trench matchups", duel.trench);
  push("Skill matchups", duel.skill);

  if (context.useStats) {
    if (perspective === "offense") push("Counting stats", statMod(players, offAsg, family, "offense"));
    else push("Counting stats", statMod(players, defAsg, family, "defense"));
  }

  push(weatherLabel(context.weather), weatherMod(context.weather, family, play.concept));
  push("Situation", situationMod(play, context.situation));

  let raw = base + mods.reduce((s, m) => s + m.amount, 0);
  raw = Math.round(raw);
  const offenseSuccess = clamp(raw, 8, 92);
  const cap = offenseSuccess - raw;

  const successParts = [
    { label: usingChart ? "Scheme chart" : "Your base rate", amount: base, role: "base" as const },
    ...mods.map((m) => ({ label: m.label, amount: m.amount, role: "mod" as const })),
  ];
  if (cap !== 0) successParts.push({ label: "Held in range", amount: cap, role: "mod" });

  const forUs = perspective === "offense" ? offenseSuccess : 100 - offenseSuccess;
  const parts =
    perspective === "offense"
      ? successParts
      : successParts.map((part, index) =>
          index === 0
            ? {
                ...part,
                label: usingChart ? "Scheme stop rate" : "Your base, as a stop",
                amount: 100 - part.amount,
              }
            : { ...part, amount: -part.amount },
        );

  const rosterFilled = perspective === "offense" ? offRoster.filled : defRoster.filled;
  const hasSetting =
    rosterFilled > 0 ||
    play.situations.length > 0 ||
    play.notes.trim().length > 0 ||
    look.notes.trim().length > 0 ||
    look.situations.length > 0 ||
    context.weather !== "clear" ||
    context.motion ||
    context.useStats ||
    context.ourStrength !== 0 ||
    context.oppStrength !== 0 ||
    context.situation !== "" ||
    duel.rows.length > 0;

  let confidence: Result["confidence"] = "estimated";
  let confidenceReason = "Scheme chart only. Add your roster or a base rate you trust.";
  if (play.baseOverride != null && rosterFilled > 0) {
    confidence = "detailed";
    confidenceReason = "Uses your base rate and the players on this call.";
  } else if (play.baseOverride != null) {
    confidence = "detailed";
    confidenceReason = "Uses the base rate you entered. Modifiers still apply.";
  } else if (hasSetting) {
    confidence = "partial";
    confidenceReason = rosterFilled
      ? "Scheme chart, plus your roster and the settings above."
      : "Scheme chart, plus your tags or game settings.";
  }

  const motionName = play.motionName.trim();
  let motionNote = "";
  let motionHint = "";
  if (motionOn) {
    const named = motionName ? `${motionName}. ` : "";
    if (man) {
      motionNote = `${named}Expect the defender to travel. Look for a late bump or a bust between corners.`;
    } else if (look.pressure !== "none") {
      motionNote = `${named}They may change the rush path. Have the hot answer or a check to the away run.`;
    } else {
      motionNote = `${named}Expect a bump, cloud, or banjo. The flat player widens with the motion.`;
    }
  } else if (motionName && skill) {
    motionHint = `Drawn with ${motionName}. Turn motion on to count the check.`;
  }

  return {
    forUs,
    offenseSuccess,
    confidence,
    confidenceReason,
    parts,
    motionNote,
    motionHint,
    matchupNote: duel.note,
    duels: duel.rows,
  };
}

export function suggest(input: EvalInput): Suggestion[] {
  const slots = input.perspective === "offense" ? slotsForConcept(input.play.concept) : slotsForLook();
  const owner = input.perspective === "offense" ? playKey(input.play.id) : lookKey(input.look.id);
  const current = { ...(input.assignments[owner] ?? {}) };
  const base = evaluate(input).forUs;
  const used = new Set(Object.values(current));
  const out: Suggestion[] = [];

  for (const slot of slots) {
    for (const player of input.players) {
      if ((player.club ?? "us") !== "us" || !playerFits(player, slot.pos) || used.has(player.id)) continue;
      const next = { ...current, [slot.key]: player.id };
      const result = evaluate({
        ...input,
        assignments: { ...input.assignments, [owner]: next },
      });
      const delta = result.forUs - base;
      if (delta >= 1) {
        out.push({
          slotKey: slot.key,
          slotLabel: slot.label,
          playerId: player.id,
          playerName: player.name,
          rating: player.rating,
          delta,
        });
      }
    }
  }

  out.sort((a, b) => b.delta - a.delta || b.rating - a.rating);
  const seen = new Set<string>();
  return out.filter((s) => {
    const key = `${s.slotKey}:${s.playerId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 3);
}

export function formatSigned(n: number): string {
  if (n > 0) return `+${n}`;
  return String(n);
}
