import { NextResponse } from "next/server";
import { isDatabaseAvailable } from "@/lib/prisma";

export async function GET() {
  const dbUp = await isDatabaseAvailable();
  return NextResponse.json(
    {
      status: "ok",
      database: dbUp ? "connected" : "offline",
      timestamp: new Date().toISOString()
    },
    { status: 200 }
  );
}
