import { useEffect, useState, useCallback } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Radio, Users, Gem, Search, Eye, User } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface LiveStream {
  id: number;
  streamerId: number;
  channelName: string;
  title: string;
  viewerCount: number;
  username: string;
  avatarUrl: string;
  levelLabel: string;
  levelColor: string;
  startedAt: string;
}

const LEVEL_EMOJIS: Record<string, string> = {
  Legend: "🔮", Crown: "👑", Diamond: "💎", Platinum: "⚡", Gold: "⭐", Silver: "🌙", Bronze: "🔥",
};

export default function ExplorePage() {
  const [streams, setStreams] = useState<LiveStream[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [, setLocation] = useLocation();

  const fetchStreams = useCallback(async () => {
    try {
      const res = await fetch("/api/explore");
      if (res.ok) setStreams(await res.json());
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => {
    fetchStreams();
    const iv = setInterval(fetchStreams, 10000);
    return () => clearInterval(iv);
  }, [fetchStreams]);

  const filtered = streams.filter(s =>
    s.username.toLowerCase().includes(search.toLowerCase()) ||
    (s.title || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold text-glow-primary tracking-tight flex items-center gap-3">
            <Radio className="w-8 h-8 text-red-500 animate-pulse" />
            Explore Live
          </h1>
          <p className="text-muted-foreground mt-1">{streams.length} streamer{streams.length !== 1 ? "s" : ""} broadcasting now</p>
        </div>
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search streamers..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 bg-card/50 border-white/10"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-48 rounded-xl bg-card/30 animate-pulse border border-white/5" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-24 space-y-4">
          <Radio className="w-16 h-16 mx-auto text-muted-foreground/30" />
          <h3 className="text-xl font-medium text-muted-foreground">No live streams right now</h3>
          <p className="text-sm text-muted-foreground/60">Go to the Live Room and start broadcasting!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map(stream => (
            <Card
              key={stream.id}
              className="glass-panel border-white/10 hover:border-primary/40 transition-all group overflow-hidden"
            >
              <div
                className="relative h-36 bg-gradient-to-br from-primary/20 via-black to-secondary/20 overflow-hidden cursor-pointer"
                onClick={() => setLocation("/live")}
              >
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-6xl opacity-20 group-hover:opacity-30 transition-opacity">
                    {LEVEL_EMOJIS[stream.levelLabel] || "🔥"}
                  </div>
                </div>
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <div className="bg-red-500/90 text-white text-sm font-bold px-4 py-2 rounded-full flex items-center gap-2">
                    <Eye className="w-4 h-4" /> Watch Live
                  </div>
                </div>
                <div className="absolute top-2 left-2 flex gap-1.5">
                  <div className="bg-red-500/90 backdrop-blur-sm text-white text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    LIVE
                  </div>
                  <div className="bg-black/60 backdrop-blur-sm text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Users className="w-3 h-3" /> {stream.viewerCount.toLocaleString()}
                  </div>
                </div>
                <div className="absolute bottom-2 right-2">
                  <Badge style={{ backgroundColor: stream.levelColor + "33", color: stream.levelColor, borderColor: stream.levelColor + "66" }}
                    className="text-xs font-bold">
                    {LEVEL_EMOJIS[stream.levelLabel]} {stream.levelLabel}
                  </Badge>
                </div>
              </div>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setLocation(`/profile/${stream.username}`)}
                    className="w-10 h-10 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center text-lg font-bold hover:ring-2 ring-primary/50 transition-all shrink-0"
                  >
                    {stream.avatarUrl ? (
                      <img src={stream.avatarUrl} alt={stream.username} className="w-full h-full rounded-full object-cover" />
                    ) : (
                      stream.username[0]?.toUpperCase()
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <button
                      onClick={() => setLocation(`/profile/${stream.username}`)}
                      className="font-bold truncate block hover:text-primary transition-colors text-left w-full">
                      @{stream.username}
                    </button>
                    <p className="text-xs text-muted-foreground truncate">{stream.title || "Live Stream"}</p>
                  </div>
                  <Button
                    size="sm" variant="ghost"
                    className="shrink-0 text-muted-foreground hover:text-white h-8 w-8 p-0"
                    onClick={() => setLocation(`/profile/${stream.username}`)}>
                    <User className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
