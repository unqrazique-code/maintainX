import { FormEvent, useState } from "react";
import { api, setToken } from "../api";
import type { User } from "../types";

export default function Login({ onLogin }: { onLogin: (u: User) => void }) {
  const [email, setEmail] = useState("manager@demo.com");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const res = await api<{ token: string; user: User }>("/auth/login", { method: "POST", body: { email, password } });
      setToken(res.token);
      onLogin(res.user);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form className="card login" onSubmit={submit}>
      <h2>MaintainX</h2>
      <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required /></label>
      <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required /></label>
      {error && <p className="error">{error}</p>}
      <button className="primary">Sign in</button>
      <p className="hint">Demo logins (password <code>password123</code>): admin@, manager@, tech1@, tech2@, employee@demo.com</p>
    </form>
  );
}
