import { FormEvent, useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { InventoryItem, User, WorkOrder } from "../types";

export default function Inventory({ user }: { user: User }) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState("");
  const [consume, setConsume] = useState<Record<number, { qty: string; workOrderId: string }>>({});
  const [newPart, setNewPart] = useState({ partCode: "", name: "", quantity: "0", reorderLevel: "5" });
  const isStaff = user.role === "ADMIN" || user.role === "MANAGER";
  const canConsume = user.role === "TECHNICIAN" || isStaff;

  const load = useCallback(() => {
    api<InventoryItem[]>("/inventory").then(setItems).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
    if (canConsume) api<WorkOrder[]>("/work-orders").then(setWorkOrders).catch(() => {});
  }, [load, canConsume]);

  async function run(fn: () => Promise<unknown>) {
    setError("");
    try { await fn(); load(); } catch (e) { setError((e as Error).message); }
  }

  function createPart(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await api("/inventory", {
        method: "POST",
        body: { ...newPart, quantity: Number(newPart.quantity), reorderLevel: Number(newPart.reorderLevel) },
      });
      setNewPart({ partCode: "", name: "", quantity: "0", reorderLevel: "5" });
    });
  }

  const restock = (id: number, quantity: number) =>
    run(() => api(`/inventory/${id}/restock`, { method: "POST", body: { quantity } }));

  const doConsume = (id: number) => {
    const entry = consume[id];
    if (!entry?.qty || !entry?.workOrderId) return;
    run(() =>
      api(`/inventory/${id}/consume`, {
        method: "POST",
        body: { quantity: Number(entry.qty), workOrderId: Number(entry.workOrderId) },
      })
    );
  };

  return (
    <div>
      <h2>Spare parts inventory</h2>
      {error && <p className="error">{error}</p>}

      {isStaff && (
        <form className="card row" onSubmit={createPart}>
          <input placeholder="partCode" value={newPart.partCode} onChange={(e) => setNewPart({ ...newPart, partCode: e.target.value })} required />
          <input placeholder="name" value={newPart.name} onChange={(e) => setNewPart({ ...newPart, name: e.target.value })} required />
          <input placeholder="quantity" type="number" min={0} value={newPart.quantity} onChange={(e) => setNewPart({ ...newPart, quantity: e.target.value })} />
          <input placeholder="reorder level" type="number" min={0} value={newPart.reorderLevel} onChange={(e) => setNewPart({ ...newPart, reorderLevel: e.target.value })} />
          <button className="primary">Add part</button>
        </form>
      )}

      {items.map((i) => (
        <div key={i.id} className="card">
          <div className="between">
            <strong>{i.partCode} – {i.name}</strong>
            <span className={i.lowStock ? "badge REJECTED" : "badge APPROVED"}>
              {i.quantity} in stock{i.lowStock ? " · LOW" : ""}
            </span>
          </div>

          {isStaff && (
            <div className="row">
              <button onClick={() => restock(i.id, 10)}>+10 (restock)</button>
            </div>
          )}

          {canConsume && (
            <div className="row">
              <select
                value={consume[i.id]?.workOrderId ?? ""}
                onChange={(e) => setConsume({ ...consume, [i.id]: { ...consume[i.id], qty: consume[i.id]?.qty ?? "1", workOrderId: e.target.value } })}
              >
                <option value="">Use on work order…</option>
                {workOrders.map((w) => <option key={w.id} value={w.id}>#{w.id} {w.request.title}</option>)}
              </select>
              <input
                type="number" min={1} style={{ width: 80 }}
                value={consume[i.id]?.qty ?? "1"}
                onChange={(e) => setConsume({ ...consume, [i.id]: { ...consume[i.id], workOrderId: consume[i.id]?.workOrderId ?? "", qty: e.target.value } })}
              />
              <button className="primary" onClick={() => doConsume(i.id)}>Record use</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
