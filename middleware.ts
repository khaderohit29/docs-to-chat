import { NextRequest, NextResponse } from "next/server";
import { auth } from "./auth";

export const runtime = "nodejs";

const PUBLIC_PATHS = new Set<string>(["/", "/sign-in", "/sign-up", "/verification-pending"]);

const isAssetRequest = (pathname: string) => {
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/static") ||
    pathname.startsWith("/favicon") ||
    pathname.endsWith(".png") ||
    pathname.endsWith(".jpg") ||
    pathname.endsWith(".jpeg") ||
    pathname.endsWith(".svg") ||
    pathname.endsWith(".ico") ||
    pathname.endsWith(".css") ||
    pathname.endsWith(".js")
  );
};

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isAssetRequest(pathname) || pathname.startsWith("/api/auth") || pathname.startsWith("/api/webhooks")) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const session = await auth.api.getSession({
    headers: request.headers,
  });

  const redirectToSignIn = () => {
    const signInUrl = new URL("/sign-in", request.url);
    if (pathname !== "/sign-in") {
      signInUrl.searchParams.set("redirect", `${pathname}${search}`);
    }
    return NextResponse.redirect(signInUrl);
  };

  if (PUBLIC_PATHS.has(pathname)) {
    if (!session?.session) {
      if (pathname === "/verification-pending") {
        return redirectToSignIn();
      }
      return NextResponse.next();
    }

    const status = session.user?.accountStatus;
    if (status && status !== "approved" && pathname !== "/verification-pending") {
      return NextResponse.redirect(new URL("/verification-pending", request.url));
    }

    if (pathname === "/verification-pending" && status === "approved") {
      return NextResponse.redirect(new URL("/", request.url));
    }

    return NextResponse.next();
  }

  if (!session?.session) {
    return redirectToSignIn();
  }

  const status = session.user?.accountStatus;
  if (status && status !== "approved" && pathname !== "/verification-pending") {
    return NextResponse.redirect(new URL("/verification-pending", request.url));
  }

  if (pathname === "/verification-pending" && status === "approved") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next|static|.*\\..*).*)"],
};

