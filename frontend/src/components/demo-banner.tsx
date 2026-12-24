"use client";
import { useEffect, useState } from "react";
import { DEMO_MODE_EVENT, isDemoMode } from "@/lib/api";

/** Shown whenever the in-browser demo mock is serving data. */
export function DemoBanner() {
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    const check = () => setDemo(isDemoMode());
    check();
    window.addEventListener(DEMO_MODE_EVENT, check);
    return () => window.removeEventListener(DEMO_MODE_EVENT, check);
  }, []);
  if (!demo) return null;
  return (
    <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
      Demo mode — data is stored in your browser (localStorage), no backend connected.
    </div>
  );
}
