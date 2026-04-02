import { useAuth } from "@/lib/auth";
import { useGetMe, useGetUserTransactions, getGetMeQueryKey, getGetUserTransactionsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Gem, ArrowUpRight, ArrowDownRight, Wallet, DollarSign, Link as LinkIcon, CheckCircle, Phone, Bell, MessageSquare, Calendar, Lock, AlertCircle, Clock, Banknote, FileText } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useMemo, useEffect, useCallback } from "react";
import { calculatePayout, MIN_CASHOUT_DIAMONDS, BONUS_TIERS } from "@/lib/payout";

function getMonthEndInfo() {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const daysLeft = lastDay.getDate() - now.getDate();
  const isMonthEnd = daysLeft <= 2;
  const monthName = now.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return { lastDay, daysLeft, isMonthEnd, monthName };
}

interface Payout {
  id: number;
  diamonds: number;
  cashAmount: string;
  status: string;
  note: string;
  createdAt: string;
}

interface PayoutLog {
  id: number;
  description: string;
  amount: string;
  createdAt: string;
}

const statusBadge = (status: string) => {
  if (status === "paid") return <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30">Paid</Badge>;
  if (status === "approved") return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">Approved</Badge>;
  return <Badge variant="outline" className="text-amber-400 border-amber-500/30">Pending</Badge>;
};

export default function WalletPage() {
  const { userId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: user, refetch: refetchUser } = useGetMe();
  const { data: transactions } = useGetUserTransactions(userId || 0, { query: { enabled: !!userId } });

  const [connectLoading, setConnectLoading] = useState(false);
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [payoutLogs, setPayoutLogs] = useState<PayoutLog[]>([]);
  const [showLogs, setShowLogs] = useState(false);

  const monthInfo = useMemo(() => getMonthEndInfo(), []);
  const monthlyDiamonds = (user as any)?.monthlyDiamonds || 0;
  const hasAgency = !!(user as any)?.agencyId;
  const payout = useMemo(() => calculatePayout(monthlyDiamonds, hasAgency), [monthlyDiamonds, hasAgency]);
  const matchedBonus = BONUS_TIERS.slice().sort((a, b) => b.minDiamonds - a.minDiamonds).find(t => monthlyDiamonds >= t.minDiamonds);

  const [phoneInput, setPhoneInput] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [phoneStep, setPhoneStep] = useState<"idle" | "otp">("idle");
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [testSmsLoading, setTestSmsLoading] = useState(false);

  const fetchPayouts = useCallback(async () => {
    if (!userId) return;
    const [pr, lr] = await Promise.all([
      fetch(`/api/payouts/user/${userId}`).then(r => r.json()),
      fetch(`/api/payouts/logs/${userId}`).then(r => r.json()),
    ]);
    setPayouts(Array.isArray(pr) ? pr : []);
    setPayoutLogs(Array.isArray(lr) ? lr : []);
  }, [userId]);

  useEffect(() => { fetchPayouts(); }, [fetchPayouts]);

  // Handle Stripe Connect return/refresh
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("stripe") === "success") {
      toast({ title: "Stripe Account Connected!", description: "Your bank account is linked. You can now receive payouts.", className: "bg-emerald-500/20 border-emerald-500 text-emerald-300" });
      window.history.replaceState({}, "", window.location.pathname);
      refetchUser();
    } else if (params.get("stripe") === "refresh") {
      toast({ title: "Stripe Onboarding Incomplete", description: "Please complete your Stripe onboarding to receive payouts.", variant: "destructive" });
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const hasPendingOrApproved = payouts.some(p => p.status === "pending" || p.status === "approved");

  const handleRequestPayout = async () => {
    if (!userId) return;
    setPayoutLoading(true);
    try {
      const res = await fetch("/api/payouts/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({
        title: "Payout Request Submitted!",
        description: `Your request for $${data.cashAmount} is now pending admin review. You'll be notified when it's approved.`,
        className: "bg-emerald-500/20 border-emerald-500 text-emerald-300",
      });
      refetchUser();
      fetchPayouts();
    } catch (err: any) {
      toast({ title: "Request Failed", description: err?.message, variant: "destructive" });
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
    } finally { setPhoneLoading(false); }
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
    } finally { setPhoneLoading(false); }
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
    } finally { setTestSmsLoading(false); }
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
    } finally { setConnectLoading(false); }
  };

  const hasStripeAccount = !!user?.stripeAccountId;

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold text-glow-primary tracking-tight">Wallet & Payouts</h1>
        <p className="text-muted-foreground mt-1">Manage your empire's wealth.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Balance + Payout Request */}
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

            <div className="p-5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-emerald-400">Monthly Payout — {monthInfo.monthName}</h3>
              </div>

              {/* Payout Breakdown */}
              <div className="space-y-2 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground flex items-center gap-1"><Gem className="w-3 h-3 text-primary" /> Monthly Diamonds</span>
                  <span className="font-bold text-white">{monthlyDiamonds.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Gross Value ($0.005 each)</span>
                  <span className="font-medium text-white">${payout.grossCash.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-destructive/80">
                  <span>Platform Fee (20%)</span>
                  <span>−${payout.adminCut.toFixed(2)}</span>
                </div>
                {hasAgency && (
                  <div className="flex justify-between items-center text-destructive/80">
                    <span>Agency Fee (10%)</span>
                    <span>−${payout.agencyCut.toFixed(2)}</span>
                  </div>
                )}
                {payout.bonusPercent > 0 && (
                  <div className="flex justify-between items-center text-emerald-400">
                    <span>Performance Bonus (+{payout.bonusPercent}%)</span>
                    <span>+${payout.creatorBonus.toFixed(2)}</span>
                  </div>
                )}
                <div className="border-t border-white/10 pt-2 flex justify-between items-center">
                  <span className="font-bold text-white">Net Payout</span>
                  <span className="text-xl font-black text-emerald-400">${payout.netCash.toFixed(2)}</span>
                </div>
              </div>

              {/* Bonus tier progress */}
              {!matchedBonus && (
                <div className="text-xs text-muted-foreground bg-black/20 rounded-lg p-3">
                  Reach <strong className="text-white">10,000 💎</strong> this month for a 5% performance bonus. Currently at {monthlyDiamonds.toLocaleString()}.
                </div>
              )}
              {monthlyDiamonds < MIN_CASHOUT_DIAMONDS && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  Minimum {MIN_CASHOUT_DIAMONDS.toLocaleString()} 💎 required to cash out. Need {(MIN_CASHOUT_DIAMONDS - monthlyDiamonds).toLocaleString()} more.
                </div>
              )}

              <div className="text-xs text-muted-foreground bg-black/20 rounded-lg p-3">
                Admin reviews and approves all payout requests before transfer.
              </div>

              {hasPendingOrApproved ? (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-blue-500/10 border border-blue-500/30 text-sm text-blue-300">
                  <Clock className="w-4 h-4 flex-shrink-0" />
                  You have a payout in progress — check the Payout History below.
                </div>
              ) : monthInfo.isMonthEnd ? (
                hasStripeAccount ? (
                  <Button
                    className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold shadow-[0_0_20px_rgba(16,185,129,0.3)]"
                    onClick={handleRequestPayout}
                    disabled={payoutLoading || monthlyDiamonds < MIN_CASHOUT_DIAMONDS}
                    data-testid="button-monthly-cashout"
                  >
                    <DollarSign className="w-4 h-4 mr-2" />
                    {payoutLoading ? "Submitting..." : `Request Payout — $${payout.netCash.toFixed(2)}`}
                  </Button>
                ) : (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm text-amber-300">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    Connect your Stripe account below to enable cashout.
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

        {/* Stripe Connect */}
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

      {/* Payout History */}
      {payouts.length > 0 && (
        <Card className="glass-panel border-white/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Banknote className="w-5 h-5 text-emerald-400" />
              Payout History
            </CardTitle>
            <CardDescription>Track the status of your payout requests</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {payouts.map(p => (
              <div key={p.id} className="flex items-center justify-between p-4 rounded-xl border border-white/10 bg-card/50 hover:border-primary/30 transition-all">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    {statusBadge(p.status)}
                    <span className="font-semibold text-emerald-400">${p.cashAmount}</span>
                    <span className="text-xs text-muted-foreground">{p.note}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{new Date(p.createdAt).toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium flex items-center gap-1">
                    <Gem className="w-3 h-3 text-primary" /> {p.diamonds.toLocaleString()}
                  </p>
                  <p className="text-xs text-muted-foreground">monthly diamonds</p>
                </div>
              </div>
            ))}
            {payoutLogs.length > 0 && (
              <div className="mt-2">
                <button
                  className="text-xs text-muted-foreground underline flex items-center gap-1"
                  onClick={() => setShowLogs(l => !l)}
                >
                  <FileText className="w-3 h-3" />
                  {showLogs ? "Hide" : "Show"} audit log ({payoutLogs.length} entries)
                </button>
                {showLogs && (
                  <div className="mt-3 space-y-2">
                    {payoutLogs.map(log => (
                      <div key={log.id} className="flex items-center justify-between text-xs p-3 rounded-lg bg-black/30 border border-white/5">
                        <span className="text-muted-foreground">{log.description}</span>
                        <div className="text-right flex-shrink-0 ml-4">
                          <span className="text-emerald-400 font-mono">${log.amount}</span>
                          <p className="text-muted-foreground/60">{new Date(log.createdAt).toLocaleString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* SMS Notifications */}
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
