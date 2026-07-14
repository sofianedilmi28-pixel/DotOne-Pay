import { useState } from "react";
import { useGetWallets, useCreateTransaction, getGetTransactionsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, Button, Input, Label } from "@/components/ui";
import { SendHorizontal } from "lucide-react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";

export function Send() {
  const { data: wallets } = useGetWallets();
  const createTx = useCreateTransaction();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const [fromWalletId, setFromWalletId] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromWalletId || !amount) return;

    const wallet = wallets?.find(w => w.id.toString() === fromWalletId);
    if (!wallet) return;

    createTx.mutate({
      data: {
        type: 'send',
        fromWalletId: parseInt(fromWalletId),
        recipientEmail,
        amount: parseFloat(amount),
        currency: wallet.currency,
        description: description || 'Send money'
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetTransactionsQueryKey() });
        setLocation("/transactions");
      }
    });
  };

  return (
    <div className="max-w-xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 mt-12">
      <div className="flex items-center gap-4 mb-8">
        <div className="w-14 h-14 rounded-2xl bg-primary/20 flex items-center justify-center text-primary shadow-inner">
          <SendHorizontal className="w-7 h-7" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Send Money</h1>
          <p className="text-muted-foreground mt-1">Instantly transfer funds globally.</p>
        </div>
      </div>

      <Card className="border-border shadow-xl">
        <CardContent className="pt-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label>From Wallet</Label>
              <select 
                className="flex h-12 w-full rounded-md border border-input bg-secondary/50 px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:bg-background transition-colors"
                value={fromWalletId}
                onChange={e => setFromWalletId(e.target.value)}
                required
              >
                <option value="">Select a wallet to send from</option>
                {wallets?.map(w => (
                  <option key={w.id} value={w.id}>{w.name} — {w.balance} {w.currency}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label>Recipient Email</Label>
              <Input type="email" value={recipientEmail} onChange={e => setRecipientEmail(e.target.value)} placeholder="hello@example.com" required className="h-12 bg-secondary/50 focus:bg-background" />
            </div>

            <div className="space-y-2">
              <Label>Amount</Label>
              <Input type="number" step="0.01" min="0" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" required className="font-mono text-xl h-14 bg-secondary/50 focus:bg-background" />
            </div>

            <div className="space-y-2">
              <Label>Note (Optional)</Label>
              <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="What's this for?" className="h-12 bg-secondary/50 focus:bg-background" />
            </div>

            <Button type="submit" className="w-full h-14 text-lg mt-4 font-semibold shadow-lg shadow-primary/20" disabled={createTx.isPending}>
              {createTx.isPending ? "Processing..." : "Send Funds"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
