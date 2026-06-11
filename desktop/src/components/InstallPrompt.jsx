import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

export default function InstallPrompt() {
  const [deferred, setDeferred] = useState(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferred(e);
      if (localStorage.getItem("forge.installDismissed") === "1") return;
      setVisible(true);
    };
    const onInstalled = () => {
      setVisible(false);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!visible || !deferred) return null;

  const install = async () => {
    try {
      await deferred.prompt();
      await deferred.userChoice;
    } finally {
      setVisible(false);
    }
  };

  const dismiss = () => {
    localStorage.setItem("forge.installDismissed", "1");
    setVisible(false);
  };

  return (
    <div
      data-testid="install-prompt"
      className="fixed bottom-20 lg:bottom-6 right-4 z-50 surface p-4 max-w-sm glow-primary animate-fade-up"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 grid place-items-center bg-primary text-primary-foreground">
          <Download size={18} />
        </div>
        <div className="flex-1">
          <div className="font-display text-lg tracking-wide">Install 5-Set Forge</div>
          <div className="text-xs text-muted-foreground mt-1">Add to your home screen and use it offline at the gym.</div>
          <div className="mt-3 flex gap-2">
            <button
              data-testid="install-accept-btn"
              onClick={install}
              className="bg-primary text-primary-foreground px-4 py-2 text-xs font-display tracking-widest uppercase hover:bg-primary-hover"
            >
              Install
            </button>
            <button
              data-testid="install-dismiss-btn"
              onClick={dismiss}
              className="text-xs font-display tracking-widest uppercase text-muted-foreground hover:text-foreground px-2"
            >
              Not now
            </button>
          </div>
        </div>
        <button onClick={dismiss} className="text-muted-foreground hover:text-foreground" aria-label="Close">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
