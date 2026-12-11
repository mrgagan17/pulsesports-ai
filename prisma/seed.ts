import { PrismaClient, AgentType, AlertType } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const demoPasswordHash = await bcrypt.hash("demo1234", 10);

  const demoUser = await prisma.user.upsert({
    where: { email: "demo@sportsai.dev" },
    update: {
      name: "Alex Mercer",
      passwordHash: demoPasswordHash
    },
    create: {
      email: "demo@sportsai.dev",
      name: "Alex Mercer",
      passwordHash: demoPasswordHash
    }
  });

  await prisma.alertPreference.upsert({
    where: { userId: demoUser.id },
    update: {},
    create: {
      userId: demoUser.id,
      kickoffReminders: true,
      scoreChanges: true,
      upsetAlerts: true,
      fulltimeSummary: true,
      digestTimeUtc: "07:30",
      inAppEnabled: true,
      emailEnabled: false
    }
  });

  const favoriteTeams = [
    {
      teamId: "ars",
      teamName: "Arsenal",
      shortName: "Arsenal",
      sport: "soccer",
      league: "epl",
      badgeUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/359.png"
    },
    {
      teamId: "bos",
      teamName: "Boston Celtics",
      shortName: "Celtics",
      sport: "basketball",
      league: "nba",
      badgeUrl: "https://a.espncdn.com/i/teamlogos/nba/500/bos.png"
    },
    {
      teamId: "rma",
      teamName: "Real Madrid",
      shortName: "Real Madrid",
      sport: "soccer",
      league: "ucl",
      badgeUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/86.png"
    }
  ];

  for (const team of favoriteTeams) {
    await prisma.favoriteTeam.upsert({
      where: {
        userId_teamId_league: {
          userId: demoUser.id,
          teamId: team.teamId,
          league: team.league
        }
      },
      update: team,
      create: {
        userId: demoUser.id,
        ...team
      }
    });
  }

  const favoritePlayers = [
    {
      playerId: "p-saka",
      playerName: "Bukayo Saka",
      teamName: "Arsenal",
      sport: "soccer",
      league: "epl",
      position: "RW"
    },
    {
      playerId: "p-tatum",
      playerName: "Jayson Tatum",
      teamName: "Boston Celtics",
      sport: "basketball",
      league: "nba",
      position: "SF"
    }
  ];

  for (const player of favoritePlayers) {
    await prisma.favoritePlayer.upsert({
      where: {
        userId_playerId: {
          userId: demoUser.id,
          playerId: player.playerId
        }
      },
      update: player,
      create: {
        userId: demoUser.id,
        ...player
      }
    });
  }

  await prisma.savedMatch.upsert({
    where: {
      userId_matchId: {
        userId: demoUser.id,
        matchId: "sim-epl-ars-liv"
      }
    },
    update: {},
    create: {
      userId: demoUser.id,
      matchId: "sim-epl-ars-liv",
      sport: "soccer",
      league: "epl",
      homeTeam: "Arsenal",
      awayTeam: "Liverpool",
      kickoffAt: new Date(Date.now() - 60 * 60 * 1000),
      notifyKickoff: true,
      notifyScore: true
    }
  });

  const existingReport = await prisma.agentReport.findFirst({
    where: { userId: demoUser.id, agentType: AgentType.GAMEDAY_DIGEST }
  });

  if (!existingReport) {
    await prisma.agentReport.create({
      data: {
        userId: demoUser.id,
        agentType: AgentType.GAMEDAY_DIGEST,
        title: "Morning Game-Day Briefing — Title Race & Playoff Stakes",
        summary:
          "Arsenal face Liverpool in a 6-pointer at the Emirates; a win moves Arsenal level on points with Liverpool at the top.",
        contentMarkdown:
          "### Today's Key Stakes\n- **Arsenal vs Liverpool (EPL):** Arsenal sit 2nd (56 pts) behind Liverpool (59 pts). Victory pulls Arsenal level at 59 pts with superior momentum.\n- **Boston Celtics vs LA Lakers (NBA):** Boston hold the #1 seed (46-14) and can extend their home win streak behind Jayson Tatum (27.8 PPG).\n- **Real Madrid vs Man City (UCL):** Tonight's blockbuster kicks off in 3 hours; Rodri remains sidelined for City.",
        structuredData: {
          teamsCovered: ["Arsenal", "Boston Celtics", "Real Madrid"],
          fixturesCount: 3
        },
        modelUsed: "seed-initial"
      }
    });
  }

  const existingAlert = await prisma.alertLog.findFirst({
    where: { userId: demoUser.id }
  });

  if (!existingAlert) {
    await prisma.alertLog.create({
      data: {
        userId: demoUser.id,
        matchId: "sim-epl-ars-liv",
        alertType: AlertType.MOMENTUM_SHIFT,
        title: "Momentum Shift: Arsenal 2-1 Liverpool (63')",
        message:
          "Kai Havertz heads Arsenal into the lead from Declan Rice's corner. Win probability jumped from 45% to 71%.",
        read: false
      }
    });
  }

  console.log("Seed completed for demo user:", demoUser.email);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
