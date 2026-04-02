import { useAuth } from "@/lib/auth";
import { useGetMe, useGetUserTransactions, getGetMeQueryKey, getGetUserTransactionsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Gem, ArrowUpRight, ArrowDownRight, Wallet, DollarSign, Link as LinkIcon, CheckCircle, Phone, Bell, MessageSquare, Calendar, TrendingUp, Lock, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";

function getMonthEndInfo() {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const daysLeft = lastDay.getDate() - now.getDate();
  const isMonthEnd = daysLeft <= 2;
  const monthName = now.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return { lastDay, daysLeft, isMonthEnd, monthName };
}

export default function WalletPage() {
  const { userId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: user, refetch: refetchUser } = useGetMe();
  const { data: transactions } = useGetUserTransactions(userId || 0, { query: { enabled: !!userId } });

  const [connectLoading, setConnectLoading] = useState(false);
  const [payoutLoading, setPayoutLoading] = useState(false);

  const monthInfo = useMemo(() => getMonthEndInfo(), []);

  const monthlyDiamonds = (user as any)?.monthlyDiamonds || 0;
  const multiplied = monthlyDiamonds * 3;
  const cashValue = (multiplied * 0.30).toFixed(2);

  const [phoneInput, setPhoneInput] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [phoneStep, setPhoneStep] = useState<"idle" | "otp">("idle");
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [testSmsLoading, setTestSmsLoading] = useState(false);

  const handleMonthlyPayout = async () => {
    if (!userId) return;
    setPayoutLoading(true);
    try {
      const res = await fetch("/api/stripe/monthly-payout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({
        title: "Monthly Payout Processed!",
        description: `$${data.cashAmount} transferred to your Stripe account. Your monthly diamonds have been reset.`,
        className: "bg-emerald-500/20 border-emerald-500 text-emerald-300",
      });
      refetchUser();
      if (userId) queryClient.invalidateQueries({ queryKey: getGetUserTransactionsQueryKey(userId) });
    } catch (err: any) {
      toast({ title: "Payout Failed", description: err?.message, variant: "destructive" });
    } finally {
      setPayoutLoading(false);
    }
  };

  const handleSavePhone = async () => {
    if (!userId) return;
    setPhoneLoading(true);
    try {
      const res = await fetch("/api/sms/save-phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, phone: phoneInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPhoneStep("otp");
      toast({ title: "Code Sent!", description: "Check your phone for the 6-digit verification code." });
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!userId) return;
    setPhoneLoading(true);
    try {
      const res = await fetch("/api/sms/verify-phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, code: otpInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPhoneStep("idle");
      setOtpInput("");
      refetchUser();
      toast({ title: "Phone Verified!", description: "You'll now receive jackpot & payout SMS alerts.", className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" });
    } catch (err: any) {
      toast({ title: "Invalid Code", description: err?.message, variant: "destructive" });
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleTestSms = async () => {
    if (!userId) return;
    setTestSmsLoading(true);
    try {
      const res = await fetch("/api/sms/test-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({ title: "Test SMS Sent!", description: data.message, className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" });
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    } finally {
      setTestSmsLoading(false);
    }
  };

  const handleConnectStripe = async () => {
    if (!userId) return;
    setConnectLoading(true);
    try {
      const res = await fetch("/api/stripe/connect/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (data.url) {
        window.open(data.url, "_blank");
      } else {
        throw new Error(data.error || "Failed to create Stripe Connect link");
      }
    } catch (err: any) {
      toast({ title: "Stripe Error", description: err?.message || "Could not connect Stripe account", variant: "destructive" });
    } finally {
      setConnectLoading(false);
    }
  };

  const hasStripeAccount = !!user?.stripeAccountId;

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
              Diamond Balance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-6xl font-bold text-glow-primary flex items-center gap-4">
              {user?.diamonds?.toLocaleString() || 0}
              <Gem className="w-10 h-10 text-primary" />
            </div>

            {/* Monthly Cashout Section */}
            <div className="p-5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-emerald-400">Monthly Payout — {monthInfo.monthName}</h3>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-lg bg-black/30 border border-white/5">
                  <p className="text-xs text-muted-foreground mb-1">Monthly Earned</p>
                  <p className="font-bold text-white flex items-center justify-center gap-1">
                    {monthlyDiamonds.toLocaleString()} <Gem className="w-3 h-3 text-primary" />
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-black/30 border border-white/5">
                  <p className="text-xs text-muted-foreground mb-1">× 3 Multiplied</p>
                  <p className="font-bold text-primary flex items-center justify-center gap-1">
                    {multiplied.toLocaleString()} <TrendingUp className="w-3 h-3" />
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-black/30 border border-white/5">
                  <p className="text-xs text-muted-foreground mb-1">Cash Value</p>
                  <p className="text-xl font-bold text-emerald-400">${cashValue}</p>
                </div>
              </div>

              <div className="text-xs text-muted-foreground bg-black/20 rounded-lg p-3">
                Formula: Monthly Diamonds × 3 × $0.30 = Payout
              </div>

              {monthInfo.isMonthEnd ? (
                hasStripeAccount ? (
                  <Button
                    className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold shadow-[0_0_20px_rgba(16,185,129,0.3)]"
                    onClick={handleMonthlyPayout}
                    disabled={payoutLoading || monthlyDiamonds === 0}
                    data-testid="button-monthly-cashout"
                  >
                    <DollarSign className="w-4 h-4 mr-2" />
                    {payoutLoading ? "Processing..." : `Cash Out $${cashValue} via Stripe`}
                  </Button>
                ) : (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm text-amber-300">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    Connect your Stripe account to cash out at month-end.
                  </div>
                )
              ) : (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-white/5 border border-white/10 text-sm text-muted-foreground">
                  <Lock className="w-4 h-4 flex-shrink-0" />
                  Cashout unlocks in <span className="font-bold text-white ml-1">{monthInfo.daysLeft} day{monthInfo.daysLeft !== 1 ? "s" : ""}</span>
                  &nbsp;(last 3 days of month)
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Stripe Connect Card */}
        <Card className="glass-panel border-secondary/20">
          <CardHeader>
            <CardTitle>Stripe Connect</CardTitle>
            <CardDescription>Link your payout account</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-lg bg-black/40 border border-white/5 flex items-center justify-between">
              <span className="text-sm font-medium">Account Status</span>
              {hasStripeAccount ? (
                <span className="text-xs px-2 py-1 rounded bg-emerald-500/20 text-emerald-500 font-bold flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" /> CONNECTED
                </span>
              ) : (
                <span className="text-xs px-2 py-1 rounded bg-amber-500/20 text-amber-400 font-bold">NOT LINKED</span>
              )}
            </div>
            {hasStripeAccount && (
              <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                <span className="text-sm font-medium block mb-1">Stripe ID</span>
                <span className="text-xs text-muted-foreground font-mono truncate block">{user?.stripeAccountId}</span>
              </div>
            )}
            <Button
              variant="outline"
              className="w-full border-secondary text-secondary hover:bg-secondary/10"
              onClick={handleConnectStripe}
              disabled={connectLoading}
              data-testid="button-connect-stripe"
            >
              <LinkIcon className="w-4 h-4 mr-2" />
              {connectLoading ? "Opening..." : hasStripeAccount ? "Manage Stripe Account" : "Connect Stripe"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* SMS Notifications Card */}
      <Card className="glass-panel border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-primary" />
            SMS Notifications
          </CardTitle>
          <CardDescription>Get instant alerts for jackpot wins and payouts</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Phone className="w-4 h-4 text-primary" />
                {user?.phone ? (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> {user.phone}
                  </span>
                ) : (
                  <span className="text-muted-foreground">No phone linked</span>
                )}
              </div>

              {phoneStep === "idle" ? (
                <div className="flex gap-2">
                  <Input
                    placeholder="+15551234567"
                    value={phoneInput}
                    onChange={e => setPhoneInput(e.target.value)}
                    className="bg-background/50 border-primary/30 font-mono text-sm"
                    data-testid="input-phone"
                  />
                  <Button
                    onClick={handleSavePhone}
                    disabled={phoneLoading || !phoneInput}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground shrink-0"
                    data-testid="button-save-phone"
                  >
                    {phoneLoading ? "Sending..." : "Send Code"}
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">Enter the 6-digit code sent to your phone:</p>
                  <div className="flex gap-2">
                    <Input
                      placeholder="123456"
                      value={otpInput}
                      onChange={e => setOtpInput(e.target.value)}
                      maxLength={6}
                      className="bg-background/50 border-primary/30 font-mono text-center text-lg tracking-widest"
                      data-testid="input-otp"
                    />
                    <Button
                      onClick={handleVerifyOtp}
                      disabled={phoneLoading || otpInput.length < 6}
                      className="bg-emerald-500 hover:bg-emerald-600 text-white shrink-0"
                      data-testid="button-verify-otp"
                    >
                      {phoneLoading ? "Verifying..." : "Verify"}
                    </Button>
                  </div>
                  <button className="text-xs text-muted-foreground underline" onClick={() => setPhoneStep("idle")}>
                    Use a different number
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-black/40 border border-white/5 space-y-2">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">You'll receive SMS for:</p>
                <ul className="text-sm space-y-1.5">
                  <li className="flex items-center gap-2"><MessageSquare className="w-3 h-3 text-primary" /> Jackpot wins 🎰</li>
                  <li className="flex items-center gap-2"><MessageSquare className="w-3 h-3 text-emerald-400" /> Stripe payouts 💸</li>
                </ul>
              </div>
              {user?.phone && (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full border-primary/30 text-primary hover:bg-primary/10"
                  onClick={handleTestSms}
                  disabled={testSmsLoading}
                  data-testid="button-test-sms"
                >
                  {testSmsLoading ? "Sending..." : "Send Test SMS"}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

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
                <div key={tx.id} data-testid={`row-transaction-${tx.id}`} className="flex items-center justify-between p-4 rounded-lg bg-card/50 border border-border/50 hover:bg-card hover:border-white/20 transition-all">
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
