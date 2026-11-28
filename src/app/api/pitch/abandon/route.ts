import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const { pitchId } = await request.json();
  if (typeof pitchId !== "string") {
    return NextResponse.json({ error: "pitchId is required" }, { status: 400 });
  }

  // "Start over" on an unfinished pitch discards it entirely rather than
  // cluttering history with an incomplete session that has no verdict.
  const { error } = await supabase.from("pitches").delete().eq("id", pitchId).eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
