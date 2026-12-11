import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth } = vi.hoisted(() => ({
  mockAuth: vi.fn()
}));

vi.mock("@/auth", () => ({
  auth: mockAuth
}));

vi.mock("@/lib/prisma", () => ({
  isDatabaseAvailable: vi.fn().mockResolvedValue(false),
  prisma: {}
}));

vi.mock("@/lib/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/env")>();
  return {
    ...actual,
    env: {
      ...actual.env,
      sportsProvider: "mock"
    }
  };
});

import { GET as getFavorites, POST as postFavorites } from "@/app/api/user/favorites/route";
import { GET as getAlerts, PUT as putAlerts } from "@/app/api/user/alerts/route";
import { GET as getDigest, POST as postDigest } from "@/app/api/agents/digest/route";
import { POST as postAsk } from "@/app/api/agents/ask/route";
import { GET as getScout } from "@/app/api/agents/scout/route";
import { GET as getMatches } from "@/app/api/sports/matches/route";

describe("Authentication & Access Control", () => {
  beforeEach(() => {
    mockAuth.mockReset();
  });

  it("blocks unauthenticated users from private user & AI endpoints with 401", async () => {
    mockAuth.mockResolvedValue(null);

    expect((await getFavorites()).status).toBe(401);
    expect(
      (
        await postFavorites(
          new Request("http://localhost/api/user/favorites", {
            method: "POST",
            body: JSON.stringify({})
          })
        )
      ).status
    ).toBe(401);

    expect((await getAlerts()).status).toBe(401);
    expect(
      (
        await putAlerts(
          new Request("http://localhost/api/user/alerts", {
            method: "PUT",
            body: JSON.stringify({})
          })
        )
      ).status
    ).toBe(401);

    expect((await getDigest()).status).toBe(401);
    expect((await postDigest()).status).toBe(401);
    expect(
      (
        await postAsk(
          new Request("http://localhost/api/agents/ask", {
            method: "POST",
            body: JSON.stringify({ question: "Arsenal form" })
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await getScout(
          new Request("http://localhost/api/agents/scout?matchId=sim-epl-ars-liv")
        )
      ).status
    ).toBe(401);

    expect(
      (
        await getMatches(
          new Request("http://localhost/api/sports/matches?myTeamsOnly=true&provider=mock")
        )
      ).status
    ).toBe(401);
  });

  it("allows unauthenticated users to view public sports scoreboard", async () => {
    mockAuth.mockResolvedValue(null);

    const res = await getMatches(
      new Request("http://localhost/api/sports/matches?provider=mock")
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.matches.length).toBeGreaterThan(0);
  });

  it("allows authenticated users to access personalized AI & profile endpoints", async () => {
    mockAuth.mockResolvedValue({
      user: { id: "demo-user-1", email: "demo@sportsai.dev" }
    });

    expect((await getFavorites()).status).toBe(200);
    expect((await getAlerts()).status).toBe(200);
    expect((await getDigest()).status).toBe(200);
    expect(
      (
        await getScout(
          new Request("http://localhost/api/agents/scout?matchId=sim-epl-ars-liv")
        )
      ).status
    ).toBe(200);
  });
});
