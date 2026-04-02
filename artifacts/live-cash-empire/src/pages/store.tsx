import { useAuth } from "@/lib/auth";
import { useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getGetMeQueryKey } from "@workspace/api-client-react";
import { useState } from "react";
import { Gem, Zap, Star, Crown, Sparkles, TrendingUp } from "lucide-react";

const PACKAGES = [
  { id: 1, diamonds: 100,   price: 0.99,  bonus: 0,    label: "Starter",   icon: Gem,       color: "border-white/20 hover:border-primary/50" },
  { id: 2, diamonds: 500,   price: 4.99,  bonus: 0,    label: "Earner",    icon: Zap,       color: "border-white/20 hover:border-blue-400/50" },
  { id: 3, diamonds: 1000,  price: 9.99,  bonus: 200,  label: "Booster",   icon: Star,      color: "border-secondary/30 hover:border-secondary/60", popular: true },
  { id: 4, diamonds: 2500,  price: 24.99, bonus: 500,  label: "Hustler",   icon: TrendingUp,color: "border-purple-400/30 hover:border-purple-400/60" },
  { id: 5, diamonds: 5000,  price: 49.99, bonus: 1000, label: "Empire",    icon: Sparkles,  color: "border-primary/40 hover:border-primary/70" },
  { id: 6, diamonds: 10000, price: 99.99, bonus: 2000, label: "Legendary", icon: Crown,     color: "border-amber-400/40 hover:border-amber-400/70" },
];

export default function DiamondStore() {
  const { userId } = useAuth();
  const { data: user, refetch } = useGetMe();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [purchasing, setPurchasing] = useState<number | null>(null);

  const handlePurchase = async (pkg: typeof PACKAGES[0]) => {
    if (!userId) return;
    setPurchasing(pkg.id);
    try {
      const res = await fetch("/api/diamonds/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, packageId: pkg.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({
        title: "Diamonds Added!",
        description: `${data.purchased.toLocaleString()} diamonds${data.bonus > 0 ? ` + ${data.bonus.toLocaleString()} bonus` : ""} added to your wallet. New balance: ${data.newBalance.toLocaleString()} 💎`,
        className: "bg-primary/20 border-primary text-primary",
      });
      refetch();
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
    } catch (err: any) {
      toast({ title: "Purchase Failed", description: err?.message, variant: "destructive" });
    } finally {
      setPurchasing(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-glow-primary tracking-tight flex items-center gap-3">
            <Gem className="w-8 h-8 text-primary" /> Diamond Store
          </h1>
          <p className="text-muted-foreground mt-1">Top up your diamonds. Buy 1,000+ and get bonus diamonds free.</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-card border border-primary/30">
          <Gem className="w-5 h-5 text-primary" />
          <span className="font-bold text-lg">{user?.diamonds?.toLocaleString() || 0}</span>
          <span className="text-muted-foreground text-sm">current balance</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {PACKAGES.map((pkg) => {
          const Icon = pkg.icon;
          const total = pkg.diamonds + pkg.bonus;
          return (
            <Card key={pkg.id} className={`glass-panel relative overflow-hidden transition-all duration-200 ${pkg.color} ${(pkg as any).popular ? 'ring-1 ring-secondary/50' : ''}`}>
              {(pkg as any).popular && (
                <div className="absolute top-0 left-0 right-0 bg-secondary text-secondary-foreground text-xs font-bold text-center py-1 tracking-wider">
                  MOST POPULAR
                </div>
              )}
              <CardHeader className={(pkg as any).popular ? "pt-8" : ""}>
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-primary" />
                  </div>
                  <CardTitle className="text-lg">{pkg.label}</CardTitle>
                </div>
                <div className="space-y-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-glow-primary">{pkg.diamonds.toLocaleString()}</span>
                    <Gem className="w-5 h-5 text-primary" />
                  </div>
                  {pkg.bonus > 0 && (
                    <div className="flex items-center gap-1 text-secondary text-sm font-semibold">
                      <Sparkles className="w-3.5 h-3.5" />
                      +{pkg.bonus.toLocaleString()} bonus = {total.toLocaleString()} total
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <Button
                  className="w-full font-bold"
                  onClick={() => handlePurchase(pkg)}
                  disabled={purchasing === pkg.id}
                  variant={(pkg as any).popular ? "default" : "outline"}
                >
                  {purchasing === pkg.id ? "Processing..." : `$${pkg.price.toFixed(2)}`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="glass-panel border-primary/20">
        <CardHeader>
          <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">How Diamonds Work</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="p-4 rounded-lg bg-card/60 border border-white/5">
            <p className="font-bold text-primary mb-1">Earn</p>
            <p className="text-muted-foreground">Earn diamonds through live games, gifts from viewers, and agency activities.</p>
          </div>
          <div className="p-4 rounded-lg bg-card/60 border border-white/5">
            <p className="font-bold text-secondary mb-1">Multiply</p>
            <p className="text-muted-foreground">Your monthly earnings are multiplied ×3 at month-end before converting to cash.</p>
          </div>
          <div className="p-4 rounded-lg bg-card/60 border border-white/5">
            <p className="font-bold text-emerald-400 mb-1">Cash Out</p>
            <p className="text-muted-foreground">Convert at $0.30/diamond via Stripe. Formula: monthly × 3 × $0.30.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
