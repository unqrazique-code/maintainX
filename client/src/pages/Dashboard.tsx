import { useEffect, useState } from "react";
import { api } from "../api";
import type { Metrics } from "../types";

export default function Dashboard() {
  const [m, setM] = useState<Metrics | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Metrics>("/analytics/maintenance").then(setM).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!m) return <p>Loading…</p>;

  const cards: [string, string | number][] = [
    ["Assets", m.assetCount],
    ["Pending requests", m.pendingRequests],
    ["Open work orders", m.openWorkOrders],
    ["Overdue", m.overdue],
    ["Completed", m.completed],
    ["Avg repair time", m.avgRepairHours === null ? "–" : `${m.avgRepairHours} h`],
  ];
  return (
    <div className="grid">
      {cards.map(([label, value]) => (
        <div key={label} className="card stat"><div className="num">{value}</div><div>{label}</div></div>
      ))}
    </div>
  );
}
