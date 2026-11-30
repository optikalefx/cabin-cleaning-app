import { Suspense } from "react";
import { HomeScreen } from "@/components/HomeScreen";

export default function HomePage() {
  return (
    <Suspense fallback={<p className="px-5 py-8 text-ink-soft">Loading the schedule…</p>}>
      <HomeScreen />
    </Suspense>
  );
}
