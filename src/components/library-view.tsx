import { useRef, useState, type ReactNode } from "react";
import { Download, Upload } from "lucide-react";
import {
  CONCEPTS,
  COVERAGES,
  PRESSURES,
  SITUATIONS,
  conceptById,
  coverageById,
  pressureLabel,
  sideOf,
  situationLabel,
} from "@/lib/catalog";
import {
  LOOK_TEMPLATE,
  PLAY_TEMPLATE,
  PLAYER_TEMPLATE,
  looksFromRows,
  looksToCsv,
  playersFromRows,
  playersToCsv,
  playsFromRows,
  playsToCsv,
  rowsFromFile,
  parseCsv,
} from "@/lib/csv";
import { downloadText } from "@/lib/download";
import { uid } from "@/lib/id";
import { useSnap } from "@/lib/store";
import type { ConceptId, CoverageId, League, Look, Play, Pressure, SituationId } from "@/lib/types";
import { Button, Notice, Panel, controlClass } from "@/components/ui";

type Kind = "plays" | "looks" | "players";

export function LibraryView() {
  const state = useSnap();
  const [showAll, setShowAll] = useState(false);
  const [editingPlay, setEditingPlay] = useState<Play | null>(null);
  const [editingLook, setEditingLook] = useState<Look | null>(null);
  const [message, setMessage] = useState("");
  const [kind, setKind] = useState<Kind>("plays");
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const plays = showAll ? state.plays : state.plays.filter((play) => play.league === "both" || play.league === state.gameType);
  const looks = showAll ? state.looks : state.looks.filter((look) => look.league === "both" || look.league === state.gameType);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-2xl tracking-tight">Library</h2>
        <p className="max-w-2xl text-sm text-muted">
          Your names, not ours. Leave the base rate blank to use the scheme chart. Enter a number when you trust your own film more.
        </p>
      </div>
      {message ? <Notice>{message}</Notice> : null}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />
        Show tackle and flag installs together
      </label>

      {editingPlay ? (
        <PlayForm
          play={editingPlay}
          onChange={setEditingPlay}
          onCancel={() => setEditingPlay(null)}
          onSave={() => {
            const next = { ...editingPlay, side: sideOf(editingPlay.concept), name: editingPlay.name.trim() };
            if (!next.name) return;
            if (state.plays.some((play) => play.id === next.id)) state.updatePlay(next.id, next);
            else state.addPlay(next);
            setEditingPlay(null);
            setMessage(`Saved ${next.name}.`);
          }}
        />
      ) : null}
      {editingLook ? (
        <LookForm
          look={editingLook}
          onChange={setEditingLook}
          onCancel={() => setEditingLook(null)}
          onSave={() => {
            const next = { ...editingLook, name: editingLook.name.trim() };
            if (!next.name) return;
            if (state.looks.some((look) => look.id === next.id)) state.updateLook(next.id, next);
            else state.addLook(next);
            setEditingLook(null);
            setMessage(`Saved ${next.name}.`);
          }}
        />
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          onClick={() => {
            setEditingLook(null);
            setEditingPlay(blankPlay());
          }}
        >
          New play
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setEditingPlay(null);
            setEditingLook(blankLook());
          }}
        >
          New defensive look
        </Button>
      </div>

      <Section title="Plays">
        {plays.map((play) => (
          <Row
            key={play.id}
            title={play.name}
            meta={`${conceptById(play.concept).label} · ${play.formation || "No formation"} · ${play.league === "flag" ? "Flag" : play.league === "hs" ? "Tackle" : "Both"}${play.baseOverride != null ? ` · base ${play.baseOverride}` : ""}`}
            onEdit={() => {
              setEditingLook(null);
              setEditingPlay(play);
            }}
            onCopy={() => state.duplicatePlay(play.id)}
            onDelete={() => state.removePlay(play.id)}
          />
        ))}
      </Section>
      <Section title="Defensive looks">
        {looks.map((look) => (
          <Row
            key={look.id}
            title={look.name}
            meta={`${coverageById(look.coverage).label} · ${look.front} · ${pressureLabel(look.pressure)}`}
            onEdit={() => {
              setEditingPlay(null);
              setEditingLook(look);
            }}
            onCopy={() => state.duplicateLook(look.id)}
            onDelete={() => state.removeLook(look.id)}
          />
        ))}
      </Section>

      <Panel>
        <h3 className="font-display text-xl">Spreadsheet</h3>
        <p className="mt-1 text-sm text-muted">
          CSV or Excel. First row is headers. Plays need name and concept. Looks need name and coverage. Players need name and position. Add height, weight, bench, squat, clean, shuttle, and ten when you have them. Team is us or opponent. Matching names update instead of duplicating.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <label className="text-sm">
            <span className="mb-1 block font-medium text-muted">Import as</span>
            <select className={controlClass} value={kind} onChange={(event) => setKind(event.target.value as Kind)}>
              <option value="plays">Plays</option>
              <option value="looks">Defensive looks</option>
              <option value="players">Players</option>
            </select>
          </label>
          <Button variant="secondary" className="self-end" onClick={() => fileRef.current?.click()}>
            <Upload className="size-4" aria-hidden="true" />
            Choose file
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv"
            className="sr-only"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              try {
                const rows = await rowsFromFile(file);
                applyRows(kind, rows, state, setMessage);
              } catch {
                setMessage("Couldn't read that file. Save it as CSV and try again.");
              }
            }}
          />
        </div>
        <PasteBox
          onImport={(text) => {
            applyRows(kind, parseCsv(text), state, setMessage);
          }}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => downloadText("snap-edge-plays.csv", playsToCsv(state.plays))}>
            <Download className="size-4" /> Export plays
          </Button>
          <Button variant="ghost" onClick={() => downloadText("snap-edge-looks.csv", looksToCsv(state.looks))}>
            <Download className="size-4" /> Export looks
          </Button>
          <Button variant="ghost" onClick={() => downloadText("snap-edge-players.csv", playersToCsv(state.players))}>
            <Download className="size-4" /> Export roster
          </Button>
          <Button variant="ghost" onClick={() => downloadText(kind === "plays" ? "plays-template.csv" : kind === "looks" ? "looks-template.csv" : "players-template.csv", kind === "plays" ? PLAY_TEMPLATE : kind === "looks" ? LOOK_TEMPLATE : PLAYER_TEMPLATE)}>
            Download template
          </Button>
        </div>
      </Panel>

      <div className="no-print">
        {confirmReset ? (
          <Button
            variant="danger"
            onClick={() => {
              state.resetSample();
              setConfirmReset(false);
              setMessage("Sample install restored.");
            }}
          >
            Confirm restore — replaces plays, looks, roster, and sheets
          </Button>
        ) : (
          <Button variant="danger" onClick={() => setConfirmReset(true)}>
            Restore sample install
          </Button>
        )}
      </div>
    </div>
  );
}

function applyRows(kind: Kind, rows: ReturnType<typeof parseCsv>, state: ReturnType<typeof useSnap.getState>, setMessage: (value: string) => void) {
  if (kind === "plays") {
    const { plays, skipped } = playsFromRows(rows);
    state.upsertPlays(plays);
    setMessage(summary("plays", plays.length, skipped));
  } else if (kind === "looks") {
    const { looks, skipped } = looksFromRows(rows);
    state.upsertLooks(looks);
    setMessage(summary("looks", looks.length, skipped));
  } else {
    const { players, skipped } = playersFromRows(rows);
    state.upsertPlayers(players);
    setMessage(summary("players", players.length, skipped));
  }
}

function summary(label: string, count: number, skipped: string[]): string {
  const head = `Imported ${count} ${label}.`;
  if (!skipped.length) return head;
  return `${head} Skipped ${skipped.length}: ${skipped.slice(0, 3).join(" ")}`;
}

function PasteBox({ onImport }: { onImport: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <details className="mt-3">
      <summary className="min-h-11 cursor-pointer text-sm font-medium">Or paste CSV</summary>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="mt-2 min-h-28 w-full rounded-lg border border-line bg-paper p-3 text-sm"
        placeholder="name,concept,formation,personnel,situations,motion,base,notes,league"
      />
      <Button variant="secondary" className="mt-2" onClick={() => onImport(text)}>
        Import pasted rows
      </Button>
    </details>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 font-display text-xl">{title}</h3>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Row({ title, meta, onEdit, onCopy, onDelete }: { title: string; meta: string; onEdit: () => void; onCopy: () => void; onDelete: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-card px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted">{meta}</p>
      </div>
      <Button variant="ghost" onClick={onEdit}>Edit</Button>
      <Button variant="ghost" onClick={onCopy}>Copy</Button>
      <Button
        variant="danger"
        onClick={() => {
          if (!armed) {
            setArmed(true);
            return;
          }
          onDelete();
        }}
      >
        {armed ? "Confirm" : "Delete"}
      </Button>
    </div>
  );
}

function blankPlay(): Play {
  return {
    id: uid(),
    name: "",
    side: "offense",
    concept: "izone",
    formation: "",
    personnel: "11",
    situations: [],
    motionName: "",
    baseOverride: null,
    notes: "",
    league: "hs",
  };
}

function blankLook(): Look {
  return {
    id: uid(),
    name: "",
    coverage: "c3",
    front: "4-3",
    pressure: "none",
    situations: [],
    notes: "",
    league: "hs",
  };
}

function PlayForm({ play, onChange, onSave, onCancel }: { play: Play; onChange: (play: Play) => void; onSave: () => void; onCancel: () => void }) {
  return (
    <Panel>
      <h3 className="font-display text-xl">{play.name ? "Edit play" : "New play"}</h3>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Text label="Name" value={play.name} onChange={(name) => onChange({ ...play, name })} />
        <Select label="Concept" value={play.concept} onChange={(concept) => onChange({ ...play, concept: concept as ConceptId })} options={CONCEPTS.map((item) => ({ value: item.id, label: item.label }))} />
        <Text label="Formation" value={play.formation} onChange={(formation) => onChange({ ...play, formation })} />
        <Text label="Personnel" value={play.personnel} onChange={(personnel) => onChange({ ...play, personnel })} />
        <Text label="Motion name" value={play.motionName} onChange={(motionName) => onChange({ ...play, motionName })} />
        <Text
          label="Base success (blank = scheme)"
          value={play.baseOverride == null ? "" : String(play.baseOverride)}
          onChange={(value) => {
            if (!value.trim()) onChange({ ...play, baseOverride: null });
            else {
              const num = Number(value);
              if (Number.isFinite(num)) onChange({ ...play, baseOverride: Math.max(1, Math.min(99, Math.round(num))) });
            }
          }}
        />
        <Select
          label="League"
          value={play.league}
          onChange={(league) => onChange({ ...play, league: league as League })}
          options={[
            { value: "hs", label: "Tackle" },
            { value: "flag", label: "Flag" },
            { value: "both", label: "Both" },
          ]}
        />
      </div>
      <Tags selected={play.situations} onChange={(situations) => onChange({ ...play, situations })} />
      <label className="mt-3 block text-sm">
        <span className="mb-1 block font-medium text-muted">Notes</span>
        <textarea className="min-h-20 w-full rounded-lg border border-line bg-paper p-3" value={play.notes} onChange={(event) => onChange({ ...play, notes: event.target.value })} />
      </label>
      <div className="mt-3 flex gap-2">
        <Button variant="primary" onClick={onSave}>Save play</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </Panel>
  );
}

function LookForm({ look, onChange, onSave, onCancel }: { look: Look; onChange: (look: Look) => void; onSave: () => void; onCancel: () => void }) {
  return (
    <Panel>
      <h3 className="font-display text-xl">{look.name ? "Edit look" : "New look"}</h3>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Text label="Name" value={look.name} onChange={(name) => onChange({ ...look, name })} />
        <Select label="Coverage" value={look.coverage} onChange={(coverage) => onChange({ ...look, coverage: coverage as CoverageId })} options={COVERAGES.map((item) => ({ value: item.id, label: item.label }))} />
        <Text label="Front" value={look.front} onChange={(front) => onChange({ ...look, front })} />
        <Select label="Pressure" value={look.pressure} onChange={(pressure) => onChange({ ...look, pressure: pressure as Pressure })} options={PRESSURES.map((item) => ({ value: item.id, label: item.label }))} />
        <Select
          label="League"
          value={look.league}
          onChange={(league) => onChange({ ...look, league: league as League })}
          options={[
            { value: "hs", label: "Tackle" },
            { value: "flag", label: "Flag" },
            { value: "both", label: "Both" },
          ]}
        />
      </div>
      <Tags selected={look.situations} onChange={(situations) => onChange({ ...look, situations })} />
      <label className="mt-3 block text-sm">
        <span className="mb-1 block font-medium text-muted">Notes</span>
        <textarea className="min-h-20 w-full rounded-lg border border-line bg-paper p-3" value={look.notes} onChange={(event) => onChange({ ...look, notes: event.target.value })} />
      </label>
      <div className="mt-3 flex gap-2">
        <Button variant="primary" onClick={onSave}>Save look</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </Panel>
  );
}

function Text({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-sm">
      <span className="mb-1 block font-medium text-muted">{label}</span>
      <input className={controlClass} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="text-sm">
      <span className="mb-1 block font-medium text-muted">{label}</span>
      <select className={controlClass} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Tags({ selected, onChange }: { selected: SituationId[]; onChange: (ids: SituationId[]) => void }) {
  return (
    <fieldset className="mt-3">
      <legend className="mb-2 text-sm font-medium text-muted">Situations</legend>
      <div className="flex flex-wrap gap-2">
        {SITUATIONS.map((situation) => {
          const on = selected.includes(situation.id);
          return (
            <button
              key={situation.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? selected.filter((id) => id !== situation.id) : [...selected, situation.id])}
              className={on ? "min-h-11 rounded-lg bg-accent-soft px-3 text-sm font-medium text-accent" : "min-h-11 rounded-lg border border-line px-3 text-sm text-muted"}
            >
              {situationLabel(situation.id)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
