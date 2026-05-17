import { LayoutDashboard, TrendingUp, Receipt, BarChart2, Settings2 } from "lucide-react";
import type { View } from "../App";

interface NavItem {
  id: View;
  label: string;
  Icon: React.ComponentType<{ size?: number }>;
}

const navItems: NavItem[] = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { id: "earnings", label: "Earnings", Icon: TrendingUp },
  { id: "expenses", label: "Expense Logger", Icon: Receipt },
  { id: "analytics", label: "Analytics", Icon: BarChart2 },
];

interface SidebarProps {
  active: View;
  onChange: (view: View) => void;
}

export default function Sidebar({ active, onChange }: SidebarProps) {
  return (
    <aside className="flex h-full w-52 shrink-0 flex-col border-r border-gray-200 bg-white">
      {/* App name */}
      <div className="flex items-center gap-2 px-5 py-5 border-b border-gray-100">
        <span className="text-lg">💸</span>
        <span className="text-sm font-semibold text-gray-800 tracking-tight">Expense Tracker</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 px-3 py-4">
        {navItems.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              className={[
                "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
              ].join(" ")}
            >
              <Icon size={17} />
              {label}
            </button>
          );
        })}
      </nav>

      {/* Settings at the bottom */}
      <div className="border-t border-gray-100 px-3 py-3">
        <button
          onClick={() => onChange("settings")}
          className={[
            "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
            active === "settings"
              ? "bg-indigo-50 text-indigo-700"
              : "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
          ].join(" ")}
        >
          <Settings2 size={17} />
          Settings
        </button>
        <p className="mt-2 px-3 text-xs text-gray-400">v0.1.0</p>
      </div>
    </aside>
  );
}
