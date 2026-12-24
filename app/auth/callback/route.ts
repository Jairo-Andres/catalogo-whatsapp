import { NextResponse, type NextRequest } from "next/server";
import { RECOVERY_PATH, startRecovery } from "@/lib/recovery";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/validators";

/** Enlaces de los correos (confirmar la cuenta o recuperar la contraseña): cambia el código por una sesión. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const recovery = next === RECOVERY_PATH;
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (recovery) await startRecovery(data.user.id);
      return NextResponse.redirect(new URL(next, request.url));
    }
  }
  return NextResponse.redirect(
    new URL(recovery ? "/login/recuperar?error=enlace" : "/login?error=enlace", request.url),
  );
}
