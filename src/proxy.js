import { NextResponse } from "next/server";
import { verifySessionToken } from "@/lib/session";

export async function proxy(request) {
  const token = request.cookies.get("provider_session")?.value;
  const session = await verifySessionToken(token);
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", request.nextUrl.pathname);

  if (!session) {
    return NextResponse.redirect(loginUrl);
  }

  if (
    request.nextUrl.pathname.startsWith("/admin") &&
    session.role !== "ADMIN"
  ) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (
    request.nextUrl.pathname.startsWith("/test-tools") &&
    session.role !== "ADMIN"
  ) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/provider-dashboard/:path*",
    "/admin/:path*",
    "/test-tools/:path*",
  ],
};
