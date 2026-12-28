import { NavLink } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { Bell, Compass, House, MessageCircle, SquarePlus, UserRound, type LucideIcon } from "lucide-react";
import "./MobileTabBar.css";

interface Tab {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

interface MobileTabBarProps {
  user: User | null;
  /** Shown as a small badge on Messages. */
  unreadMessages?: number;
}

/** Bottom navigation for phones. Hidden on wider screens, where the sidebar takes over. */
export function MobileTabBar({ user, unreadMessages = 0 }: MobileTabBarProps) {
  const tabs: Tab[] = [
    { to: "/", label: "Home", icon: House, end: true },
    { to: "/discover", label: "Discover", icon: Compass },
    { to: user ? "/creator-studio" : "/discover", label: "Create", icon: SquarePlus },
    { to: "/messages", label: "Messages", icon: MessageCircle },
    { to: user ? "/profile" : "/settings", label: user ? "Profile" : "Account", icon: UserRound },
  ];

  return (
    <nav className="mobile-tab-bar" aria-label="Main">
      {tabs.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={label} to={to} end={end} className={({ isActive }) => (isActive ? "mobile-tab is-active" : "mobile-tab")}>
          <span className="mobile-tab-icon">
            <Icon size={22} strokeWidth={2} aria-hidden="true" />
            {label === "Messages" && unreadMessages > 0 && (
              <span className="mobile-tab-badge" aria-label={`${unreadMessages} unread`}>
                {unreadMessages > 99 ? "99+" : unreadMessages}
              </span>
            )}
          </span>
          <span className="mobile-tab-label">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
