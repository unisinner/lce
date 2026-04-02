import { useEffect, useState, useCallback } from "react";
import { useLocation } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Radio, Users, Gem, Search, Eye, User, TrendingUp, Flame, Clock } from "lucide-react";
import { useAuth } from "@/lib/auth";

interface LiveStream {
  id: number; streamerId: number; channelName: string; title: string;
  viewerCount: number; username: string; avatarUrl: string;
  levelLabel: string; levelColor: string; startedAt: string;
}

const LEVEL_EMOJIS: Record<string, string> = {
  Legend: "🔮", Crown: "👑", Diamond: "💎", Platinum: "⚡", Gold: "⭐", Silver: "🌙", Bronze: "🔥",
};

const CATEGORIES = [
  { id: "all", label: "🔴 All Live", keywords: [] },
  { id: "gaming", label: "🎮 Gaming", keywords: ["game", "gaming", "play", "fortnite", "valorant", "minecraft", "gta", "cod"] },
  { id: "music", label: "🎵 Music", keywords: ["music", "sing", "singing", "song", "guitar", "piano", "dj", "rap", "beat"] },
  { id: "talk", label: "💬 Talk", keywords: ["talk", "chat", "chill", "q&a", "qa", "discussion", "debate", "podcast"] },
  { id: "dance", label: "💃 Dance", keywords: ["dance", "dancing", "choreography", "tiktok"] },
  { id: "irl", label: "🌍 IRL", keywords: ["irl", "outside", "travel", "vlog", "food", "street", "park"] },
  { id: "sports", label: "⚽ Sports", keywords: ["sport", "sports", "football", "basketball", "gym", "workout", "fitness"] },
  { id: "comedy", label: "😂 Comedy", keywords: ["comedy", "funny", "humor", "jokes", "roast", "stand up"] },
];

function streamMatchesCategory(stream: LiveStream, categoryId: string): boolean {
  if (categoryId === "all") return true;
  const cat = CATEGORIES.find(c => c.id === categoryId);
  if (!cat || cat.keywords.length === 0) return true;
  const text = `${stream.title} ${stream.username}`.toLowerCase();
  return cat.keywords.some(k => text.includes(k));
}

function getGradient(levelLabel: string): string {
  const gradients: Record<string, string> = {
    Legend: "from-purple-900/60 via-purple-800/20 to-black",
    Crown: "from-amber-900/60 via-amber-800/20 to-black",
    Diamond: "from-cyan-900/60 via-cyan-800/20 to-black",
    Platinum: "from-slate-700/60 via-slate-600/20 to-black",
    Gold: "from-yellow-900/60 via-yellow-800/20 to-black",
    Silver: "from-gray-700/60 via-gray-600/20 to-black",
    Bronze: "from-orange-900/60 via-orange-800/20 to-black",
  };
  return gradients[levelLabel] || "from-primary/20 via-black to-secondary/20";
}

function formatDuration(startedAt: string): string {
  const diff = Date.now() - new Date(startedAt).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

function StreamCard({ stream, onWatch, onProfile }: { stream: LiveStream; onWatch: () => void; onProfile: () => void }) {
  return (
    <div className="group glass-panel border-white/8 hover:border-primary/40 transition-all duration-300 rounded-2xl overflow-hidden hover:shadow-[0_0_25px_rgba(0,180,255,0.12)] hover:-translate-y-0.5">
      {/* Thumbnail */}
      <div className={`relative h-44 bg-gradient-to-br ${getGradient(stream.levelLabel)} overflow-hidden cursor-pointer`} onClick={onWatch}>
        {/* Large emoji watermark */}
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-8xl opacity-15 group-hover:opacity-25 group-hover:scale-110 transition-all duration-500 select-none">
            {LEVEL_EMOJIS[stream.levelLabel] || "🔥"}
          </span>
        </div>
        {/* Hover overlay */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <div className="bg-red-500 text-white text-sm font-bold px-5 py-2.5 rounded-full flex items-center gap-2 shadow-lg scale-90 group-hover:scale-100 transition-transform">
            <Eye className="w-4 h-4" /> Watch Live
          </div>
        </div>
        {/* Top badges */}
        <div className="absolute top-3 left-3 flex gap-2">
          <div className="bg-red-500/95 backdrop-blur-sm text-white text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-lg">
            <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> LIVE
          </div>
          <div className="bg-black/70 backdrop-blur-sm text-white text-xs px-2.5 py-1 rounded-full flex items-center gap-1">
            <Users className="w-3 h-3" /> {stream.viewerCount.toLocaleString()}
          </div>
        </div>
        {/* Duration */}
        <div className="absolute top-3 right-3">
          <div className="bg-black/70 backdrop-blur-sm text-white text-xs px-2 py-1 rounded-full flex items-center gap-1">
            <Clock className="w-3 h-3" /> {formatDuration(stream.startedAt)}
          </div>
        </div>
        {/* Level badge */}
        <div className="absolute bottom-3 right-3">
          <Badge style={{ backgroundColor: stream.levelColor + "25", color: stream.levelColor, borderColor: stream.levelColor + "55" }}
            className="text-xs font-bold shadow-lg">
            {LEVEL_EMOJIS[stream.levelLabel]} {stream.levelLabel}
          </Badge>
        </div>
      </div>

      {/* Info */}
      <div className="p-4">
        <div className="flex items-center gap-3">
          <button onClick={onProfile} className="w-10 h-10 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center font-bold text-sm hover:ring-2 ring-primary/50 transition-all shrink-0 overflow-hidden">
            {stream.avatarUrl ? <img src={stream.avatarUrl} alt="" className="w-full h-full object-cover" /> : stream.username[0]?.toUpperCase()}
          </button>
          <div className="flex-1 min-w-0">
            <button onClick={onProfile} className="font-bold truncate block hover:text-primary transition-colors text-left w-full text-sm">
              @{stream.username}
            </button>
            <p className="text-xs text-muted-foreground truncate">{stream.title || "Live Stream"}</p>
          </div>
          <button onClick={onWatch} className="shrink-0 w-8 h-8 rounded-full bg-red-500/15 hover:bg-red-500/30 border border-red-500/30 flex items-center justify-center transition-colors">
            <Radio className="w-3.5 h-3.5 text-red-400" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ExplorePage() {
  const [streams, setStreams] = useState<LiveStream[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [, setLocation] = useLocation();
  const { userId } = useAuth();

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
    streamMatchesCategory(s, category) &&
    (s.username.toLowerCase().includes(search.toLowerCase()) || (s.title || "").toLowerCase().includes(search.toLowerCase()))
  );

  const topStreams = [...streams].sort((a, b) => b.viewerCount - a.viewerCount).slice(0, 3);

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold text-glow-primary tracking-tight flex items-center gap-3">
            <Radio className="w-7 h-7 text-red-500 animate-pulse" /> Explore Live
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {streams.length > 0 ? `${streams.length} stream${streams.length !== 1 ? "s" : ""} broadcasting live right now` : "Searching for live streams..."}
          </p>
        </div>
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search streamers..." value={search} onChange={e => setSearch(e.target.value)}
            className="pl-9 bg-card/50 border-white/10 rounded-xl" />
        </div>
      </div>

      {/* Category chips */}
      <div className="flex gap-2 flex-wrap">
        {CATEGORIES.map(cat => (
          <button key={cat.id} onClick={() => setCategory(cat.id)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all border ${
              category === cat.id
                ? "bg-primary text-primary-foreground border-primary shadow-[0_0_12px_rgba(0,180,255,0.4)]"
                : "bg-card/50 border-white/10 text-muted-foreground hover:border-white/25 hover:text-white"
            }`}>
            {cat.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="rounded-2xl overflow-hidden border border-white/5 animate-pulse">
              <div className="h-44 bg-primary/8" />
              <div className="p-4 space-y-3">
                <div className="flex gap-3 items-center">
                  <div className="w-10 h-10 rounded-full bg-white/8" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 bg-white/8 rounded w-2/3" />
                    <div className="h-2.5 bg-white/5 rounded w-1/2" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : streams.length === 0 ? (
        /* Empty state */
        <div className="flex flex-col items-center justify-center py-24 space-y-6 text-center">
          <div className="relative">
            <div className="w-24 h-24 rounded-3xl bg-primary/10 border border-primary/20 flex items-center justify-center shadow-[0_0_40px_rgba(0,180,255,0.1)]">
              <Radio className="w-12 h-12 text-primary/40" />
            </div>
            <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500/30 border border-red-500/50 flex items-center justify-center">
              <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            </div>
          </div>
          <div>
            <h3 className="text-xl font-bold mb-2">No one is live right now</h3>
            <p className="text-sm text-muted-foreground max-w-xs">Be the first! Start broadcasting and your stream will appear here instantly.</p>
          </div>
          <Button onClick={() => setLocation("/live")} className="bg-primary hover:bg-primary/90 font-bold shadow-[0_0_20px_rgba(0,180,255,0.4)]">
            <Radio className="w-4 h-4 mr-2" /> Go Live Now
          </Button>
        </div>
      ) : (
        <>
          {/* Featured / Top streamers (only show when on All + no search) */}
          {category === "all" && !search && topStreams.length > 0 && (
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2 mb-4">
                <Flame className="w-4 h-4 text-orange-400" /> Hot Right Now
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {topStreams.map(s => (
                  <div key={s.id} onClick={() => setLocation(`/watch/${s.channelName}`)}
                    className="relative h-24 rounded-2xl overflow-hidden cursor-pointer group border border-white/8 hover:border-primary/40 transition-all">
                    <div className={`absolute inset-0 bg-gradient-to-r ${getGradient(s.levelLabel)}`} />
                    <div className="absolute inset-0 bg-black/30 group-hover:bg-black/40 transition-colors flex items-center gap-4 px-4">
                      <div className="w-12 h-12 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center font-bold shrink-0 overflow-hidden">
                        {s.avatarUrl ? <img src={s.avatarUrl} alt="" className="w-full h-full object-cover" /> : s.username[0]?.toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold truncate">@{s.username}</p>
                        <p className="text-xs text-white/60 truncate">{s.title || "Live Stream"}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold text-red-400 flex items-center gap-1 justify-end"><Users className="w-3 h-3" />{s.viewerCount}</div>
                        <div className="text-xs text-white/50">{LEVEL_EMOJIS[s.levelLabel]} {s.levelLabel}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All streams grid */}
          <div>
            {(category !== "all" || search) && (
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-primary" /> {filtered.length} result{filtered.length !== 1 ? "s" : ""}
              </h2>
            )}
            {category === "all" && !search && (
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2 mb-4">
                <Radio className="w-4 h-4 text-red-400" /> All Streams
              </h2>
            )}
            {filtered.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <p>No streams matching "{search || category}"</p>
                <button onClick={() => { setSearch(""); setCategory("all"); }} className="text-primary text-sm mt-2 hover:underline">Clear filters</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filtered.map(stream => (
                  <StreamCard key={stream.id} stream={stream}
                    onWatch={() => setLocation(`/watch/${stream.channelName}`)}
                    onProfile={() => setLocation(`/profile/${stream.username}`)}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
