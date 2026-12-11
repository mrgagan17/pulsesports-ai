import { NextRequest } from "next/server";
import { env, type SportsProviderName } from "@/lib/env";
import { SportsDataService } from "@/lib/sports/service";
import { tickSimulator } from "@/lib/sports/simulator";
import {
  generateMomentumCommentary,
  getRecentMomentumInsights
} from "@/lib/agents/momentum-agent";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Real-Time Engine via Server-Sent Events (SSE):
 * Pushes live score snapshots, play-by-play updates, and Live Momentum Agent insights
 * every 5 seconds without burning upstream API rate limits (reads from smart cache / simulator).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const matchId = searchParams.get("matchId") ?? undefined;
  const providerParam = searchParams.get("provider") as SportsProviderName | null;
  const activeProvider = providerParam ?? env.sportsProvider;
  const simulate = searchParams.get("simulate") !== "false";

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;

      const sendEvent = (eventName: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          closed = true;
        }
      };

      // Initial snapshot
      try {
        const matchesRes = await SportsDataService.getMatches({
          provider: activeProvider
        });
        const detail = matchId
          ? (
              await SportsDataService.getMatchDetail(matchId, {
                provider: activeProvider
              })
            ).data
          : null;

        const rawInsights = getRecentMomentumInsights(matchId);
        const filteredInsights =
          activeProvider === "mock"
            ? rawInsights.filter((i) => i.matchId.startsWith("sim-"))
            : rawInsights.filter((i) => !i.matchId.startsWith("sim-"));

        sendEvent("snapshot", {
          matches: matchesRes.data,
          matchDetail: detail,
          insights: filteredInsights,
          cacheStatus: matchesRes.cacheStatus,
          provider: activeProvider,
          timestamp: new Date().toISOString()
        });
      } catch (err) {
        sendEvent("error", { message: (err as Error).message });
      }

      const interval = setInterval(async () => {
        if (closed) {
          clearInterval(interval);
          return;
        }

        try {
          if (simulate && activeProvider === "mock") {
            const ticked = tickSimulator();
            for (const item of ticked.newEvents) {
              const insight = await generateMomentumCommentary(
                item.match,
                item.event
              );
              sendEvent("momentum", insight);
            }
          }

          const matchesRes = await SportsDataService.getMatches({
            provider: activeProvider,
            bypassCache: activeProvider === "mock"
          });
          const detail = matchId
            ? (
                await SportsDataService.getMatchDetail(matchId, {
                  provider: activeProvider,
                  bypassCache: activeProvider === "mock"
                })
              ).data
            : null;

          sendEvent("scores", {
            matches: matchesRes.data,
            matchDetail: detail,
            cacheStatus: matchesRes.cacheStatus,
            provider: activeProvider,
            timestamp: new Date().toISOString()
          });
        } catch (err) {
          sendEvent("error", { message: (err as Error).message });
        }
      }, 5000);

      request.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(interval);
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    }
  });
}
