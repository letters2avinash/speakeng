import Link from "next/link";
import { requireRole } from "@/lib/auth/session";

const NAV = [
  { href: "/admin", label: "Analytics", roles: ["admin"] },
  { href: "/admin/users", label: "Users", roles: ["admin"] },
  { href: "/admin/content", label: "Content", roles: ["admin"] },
  { href: "/admin/scoring", label: "Scoring review", roles: ["admin", "moderator"] },
  { href: "/admin/moderation", label: "Moderation", roles: ["admin", "moderator"] },
  { href: "/admin/live", label: "Live and team", roles: ["admin"] },
  { href: "/admin/money", label: "Payments", roles: ["admin"] },
  { href: "/admin/guarantee", label: "Guarantee", roles: ["admin"] },
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole(["admin", "moderator"], "/");
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 md:grid-cols-[200px_1fr]">
      <nav aria-label="Admin" className="flex flex-wrap gap-2 text-sm md:flex-col">
        {NAV.filter((n) => (n.roles as readonly string[]).includes(me.role)).map((n) => (
          <Link key={n.href} href={n.href} className="min-h-11 rounded-lg px-3 py-2 hover:bg-ink-100">{n.label}</Link>
        ))}
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
