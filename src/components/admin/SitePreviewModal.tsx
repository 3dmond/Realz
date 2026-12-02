import { useEffect, useState } from "react";
import { X, Monitor, Smartphone, RotateCw, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import { adminStaging } from "@/lib/admin-staging";

interface SitePreviewModalProps {
  open: boolean;
  onClose: () => void;
}

export default function SitePreviewModal({ open, onClose }: SitePreviewModalProps) {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div className="relative z-10 flex flex-col w-full max-w-6xl h-[86vh] rounded-2xl border border-white/[0.1] bg-[#090a13] shadow-2xl overflow-hidden">
        {/* Top Toolbar */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/[0.08] bg-[#0c0d18] shrink-0">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-primary" />
            <span className="text-xs font-semibold text-foreground">
              Site Preview
            </span>
            <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground border border-white/[0.08]">
              {adminStaging.getCount() > 0 ? `Draft Preview (${adminStaging.getCount()} pending)` : "Live Peek"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Viewport Switcher */}
            <div className="hidden sm:flex items-center bg-[#090a13] border border-white/[0.08] rounded-md p-0.5 mr-1">
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                className={cn(
                  "p-1.5 rounded transition-colors cursor-pointer",
                  viewport === "desktop"
                    ? "bg-white/[0.1] text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
                title="Desktop view"
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                className={cn(
                  "p-1.5 rounded transition-colors cursor-pointer",
                  viewport === "mobile"
                    ? "bg-white/[0.1] text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
                title="Mobile view"
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="p-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] text-muted-foreground hover:text-foreground hover:bg-white/[0.06] transition-colors cursor-pointer"
              title="Refresh preview"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] text-muted-foreground hover:text-foreground hover:bg-white/[0.06] transition-colors cursor-pointer"
              title="Close preview"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Iframe Peek Area */}
        <div className="flex-1 bg-[#06060a] flex items-center justify-center overflow-hidden p-2 sm:p-4">
          <div
            className={cn(
              "h-full bg-[#08080c] border border-white/[0.08] rounded-xl overflow-hidden transition-all duration-200 shadow-xl",
              viewport === "mobile" ? "w-[390px] max-w-full" : "w-full",
            )}
          >
            <iframe
              key={reloadKey}
              src="/?preview=draft"
              title="Storefront Preview"
              className="w-full h-full border-0 bg-[#08080c]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
