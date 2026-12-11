import {
  CalendarCheck2,
  CalendarDays,
  IndianRupee,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export const NAV_ITEMS: NavItem[] = [
  { label: "Today", href: "/", icon: CalendarCheck2 },
  { label: "Calendar", href: "/calendar", icon: CalendarDays },
  { label: "Clients", href: "/clients", icon: Users },
  { label: "Money", href: "/money", icon: IndianRupee },
  { label: "Settings", href: "/settings", icon: Settings },
];
