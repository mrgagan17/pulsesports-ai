import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma, isDatabaseAvailable } from "@/lib/prisma";

const favoriteTeamSchema = z.object({
  kind: z.enum(["team", "player", "match"]),
  teamId: z.string().optional(),
  teamName: z.string().optional(),
  shortName: z.string().optional(),
  sport: z.string(),
  league: z.string(),
  badgeUrl: z.string().optional(),
  playerId: z.string().optional(),
  playerName: z.string().optional(),
  position: z.string().optional(),
  matchId: z.string().optional(),
  homeTeam: z.string().optional(),
  awayTeam: z.string().optional(),
  kickoffAt: z.string().optional()
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 }
    );
  }

  const dbUp = await isDatabaseAvailable();
  if (!dbUp) {
    return NextResponse.json({
      teams: [],
      players: [],
      savedMatches: [],
      persisted: false
    });
  }

  const [teams, players, savedMatches] = await Promise.all([
    prisma.favoriteTeam.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "desc" } }),
    prisma.favoritePlayer.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "desc" } }),
    prisma.savedMatch.findMany({ where: { userId: session.user.id }, orderBy: { kickoffAt: "asc" } })
  ]);

  return NextResponse.json({ teams, players, savedMatches, persisted: true });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to save favorites" }, { status: 401 });
  }
  const dbUp = await isDatabaseAvailable();
  if (!dbUp) {
    return NextResponse.json({ error: "MySQL offline" }, { status: 503 });
  }

  const body = await request.json();
  const parsed = favoriteTeamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid favorite payload" }, { status: 400 });
  }

  const data = parsed.data;
  const userId = session.user.id;

  if (data.kind === "team" && data.teamId && data.teamName) {
    const team = await prisma.favoriteTeam.upsert({
      where: { userId_teamId_league: { userId, teamId: data.teamId, league: data.league } },
      update: { teamName: data.teamName, shortName: data.shortName, badgeUrl: data.badgeUrl },
      create: {
        userId,
        teamId: data.teamId,
        teamName: data.teamName,
        shortName: data.shortName,
        sport: data.sport,
        league: data.league,
        badgeUrl: data.badgeUrl
      }
    });
    return NextResponse.json({ item: team });
  }

  if (data.kind === "player" && data.playerId && data.playerName && data.teamName) {
    const player = await prisma.favoritePlayer.upsert({
      where: { userId_playerId: { userId, playerId: data.playerId } },
      update: { playerName: data.playerName, teamName: data.teamName, position: data.position },
      create: {
        userId,
        playerId: data.playerId,
        playerName: data.playerName,
        teamName: data.teamName,
        sport: data.sport,
        league: data.league,
        position: data.position
      }
    });
    return NextResponse.json({ item: player });
  }

  if (data.kind === "match" && data.matchId && data.homeTeam && data.awayTeam) {
    const match = await prisma.savedMatch.upsert({
      where: { userId_matchId: { userId, matchId: data.matchId } },
      update: {},
      create: {
        userId,
        matchId: data.matchId,
        sport: data.sport,
        league: data.league,
        homeTeam: data.homeTeam,
        awayTeam: data.awayTeam,
        kickoffAt: data.kickoffAt ? new Date(data.kickoffAt) : new Date()
      }
    });
    return NextResponse.json({ item: match });
  }

  return NextResponse.json({ error: "Incomplete payload" }, { status: 400 });
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const dbUp = await isDatabaseAvailable();
  if (!dbUp) {
    return NextResponse.json({ error: "MySQL offline" }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!kind || !id) {
    return NextResponse.json({ error: "kind and id required" }, { status: 400 });
  }

  if (kind === "team") {
    await prisma.favoriteTeam.deleteMany({ where: { id, userId: session.user.id } });
  } else if (kind === "player") {
    await prisma.favoritePlayer.deleteMany({ where: { id, userId: session.user.id } });
  } else if (kind === "match") {
    await prisma.savedMatch.deleteMany({ where: { id, userId: session.user.id } });
  }

  return NextResponse.json({ ok: true });
}
