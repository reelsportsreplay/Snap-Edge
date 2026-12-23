import { useEffect, useState } from "react";
import { SITUATIONS, WEATHERS } from "@/lib/catalog";
import { coachGuidePath, projectZipPath } from "@/lib/preview-path-prefix";
import { useSnap } from "@/lib/store";
import type { Weather } from "@/lib/types";
import { controlClass, Segmented } from "@/components/ui";

export function ContextBar() {
  const gameType = useSnap((s) => s.gameType);
  const mode = useSnap((s) => s.mode);
  const context = useSnap((s) => s.context);
  const setGameType = useSnap((s) => s.setGameType);
  const setMode = useSnap((s) => s.setMode);
  const patchContext = useSnap((s) => s.patchContext);
  const net = context.ourStrength - context.oppStrength;
  const [guideHref, setGuideHref] = useState("/coach-guide.html");
  const [zipHref, setZipHref] = useState("/Snap-Edge.zip");
  useEffect(() => {
    setGuideHref(coachGuidePath(window.location.hostname, window.location.pathname));
    setZipHref(projectZipPath(window.location.hostname, window.location.pathname));
  }, []);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-paper">
      <div className="flex flex-col gap-2 px-4 py-3 md:flex-row md:flex-wrap md:items-end">
        <div className="flex items-center justify-between gap-3 md:hidden">
          <p className="font-display text-2xl leading-none tracking-tight">Snap Edge</p>
          <span className="flex items-center gap-3">
            <a href={guideHref} className="text-sm font-medium text-accent">
              Guide
            </a>
            <a href={zipHref} download="Snap-Edge.zip" className="text-sm font-medium text-accent">
              ZIP
            </a>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Game"
            value={gameType}
            onChange={setGameType}
            options={[
              { value: "hs", label: "Tackle" },
              { value: "flag", label: "Flag" },
            ]}
          />
          <Segmented
            label="Side of the ball"
            value={mode}
            onChange={setMode}
            options={[
              { value: "offense", label: "Offense" },
              { value: "defense", label: "Defense" },
            ]}
          />
        </div>
        <p className="text-sm text-muted md:pb-2">Edge {net > 0 ? `+${net}` : net}</p>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm md:ml-auto md:max-w-xs">
          <span className="font-medium text-muted">Situation</span>
          <select
            className={controlClass}
            value={context.situation}
            onChange={(event) => patchContext({ situation: event.target.value as typeof context.situation })}
          >
            <option value="">Any down</option>
            {SITUATIONS.map((situation) => (
              <option key={situation.id} value={situation.id}>
                {situation.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <details className="px-4 pb-3 md:hidden">
        <summary className="min-h-11 cursor-pointer text-sm font-medium text-accent">Strength, weather, motion</summary>
        <div className="grid gap-3 pt-3">
          <Adjustments />
        </div>
      </details>
      <div className="hidden items-end gap-3 px-4 pb-3 md:grid md:grid-cols-2 lg:grid-cols-6">
        <Adjustments />
      </div>
    </header>
  );
}

function Adjustments() {
  const context = useSnap((s) => s.context);
  const patchContext = useSnap((s) => s.patchContext);
  return (
    <>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-muted">Opponent</span>
        <input
          className={controlClass}
          value={context.opponent}
          onChange={(event) => patchContext({ opponent: event.target.value })}
          aria-label="Opponent"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-muted">Our team · {teamWord(context.ourStrength, "Underdog", "Favorite")}</span>
        <input
          type="range"
          min={-5}
          max={5}
          step={1}
          value={context.ourStrength}
          onChange={(event) => patchContext({ ourStrength: Number(event.target.value) })}
          aria-valuetext={teamWord(context.ourStrength, "Underdog", "Favorite")}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-muted">Opponent · {teamWord(context.oppStrength, "Soft", "Elite")}</span>
        <input
          type="range"
          min={-5}
          max={5}
          step={1}
          value={context.oppStrength}
          onChange={(event) => patchContext({ oppStrength: Number(event.target.value) })}
          aria-valuetext={teamWord(context.oppStrength, "Soft", "Elite")}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-muted">Weather</span>
        <select
          className={controlClass}
          value={context.weather}
          onChange={(event) => patchContext({ weather: event.target.value as Weather })}
        >
          {WEATHERS.map((weather) => (
            <option key={weather.id} value={weather.id}>
              {weather.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={context.motion} onChange={(event) => patchContext({ motion: event.target.checked })} />
        Motion
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={context.useStats} onChange={(event) => patchContext({ useStats: event.target.checked })} />
        Counting stats
      </label>
    </>
  );
}

function teamWord(value: number, low: string, high: string): string {
  if (value === 0) return "Even";
  if (value > 0) return `${high} +${value}`;
  return `${low} ${value}`;
}
