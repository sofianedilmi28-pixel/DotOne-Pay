import { Link } from "wouter";
import { ShieldAlert, X, ArrowRight } from "lucide-react";
import { useState } from "react";
import { useGetMe, useGetKycStatus } from "@workspace/api-client-react";

export function OnboardingBanner() {
  const { data: me } = useGetMe();
  const { data: kyc } = useGetKycStatus();
  const [dismissed, setDismissed] = useState(false);

  const isOnboarded = (me as any)?.isOnboarded ?? false;
  const kycStatus = kyc?.status ?? "pending";

  if (dismissed) return null;

  // Not onboarded → prompt to complete registration
  if (!isOnboarded) {
    return (
      <div className="mx-8 mt-4 mb-0 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 flex items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
        <div className="flex items-center gap-3 min-w-0">
          <ShieldAlert className="w-5 h-5 text-primary shrink-0" />
          <p className="text-sm font-medium text-foreground truncate">
            Set up your Striga account to access real wallets, cards, and transfers.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link href="/register">
            <button className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 whitespace-nowrap">
              Complete setup <ArrowRight className="w-3 h-3" />
            </button>
          </Link>
          <button onClick={() => setDismissed(true)} className="text-muted-foreground hover:text-foreground p-1 rounded-sm transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Onboarded but KYC not done
  if (isOnboarded && (kycStatus === "pending" || kycStatus === "submitted")) {
    return (
      <div className="mx-8 mt-4 mb-0 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 flex items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
        <div className="flex items-center gap-3 min-w-0">
          <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0" />
          <p className="text-sm font-medium text-foreground truncate">
            {kycStatus === "submitted"
              ? "Your identity verification is in progress. We'll notify you when it's complete."
              : "Complete identity verification to unlock wallets, cards, and global transfers."}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link href="/settings">
            <button className="text-xs font-semibold text-amber-500 hover:underline flex items-center gap-1 whitespace-nowrap">
              {kycStatus === "submitted" ? "Check status" : "Verify now"} <ArrowRight className="w-3 h-3" />
            </button>
          </Link>
          <button onClick={() => setDismissed(true)} className="text-muted-foreground hover:text-foreground p-1 rounded-sm transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return null;
}
