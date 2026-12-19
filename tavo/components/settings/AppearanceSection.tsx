"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type Theme } from "@/components/shell/theme";

const OPTIONS: { value: Theme; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

export function AppearanceSection() {
  const { theme, resolved, setTheme } = useTheme();

  return (
    <>
      <div
        role="radiogroup"
        aria-label="Theme preference"
        className="grid grid-cols-3 gap-2"
      >
        {OPTIONS.map(({ value, label, Icon }) => {
          const selected = theme === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(value)}
              className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-4 text-sm font-semibold transition ${
                selected
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line bg-surface text-ink-soft hover:border-line-strong hover:bg-surface-2"
              }`}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted">
        Currently showing the{" "}
        <span className="font-semibold text-ink">{resolved}</span> theme.
        {theme === "system" && " System follows your device setting."}
      </p>
    </>
  );
}
