import { FormEvent, useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { Asset, MaintenanceRequest, Priority, User } from "../types";

export default function Requests({ user }: { user: User }) {
  const [items, setItems] = useState<MaintenanceRequest[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [technicians, setTechnicians] = useState<{ id: number; name: string }[]>([]);
  const [pick, setPick] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [form, setForm] = useState({ assetId: "", title: "", description: "", priority: "MEDIUM" as Priority });
  const isStaff = user.role === "ADMIN" || user.role === "MANAGER";

  const load = useCallback(() => {
    api<MaintenanceRequest[]>("/maintenance-requests").then(setItems).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
    api<Asset[]>("/assets").then(setAssets).catch(() => {});
    if (isStaff) api<{ id: number; name: string }[]>("/users/technicians").then(setTechnicians).catch(() => {});
  }, [load, isStaff]);

  async function run(fn: () => Promise<unknown>) {
    setError("");
    try { await fn(); load(); } catch (e) { setError((e as Error).message); }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await api("/maintenance-requests", { method: "POST", body: { ...form, assetId: Number(form.assetId) } });
      setForm({ assetId: "", title: "", description: "", priority: "MEDIUM" });
    });
  }

  const review = (id: number, decision: "APPROVE" | "REJECT") =>
    run(() => api(`/maintenance-requests/${id}/review`, { method: "POST", body: { decision } }));

  const createWorkOrder = (id: number) =>
    run(() => api("/work-orders", {
      method: "POST",
      body: { requestId: id, technicianId: pick[id] ? Number(pick[id]) : undefined },
    }));

  return (
    <div>
      <h2>{isStaff ? "Maintenance requests" : "My requests"}</h2>
      {error && <p className="error">{error}</p>}

      <form className="card" onSubmit={submit}>
        <h3>Report a problem</h3>
        <select value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })} required>
          <option value="">Select asset…</option>
          {assets.map((a) => <option key={a.id} value={a.id}>{a.assetCode} – {a.name}</option>)}
        </select>
        <input placeholder="Short title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} />
        <textarea placeholder="Describe the problem" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required minLength={5} />
        <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
          {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((p) => <option key={p}>{p}</option>)}
        </select>
        <button className="primary">Submit request</button>
      </form>

      {items.length === 0 && <p>No requests yet.</p>}
      {items.map((r) => (
        <div key={r.id} className="card">
          <div className="between">
            <strong>{r.title}</strong>
            <span className={`badge ${r.status}`}>{r.status}</span>
          </div>
          <p>{r.description}</p>
          <small>{r.asset.assetCode} · {r.requester.name} · priority {r.priority}</small>
          {isStaff && r.status === "PENDING" && (
            <div className="row">
              <button className="primary" onClick={() => review(r.id, "APPROVE")}>Approve</button>
              <button onClick={() => review(r.id, "REJECT")}>Reject</button>
            </div>
          )}
          {isStaff && r.status === "APPROVED" && !r.workOrder && (
            <div className="row">
              <select value={pick[r.id] ?? ""} onChange={(e) => setPick({ ...pick, [r.id]: e.target.value })}>
                <option value="">Unassigned</option>
                {technicians.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button className="primary" onClick={() => createWorkOrder(r.id)}>Create work order</button>
            </div>
          )}
          {r.workOrder && <small>Work order #{r.workOrder.id}: {r.workOrder.status}</small>}
        </div>
      ))}
    </div>
  );
}
