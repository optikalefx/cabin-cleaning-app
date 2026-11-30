import { Suspense } from "react";
import { CalendarScreen } from "@/components/CalendarScreen";

export default function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; day?: string }>;
}) {
  return (
    <Suspense fallback={<p className="px-5 py-8 text-ink-soft">Loading the month…</p>}>
      <CalendarScreen searchParams={searchParams} />
    </Suspense>
  );
}
