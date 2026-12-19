"use client";

import { Sun, Moon, Monitor } from "lucide-react";
import { useTheme, type Theme } from "@/components/shell/theme";

const ORDER: Theme[] = ["light", "dark", "system"];

const META: Record<Theme, { label: string; Icon: typeof Sun }> = {
  light: { label: "Light", Icon: Sun },
  dark: { label: "Dark", Icon: Moon },
  system: { label: "System", Icon: Monitor },
};

/** Compact control: cycles light → dark → system. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const next =
    ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length] ?? ("system" as Theme);
  const { label, Icon } = META[theme];

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      className="btn-icon btn"
      aria-label={`Theme: ${label}. Switch to ${META[next].label.toLowerCase()} theme.`}
      title={`Theme: ${label} — click for ${META[next].label.toLowerCase()}`}
    >
      <Icon className="size-[18px]" aria-hidden />
    </button>
  );
}
