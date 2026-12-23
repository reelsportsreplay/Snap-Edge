import {
  parseConcept,
  parseCoverage,
  parseLeague,
  parsePosition,
  parsePressure,
  parseSituations,
  sideForPosition,
  sideOf,
  situationLabel,
} from "@/lib/catalog";
import { uid } from "@/lib/id";
import { parseHeight } from "@/lib/engine";
import type { Look, Play, Player, SituationId } from "@/lib/types";

export type Row = Record<string, string>;

function normKey(key: string): string {
  return key.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function pick(row: Row, ...keys: string[]): string {
  for (const key of keys) {
    const value = row[normKey(key)];
    if (value != null && value.trim() !== "") return value.trim();
  }
  return "";
}

export function parseCsv(text: string): Row[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  const header = rows.shift();
  if (!header) return [];
  const keys = header.map(normKey);
  return rows
    .filter((cells) => cells.some((value) => value.trim()))
    .map((cells) => {
      const record: Row = {};
      keys.forEach((key, index) => {
        if (key) record[key] = (cells[index] ?? "").trim();
      });
      return record;
    });
}

async function rowsFromWorkbook(file: File): Promise<Row[]> {
  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = book.Sheets[book.SheetNames[0]];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: false });
  return json.map((record) => {
    const row: Row = {};
    for (const [key, value] of Object.entries(record)) {
      row[normKey(key)] = String(value ?? "").trim();
    }
    return row;
  });
}

export async function rowsFromFile(file: File): Promise<Row[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) return rowsFromWorkbook(file);
  return parseCsv(await file.text());
}

function num(raw: string): number | null {
  if (!raw.trim()) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function optionalNum(raw: string): number | null {
  const value = num(raw);
  if (value == null || value <= 0) return null;
  return value;
}

function situationsCell(row: Row): SituationId[] {
  return parseSituations(pick(row, "situations", "situation", "tags"));
}

export function playsFromRows(rows: Row[]): { plays: Play[]; skipped: string[] } {
  const plays: Play[] = [];
  const skipped: string[] = [];
  rows.forEach((row, index) => {
    const name = pick(row, "name", "play", "call");
    const concept = parseConcept(pick(row, "concept", "type", "family"));
    if (!name || !concept) {
      skipped.push(`Row ${index + 2}: need a name and a concept.`);
      return;
    }
    const league = parseLeague(pick(row, "league", "game"));
    if (pick(row, "league", "game") && !league) {
      skipped.push(`Row ${index + 2}: league should be tackle, flag, or both.`);
      return;
    }
    const baseRaw = pick(row, "base", "basesuccess", "success");
    const base = num(baseRaw);
    if (baseRaw && (base == null || base < 1 || base > 99)) {
      skipped.push(`Row ${index + 2}: base success should be 1–99 or blank.`);
      return;
    }
    plays.push({
      id: uid(),
      name,
      side: sideOf(concept),
      concept,
      formation: pick(row, "formation", "form"),
      personnel: pick(row, "personnel", "package"),
      situations: situationsCell(row),
      motionName: pick(row, "motion", "motionname"),
      baseOverride: base,
      notes: pick(row, "notes", "note"),
      league: league ?? "both",
    });
  });
  return { plays, skipped };
}

export function looksFromRows(rows: Row[]): { looks: Look[]; skipped: string[] } {
  const looks: Look[] = [];
  const skipped: string[] = [];
  rows.forEach((row, index) => {
    const name = pick(row, "name", "look", "defense", "call");
    const coverage = parseCoverage(pick(row, "coverage", "cover", "shell"));
    if (!name || !coverage) {
      skipped.push(`Row ${index + 2}: need a name and a coverage.`);
      return;
    }
    const pressure = parsePressure(pick(row, "pressure", "blitz", "rush"));
    if (!pressure) {
      skipped.push(`Row ${index + 2}: pressure should be none, sim, 5-man, 6-man, or all-out.`);
      return;
    }
    const league = parseLeague(pick(row, "league", "game"));
    looks.push({
      id: uid(),
      name,
      coverage,
      front: pick(row, "front", "personnel") || "Base",
      pressure,
      situations: situationsCell(row),
      notes: pick(row, "notes", "note"),
      league: league ?? "both",
    });
  });
  return { looks, skipped };
}

export function playersFromRows(rows: Row[]): { players: Player[]; skipped: string[] } {
  const players: Player[] = [];
  const skipped: string[] = [];
  rows.forEach((row, index) => {
    const name = pick(row, "name", "player");
    const pos = parsePosition(pick(row, "position", "pos"));
    if (!name || !pos) {
      skipped.push(`Row ${index + 2}: need a name and a position.`);
      return;
    }
    const rating = num(pick(row, "rating", "ovr", "grade")) ?? 75;
    const clubRaw = pick(row, "team", "club", "side2").toLowerCase();
    const club = ["opp", "opponent", "their", "them", "other"].includes(clubRaw) ? "opp" : "us";
    players.push({
      id: uid(),
      name,
      number: pick(row, "number", "no", "num"),
      pos,
      side: sideForPosition(pos),
      club,
      rating: Math.max(1, Math.min(99, Math.round(rating))),
      yards: num(pick(row, "yards", "yds")) ?? 0,
      tackles: num(pick(row, "tackles", "tkl")) ?? 0,
      catches: num(pick(row, "catches", "rec")) ?? 0,
      sacks: num(pick(row, "sacks", "sk")) ?? 0,
      height: parseHeight(pick(row, "height", "ht")),
      weight: optionalNum(pick(row, "weight", "wt")),
      bench: optionalNum(pick(row, "bench", "benchpress")),
      squat: optionalNum(pick(row, "squat")),
      clean: optionalNum(pick(row, "clean", "powerclean")),
      shuttle: optionalNum(pick(row, "shuttle", "proshuttle")),
      ten: optionalNum(pick(row, "ten", "tenyard", "10yard")),
    });
  });
  return { players, skipped };
}

function csvEscape(value: string | number): string {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(headers: string[], rows: (string | number)[][]): string {
  return [headers.join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n");
}

export function playsToCsv(plays: Play[]): string {
  return toCsv(
    ["name", "concept", "formation", "personnel", "situations", "motion", "base", "notes", "league"],
    plays.map((item) => [
      item.name,
      item.concept,
      item.formation,
      item.personnel,
      item.situations.join("|"),
      item.motionName,
      item.baseOverride ?? "",
      item.notes,
      item.league,
    ]),
  );
}

export function looksToCsv(looks: Look[]): string {
  return toCsv(
    ["name", "coverage", "front", "pressure", "situations", "notes", "league"],
    looks.map((item) => [
      item.name,
      item.coverage,
      item.front,
      item.pressure,
      item.situations.join("|"),
      item.notes,
      item.league,
    ]),
  );
}

export function playersToCsv(players: Player[]): string {
  return toCsv(
    ["name", "number", "position", "team", "rating", "height", "weight", "bench", "squat", "clean", "shuttle", "ten", "yards", "tackles", "catches", "sacks"],
    players.map((item) => [
      item.name,
      item.number,
      item.pos,
      item.club === "opp" ? "opponent" : "us",
      item.rating,
      item.height ?? "",
      item.weight ?? "",
      item.bench ?? "",
      item.squat ?? "",
      item.clean ?? "",
      item.shuttle ?? "",
      item.ten ?? "",
      item.yards,
      item.tackles,
      item.catches,
      item.sacks,
    ]),
  );
}

export const PLAY_TEMPLATE = toCsv(
  ["name", "concept", "formation", "personnel", "situations", "motion", "base", "notes", "league"],
  [["Stick Check", "quick", "Gun Trips", "11", "3rdMed|redzone", "Zip", "", "Hot vs zero", "hs"]],
);

export const LOOK_TEMPLATE = toCsv(
  ["name", "coverage", "front", "pressure", "situations", "notes", "league"],
  [["Nickel Cover 3", "cover 3", "Nickel 4-2-5", "5-man", "3rdLong", "Mike walks", "hs"]],
);

export const PLAYER_TEMPLATE = toCsv(
  ["name", "number", "position", "team", "rating", "height", "weight", "bench", "squat", "clean", "shuttle", "ten", "yards", "tackles", "catches", "sacks"],
  [["Cam Ruiz", "74", "OL", "us", "83", "6-0", "270", "315", "455", "275", "4.78", "1.82", "0", "0", "0", "0"]],
);

export function situationText(ids: SituationId[]): string {
  return ids.map(situationLabel).join(", ");
}
