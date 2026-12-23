import { useState } from "react";
import { ChevronDown, ChevronUp, Printer, Trash2 } from "lucide-react";
import { SITUATIONS, conceptById, situationLabel } from "@/lib/catalog";
import { evaluate } from "@/lib/engine";
import { useSnap, visibleLooks, visiblePlays } from "@/lib/store";
import type { Perspective, SheetBlock, SituationId } from "@/lib/types";
import { Button, Notice, Panel, Segmented, controlClass } from "@/components/ui";

export function SheetView() {
  const state = useSnap();
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("Saturday sheet");
  const [side, setSide] = useState<Perspective>(state.mode);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const sheet = state.sheets.find((item) => item.id === state.activeSheetId) ?? state.sheets[0];
  const plays = visiblePlays(state);
  const looks = visibleLooks(state);
  const net = state.context.ourStrength - state.context.oppStrength;

  if (!sheet) {
    return (
      <Panel>
        <h2 className="font-display text-2xl">No call sheet yet</h2>
        <Button className="mt-4" variant="primary" onClick={() => state.addSheet("Game sheet", state.mode)}>
          Start a sheet
        </Button>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex gap-2 overflow-auto">
        {state.sheets.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => state.setActiveSheet(item.id)}
            className={
              item.id === sheet.id
                ? "min-h-11 shrink-0 rounded-lg bg-field px-3 text-sm font-medium text-onfield"
                : "min-h-11 shrink-0 rounded-lg border border-line bg-card px-3 text-sm text-ink"
            }
          >
            {item.name}
          </button>
        ))}
        <Button variant="secondary" onClick={() => setCreating((open) => !open)}>
          New sheet
        </Button>
      </div>
      {creating ? (
        <Panel className="no-print">
          <div className="grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-end">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-muted">Name</span>
              <input className={controlClass} value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <Segmented
              label="Sheet side"
              value={side}
              onChange={setSide}
              options={[
                { value: "offense", label: "Offense" },
                { value: "defense", label: "Defense" },
              ]}
            />
            <Button
              variant="primary"
              onClick={() => {
                state.addSheet(name, side);
                setCreating(false);
              }}
            >
              Create
            </Button>
          </div>
        </Panel>
      ) : null}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <input
            aria-label="Call sheet name"
            value={sheet.name}
            onChange={(event) => state.renameSheet(sheet.id, event.target.value)}
            className="w-full bg-transparent font-display text-3xl tracking-tight outline-none"
          />
          <p className="text-sm text-muted">
            vs {state.context.opponent || "opponent"} · {state.context.weather} · edge {net > 0 ? `+${net}` : net} ·{" "}
            {sheet.side === "offense" ? "Offensive calls" : "Defensive calls"}
          </p>
        </div>
        <div className="no-print flex gap-2">
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden="true" />
            Print
          </Button>
          {confirmDelete ? (
            <Button
              variant="danger"
              onClick={() => {
                state.removeSheet(sheet.id);
                setConfirmDelete(false);
              }}
            >
              Confirm delete
            </Button>
          ) : (
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              Delete sheet
            </Button>
          )}
        </div>
      </div>
      {message ? <div className="no-print"><Notice>{message}</Notice></div> : null}

      <div className="space-y-4">
        {sheet.blocks.map((block, index) => (
          <BlockCard
            key={block.id}
            block={block}
            index={index}
            count={sheet.blocks.length}
            side={sheet.side}
            sheetId={sheet.id}
            plays={plays}
            looks={looks}
            onMessage={setMessage}
          />
        ))}
      </div>
      <div className="no-print">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-muted">Add a situation</span>
          <select
            className={controlClass}
            value=""
            onChange={(event) => {
              if (event.target.value) state.addBlock(sheet.id, event.target.value as SituationId);
            }}
          >
            <option value="">Choose…</option>
            {SITUATIONS.map((situation) => (
              <option key={situation.id} value={situation.id}>
                {situation.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

function BlockCard({
  block,
  index,
  count,
  side,
  sheetId,
  plays,
  looks,
  onMessage,
}: {
  block: SheetBlock;
  index: number;
  count: number;
  side: Perspective;
  sheetId: string;
  plays: ReturnType<typeof visiblePlays>;
  looks: ReturnType<typeof visibleLooks>;
  onMessage: (message: string) => void;
}) {
  const state = useSnap();
  const [replaceArmed, setReplaceArmed] = useState(false);
  const expectedOptions = side === "offense" ? looks : plays;
  const callOptions = side === "offense" ? plays.filter((play) => play.side === "offense" || block.situation === "kickoff" || block.situation === "punt") : looks;

  const rateOf = (callId: string) => {
    const expected = block.expectedId;
    if (side === "offense") {
      const play = state.plays.find((item) => item.id === callId);
      const look = state.looks.find((item) => item.id === expected) ?? looks[0];
      if (!play || !look) return null;
      return evaluate({
        play,
        look,
        gameType: state.gameType,
        perspective: "offense",
        context: { ...state.context, situation: block.situation },
        players: state.players,
        assignments: state.assignments,
      }).forUs;
    }
    const look = state.looks.find((item) => item.id === callId);
    const play = state.plays.find((item) => item.id === expected) ?? plays[0];
    if (!play || !look) return null;
    return evaluate({
      play,
      look,
      gameType: state.gameType,
      perspective: "defense",
      context: { ...state.context, situation: block.situation },
      players: state.players,
      assignments: state.assignments,
    }).forUs;
  };

  return (
    <Panel className="print-break">
      <div className="grid gap-3 md:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-muted">Situation label</span>
          <input
            className={controlClass}
            value={block.label}
            onChange={(event) => state.updateBlock(sheetId, block.id, { label: event.target.value })}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-muted">Down and distance</span>
          <select
            className={controlClass}
            value={block.situation}
            onChange={(event) => {
              const situation = event.target.value as SituationId;
              const patch: { situation: SituationId; label?: string } = { situation };
              if (block.label === situationLabel(block.situation)) patch.label = situationLabel(situation);
              state.updateBlock(sheetId, block.id, patch);
            }}
          >
            {SITUATIONS.map((situation) => (
              <option key={situation.id} value={situation.id}>
                {situation.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm md:col-span-2">
          <span className="mb-1 block font-medium text-muted">{side === "offense" ? "Expected look" : "Expected offense"}</span>
          <select
            className={controlClass}
            value={block.expectedId ?? ""}
            onChange={(event) => state.updateBlock(sheetId, block.id, { expectedId: event.target.value || null })}
          >
            <option value="">Use current selection when pulling</option>
            {expectedOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="no-print mt-3 flex flex-wrap gap-2">
        <Button
          variant="primary"
          onClick={() => {
            if (block.entries.length && !replaceArmed) {
              setReplaceArmed(true);
              return;
            }
            onMessage(state.pullBest(sheetId, block.id));
            setReplaceArmed(false);
          }}
        >
          {replaceArmed ? "Replace with best 4" : "Pull best 4"}
        </Button>
        <Button variant="secondary" onClick={() => state.sortBlock(sheetId, block.id)}>
          Sort by rate
        </Button>
        <Button variant="ghost" aria-label="Move situation up" disabled={index === 0} onClick={() => state.moveBlock(sheetId, block.id, -1)}>
          <ChevronUp className="size-4" aria-hidden="true" />
        </Button>
        <Button variant="ghost" aria-label="Move situation down" disabled={index === count - 1} onClick={() => state.moveBlock(sheetId, block.id, 1)}>
          <ChevronDown className="size-4" aria-hidden="true" />
        </Button>
        <Button variant="danger" onClick={() => state.removeBlock(sheetId, block.id)}>
          Remove
        </Button>
      </div>
      <ol className="mt-4 divide-y divide-line">
        {block.entries.map((entry, entryIndex) => {
          const call = side === "offense" ? state.plays.find((item) => item.id === entry.callId) : state.looks.find((item) => item.id === entry.callId);
          const rate = rateOf(entry.callId);
          return (
            <li key={entry.id} className="flex flex-wrap items-start gap-2 py-3">
              <span className="w-6 pt-2 font-display text-lg tabular-nums text-muted">{entryIndex + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium">{call ? call.name : "Removed from library"}</p>
                  <p className="font-display text-xl tabular-nums">{rate == null ? "—" : `${rate}%`}</p>
                </div>
                {call && "concept" in call ? <p className="text-xs text-muted">{conceptById(call.concept).label}</p> : null}
                <input
                  className="mt-2 h-11 w-full rounded-lg border border-line bg-paper px-3 text-sm"
                  placeholder="Note — check, hot, motion"
                  value={entry.note}
                  onChange={(event) => state.updateEntryNote(sheetId, block.id, entry.id, event.target.value)}
                  aria-label={`Note for ${call?.name ?? "call"}`}
                />
              </div>
              <div className="no-print flex gap-1">
                <Button variant="ghost" aria-label="Move call up" disabled={entryIndex === 0} onClick={() => state.moveEntry(sheetId, block.id, entry.id, -1)}>
                  <ChevronUp className="size-4" />
                </Button>
                <Button variant="ghost" aria-label="Move call down" disabled={entryIndex === block.entries.length - 1} onClick={() => state.moveEntry(sheetId, block.id, entry.id, 1)}>
                  <ChevronDown className="size-4" />
                </Button>
                <Button variant="ghost" aria-label="Remove call" onClick={() => state.removeEntry(sheetId, block.id, entry.id)}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
      {!block.entries.length ? <p className="py-3 text-sm text-muted">No calls yet. Pull the best four or add one.</p> : null}
      <label className="no-print mt-2 block text-sm">
        <span className="sr-only">Add a call</span>
        <select
          className={controlClass}
          value=""
          onChange={(event) => {
            if (event.target.value) state.addEntry(sheetId, block.id, event.target.value);
          }}
        >
          <option value="">Add a call…</option>
          {callOptions.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
    </Panel>
  );
}
