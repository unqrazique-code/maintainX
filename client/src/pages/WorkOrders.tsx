import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { User, WorkOrder } from "../types";

export default function WorkOrders({ user }: { user: User }) {
  const [items, setItems] = useState<WorkOrder[]>([]);
  const [technicians, setTechnicians] = useState<{ id: number; name: string }[]>([]);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const isStaff = user.role === "ADMIN" || user.role === "MANAGER";

  const load = useCallback(() => {
    api<WorkOrder[]>("/work-orders").then(setItems).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
    if (isStaff) api<{ id: number; name: string }[]>("/users/technicians").then(setTechnicians).catch(() => {});
  }, [load, isStaff]);

  async function run(fn: () => Promise<unknown>) {
    setError("");
    try { await fn(); load(); } catch (e) { setError((e as Error).message); }
  }

  const setStatus = (id: number, status: string) =>
    run(() => api(`/work-orders/${id}/status`, { method: "PATCH", body: { status, note: notes[id] || undefined } }));
  const assign = (id: number, technicianId: string) =>
    run(() => api(`/work-orders/${id}/assign`, { method: "POST", body: { technicianId: Number(technicianId) } }));

  return (
    <div>
      <h2>Work orders</h2>
      {error && <p className="error">{error}</p>}
      {items.length === 0 && <p>No work orders.</p>}
      {items.map((w) => {
        const mine = w.technician?.id === user.id;
        return (
          <div key={w.id} className="card">
            <div className="between">
              <strong>#{w.id} {w.request.title}</strong>
              <span className={`badge ${w.status}`}>{w.status.replace("_", " ")}</span>
            </div>
            <small>
              {w.request.asset.assetCode} · {w.request.asset.location} · priority {w.priority}
              {w.overdue && <span className="error"> · OVERDUE</span>}
            </small>
            <p>{w.request.description}</p>
            <small>Technician: {w.technician?.name ?? "unassigned"}</small>

            {isStaff && (w.status === "OPEN" || w.status === "ASSIGNED") && (
              <div className="row">
                <select value="" onChange={(e) => e.target.value && assign(w.id, e.target.value)}>
                  <option value="">{w.technician ? "Reassign…" : "Assign technician…"}</option>
                  {technicians.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            )}

            {(mine || isStaff) && w.status !== "CLOSED" && w.status !== "OPEN" && (
              <input placeholder="Optional note" value={notes[w.id] ?? ""} onChange={(e) => setNotes({ ...notes, [w.id]: e.target.value })} />
            )}
            <div className="row">
              {mine && w.status === "ASSIGNED" && <button className="primary" onClick={() => setStatus(w.id, "IN_PROGRESS")}>Start work</button>}
              {mine && w.status === "IN_PROGRESS" && <button className="primary" onClick={() => setStatus(w.id, "COMPLETED")}>Mark completed</button>}
              {isStaff && w.status === "COMPLETED" && (
                <>
                  <button className="primary" onClick={() => setStatus(w.id, "CLOSED")}>Verify &amp; close</button>
                  <button onClick={() => setStatus(w.id, "IN_PROGRESS")}>Send back</button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
