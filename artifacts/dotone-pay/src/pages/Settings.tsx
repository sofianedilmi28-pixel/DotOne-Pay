import { useState, useEffect } from "react";
import { useGetMe, useUpdateMe, useGetKycStatus, useSubmitKyc } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, Button, Input, Label, Badge } from "@/components/ui";
import { User, ShieldCheck, Mail, Phone, Globe, CheckCircle2, AlertCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export function Settings() {
  const { data: me } = useGetMe();
  const { data: kyc } = useGetKycStatus();
  const updateMe = useUpdateMe();
  const submitKyc = useSubmitKyc();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");

  const [kycForm, setKycForm] = useState({
    firstName: "", lastName: "", dateOfBirth: "", documentType: "passport" as any, documentNumber: "", country: ""
  });

  useEffect(() => {
    if (me) {
      setFullName(me.fullName);
      setPhone(me.phone || "");
      setCountry(me.country || "");
    }
  }, [me]);

  const handleUpdateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateMe.mutate({
      data: { fullName, phone, country }
    }, {
      onSuccess: (data) => {
        queryClient.setQueryData(['/api/users/me'], data);
      }
    });
  };

  const handleKycSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitKyc.mutate({ data: kycForm }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['/api/kyc/status'] });
      }
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold tracking-tight">Settings & Identity</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Profile Form */}
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><User className="w-5 h-5 text-primary" /> Personal Information</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="space-y-2">
                <Label>Full Name</Label>
                <Input value={fullName} onChange={e => setFullName(e.target.value)} className="bg-secondary/50" />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={me?.email || ""} disabled className="bg-secondary/20 cursor-not-allowed opacity-70" />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input value={phone} onChange={e => setPhone(e.target.value)} className="bg-secondary/50" />
              </div>
              <div className="space-y-2">
                <Label>Country</Label>
                <Input value={country} onChange={e => setCountry(e.target.value)} className="bg-secondary/50" />
              </div>
              <Button type="submit" disabled={updateMe.isPending} className="mt-4">
                {updateMe.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* KYC Section */}
        <Card className="border-border relative overflow-hidden">
          {kyc?.status === 'verified' && (
            <div className="absolute top-0 right-0 p-6 opacity-10 pointer-events-none">
              <ShieldCheck className="w-48 h-48 text-success" />
            </div>
          )}
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-accent" /> Identity Verification</span>
              {kyc?.status === 'verified' ? <Badge variant="success"><CheckCircle2 className="w-3 h-3 mr-1"/> Verified</Badge> :
               kyc?.status === 'pending' ? <Badge variant="secondary">Not Submitted</Badge> :
               kyc?.status === 'submitted' ? <Badge variant="secondary">In Review</Badge> :
               <Badge variant="destructive"><AlertCircle className="w-3 h-3 mr-1"/> Rejected</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="relative z-10">
            {kyc?.status === 'verified' ? (
              <div className="space-y-4 text-sm text-muted-foreground">
                <p>Your identity has been successfully verified. You have full access to all DotOne Pay features.</p>
                <div className="p-4 bg-success/10 rounded-lg text-success border border-success/20 flex gap-3">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="font-semibold">KYC Level 2 Approved</p>
                    <p className="text-xs opacity-80">Unlimited deposits and withdrawals</p>
                  </div>
                </div>
              </div>
            ) : kyc?.status === 'submitted' ? (
              <div className="space-y-4">
                <div className="p-4 bg-primary/10 rounded-lg text-primary border border-primary/20 flex gap-3">
                  <ShieldCheck className="w-5 h-5 shrink-0 animate-pulse" />
                  <div>
                    <p className="font-semibold">Verification in progress</p>
                    <p className="text-sm opacity-80 mt-1">Our compliance team is reviewing your documents. This usually takes 1-2 business days.</p>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleKycSubmit} className="space-y-4">
                <p className="text-sm text-muted-foreground mb-4">Please verify your identity to unlock card issuance and higher limits.</p>
                
                {kyc?.status === 'rejected' && (
                  <div className="p-3 mb-4 bg-destructive/10 text-destructive text-sm rounded-md border border-destructive/20">
                    <strong>Reason for rejection:</strong> {kyc.rejectionReason || "Documents illegible"}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>First Name</Label>
                    <Input required value={kycForm.firstName} onChange={e => setKycForm({...kycForm, firstName: e.target.value})} className="bg-secondary/50" />
                  </div>
                  <div className="space-y-2">
                    <Label>Last Name</Label>
                    <Input required value={kycForm.lastName} onChange={e => setKycForm({...kycForm, lastName: e.target.value})} className="bg-secondary/50" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Date of Birth</Label>
                    <Input type="date" required value={kycForm.dateOfBirth} onChange={e => setKycForm({...kycForm, dateOfBirth: e.target.value})} className="bg-secondary/50" />
                  </div>
                  <div className="space-y-2">
                    <Label>Nationality</Label>
                    <Input required value={kycForm.country} onChange={e => setKycForm({...kycForm, country: e.target.value})} className="bg-secondary/50" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Document Type</Label>
                  <select 
                    className="flex h-10 w-full rounded-md border border-input bg-secondary/50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    value={kycForm.documentType}
                    onChange={e => setKycForm({...kycForm, documentType: e.target.value as any})}
                    required
                  >
                    <option value="passport">Passport</option>
                    <option value="national_id">National ID</option>
                    <option value="drivers_license">Driver's License</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Document Number</Label>
                  <Input required value={kycForm.documentNumber} onChange={e => setKycForm({...kycForm, documentNumber: e.target.value})} className="bg-secondary/50" />
                </div>
                
                <Button type="submit" className="w-full mt-4" disabled={submitKyc.isPending}>
                  {submitKyc.isPending ? "Submitting..." : "Submit for Verification"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
