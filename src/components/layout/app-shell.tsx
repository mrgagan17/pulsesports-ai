"use client";

import { useState } from "react";
import { Navbar } from "./navbar";
import { AskAnalystSidebar } from "@/components/ai/ask-analyst-sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [analystOpen, setAnalystOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar onOpenAnalyst={() => setAnalystOpen(true)} />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
      <AskAnalystSidebar
        open={analystOpen}
        onClose={() => setAnalystOpen(false)}
      />
    </div>
  );
}
