import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  assignmentClub,
  assignmentId,
  autoFill,
  defaultSituations,
  leagueOk,
  lookKey,
  oppLookKey,
  oppPlayKey,
  playFitsSituation,
  playKey,
  situationLabel,
  slotsForConcept,
  slotsForLook,
} from "@/lib/catalog";
import { evaluate } from "@/lib/engine";
import { uid } from "@/lib/id";
import { buildSeed, type SeedData } from "@/lib/seed";
import type {
  CallSheet,
  Context,
  GameType,
  Look,
  Perspective,
  Play,
  Player,
  SheetBlock,
  SituationId,
} from "@/lib/types";

export type SnapData = SeedData & { gameType: GameType; mode: Perspective };

type SnapActions = {
  setGameType: (gameType: GameType) => void;
  setMode: (mode: Perspective) => void;
  patchContext: (patch: Partial<Context>) => void;
  selectPlay: (id: string) => void;
  selectLook: (id: string) => void;
  addPlay: (play: Play) => void;
  updatePlay: (id: string, patch: Partial<Omit<Play, "id">>) => void;
  duplicatePlay: (id: string) => void;
  removePlay: (id: string) => void;
  addLook: (look: Look) => void;
  updateLook: (id: string, patch: Partial<Omit<Look, "id">>) => void;
  duplicateLook: (id: string) => void;
  removeLook: (id: string) => void;
  addPlayer: (player: Player) => void;
  updatePlayer: (id: string, patch: Partial<Omit<Player, "id">>) => void;
  removePlayer: (id: string) => void;
  setAssignment: (ownerKey: string, slot: string, playerId: string | null) => void;
  autoFillOwner: (ownerKey: string, kind: "play" | "look") => void;
  clearOwner: (ownerKey: string) => void;
  upsertPlays: (plays: Play[]) => void;
  upsertLooks: (looks: Look[]) => void;
  upsertPlayers: (players: Player[]) => void;
  addSheet: (name: string, side: Perspective) => void;
  renameSheet: (id: string, name: string) => void;
  removeSheet: (id: string) => void;
  setActiveSheet: (id: string) => void;
  updateBlock: (sheetId: string, blockId: string, patch: Partial<Pick<SheetBlock, "label" | "situation" | "expectedId">>) => void;
  addBlock: (sheetId: string, situation: SituationId) => void;
  removeBlock: (sheetId: string, blockId: string) => void;
  moveBlock: (sheetId: string, blockId: string, dir: -1 | 1) => void;
  addEntry: (sheetId: string, blockId: string, callId: string) => void;
  updateEntryNote: (sheetId: string, blockId: string, entryId: string, note: string) => void;
  removeEntry: (sheetId: string, blockId: string, entryId: string) => void;
  moveEntry: (sheetId: string, blockId: string, entryId: string, dir: -1 | 1) => void;
  sortBlock: (sheetId: string, blockId: string) => void;
  pullBest: (sheetId: string, blockId: string) => string;
  addToSheet: (callId: string, side: Perspective) => string;
  resetSample: () => void;
};

export type SnapState = SnapData & SnapActions;

function fresh(): SnapData {
  return { ...buildSeed(), gameType: "hs", mode: "offense" };
}

function pickVisible<T extends { id: string; league: Play["league"] }>(
  items: T[],
  gameType: GameType,
  current: string,
  prefer?: (item: T) => boolean,
): string {
  if (items.some((item) => item.id === current)) return current;
  const ranked = prefer ? [...items].sort((a, b) => Number(prefer(b)) - Number(prefer(a))) : items;
  return (ranked.find((item) => item.league === gameType) ?? ranked[0])?.id ?? "";
}

function moveItem<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const next = index + dir;
  if (index < 0 || next < 0 || next >= list.length) return list;
  const copy = list.slice();
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  return copy;
}

function upsertByName<T extends { id: string; name: string }>(list: T[], incoming: T[]): T[] {
  const next = list.slice();
  for (const item of incoming) {
    const index = next.findIndex((row) => row.name.toLowerCase() === item.name.toLowerCase());
    if (index >= 0) next[index] = { ...item, id: next[index].id };
    else next.push(item);
  }
  return next;
}

function mapSheet(sheets: CallSheet[], sheetId: string, mapper: (sheet: CallSheet) => CallSheet): CallSheet[] {
  return sheets.map((sheet) => (sheet.id === sheetId ? mapper(sheet) : sheet));
}

function mapBlock(sheet: CallSheet, blockId: string, mapper: (block: SheetBlock) => SheetBlock): CallSheet {
  return { ...sheet, blocks: sheet.blocks.map((block) => (block.id === blockId ? mapper(block) : block)) };
}

export const useSnap = create<SnapState>()(
  persist(
    (set, get) => ({
      ...fresh(),
      setGameType: (gameType) =>
        set((state) => {
          const plays = state.plays.filter((play) => leagueOk(play.league, gameType));
          const looks = state.looks.filter((look) => leagueOk(look.league, gameType));
          return {
            gameType,
            selectedPlayId: pickVisible(plays, gameType, state.selectedPlayId, (play) => play.side === "offense"),
            selectedLookId: pickVisible(looks, gameType, state.selectedLookId),
          };
        }),
      setMode: (mode) => set({ mode }),
      patchContext: (patch) => set((state) => ({ context: { ...state.context, ...patch } })),
      selectPlay: (id) => set({ selectedPlayId: id }),
      selectLook: (id) => set({ selectedLookId: id }),
      addPlay: (play) => set((state) => ({ plays: [...state.plays, play], selectedPlayId: play.id })),
      updatePlay: (id, patch) =>
        set((state) => ({ plays: state.plays.map((play) => (play.id === id ? { ...play, ...patch } : play)) })),
      duplicatePlay: (id) =>
        set((state) => {
          const source = state.plays.find((play) => play.id === id);
          if (!source) return state;
          const copy: Play = { ...source, id: uid(), name: `${source.name} copy` };
          return {
            plays: [...state.plays, copy],
            assignments: {
              ...state.assignments,
              [playKey(copy.id)]: { ...(state.assignments[playKey(id)] ?? {}) },
              [oppPlayKey(copy.id)]: { ...(state.assignments[oppPlayKey(id)] ?? {}) },
            },
            selectedPlayId: copy.id,
          };
        }),
      removePlay: (id) =>
        set((state) => {
          const assignments = { ...state.assignments };
          delete assignments[playKey(id)];
          delete assignments[oppPlayKey(id)];
          const plays = state.plays.filter((play) => play.id !== id);
          return {
            plays,
            assignments,
            selectedPlayId: state.selectedPlayId === id ? (plays.find((play) => leagueOk(play.league, state.gameType))?.id ?? "") : state.selectedPlayId,
            sheets: state.sheets.map((sheet) => ({
              ...sheet,
              blocks: sheet.blocks.map((block) => ({
                ...block,
                expectedId: sheet.side === "defense" && block.expectedId === id ? null : block.expectedId,
                entries: sheet.side === "offense" ? block.entries.filter((entry) => entry.callId !== id) : block.entries,
              })),
            })),
          };
        }),
      addLook: (look) => set((state) => ({ looks: [...state.looks, look], selectedLookId: look.id })),
      updateLook: (id, patch) =>
        set((state) => ({ looks: state.looks.map((look) => (look.id === id ? { ...look, ...patch } : look)) })),
      duplicateLook: (id) =>
        set((state) => {
          const source = state.looks.find((look) => look.id === id);
          if (!source) return state;
          const copy: Look = { ...source, id: uid(), name: `${source.name} copy` };
          return {
            looks: [...state.looks, copy],
            assignments: {
              ...state.assignments,
              [lookKey(copy.id)]: { ...(state.assignments[lookKey(id)] ?? {}) },
              [oppLookKey(copy.id)]: { ...(state.assignments[oppLookKey(id)] ?? {}) },
            },
            selectedLookId: copy.id,
          };
        }),
      removeLook: (id) =>
        set((state) => {
          const assignments = { ...state.assignments };
          delete assignments[lookKey(id)];
          delete assignments[oppLookKey(id)];
          const looks = state.looks.filter((look) => look.id !== id);
          return {
            looks,
            assignments,
            selectedLookId: state.selectedLookId === id ? (looks.find((look) => leagueOk(look.league, state.gameType))?.id ?? "") : state.selectedLookId,
            sheets: state.sheets.map((sheet) => ({
              ...sheet,
              blocks: sheet.blocks.map((block) => ({
                ...block,
                expectedId: sheet.side === "offense" && block.expectedId === id ? null : block.expectedId,
                entries: sheet.side === "defense" ? block.entries.filter((entry) => entry.callId !== id) : block.entries,
              })),
            })),
          };
        }),
      addPlayer: (player) => set((state) => ({ players: [...state.players, player] })),
      updatePlayer: (id, patch) =>
        set((state) => ({ players: state.players.map((player) => (player.id === id ? { ...player, ...patch } : player)) })),
      removePlayer: (id) =>
        set((state) => {
          const assignments: Record<string, Record<string, string>> = {};
          for (const [owner, group] of Object.entries(state.assignments)) {
            assignments[owner] = Object.fromEntries(Object.entries(group).filter(([, playerId]) => playerId !== id));
          }
          return { players: state.players.filter((player) => player.id !== id), assignments };
        }),
      setAssignment: (ownerKey, slot, playerId) =>
        set((state) => {
          const group = { ...(state.assignments[ownerKey] ?? {}) };
          if (playerId) group[slot] = playerId;
          else delete group[slot];
          return { assignments: { ...state.assignments, [ownerKey]: group } };
        }),
      autoFillOwner: (ownerKey, kind) =>
        set((state) => {
          const id = assignmentId(ownerKey);
          const club = assignmentClub(ownerKey);
          const slots =
            kind === "play"
              ? slotsForConcept(state.plays.find((play) => play.id === id)?.concept ?? "izone")
              : slotsForLook();
          const pool = state.players.filter((player) => (player.club ?? "us") === club);
          return { assignments: { ...state.assignments, [ownerKey]: autoFill(slots, pool) } };
        }),
      clearOwner: (ownerKey) => set((state) => ({ assignments: { ...state.assignments, [ownerKey]: {} } })),
      upsertPlays: (plays) => set((state) => ({ plays: upsertByName(state.plays, plays) })),
      upsertLooks: (looks) => set((state) => ({ looks: upsertByName(state.looks, looks) })),
      upsertPlayers: (players) => set((state) => ({ players: upsertByName(state.players, players) })),
      addSheet: (name, side) =>
        set((state) => {
          const sheet: CallSheet = {
            id: uid(),
            name: name.trim() || "New call sheet",
            side,
            blocks: defaultSituations().map((situation) => ({
              id: uid(),
              situation,
              label: situationLabel(situation),
              expectedId: null,
              entries: [],
            })),
          };
          return { sheets: [...state.sheets, sheet], activeSheetId: sheet.id };
        }),
      renameSheet: (id, name) =>
        set((state) => ({ sheets: state.sheets.map((sheet) => (sheet.id === id ? { ...sheet, name } : sheet)) })),
      removeSheet: (id) =>
        set((state) => {
          const sheets = state.sheets.filter((sheet) => sheet.id !== id);
          return { sheets, activeSheetId: state.activeSheetId === id ? (sheets[0]?.id ?? "") : state.activeSheetId };
        }),
      setActiveSheet: (id) => set({ activeSheetId: id }),
      updateBlock: (sheetId, blockId, patch) =>
        set((state) => ({ sheets: mapSheet(state.sheets, sheetId, (sheet) => mapBlock(sheet, blockId, (block) => ({ ...block, ...patch }))) })),
      addBlock: (sheetId, situation) =>
        set((state) => ({
          sheets: mapSheet(state.sheets, sheetId, (sheet) => ({
            ...sheet,
            blocks: [...sheet.blocks, { id: uid(), situation, label: situationLabel(situation), expectedId: null, entries: [] }],
          })),
        })),
      removeBlock: (sheetId, blockId) =>
        set((state) => ({
          sheets: mapSheet(state.sheets, sheetId, (sheet) => ({ ...sheet, blocks: sheet.blocks.filter((block) => block.id !== blockId) })),
        })),
      moveBlock: (sheetId, blockId, dir) =>
        set((state) => ({
          sheets: mapSheet(state.sheets, sheetId, (sheet) => ({
            ...sheet,
            blocks: moveItem(sheet.blocks, sheet.blocks.findIndex((block) => block.id === blockId), dir),
          })),
        })),
      addEntry: (sheetId, blockId, callId) =>
        set((state) => ({
          sheets: mapSheet(state.sheets, sheetId, (sheet) =>
            mapBlock(sheet, blockId, (block) =>
              block.entries.some((entry) => entry.callId === callId)
                ? block
                : { ...block, entries: [...block.entries, { id: uid(), callId, note: "" }] },
            ),
          ),
        })),
      updateEntryNote: (sheetId, blockId, entryId, note) =>
        set((state) => ({
          sheets: mapSheet(state.sheets, sheetId, (sheet) =>
            mapBlock(sheet, blockId, (block) => ({
              ...block,
              entries: block.entries.map((entry) => (entry.id === entryId ? { ...entry, note } : entry)),
            })),
          ),
        })),
      removeEntry: (sheetId, blockId, entryId) =>
        set((state) => ({
          sheets: mapSheet(state.sheets, sheetId, (sheet) =>
            mapBlock(sheet, blockId, (block) => ({ ...block, entries: block.entries.filter((entry) => entry.id !== entryId) })),
          ),
        })),
      moveEntry: (sheetId, blockId, entryId, dir) =>
        set((state) => ({
          sheets: mapSheet(state.sheets, sheetId, (sheet) =>
            mapBlock(sheet, blockId, (block) => ({
              ...block,
              entries: moveItem(block.entries, block.entries.findIndex((entry) => entry.id === entryId), dir),
            })),
          ),
        })),
      sortBlock: (sheetId, blockId) => {
        const state = get();
        const sheet = state.sheets.find((item) => item.id === sheetId);
        const block = sheet?.blocks.find((item) => item.id === blockId);
        if (!sheet || !block) return;
        const score = (callId: string) => rateFor(state, sheet.side, callId, block.expectedId, block.situation);
        set({
          sheets: mapSheet(state.sheets, sheetId, (current) =>
            mapBlock(current, blockId, (currentBlock) => ({
              ...currentBlock,
              entries: currentBlock.entries.slice().sort((a, b) => score(b.callId) - score(a.callId)),
            })),
          ),
        });
      },
      pullBest: (sheetId, blockId) => {
        const state = get();
        const sheet = state.sheets.find((item) => item.id === sheetId);
        const block = sheet?.blocks.find((item) => item.id === blockId);
        if (!sheet || !block) return "That situation is missing.";
        const visiblePlays = state.plays.filter((play) => leagueOk(play.league, state.gameType));
        const visibleLooks = state.looks.filter((look) => leagueOk(look.league, state.gameType));
        if (sheet.side === "offense") {
          const look = visibleLooks.find((item) => item.id === block.expectedId) ?? visibleLooks.find((item) => item.id === state.selectedLookId) ?? visibleLooks[0];
          if (!look) return "Add a defensive look first.";
          const ranked = visiblePlays
            .filter((play) => playFitsSituation(play.concept, play.side, block.situation))
            .map((play) => ({ play, rate: rateFor(state, "offense", play.id, look.id, block.situation) }))
            .sort((a, b) => b.rate - a.rate)
            .slice(0, 4);
          if (!ranked.length) return "No calls fit that situation.";
          set({
            sheets: mapSheet(state.sheets, sheetId, (current) =>
              mapBlock(current, blockId, (currentBlock) => ({
                ...currentBlock,
                expectedId: look.id,
                entries: ranked.map((row) => ({
                  id: uid(),
                  callId: row.play.id,
                  note: currentBlock.entries.find((entry) => entry.callId === row.play.id)?.note ?? "",
                })),
              })),
            ),
          });
          return `Pulled ${ranked.length} calls vs ${look.name}.`;
        }
        const play = visiblePlays.find((item) => item.id === block.expectedId) ?? visiblePlays.find((item) => item.id === state.selectedPlayId) ?? visiblePlays[0];
        if (!play) return "Add an offensive play first.";
        const ranked = visibleLooks
          .map((look) => ({ look, rate: rateFor(state, "defense", look.id, play.id, block.situation) }))
          .sort((a, b) => b.rate - a.rate)
          .slice(0, 4);
        set({
          sheets: mapSheet(state.sheets, sheetId, (current) =>
            mapBlock(current, blockId, (currentBlock) => ({
              ...currentBlock,
              expectedId: play.id,
              entries: ranked.map((row) => ({
                id: uid(),
                callId: row.look.id,
                note: currentBlock.entries.find((entry) => entry.callId === row.look.id)?.note ?? "",
              })),
            })),
          ),
        });
        return `Pulled ${ranked.length} calls vs ${play.name}.`;
      },
      addToSheet: (callId, side) => {
        const state = get();
        const sheet =
          state.sheets.find((item) => item.id === state.activeSheetId && item.side === side) ??
          state.sheets.find((item) => item.side === side);
        if (!sheet) return "Create a call sheet for this side first.";
        const block =
          sheet.blocks.find((item) => state.context.situation && item.situation === state.context.situation) ?? sheet.blocks[0];
        if (!block) return "Add a situation to the call sheet first.";
        if (block.entries.some((entry) => entry.callId === callId)) return `Already on ${sheet.name}.`;
        set({
          activeSheetId: sheet.id,
          sheets: mapSheet(state.sheets, sheet.id, (current) =>
            mapBlock(current, block.id, (currentBlock) => ({
              ...currentBlock,
              entries: [...currentBlock.entries, { id: uid(), callId, note: "" }],
            })),
          ),
        });
        return `Added to ${sheet.name} · ${block.label}.`;
      },
      resetSample: () => set(fresh()),
    }),
    { name: "snap-edge-v1", version: 2, migrate: (persisted, version) => migrateSnap(persisted, version) },
  ),
);

function meas(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return value;
}

function withSlot(group: Record<string, string>, from: string, to: string): Record<string, string> {
  if (group[to] || !group[from]) return group;
  return { ...group, [to]: group[from] };
}

function migrateSnap(persisted: unknown, version: number): unknown {
  if (!persisted || typeof persisted !== "object") return persisted;
  const state = persisted as SnapData;
  if (version >= 2 || !state.players) return persisted;
  const seed = buildSeed();
  const players = state.players.map((player) => {
    const next = {
      ...player,
      club: player.club === "opp" ? "opp" : "us",
      height: meas(player.height),
      weight: meas(player.weight),
      bench: meas(player.bench),
      squat: meas(player.squat),
      clean: meas(player.clean),
      shuttle: meas(player.shuttle),
      ten: meas(player.ten),
    };
    if (next.height != null || next.weight != null) return next;
    const twin = seed.players.find((item) => item.name === player.name && item.pos === player.pos && item.club !== "opp");
    if (!twin) return next;
    return {
      ...next,
      height: twin.height,
      weight: twin.weight,
      bench: twin.bench,
      squat: twin.squat,
      clean: twin.clean,
      shuttle: twin.shuttle,
      ten: twin.ten,
    };
  });
  const assignments = { ...(state.assignments ?? {}) };
  for (const [key, group] of Object.entries(assignments)) {
    if (key.startsWith("po:") || key.startsWith("do:")) continue;
    if (key.startsWith("p:")) assignments[key] = withSlot(group, "ol", "lt");
    if (key.startsWith("d:")) assignments[key] = withSlot(group, "dl", "de");
  }
  let next = players;
  if (!next.some((player) => player.club === "opp")) {
    const opps = seed.players.filter((player) => player.club === "opp");
    next = [...next, ...opps];
    for (const play of state.plays ?? []) {
      assignments[oppPlayKey(play.id)] = autoFill(slotsForConcept(play.concept), opps);
    }
    for (const look of state.looks ?? []) {
      assignments[oppLookKey(look.id)] = autoFill(slotsForLook(), opps);
    }
  }
  return { ...state, players: next, assignments };
}

function rateFor(state: SnapState, side: Perspective, callId: string, expectedId: string | null, situation: SituationId): number {
  const context = { ...state.context, situation };
  if (side === "offense") {
    const play = state.plays.find((item) => item.id === callId);
    const look = state.looks.find((item) => item.id === expectedId);
    if (!play || !look) return 0;
    return evaluate({
      play,
      look,
      gameType: state.gameType,
      perspective: "offense",
      context,
      players: state.players,
      assignments: state.assignments,
    }).forUs;
  }
  const look = state.looks.find((item) => item.id === callId);
  const play = state.plays.find((item) => item.id === expectedId);
  if (!play || !look) return 0;
  return evaluate({
    play,
    look,
    gameType: state.gameType,
    perspective: "defense",
    context,
    players: state.players,
    assignments: state.assignments,
  }).forUs;
}

export function visiblePlays(state: SnapData): Play[] {
  return state.plays.filter((play) => leagueOk(play.league, state.gameType));
}

export function visibleLooks(state: SnapData): Look[] {
  return state.looks.filter((look) => leagueOk(look.league, state.gameType));
}
