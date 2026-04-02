import { useState, useCallback, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Gem, Radio, User as UserIcon, Loader2, Shield, Crown } from "lucide-react";
import { useAuth } from "@/lib/auth";

interface SearchUser {
  id: number; username: string; avatarUrl?: string; bio?: string; role?: string; diamonds?: number;
}

export default function SearchPage() {
  const [, setLocation] = useLocation();
  const { userId: myId } = useAuth();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounce = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => { inputRef.current?.focus(); }, []);

  const doSearch = useCallback(async (q: string) => {
    if (q.trim().length < 2) { setResults([]); setSearched(false); return; }
    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`);
      if (res.ok) { setResults(await res.json()); setSearched(true); }
    } catch {} finally { setLoading(false); }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => doSearch(val), 350);
  };

  const roleIcon: Record<string, React.ReactNode> = {
    admin: <Shield className="w-3.5 h-3.5 text-red-400" />,
    agency_owner: <Crown className="w-3.5 h-3.5 text-amber-400" />,
  };

  const levelFromDiamonds = (d: number) => {
    if (d >= 5_000_000) return { label: "Legend", color: "text-purple-400" };
    if (d >= 1_000_000) return { label: "Crown", color: "text-amber-400" };
    if (d >= 500_000) return { label: "Diamond", color: "text-cyan-400" };
    if (d >= 100_000) return { label: "Platinum", color: "text-slate-300" };
    if (d >= 50_000) return { label: "Gold", color: "text-yellow-400" };
    if (d >= 10_000) return { label: "Silver", color: "text-gray-300" };
    return { label: "Bronze", color: "text-amber-600" };
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center border border-primary/30">
          <Search className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-glow-primary">Search</h1>
          <p className="text-sm text-muted-foreground">Find streamers and users across the platform</p>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <Input ref={inputRef} value={query} onChange={handleChange} placeholder="Search by username..."
          className="pl-12 pr-12 h-14 text-lg bg-card/60 border-white/10 focus:border-primary/50 rounded-2xl" />
        {loading && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground animate-spin" />}
      </div>

      {/* Results */}
      {query.length < 2 && (
        <div className="text-center py-16 text-muted-foreground">
          <Search className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p>Type at least 2 characters to search</p>
        </div>
      )}

      {searched && !loading && results.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <UserIcon className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="font-medium">No users found for "{query}"</p>
          <p className="text-sm mt-1">Try a different username</p>
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium px-1">{results.length} result{results.length !== 1 ? "s" : ""}</p>
          <div className="space-y-2">
            {results.map(u => {
              const lvl = levelFromDiamonds(u.diamonds || 0);
              return (
                <button key={u.id} onClick={() => setLocation(`/profile/${u.username}`)}
                  className="w-full flex items-center gap-4 p-4 rounded-2xl bg-card/50 border border-white/5 hover:border-primary/30 hover:bg-card/80 transition-all group text-left">
                  <div className="w-12 h-12 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center font-bold text-lg overflow-hidden shrink-0">
                    {u.avatarUrl ? <img src={u.avatarUrl} alt="" className="w-full h-full object-cover" /> : u.username[0]?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold group-hover:text-primary transition-colors">@{u.username}</span>
                      {u.role && roleIcon[u.role]}
                      {u.id === myId && <Badge className="text-xs bg-primary/20 text-primary border-primary/30">You</Badge>}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className={`text-xs font-medium ${lvl.color}`}>{lvl.label}</span>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Gem className="w-2.5 h-2.5" />{u.diamonds?.toLocaleString()}
                      </span>
                    </div>
                    {u.bio && <p className="text-xs text-muted-foreground mt-1 truncate">{u.bio}</p>}
                  </div>
                  <Radio className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
