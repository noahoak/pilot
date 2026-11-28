import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PitchApp from "./pitch-app";

// Every visit needs a fresh session + pitch read, so there's no static shell
// worth prerendering here.
export const instant = false;

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: pitch } = await supabase
    .from("pitches")
    .select("id, business_description, messages, verdicts, status")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: history } = await supabase
    .from("pitches")
    .select("id, business_description, verdicts, created_at")
    .eq("user_id", user.id)
    .eq("status", "finished")
    .order("created_at", { ascending: false })
    .limit(10);

  return (
    <PitchApp
      email={user.email ?? ""}
      firstName={typeof user.user_metadata?.first_name === "string" ? user.user_metadata.first_name : ""}
      initialPitch={
        pitch
          ? {
              id: pitch.id,
              businessDescription: pitch.business_description,
              messages: pitch.messages ?? [],
              verdicts: pitch.verdicts,
              status: pitch.status,
            }
          : null
      }
      history={(history ?? []).map((p) => ({
        id: p.id,
        businessDescription: p.business_description,
        verdicts: p.verdicts ?? [],
        createdAt: p.created_at,
      }))}
    />
  );
}
