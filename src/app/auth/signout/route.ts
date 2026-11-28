import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // 303 so the browser follows up with GET — the default 307 would replay
  // this as a POST to /login, which only has a GET handler.
  return NextResponse.redirect(new URL("/login", request.url), 303);
}
