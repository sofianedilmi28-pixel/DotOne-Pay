import { useState } from "react";
import { useGetWallets, useCreateWallet, getGetWalletsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, Button, Input, Label, Badge } from "@/components/ui";
import { Wallet as WalletIcon, Plus, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";

export function Wallets() {
  const { data: wallets, isLoading } = useGetWallets();
  const [showAdd, setShowAdd] = useState(false);
  const [newCurrency, setNewCurrency] = useState("");
  const [newName, setNewName] = useState("");
  const createWallet = useCreateWallet();
  const queryClient = useQueryClient();

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    createWallet.mutate({
      data: { name: newName, currency: newCurrency, initialBalance: 0 }
    }, {
      onSuccess: () => {
        setShowAdd(false);
        queryClient.invalidateQueries({ queryKey: getGetWalletsQueryKey() });
        setNewName("");
        setNewCurrency("");
      }
    });
  };

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">Loading wallets...</div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Wallets</h1>
        <Button onClick={() => setShowAdd(!showAdd)}>
          <Plus className="w-4 h-4 mr-2" /> Add Wallet
        </Button>
      </div>

      {showAdd && (
        <Card className="border-primary bg-primary/5">
          <CardContent className="pt-6">
            <form onSubmit={handleAdd} className="flex flex-col sm:flex-row items-end gap-4">
              <div className="space-y-2 flex-1 w-full">
                <Label htmlFor="name">Wallet Name</Label>
                <Input id="name" value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. Savings" required />
              </div>
              <div className="space-y-2 flex-1 w-full">
                <Label htmlFor="currency">Currency Code</Label>
                <Input id="currency" value={newCurrency} onChange={e => setNewCurrency(e.target.value)} placeholder="e.g. USD, EUR" required />
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button type="submit" disabled={createWallet.isPending}>
                  {createWallet.isPending ? "Adding..." : "Create"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {wallets?.map(wallet => (
          <Link key={wallet.id} href={`/wallets/${wallet.id}`} className="block">
            <Card className="cursor-pointer hover:border-primary/50 transition-colors group relative overflow-hidden h-full">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-3xl group-hover:bg-primary/20 transition-colors" />
              <CardHeader className="pb-2 relative z-10">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
                    <WalletIcon className="w-5 h-5 text-primary" />
                  </div>
                  {wallet.isPrimary && <Badge variant="secondary">Primary</Badge>}
                </div>
                <CardTitle className="mt-4">{wallet.name}</CardTitle>
              </CardHeader>
              <CardContent className="relative z-10">
                <div className="text-3xl font-bold font-mono tracking-tight mt-2">
                  {wallet.balance} <span className="text-lg text-muted-foreground">{wallet.currency}</span>
                </div>
                <div className="flex items-center text-sm text-primary mt-6 group-hover:translate-x-1 transition-transform">
                  View details <ArrowRight className="w-4 h-4 ml-1" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
