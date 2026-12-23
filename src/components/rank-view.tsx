import { useMemo, useState } from "react";
import { conceptById, coverageById, playFitsSituation } from "@/lib/catalog";
import { evaluate } from "@/lib/engine";
import { useSnap, visibleLooks, visiblePlays } from "@/lib/store";
import { controlClass, Badge, Button, Notice, Panel } from "@/components/ui";
import type { ViewId } from "@/components/view";

export function RankView({ onOpen }: { onOpen: (view: ViewId) => void }) {
  const state = useSnap();
  const [taggedOnly, setTaggedOnly] = useState(false);
  const [message, setMessage] = useState("");
  const plays = visiblePlays(state);
  const looks = visibleLooks(state);
  const play = plays.find((item) => item.id === state.selectedPlayId) ?? plays[0];
  const look = looks.find((item) => item.id === state.selectedLookId) ?? looks[0];

  const rows = useMemo(() => {
    if (state.mode === "offense") {
      if (!look) return [];
      return plays
        .filter((item) => playFitsSituation(item.concept, item.side, state.context.situation))
        .filter((item) => !taggedOnly || !state.context.situation || item.situations.includes(state.context.situation))
        .map((item) => ({
          id: item.id,
          name: item.name,
          meta: `${item.formation} · ${conceptById(item.concept).label}`,
          tagged: Boolean(state.context.situation && item.situations.includes(state.context.situation)),
          result: evaluate({
            play: item,
            look,
            gameType: state.gameType,
            perspective: "offense",
            context: state.context,
            players: state.players,
            assignments: state.assignments,
          }),
        }))
        .sort((a, b) => b.result.forUs - a.result.forUs);
    }
    if (!play) return [];
    return looks
      .map((item) => ({
        id: item.id,
        name: item.name,
        meta: `${item.front} · ${coverageById(item.coverage).label}`,
        tagged: Boolean(state.context.situation && item.situations.includes(state.context.situation)),
        result: evaluate({
          play,
          look: item,
          gameType: state.gameType,
          perspective: "defense",
          context: state.context,
          players: state.players,
          assignments: state.assignments,
        }),
      }))
      .filter((item) => !taggedOnly || item.tagged || !state.context.situation)
      .sort((a, b) => b.result.forUs - a.result.forUs);
  }, [state, plays, looks, play, look, taggedOnly]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl tracking-tight">
            {state.mode === "offense" ? "Best plays" : "Best calls"}
          </h2>
          <p className="text-sm text-muted">
            {state.mode === "offense"
              ? `Ranked against ${look?.name ?? "the selected look"}.`
              : `Ranked against ${play?.name ?? "the selected formation"}.`}
          </p>
        </div>
        <label className="min-w-48 text-sm">
          <span className="mb-1 block font-medium text-muted">{state.mode === "offense" ? "Their look" : "Expected offense"}</span>
          <select
            className={controlClass}
            value={state.mode === "offense" ? (look?.id ?? "") : (play?.id ?? "")}
            onChange={(event) => (state.mode === "offense" ? state.selectLook(event.target.value) : state.selectPlay(event.target.value))}
          >
            {(state.mode === "offense" ? looks : plays).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={taggedOnly} onChange={(event) => setTaggedOnly(event.target.checked)} />
        Only calls tagged for this situation
      </label>
      {message ? <Notice>{message}</Notice> : null}
      <Panel className="p-2">
        <ol className="divide-y divide-line">
          {rows.map((row, index) => (
            <li key={row.id} className="flex flex-wrap items-center gap-3 px-2 py-3">
              <span className="w-8 font-display text-xl tabular-nums text-muted">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{row.name}</p>
                <p className="text-sm text-muted">{row.meta}</p>
              </div>
              {row.tagged ? <span className="rounded-md bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">Tagged</span> : null}
              <Badge confidence={row.result.confidence} />
              <span className="w-14 text-right font-display text-2xl tabular-nums">{row.result.forUs}%</span>
              <Button
                variant="ghost"
                onClick={() => {
                  if (state.mode === "offense") state.selectPlay(row.id);
                  else state.selectLook(row.id);
                  onOpen("compare");
                }}
              >
                Open
              </Button>
              <Button
                variant="primary"
                onClick={() => setMessage(state.addToSheet(row.id, state.mode))}
              >
                Add
              </Button>
            </li>
          ))}
        </ol>
        {!rows.length ? <p className="px-3 py-6 text-sm text-muted">Nothing matches. Clear the tag filter or add calls.</p> : null}
      </Panel>
    </div>
  );
}
