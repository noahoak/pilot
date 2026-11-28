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

  const { businessDescription } = await request.json();
  if (typeof businessDescription !== "string" || !businessDescription.trim()) {
    return NextResponse.json({ error: "A business description is required" }, { status: 400 });
  }

  const opener = PERSONAS[0];
  let openingText: string;
  try {
    openingText = await respondAsPersona(opener, businessDescription, []);
  } catch {
    return NextResponse.json({ error: "The investor panel couldn't respond — try again." }, { status: 502 });
  }
  const messages: Message[] = [{ speaker: opener.id, text: openingText, at: new Date().toISOString() }];

  const { data, error } = await supabase
    .from("pitches")
    .insert({
      user_id: user.id,
      business_description: businessDescription,
      messages,
      status: "active",
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ pitchId: data.id, messages });
}
