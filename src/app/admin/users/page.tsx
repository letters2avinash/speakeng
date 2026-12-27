import { requireArea } from "@/lib/admin/guard";
import { createServiceSupabase } from "@/lib/supabase/server";
import { RoleForm } from "./role-form";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  await requireArea("users");
  const admin = createServiceSupabase();
  const { data } = await admin.from("profiles").select("id, display_name, handle, role, age_band, is_minor, consent_status, created_at, deleted_at").order("created_at", { ascending: false }).limit(100);
  return (
    <section>
      <h1 className="text-2xl font-bold">Users</h1>
      <p className="mt-1 text-sm text-ink-700">Most recent 100. Minors are marked. Change roles with care: every change is logged.</p>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-ink-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-ink-50 text-ink-500"><tr><th className="px-3 py-2">Name</th><th>Handle</th><th>Age band</th><th>Consent</th><th>Role</th><th>Joined</th></tr></thead>
          <tbody>
            {(data ?? []).map((u) => (
              <tr key={u.id} className="border-t border-ink-100 align-top">
                <td className="px-3 py-2">{u.display_name}{u.deleted_at && <span className="ml-2 text-xs text-danger-600">deleted</span>}</td>
                <td>{u.handle ?? "–"}</td>
                <td>{u.age_band}{u.is_minor ? " · minor" : ""}</td>
                <td>{u.consent_status}</td>
                <td><RoleForm userId={u.id} role={u.role} /></td>
                <td className="whitespace-nowrap text-ink-500">{new Date(u.created_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
