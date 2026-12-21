import { FormEvent, useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { Asset, User } from "../types";

export default function Assets({ user }: { user: User }) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ assetCode: "", name: "", category: "", location: "" });
  const canCreate = user.role === "ADMIN" || user.role === "MANAGER";

  const load = useCallback(() => {
    api<Asset[]>(`/assets?search=${encodeURIComponent(search)}`).then(setAssets).catch((e) => setError(e.message));
  }, [search]);
  useEffect(load, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api("/assets", { method: "POST", body: form });
      setForm({ assetCode: "", name: "", category: "", location: "" });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div>
      <h2>Assets</h2>
      <input placeholder="Search by name, code or category" value={search} onChange={(e) => setSearch(e.target.value)} />
      {error && <p className="error">{error}</p>}
      {canCreate && (
        <form className="card row" onSubmit={create}>
          {(["assetCode", "name", "category", "location"] as const).map((k) => (
            <input key={k} placeholder={k} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} required />
          ))}
          <button className="primary">Add asset</button>
        </form>
      )}
      <table>
        <thead><tr><th>Code</th><th>Name</th><th>Category</th><th>Location</th><th>Condition</th></tr></thead>
        <tbody>
          {assets.map((a) => (
            <tr key={a.id}><td>{a.assetCode}</td><td>{a.name}</td><td>{a.category}</td><td>{a.location}</td><td>{a.condition}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
