import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;
  const refreshToken = request.cookies.get("weave_refresh_token")?.value;

  // Protected studio routes
  if (pathname.startsWith("/dashboard")) {
    if (!refreshToken) {
      const loginUrl = new URL("/login", request.url);
      const redirectPath = `${pathname}${search}`;
      if (redirectPath !== "/dashboard") {
        loginUrl.searchParams.set("redirect", redirectPath);
      }
      return NextResponse.redirect(loginUrl);
    }
  }

  // Auth pages: clear stale cookie if reauth was requested, otherwise redirect active session to dashboard
  if (pathname === "/login" || pathname === "/signup") {
    if (searchParams.get("reauth") === "1") {
      const res = NextResponse.next();
      res.cookies.delete("weave_refresh_token");
      return res;
    }
    if (refreshToken) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/login", "/signup"],
};

