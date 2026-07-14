import { useRoute, Link } from "wouter";
import { useGetCard, useGetPayments, useUpdateCard, getGetCardQueryKey, getGetPaymentsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Switch, Label } from "@/components/ui";
import { ArrowLeft, CreditCard, Lock, Unlock, Settings2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

export function CardDetail() {
  const [, params] = useRoute("/cards/:id");
  const id = params?.id ? parseInt(params.id) : 0;
  
  const { data: card, isLoading: isCardLoading } = useGetCard(id, { query: { enabled: !!id, queryKey: getGetCardQueryKey(id) } });
  const { data: payments, isLoading: isPaymentsLoading } = useGetPayments({ cardId: id }, { query: { enabled: !!id, queryKey: getGetPaymentsQueryKey({ cardId: id }) } });
  const updateCard = useUpdateCard();
  const queryClient = useQueryClient();

  const handleToggleFreeze = () => {
    if (!card) return;
    const newStatus = card.status === 'active' ? 'frozen' : 'active';
    updateCard.mutate({
      id: card.id,
      data: { status: newStatus }
    }, {
      onSuccess: () => {
        queryClient.setQueryData(['/api/cards', id], (old: any) => old ? { ...old, status: newStatus } : old);
      }
    });
  };

  if (isCardLoading) return <div className="p-8 text-center">Loading card...</div>;
  if (!card) return <div className="p-8 text-center text-muted-foreground">Card not found</div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Link href="/cards" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-2">
        <ArrowLeft className="w-4 h-4 mr-1" /> Back to Cards
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="w-full aspect-[1.586] rounded-2xl p-6 flex flex-col justify-between text-white relative overflow-hidden shadow-2xl"
               style={{ background: card.color || 'linear-gradient(135deg, hsl(250 80% 65%), hsl(230 40% 20%))' }}>
            <div className="absolute inset-0 opacity-20 pointer-events-none mix-blend-overlay bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-white via-transparent to-transparent" />
            <div className="flex justify-between items-start relative z-10">
              <div className="font-medium text-lg tracking-wide opacity-90">{card.label}</div>
              <div className="text-2xl font-bold italic opacity-80">{card.network === 'visa' ? 'VISA' : 'MC'}</div>
            </div>
            <div className="relative z-10 mt-8">
              <div className="text-2xl tracking-[0.2em] font-mono opacity-90 flex gap-4">
                <span>****</span><span>****</span><span>****</span><span>{card.last4}</span>
              </div>
            </div>
            <div className="flex justify-between items-end relative z-10 text-sm opacity-80 font-mono mt-4">
              <div>
                <div className="text-[10px] uppercase tracking-wider mb-1">Valid Thru</div>
                <div>{card.expiryMonth.toString().padStart(2, '0')}/{card.expiryYear.toString().slice(2)}</div>
              </div>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2"><Settings2 className="w-5 h-5" /> Controls</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-base">Freeze Card</Label>
                  <p className="text-sm text-muted-foreground">Temporarily block payments</p>
                </div>
                <Switch checked={card.status === 'frozen'} onCheckedChange={handleToggleFreeze} />
              </div>
              
              <div className="pt-4 border-t border-border">
                <div className="flex justify-between text-sm mb-2">
                  <span className="font-medium">Monthly Limit</span>
                  <span className="font-mono">{card.spendLimitMonthly ? formatCurrency(card.spendLimitMonthly) : 'No limit'}</span>
                </div>
                <div className="flex justify-between text-sm text-muted-foreground mb-3">
                  <span>Spent</span>
                  <span className="font-mono">{formatCurrency(card.spentThisMonth)}</span>
                </div>
                {card.spendLimitMonthly && (
                  <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary transition-all duration-1000" 
                      style={{ width: `${Math.min((card.spentThisMonth / card.spendLimitMonthly) * 100, 100)}%` }} 
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <h2 className="text-xl font-semibold mb-4">Payment History</h2>
          <Card>
            <div className="divide-y divide-border">
              {isPaymentsLoading ? (
                <div className="p-8 text-center text-muted-foreground">Loading payments...</div>
              ) : payments?.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">No payments made with this card</div>
              ) : payments?.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between p-4 hover:bg-secondary/50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center text-foreground">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-medium text-lg">{payment.merchant}</p>
                      <p className="text-sm text-muted-foreground">{new Date(payment.createdAt).toLocaleString()} • {payment.merchantCategory}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold font-mono text-lg">-{formatCurrency(payment.amount, payment.currency)}</p>
                    <Badge variant={payment.status === 'approved' ? 'success' : payment.status === 'declined' ? 'destructive' : 'secondary'} className="mt-1 capitalize">
                      {payment.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
