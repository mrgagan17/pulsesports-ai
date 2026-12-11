"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Bot, Lock, Send, Sparkles, Wrench, X } from "lucide-react";
import { Badge, Button, Input } from "@/components/ui/primitives";
import type { QueryAgentResponse } from "@/lib/agents/query-agent";
import { InlineChart } from "./inline-chart";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  response?: QueryAgentResponse;
}

const SUGGESTED_PROMPTS = [
  "Compare Arsenal's form vs. Liverpool's last 5 games",
  "When is my favorite team's next game and who is their top scorer?",
  "Show me the EPL standings and top goal differentials"
];

export function AskAnalystSidebar({
  open,
  onClose
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { data: session, status } = useSession();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Ask me anything about live matches, team form, standings stakes, or player stats. I gather live sports data and saved tactical insights to answer."
    }
  ]);

  async function askQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/agents/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Analyst request failed");
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.answerMarkdown,
          response: data as QueryAgentResponse
        }
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: `Error: ${(err as Error).message}`
        }
      ]);
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  const isAuthenticated = status === "authenticated" && Boolean(session?.user);

  return (
    <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-[#108a00]">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Ask the Analyst</h2>
            <p className="text-[11px] text-slate-500">
              AI Sports Intelligence
            </p>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close Analyst">
          <X className="h-4 w-4" />
        </Button>
      </div>

      {!isAuthenticated ? (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-[#108a00]">
            <Lock className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            Sign in to Ask the AI Analyst
          </h3>
          <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-600">
            Public live scores and standings are free for everyone. Sign in to run autonomous LangGraph queries, compare team form, and generate custom charts.
          </p>
          <Link href="/login" onClick={onClose} className="mt-5">
            <Button className="rounded-full px-6">Sign In / Create Account</Button>
          </Link>
        </div>
      ) : (
        <>
          <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/50 p-4">
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => askQuestion(prompt)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs text-slate-700 shadow-sm transition hover:border-[#108a00] hover:text-[#108a00]"
                >
                  <Sparkles className="mr-1 inline h-3 w-3 text-[#108a00]" />
                  {prompt}
                </button>
              ))}
            </div>

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl p-3 text-sm ${
                  msg.role === "user"
                    ? "ml-8 border border-emerald-200 bg-emerald-50 text-slate-900"
                    : "mr-2 border border-slate-200 bg-white text-slate-800 shadow-sm"
                }`}
              >
                <div className="whitespace-pre-wrap leading-relaxed text-[13px]">
                  {msg.text}
                </div>

                {msg.response?.toolsCalled?.length ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <Wrench className="h-3 w-3 text-slate-400" />
                    {msg.response.toolsCalled.map((tool) => (
                      <Badge key={tool} variant="secondary" className="text-[10px]">
                        {tool}
                      </Badge>
                    ))}
                    <span className="ml-auto text-[10px] text-slate-400">
                      {msg.response.modelUsed}
                    </span>
                  </div>
                ) : null}

                {msg.response?.table ? (
                  <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
                    <p className="border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
                      {msg.response.table.title}
                    </p>
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          {msg.response.table.columns.map((col) => (
                            <th key={col} className="px-2.5 py-1.5 font-medium">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {msg.response.table.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-2.5 py-1.5 tabular-nums text-slate-800">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}

                {msg.response?.chart ? <InlineChart chart={msg.response.chart} /> : null}
              </div>
            ))}

            {loading && (
              <div className="mr-2 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-500">
                Analyzing live stats &amp; team form...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about form, fixtures, players..."
              disabled={loading}
            />
            <Button type="submit" size="icon" disabled={loading || !input.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </>
      )}
    </aside>
  );
}
