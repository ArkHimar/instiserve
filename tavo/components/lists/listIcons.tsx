import {
  BookOpen,
  Briefcase,
  CodeXml,
  GraduationCap,
  Heart,
  House,
  ListTodo,
  Plane,
  ShoppingBag,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/** Icons a list can wear — keys match the `icon` column in the database. */
export const LIST_ICON_KEYS = [
  "list",
  "work",
  "home",
  "study",
  "shop",
  "health",
  "travel",
  "code",
  "money",
  "goal",
] as const;

export type ListIconKey = (typeof LIST_ICON_KEYS)[number];

export const LIST_ICONS: Record<ListIconKey, LucideIcon> = {
  list: ListTodo,
  work: Briefcase,
  home: House,
  study: GraduationCap,
  shop: ShoppingBag,
  health: Heart,
  travel: Plane,
  code: CodeXml,
  money: Wallet,
  goal: Target,
};

export const LIST_ICON_LABELS: Record<ListIconKey, string> = {
  list: "Tasks",
  work: "Work",
  home: "Home",
  study: "Study",
  shop: "Shopping",
  health: "Health",
  travel: "Travel",
  code: "Code",
  money: "Money",
  goal: "Goals",
};

export function listIcon(iconKey: string): LucideIcon {
  return LIST_ICONS[iconKey as ListIconKey] ?? ListTodo;
}

/** Renders the icon for a list without creating a component during render. */
export function ListIcon({
  iconKey,
  className,
}: {
  iconKey: string;
  className?: string;
}) {
  const Icon = LIST_ICONS[iconKey as ListIconKey] ?? ListTodo;
  return <Icon className={className} aria-hidden />;
}

export { BookOpen };
