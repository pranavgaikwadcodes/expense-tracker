import { useState } from "react";
import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import Earnings from "./pages/Earnings";
import ExpenseLogger from "./pages/ExpenseLogger";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";
import { AppProvider } from "./context/AppContext";

export type View = "dashboard" | "earnings" | "expenses" | "analytics" | "settings";

function AppShell() {
  const [view, setView] = useState<View>("dashboard");

  function renderPage() {
    switch (view) {
      case "dashboard":
        return <Dashboard onNavigate={setView} />;
      case "earnings":
        return <Earnings />;
      case "expenses":
        return <ExpenseLogger />;
      case "analytics":
        return <Analytics />;
      case "settings":
        return <Settings />;
    }
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar active={view} onChange={setView} />
      <main className="flex-1 overflow-y-auto">{renderPage()}</main>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
