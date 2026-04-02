import { Link, useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { useLogout, useGetMe } from "@workspace/api-client-react";
import {
  LayoutDashboard, Video, WalletCards, Trophy, FileSignature, LogOut,
  Gem, Crown, Shield, Store, Radio, Gift, Users, Swords, User,
  CheckCircle, Flame, MessageCircle, Bell, X, Search, Settings, Menu
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/hooks/use-toast";

interface Notif {
  id: number; type: string; title: string; body: string; link: string; readAt: string | null; createdAt: string;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { userId, logout: clearAuth } = useAuth();
  const logoutMutation = useLogout();
  const { data: user, refetch: refetchUser } = useGetMe();
  const { toast } = useToast();

  const [checkinStatus, setCheckinStatus] = useState<{ checkedInToday: boolean; streak: number; nextReward: number } | null>(null);
  const [checking, setChecking] = useState(false);
  const [dmUnread, setDmUnread] = useState(0);
  const [notifications, setNotifications] = useState<Notif[]>([]);
  const [notifUnread, setNotifUnread] = useState(0);
  const [showNotifs, setShowNotifs] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const fetchCheckin = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch(`/api/checkin/status/${userId}`);
      if (res.ok) setCheckinStatus(await res.json());
    } catch {}
  }, [userId]);

  const fetchUnread = useCallback(async () => {
    if (!userId) return;
    try {
      const [dmRes, notifRes] = await Promise.all([
        fetch(`/api/dm/unread/${userId}`),
        fetch(`/api/notifications/unread/${userId}`),
      ]);
      if (dmRes.ok) setDmUnread((await dmRes.json()).unread);
      if (notifRes.ok) setNotifUnread((await notifRes.json()).unread);
    } catch {}
  }, [userId]);

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    const res = await fetch(`/api/notifications/${userId}`);
    if (res.ok) setNotifications(await res.json());
  }, [userId]);

  useEffect(() => { fetchCheckin(); }, [fetchCheckin]);
  useEffect(() => {
    fetchUnread();
    const iv = setInterval(fetchUnread, 15000);
    return () => clearInterval(iv);
  }, [fetchUnread]);

  // Close notif dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setShowNotifs(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const openNotifications = async () => {
    setShowNotifs(v => !v);
    if (!showNotifs) {
      await fetchNotifications();
      if (notifUnread > 0) {
        fetch(`/api/notifications/read-all/${userId}`, { method: "PATCH" }).then(() => setNotifUnread(0));
      }
    }
  };

  const handleCheckin = async () => {
    if (!userId || checking) return;
    setChecking(true);
    try {
      const res = await fetch("/api/checkin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({ title: `Day ${data.streak} Streak! 🔥`, description: `+${data.reward} 💎 check-in bonus!`, className: "bg-amber-500/20 border-amber-500 text-amber-300" });
      fetchCheckin(); refetchUser();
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
    clearAuth(); setLocation("/");
  };

  const navItems = [
    { href: "/dashboard",   label: "Dashboard",     icon: LayoutDashboard },
    { href: "/search",      label: "Search",        icon: Search },
    { href: "/explore",     label: "Explore Live",  icon: Radio },
    { href: "/live",        label: "Live Room",     icon: Video },
    { href: "/agencies",    label: "Agencies",      icon: Crown },
    { href: "/tournaments", label: "Tournaments",   icon: Swords },
    { href: "/store",       label: "Diamond Store", icon: Store },
    { href: "/wallet",      label: "Wallet",        icon: WalletCards },
    { href: "/leaderboard", label: "Leaderboard",   icon: Trophy },
    { href: "/referrals",   label: "Referrals",     icon: Gift },
    { href: "/contract",    label: "Contract",      icon: FileSignature },
    { href: "/settings",    label: "Settings",      icon: Settings },
    ...((user as any)?.role === "admin" ? [{ href: "/admin", label: "Admin Panel", icon: Shield }] : []),
  ];

  const typeIcon: Record<string, string> = { live: "🔴", follow: "👤", gift: "🎁", payout: "💰" };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`fixed lg:relative z-40 lg:z-auto w-60 h-full flex-shrink-0 border-r border-border glass-panel flex flex-col transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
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
                className="w-9 h-9 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center font-bold text-sm cursor-pointer hover:ring-2 ring-primary/50 overflow-hidden"
                onClick={() => user?.username && setLocation(`/profile/${user.username}`)}>
                {(user as any).avatarUrl ? <img src={(user as any).avatarUrl} alt="" className="w-full h-full object-cover" /> : user.username?.[0]?.toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">@{user.username}</p>
                <p className="text-xs text-primary flex items-center gap-1"><Gem className="w-2.5 h-2.5" /> {user.diamonds?.toLocaleString()}</p>
              </div>
              <button onClick={() => user?.username && setLocation(`/profile/${user.username}`)} className="text-muted-foreground hover:text-white transition-colors">
                <User className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Action row: DMs + Notifications + Check-in */}
            <div className="flex gap-1.5 mt-2">
              {/* DMs */}
              <button onClick={() => setLocation("/messages")}
                className="relative flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg border border-white/10 bg-card/40 hover:bg-card/80 text-xs text-muted-foreground hover:text-white transition-colors">
                <MessageCircle className="w-3.5 h-3.5" />
                <span>DMs</span>
                {dmUnread > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 bg-primary text-primary-foreground text-xs rounded-full flex items-center justify-center font-bold">{dmUnread > 9 ? "9+" : dmUnread}</span>}
              </button>

              {/* Notifications Bell */}
              <div className="relative flex-1" ref={notifRef}>
                <button onClick={openNotifications}
                  className="w-full flex items-center justify-center gap-1 py-1.5 rounded-lg border border-white/10 bg-card/40 hover:bg-card/80 text-xs text-muted-foreground hover:text-white transition-colors">
                  <Bell className="w-3.5 h-3.5" />
                  <span>Alerts</span>
                  {notifUnread > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">{notifUnread > 9 ? "9+" : notifUnread}</span>}
                </button>

                {/* Notification dropdown */}
                {showNotifs && (
                  <div className="absolute left-0 top-full mt-2 w-72 bg-card/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden">
                    <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
                      <span className="text-xs font-bold text-white uppercase tracking-wider">Notifications</span>
                      <button onClick={() => setShowNotifs(false)}><X className="w-3.5 h-3.5 text-muted-foreground hover:text-white" /></button>
                    </div>
                    <div className="max-h-72 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground text-xs">No notifications yet</div>
                      ) : notifications.map(n => (
                        <button key={n.id} onClick={() => { setShowNotifs(false); if (n.link) setLocation(n.link); }}
                          className={`w-full text-left flex items-start gap-3 px-3 py-2.5 hover:bg-white/5 border-b border-white/5 transition-colors ${!n.readAt ? "bg-primary/5" : ""}`}>
                          <span className="text-lg shrink-0">{typeIcon[n.type] || "🔔"}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium truncate">{n.title}</p>
                            <p className="text-xs text-muted-foreground truncate">{n.body}</p>
                          </div>
                          {!n.readAt && <div className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1" />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Daily Check-in */}
            <button onClick={handleCheckin} disabled={checking || checkinStatus?.checkedInToday}
              className={`mt-2 w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-all
                ${checkinStatus?.checkedInToday
                  ? "border-emerald-500/20 bg-emerald-500/5 text-emerald-400 cursor-default"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 cursor-pointer"}`}>
              <div className="flex items-center gap-1.5">
                {checkinStatus?.checkedInToday ? <CheckCircle className="w-3.5 h-3.5" /> : <Flame className="w-3.5 h-3.5" />}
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
                  ${isActive ? "bg-primary text-primary-foreground shadow-[0_0_10px_rgba(0,180,255,0.5)] font-medium" : "text-muted-foreground hover:bg-card hover:text-foreground"}`}
                data-testid={`nav-${item.label.toLowerCase().replace(/ /g, "-")}`}>
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {/* Messages link with unread badge */}
          <Link href="/messages"
            className={`relative flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm
              ${location === "/messages" ? "bg-primary text-primary-foreground shadow-[0_0_10px_rgba(0,180,255,0.5)] font-medium" : "text-muted-foreground hover:bg-card hover:text-foreground"}`}
            data-testid="nav-messages">
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Messages</span>
            {dmUnread > 0 && <Badge className="ml-auto bg-primary text-primary-foreground text-xs px-1.5 py-0 min-w-[18px] text-center">{dmUnread}</Badge>}
          </Link>
        </nav>

        <div className="p-3 border-t border-border space-y-1">
          <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/10 text-sm"
            onClick={handleLogout} data-testid="button-logout">
            <LogOut className="w-4 h-4 mr-3" />Sign Out
          </Button>
          <div className="flex gap-3 px-3 pt-1 text-xs text-muted-foreground/60">
            <a href="/terms" className="hover:text-muted-foreground transition-colors">Terms</a>
            <span>·</span>
            <a href="/privacy" className="hover:text-muted-foreground transition-colors">Privacy</a>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto relative lg:ml-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary/10 via-background to-background pointer-events-none" />
        {/* Mobile hamburger */}
        <button
          className="lg:hidden fixed top-3.5 left-3.5 z-50 w-9 h-9 flex items-center justify-center rounded-xl bg-card/90 border border-white/15 backdrop-blur-sm shadow-lg"
          onClick={() => setSidebarOpen(v => !v)}>
          {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
        <div className="relative z-10 p-4 lg:p-8 pt-16 lg:pt-8 h-full">{children}</div>
      </main>
    </div>
  );
}
