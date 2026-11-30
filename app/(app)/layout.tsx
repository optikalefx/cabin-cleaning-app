import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { requireSession } from "@/lib/session";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-md pb-24">
      <Suspense fallback={<div className="px-5 pt-5 text-sm text-ink-soft">Loading…</div>}>
        <AuthedFrame>{children}</AuthedFrame>
      </Suspense>
    </div>
  );
}

async function AuthedFrame({ children }: { children: React.ReactNode }) {
  await requireSession();
  return (
    <>
      <AppHeader />
      {children}
      <BottomNav />
    </>
  );
}
