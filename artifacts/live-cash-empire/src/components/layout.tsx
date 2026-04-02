import { Link, useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { useLogout, useGetMe } from "@workspace/api-client-react";
import { 
  LayoutDashboard, 
  Video, 
  WalletCards, 
  Trophy, 
  FileSignature, 
  LogOut,
  Gem,
  Crown,
  Shield,
  Store
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { logout: clearAuth } = useAuth();
  const logoutMutation = useLogout();
  const { data: user } = useGetMe();

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
    } catch (e) {
      // Ignore API errors on logout
    }
    clearAuth();
    setLocation("/");
  };

  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/live", label: "Live Room", icon: Video },
    { href: "/agencies", label: "Agencies", icon: Crown },
    { href: "/store", label: "Diamond Store", icon: Store },
    { href: "/wallet", label: "Wallet", icon: WalletCards },
    { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
    { href: "/contract", label: "Contract", icon: FileSignature },
    ...((user as any)?.role === "admin" ? [{ href: "/admin", label: "Admin Panel", icon: Shield }] : []),
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 border-r border-border glass-panel flex flex-col">
        <div className="p-6 border-b border-border flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center border border-primary/50 shadow-[0_0_15px_rgba(0,180,255,0.3)]">
            <Gem className="text-primary w-6 h-6" />
          </div>
          <h1 className="font-bold text-lg tracking-wider text-glow-primary">LCE</h1>
        </div>
        
        <nav className="flex-1 overflow-y-auto py-6 px-4 space-y-2">
          {navItems.map((item) => {
            const isActive = location === item.href;
            const Icon = item.icon;
            
            return (
              <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${isActive ? 'bg-primary text-primary-foreground shadow-[0_0_10px_rgba(0,180,255,0.5)] font-medium' : 'text-muted-foreground hover:bg-card hover:text-foreground'}`} data-testid={`nav-${item.label.toLowerCase()}`}>
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border">
          <Button 
            variant="ghost" 
            className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            onClick={handleLogout}
            data-testid="button-logout"
          >
            <LogOut className="w-5 h-5 mr-3" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto relative">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary/10 via-background to-background pointer-events-none" />
        <div className="relative z-10 p-8 h-full">
          {children}
        </div>
      </main>
    </div>
  );
}
