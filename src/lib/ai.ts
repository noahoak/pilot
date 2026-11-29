import { GoogleGenAI } from "@google/genai";
import { Persona } from "./personas";
import { Message, Verdict } from "./types";

// Flash-lite first: on the free tier, gemini-pro-latest reliably hits its
// daily quota before anything else, so trying it first just adds a slow,
// guaranteed-to-fail hop in front of the model that actually responds.
// Quality-first order is restored automatically once the key has quota
// (e.g. on a paid plan) since that's when pro actually succeeds and the
// cascade never reaches past it.
const MODEL_CASCADE = ["gemini-flash-lite-latest", "gemini-flash-latest", "gemini-pro-latest"];
// A slow or overloaded model should fail over to the next one quickly rather
// than hang — Gemini rejects timeouts under 10s, so this stays just above
// that floor instead of the more conservative 15s used elsewhere.
const TIMEOUT_MS = 11_000;

function transcript(history: Message[]): string {
  return history.map((m) => `${m.speaker === "founder" ? "Founder" : m.speaker}: ${m.text}`).join("\n");
}

export async function respondAsPersona(
  persona: Persona,
  businessDescription: string,
  history: Message[]
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return `(sample reply — no API key set) That's an interesting claim about "${businessDescription}" — walk me through how you'd actually defend that.`;
  }

  const client = new GoogleGenAI({ apiKey });
  const prompt = `The business being pitched: ${businessDescription}\n\nConversation so far:\n${transcript(
    history
  )}\n\nAsk your next question.`;

  if (persona.grounded) {
    try {
      const grounded = await client.models.generateContent({
        model: MODEL_CASCADE[0],
        contents: prompt,
        config: {
          systemInstruction: persona.systemPrompt,
          temperature: persona.temperature,
          tools: [{ googleSearch: {} }],
          httpOptions: { timeout: TIMEOUT_MS },
        },
      });
      if (grounded.text) return grounded.text.trim();
    } catch (err) {
      console.error("Grounded persona reply failed, falling back to ungrounded:", err);
    }
  }

  for (const model of MODEL_CASCADE) {
    try {
      const result = await client.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: persona.systemPrompt,
          temperature: persona.temperature,
          httpOptions: { timeout: TIMEOUT_MS },
        },
      });
      if (result.text) return result.text.trim();
    } catch (err) {
      console.error(`Gemini model ${model} failed for ${persona.id}, trying next:`, err);
      continue;
    }
  }
  throw new Error(`All models failed to respond as ${persona.id}`);
}

const VERDICT_SYSTEM_PROMPT = `You are reviewing a completed pitch conversation as one investor on a panel, in
character per your own persona instructions already given. Decide: would you actually invest? Respond with
ONLY valid JSON, no other text, in this exact shape:
{ "invest": true | false, "score": 0-10, "note": "one short sentence explaining your verdict, in character" }`;

export async function getVerdict(
  persona: Persona,
  businessDescription: string,
  history: Message[]
): Promise<Verdict> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { personaId: persona.id, invest: false, score: 5, note: "No API key set — sample verdict." };
  }

  const client = new GoogleGenAI({ apiKey });
  const prompt = `The business pitched: ${businessDescription}\n\nFull conversation:\n${transcript(history)}`;

  for (const model of MODEL_CASCADE) {
    try {
      const result = await client.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: `${persona.systemPrompt}\n\n${VERDICT_SYSTEM_PROMPT}`,
          responseMimeType: "application/json",
          temperature: 0.4,
          httpOptions: { timeout: TIMEOUT_MS },
        },
      });
      if (!result.text) continue;
      const parsed = JSON.parse(result.text);
      if (typeof parsed.invest === "boolean" && typeof parsed.score === "number") {
        return { personaId: persona.id, invest: parsed.invest, score: parsed.score, note: parsed.note ?? "" };
      }
    } catch (err) {
      console.error(`Gemini model ${model} failed on verdict for ${persona.id}, trying next:`, err);
      continue;
    }
  }
  return { personaId: persona.id, invest: false, score: 0, note: "Verdict unavailable." };
}
