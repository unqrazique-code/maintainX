import { useEffect, useState } from "react";
import { api, getToken, setToken } from "./api";
import type { User } from "./types";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Assets from "./pages/Assets";
import Requests from "./pages/Requests";
import WorkOrders from "./pages/WorkOrders";
import Inventory from "./pages/Inventory";

type Tab = "dashboard" | "assets" | "requests" | "workorders" | "inventory";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!!getToken());
  const [tab, setTab] = useState<Tab>("requests");

  useEffect(() => {
    if (!getToken()) return;
    api<User>("/auth/me")
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="center">Loading…</p>;
  if (!user) return <Login onLogin={(u) => { setUser(u); setTab(u.role === "TECHNICIAN" ? "workorders" : "requests"); }} />;

  const isStaff = user.role === "ADMIN" || user.role === "MANAGER";
  const tabs: { id: Tab; label: string; show: boolean }[] = [
    { id: "dashboard", label: "Dashboard", show: isStaff },
    { id: "requests", label: "Requests", show: user.role !== "TECHNICIAN" },
    { id: "workorders", label: "Work Orders", show: true },
    { id: "assets", label: "Assets", show: true },
    { id: "inventory", label: "Inventory", show: user.role !== "EMPLOYEE" },
  ];

  return (
    <div>
      <header className="topbar">
        <strong>MaintainX</strong>
        <nav>
          {tabs.filter((t) => t.show).map((t) => (
            <button key={t.id} className={tab === t.id ? "tab active" : "tab"} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
        <span className="who">
          {user.name} ({user.role.toLowerCase()})
          <button className="link" onClick={() => { setToken(null); setUser(null); }}>Sign out</button>
        </span>
      </header>
      <main className="container">
        {tab === "dashboard" && isStaff && <Dashboard />}
        {tab === "assets" && <Assets user={user} />}
        {tab === "requests" && <Requests user={user} />}
        {tab === "workorders" && <WorkOrders user={user} />}
        {tab === "inventory" && user.role !== "EMPLOYEE" && <Inventory user={user} />}
      </main>
    </div>
  );
}
