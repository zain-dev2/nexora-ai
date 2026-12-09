"use client";

import { useRef } from "react";
import type { Strategy } from "@/lib/types";

/** Accessible tab list (arrow keys move between tabs). */
export function StrategyTabs({
  value,
  onChange,
  available,
}: {
  value: Strategy;
  onChange: (s: Strategy) => void;
  available: Record<Strategy, boolean>;
}) {
  const refs = useRef<Record<Strategy, HTMLButtonElement | null>>({ mobile: null, desktop: null });
  const tabs: Strategy[] = ["mobile", "desktop"];

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next: Strategy = value === "mobile" ? "desktop" : "mobile";
    onChange(next);
    refs.current[next]?.focus();
  }

  return (
    <div role="tablist" aria-label="Device" className="inline-flex rounded-lg border border-gray-300 bg-gray-100 p-1" onKeyDown={onKeyDown}>
      {tabs.map((t) => (
        <button
          key={t}
          ref={(el) => {
            refs.current[t] = el;
          }}
          role="tab"
          id={`tab-${t}`}
          aria-selected={value === t}
          aria-controls="strategy-panel"
          tabIndex={value === t ? 0 : -1}
          onClick={() => onChange(t)}
          className={`rounded-md px-4 py-2 text-sm font-medium ${
            value === t ? "bg-white text-brand-800 shadow" : "text-gray-700 hover:text-gray-900"
          }`}
        >
          {t === "mobile" ? "Mobile" : "Desktop"}
          {!available[t] && <span className="ml-1 text-xs text-gray-600">(unavailable)</span>}
        </button>
      ))}
    </div>
  );
}
