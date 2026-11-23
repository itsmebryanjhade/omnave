"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { shellReadiness, shellWorkerUrl, statusWhenManifestUnavailable, type OfflineManifest, type OfflineShellStatus } from "@/lib/offlineShellStatus";

const OfflineShellContext = createContext<OfflineShellStatus>("preparing");

/** Whether the data-free Desk shell and all its assets are stored for offline cold starts. */
export function useOfflineShellStatus() {
  return useContext(OfflineShellContext);
}

async function cachedShellUrls(version: string): Promise<string[]> {
  const name = `omnave-shell-${version}`;
  if (!(await caches.has(name))) return [];
  const cache = await caches.open(name);
  return (await cache.keys()).map((request) => {
    const url = new URL(request.url);
    return url.pathname + url.search;
  });
}

export function PWAProvider({ children }: { children: React.ReactNode }) {
  // Always "preparing" first: reading `navigator` while rendering differs between the server and the browser.
  const [status, setStatus] = useState<OfflineShellStatus>("preparing");

  useEffect(() => {
    let active = true;
    const report = (next: OfflineShellStatus) => { if (active) setStatus(next); };
    if (!("serviceWorker" in navigator)) {
      report("unsupported");
      return () => { active = false; };
    }

    // Development serves unhashed chunks; a worker would keep them stale, so remove any earlier one.
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker.getRegistrations().then((all) => all.forEach((reg) => void reg.unregister()));
      report("failed");
      return () => { active = false; };
    }

    const prepare = async () => {
      try {
        const response = await fetch("/offline-assets.json", { cache: "no-store" });
        if (!response.ok) throw new Error("offline manifest unavailable");
        const manifest: OfflineManifest = await response.json();
        await navigator.serviceWorker.register(shellWorkerUrl(manifest));
        await navigator.serviceWorker.ready;
        for (let attempt = 0; attempt < 30 && active; attempt++) {
          if (shellReadiness(manifest, await cachedShellUrls(manifest.version)) === "ready") return report("ready");
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
        report("failed");
      } catch (error) {
        const controlled = Boolean(navigator.serviceWorker.controller);
        if (!controlled) console.error("Offline preparation failed:", error);
        report(statusWhenManifestUnavailable({ controlled }));
      }
    };

    if (document.readyState === "complete") {
      void prepare();
      return () => { active = false; };
    }
    const onLoad = () => void prepare();
    window.addEventListener("load", onLoad);
    return () => { active = false; window.removeEventListener("load", onLoad); };
  }, []);

  return <OfflineShellContext.Provider value={status}>{children}</OfflineShellContext.Provider>;
}
