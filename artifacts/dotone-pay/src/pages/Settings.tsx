import { useState, useEffect, useCallback } from "react";
import { useGetMe, useUpdateMe, useGetKycStatus } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, Button, Input, Label, Badge } from "@/components/ui";
import { User, ShieldCheck, Mail, Phone, Globe, CheckCircle2, AlertCircle, Clock, ExternalLink, RefreshCw, Loader2, ArrowRight, ShieldAlert } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";

// ── KYC Status Card ─────────────────────────────────────────────────────────

function KycSection() {
  const { data: me } = useGetMe();
  const { data: kyc, refetch: refetchKyc } = useGetKycStatus();
  const queryClient = useQueryClient();

  const [isStartingKyc, setIsStartingKyc] = useState(false);
  const [verificationLink, setVerificationLink] = useState<string | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const [kycError, setKycError] = useState("");

  const isOnboarded = (me as any)?.isOnboarded ?? false;
  const status = kyc?.status ?? "pending";
  const strigaStatus = (kyc as any)?.strigaStatus ?? "";

  const handleStartKyc = async () => {
    setIsStartingKyc(true);
    setKycError("");
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/kyc/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setKycError(data?.detail ?? data?.error ?? "Could not start KYC. Please try again.");
      } else if (data.verificationLink) {
        setVerificationLink(data.verificationLink);
        queryClient.invalidateQueries({ queryKey: ["/api/kyc/status"] });
      }
    } catch {
      setKycError("Network error. Please try again.");
    } finally {
      setIsStartingKyc(false);
    }
  };

  const handleCheckStatus = useCallback(async () => {
    setIsPolling(true);
    try {
      // Hit Striga route directly to get fresh status
      await fetch(`${import.meta.env.BASE_URL}api/striga/kyc/status`);
      await refetchKyc();
      queryClient.invalidateQueries({ queryKey: ["/api/users/me"] });
    } finally {
      setIsPolling(false);
    }
  }, [refetchKyc, queryClient]);

  if (!isOnboarded) {
    return (
      <Card className="border-border relative overflow-hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-accent" /> Identity Verification
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3 p-4 rounded-lg bg-secondary/50">
            <ShieldAlert className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium">Striga account required</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                You need to create a DotOne account before completing identity verification.
              </p>
            </div>
          </div>
          <Link href="/register">
            <Button className="w-full font-semibold">
              Create Account <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border relative overflow-hidden">
      {status === "verified" && (
        <div className="absolute top-0 right-0 p-6 opacity-10 pointer-events-none">
          <ShieldCheck className="w-48 h-48 text-success" />
        </div>
      )}
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-accent" /> Identity Verification
          </span>
          <Badge
            variant={
              status === "verified" ? "success" :
              status === "rejected" ? "destructive" :
              status === "submitted" ? "secondary" : "secondary"
            }
            className="capitalize text-xs px-2.5 py-0.5"
          >
            {status === "verified" ? "Verified" :
             status === "rejected" ? "Rejected" :
             status === "submitted" ? "In Review" : "Not Started"}
          </Badge>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4 relative z-10">
        {/* NOT STARTED */}
        {(status === "pending") && !verificationLink && (
          <>
            <p className="text-sm text-muted-foreground">
              Verify your identity to unlock real wallets, virtual Visa cards, and global money transfers.
              The process takes approximately 5 minutes.
            </p>
            <div className="space-y-2 text-sm">
              {["Valid government-issued ID", "Proof of address", "A photo of yourself"].map(req => (
                <div key={req} className="flex items-center gap-2 text-muted-foreground">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  {req}
                </div>
              ))}
            </div>
            {kycError && <p className="text-sm text-destructive">{kycError}</p>}
            <Button onClick={handleStartKyc} disabled={isStartingKyc} className="w-full font-semibold">
              {isStartingKyc ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
              {isStartingKyc ? "Preparing…" : "Begin Verification"}
            </Button>
          </>
        )}

        {/* LINK READY — open in new tab */}
        {verificationLink && (
          <div className="space-y-3">
            <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg">
              <p className="text-sm font-medium text-primary mb-1">Verification link ready</p>
              <p className="text-xs text-muted-foreground">
                Complete your KYC in the verification portal. Once done, return here and click "Check Status".
              </p>
            </div>
            <a href={verificationLink} target="_blank" rel="noopener noreferrer" className="block">
              <Button className="w-full font-semibold">
                Open Verification Portal <ExternalLink className="ml-2 w-4 h-4" />
              </Button>
            </a>
            <Button variant="outline" onClick={handleCheckStatus} disabled={isPolling} className="w-full">
              {isPolling ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <RefreshCw className="w-4 h-4 mr-2" />}
              Check Status
            </Button>
          </div>
        )}

        {/* IN REVIEW */}
        {status === "submitted" && !verificationLink && (
          <div className="space-y-3">
            <div className="flex items-start gap-3 p-4 rounded-lg bg-secondary/50">
              <Clock className="w-5 h-5 text-primary mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium">Verification in progress</p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {strigaStatus ? `Striga status: ${strigaStatus}. ` : ""}
                  Our compliance team is reviewing your documents. This typically takes 1–3 business days.
                </p>
              </div>
            </div>
            <Button variant="outline" onClick={handleCheckStatus} disabled={isPolling} className="w-full">
              {isPolling ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <RefreshCw className="w-4 h-4 mr-2" />}
              Refresh Status
            </Button>
          </div>
        )}

        {/* VERIFIED */}
        {status === "verified" && (
          <div className="space-y-3">
            <div className="flex items-start gap-3 p-4 rounded-lg bg-success/10 border border-success/20">
              <CheckCircle2 className="w-5 h-5 text-success mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-success">Identity verified</p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Your account is fully verified. All DotOne features are unlocked.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              {["Real Wallets", "Virtual Cards", "Global Transfers"].map(f => (
                <div key={f} className="p-2 rounded-lg bg-secondary/50 text-xs font-medium text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-success mx-auto mb-1" />
                  {f}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* REJECTED */}
        {status === "rejected" && (
          <div className="space-y-3">
            <div className="flex items-start gap-3 p-4 rounded-lg bg-destructive/10 border border-destructive/20">
              <AlertCircle className="w-5 h-5 text-destructive mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-destructive">Verification rejected</p>
                {kyc?.rejectionReason && (
                  <p className="text-sm text-muted-foreground mt-0.5">Reason: {kyc.rejectionReason}</p>
                )}
              </div>
            </div>
            {kycError && <p className="text-sm text-destructive">{kycError}</p>}
            <Button onClick={handleStartKyc} disabled={isStartingKyc} variant="destructive" className="w-full">
              {isStartingKyc ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Restart Verification
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Card PAN Widget ──────────────────────────────────────────────────────────

function StrigaCardPanWidget({ strigaCardId }: { strigaCardId: string }) {
  const [isLoading, setIsLoading] = useState(false);
  const [showWidget, setShowWidget] = useState(false);
  const [config, setConfig] = useState<{ uiSecret: string; appId: string } | null>(null);

  const handleReveal = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/striga/config`);
      const data = await res.json();
      setConfig(data);
      setShowWidget(true);
    } finally {
      setIsLoading(false);
    }
  };

  if (!showWidget) {
    return (
      <Button size="sm" variant="outline" onClick={handleReveal} disabled={isLoading}>
        {isLoading ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
        Reveal Card Details
      </Button>
    );
  }

  return (
    <div className="p-3 rounded-lg border border-border bg-secondary/30 text-xs text-muted-foreground">
      Card PAN widget initialized for card <code className="font-mono">{strigaCardId}</code>.
      <br />
      Integrate <code>StrigaUXPlugin.create(uiSecret)</code> from Striga's CDN to render the secure card details iframe.
    </div>
  );
}

// ── Main Settings Page ───────────────────────────────────────────────────────

export function Settings() {
  const { data: me } = useGetMe();
  const updateMe = useUpdateMe();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");

  useEffect(() => {
    if (me) {
      setFullName(me.fullName);
      setPhone(me.phone ?? "");
      setCountry(me.country ?? "");
    }
  }, [me]);

  const handleUpdateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateMe.mutate({ data: { fullName, phone, country } }, {
      onSuccess: (data) => {
        queryClient.setQueryData(["/api/users/me"], data);
      },
    });
  };

  const isOnboarded = (me as any)?.isOnboarded ?? false;
  const strigaUserId = (me as any)?.strigaUserId ?? null;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings & Identity</h1>
        {strigaUserId && (
          <p className="text-xs text-muted-foreground mt-1 font-mono">
            Striga ID: {strigaUserId}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Profile */}
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5 text-primary" /> Personal Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="space-y-2">
                <Label>Full Name</Label>
                <Input value={fullName} onChange={e => setFullName(e.target.value)} className="bg-secondary/50" />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" /> Email
                </Label>
                <Input value={me?.email ?? ""} disabled className="bg-secondary/20 cursor-not-allowed opacity-70" />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" /> Phone
                </Label>
                <Input value={phone} onChange={e => setPhone(e.target.value)} className="bg-secondary/50" />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" /> Country
                </Label>
                <Input value={country} onChange={e => setCountry(e.target.value)} className="bg-secondary/50" />
              </div>
              <Button type="submit" disabled={updateMe.isPending} className="mt-4 w-full">
                {updateMe.isPending ? "Saving…" : "Save Changes"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* KYC */}
        <KycSection />
      </div>

      {/* Account Info */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base">Account Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground text-xs uppercase tracking-wider mb-1">Status</p>
              <Badge variant={isOnboarded ? "success" : "secondary"}>
                {isOnboarded ? "Striga Connected" : "Local Only"}
              </Badge>
            </div>
            <div>
              <p className="text-muted-foreground text-xs uppercase tracking-wider mb-1">Member since</p>
              <p className="font-medium">{me?.createdAt ? new Date(me.createdAt).toLocaleDateString() : "—"}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs uppercase tracking-wider mb-1">Infrastructure</p>
              <p className="font-medium">Striga Financial</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
