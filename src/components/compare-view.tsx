import { useMemo, useState, type ReactNode } from "react";
import { conceptById, coverageById } from "@/lib/catalog";
import { evaluate, formatSigned, rateWord } from "@/lib/engine";
import { useSnap, visibleLooks, visiblePlays } from "@/lib/store";
import type { Look, Play, Result } from "@/lib/types";
import { Badge, Button, Panel } from "@/components/ui";

function searchHit(query: string, parts: string[]): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return parts.some((part) => part.toLowerCase().includes(q));
}

export function CompareView() {
  const state = useSnap();
  const [playQuery, setPlayQuery] = useState("");
  const [lookQuery, setLookQuery] = useState("");
  const [message, setMessage] = useState("");
  const plays = visiblePlays(state);
  const looks = visibleLooks(state);
  const play =
    plays.find((item) => item.id === state.selectedPlayId) ??
    plays.find((item) => item.side === "offense") ??
    plays[0];
  const look = looks.find((item) => item.id === state.selectedLookId) ?? looks.find((item) => item.league === state.gameType) ?? looks[0];

  const scoredPlays = useMemo(() => {
    if (!look) return [];
    return plays.map((item) => ({
      play: item,
      result: evaluate({
        play: item,
        look,
        gameType: state.gameType,
        perspective: state.mode,
        context: state.context,
        players: state.players,
        assignments: state.assignments,
      }),
    }));
  }, [plays, look, state.gameType, state.mode, state.context, state.players, state.assignments]);

  const scoredLooks = useMemo(() => {
    if (!play) return [];
    return looks.map((item) => ({
      look: item,
      result: evaluate({
        play,
        look: item,
        gameType: state.gameType,
        perspective: state.mode,
        context: state.context,
        players: state.players,
        assignments: state.assignments,
      }),
    }));
  }, [looks, play, state.gameType, state.mode, state.context, state.players, state.assignments]);

  const current = play && look ? scoredPlays.find((row) => row.play.id === play.id)?.result : undefined;
  const offenseCalls = scoredPlays.filter((row) => row.play.side === "offense");
  const specialCalls = scoredPlays.filter((row) => row.play.side === "special");

  if (!play || !look || !current) {
    return (
      <Panel>
        <h2 className="font-display text-2xl">No calls in this install</h2>
        <p className="mt-2 text-sm text-muted">Switch Tackle or Flag, or add a play and a look in the library.</p>
      </Panel>
    );
  }

  const callHeading = state.mode === "offense" ? "Our plays" : "Expected offense";
  const lookHeading = state.mode === "offense" ? "Their look" : "Our calls";

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <CallList
        className="order-2 lg:order-1"
        title={callHeading}
        query={playQuery}
        onQuery={setPlayQuery}
        placeholder="Search plays"
      >
        <Group
          rows={offenseCalls.filter((row) => searchHit(playQuery, [row.play.name, row.play.formation, conceptById(row.play.concept).label]))}
          selectedId={play.id}
          onSelect={state.selectPlay}
          nameOf={(row) => row.play.name}
          metaOf={(row) => `${row.play.formation} \u00b7 ${conceptById(row.play.concept).label}`}
          idOf={(row) => row.play.id}
        />
        <Group
          label="Special teams"
          rows={specialCalls.filter((row) => searchHit(playQuery, [row.play.name, conceptById(row.play.concept).label]))}
          selectedId={play.id}
          onSelect={state.selectPlay}
          nameOf={(row) => row.play.name}
          metaOf={(row) => conceptById(row.play.concept).label}
          idOf={(row) => row.play.id}
        />
      </CallList>

      <div className="order-1 lg:order-2">
        <ResultCard
          play={play}
          look={look}
          result={current}
          mode={state.mode}
          message={message}
          onAdd={() => {
            const id = state.mode === "offense" ? play.id : look.id;
            setMessage(state.addToSheet(id, state.mode));
          }}
        />
      </div>

      <CallList
        className="order-3"
        title={lookHeading}
        query={lookQuery}
        onQuery={setLookQuery}
        placeholder="Search looks"
      >
        <Group
          rows={scoredLooks.filter((row) =>
            searchHit(lookQuery, [row.look.name, row.look.front, coverageById(row.look.coverage).label]),
          )}
          selectedId={look.id}
          onSelect={state.selectLook}
          nameOf={(row) => row.look.name}
          metaOf={(row) => `${row.look.front} \u00b7 ${coverageById(row.look.coverage).label}`}
          idOf={(row) => row.look.id}
        />
      </CallList>
    </div>
  );
}

function CallList({
  title,
  query,
  onQuery,
  placeholder,
  className,
  children,
}: {
  title: string;
  query: string;
  onQuery: (value: string) => void;
  placeholder: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Panel className={className}>
      <h2 className="font-display text-xl tracking-tight">{title}</h2>
      <input
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="mt-3 h-11 w-full rounded-lg border border-line bg-paper px-3 text-sm"
      />
      <div className="mt-3 max-h-[70vh] space-y-3 overflow-auto">{children}</div>
    </Panel>
  );
}

function Group<T extends { result: Result }>({
  label,
  rows,
  selectedId,
  onSelect,
  nameOf,
  metaOf,
  idOf,
}: {
  label?: string;
  rows: T[];
  selectedId: string;
  onSelect: (id: string) => void;
  nameOf: (row: T) => string;
  metaOf: (row: T) => string;
  idOf: (row: T) => string;
}) {
  if (!rows.length) return null;
  return (
    <div>
      {label ? <p className="mb-1 text-xs font-medium text-faint">{label}</p> : null}
      <ul className="space-y-1">
        {rows.map((row) => {
          const id = idOf(row);
          const selected = id === selectedId;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onSelect(id)}
                aria-pressed={selected}
                className={
                  selected
                    ? "w-full rounded-lg border border-accent bg-accent-soft px-3 py-2 text-left"
                    : "w-full rounded-lg border border-transparent px-3 py-2 text-left hover:bg-paper"
                }
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{nameOf(row)}</span>
                  <span className="font-display text-lg tabular-nums">{row.result.forUs}%</span>
                </span>
                <span className="block text-sm text-muted">{metaOf(row)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ResultCard({
  play,
  look,
  result,
  mode,
  message,
  onAdd,
}: {
  play: Play;
  look: Look;
  result: Result;
  mode: "offense" | "defense";
  message: string;
  onAdd: () => void;
}) {
  const read = result.forUs >= 60 ? "Lean in" : result.forUs >= 48 ? "Even call" : "Caution";
  return (
    <section className="rounded-3xl bg-field p-4 text-onfield">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-onfield/75">Estimated {rateWord(mode)}</p>
        <Badge confidence={result.confidence} />
      </div>
      <p className="mt-2 font-display text-6xl leading-none tabular-nums">{result.forUs}%</p>
      <p className="mt-2 text-sm text-onfield/80">{read}</p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-onfield/15">
        <div className="h-2 rounded-full bg-onfield" style={{ width: `${result.forUs}%` }} />
      </div>
      <p className="mt-4 text-sm leading-snug">
        <span className="font-medium">{play.name}</span>
        <span className="text-onfield/70"> vs </span>
        <span className="font-medium">{look.name}</span>
      </p>
      <p className="mt-1 text-sm text-onfield/70">{result.confidenceReason}</p>
      <ul className="mt-4 border-t border-onfield/15">
        {result.parts.map((part) => (
          <li key={part.label} className="flex items-baseline justify-between gap-3 border-b border-onfield/10 py-1.5 text-sm">
            <span className="text-onfield/75">{part.label}</span>
            <span className="font-medium tabular-nums">{part.role === "base" ? part.amount : formatSigned(part.amount)}</span>
          </li>
        ))}
        <li className="flex items-baseline justify-between py-2 text-sm font-semibold">
          <span>For us</span>
          <span className="tabular-nums">{result.forUs}%</span>
        </li>
      </ul>
      {result.motionNote ? <p className="mt-3 text-sm leading-snug text-onfield/85">{result.motionNote}</p> : null}
      {result.matchupNote ? <p className="mt-3 text-sm leading-snug text-onfield/85">{result.matchupNote}</p> : null}
      {result.motionHint ? <p className="mt-3 text-sm leading-snug text-onfield/70">{result.motionHint}</p> : null}
      <Button variant="primary" className="mt-4 w-full" onClick={onAdd}>
        Add to call sheet
      </Button>
      {message ? <p className="mt-2 text-sm text-onfield/80">{message}</p> : null}
      <p className="mt-3 text-xs leading-snug text-onfield/60">
        Planning aid from a scheme chart plus your settings. Not a prediction.
      </p>
    </section>
  );
}
