import { useAuth } from "@/lib/auth";
import { useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getGetMeQueryKey } from "@workspace/api-client-react";
import { useState, useEffect } from "react";
import { Gem, Sparkles, TrendingUp, Info, CheckCircle2 } from "lucide-react";

interface DiamondPackage {
  id: number; name: string; diamonds: number; price: number; bonus: number; icon: string;
}

interface GiftItem {
  id: number; name: string; emoji: string; price: number; creatorReceive: number; color: string;
}

const BADGE_TIERS: Record<number, { label: string; color: string; glow: string }> = {
  1: { label: "Starter",   color: "border-white/20",        glow: "" },
  2: { label: "Fan",       color: "border-blue-400/40",     glow: "" },
  3: { label: "Supporter", color: "border-primary/50",      glow: "shadow-[0_0_15px_rgba(0,180,255,0.2)]" },
  4: { label: "VIP",       color: "border-purple-400/50",   glow: "" },
  5: { label: "Gifter",    color: "border-cyan-400/60",     glow: "shadow-[0_0_20px_rgba(0,210,255,0.2)]" },
  6: { label: "Whale",     color: "border-amber-400/60",    glow: "shadow-[0_0_20px_rgba(255,200,0,0.25)]" },
  7: { label: "Boss",      color: "border-orange-400/60",   glow: "shadow-[0_0_25px_rgba(255,140,0,0.3)]" },
  8: { label: "Legend",    color: "border-purple-500/70",   glow: "shadow-[0_0_30px_rgba(168,85,247,0.4)]" },
};

export default function DiamondStore() {
  const { userId } = useAuth();
  const { data: user, refetch } = useGetMe();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [purchasing, setPurchasing] = useState<number | null>(null);
  const [packages, setPackages] = useState<DiamondPackage[]>([]);
  const [gifts, setGifts] = useState<GiftItem[]>([]);
  const [activeTab, setActiveTab] = useState<"diamonds" | "gifts">("diamonds");

  useEffect(() => {
    fetch("/api/diamonds/packages").then(r => r.json()).then(setPackages).catch(() => {});
    fetch("/api/gifts/catalog").then(r => r.json()).then(setGifts).catch(() => {});
  }, []);

  const handlePurchase = async (pkg: DiamondPackage) => {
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
        title: `${pkg.icon} ${pkg.name} Purchased!`,
        description: `${data.total.toLocaleString()} 💎 added${data.bonus > 0 ? ` (incl. ${data.bonus.toLocaleString()} bonus)` : ""}. New balance: ${data.newBalance.toLocaleString()} 💎`,
        className: "bg-primary/20 border-primary/50",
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
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-glow-primary tracking-tight flex items-center gap-3">
            <Gem className="w-8 h-8 text-primary" /> Diamond Store
          </h1>
          <p className="text-muted-foreground mt-1">Top up diamonds to send gifts and support your favourite streamers.</p>
        </div>
        <div className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-card/80 border border-primary/30 shadow-[0_0_15px_rgba(0,180,255,0.1)]">
          <Gem className="w-5 h-5 text-primary" />
          <span className="font-bold text-xl text-glow-primary">{user?.diamonds?.toLocaleString() || 0}</span>
          <span className="text-muted-foreground text-sm">diamonds</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 p-1 bg-card/50 rounded-xl w-fit border border-white/8">
        {(["diamonds", "gifts"] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all capitalize ${
              activeTab === tab ? "bg-primary text-primary-foreground shadow-[0_0_10px_rgba(0,180,255,0.3)]" : "text-muted-foreground hover:text-white"
            }`}>
            {tab === "diamonds" ? "💎 Buy Diamonds" : "🎁 Gift Catalog"}
          </button>
        ))}
      </div>

      {activeTab === "diamonds" ? (
        <>
          {/* Value callout */}
          <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-sm">
            <TrendingUp className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
            <p className="text-amber-200/80">
              <strong>Better value with larger packs.</strong> The Legend Pack gives 200 diamonds per dollar vs 101 per dollar for the Starter Pack. Bonus diamonds are added on top at no extra cost.
            </p>
          </div>

          {/* Package grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {packages.map((pkg) => {
              const tier = BADGE_TIERS[pkg.id] || BADGE_TIERS[1];
              const total = pkg.diamonds + pkg.bonus;
              const perDollar = Math.round(total / pkg.price);
              const isPopular = pkg.id === 6;
              const isLegend = pkg.id === 8;

              return (
                <Card key={pkg.id}
                  className={`glass-panel relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 ${tier.color} ${tier.glow} ${isPopular ? "ring-1 ring-amber-400/40" : ""} ${isLegend ? "ring-1 ring-purple-500/50" : ""}`}>
                  {isPopular && (
                    <div className="absolute top-0 inset-x-0 bg-amber-400/20 border-b border-amber-400/30 text-amber-300 text-xs font-bold text-center py-1.5 tracking-wider uppercase">
                      🔥 Most Popular
                    </div>
                  )}
                  {isLegend && (
                    <div className="absolute top-0 inset-x-0 bg-purple-500/20 border-b border-purple-500/30 text-purple-300 text-xs font-bold text-center py-1.5 tracking-wider uppercase">
                      🔮 Best Value
                    </div>
                  )}
                  <CardHeader className={(isPopular || isLegend) ? "pt-9 pb-2" : "pb-2"}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-2xl">{pkg.icon}</span>
                      <Badge className="text-xs bg-white/8 text-muted-foreground border-white/10">{perDollar}/$ </Badge>
                    </div>
                    <CardTitle className="text-base font-bold">{pkg.name}</CardTitle>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <span className="text-2xl font-black text-glow-primary">{pkg.diamonds.toLocaleString()}</span>
                      <Gem className="w-4 h-4 text-primary" />
                    </div>
                    {pkg.bonus > 0 && (
                      <div className="flex items-center gap-1 text-xs text-emerald-400 font-semibold mt-0.5">
                        <Sparkles className="w-3 h-3" />
                        +{pkg.bonus.toLocaleString()} bonus = {total.toLocaleString()} total
                      </div>
                    )}
                  </CardHeader>
                  <CardContent>
                    <Button
                      className={`w-full font-bold h-10 ${isPopular ? "bg-amber-400 hover:bg-amber-300 text-black" : isLegend ? "bg-purple-500 hover:bg-purple-400 text-white" : ""}`}
                      onClick={() => handlePurchase(pkg)}
                      disabled={purchasing === pkg.id}
                      variant={isPopular || isLegend ? "default" : "outline"}
                    >
                      {purchasing === pkg.id ? "Processing..." : `$${pkg.price.toFixed(2)}`}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* How it works */}
          <Card className="glass-panel border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <Info className="w-4 h-4" /> How Diamonds Work
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              {[
                { title: "Buy", color: "text-primary", desc: "Purchase a diamond pack. Diamonds are added to your wallet instantly." },
                { title: "Gift", color: "text-secondary", desc: "Send gifts to streamers during their live shows. Each gift costs a set number of diamonds." },
                { title: "Earn & Cash Out", color: "text-emerald-400", desc: "Streamers earn diamonds from gifts and can cash out monthly via Stripe. Payout rates are set by your agency." },
              ].map(item => (
                <div key={item.title} className="p-4 rounded-xl bg-card/60 border border-white/5 space-y-1">
                  <p className={`font-bold ${item.color}`}>{item.title}</p>
                  <p className="text-muted-foreground text-xs leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      ) : (
        <>
          {/* Gift catalog */}
          <div className="flex items-start gap-3 p-4 rounded-xl bg-primary/8 border border-primary/20 text-sm">
            <Info className="w-4 h-4 text-primary mt-0.5 shrink-0" />
            <p className="text-muted-foreground">
              Send gifts to live streamers to show support. The streamer receives diamonds for each gift — the bigger the gift, the bigger their reward.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {gifts.map(gift => {
              const spread = gift.creatorReceive > 0 ? Math.round((gift.creatorReceive / gift.price) * 100) : 100;
              return (
                <Card key={gift.id}
                  className="glass-panel border-white/8 hover:border-primary/40 transition-all hover:-translate-y-0.5 text-center overflow-hidden group">
                  <div className="absolute inset-x-0 top-0 h-0.5" style={{ backgroundColor: gift.color }} />
                  <CardContent className="pt-5 pb-4 space-y-2">
                    <div className="text-4xl group-hover:scale-110 transition-transform">{gift.emoji}</div>
                    <p className="font-bold text-sm">{gift.name}</p>
                    <div className="space-y-1">
                      <div className="flex items-center justify-center gap-1 text-sm font-bold text-glow-primary">
                        <Gem className="w-3.5 h-3.5 text-primary" />
                        <span>{gift.price.toLocaleString()}</span>
                        <span className="text-muted-foreground text-xs font-normal">cost</span>
                      </div>
                      {gift.creatorReceive > 0 && (
                        <div className="flex items-center justify-center gap-1 text-xs text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" />
                          Creator gets {gift.creatorReceive.toLocaleString()}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground text-center">
            Gifts can be sent from the Live Room during an active stream.
          </p>
        </>
      )}
    </div>
  );
}
