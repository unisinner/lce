import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Trophy, Gem, Crown, Medal, Swords, Calendar } from "lucide-react";

interface TournamentEntry {
  id: number;
  agencyId: number;
  agencyName: string;
  month: string;
  totalDiamonds: number;
  rank: number;
  prize: number;
}

interface LeaderboardData {
  month: string;
  entries: TournamentEntry[];
}

const PRIZE_COLORS = ["#ffd700", "#e0e0e0", "#cd7f32", "#bf5af2", "#00d4ff"];
const RANK_EMOJIS = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣"];

export default function TournamentsPage() {
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetch_ = useCallback(async () => {
    try {
      const res = await fetch("/api/tournaments/leaderboard");
      if (res.ok) setData(await res.json());
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { fetch_(); const iv = setInterval(fetch_, 30000); return () => clearInterval(iv); }, [fetch_]);

  const monthLabel = data?.month
    ? new Date(data.month + "-01").toLocaleDateString("en-US", { month: "long", year: "numeric" })
    : "";

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/50 flex items-center justify-center">
          <Swords className="w-7 h-7 text-amber-400" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-glow-primary">Agency Tournaments</h1>
          <p className="text-muted-foreground">Monthly inter-agency diamond battles</p>
        </div>
      </div>

      {/* Prize Pool */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { rank: 1, prize: 50000, label: "1st Place" },
          { rank: 2, prize: 25000, label: "2nd Place" },
          { rank: 3, prize: 10000, label: "3rd Place" },
          { rank: 4, prize: 5000, label: "4th Place" },
          { rank: 5, prize: 2000, label: "5th Place" },
        ].map(({ rank, prize, label }) => (
          <Card key={rank} className="glass-panel text-center" style={{ borderColor: PRIZE_COLORS[rank - 1] + "44" }}>
            <CardContent className="pt-4 pb-4">
              <p className="text-2xl mb-1">{RANK_EMOJIS[rank - 1]}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="font-bold text-sm mt-1 flex items-center justify-center gap-1" style={{ color: PRIZE_COLORS[rank - 1] }}>
                <Gem className="w-3 h-3" />{prize.toLocaleString()}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Rules */}
      <Card className="glass-panel border-amber-500/20 bg-amber-500/5">
        <CardContent className="pt-5 pb-5">
          <div className="flex items-start gap-3">
            <Trophy className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <p className="font-medium text-amber-300">How it works</p>
              <ul className="text-muted-foreground space-y-1 list-disc list-inside text-xs">
                <li>Every gift sent to an agency member adds to that agency's monthly diamond total</li>
                <li>Leaderboard resets at the start of each month</li>
                <li>Top 5 agencies win diamond prizes distributed equally to all members</li>
                <li>Only approved agencies can participate</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Live Leaderboard */}
      <Card className="glass-panel border-white/10">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              {monthLabel} Standings
            </CardTitle>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="w-3.5 h-3.5" />
              Live • updates every 30s
            </div>
          </div>
          <CardDescription>Total diamonds earned by all agency members this month</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-16 rounded-xl bg-card/30 animate-pulse" />
              ))}
            </div>
          ) : !data?.entries || data.entries.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <Swords className="w-12 h-12 mx-auto text-muted-foreground/30" />
              <p className="text-muted-foreground">No agencies in the tournament yet.</p>
              <p className="text-sm text-muted-foreground/60">Agencies auto-join once they earn diamonds this month.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {data.entries.map((entry) => {
                const prizeColor = PRIZE_COLORS[entry.rank - 1] || "#888";
                const maxDiamonds = data.entries[0]?.totalDiamonds || 1;
                const pct = maxDiamonds > 0 ? (entry.totalDiamonds / maxDiamonds) * 100 : 0;
                return (
                  <div key={entry.id}
                    className="relative p-4 rounded-xl border overflow-hidden transition-all hover:scale-[1.01]"
                    style={{ borderColor: prizeColor + "33" }}>
                    <div className="absolute inset-0 opacity-5" style={{ background: prizeColor }} />
                    <div className="relative flex items-center gap-4">
                      <span className="text-2xl w-8 text-center">{RANK_EMOJIS[entry.rank - 1] || `#${entry.rank}`}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                          <Crown className="w-4 h-4" style={{ color: prizeColor }} />
                          <p className="font-bold truncate">{entry.agencyName}</p>
                          {entry.rank <= 3 && (
                            <Badge style={{ backgroundColor: prizeColor + "22", color: prizeColor, borderColor: prizeColor + "44" }}>
                              #{entry.rank}
                            </Badge>
                          )}
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: prizeColor }} />
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-bold flex items-center gap-1 justify-end" style={{ color: prizeColor }}>
                          <Gem className="w-4 h-4" /> {entry.totalDiamonds.toLocaleString()}
                        </p>
                        {entry.prize > 0 && (
                          <p className="text-xs text-muted-foreground">Prize: {entry.prize.toLocaleString()} 💎</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
