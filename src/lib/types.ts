export type GameType = "hs" | "flag";
export type Perspective = "offense" | "defense";
export type League = "both" | "hs" | "flag";
export type Weather = "clear" | "rain" | "wind" | "cold" | "heat";
export type Pressure = "none" | "sim" | "five" | "six" | "allout";
export type Confidence = "estimated" | "partial" | "detailed";

export type ConceptId =
  | "izone"
  | "ozone"
  | "power"
  | "counter"
  | "duo"
  | "draw"
  | "read"
  | "jet"
  | "screen"
  | "quick"
  | "mesh"
  | "inter"
  | "shot"
  | "pa"
  | "rpo"
  | "trick"
  | "gl"
  | "ko"
  | "punt"
  | "kr"
  | "pr"
  | "fg";

export type CoverageId =
  | "c0"
  | "c1"
  | "c2"
  | "c3"
  | "c4"
  | "c6"
  | "tampa"
  | "prevent"
  | "bear"
  | "fzone"
  | "fman"
  | "fpress";

export type SituationId =
  | "1st10"
  | "2ndMed"
  | "2ndLong"
  | "3rdShort"
  | "3rdMed"
  | "3rdLong"
  | "redzone"
  | "goalline"
  | "twomin"
  | "backed"
  | "kickoff"
  | "punt";

export type Position =
  | "QB"
  | "RB"
  | "WR"
  | "TE"
  | "OL"
  | "DL"
  | "LB"
  | "CB"
  | "S"
  | "K"
  | "P"
  | "RET";

export type Family =
  | "run"
  | "perimeter"
  | "quick"
  | "drop"
  | "deep"
  | "pa"
  | "rpo"
  | "trick"
  | "kick"
  | "return";

export type Play = {
  id: string;
  name: string;
  side: "offense" | "special";
  concept: ConceptId;
  formation: string;
  personnel: string;
  situations: SituationId[];
  motionName: string;
  /** Offense success before weather, roster, and strength. Null uses the scheme chart. */
  baseOverride: number | null;
  notes: string;
  league: League;
};

export type Look = {
  id: string;
  name: string;
  coverage: CoverageId;
  front: string;
  pressure: Pressure;
  situations: SituationId[];
  notes: string;
  league: League;
};

export type Player = {
  id: string;
  name: string;
  number: string;
  pos: Position;
  side: "offense" | "defense" | "special";
  /** us = your roster. opp = the other team. */
  club: "us" | "opp";
  rating: number;
  yards: number;
  tackles: number;
  catches: number;
  sacks: number;
  /** Inches. Null until a coach enters it. */
  height: number | null;
  /** Pounds. */
  weight: number | null;
  /** Bench press, pounds. */
  bench: number | null;
  /** Back squat, pounds. */
  squat: number | null;
  /** Power clean, pounds. */
  clean: number | null;
  /** Pro shuttle, seconds. Lower is better. */
  shuttle: number | null;
  /** Flying or standing 10-yard, seconds. Lower is better. */
  ten: number | null;
};

export type Context = {
  opponent: string;
  ourStrength: number;
  oppStrength: number;
  weather: Weather;
  motion: boolean;
  useStats: boolean;
  situation: SituationId | "";
};

export type SheetEntry = {
  id: string;
  callId: string;
  note: string;
};

export type SheetBlock = {
  id: string;
  situation: SituationId;
  label: string;
  /** Expected opponent call: a look on offense sheets, a play on defense sheets. */
  expectedId: string | null;
  entries: SheetEntry[];
};

export type CallSheet = {
  id: string;
  name: string;
  side: Perspective;
  blocks: SheetBlock[];
};

export type Part = {
  label: string;
  amount: number;
  role: "base" | "mod";
};

export type Result = {
  forUs: number;
  offenseSuccess: number;
  confidence: Confidence;
  confidenceReason: string;
  parts: Part[];
  motionNote: string;
  motionHint: string;
  /** Plain-language one-on-one reads. Empty when nobody is paired. */
  matchupNote: string;
  duels: Duel[];
};

export type Duel = {
  label: string;
  offName: string;
  defName: string;
  offBody: string;
  defBody: string;
  points: number;
  detail: string;
};

export type Suggestion = {
  slotKey: string;
  slotLabel: string;
  playerId: string;
  playerName: string;
  rating: number;
  delta: number;
};
