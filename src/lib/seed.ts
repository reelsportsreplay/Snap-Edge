import {
  autoFill,
  defaultSituations,
  leagueOk,
  playFitsSituation,
  playKey,
  lookKey,
  oppLookKey,
  oppPlayKey,
  situationLabel,
  slotsForConcept,
  slotsForLook,
} from "@/lib/catalog";
import { evaluate } from "@/lib/engine";
import { uid } from "@/lib/id";
import type {
  CallSheet,
  ConceptId,
  Context,
  CoverageId,
  League,
  Look,
  Play,
  Player,
  Pressure,
  SheetBlock,
  SheetEntry,
  SituationId,
} from "@/lib/types";

export type SeedData = {
  plays: Play[];
  looks: Look[];
  players: Player[];
  assignments: Record<string, Record<string, string>>;
  sheets: CallSheet[];
  activeSheetId: string;
  selectedPlayId: string;
  selectedLookId: string;
  context: Context;
};

const DEFAULT_CONTEXT: Context = {
  opponent: "Central",
  ourStrength: 0,
  oppStrength: 0,
  weather: "clear",
  motion: false,
  useStats: false,
  situation: "",
};

function play(partial: {
  name: string;
  concept: ConceptId;
  formation: string;
  personnel: string;
  situations: SituationId[];
  motionName?: string;
  notes?: string;
  league?: League;
}): Play {
  const league = partial.league ?? "hs";
  const special = partial.concept === "ko" || partial.concept === "punt" || partial.concept === "kr" || partial.concept === "pr" || partial.concept === "fg";
  return {
    id: uid(),
    name: partial.name,
    side: special ? "special" : "offense",
    concept: partial.concept,
    formation: partial.formation,
    personnel: partial.personnel,
    situations: partial.situations,
    motionName: partial.motionName ?? "",
    baseOverride: null,
    notes: partial.notes ?? "",
    league,
  };
}

function look(partial: {
  name: string;
  coverage: CoverageId;
  front: string;
  pressure?: Pressure;
  situations?: SituationId[];
  notes?: string;
  league?: League;
}): Look {
  return {
    id: uid(),
    name: partial.name,
    coverage: partial.coverage,
    front: partial.front,
    pressure: partial.pressure ?? "none",
    situations: partial.situations ?? [],
    notes: partial.notes ?? "",
    league: partial.league ?? "hs",
  };
}

function player(partial: {
  name: string;
  number: string;
  pos: Player["pos"];
  side: Player["side"];
  rating: number;
  club?: Player["club"];
  yards?: number;
  tackles?: number;
  catches?: number;
  sacks?: number;
  height?: number | null;
  weight?: number | null;
  bench?: number | null;
  squat?: number | null;
  clean?: number | null;
  shuttle?: number | null;
  ten?: number | null;
}): Player {
  return {
    id: uid(),
    name: partial.name,
    number: partial.number,
    pos: partial.pos,
    side: partial.side,
    club: partial.club ?? "us",
    rating: partial.rating,
    yards: partial.yards ?? 0,
    tackles: partial.tackles ?? 0,
    catches: partial.catches ?? 0,
    sacks: partial.sacks ?? 0,
    height: partial.height ?? null,
    weight: partial.weight ?? null,
    bench: partial.bench ?? null,
    squat: partial.squat ?? null,
    clean: partial.clean ?? null,
    shuttle: partial.shuttle ?? null,
    ten: partial.ten ?? null,
  };
}

function bench(asg: Record<string, string>, star: string, backup: string, players: Player[]): Record<string, string> {
  const starP = players.find((p) => p.name === star);
  const backupP = players.find((p) => p.name === backup);
  if (!starP || !backupP) return asg;
  const starSlot = Object.entries(asg).find(([, id]) => id === starP.id)?.[0];
  if (!starSlot) return asg;
  const next = { ...asg };
  const backupSlot = Object.entries(next).find(([, id]) => id === backupP.id)?.[0];
  if (backupSlot) delete next[backupSlot];
  next[starSlot] = backupP.id;
  return next;
}

function topCalls(
  sheetSide: "offense" | "defense",
  plays: Play[],
  looks: Look[],
  players: Player[],
  assignments: Record<string, Record<string, string>>,
  situation: SituationId,
  expectedId: string | null,
): SheetEntry[] {
  const context: Context = { ...DEFAULT_CONTEXT, situation };
  if (sheetSide === "offense") {
    const def = looks.find((l) => l.id === expectedId) ?? looks[0];
    if (!def) return [];
    return plays
      .filter((p) => leagueOk(p.league, "hs") && playFitsSituation(p.concept, p.side, situation))
      .map((p) => ({
        play: p,
        rate: evaluate({
          play: p,
          look: def,
          gameType: "hs",
          perspective: "offense",
          context,
          players,
          assignments,
        }).forUs,
      }))
      .sort((a, b) => b.rate - a.rate)
      .slice(0, 3)
      .map((row) => ({ id: uid(), callId: row.play.id, note: "" }));
  }
  const off = plays.find((p) => p.id === expectedId) ?? plays[0];
  if (!off) return [];
  return looks
    .filter((l) => leagueOk(l.league, "hs"))
    .map((l) => ({
      look: l,
      rate: evaluate({
        play: off,
        look: l,
        gameType: "hs",
        perspective: "defense",
        context,
        players,
        assignments,
      }).forUs,
    }))
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 3)
    .map((row) => ({ id: uid(), callId: row.look.id, note: "" }));
}

function block(situation: SituationId, expectedId: string | null, entries: SheetEntry[]): SheetBlock {
  return { id: uid(), situation, label: situationLabel(situation), expectedId, entries };
}

export function buildSeed(): SeedData {
  const plays: Play[] = [
    play({ name: "Inside Zone RT", concept: "izone", formation: "I Right", personnel: "21", situations: ["1st10", "2ndMed", "backed"], notes: "Alert the back-side cutoff if the end crashes." }),
    play({ name: "Stretch Left", concept: "ozone", formation: "Gun Doubles", personnel: "11", situations: ["1st10", "2ndMed", "redzone"] }),
    play({ name: "Power Right", concept: "power", formation: "I Right", personnel: "21", situations: ["1st10", "3rdShort", "goalline", "backed"] }),
    play({ name: "Counter Trey", concept: "counter", formation: "Gun Trips", personnel: "11", situations: ["1st10", "2ndMed"] }),
    play({ name: "Duo", concept: "duo", formation: "Gun Doubles", personnel: "11", situations: ["1st10", "3rdShort"] }),
    play({ name: "Draw Check", concept: "draw", formation: "Gun Doubles", personnel: "11", situations: ["2ndLong", "3rdLong"] }),
    play({ name: "Zone Read", concept: "read", formation: "Gun Trips", personnel: "11", situations: ["1st10", "redzone"] }),
    play({ name: "Jet Sweep", concept: "jet", formation: "Gun Trips", personnel: "11", situations: ["1st10", "redzone"], motionName: "Jet" }),
    play({ name: "Tunnel Screen", concept: "screen", formation: "Gun Doubles", personnel: "11", situations: ["3rdMed", "3rdLong", "twomin"], notes: "Hot answer if they bring zero." }),
    play({ name: "Stick", concept: "quick", formation: "Gun Trips", personnel: "11", situations: ["3rdMed", "redzone", "twomin"], motionName: "Zip" }),
    play({ name: "Mesh", concept: "mesh", formation: "Gun 2x2", personnel: "11", situations: ["3rdMed", "twomin", "redzone"] }),
    play({ name: "Curl Flat", concept: "inter", formation: "Gun Doubles", personnel: "11", situations: ["2ndLong", "3rdMed"] }),
    play({ name: "Yankee", concept: "shot", formation: "Gun Trips", personnel: "11", situations: ["2ndLong", "twomin"] }),
    play({ name: "Four Verts", concept: "shot", formation: "Gun Empty", personnel: "10", situations: ["twomin", "3rdLong"] }),
    play({ name: "Boot PA", concept: "pa", formation: "I Right", personnel: "12", situations: ["1st10", "2ndMed", "redzone"] }),
    play({ name: "Glance RPO", concept: "rpo", formation: "Gun Trips", personnel: "11", situations: ["1st10", "2ndMed", "redzone"], motionName: "Orbit" }),
    play({ name: "QB Sneak", concept: "gl", formation: "Under Center", personnel: "22", situations: ["3rdShort", "goalline"] }),
    play({ name: "Goal-line Power", concept: "gl", formation: "Jumbo", personnel: "22", situations: ["goalline", "3rdShort"] }),
    play({ name: "Sky Kickoff", concept: "ko", formation: "Kick", personnel: "K", situations: ["kickoff"], league: "both" }),
    play({ name: "Punt Spread", concept: "punt", formation: "Spread punt", personnel: "P", situations: ["punt"], league: "both" }),
    play({ name: "Middle Return", concept: "kr", formation: "Middle", personnel: "Return", situations: ["kickoff"], league: "both" }),
    play({ name: "Wall Return", concept: "pr", formation: "Wall right", personnel: "Return", situations: ["punt"], league: "both" }),
    play({ name: "Field Goal", concept: "fg", formation: "FG", personnel: "K", situations: ["punt", "redzone", "goalline"], league: "both" }),
    play({ name: "5-wide Hitch", concept: "quick", formation: "Empty", personnel: "5-wide", situations: ["1st10", "3rdMed", "twomin"], league: "flag" }),
    play({ name: "Bubble Screen", concept: "screen", formation: "Trips", personnel: "5-wide", situations: ["1st10", "2ndMed"], motionName: "Rocket", league: "flag" }),
    play({ name: "Slot Fade", concept: "shot", formation: "Trips", personnel: "5-wide", situations: ["2ndLong", "twomin", "redzone"], league: "flag" }),
    play({ name: "QB Keeper", concept: "read", formation: "Trips", personnel: "5-wide", situations: ["1st10", "3rdShort", "redzone"], league: "flag" }),
    play({ name: "Middle Cross", concept: "mesh", formation: "2x2", personnel: "5-wide", situations: ["3rdMed", "twomin"], league: "flag" }),
  ];

  const looks: Look[] = [
    look({ name: "4-3 Cover 3", coverage: "c3", front: "4-3", situations: ["1st10", "2ndMed", "backed"] }),
    look({ name: "4-2-5 Cover 1", coverage: "c1", front: "Nickel 4-2-5", situations: ["1st10", "3rdMed", "redzone"] }),
    look({ name: "3-4 Cover 2", coverage: "c2", front: "3-4", situations: ["1st10", "2ndLong"] }),
    look({ name: "Nickel Cover 4", coverage: "c4", front: "Nickel 4-2-5", situations: ["2ndLong", "3rdLong"] }),
    look({ name: "Cover 0 Fire", coverage: "c0", front: "4-3", pressure: "six", situations: ["3rdMed", "3rdLong", "redzone"], notes: "They like this on 3rd and medium when trailing." }),
    look({ name: "Tampa 2", coverage: "tampa", front: "4-3", situations: ["2ndMed", "3rdMed"] }),
    look({ name: "Cover 6", coverage: "c6", front: "Nickel 4-2-5", situations: ["1st10", "2ndMed"] }),
    look({ name: "Prevent", coverage: "prevent", front: "Dime", situations: ["twomin"], league: "both" }),
    look({ name: "Bear", coverage: "bear", front: "Bear goal line", pressure: "five", situations: ["goalline", "3rdShort"] }),
    look({ name: "Fire Zone", coverage: "c3", front: "4-3", pressure: "five", situations: ["3rdLong", "3rdMed"] }),
    look({ name: "Simulated A", coverage: "c1", front: "Nickel 4-2-5", pressure: "sim", situations: ["1st10", "2ndMed"] }),
    look({ name: "Flag Zone", coverage: "fzone", front: "2-3 zone", situations: ["1st10", "2ndMed", "redzone"], league: "flag" }),
    look({ name: "Flag Man", coverage: "fman", front: "Man", situations: ["1st10", "3rdMed"], league: "flag" }),
    look({ name: "Flag Press", coverage: "fpress", front: "Press man", pressure: "five", situations: ["3rdLong", "twomin"], league: "flag" }),
    look({ name: "Flag Blitz", coverage: "fman", front: "Man", pressure: "allout", situations: ["3rdMed", "redzone", "goalline"], league: "flag" }),
  ];

  const players: Player[] = [
    player({ name: "Jordan Hale", number: "7", pos: "QB", side: "offense", rating: 84, yards: 2140 }),
    player({ name: "Sam Ortiz", number: "12", pos: "QB", side: "offense", rating: 67, yards: 210 }),
    player({ name: "Miles Trent", number: "24", pos: "RB", side: "offense", rating: 86, yards: 1288, height: 70, weight: 200, ten: 1.56, shuttle: 4.25 }),
    player({ name: "Chris Abel", number: "28", pos: "RB", side: "offense", rating: 74, yards: 410 }),
    player({ name: "Asha Quinn", number: "1", pos: "WR", side: "offense", rating: 90, yards: 1102, catches: 64, height: 72, weight: 170, ten: 1.52, shuttle: 4.18 }),
    player({ name: "Devin Cole", number: "5", pos: "WR", side: "offense", rating: 81, yards: 740, catches: 41 }),
    player({ name: "Nate Briggs", number: "18", pos: "WR", side: "offense", rating: 72, yards: 390, catches: 22 }),
    player({ name: "Evan Moss", number: "88", pos: "TE", side: "offense", rating: 78, yards: 420, catches: 28 }),
    player({ name: "Cam Ruiz", number: "74", pos: "OL", side: "offense", rating: 83, height: 72, weight: 270, bench: 315, squat: 455, clean: 275, shuttle: 4.78, ten: 1.82 }),
    player({ name: "Ben Holt", number: "65", pos: "OL", side: "offense", rating: 76, height: 74, weight: 265, bench: 275, squat: 405 }),
    player({ name: "Riley Cho", number: "3", pos: "K", side: "special", rating: 81 }),
    player({ name: "Alex Dunn", number: "39", pos: "P", side: "special", rating: 77 }),
    player({ name: "Marcus Bell", number: "99", pos: "DL", side: "defense", rating: 86, tackles: 54, sacks: 8, height: 75, weight: 255, bench: 315, squat: 425, clean: 265, shuttle: 4.4, ten: 1.7 }),
    player({ name: "Omar Singh", number: "55", pos: "DL", side: "defense", rating: 75, tackles: 33, sacks: 3, height: 73, weight: 290, bench: 300, squat: 445 }),
    player({ name: "Andre Walsh", number: "44", pos: "LB", side: "defense", rating: 84, tackles: 98, sacks: 2 }),
    player({ name: "Cole Brennan", number: "42", pos: "LB", side: "defense", rating: 69, tackles: 41 }),
    player({ name: "Lena Brooks", number: "21", pos: "CB", side: "defense", rating: 80, tackles: 27 }),
    player({ name: "Renee Adler", number: "2", pos: "CB", side: "defense", rating: 91, tackles: 18, height: 71, weight: 175, ten: 1.5, shuttle: 4.12 }),
    player({ name: "Noah Grant", number: "9", pos: "S", side: "defense", rating: 82, tackles: 64 }),
    player({ name: "Eli Voss", number: "9", pos: "DL", side: "defense", club: "opp", rating: 84, height: 74, weight: 200, bench: 205, squat: 305, clean: 195, shuttle: 4.22, ten: 1.58 }),
    player({ name: "Drew Hahn", number: "93", pos: "DL", side: "defense", club: "opp", rating: 77, height: 73, weight: 295, bench: 325, squat: 465, ten: 1.92 }),
    player({ name: "Malik Shaw", number: "21", pos: "CB", side: "defense", club: "opp", rating: 78, height: 70, weight: 170, ten: 1.66, shuttle: 4.38 }),
    player({ name: "Pete Alvarez", number: "44", pos: "LB", side: "defense", club: "opp", rating: 76, height: 73, weight: 230, ten: 1.74, shuttle: 4.48 }),
    player({ name: "Bo Grant", number: "74", pos: "OL", side: "offense", club: "opp", rating: 83, height: 77, weight: 310, bench: 335, squat: 505, ten: 1.95, shuttle: 4.9 }),
    player({ name: "Wes Calder", number: "1", pos: "WR", side: "offense", club: "opp", rating: 80, height: 73, weight: 190, ten: 1.61, shuttle: 4.28 }),
    player({ name: "Jon Peck", number: "24", pos: "RB", side: "offense", club: "opp", rating: 81, height: 69, weight: 180, ten: 1.54, shuttle: 4.2 }),
    player({ name: "Nate Pell", number: "7", pos: "QB", side: "offense", club: "opp", rating: 75 }),
  ];

  const assignments: Record<string, Record<string, string>> = {};
  const ours = players.filter((item) => item.club !== "opp");
  const opponents = players.filter((item) => item.club === "opp");
  for (const item of plays) {
    let group = autoFill(slotsForConcept(item.concept), ours);
    group = bench(group, "Asha Quinn", "Nate Briggs", players);
    assignments[playKey(item.id)] = group;
    assignments[oppPlayKey(item.id)] = autoFill(slotsForConcept(item.concept), opponents);
  }
  for (const item of looks) {
    let group = autoFill(slotsForLook(), ours);
    group = bench(group, "Renee Adler", "Lena Brooks", players);
    assignments[lookKey(item.id)] = group;
    assignments[oppLookKey(item.id)] = autoFill(slotsForLook(), opponents);
  }

  const byPlay = (name: string) => plays.find((p) => p.name === name)?.id ?? null;
  const byLook = (name: string) => looks.find((l) => l.name === name)?.id ?? null;

  const offensePlan: { situation: SituationId; look: string; note?: { call: string; text: string } }[] = [
    { situation: "1st10", look: "4-3 Cover 3" },
    { situation: "3rdShort", look: "4-3 Cover 3" },
    { situation: "3rdMed", look: "Fire Zone", note: { call: "Tunnel Screen", text: "Hot if the mike walks up." } },
    { situation: "3rdLong", look: "Nickel Cover 4", note: { call: "Tunnel Screen", text: "Check to screen if they spin to zero." } },
    { situation: "redzone", look: "4-2-5 Cover 1" },
    { situation: "goalline", look: "Bear" },
    { situation: "twomin", look: "Prevent" },
  ];

  const offenseBlocks = offensePlan.map((row) => {
    const expectedId = byLook(row.look);
    const entries = topCalls("offense", plays, looks, players, assignments, row.situation, expectedId);
    if (row.note) {
      const callId = byPlay(row.note.call);
      const hit = entries.find((e) => e.callId === callId);
      if (hit) hit.note = row.note.text;
      else if (callId) entries.push({ id: uid(), callId, note: row.note.text });
    }
    return block(row.situation, expectedId, entries.slice(0, 4));
  });

  const defensePlan: { situation: SituationId; play: string }[] = defaultSituations()
    .filter((id) => id !== "3rdShort")
    .map((situation) => {
      const expected =
        situation === "goalline" ? "Goal-line Power" :
        situation === "3rdLong" || situation === "twomin" ? "Four Verts" :
        situation === "redzone" ? "Mesh" :
        situation === "3rdMed" ? "Stick" :
        "Inside Zone RT";
      return { situation, play: expected };
    });

  const defenseBlocks = defensePlan.map((row) => {
    const expectedId = byPlay(row.play);
    return block(row.situation, expectedId, topCalls("defense", plays, looks, players, assignments, row.situation, expectedId));
  });
  const fireNote = defenseBlocks.find((b) => b.situation === "3rdMed")?.entries[0];
  if (fireNote) fireNote.note = "Don't live in the same pressure two calls in a row.";

  const offenseSheet: CallSheet = {
    id: uid(),
    name: "Friday offense — Central",
    side: "offense",
    blocks: offenseBlocks,
  };
  const defenseSheet: CallSheet = {
    id: uid(),
    name: "Friday defense — Central",
    side: "defense",
    blocks: defenseBlocks,
  };

  return {
    plays,
    looks,
    players,
    assignments,
    sheets: [offenseSheet, defenseSheet],
    activeSheetId: offenseSheet.id,
    selectedPlayId: byPlay("Inside Zone RT") ?? plays[0].id,
    selectedLookId: byLook("4-3 Cover 3") ?? looks[0].id,
    context: { ...DEFAULT_CONTEXT },
  };
}
