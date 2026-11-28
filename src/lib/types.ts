export type Message = {
  speaker: "founder" | string; // "founder" or a persona id
  text: string;
  at: string;
};

export type Verdict = {
  personaId: string;
  invest: boolean;
  score: number; // 0-10
  note: string;
};

export type Pitch = {
  id: string;
  businessDescription: string;
  messages: Message[];
  verdicts: Verdict[] | null;
  status: "active" | "finished";
};
