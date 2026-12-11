import { Suspense } from "react";
import { StandingsView } from "@/components/standings/standings-view";
import { Skeleton } from "@/components/ui/primitives";

export default function StandingsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <StandingsView />
    </Suspense>
  );
}
