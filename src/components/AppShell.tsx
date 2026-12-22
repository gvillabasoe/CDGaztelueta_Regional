import * as React from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { PushSync } from "@/components/PushSync";

export function AppShell({
  roleLabel,
  fineDebt = false,
  planPending = false,
  votePending = false,
  children,
}: {
  roleLabel: string;
  fineDebt?: boolean;
  planPending?: boolean;
  votePending?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <PushSync />
      <AppHeader roleLabel={roleLabel} />
      <main className="flex-1 overflow-y-auto px-4 pb-6 pt-3">{children}</main>
      <BottomNav
          fineDebt={fineDebt}
          planPending={planPending}
          votePending={votePending}
        />
    </>
  );
}
