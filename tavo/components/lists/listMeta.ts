/** Colour palette for lists — static class strings (Tailwind-safe). */

export const LIST_COLORS = [
  "indigo",
  "violet",
  "emerald",
  "teal",
  "sky",
  "amber",
  "rose",
  "slate",
] as const;

export type ListColor = (typeof LIST_COLORS)[number];

export type ColorStyles = {
  /** Small round swatch. */
  dot: string;
  /** Soft chip background (badges, icon tiles). */
  chip: string;
  /** Progress-bar fill. */
  bar: string;
  label: string;
};

export const COLOR_STYLES: Record<ListColor, ColorStyles> = {
  indigo: {
    dot: "bg-indigo-500",
    chip: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
    bar: "bg-indigo-500",
    label: "Indigo",
  },
  violet: {
    dot: "bg-violet-500",
    chip: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
    bar: "bg-violet-500",
    label: "Violet",
  },
  emerald: {
    dot: "bg-emerald-500",
    chip: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    bar: "bg-emerald-500",
    label: "Emerald",
  },
  teal: {
    dot: "bg-teal-500",
    chip: "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
    bar: "bg-teal-500",
    label: "Teal",
  },
  sky: {
    dot: "bg-sky-500",
    chip: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    bar: "bg-sky-500",
    label: "Sky",
  },
  amber: {
    dot: "bg-amber-500",
    chip: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    bar: "bg-amber-500",
    label: "Amber",
  },
  rose: {
    dot: "bg-rose-500",
    chip: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
    bar: "bg-rose-500",
    label: "Rose",
  },
  slate: {
    dot: "bg-slate-500",
    chip: "bg-slate-100 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300",
    bar: "bg-slate-500",
    label: "Slate",
  },
};

export function colorStyles(color: string): ColorStyles {
  return COLOR_STYLES[(color as ListColor) in COLOR_STYLES ? (color as ListColor) : "indigo"];
}

/** Priority badge styles. */
export const PRIORITY_STYLES: Record<
  string,
  { chip: string; label: string; short: string }
> = {
  URGENT: {
    chip: "bg-danger-soft text-danger border-danger/25",
    label: "Urgent",
    short: "U",
  },
  HIGH: {
    chip: "bg-warn-soft text-warn border-warn/25",
    label: "High",
    short: "H",
  },
  MEDIUM: {
    chip: "bg-accent-soft text-accent border-accent/25",
    label: "Medium",
    short: "M",
  },
  LOW: {
    chip: "bg-surface-2 text-muted border-line",
    label: "Low",
    short: "L",
  },
};

export function priorityStyles(priority: string) {
  return PRIORITY_STYLES[priority] ?? PRIORITY_STYLES.MEDIUM;
}
