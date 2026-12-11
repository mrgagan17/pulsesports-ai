import { MatchCenter } from "@/components/match/match-center";

export default async function MatchDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MatchCenter matchId={id} />;
}
