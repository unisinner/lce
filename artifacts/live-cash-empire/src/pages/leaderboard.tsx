import { useGetLeaderboard, useGetUserRank } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trophy, Gem, Crown, Medal, ExternalLink } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocation } from "wouter";

export default function Leaderboard() {
  const { userId } = useAuth();
  const [, setLocation] = useLocation();
  const { data: leaderboard, isLoading } = useGetLeaderboard();
  const { data: userRank } = useGetUserRank(userId || 0, { query: { enabled: !!userId } });

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return <Crown className="w-6 h-6 text-yellow-500 drop-shadow-[0_0_10px_rgba(234,179,8,0.8)]" />;
      case 2: return <Medal className="w-6 h-6 text-slate-300 drop-shadow-[0_0_10px_rgba(203,213,225,0.8)]" />;
      case 3: return <Medal className="w-6 h-6 text-amber-600 drop-shadow-[0_0_10px_rgba(217,119,6,0.8)]" />;
      default: return <span className="text-lg font-bold text-muted-foreground w-6 text-center">{rank}</span>;
    }
  };

  const getRowClass = (rank: number, isCurrentUser: boolean) => {
    let base = "flex items-center justify-between p-4 rounded-xl border transition-all ";
    if (isCurrentUser) {
      return base + "bg-primary/20 border-primary/50 shadow-[0_0_15px_rgba(0,180,255,0.2)]";
    }
    switch (rank) {
      case 1: return base + "bg-gradient-to-r from-yellow-500/10 to-transparent border-yellow-500/30";
      case 2: return base + "bg-gradient-to-r from-slate-300/10 to-transparent border-slate-300/30";
      case 3: return base + "bg-gradient-to-r from-amber-600/10 to-transparent border-amber-600/30";
      default: return base + "bg-card/50 border-border/50 hover:bg-card";
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-glow-primary tracking-tight flex items-center gap-3">
            <Trophy className="w-8 h-8 text-primary" />
            Global Hall of Fame
          </h1>
          <p className="text-muted-foreground mt-1">The most elite streamers in the empire.</p>
        </div>
        
        {userRank && (
          <Card className="glass-panel border-primary/30 min-w-[200px]">
            <CardContent className="p-4 flex items-center justify-between gap-6">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-widest">Your Rank</p>
                <p className="text-2xl font-bold text-primary">#{userRank.rank}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground uppercase tracking-widest">Score</p>
                <p className="text-xl font-bold text-white">{userRank.score.toLocaleString()}</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <div className="space-y-3">
        {isLoading ? (
          Array(10).fill(0).map((_, i) => <Skeleton key={i} className="h-20 w-full bg-primary/10 rounded-xl" />)
        ) : !leaderboard?.length ? (
          <div className="text-center py-20 text-muted-foreground border border-dashed border-white/10 rounded-xl glass-panel">
            No ranks recorded yet. The arena is empty.
          </div>
        ) : (
          leaderboard.map((entry) => (
            <div
              key={entry.userId}
              className={getRowClass(entry.rank, entry.userId === userId) + " cursor-pointer group"}
              onClick={() => setLocation(`/profile/${entry.username}`)}
            >
              <div className="flex items-center gap-6">
                <div className="w-10 flex justify-center">
                  {getRankIcon(entry.rank)}
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-secondary/20 flex items-center justify-center border border-secondary/30 group-hover:ring-2 ring-secondary/50 transition-all">
                    <span className="text-xl font-bold text-secondary">{entry.username.charAt(0).toUpperCase()}</span>
                  </div>
                  <div>
                    <p className="font-bold text-lg text-white group-hover:text-primary transition-colors">{entry.username}</p>
                    {entry.userId === userId
                      ? <span className="text-xs text-primary font-medium tracking-wide">THAT'S YOU</span>
                      : <span className="text-xs text-muted-foreground group-hover:text-white/60 transition-colors">View profile →</span>
                    }
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-8">
                <div className="text-right hidden md:block">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Score</p>
                  <p className="font-mono font-bold text-white">{entry.score.toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Diamonds</p>
                  <p className="text-xl font-bold text-glow-primary flex items-center gap-1 justify-end">
                    {entry.diamonds.toLocaleString()} <Gem className="w-4 h-4 text-primary" />
                  </p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
