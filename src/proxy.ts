import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { getSupabaseConfig } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  const { url, anonKey } = getSupabaseConfig();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, anonKey, {
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });

        Object.entries(headers).forEach(([name, value]) => {
          response.headers.set(name, value);
        });
      },
    },
  });

  const claimsResult = await supabase.auth.getClaims();
  const claims = claimsResult.data?.claims;

  if (claims?.sub) {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("dihapus_pada")
      .eq("user_id", claims.sub)
      .maybeSingle();

    if (error) {
      throw new Error("Status penghapusan akun tidak dapat diperiksa.");
    }

    if (
      profile?.dihapus_pada &&
      ![
        "/akun",
        "/akun/penghapusan",
        "/api/account",
        "/api/auth/signout",
      ].includes(request.nextUrl.pathname) &&
      !["/kebijakan-privasi", "/ketentuan-layanan"].includes(
        request.nextUrl.pathname,
      )
    ) {
      if (request.nextUrl.pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "AKUN_DIJADWALKAN_DIHAPUS" },
          { status: 403, headers: { "Cache-Control": "no-store" } },
        );
      }
      return NextResponse.redirect(new URL("/akun", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
