import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getVerdict } from "@/lib/ai";
import { PERSONAS } from "@/lib/personas";
import { Message } from "@/lib/types";

export const maxDuration = 30;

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

  const { data: pitch, error: fetchError } = await supabase
    .from("pitches")
    .select("business_description, messages")
    .eq("id", pitchId)
    .eq("user_id", user.id)
    .single();

  if (fetchError || !pitch) {
    return NextResponse.json({ error: "Pitch not found" }, { status: 404 });
  }

  const history = (pitch.messages as Message[]) ?? [];
  const verdicts = await Promise.all(
    PERSONAS.map((persona) => getVerdict(persona, pitch.business_description, history))
  );

  const { error: updateError } = await supabase
    .from("pitches")
    .update({ verdicts, status: "finished", updated_at: new Date().toISOString() })
    .eq("id", pitchId)
    .eq("user_id", user.id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ verdicts });
}
