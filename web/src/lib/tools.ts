/**
 * Sidebar navigation. To add a new tool:
 *   1. create its pages under src/app/(app)/<slug>/
 *   2. add an entry to TOOLS (icon = a key of ICONS in components/sidebar.tsx)
 */
export type IconName = "home" | "shield" | "folder" | "calendar" | "users" | "file";

export type NavItem = {
  name: string;
  href: string;
  icon: IconName;
  description: string;
  /** Sub-pages, shown under the tool in the sidebar */
  pages?: { name: string; href: string }[];
};

export const HOME: NavItem = {
  name: "Home",
  href: "/home",
  icon: "home",
  description: "Overview of all tools",
};

export const TOOLS: NavItem[] = [
  {
    name: "Trademarks Data",
    href: "/trademarks",
    icon: "folder",
    description: "The firm's trademark records for every client: search, add and edit.",
  },
  {
    name: "Clients",
    href: "/clients",
    icon: "users",
    description: "The firm's client directory: codes, names and nationality.",
  },
  {
    name: "Trademark Watch",
    href: "/trademark-watch",
    icon: "shield",
    description: "Client marks compared against the Trade Marks Journal for similar or identical marks.",
    pages: [
      { name: "Overview", href: "/trademark-watch" },
      { name: "Review matches", href: "/trademark-watch/matches" },
      { name: "Journals", href: "/trademark-watch/journals" },
      { name: "Common words", href: "/trademark-watch/common-words" },
    ],
  },
];

export const DEFAULT_HREF = HOME.href;
