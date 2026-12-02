import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { adminStaging, type StagedChange } from "@/lib/admin-staging";
import { toast } from "sonner";

interface AdminStagingBarProps {
  onOpenPreview: () => void;
}

export default function AdminStagingBar({ onOpenPreview }: AdminStagingBarProps) {
  const queryClient = useQueryClient();
  const [changes, setChanges] = useState<StagedChange[]>(() => adminStaging.getChanges());
  const [expanded, setExpanded] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(null);

  useEffect(() => {
    return adminStaging.subscribe(() => {
      setChanges([...adminStaging.getChanges()]);
    });
  }, []);

  useEffect(() => {
    if (changes.length === 0) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [changes.length]);

  const invalidateAll = async () => {
    await queryClient.invalidateQueries();
    window.dispatchEvent(new Event("realz_trending_updated"));
    window.dispatchEvent(new Event("realz_packs_updated"));
  };

  const handleConfirm = async () => {
    if (committing || changes.length === 0) return;
    setCommitting(true);
    try {
      const count = await adminStaging.commitAll((done, total, label) => {
        setProgress({ done, total, label });
      });
      await invalidateAll();
      setExpanded(false);
      toast.success(`Published ${count} confirmed change${count === 1 ? "" : "s"} to database and live site!`);
    } catch (err) {
      await invalidateAll();
      toast.error(err instanceof Error ? `Publish failed: ${err.message}` : "Failed to publish some changes");
    } finally {
      setCommitting(false);
      setProgress(null);
    }
  };

  const handleDiscardAll = async () => {
    if (committing) return;
    adminStaging.discardAll();
    setExpanded(false);
    await invalidateAll();
    toast.info("Discarded all pending preview changes.");
  };

  const handleUndoOne = async (id: string) => {
    if (committing) return;
    adminStaging.removeChange(id);
    await invalidateAll();
  };

  if (changes.length === 0) return null;

  return (
    <div className="sticky top-0 z-30 border-b border-amber-500/30 bg-[#12101f]/95 backdrop-blur-md shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-6 items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 text-[11px] font-bold text-amber-300 shrink-0">
            <Sparkles className="h-3 w-3" />
            {changes.length} Pending
          </span>
          <p className="text-xs text-muted-foreground truncate">
            {progress
              ? `Publishing ${progress.done}/${progress.total}: ${progress.label}`
              : "Preview mode active — changes will not affect the DB or live site until confirmed."}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={committing}
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-white/[0.07] hover:text-foreground transition-colors cursor-pointer disabled:opacity-50"
          >
            <span>Review</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            disabled={committing}
            onClick={onOpenPreview}
            className="flex items-center gap-1.5 rounded-md border border-white/[0.1] bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-white/[0.07] transition-colors cursor-pointer disabled:opacity-50"
          >
            <Eye className="h-3.5 w-3.5 text-primary" />
            <span>Preview Site</span>
          </button>

          <button
            type="button"
            disabled={committing}
            onClick={handleDiscardAll}
            className="flex items-center gap-1.5 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Discard</span>
          </button>

          <button
            type="button"
            disabled={committing}
            onClick={handleConfirm}
            className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors shadow-[0_0_16px_rgba(16,185,129,0.35)] cursor-pointer disabled:opacity-60"
          >
            {committing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Confirming...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Confirm & Publish</span>
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-white/[0.06] bg-[#0b0a14] px-4 py-2.5 sm:px-6 max-h-56 overflow-y-auto space-y-1.5">
          {changes.map((chg, idx) => (
            <div
              key={chg.id}
              className="flex items-center justify-between gap-3 rounded-md border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-mono text-muted-foreground w-5 shrink-0">
                  #{idx + 1}
                </span>
                <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground shrink-0">
                  {chg.scope}
                </span>
                <span className="truncate text-foreground/90">{chg.label}</span>
              </div>
              <button
                type="button"
                disabled={committing}
                onClick={() => handleUndoOne(chg.id)}
                className="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                title="Undo this change"
              >
                <Trash2 className="h-3 w-3" />
                <span>Undo</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
