import { useEffect, useState } from "react";
import { Download, RefreshCw, X, CheckCircle2 } from "lucide-react";

// Floating bottom-right banner that surfaces auto-update activity in real-time.
// Stays silent until something interesting happens.
export default function UpdateBanner() {
  const [status, setStatus] = useState(null); // { state, version, percent, message }
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.forge?.onUpdate) return;
    const off = window.forge.onUpdate((payload) => {
      setStatus(payload);
      setDismissed(false);
    });
    return off;
  }, []);

  if (!status || dismissed) return null;
  if (status.state === "none" || status.state === "checking") return null;
  // 'error' shows briefly but lets us dismiss

  const isReady = status.state === "ready";
  const isDownloading = status.state === "downloading";
  const isAvailable = status.state === "available";
  const isError = status.state === "error";

  return (
    <div
      data-testid="update-banner"
      className="fixed bottom-6 right-6 z-50 surface p-4 min-w-[280px] max-w-sm glow-primary animate-fade-up"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 grid place-items-center bg-primary text-primary-foreground shrink-0">
          {isReady ? <CheckCircle2 size={18} /> : isError ? <RefreshCw size={18} /> : <Download size={18} />}
        </div>
        <div className="flex-1 min-w-0">
          {isAvailable && (
            <>
              <div className="font-display text-base tracking-wide">Update Available</div>
              <div className="text-xs text-muted-foreground mt-1">
                v{status.version} is downloading in the background…
              </div>
            </>
          )}
          {isDownloading && (
            <>
              <div className="font-display text-base tracking-wide">
                Downloading update… <span className="mono tabular">{status.percent ?? 0}%</span>
              </div>
              <div className="mt-2 h-1.5 bg-muted overflow-hidden">
                <div className="h-full bg-primary transition-all" style={{ width: `${status.percent || 0}%` }} />
              </div>
            </>
          )}
          {isReady && (
            <>
              <div className="font-display text-base tracking-wide">Update Ready</div>
              <div className="text-xs text-muted-foreground mt-1">
                v{status.version} will install on restart.
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  data-testid="update-restart-btn"
                  onClick={() => window.forge?.installUpdate?.()}
                  className="bg-primary text-primary-foreground px-3 py-1.5 text-[11px] font-display tracking-widest uppercase hover:bg-primary-hover"
                >
                  Restart Now
                </button>
                <button
                  type="button"
                  onClick={() => setDismissed(true)}
                  className="text-[11px] font-display tracking-widest uppercase text-muted-foreground hover:text-foreground px-2"
                >
                  Later
                </button>
              </div>
            </>
          )}
          {isError && (
            <>
              <div className="font-display text-base tracking-wide">Update Check Failed</div>
              <div className="text-xs text-muted-foreground mt-1 truncate">
                {status.message || "Will retry on next launch."}
              </div>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss"
          data-testid="update-dismiss-btn"
          className="text-muted-foreground hover:text-foreground shrink-0"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
