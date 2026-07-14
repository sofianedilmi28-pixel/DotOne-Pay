import { useState } from "react";
import { useGetTransactions } from "@workspace/api-client-react";
import { Card, Badge } from "@/components/ui";
import { ArrowUpRight, ArrowDownRight, Wallet, History, Filter } from "lucide-react";

export function Transactions() {
  const [filter, setFilter] = useState<string>("all");
  const { data: transactions, isLoading } = useGetTransactions();

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">Loading transactions...</div>;

  const filteredTxs = transactions?.filter(tx => filter === "all" || tx.type === filter);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center">
            <History className="w-6 h-6 text-foreground" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Transactions</h1>
            <p className="text-muted-foreground mt-1">Your complete financial history.</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        <Filter className="w-4 h-4 text-muted-foreground mr-2" />
        {["all", "send", "receive", "topup", "card_payment", "crypto_buy"].map(type => (
          <button
            key={type}
            onClick={() => setFilter(type)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${
              filter === type ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
            }`}
          >
            {type.charAt(0).toUpperCase() + type.slice(1).replace("_", " ")}
          </button>
        ))}
      </div>

      <Card className="border-border">
        <div className="divide-y divide-border">
          {filteredTxs?.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No transactions found</div>
          ) : filteredTxs?.map((tx) => (
            <div key={tx.id} className="flex items-center justify-between p-5 hover:bg-secondary/30 transition-colors">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                  tx.type === 'receive' || tx.type === 'topup' ? "bg-success/20 text-success" :
                  tx.type === 'send' || tx.type === 'card_payment' ? "bg-primary/20 text-primary" :
                  "bg-accent/20 text-accent"
                }`}>
                  {tx.type === 'receive' || tx.type === 'topup' ? <ArrowDownRight className="w-6 h-6" /> : 
                   tx.type === 'send' || tx.type === 'card_payment' ? <ArrowUpRight className="w-6 h-6" /> : 
                   <Wallet className="w-6 h-6" />}
                </div>
                <div>
                  <p className="font-semibold text-lg">{tx.description || tx.type.replace('_', ' ')}</p>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                    <span>{new Date(tx.createdAt).toLocaleDateString()}</span>
                    <span>•</span>
                    <span>{new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {tx.recipientEmail && (
                      <>
                        <span>•</span>
                        <span>{tx.recipientEmail}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <p className={`font-bold font-mono text-xl ${
                  (tx.type === 'receive' || tx.type === 'topup') ? "text-success" : "text-foreground"
                }`}>
                  {(tx.type === 'receive' || tx.type === 'topup') ? "+" : "-"}{tx.amount.toFixed(2)} {tx.currency}
                </p>
                <Badge variant={
                  tx.status === 'completed' ? "success" : 
                  tx.status === 'pending' ? "secondary" : "destructive"
                } className="mt-2 capitalize">
                  {tx.status}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
