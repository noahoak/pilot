"use client";

import { useState } from "react";
import { ArrowRight, Loader2, LogOut, Send, Check, X, RefreshCw, History, ArrowLeft } from "lucide-react";
import { PERSONAS } from "@/lib/personas";
import { Message, Verdict } from "@/lib/types";

type HistoryItem = {
  id: string;
  businessDescription: string;
  verdicts: Verdict[];
  createdAt: string;
};

type Props = {
  email: string;
  firstName: string;
  initialPitch: {
    id: string;
    businessDescription: string;
    messages: Message[];
    verdicts: Verdict[] | null;
    status: "active" | "finished";
  } | null;
  history: HistoryItem[];
};

const personaById = new Map(PERSONAS.map((p) => [p.id, p]));

function verdictSummary(verdicts: Verdict[]) {
  const investCount = verdicts.filter((v) => v.invest).length;
  return `${investCount}/${verdicts.length} would invest`;
}

function MessageList({ messages }: { messages: Message[] }) {
  const titleById = personaById;
  return (
    <div className="space-y-3">
      {messages.map((m, i) => {
        const persona = m.speaker === "founder" ? null : titleById.get(m.speaker);
        return (
          <div key={i} className={`flex ${m.speaker === "founder" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm ${
                m.speaker === "founder" ? "bg-slate-900 text-white" : "bg-white border border-slate-200"
              }`}
            >
              {persona && (
                <p className={`mb-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${persona.color}`}>
                  {persona.name}
                </p>
              )}
              <p className={m.speaker === "founder" ? "text-white" : "text-slate-800"}>{m.text}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function VerdictGrid({ verdicts }: { verdicts: Verdict[] }) {
  return (
    <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
      {verdicts.map((v) => {
        const persona = personaById.get(v.personaId);
        return (
          <div key={v.personaId} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className={`mb-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${persona?.color}`}>
              {persona?.name}
            </p>
            <p className="flex items-center gap-1 text-sm font-semibold">
              {v.invest ? (
                <>
                  <Check size={14} className="text-emerald-600" />
                  <span className="text-emerald-700">Would invest</span>
                </>
              ) : (
                <>
                  <X size={14} className="text-red-600" />
                  <span className="text-red-700">Would pass</span>
                </>
              )}
              <span className="ml-auto text-slate-400">{v.score}/10</span>
            </p>
            <p className="mt-1 text-xs text-slate-600">{v.note}</p>
          </div>
        );
      })}
    </div>
  );
}

export default function PitchApp({ email, firstName, initialPitch, history }: Props) {
  const [pitchId, setPitchId] = useState<string | null>(initialPitch?.id ?? null);
  const [businessDescription, setBusinessDescription] = useState(initialPitch?.businessDescription ?? "");
  const [messages, setMessages] = useState<Message[]>(initialPitch?.messages ?? []);
  const [verdicts, setVerdicts] = useState<Verdict[] | null>(initialPitch?.verdicts ?? null);
  const [draft, setDraft] = useState("");
  const [starting, setStarting] = useState(false);
  const [sending, setSending] = useState(false);
  const [ending, setEnding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [viewing, setViewing] = useState<{
    businessDescription: string;
    messages: Message[];
    verdicts: Verdict[] | null;
  } | null>(null);
  const [loadingHistoryId, setLoadingHistoryId] = useState<string | null>(null);

  async function startPitch(e: React.FormEvent) {
    e.preventDefault();
    if (!businessDescription.trim() || starting) return;
    setStarting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/pitch/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessDescription }),
      });
      const data = await res.json();
      if (data.error) {
        setErrorMsg(data.error);
        return;
      }
      setPitchId(data.pitchId);
      setMessages(data.messages);
    } catch {
      setErrorMsg("Something went wrong. Try again.");
    } finally {
      setStarting(false);
    }
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || sending || !pitchId) return;
    setSending(true);
    setErrorMsg(null);
    const founderMessage = draft;
    setDraft("");
    try {
      const res = await fetch("/api/pitch/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pitchId, message: founderMessage }),
      });
      const data = await res.json();
      if (data.error) {
        setErrorMsg(data.error);
        return;
      }
      setMessages(data.messages);
    } catch {
      setErrorMsg("Something went wrong. Try again.");
    } finally {
      setSending(false);
    }
  }

  async function endPitch() {
    if (!pitchId || ending) return;
    setEnding(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/pitch/verdict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pitchId }),
      });
      const data = await res.json();
      if (data.error) {
        setErrorMsg(data.error);
        return;
      }
      setVerdicts(data.verdicts);
    } catch {
      setErrorMsg("Something went wrong. Try again.");
    } finally {
      setEnding(false);
    }
  }

  async function startOver() {
    // An unfinished pitch has no verdict worth keeping — discard it server
    // side so it doesn't silently reappear on the next page load. A
    // finished one already has its verdict saved, so this is just a
    // client-side reset back to the start form.
    if (pitchId && !verdicts) {
      fetch("/api/pitch/abandon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pitchId }),
      }).catch(() => {
        // best-effort — worst case the abandoned pitch just sits there unfinished
      });
    }
    setPitchId(null);
    setBusinessDescription("");
    setMessages([]);
    setVerdicts(null);
    setErrorMsg(null);
  }

  async function viewHistoryItem(id: string) {
    setLoadingHistoryId(id);
    try {
      const res = await fetch(`/api/pitch/get?id=${id}`);
      const data = await res.json();
      if (data.error) return;
      setViewing({ businessDescription: data.businessDescription, messages: data.messages, verdicts: data.verdicts });
    } finally {
      setLoadingHistoryId(null);
    }
  }

  const greeting = firstName ? `Hey ${firstName}` : "Hey there";

  return (
    <main className="flex-1 bg-slate-50">
      <div className="mx-auto max-w-3xl px-6 py-16">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Pilot</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{greeting}</h1>
            <p className="mt-2 text-slate-600">
              Pitch your idea to a panel of AI investors. They&apos;ll grill you back and forth, then give you a
              real verdict.
            </p>
          </div>
          <form action="/auth/signout" method="post" className="shrink-0 pt-1 text-right">
            <p className="mb-1 text-xs text-slate-400">{email}</p>
            <button
              type="submit"
              className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <LogOut size={12} /> Sign out
            </button>
          </form>
        </div>

        {viewing ? (
          <div className="mt-8">
            <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
              <p className="text-sm font-medium text-slate-900">&quot;{viewing.businessDescription}&quot;</p>
              <button
                onClick={() => setViewing(null)}
                className="flex shrink-0 items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600"
              >
                <ArrowLeft size={12} /> Back
              </button>
            </div>
            <MessageList messages={viewing.messages} />
            {viewing.verdicts && <VerdictGrid verdicts={viewing.verdicts} />}
          </div>
        ) : !pitchId ? (
          <div className="mt-8">
            <form onSubmit={startPitch} className="space-y-3">
              <textarea
                value={businessDescription}
                onChange={(e) => setBusinessDescription(e.target.value)}
                placeholder="Paste your pitch here"
                rows={4}
                className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-black placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              {errorMsg && <p className="text-sm text-red-700">{errorMsg}</p>}
              <button
                type="submit"
                disabled={starting || !businessDescription.trim()}
                className="flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-medium text-white disabled:opacity-40"
              >
                {starting ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
                Start the pitch
              </button>
            </form>

            {history.length > 0 && (
              <div className="mt-10">
                <h2 className="mb-3 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <History size={12} /> Past pitches
                </h2>
                <div className="space-y-2">
                  {history.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm text-slate-900">&quot;{h.businessDescription}&quot;</p>
                        <p className="text-xs text-slate-400">
                          {new Date(h.createdAt).toLocaleDateString()} · {verdictSummary(h.verdicts)}
                        </p>
                      </div>
                      <button
                        onClick={() => viewHistoryItem(h.id)}
                        disabled={loadingHistoryId === h.id}
                        className="flex shrink-0 items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 disabled:opacity-40"
                      >
                        {loadingHistoryId === h.id ? <Loader2 size={12} className="animate-spin" /> : null}
                        View
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-8">
            <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
              <p className="text-sm font-medium text-slate-900">&quot;{businessDescription}&quot;</p>
              <button
                onClick={startOver}
                className="flex shrink-0 items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600"
              >
                <RefreshCw size={12} /> Start over
              </button>
            </div>

            <MessageList messages={messages} />

            {verdicts ? (
              <VerdictGrid verdicts={verdicts} />
            ) : (
              <div className="mt-4 space-y-2">
                <form onSubmit={sendMessage} className="flex gap-2">
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Your response..."
                    className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-black placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-40"
                  >
                    {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                  </button>
                </form>
                {errorMsg && <p className="text-sm text-red-700">{errorMsg}</p>}
                <button
                  onClick={endPitch}
                  disabled={ending || messages.length < 2}
                  className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 disabled:opacity-40"
                >
                  {ending ? <Loader2 size={12} className="animate-spin" /> : null}
                  End pitch &amp; get verdict
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
