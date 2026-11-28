import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { respondAsPersona } from "@/lib/ai";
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

  const { pitchId, message } = await request.json();
  if (typeof pitchId !== "string" || typeof message !== "string" || !message.trim()) {
    return NextResponse.json({ error: "pitchId and message are required" }, { status: 400 });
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
  const withFounderReply: Message[] = [
    ...history,
    { speaker: "founder", text: message, at: new Date().toISOString() },
  ];

  const repliesSoFar = history.filter((m) => m.speaker !== "founder").length;
  const nextPersona = PERSONAS[repliesSoFar % PERSONAS.length];
  let replyText: string;
  try {
    replyText = await respondAsPersona(nextPersona, pitch.business_description, withFounderReply);
  } catch {
    return NextResponse.json({ error: "The investor panel couldn't respond — try again." }, { status: 502 });
  }

  const updatedMessages: Message[] = [
    ...withFounderReply,
    { speaker: nextPersona.id, text: replyText, at: new Date().toISOString() },
  ];

  const { error: updateError } = await supabase
    .from("pitches")
    .update({ messages: updatedMessages, updated_at: new Date().toISOString() })
    .eq("id", pitchId)
    .eq("user_id", user.id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ messages: updatedMessages });
}
