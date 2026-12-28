import { NextResponse, type NextRequest } from "next/server";
import { refreshSession } from "@/lib/supabase/middleware";

/** Routes that need a signed-in learner. Role checks happen in each page (requireRole). */
// /checkout is not listed: the checkout page sends guests to sign-in and keeps the plan in the address.
const PROTECTED = ["/dashboard", "/account", "/admin", "/community/new"];

export async function middleware(request: NextRequest) {
  const { response, userId } = await refreshSession(request);
  const path = request.nextUrl.pathname;
  const needsAuth = PROTECTED.some((p) => path === p || path.startsWith(p + "/"));
  if (needsAuth && !userId) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/sign-in";
    url.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/|icons/|sw.js|manifest.webmanifest|.*\\.(?:png|jpg|svg|webp|ico|css|js)$).*)"],
};
