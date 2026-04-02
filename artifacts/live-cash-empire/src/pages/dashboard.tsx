import { useAuth } from "@/lib/auth";
import { useGetDashboardSummary, useGetMe, useGetUserTransactions } from "@workspace/api-client-react";
import { OnboardingModal } from "@/components/onboarding-modal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format, subDays } from "date-fns";
import {
  Activity, Gem, TrendingUp, Trophy, ArrowUpRight, ArrowDownRight,
  PlayCircle, Store, Users, Wallet, Star, Zap, Radio, Crown, Flame
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import { useMemo } from "react";

const LEVEL_CONFIG: Record<string, { label: string; color: string; next: number; emoji: string }> = {
  Legend:   { label: "Legend",   color: "#a855f7", next: 0,         emoji: "🔮" },
  Crown:    { label: "Crown",    color: "#f59e0b", next: 5000000,   emoji: "👑" },
  Diamond:  { label: "Diamond",  color: "#06b6d4", next: 1000000,   emoji: "💎" },
  Platinum: { label: "Platinum", color: "#94a3b8", next: 500000,    emoji: "⚡" },
  Gold:     { label: "Gold",     color: "#eab308", next: 100000,    emoji: "⭐" },
  Silver:   { label: "Silver",   color: "#d1d5db", next: 50000,     emoji: "🌙" },
  Bronze:   { label: "Bronze",   color: "#f97316", next: 10000,     emoji: "🔥" },
};

function getLevelFromDiamonds(d: number) {
  if (d >= 5000000) return "Legend";
  if (d >= 1000000) return "Crown";
  if (d >= 500000) return "Diamond";
  if (d >= 100000) return "Platinum";
  if (d >= 50000) return "Gold";
  if (d >= 10000) return "Silver";
  return "Bronze";
}

const QUICK_ACTIONS = [
  { label: "Go Live", icon: Radio, href: "/live", color: "from-red-500/20 to-red-600/10 border-red-500/30 text-red-400 hover:border-red-500/60" },
  { label: "Explore", icon: Star, href: "/explore", color: "from-primary/20 to-primary/10 border-primary/30 text-primary hover:border-primary/60" },
  { label: "Diamond Store", icon: Gem, href: "/store", color: "from-cyan-500/20 to-cyan-600/10 border-cyan-500/30 text-cyan-400 hover:border-cyan-500/60" },
  { label: "Wallet", icon: Wallet, href: "/wallet", color: "from-emerald-500/20 to-emerald-600/10 border-emerald-500/30 text-emerald-400 hover:border-emerald-500/60" },
  { label: "Leaderboard", icon: Trophy, href: "/leaderboard", color: "from-amber-500/20 to-amber-600/10 border-amber-500/30 text-amber-400 hover:border-amber-500/60" },
  { label: "Agencies", icon: Crown, href: "/agencies", color: "from-purple-500/20 to-purple-600/10 border-purple-500/30 text-purple-400 hover:border-purple-500/60" },
];

export default function Dashboard() {
  const { userId } = useAuth();
  const [, setLocation] = useLocation();
  const { data: user, isLoading: loadingUser } = useGetMe();
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary(userId || 0, {
    query: { enabled: !!userId }
  });
  const { data: transactions, isLoading: loadingTxs } = useGetUserTransactions(userId || 0, {
    query: { enabled: !!userId }
  });

  // Build sparkline chart data from recent transactions
  const chartData = useMemo(() => {
    const days = [...Array(7)].map((_, i) => {
      const date = subDays(new Date(), 6 - i);
      return { day: format(date, "EEE"), date: format(date, "yyyy-MM-dd"), diamonds: 0 };
    });
    if (transactions) {
      transactions.forEach(tx => {
        if (tx.diamondsChange > 0) {
          const txDate = format(new Date(tx.timestamp), "yyyy-MM-dd");
          const dayEntry = days.find(d => d.date === txDate);
          if (dayEntry) dayEntry.diamonds += tx.diamondsChange;
        }
      });
    }
    return days;
  }, [transactions]);

  const totalEarned = summary?.totalEarned || 0;
  const totalSpent = summary?.totalSpent || 0;
  const balance = totalEarned - totalSpent;
  const levelLabel = getLevelFromDiamonds(user?.diamonds || 0);
  const levelConfig = LEVEL_CONFIG[levelLabel];
  const nextThreshold = levelConfig?.next || 0;
  const prevLevel = Object.entries(LEVEL_CONFIG).find(([, v]) => v.next === nextThreshold)?.[0];
  const levelProgress = nextThreshold > 0
    ? Math.min(100, Math.round(((user?.diamonds || 0) / nextThreshold) * 100))
    : 100;

  if (loadingUser || loadingSummary || loadingTxs) {
    return (
      <div className="space-y-6 animate-pulse">
        <Skeleton className="h-14 w-1/2 bg-primary/15 rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-28 bg-primary/8 rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="lg:col-span-2 h-72 bg-primary/8 rounded-2xl" />
          <Skeleton className="h-72 bg-primary/8 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-400 max-w-7xl">
      <OnboardingModal />
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <span className="text-3xl">{levelConfig?.emoji}</span>
            <h1 className="text-3xl font-black tracking-tight">
              Welcome back, <span className="text-glow-primary">{user?.username}</span>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground ml-11">Your empire stats, updated live.</p>
        </div>
        <Button onClick={() => setLocation("/live")}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-12 px-6 shadow-[0_0_20px_rgba(0,180,255,0.4)] hover:shadow-[0_0_30px_rgba(0,180,255,0.6)] transition-all"
          data-testid="link-go-live">
          <PlayCircle className="w-5 h-5 mr-2" /> ENTER LIVE ARENA
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="glass-panel border-primary/20 hover:border-primary/40 transition-all group">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Diamonds</span>
              <div className="w-7 h-7 rounded-lg bg-primary/15 flex items-center justify-center">
                <Gem className="w-3.5 h-3.5 text-primary" />
              </div>
            </div>
            <div className="text-2xl font-black text-glow-primary">{(user?.diamonds || 0).toLocaleString()}</div>
            <div className="flex items-center gap-1 mt-1">
              <ArrowUpRight className="w-3 h-3 text-emerald-400" />
              <span className="text-xs text-emerald-400">+{totalEarned.toLocaleString()} earned</span>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-panel border-amber-500/20 hover:border-amber-500/40 transition-all">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Level</span>
              <div className="w-7 h-7 rounded-lg bg-amber-500/15 flex items-center justify-center">
                <span className="text-sm">{levelConfig?.emoji}</span>
              </div>
            </div>
            <div className="text-2xl font-black" style={{ color: levelConfig?.color }}>{levelLabel}</div>
            {nextThreshold > 0 && (
              <div className="mt-2">
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{ width: `${levelProgress}%`, backgroundColor: levelConfig?.color }} />
                </div>
                <p className="text-xs text-muted-foreground mt-1">{levelProgress}% to {Object.keys(LEVEL_CONFIG).find(k => LEVEL_CONFIG[k].next === nextThreshold && k !== levelLabel) || "next"}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="glass-panel border-purple-500/20 hover:border-purple-500/40 transition-all">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Global Rank</span>
              <div className="w-7 h-7 rounded-lg bg-purple-500/15 flex items-center justify-center">
                <Trophy className="w-3.5 h-3.5 text-purple-400" />
              </div>
            </div>
            <div className="text-2xl font-black text-purple-400">#{summary?.rank || "—"}</div>
            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> Leaderboard position
            </div>
          </CardContent>
        </Card>

        <Card className="glass-panel border-emerald-500/20 hover:border-emerald-500/40 transition-all">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Net Flow</span>
              <div className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center">
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
              </div>
            </div>
            <div className={`text-2xl font-black ${balance >= 0 ? "text-emerald-400" : "text-destructive"}`}>
              {balance >= 0 ? "+" : ""}{balance.toLocaleString()} 💎
            </div>
            <div className="text-xs text-muted-foreground mt-1">{(summary?.gamesPlayed || 0)} games played</div>
          </CardContent>
        </Card>
      </div>

      {/* Chart + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Earnings chart */}
        <Card className="lg:col-span-2 glass-panel border-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-bold">Diamond Earnings — Last 7 Days</CardTitle>
              <Badge className="bg-primary/15 text-primary border-primary/25 text-xs">
                <Flame className="w-3 h-3 mr-1" />{chartData.reduce((s, d) => s + d.diamonds, 0).toLocaleString()} 💎
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="diamondGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00b4ff" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#00b4ff" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: "#0f172a", border: "1px solid rgba(0,180,255,0.2)", borderRadius: "12px", fontSize: "12px" }}
                    formatter={(v: number) => [`${v.toLocaleString()} 💎`, "Earned"]}
                  />
                  <Area type="monotone" dataKey="diamonds" stroke="#00b4ff" strokeWidth={2} fill="url(#diamondGrad)" dot={{ fill: "#00b4ff", r: 3, strokeWidth: 0 }} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-4 pt-4 border-t border-white/5">
              <div className="text-center">
                <div className="text-sm font-bold text-emerald-400">+{totalEarned.toLocaleString()}</div>
                <div className="text-xs text-muted-foreground">Total Earned</div>
              </div>
              <div className="text-center">
                <div className="text-sm font-bold text-destructive">-{totalSpent.toLocaleString()}</div>
                <div className="text-xs text-muted-foreground">Total Spent</div>
              </div>
              <div className="text-center">
                <div className="text-sm font-bold text-primary">{(user?.diamonds || 0).toLocaleString()}</div>
                <div className="text-xs text-muted-foreground">Balance</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="glass-panel border-white/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_ACTIONS.map(action => (
                <button key={action.href} onClick={() => setLocation(action.href)}
                  className={`flex flex-col items-center gap-2 p-3 rounded-xl bg-gradient-to-b border transition-all hover:-translate-y-0.5 hover:shadow-lg ${action.color}`}>
                  <action.icon className="w-5 h-5" />
                  <span className="text-xs font-medium">{action.label}</span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent transactions */}
      <Card className="glass-panel border-white/5">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-bold">Recent Transactions</CardTitle>
            <Button variant="ghost" size="sm" asChild className="text-primary text-xs">
              <Link href="/wallet">View All →</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!transactions?.length ? (
            <div className="text-center py-10 text-muted-foreground">
              <Gem className="w-10 h-10 mx-auto mb-3 opacity-20" />
              <p className="text-sm">No transactions yet</p>
              <p className="text-xs mt-1">Play games or send gifts to get started</p>
            </div>
          ) : (
            <div className="space-y-2">
              {transactions.slice(0, 6).map((tx) => (
                <div key={tx.id} className="flex items-center gap-3 p-3 rounded-xl bg-card/40 border border-white/5 hover:bg-card/70 transition-colors">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${tx.diamondsChange > 0 ? "bg-emerald-500/20 text-emerald-400" : "bg-destructive/20 text-destructive"}`}>
                    {tx.diamondsChange > 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{tx.description}</p>
                    <p className="text-xs text-muted-foreground">{format(new Date(tx.timestamp), "MMM d, h:mm a")}</p>
                  </div>
                  <div className={`text-sm font-bold shrink-0 flex items-center gap-1 ${tx.diamondsChange > 0 ? "text-emerald-400" : "text-destructive"}`}>
                    {tx.diamondsChange > 0 ? "+" : ""}{tx.diamondsChange.toLocaleString()}
                    <Gem className="w-3 h-3" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
