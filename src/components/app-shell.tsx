import { useEffect, useState } from "react";
import { ArrowLeftRight, ClipboardList, FolderOpen, ListOrdered, Table, Users } from "lucide-react";
import { cn } from "@/lib/cn";
import { coachGuidePath, projectZipPath } from "@/lib/preview-path-prefix";
import { CompareView } from "@/components/compare-view";
import { ContextBar } from "@/components/context-bar";
import { LibraryView } from "@/components/library-view";
import { MatrixView } from "@/components/matrix-view";
import { PersonnelView } from "@/components/personnel-view";
import { RankView } from "@/components/rank-view";
import { SheetView } from "@/components/sheet-view";
import type { ViewId } from "@/components/view";

const NAV: { id: ViewId; label: string; icon: typeof Table }[] = [
  { id: "compare", label: "Matchup", icon: ArrowLeftRight },
  { id: "matrix", label: "Matrix", icon: Table },
  { id: "rank", label: "Rank", icon: ListOrdered },
  { id: "sheet", label: "Sheet", icon: ClipboardList },
  { id: "people", label: "Roster", icon: Users },
  { id: "library", label: "Library", icon: FolderOpen },
];

export function AppShell() {
  const [view, setView] = useState<ViewId>("compare");
  const guideHref = useGuideHref();
  const zipHref = useZipHref();
  return (
    <div className="min-h-dvh bg-paper text-ink md:flex">
      <aside className="no-print sticky top-0 hidden h-dvh w-52 shrink-0 flex-col border-r border-line bg-card md:flex">
        <div className="px-4 py-5">
          <p className="font-display text-3xl leading-none tracking-tight">Snap Edge</p>
          <p className="mt-1 text-sm text-muted">Call the matchup.</p>
          <div className="mt-3 h-1 w-10 rounded-full bg-accent" />
          <a href={guideHref} className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-accent">
            Coach guide
          </a>
          <a
            href={zipHref}
            download="Snap-Edge.zip"
            className="inline-flex min-h-11 items-center text-sm font-medium text-accent"
          >
            Download project
          </a>
        </div>
        <nav className="flex flex-col gap-1 px-2" aria-label="Sections">
          {NAV.map((item) => (
            <NavButton key={item.id} item={item} active={view === item.id} onClick={() => setView(item.id)} />
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <ContextBar />
        <main className="px-4 py-4 pb-24 md:px-6 md:pb-8">
          {view === "compare" ? <CompareView /> : null}
          {view === "matrix" ? <MatrixView onOpen={setView} /> : null}
          {view === "rank" ? <RankView onOpen={setView} /> : null}
          {view === "sheet" ? <SheetView /> : null}
          {view === "people" ? <PersonnelView /> : null}
          {view === "library" ? <LibraryView /> : null}
        </main>
      </div>
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-card md:hidden" aria-label="Sections">
        {NAV.map((item) => (
          <NavButton key={item.id} item={item} active={view === item.id} onClick={() => setView(item.id)} compact />
        ))}
      </nav>
    </div>
  );
}

function useGuideHref() {
  const [href, setHref] = useState("/coach-guide.html");
  useEffect(() => {
    setHref(coachGuidePath(window.location.hostname, window.location.pathname));
  }, []);
  return href;
}

function useZipHref() {
  const [href, setHref] = useState("/Snap-Edge.zip");
  useEffect(() => {
    setHref(projectZipPath(window.location.hostname, window.location.pathname));
  }, []);
  return href;
}

function NavButton({
  item,
  active,
  onClick,
  compact,
}: {
  item: (typeof NAV)[number];
  active: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium",
        compact && "flex-col justify-center gap-0.5 px-1 py-1 text-xs",
        active ? "bg-accent-soft text-accent" : "text-muted",
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {item.label}
    </button>
  );
}
