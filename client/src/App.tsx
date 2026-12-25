import { useEffect, useState } from "react";
import { api, getToken, setToken } from "./api";
import Assets from "./pages/Assets";
import Dashboard from "./pages/Dashboard";
import Inventory from "./pages/Inventory";
import Login from "./pages/Login";
import Requests from "./pages/Requests";
import WorkOrders from "./pages/WorkOrders";
import type { User } from "./types";

type Tab = "dashboard" | "assets" | "requests" | "workorders" | "inventory";

const LABELS: Record<Tab, string> = {
  dashboard: "Dashboard",
  requests: "Requests",
  workorders: "Work Orders",
  assets: "Assets",
  inventory: "Inventory",
};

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
  if (!user) {
    return (
      <Login
        onLogin={(u) => {
          setUser(u);
          setTab(u.role === "TECHNICIAN" ? "workorders" : "requests");
        }}
      />
    );
  }

  const isStaff = user.role === "ADMIN" || user.role === "MANAGER";
  const tabs: { id: Tab; show: boolean }[] = [
    { id: "dashboard", show: isStaff },
    { id: "requests", show: user.role !== "TECHNICIAN" },
    { id: "workorders", show: true },
    { id: "assets", show: true },
    { id: "inventory", show: user.role !== "EMPLOYEE" },
  ];

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" />
          MaintainX
        </div>
        <nav className="nav">
          {tabs
            .filter((t) => t.show)
            .map((t) => (
              <button
                key={t.id}
                className={tab === t.id ? "nav-item active" : "nav-item"}
                onClick={() => setTab(t.id)}
              >
                <span className="nav-dot" />
                {LABELS[t.id]}
              </button>
            ))}
        </nav>
        <div className="sidebar-foot">
          <div className="who-name">{user.name}</div>
          <div className="who-role">{user.role.toLowerCase()}</div>
          <button
            className="signout"
            onClick={() => {
              setToken(null);
              setUser(null);
            }}
          >
            Sign out
          </button>
        </div>
      </aside>

      <div className="content">
        <div className="page-head">
          <h1>{LABELS[tab]}</h1>
        </div>
        <main className="container">
          {tab === "dashboard" && isStaff && <Dashboard />}
          {tab === "assets" && <Assets user={user} />}
          {tab === "requests" && <Requests user={user} />}
          {tab === "workorders" && <WorkOrders user={user} />}
          {tab === "inventory" && user.role !== "EMPLOYEE" && <Inventory user={user} />}
        </main>
      </div>
    </div>
  );
}