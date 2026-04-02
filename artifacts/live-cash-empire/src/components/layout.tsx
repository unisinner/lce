import { Link, useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { useLogout, useGetMe } from "@workspace/api-client-react";
import {
  LayoutDashboard, Video, WalletCards, Trophy, FileSignature, LogOut,
  Gem, Crown, Shield, Store, Radio, Gift, Users, Swords, User, CheckCircle, Flame
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { userId, logout: clearAuth } = useAuth();
  const logoutMutation = useLogout();
  const { data: user, refetch: refetchUser } = useGetMe();
  const { toast } = useToast();

  const [checkinStatus, setCheckinStatus] = useState<{ checkedInToday: boolean; streak: number; nextReward: number } | null>(null);
  const [checking, setChecking] = useState(false);

  const fetchCheckin = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch(`/api/checkin/status/${userId}`);
      if (res.ok) setCheckinStatus(await res.json());
    } catch {}
  }, [userId]);

  useEffect(() => { fetchCheckin(); }, [fetchCheckin]);

  const handleCheckin = async () => {
    if (!userId || checking) return;
    setChecking(true);
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({
        title: `Day ${data.streak} Streak! 🔥`,
        description: `+${data.reward} 💎 check-in bonus!`,
        className: "bg-amber-500/20 border-amber-500 text-amber-300",
      });
      fetchCheckin();
      refetchUser();
    } catch (err: any) {
      if (err?.message?.includes("Already")) {
        toast({ title: "Already checked in today!", description: `Come back tomorrow. Streak: ${checkinStatus?.streak || 0} 🔥` });
      } else {
        toast({ title: "Error", description: err?.message, variant: "destructive" });
      }
    } finally { setChecking(false); }
  };

  const handleLogout = async () => {
    try { await logoutMutation.mutateAsync(); } catch {}
    clearAuth();
    setLocation("/");
  };

  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/explore", label: "Explore Live", icon: Radio },
    { href: "/live", label: "Live Room", icon: Video },
    { href: "/agencies", label: "Agencies", icon: Crown },
    { href: "/tournaments", label: "Tournaments", icon: Swords },
    { href: "/store", label: "Diamond Store", icon: Store },
    { href: "/wallet", label: "Wallet", icon: WalletCards },
    { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
    { href: "/referrals", label: "Referrals", icon: Gift },
    { href: "/contract", label: "Contract", icon: FileSignature },
    ...((user as any)?.role === "admin" ? [{ href: "/admin", label: "Admin Panel", icon: Shield }] : []),
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className="w-60 flex-shrink-0 border-r border-border glass-panel flex flex-col">
        {/* Logo */}
        <div className="p-4 border-b border-border flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary/20 flex items-center justify-center border border-primary/50 shadow-[0_0_15px_rgba(0,180,255,0.3)]">
            <Gem className="text-primary w-5 h-5" />
          </div>
          <h1 className="font-bold text-base tracking-wider text-glow-primary">LiveCashEmpire</h1>
        </div>

        {/* User Card */}
        {user && (
          <div className="px-3 py-3 border-b border-border">
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-card/50 border border-white/5">
              <div
                className="w-9 h-9 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center font-bold text-sm cursor-pointer hover:ring-2 ring-primary/50"
                onClick={() => user?.username && setLocation(`/profile/${user.username}`)}>
                {user.username?.[0]?.toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">@{user.username}</p>
                <p className="text-xs text-primary flex items-center gap-1">
                  <Gem className="w-2.5 h-2.5" /> {user.diamonds?.toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => user?.username && setLocation(`/profile/${user.username}`)}
                className="text-muted-foreground hover:text-white transition-colors">
                <User className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Daily Check-in */}
            <button
              onClick={handleCheckin}
              disabled={checking || checkinStatus?.checkedInToday}
              className={`mt-2 w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-all
                ${checkinStatus?.checkedInToday
                  ? "border-emerald-500/20 bg-emerald-500/5 text-emerald-400 cursor-default"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                }`}>
              <div className="flex items-center gap-1.5">
                {checkinStatus?.checkedInToday
                  ? <CheckCircle className="w-3.5 h-3.5" />
                  : <Flame className="w-3.5 h-3.5" />}
                {checkinStatus?.checkedInToday ? "Checked in!" : `Check in (+${checkinStatus?.nextReward || 20} 💎)`}
              </div>
              <span className="font-bold">{checkinStatus?.streak || 0} 🔥</span>
            </button>
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
          {navItems.map((item) => {
            const isActive = location === item.href;
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm
                  ${isActive ? 'bg-primary text-primary-foreground shadow-[0_0_10px_rgba(0,180,255,0.5)] font-medium'
                    : 'text-muted-foreground hover:bg-card hover:text-foreground'}`}
                data-testid={`nav-${item.label.toLowerCase().replace(/ /g, "-")}`}>
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border">
          <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/10 text-sm"
            onClick={handleLogout} data-testid="button-logout">
            <LogOut className="w-4 h-4 mr-3" />Sign Out
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto relative">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary/10 via-background to-background pointer-events-none" />
        <div className="relative z-10 p-8 h-full">
          {children}
        </div>
      </main>
    </div>
  );
}
