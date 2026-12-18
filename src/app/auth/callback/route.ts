import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";
import { ensureCustomer } from "@/lib/customers";

// Target of the email links (account confirmation, password reset): trades the one-time code for a
// session cookie. A confirmed account gets its customer row here, from what was typed at /registro.
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await createServerSupabase();
    const { data } = await supabase.auth.exchangeCodeForSession(code);
    if (data.user) await ensureCustomer(data.user);
  }
  return NextResponse.redirect(new URL(safeNext(url.searchParams.get("next")), url.origin));
}
