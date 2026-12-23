import { useMemo, useState } from "react";
import { lookKey, oppLookKey, oppPlayKey, playKey, playerFits, sideForPosition, slotsForConcept, slotsForLook } from "@/lib/catalog";
import { evaluate, formatHeight, formatSigned, parseHeight, suggest } from "@/lib/engine";
import { useSnap, visibleLooks, visiblePlays } from "@/lib/store";
import type { Player, Position } from "@/lib/types";
import { Button, Panel, Segmented, controlClass } from "@/components/ui";
import { uid } from "@/lib/id";

export function PersonnelView() {
  const state = useSnap();
  const plays = visiblePlays(state);
  const looks = visibleLooks(state);
  const play = plays.find((item) => item.id === state.selectedPlayId) ?? plays[0];
  const look = looks.find((item) => item.id === state.selectedLookId) ?? looks[0];
  const offense = state.mode === "offense";
  const ownerKey = offense && play ? playKey(play.id) : look ? lookKey(look.id) : "";
  const theirKey = offense && look ? oppLookKey(look.id) : play ? oppPlayKey(play.id) : "";
  const slots = offense && play ? slotsForConcept(play.concept) : slotsForLook();
  const theirSlots = offense && look ? slotsForLook() : play ? slotsForConcept(play.concept) : [];
  const assignment = state.assignments[ownerKey] ?? {};
  const theirAssignment = state.assignments[theirKey] ?? {};

  const result = useMemo(() => {
    if (!play || !look) return null;
    return evaluate({
      play,
      look,
      gameType: state.gameType,
      perspective: state.mode,
      context: state.context,
      players: state.players,
      assignments: state.assignments,
    });
  }, [play, look, state.gameType, state.mode, state.context, state.players, state.assignments]);

  const ideas = useMemo(() => {
    if (!play || !look) return [];
    return suggest({
      play,
      look,
      gameType: state.gameType,
      perspective: state.mode,
      context: state.context,
      players: state.players,
      assignments: state.assignments,
    });
  }, [play, look, state.gameType, state.mode, state.context, state.players, state.assignments]);

  if (!play || !look || !result) {
    return <Panel><p className="text-sm text-muted">Add a play and a look before setting personnel.</p></Panel>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl tracking-tight">{offense ? "Offensive personnel" : "Defensive personnel"}</h2>
          <p className="max-w-xl text-sm text-muted">
            {offense
              ? "Your players on this play, matched one-on-one with their personnel on the look."
              : "Your defenders on this call, matched one-on-one with their offensive personnel."}
          </p>
        </div>
        <p className="font-display text-4xl tabular-nums">{result.forUs}%</p>
      </div>

      <Panel>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-muted">{offense ? "Play" : "Our call"}</span>
          <select
            className={controlClass}
            value={offense ? play.id : look.id}
            onChange={(event) => (offense ? state.selectPlay(event.target.value) : state.selectLook(event.target.value))}
          >
            {(offense ? plays : looks).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-3 text-sm text-muted">
          Against {offense ? look.name : play.name}. A 6'0" 270 tackle on a 6'2" 200 end helps the run. The end's 10-yard and shuttle decide the pass.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => state.autoFillOwner(ownerKey, offense ? "play" : "look")}>
            Auto-fill best available
          </Button>
          <Button variant="secondary" onClick={() => state.clearOwner(ownerKey)}>
            Clear group
          </Button>
        </div>
      </Panel>

      <Panel>
        <h3 className="font-display text-xl">Better fits</h3>
        {ideas.length ? (
          <ul className="mt-3 space-y-2">
            {ideas.map((idea) => (
              <li key={`${idea.slotKey}-${idea.playerId}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-paper px-3 py-2">
                <p className="text-sm">
                  <span className="font-medium">{idea.playerName}</span>
                  <span className="text-muted"> ({idea.rating}) at {idea.slotLabel}</span>
                  <span className="ml-2 font-medium tabular-nums text-accent">{formatSigned(idea.delta)}%</span>
                </p>
                <Button variant="secondary" onClick={() => state.setAssignment(ownerKey, idea.slotKey, idea.playerId)}>
                  Use
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">This group is the best fit on the roster against the current look.</p>
        )}
      </Panel>

      <Panel>
        <h3 className="font-display text-xl">One-on-ones</h3>
        {result.duels.length ? (
          <ul className="mt-3 space-y-2">
            {result.duels.map((duel) => (
              <li key={duel.label} className="rounded-lg bg-paper px-3 py-2">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-medium">{duel.label}</p>
                  <p className="font-display text-xl tabular-nums text-accent">{formatSigned(duel.points)}</p>
                </div>
                <p className="text-sm text-muted">
                  {duel.offName}
                  {duel.offBody ? ` (${duel.offBody})` : ""} vs {duel.defName}
                  {duel.defBody ? ` (${duel.defBody})` : ""}
                </p>
                {duel.detail ? <p className="mt-1 text-sm">{duel.detail}.</p> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">
            Assign a left tackle and their end, then add height and weight. Blank testing numbers are ignored, not treated as zero.
          </p>
        )}
      </Panel>

      <Panel>
        <h3 className="font-display text-xl">Our alignment</h3>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {slots.map((slot) => (
            <SlotSelect
              key={slot.key}
              label={slot.label}
              value={assignment[slot.key] ?? ""}
              players={state.players.filter((player) => (player.club ?? "us") === "us" && (playerFits(player, slot.pos) || assignment[slot.key] === player.id))}
              onChange={(playerId) => state.setAssignment(ownerKey, slot.key, playerId)}
            />
          ))}
        </div>
      </Panel>

      <Panel>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-display text-xl">Their personnel</h3>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => state.autoFillOwner(theirKey, offense ? "look" : "play")}>
              Auto-fill their group
            </Button>
            <Button variant="secondary" onClick={() => state.clearOwner(theirKey)}>
              Clear
            </Button>
          </div>
        </div>
        <p className="mt-2 text-sm text-muted">Only players marked Opponent. These are the bodies your call is actually facing.</p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {theirSlots.map((slot) => (
            <SlotSelect
              key={slot.key}
              label={slot.label}
              value={theirAssignment[slot.key] ?? ""}
              players={state.players.filter((player) => player.club === "opp" && (playerFits(player, slot.pos) || theirAssignment[slot.key] === player.id))}
              onChange={(playerId) => state.setAssignment(theirKey, slot.key, playerId)}
            />
          ))}
        </div>
      </Panel>

      <Roster />
    </div>
  );
}

function Roster() {
  const players = useSnap((s) => s.players);
  const updatePlayer = useSnap((s) => s.updatePlayer);
  const addPlayer = useSnap((s) => s.addPlayer);
  const removePlayer = useSnap((s) => s.removePlayer);
  const opponent = useSnap((s) => s.context.opponent);
  const [club, setClub] = useState<"us" | "opp">("us");
  const shown = players.filter((player) => (player.club ?? "us") === club);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-xl">Roster</h3>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Roster side"
            value={club}
            onChange={setClub}
            options={[
              { value: "us", label: "Ours" },
              { value: "opp", label: opponent ? opponent : "Opponent" },
            ]}
          />
          <Button
            variant="secondary"
            onClick={() =>
              addPlayer({
                id: uid(),
                name: "New player",
                number: "",
                pos: club === "opp" ? "DL" : "WR",
                side: club === "opp" ? "defense" : "offense",
                club,
                rating: 75,
                yards: 0,
                tackles: 0,
                catches: 0,
                sacks: 0,
                height: null,
                weight: null,
                bench: null,
                squat: null,
                clean: null,
                shuttle: null,
                ten: null,
              })
            }
          >
            Add player
          </Button>
        </div>
      </div>
      <ul className="grid gap-3 md:grid-cols-2">
        {shown.map((player) => (
          <li key={player.id}>
            <PlayerCard player={player} onChange={(patch) => updatePlayer(player.id, patch)} onRemove={() => removePlayer(player.id)} />
          </li>
        ))}
      </ul>
      {!shown.length ? <p className="text-sm text-muted">No players on this side yet.</p> : null}
    </div>
  );
}

function PlayerCard({
  player,
  onChange,
  onRemove,
}: {
  player: Player;
  onChange: (patch: Partial<Omit<Player, "id">>) => void;
  onRemove: () => void;
}) {
  const defensive = player.side === "defense";
  return (
    <Panel className="h-full">
      <div className="grid grid-cols-[1fr_72px] gap-2">
        <input className={controlClass} aria-label="Player name" value={player.name} onChange={(event) => onChange({ name: event.target.value })} />
        <input className={controlClass} aria-label="Number" value={player.number} onChange={(event) => onChange({ number: event.target.value })} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <select
          className={controlClass}
          aria-label="Position"
          value={player.pos}
          onChange={(event) => {
            const pos = event.target.value as Position;
            onChange({ pos, side: sideForPosition(pos) });
          }}
        >
          {["QB", "RB", "WR", "TE", "OL", "DL", "LB", "CB", "S", "K", "P", "RET"].map((pos) => (
            <option key={pos} value={pos}>
              {pos}
            </option>
          ))}
        </select>
        <input
          className={controlClass}
          aria-label="Rating"
          type="number"
          min={1}
          max={99}
          value={player.rating}
          onChange={(event) => onChange({ rating: clampRating(event.target.value) })}
        />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <HeightField inches={player.height} onChange={(height) => onChange({ height })} />
        <Opt label="Weight" value={player.weight} onChange={(weight) => onChange({ weight })} />
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <Opt label="Bench" value={player.bench} onChange={(bench) => onChange({ bench })} />
        <Opt label="Squat" value={player.squat} onChange={(squat) => onChange({ squat })} />
        <Opt label="Clean" value={player.clean} onChange={(clean) => onChange({ clean })} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Opt label="Shuttle" value={player.shuttle} step="0.01" onChange={(shuttle) => onChange({ shuttle })} />
        <Opt label="10-yard" value={player.ten} step="0.01" onChange={(ten) => onChange({ ten })} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {defensive ? (
          <>
            <Stat label="Tackles" value={player.tackles} onChange={(tackles) => onChange({ tackles })} />
            <Stat label="Sacks" value={player.sacks} onChange={(sacks) => onChange({ sacks })} />
          </>
        ) : (
          <>
            <Stat label="Yards" value={player.yards} onChange={(yards) => onChange({ yards })} />
            <Stat label="Catches" value={player.catches} onChange={(catches) => onChange({ catches })} />
          </>
        )}
      </div>
      <Button variant="danger" className="mt-3" onClick={onRemove}>
        Remove
      </Button>
    </Panel>
  );
}

function SlotSelect({
  label,
  value,
  players,
  onChange,
}: {
  label: string;
  value: string;
  players: Player[];
  onChange: (playerId: string | null) => void;
}) {
  return (
    <label className="text-sm">
      <span className="mb-1 block font-medium text-muted">{label}</span>
      <select className={controlClass} value={value} onChange={(event) => onChange(event.target.value || null)}>
        <option value="">Unassigned</option>
        {players.map((player) => (
          <option key={player.id} value={player.id}>
            {player.name} · {player.pos} · {player.rating}
            {player.weight ? ` · ${player.weight}` : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

function HeightField({ inches, onChange }: { inches: number | null; onChange: (value: number | null) => void }) {
  const [text, setText] = useState(formatHeight(inches));
  return (
    <label className="text-xs text-muted">
      Height
      <input
        className={controlClass}
        value={text}
        placeholder={'6\'2"'}
        aria-label="Height"
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          if (!text.trim()) {
            onChange(null);
            setText("");
            return;
          }
          const next = parseHeight(text);
          if (next == null) {
            setText(formatHeight(inches));
            return;
          }
          onChange(next);
          setText(formatHeight(next));
        }}
      />
    </label>
  );
}

function Opt({
  label,
  value,
  step = "1",
  onChange,
}: {
  label: string;
  value: number | null;
  step?: string;
  onChange: (value: number | null) => void;
}) {
  return (
    <label className="text-xs text-muted">
      {label}
      <input
        className={controlClass}
        type="number"
        step={step}
        min={0}
        aria-label={label}
        value={value ?? ""}
        onChange={(event) => {
          const raw = event.target.value;
          if (!raw.trim()) onChange(null);
          else {
            const next = Number(raw);
            onChange(Number.isFinite(next) ? next : null);
          }
        }}
      />
    </label>
  );
}

function Stat({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="text-xs text-muted">
      {label}
      <input
        className={controlClass}
        type="number"
        value={value}
        onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))}
      />
    </label>
  );
}

function clampRating(raw: string): number {
  const value = Number(raw);
  if (!Number.isFinite(value)) return 75;
  return Math.max(1, Math.min(99, Math.round(value)));
}
