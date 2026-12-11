import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma, isDatabaseAvailable } from "@/lib/prisma";

const prefSchema = z.object({
  kickoffReminders: z.boolean(),
  scoreChanges: z.boolean(),
  upsetAlerts: z.boolean(),
  fulltimeSummary: z.boolean(),
  digestTimeUtc: z.string().default("07:30"),
  inAppEnabled: z.boolean().default(true),
  emailEnabled: z.boolean().default(false)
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

  const defaultPref = {
    kickoffReminders: true,
    scoreChanges: true,
    upsetAlerts: true,
    fulltimeSummary: true,
    digestTimeUtc: "07:30",
    inAppEnabled: true,
    emailEnabled: false
  };

  if (!dbUp) {
    return NextResponse.json({
      preferences: defaultPref,
      logs: [],
      persisted: false
    });
  }

  const [pref, logs] = await Promise.all([
    prisma.alertPreference.findUnique({ where: { userId: session.user.id } }),
    prisma.alertLog.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 25
    })
  ]);

  return NextResponse.json({
    preferences: pref ?? defaultPref,
    logs,
    persisted: true
  });
}

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const dbUp = await isDatabaseAvailable();
  if (!dbUp) {
    return NextResponse.json({ error: "MySQL offline" }, { status: 503 });
  }

  const body = await request.json();
  if (body.markAllRead) {
    await prisma.alertLog.updateMany({
      where: { userId: session.user.id, read: false },
      data: { read: true }
    });
    return NextResponse.json({ ok: true });
  }

  const parsed = prefSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid preferences" }, { status: 400 });
  }

  const updated = await prisma.alertPreference.upsert({
    where: { userId: session.user.id },
    update: parsed.data,
    create: { userId: session.user.id, ...parsed.data }
  });

  return NextResponse.json({ preferences: updated });
}
