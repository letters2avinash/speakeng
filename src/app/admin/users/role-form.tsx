"use client";

import { useState, useTransition } from "react";
import { setRoleAction } from "../actions";

export function RoleForm({ userId, role }: { userId: string; role: string }) {
  const [value, setValue] = useState(role);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-2">
      <select aria-label="Role" value={value} onChange={(e) => setValue(e.target.value)} className="rounded-lg border border-ink-200 px-2 py-1.5">
        {["learner", "team", "moderator", "admin"].map((r) => <option key={r} value={r}>{r}</option>)}
      </select>
      <button type="button" disabled={pending || value === role} onClick={() => start(async () => setMsg((await setRoleAction(userId, value as "learner")).ok ? "saved" : "failed"))} className="min-h-9 rounded-lg border border-ink-950 px-2 text-xs font-semibold disabled:opacity-40">Save</button>
      {msg && <span className="text-xs">{msg}</span>}
    </div>
  );
}
