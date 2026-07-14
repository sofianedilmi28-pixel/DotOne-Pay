import { useState } from "react";
import { useGetCards, useCreateCard, getGetCardsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, Button, Badge, Input, Label } from "@/components/ui";
import { CreditCard, Plus, Eye, Copy } from "lucide-react";
import { Link } from "wouter";
import { formatCurrency } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

export function Cards() {
  const { data: cards, isLoading } = useGetCards();
  const createCard = useCreateCard();
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [label, setLabel] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    createCard.mutate({
      data: {
        label: label || "Virtual Card",
        network: "visa"
      }
    }, {
      onSuccess: () => {
        setShowAdd(false);
        setLabel("");
        queryClient.invalidateQueries({ queryKey: getGetCardsQueryKey() });
      }
    });
  };

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">Loading cards...</div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Virtual Cards</h1>
          <p className="text-muted-foreground mt-1">Issue cards instantly for secure online payments.</p>
        </div>
        <Button onClick={() => setShowAdd(!showAdd)}>
          <Plus className="w-4 h-4 mr-2" /> New Card
        </Button>
      </div>

      {showAdd && (
        <Card className="border-primary bg-primary/5">
          <CardContent className="pt-6">
            <form onSubmit={handleAdd} className="flex flex-col sm:flex-row items-end gap-4">
              <div className="space-y-2 flex-1 w-full">
                <Label htmlFor="label">Card Label</Label>
                <Input id="label" value={label} onChange={e => setLabel(e.target.value)} placeholder="e.g. Netflix Subscription" required />
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button type="submit" disabled={createCard.isPending}>
                  {createCard.isPending ? "Creating..." : "Issue Card"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {cards?.map(card => (
          <Link key={card.id} href={`/cards/${card.id}`} className="block">
            <div className="relative group cursor-pointer perspective-1000">
              <div className="w-full h-56 rounded-2xl p-6 flex flex-col justify-between text-white relative overflow-hidden transition-transform duration-500 group-hover:scale-[1.02] shadow-2xl"
                   style={{ background: card.color || 'linear-gradient(135deg, hsl(250 80% 65%), hsl(230 40% 20%))' }}>
                
                {/* Decorative noise/pattern */}
                <div className="absolute inset-0 opacity-20 pointer-events-none mix-blend-overlay bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-white via-transparent to-transparent" />
                
                <div className="flex justify-between items-start relative z-10">
                  <div className="font-medium text-lg tracking-wide opacity-90">{card.label}</div>
                  <div className="text-2xl font-bold italic opacity-80">{card.network === 'visa' ? 'VISA' : 'MC'}</div>
                </div>
                
                <div className="relative z-10 mt-8">
                  <div className="text-2xl tracking-[0.2em] font-mono opacity-90 flex gap-4">
                    <span>****</span>
                    <span>****</span>
                    <span>****</span>
                    <span>{card.last4}</span>
                  </div>
                </div>

                <div className="flex justify-between items-end relative z-10 text-sm opacity-80 font-mono mt-4">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider mb-1">Valid Thru</div>
                    <div>{card.expiryMonth.toString().padStart(2, '0')}/{card.expiryYear.toString().slice(2)}</div>
                  </div>
                  <div>
                    <Badge variant={card.status === 'active' ? 'default' : 'secondary'} className="bg-white/20 hover:bg-white/30 text-white border-0">
                      {card.status}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Spend Progress */}
              <div className="mt-4 px-2">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted-foreground">Spent this month</span>
                  <span className="font-mono font-medium">{formatCurrency(card.spentThisMonth)}</span>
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
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
