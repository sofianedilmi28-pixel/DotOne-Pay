import { useRoute, Link } from "wouter";
import { useGetWallet, useGetTransactions, getGetWalletQueryKey, getGetTransactionsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui";
import { ArrowLeft, ArrowUpRight, ArrowDownRight } from "lucide-react";

export function WalletDetail() {
  const [, params] = useRoute("/wallets/:id");
  const id = params?.id ? parseInt(params.id) : 0;
  
  const { data: wallet, isLoading: isWalletLoading } = useGetWallet(id, { query: { enabled: !!id, queryKey: getGetWalletQueryKey(id) } });
  const { data: transactions, isLoading: isTxLoading } = useGetTransactions({ walletId: id }, { query: { enabled: !!id, queryKey: getGetTransactionsQueryKey({ walletId: id }) } });

  if (isWalletLoading) return <div className="p-8 text-center">Loading wallet...</div>;
  if (!wallet) return <div className="p-8 text-center text-muted-foreground">Wallet not found</div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Link href="/wallets" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft className="w-4 h-4 mr-1" /> Back to Wallets
      </Link>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{wallet.name}</h1>
          <p className="text-muted-foreground mt-1">{wallet.currency} Wallet</p>
        </div>
        <div className="text-right">
          <div className="text-4xl font-bold font-mono tracking-tight">{wallet.balance} <span className="text-xl text-muted-foreground">{wallet.currency}</span></div>
          {wallet.isPrimary && <Badge className="mt-2">Primary Wallet</Badge>}
        </div>
      </div>

      <div>
        <h2 className="text-xl font-semibold mb-4">Transaction History</h2>
        <Card>
          <div className="divide-y divide-border">
            {isTxLoading ? (
              <div className="p-8 text-center text-muted-foreground">Loading transactions...</div>
            ) : transactions?.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">No transactions yet</div>
            ) : transactions?.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between p-4 hover:bg-secondary/50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                    tx.type === 'receive' || tx.type === 'topup' ? "bg-success/20 text-success" :
                    "bg-primary/20 text-primary"
                  }`}>
                    {tx.type === 'receive' || tx.type === 'topup' ? <ArrowDownRight className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="font-medium">{tx.description || tx.type}</p>
                    <p className="text-sm text-muted-foreground">{new Date(tx.createdAt).toLocaleString()}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`font-bold font-mono ${
                    (tx.type === 'receive' || tx.type === 'topup') ? "text-success" : "text-foreground"
                  }`}>
                    {(tx.type === 'receive' || tx.type === 'topup') ? "+" : "-"}{tx.amount} {tx.currency}
                  </p>
                  <p className="text-sm text-muted-foreground capitalize">{tx.status}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
