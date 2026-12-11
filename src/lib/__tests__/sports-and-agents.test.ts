import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit } from "@/lib/rate-limit";
import { SportsDataService } from "@/lib/sports/service";
import {
  resetSimulator,
  tickSimulator,
  triggerCustomSimEvent
} from "@/lib/sports/simulator";
import { runScoutAgent } from "@/lib/agents/scout-agent";
import { runSportsQueryAgent } from "@/lib/agents/query-agent";
import { generateGameDayDigestForUser } from "@/lib/agents/digest-agent";
import { generateMomentumCommentary } from "@/lib/agents/momentum-agent";

describe("SportsDataService & Mock Live Simulator", () => {
  beforeEach(() => {
    resetSimulator();
    SportsDataService.invalidateAll();
  });

  it("returns matches across leagues and caches standings", async () => {
    const first = await SportsDataService.getMatches({ provider: "mock" });
    expect(first.data.length).toBeGreaterThanOrEqual(5);

    const standings1 = await SportsDataService.getStandings("epl", "mock");
    const standings2 = await SportsDataService.getStandings("epl", "mock");
    expect(standings1.data[0].teamName).toBe("Liverpool");
    expect(standings2.cacheStatus).toBe("L1_HIT");
  });

  it("ticks live simulator and triggers momentum events", async () => {
    const tick = tickSimulator("sim-epl-ars-liv");
    expect(tick.updatedMatches.length).toBeGreaterThan(0);

    const triggered = triggerCustomSimEvent("sim-epl-ars-liv", "RED_CARD");
    expect(triggered).not.toBeNull();
    expect(triggered?.event.type).toBe("RED_CARD");
    expect(triggered?.event.isMomentumShift).toBe(true);

    const insight = await generateMomentumCommentary(
      triggered!.match,
      triggered!.event
    );
    expect(insight.matchId).toBe("sim-epl-ars-liv");
    expect(insight.insight.length).toBeGreaterThan(20);
  });
});

describe("Agentic Sports Intelligence Engine", () => {
  it("runs Scout & Match Analyst Agent with tool calls", async () => {
    const briefing = await runScoutAgent("sim-epl-ars-liv");
    expect(briefing.matchId).toBe("sim-epl-ars-liv");
    expect(briefing.toolsCalled).toContain("getTeamForm");
    expect(briefing.xFactorPlayers.length).toBeGreaterThanOrEqual(2);
    expect(briefing.contentMarkdown).toContain("Tactical");
  });

  it("runs Natural Language Query Agent and generates inline table & chart", async () => {
    const res = await runSportsQueryAgent(
      "Compare Arsenal's form vs. Liverpool's last 5 games"
    );
    expect(res.answerMarkdown).toContain("Arsenal");
    expect(res.table).toBeDefined();
    expect(res.chart).toBeDefined();
    expect(res.toolsCalled.length).toBeGreaterThan(0);
  });

  it("runs Game-Day Digest Agent and calculates standings stakes", async () => {
    const digest = await generateGameDayDigestForUser();
    expect(digest.entries.length).toBeGreaterThanOrEqual(3);
    expect(digest.summary.length).toBeGreaterThan(10);
  });
});

describe("Rate Limiter", () => {
  it("enforces sliding window limits", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(false);
  });
});
