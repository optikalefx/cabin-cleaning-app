import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAME, readSessionToken } from "@/lib/session-token";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(COOKIE_NAME)?.value;
  const person = await readSessionToken(token);
  const loggingIn = pathname === "/login";

  if (loggingIn) {
    if (!person) return NextResponse.next();
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (!person) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|ico)$).*)"],
};
