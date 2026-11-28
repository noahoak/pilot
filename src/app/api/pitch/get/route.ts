import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const pitchId = searchParams.get("id");
  if (!pitchId) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const { data: pitch, error } = await supabase
    .from("pitches")
    .select("id, business_description, messages, verdicts, status")
    .eq("id", pitchId)
    .eq("user_id", user.id)
    .single();

  if (error || !pitch) {
    return NextResponse.json({ error: "Pitch not found" }, { status: 404 });
  }

  return NextResponse.json({
    id: pitch.id,
    businessDescription: pitch.business_description,
    messages: pitch.messages ?? [],
    verdicts: pitch.verdicts,
    status: pitch.status,
  });
}
