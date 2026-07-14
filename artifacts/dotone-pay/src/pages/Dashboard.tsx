import { useGetDashboardSummary } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, Button, Badge } from "@/components/ui";
import { ArrowUpRight, ArrowDownRight, Wallet, CreditCard, ArrowRight, Activity } from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import { Link } from "wouter";

export function Dashboard() {
  const { data: summary, isLoading } = useGetDashboardSummary();

  if (isLoading) {
    return <div className="animate-pulse space-y-8">
      <div className="h-10 w-48 bg-secondary rounded-lg"></div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="h-40 bg-secondary rounded-xl"></div>
        <div className="h-40 bg-secondary rounded-xl"></div>
        <div className="h-40 bg-secondary rounded-xl"></div>
      </div>
      <div className="h-96 bg-secondary rounded-xl"></div>
    </div>;
  }

  if (!summary) return null;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
        <div className="flex items-center gap-3">
          <Link href="/send" className="block">
            <Button><ArrowUpRight className="w-4 h-4 mr-2" /> Send</Button>
          </Link>
          <Button variant="secondary"><ArrowDownRight className="w-4 h-4 mr-2" /> Receive</Button>
        </div>
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-gradient-to-br from-card to-card/50 border-primary/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Wallet className="w-4 h-4 text-primary" /> Total Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono tracking-tight text-foreground">
              {formatCurrency(summary.totalBalanceUsd)}
            </div>
            <div className="text-sm text-muted-foreground mt-2">Across {summary.walletCount} wallets</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-accent" /> Total Spent
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono tracking-tight">
              {formatCurrency(summary.totalSpentThisMonth)}
            </div>
            <div className="text-sm text-muted-foreground mt-2">This month • {summary.activeCards} active cards</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Activity className="w-4 h-4 text-green-500" /> Crypto Portfolio
            </CardTitle>
            <Badge variant={summary.cryptoPortfolioChange24h >= 0 ? "success" : "destructive"} className="font-mono">
              {summary.cryptoPortfolioChange24h >= 0 ? "+" : ""}{summary.cryptoPortfolioChange24h}%
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono tracking-tight">
              {formatCurrency(summary.totalCryptoValueUsd)}
            </div>
            <div className="text-sm text-muted-foreground mt-2">24h Change</div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Recent Activity</h2>
          <Link href="/transactions" className="block">
            <div className="text-sm text-primary hover:underline cursor-pointer flex items-center gap-1">
              View all <ArrowRight className="w-4 h-4" />
            </div>
          </Link>
        </div>
        <Card>
          <div className="divide-y divide-border">
            {summary.recentTransactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between p-4 hover:bg-secondary/50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center",
                    tx.type === 'receive' || tx.type === 'topup' ? "bg-success/20 text-success" :
                    tx.type === 'send' || tx.type === 'card_payment' ? "bg-primary/20 text-primary" :
                    "bg-secondary text-foreground"
                  )}>
                    {tx.type === 'receive' || tx.type === 'topup' ? <ArrowDownRight className="w-5 h-5" /> : 
                     tx.type === 'send' || tx.type === 'card_payment' ? <ArrowUpRight className="w-5 h-5" /> : 
                     <Wallet className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="font-medium">{tx.description || tx.type}</p>
                    <p className="text-sm text-muted-foreground">{new Date(tx.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={cn(
                    "font-bold font-mono",
                    (tx.type === 'receive' || tx.type === 'topup') ? "text-success" : "text-foreground"
                  )}>
                    {(tx.type === 'receive' || tx.type === 'topup') ? "+" : "-"}{tx.amount} {tx.currency}
                  </p>
                  <p className="text-sm text-muted-foreground capitalize">{tx.status}</p>
                </div>
              </div>
            ))}
            {summary.recentTransactions.length === 0 && (
              <div className="p-8 text-center text-muted-foreground">No recent transactions</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
