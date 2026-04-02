import { useAuth } from "@/lib/auth";
import { useGetMe, useGetUserTransactions, useCalculatePayout, getGetMeQueryKey, getGetUserTransactionsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Gem, ArrowUpRight, ArrowDownRight, Wallet, DollarSign, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

export default function WalletPage() {
  const { userId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: user } = useGetMe();
  const { data: transactions } = useGetUserTransactions(userId || 0, { query: { enabled: !!userId } });
  
  const calculateMutation = useCalculatePayout();
  const [payoutResult, setPayoutResult] = useState<any>(null);

  const handleCalculate = async () => {
    if (!userId) return;
    try {
      const res = await calculateMutation.mutateAsync({ data: { userId } });
      setPayoutResult(res);
    } catch (err: any) {
      toast({ title: "Calculation Failed", description: err?.message || "Could not calculate payout", variant: "destructive" });
    }
  };

  const handleCashOut = () => {
    toast({ 
      title: "Cash Out Initiated", 
      description: "Transfer to Stripe account pending. This is a demo.",
      className: "bg-emerald-500/20 border-emerald-500 text-emerald-500"
    });
    setPayoutResult(null);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold text-glow-primary tracking-tight">Wallet & Payouts</h1>
        <p className="text-muted-foreground mt-1">Manage your empire's wealth.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Balance Card */}
        <Card className="glass-panel border-primary/30 md:col-span-2 relative overflow-hidden">
          <div className="absolute -right-20 -top-20 w-64 h-64 bg-primary/10 rounded-full blur-[50px] pointer-events-none" />
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-muted-foreground">
              <Wallet className="w-5 h-5" />
              Available Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="text-6xl font-bold text-glow-primary flex items-center gap-4">
                {user?.diamonds?.toLocaleString() || 0}
                <Gem className="w-10 h-10 text-primary" />
              </div>
              <Button 
                size="lg" 
                className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold shadow-[0_0_20px_rgba(16,185,129,0.3)]"
                onClick={handleCalculate}
                disabled={calculateMutation.isPending}
                data-testid="button-calculate-payout"
              >
                <DollarSign className="w-5 h-5 mr-2" />
                Calculate Cash Value
              </Button>
            </div>

            {/* Payout Result Box */}
            {payoutResult && (
              <div className="mt-8 p-6 rounded-xl border border-emerald-500/30 bg-emerald-500/5 animate-in slide-in-from-top-4">
                <h3 className="text-lg font-bold text-emerald-500 mb-4">Payout Estimate</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  <div>
                    <p className="text-sm text-muted-foreground">Tier</p>
                    <p className="font-bold text-white capitalize">{payoutResult.tier}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Conversion Rate</p>
                    <p className="font-bold text-white">{(payoutResult.rate * 100).toFixed(0)}%</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Diamonds</p>
                    <p className="font-bold text-white">{payoutResult.diamonds}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Cash Value</p>
                    <p className="text-2xl font-bold text-emerald-500">${payoutResult.cashAmount.toFixed(2)}</p>
                  </div>
                </div>
                <Button 
                  className="w-full bg-emerald-500 hover:bg-emerald-600 text-white"
                  onClick={handleCashOut}
                  data-testid="button-confirm-cashout"
                >
                  Confirm Cash Out
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Info Card */}
        <Card className="glass-panel border-secondary/20">
          <CardHeader>
            <CardTitle>Stripe Connect</CardTitle>
            <CardDescription>Payout destination</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-lg bg-black/40 border border-white/5 flex items-center justify-between">
              <span className="text-sm font-medium">Account Status</span>
              <span className="text-xs px-2 py-1 rounded bg-emerald-500/20 text-emerald-500 font-bold">VERIFIED</span>
            </div>
            <div className="p-4 rounded-lg bg-black/40 border border-white/5">
              <span className="text-sm font-medium block mb-1">Stripe ID</span>
              <span className="text-xs text-muted-foreground font-mono">{user?.stripeAccountId || "acct_demo_12345"}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Transaction History */}
      <Card className="glass-panel border-white/10">
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {!transactions?.length ? (
              <div className="text-center text-muted-foreground py-12">No transactions recorded yet.</div>
            ) : (
              transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between p-4 rounded-lg bg-card/50 border border-border/50 hover:bg-card hover:border-white/20 transition-all">
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-full ${tx.diamondsChange > 0 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-destructive/10 text-destructive'}`}>
                      {tx.diamondsChange > 0 ? <ArrowUpRight className="w-5 h-5" /> : <ArrowDownRight className="w-5 h-5" />}
                    </div>
                    <div>
                      <p className="font-medium">{tx.description}</p>
                      <p className="text-sm text-muted-foreground">{format(new Date(tx.timestamp), "MMM d, yyyy • h:mm a")}</p>
                    </div>
                  </div>
                  <div className={`text-xl font-bold flex items-center gap-1 ${tx.diamondsChange > 0 ? 'text-emerald-500' : 'text-destructive'}`}>
                    {tx.diamondsChange > 0 ? '+' : ''}{tx.diamondsChange} <Gem className="w-4 h-4" />
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
