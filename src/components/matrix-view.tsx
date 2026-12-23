import { useMemo, useState } from "react";
import { conceptById } from "@/lib/catalog";
import { evaluate } from "@/lib/engine";
import { useSnap, visibleLooks, visiblePlays } from "@/lib/store";
import { cn } from "@/lib/cn";
import type { ViewId } from "@/components/view";
import { Panel } from "@/components/ui";

export function MatrixView({ onOpen }: { onOpen: (view: ViewId) => void }) {
  const state = useSnap();
  const plays = visiblePlays(state).filter((play) => play.side === "offense" || state.context.situation === "kickoff" || state.context.situation === "punt");
  const looks = visibleLooks(state);
  const [sortLook, setSortLook] = useState<string>("name");

  const cells = useMemo(() => {
    const grid = new Map<string, number>();
    for (const play of plays) {
      for (const look of looks) {
        const result = evaluate({
          play,
          look,
          gameType: state.gameType,
          perspective: state.mode,
          context: state.context,
          players: state.players,
          assignments: state.assignments,
        });
        grid.set(`${play.id}:${look.id}`, result.forUs);
      }
    }
    return grid;
  }, [plays, looks, state.gameType, state.mode, state.context, state.players, state.assignments]);

  const rows = plays.slice().sort((a, b) => {
    if (sortLook === "name") return a.name.localeCompare(b.name);
    if (sortLook === "avg") {
      const avg = (id: string) => {
        const values = looks.map((look) => cells.get(`${id}:${look.id}`) ?? 0);
        return values.reduce((sum, n) => sum + n, 0) / Math.max(1, values.length);
      };
      return avg(b.id) - avg(a.id);
    }
    return (cells.get(`${b.id}:${sortLook}`) ?? 0) - (cells.get(`${a.id}:${sortLook}`) ?? 0);
  });

  if (!plays.length || !looks.length) {
    return <Panel><p className="text-sm text-muted">Add plays and looks to fill the matrix.</p></Panel>;
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl tracking-tight">Full matrix</h2>
          <p className="text-sm text-muted">
            {state.mode === "offense" ? "Offense success" : "Stop rate"} for every call in this install. Higher is better for you.
          </p>
        </div>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-muted">Sort rows</span>
          <select
            className="h-11 rounded-lg border border-line bg-card px-3"
            value={sortLook}
            onChange={(event) => setSortLook(event.target.value)}
          >
            <option value="name">Name</option>
            <option value="avg">Best average</option>
            {looks.map((look) => (
              <option key={look.id} value={look.id}>
                vs {look.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="max-h-[70vh] overflow-auto rounded-3xl border border-line bg-card">
        <table className="min-w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="sticky top-0 left-0 z-20 bg-card px-3 py-3 text-left font-medium">Play</th>
              {looks.map((look) => (
                <th key={look.id} className="sticky top-0 z-10 w-24 bg-card px-2 py-3 text-left text-xs font-medium leading-tight" title={look.name}>
                  {look.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((play) => (
              <tr key={play.id}>
                <th className="sticky left-0 z-10 border-t border-line bg-card px-3 py-2 text-left font-medium">
                  <span className="block">{play.name}</span>
                  <span className="block text-xs font-normal text-muted">{conceptById(play.concept).label}</span>
                </th>
                {looks.map((look) => {
                  const value = cells.get(`${play.id}:${look.id}`) ?? 0;
                  return (
                    <td key={look.id} className="border-t border-line p-1">
                      <button
                        type="button"
                        title={`${play.name} vs ${look.name}: ${value}%`}
                        onClick={() => {
                          state.selectPlay(play.id);
                          state.selectLook(look.id);
                          onOpen("compare");
                        }}
                        className={cn("min-h-11 w-full rounded-md px-2 text-center font-display text-base tabular-nums", tone(value))}
                      >
                        {value}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function tone(value: number): string {
  if (value >= 64) return "bg-accent text-accent-fg";
  if (value >= 56) return "bg-accent-soft text-ink";
  if (value >= 48) return "bg-paper text-ink";
  if (value >= 40) return "bg-warn-soft text-ink";
  return "bg-danger-soft text-danger";
}
