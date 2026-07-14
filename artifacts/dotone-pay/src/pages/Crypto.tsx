import { useState } from "react";
import { useGetCryptoHoldings, useGetCryptoMarket, useBuyCrypto, getGetCryptoHoldingsQueryKey, useGetWallets } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, Button, Badge, Input, Label } from "@/components/ui";
import { Bitcoin, TrendingUp, TrendingDown, ArrowRight } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

export function Crypto() {
  const { data: holdings, isLoading: holdsLoading } = useGetCryptoHoldings();
  const { data: market, isLoading: marketLoading } = useGetCryptoMarket();
  const { data: wallets } = useGetWallets();
  const buyCrypto = useBuyCrypto();
  const queryClient = useQueryClient();

  const [selectedCoin, setSelectedCoin] = useState<string | null>(null);
  const [buyAmount, setBuyAmount] = useState("");
  const [walletId, setWalletId] = useState("");

  const totalValue = holdings?.reduce((acc, h) => acc + h.valueUsd, 0) || 0;
  
  const handleBuy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCoin || !buyAmount || !walletId) return;

    buyCrypto.mutate({
      data: {
        symbol: selectedCoin,
        amountUsd: parseFloat(buyAmount),
        fromWalletId: parseInt(walletId)
      }
    }, {
      onSuccess: () => {
        setSelectedCoin(null);
        setBuyAmount("");
        queryClient.invalidateQueries({ queryKey: getGetCryptoHoldingsQueryKey() });
      }
    });
  };

  if (holdsLoading || marketLoading) return <div className="p-8 text-center text-muted-foreground">Loading crypto...</div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Crypto Portfolio</h1>
          <p className="text-muted-foreground mt-1">Manage your digital assets.</p>
        </div>
      </div>

      <Card className="bg-gradient-to-br from-card to-card/50 border-accent/20">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-2">Total Balance</p>
              <div className="text-5xl font-bold font-mono tracking-tight text-accent">
                {formatCurrency(totalValue)}
              </div>
            </div>
            <div className="w-16 h-16 rounded-full bg-accent/10 flex items-center justify-center">
              <Bitcoin className="w-8 h-8 text-accent" />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Holdings */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Your Holdings</h2>
          <div className="space-y-4">
            {holdings?.length === 0 ? (
              <Card><CardContent className="p-6 text-center text-muted-foreground">No crypto holdings yet. Start investing today.</CardContent></Card>
            ) : holdings?.map(h => (
              <Card key={h.id} className="hover:border-accent/50 transition-colors">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center font-bold text-foreground">
                      {h.symbol[0]}
                    </div>
                    <div>
                      <p className="font-semibold">{h.name}</p>
                      <p className="text-sm text-muted-foreground">{h.amount} {h.symbol}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold font-mono">{formatCurrency(h.valueUsd)}</p>
                    <div className={`flex items-center justify-end text-sm ${h.change24h >= 0 ? "text-success" : "text-destructive"}`}>
                      {h.change24h >= 0 ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
                      {Math.abs(h.change24h)}%
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Market */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Market Prices</h2>
          <Card>
            <div className="divide-y divide-border">
              {market?.map(m => (
                <div key={m.symbol} className="p-4 flex items-center justify-between hover:bg-secondary/30 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center font-bold text-foreground">
                      {m.symbol[0]}
                    </div>
                    <div>
                      <p className="font-semibold">{m.name} <span className="text-muted-foreground text-sm font-normal">{m.symbol}</span></p>
                      <div className={`flex items-center text-sm ${m.change24h >= 0 ? "text-success" : "text-destructive"}`}>
                        {m.change24h >= 0 ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
                        {Math.abs(m.change24h)}%
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <p className="font-bold font-mono">{formatCurrency(m.currentPrice)}</p>
                    <Button size="sm" variant="outline" onClick={() => setSelectedCoin(m.symbol)}>Buy</Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {selectedCoin && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-md border-accent shadow-2xl">
            <CardHeader>
              <CardTitle className="flex justify-between items-center">
                <span>Buy {selectedCoin}</span>
                <Button variant="ghost" size="sm" onClick={() => setSelectedCoin(null)}>Close</Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleBuy} className="space-y-4">
                <div className="space-y-2">
                  <Label>Amount (USD)</Label>
                  <Input type="number" step="1" min="10" value={buyAmount} onChange={e => setBuyAmount(e.target.value)} placeholder="100" required className="font-mono text-lg h-12" />
                </div>
                <div className="space-y-2">
                  <Label>Pay from Wallet</Label>
                  <select 
                    className="flex h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={walletId}
                    onChange={e => setWalletId(e.target.value)}
                    required
                  >
                    <option value="">Select USD Wallet</option>
                    {wallets?.filter(w => w.currency === 'USD').map(w => (
                      <option key={w.id} value={w.id}>{w.name} ({w.balance} USD)</option>
                    ))}
                  </select>
                </div>
                <Button type="submit" className="w-full h-12 text-base mt-4 bg-accent text-accent-foreground hover:bg-accent/90" disabled={buyCrypto.isPending}>
                  {buyCrypto.isPending ? "Processing..." : `Confirm Buy`}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
