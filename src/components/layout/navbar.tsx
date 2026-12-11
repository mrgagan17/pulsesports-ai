"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useState } from "react";
import {
  Activity,
  Bot,
  ChevronDown,
  Lock,
  LogOut,
  Search
} from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const SECONDARY_LINKS = [
  { label: "Live Arena", href: "/" },
  { label: "Premier League", href: "/standings?league=epl" },
  { label: "Champions League", href: "/standings?league=ucl" },
  { label: "NBA Basketball", href: "/standings?league=nba" },
  { label: "NFL Football", href: "/standings?league=nfl" },
  { label: "Teams & Alerts", href: "/profile" }
];

export function Navbar({ onOpenAnalyst }: { onOpenAnalyst: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const [searchTerm, setSearchTerm] = useState("");
  const [searchScope, setSearchScope] = useState("Matches");

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    if (searchScope === "Players") {
      router.push(`/standings?q=${encodeURIComponent(searchTerm.trim())}`);
    } else {
      router.push(`/?q=${encodeURIComponent(searchTerm.trim())}`);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      {/* Row 1: Primary Marketplace-style Top Bar */}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#108a00] text-white">
              <Activity className="h-4 w-4" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              sports<span className="text-[#108a00]">AI</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-5 lg:flex">
            <Link
              href="/"
              className={cn(
                "flex items-center gap-1 text-sm font-medium transition-colors",
                pathname === "/" || pathname.startsWith("/matches")
                  ? "text-[#108a00]"
                  : "text-slate-700 hover:text-[#108a00]"
              )}
            >
              Live Scores <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link
              href="/standings"
              className={cn(
                "flex items-center gap-1 text-sm font-medium transition-colors",
                pathname.startsWith("/standings")
                  ? "text-[#108a00]"
                  : "text-slate-700 hover:text-[#108a00]"
              )}
            >
              Standings & Stats <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link
              href="/profile"
              className={cn(
                "flex items-center gap-1 text-sm font-medium transition-colors",
                pathname.startsWith("/profile")
                  ? "text-[#108a00]"
                  : "text-slate-700 hover:text-[#108a00]"
              )}
            >
              {!session?.user && <Lock className="h-3 w-3 opacity-70" />}
              Teams &amp; Alerts
            </Link>
          </nav>
        </div>

        {/* Center/Right Search Pill + Actions */}
        <div className="flex items-center gap-3">
          <form
            onSubmit={handleSearch}
            className="hidden items-center rounded-full border border-slate-300 bg-white pl-3 pr-1.5 py-1 md:flex focus-within:border-[#108a00]"
          >
            <Search className="mr-2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search teams, matches..."
              className="w-40 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none lg:w-52"
            />
            <span className="mx-2 h-5 w-px bg-slate-200" />
            <select
              value={searchScope}
              onChange={(e) => setSearchScope(e.target.value)}
              aria-label="Search scope"
              className="bg-transparent pr-2 text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="Matches">Matches</option>
              <option value="Players">Players</option>
            </select>
          </form>

          {session?.user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/profile"
                className="hidden text-sm font-medium text-slate-700 hover:text-[#108a00] sm:inline"
              >
                {session.user.name ?? session.user.email}
              </Link>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => signOut({ callbackUrl: "/" })}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Link
              href="/login"
              className="px-2 text-sm font-medium text-slate-700 hover:text-[#108a00]"
            >
              Log in
            </Link>
          )}

          <Button
            onClick={onOpenAnalyst}
            size="lg"
            className="h-9 rounded-full bg-[#108a00] px-5 text-sm font-semibold text-white hover:bg-[#14a800]"
          >
            {session?.user ? (
              <Bot className="h-4 w-4" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            Ask Analyst
          </Button>
        </div>
      </div>

      {/* Row 2: Secondary Category / League Bar */}
      <div className="border-t border-slate-100 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-4 py-2.5 text-xs font-medium text-slate-600 sm:px-6">
          <span className="shrink-0 font-semibold text-slate-900 pr-2 border-r border-slate-200">
            Sports Catalog
          </span>
          {SECONDARY_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="shrink-0 transition-colors hover:text-[#108a00]"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}
