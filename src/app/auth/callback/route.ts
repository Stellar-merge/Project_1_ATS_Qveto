import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function getPublicOrigin(request: Request, fallbackOrigin: string): string {
  const forwardedHost =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const forwardedProto = request.headers.get("x-forwarded-proto") ?? "http";

  if (forwardedHost && !forwardedHost.startsWith("0.0.0.0")) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  if (!fallbackOrigin.includes("0.0.0.0")) {
    return fallbackOrigin;
  }
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const publicOrigin = getPublicOrigin(request, origin);
  const code = searchParams.get("code");
  const errorDesc = searchParams.get("error_description");
  const rawRole = searchParams.get("role");
  const role = rawRole === "HR" ? "HR" : rawRole === "CANDIDATE" ? "CANDIDATE" : "";

  if (errorDesc) {
    return NextResponse.redirect(
      `${publicOrigin}/login?error=${encodeURIComponent(errorDesc)}`
    );
  }

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const roleQuery = role ? `?role=${role}` : "";
      return NextResponse.redirect(`${publicOrigin}/auth/complete${roleQuery}`);
    }
    return NextResponse.redirect(
      `${publicOrigin}/login?error=${encodeURIComponent(error.message)}`
    );
  }

  return NextResponse.redirect(
    `${publicOrigin}/login?error=${encodeURIComponent("Missing OAuth authorization code")}`
  );
}
