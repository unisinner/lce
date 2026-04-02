import { useAuth } from "@/lib/auth";
import { useGetDashboardSummary, useGetMe, useGetUserTransactions } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format } from "date-fns";
import { Activity, Gem, TrendingUp, Trophy, ArrowUpRight, ArrowDownRight, PlayCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Dashboard() {
  const { userId } = useAuth();
  const { data: user, isLoading: loadingUser } = useGetMe();
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary(userId || 0, {
    query: { enabled: !!userId }
  });
  const { data: transactions, isLoading: loadingTxs } = useGetUserTransactions(userId || 0, {
    query: { enabled: !!userId }
  });

  if (loadingUser || loadingSummary || loadingTxs) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-1/3 bg-primary/20" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32 bg-primary/10" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-96 bg-primary/10" />
          <Skeleton className="h-96 bg-primary/10" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-glow-primary tracking-tight">Welcome back, {user?.username}</h1>
          <p className="text-muted-foreground mt-1">Here's your empire's performance.</p>
        </div>
        <Button asChild className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_15px_rgba(0,180,255,0.4)]">
          <Link href="/live" data-testid="link-go-live">
            <PlayCircle className="w-5 h-5 mr-2" />
            ENTER LIVE ARENA
          </Link>
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="glass-panel border-primary/20 hover:border-primary/50 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Diamond Balance</CardTitle>
            <Gem className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-glow-primary">{summary?.totalDiamonds?.toLocaleString() || 0}</div>
          </CardContent>
        </Card>
        
        <Card className="glass-panel border-secondary/20 hover:border-secondary/50 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Current Tier</CardTitle>
            <Activity className="w-4 h-4 text-secondary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-glow-secondary capitalize">{summary?.currentTier || "Bronze"}</div>
          </CardContent>
        </Card>

        <Card className="glass-panel border-accent/20 hover:border-accent/50 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Global Rank</CardTitle>
            <Trophy className="w-4 h-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-glow-accent">#{summary?.rank || "-"}</div>
          </CardContent>
        </Card>

        <Card className="glass-panel border-chart-4/20 hover:border-chart-4/50 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Games Played</CardTitle>
            <TrendingUp className="w-4 h-4 text-chart-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.gamesPlayed?.toLocaleString() || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Main Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Transactions */}
        <Card className="glass-panel border-primary/10">
          <CardHeader>
            <CardTitle className="text-xl">Recent Flow</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {!transactions?.length ? (
                <div className="text-center text-muted-foreground py-8">No recent transactions. Start playing!</div>
              ) : (
                transactions.slice(0, 5).map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between p-3 rounded-lg bg-card/50 border border-border/50 hover:bg-card/80 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-full ${tx.diamondsChange > 0 ? 'bg-emerald-500/20 text-emerald-500' : 'bg-destructive/20 text-destructive'}`}>
                        {tx.diamondsChange > 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{tx.description}</p>
                        <p className="text-xs text-muted-foreground">{format(new Date(tx.timestamp), "MMM d, h:mm a")}</p>
                      </div>
                    </div>
                    <div className={`font-bold ${tx.diamondsChange > 0 ? 'text-emerald-500' : 'text-destructive'}`}>
                      {tx.diamondsChange > 0 ? '+' : ''}{tx.diamondsChange} <Gem className="inline w-3 h-3 ml-1" />
                    </div>
                  </div>
                ))
              )}
            </div>
            {transactions && transactions.length > 5 && (
              <Button variant="link" className="w-full mt-4 text-primary" asChild>
                <Link href="/wallet">View All Transactions</Link>
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Quick Performance */}
        <Card className="glass-panel border-secondary/10 bg-gradient-to-br from-card to-card/50">
          <CardHeader>
            <CardTitle className="text-xl">Empire Stats</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div className="flex flex-col gap-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total Earned</span>
                  <span className="font-bold text-emerald-500">+{summary?.totalEarned?.toLocaleString() || 0}</span>
                </div>
                <div className="h-2 rounded-full bg-card border border-border overflow-hidden">
                  <div className="h-full bg-emerald-500 w-full" style={{ width: summary?.totalEarned ? '100%' : '0%' }} />
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total Spent</span>
                  <span className="font-bold text-destructive">-{summary?.totalSpent?.toLocaleString() || 0}</span>
                </div>
                <div className="h-2 rounded-full bg-card border border-border overflow-hidden">
                  <div className="h-full bg-destructive w-full" style={{ width: summary?.totalSpent ? '100%' : '0%' }} />
                </div>
              </div>
              <div className="pt-4 border-t border-border">
                <p className="text-sm text-muted-foreground mb-4">Cash out rate applies to your total balance.</p>
                <Button className="w-full bg-secondary hover:bg-secondary/90 text-secondary-foreground shadow-[0_0_15px_rgba(255,200,0,0.3)]" asChild>
                  <Link href="/wallet">Go to Wallet</Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
