import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";

export async function GET() {
  const supabase = createPublicClient();
  let dbReachable = false;

  try {
    const { error } = await supabase.auth.getSession();
    dbReachable = !error;
  } catch {
    dbReachable = false;
  }

  return NextResponse.json(
    {
      status: "ok",
      app: "DesiCart",
      supabaseConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
      authClientReady: dbReachable,
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
