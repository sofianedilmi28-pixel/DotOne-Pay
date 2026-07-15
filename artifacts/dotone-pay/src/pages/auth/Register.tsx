import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button, Input, Label, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { CheckCircle2, ArrowRight, ArrowLeft, Loader2, ShieldCheck } from "lucide-react";

type Step = "personal" | "address" | "creating" | "otp" | "done";

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

const COUNTRIES = [
  "US","GB","DE","FR","ES","IT","NL","SE","NO","DK","FI","PL","AT",
  "CH","BE","PT","IE","GR","CZ","HU","RO","BG","SK","SI","HR","EE",
  "LV","LT","NG","GH","KE","ZA","AE","SA","IN","SG","AU","CA","BR",
];

export function Register() {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<Step>("personal");
  const [error, setError] = useState("");
  const [verificationLink, setVerificationLink] = useState("");

  // Personal info
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [dobDay, setDobDay] = useState("");
  const [dobMonth, setDobMonth] = useState("");
  const [dobYear, setDobYear] = useState("");

  // Address
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("US");
  const [nationality, setNationality] = useState("US");

  // OTP
  const [otpCode, setOtpCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handlePersonalNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName || !lastName || !email || !mobile || !dobDay || !dobMonth || !dobYear) {
      setError("Please fill in all fields.");
      return;
    }
    setError("");
    setStep("address");
  };

  const handleAddressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    setStep("creating");

    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/striga/onboard`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          mobile,
          dateOfBirth: {
            year: parseInt(dobYear),
            month: parseInt(dobMonth),
            day: parseInt(dobDay),
          },
          address: {
            addressLine1,
            city,
            postalCode,
            country,
          },
          nationality,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.detail?.errorMessage ?? data?.error ?? "Failed to create account.");
        setStep("address");
        setIsLoading(false);
        return;
      }

      // Resend OTP to trigger SMS
      await fetch(`${import.meta.env.BASE_URL}api/striga/mobile/resend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      setIsLoading(false);
      setStep("otp");
    } catch (err) {
      setError("Network error. Please try again.");
      setStep("address");
      setIsLoading(false);
    }
  };

  const handleOtpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode || otpCode.length < 4) {
      setError("Please enter the verification code.");
      return;
    }
    setError("");
    setIsLoading(true);

    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/striga/mobile/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verificationCode: otpCode }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.detail?.errorMessage ?? data?.error ?? "Invalid code. Please try again.");
        setIsLoading(false);
        return;
      }

      // Also start KYC to get the verification link
      const kycRes = await fetch(`${import.meta.env.BASE_URL}api/striga/kyc/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (kycRes.ok) {
        const kycData = await kycRes.json();
        setVerificationLink(kycData.verificationLink ?? "");
      }

      setIsLoading(false);
      setStep("done");
    } catch {
      setError("Network error. Please try again.");
      setIsLoading(false);
    }
  };

  const steps = ["Personal Info", "Address", "Verify Phone"];
  const stepIndex = { personal: 0, address: 1, creating: 1, otp: 2, done: 3 }[step];

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative overflow-hidden">
      <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[50%] bg-primary/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] left-[-10%] w-[50%] h-[50%] bg-accent/10 rounded-full blur-[120px] pointer-events-none" />

      <Card className="w-full max-w-lg border-border/50 bg-card/50 backdrop-blur-xl relative z-10 shadow-2xl">
        <CardHeader className="space-y-2 text-center pb-4">
          <div className="flex items-center justify-center gap-2 text-primary font-bold text-2xl tracking-tight mb-2">
            <div className="w-8 h-8 rounded bg-primary flex items-center justify-center">
              <div className="w-3 h-3 bg-background rounded-full" />
            </div>
            DotOne
          </div>

          {step !== "done" && step !== "creating" && (
            <>
              <CardTitle className="text-xl">Create your account</CardTitle>
              {/* Progress */}
              <div className="flex items-center justify-center gap-2 pt-2">
                {steps.map((label, i) => (
                  <div key={label} className="flex items-center gap-2">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                      i < stepIndex ? "bg-primary text-primary-foreground" :
                      i === stepIndex ? "bg-primary/20 text-primary ring-2 ring-primary" :
                      "bg-secondary text-muted-foreground"
                    }`}>
                      {i < stepIndex ? "✓" : i + 1}
                    </div>
                    {i < steps.length - 1 && (
                      <div className={`w-8 h-0.5 ${i < stepIndex ? "bg-primary" : "bg-secondary"}`} />
                    )}
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{steps[stepIndex]}</p>
            </>
          )}
        </CardHeader>

        <CardContent>
          {/* ── Step 1: Personal Info ── */}
          {step === "personal" && (
            <form onSubmit={handlePersonalNext} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="firstName">First name</Label>
                  <Input id="firstName" value={firstName} onChange={e => setFirstName(e.target.value)} required className="bg-secondary/50" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lastName">Last name</Label>
                  <Input id="lastName" value={lastName} onChange={e => setLastName(e.target.value)} required className="bg-secondary/50" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" required className="bg-secondary/50" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mobile">Mobile number (with country code)</Label>
                <Input id="mobile" type="tel" value={mobile} onChange={e => setMobile(e.target.value)} placeholder="+1 555 0100" required className="bg-secondary/50" />
              </div>
              <div className="space-y-1.5">
                <Label>Date of birth</Label>
                <div className="grid grid-cols-3 gap-2">
                  <select value={dobDay} onChange={e => setDobDay(e.target.value)} required
                    className="h-10 rounded-md border border-input bg-secondary/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                    <option value="">Day</option>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <select value={dobMonth} onChange={e => setDobMonth(e.target.value)} required
                    className="h-10 rounded-md border border-input bg-secondary/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                    <option value="">Month</option>
                    {MONTHS.map((m, i) => (
                      <option key={m} value={i + 1}>{m}</option>
                    ))}
                  </select>
                  <select value={dobYear} onChange={e => setDobYear(e.target.value)} required
                    className="h-10 rounded-md border border-input bg-secondary/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                    <option value="">Year</option>
                    {Array.from({ length: 80 }, (_, i) => new Date().getFullYear() - 18 - i).map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full h-11 font-semibold">
                Continue <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
              <p className="text-center text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link href="/login"><span className="text-primary hover:underline cursor-pointer">Log in</span></Link>
              </p>
            </form>
          )}

          {/* ── Step 2: Address ── */}
          {step === "address" && (
            <form onSubmit={handleAddressSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="addressLine1">Street address</Label>
                <Input id="addressLine1" value={addressLine1} onChange={e => setAddressLine1(e.target.value)} placeholder="123 Main St" required className="bg-secondary/50" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="city">City</Label>
                  <Input id="city" value={city} onChange={e => setCity(e.target.value)} required className="bg-secondary/50" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="postalCode">Postal code</Label>
                  <Input id="postalCode" value={postalCode} onChange={e => setPostalCode(e.target.value)} required className="bg-secondary/50" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Country of residence</Label>
                  <select value={country} onChange={e => setCountry(e.target.value)} required
                    className="w-full h-10 rounded-md border border-input bg-secondary/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                    {COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Nationality</Label>
                  <select value={nationality} onChange={e => setNationality(e.target.value)} required
                    className="w-full h-10 rounded-md border border-input bg-secondary/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                    {COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex gap-3">
                <Button type="button" variant="outline" onClick={() => setStep("personal")} className="flex-1">
                  <ArrowLeft className="mr-2 w-4 h-4" /> Back
                </Button>
                <Button type="submit" className="flex-1 font-semibold">
                  Create Account <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </div>
            </form>
          )}

          {/* ── Creating ── */}
          {step === "creating" && (
            <div className="py-12 flex flex-col items-center gap-4 text-center">
              <Loader2 className="w-12 h-12 text-primary animate-spin" />
              <p className="text-lg font-semibold">Setting up your account…</p>
              <p className="text-sm text-muted-foreground">Connecting to DotOne's banking infrastructure</p>
            </div>
          )}

          {/* ── Step 3: OTP ── */}
          {step === "otp" && (
            <form onSubmit={handleOtpVerify} className="space-y-4">
              <div className="text-center py-2">
                <ShieldCheck className="w-12 h-12 text-primary mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  We've sent a verification code to <strong>{mobile}</strong>.
                  Enter it below to confirm your phone number.
                </p>
                <p className="text-xs text-muted-foreground mt-1">(On sandbox, check your Striga dashboard for the code)</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="otp">Verification code</Label>
                <Input
                  id="otp"
                  value={otpCode}
                  onChange={e => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  maxLength={6}
                  className="bg-secondary/50 text-center text-2xl tracking-widest font-mono"
                  autoFocus
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" disabled={isLoading} className="w-full h-11 font-semibold">
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Verify & Continue
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Didn't receive it?{" "}
                <button type="button" className="text-primary hover:underline" onClick={async () => {
                  await fetch(`${import.meta.env.BASE_URL}api/striga/mobile/resend`, { method: "POST" });
                }}>
                  Resend code
                </button>
              </p>
            </form>
          )}

          {/* ── Done ── */}
          {step === "done" && (
            <div className="py-6 flex flex-col items-center gap-4 text-center">
              <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10 text-success" />
              </div>
              <div>
                <h3 className="text-xl font-bold">Account created!</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Your DotOne account is connected to Striga's banking infrastructure.
                </p>
              </div>

              {verificationLink && (
                <div className="w-full p-4 bg-primary/10 rounded-lg border border-primary/20 text-left">
                  <p className="text-sm font-semibold text-primary mb-2">Complete Identity Verification</p>
                  <p className="text-xs text-muted-foreground mb-3">
                    To unlock wallets and cards, you need to complete KYC verification.
                    This takes about 5 minutes.
                  </p>
                  <a href={verificationLink} target="_blank" rel="noopener noreferrer">
                    <Button className="w-full font-semibold" size="sm">
                      <ShieldCheck className="w-4 h-4 mr-2" />
                      Start Identity Verification
                    </Button>
                  </a>
                </div>
              )}

              <Button
                variant={verificationLink ? "outline" : "default"}
                className="w-full"
                onClick={() => setLocation("/")}
              >
                Go to Dashboard
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
