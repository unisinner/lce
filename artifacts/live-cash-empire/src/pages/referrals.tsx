import { useAuth } from "@/lib/auth";
import { useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect, useCallback } from "react";
import { Gem, Gift, Copy, Check, Users, Share2, ChevronRight, Star } from "lucide-react";

interface ReferralData {
  code: string;
  referralCount: number;
  totalCommission: number;
  referrals: { id: number; referredUserId: number; commissionDiamonds: number; createdAt: string; referredUsername?: string }[];
}

export default function ReferralsPage() {
  const { userId } = useAuth();
  const { data: user } = useGetMe();
  const { toast } = useToast();

  const [data, setData] = useState<ReferralData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [applyCode, setApplyCode] = useState("");
  const [applying, setApplying] = useState(false);

  const fetchData = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch(`/api/referrals/code/${userId}`);
      if (res.ok) {
        const raw = await res.json();
        const listRes = await fetch(`/api/referrals/list/${userId}`);
        const list = listRes.ok ? await listRes.json() : [];
        setData({ ...raw, referrals: list });
      }
    } catch {} finally { setLoading(false); }
  }, [userId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const copyCode = () => {
    if (!data?.code) return;
    navigator.clipboard.writeText(data.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Copied!", description: `Code ${data.code} copied to clipboard.` });
  };

  const handleApply = async () => {
    if (!userId || !applyCode.trim()) return;
    setApplying(true);
    try {
      const res = await fetch("/api/referrals/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, code: applyCode.trim() }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast({
        title: "Code Applied! 🎉",
        description: `You received ${d.newUserBonus} 💎 welcome bonus! Referred by @${d.referrerUsername}.`,
        className: "bg-emerald-500/20 border-emerald-500 text-emerald-300",
      });
      setApplyCode("");
      fetchData();
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    } finally { setApplying(false); }
  };

  if (loading) return <div className="text-center py-24 text-muted-foreground">Loading...</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-secondary/20 border border-secondary/50 flex items-center justify-center">
          <Gift className="w-7 h-7 text-secondary" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-glow-primary">Referral Program</h1>
          <p className="text-muted-foreground">Invite friends, earn diamonds together</p>
        </div>
      </div>

      {/* How it works */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { icon: Share2, label: "Share Your Code", desc: "Send your unique code to friends", color: "text-primary" },
          { icon: Users, label: "Friend Signs Up", desc: "They get 100 💎 welcome bonus", color: "text-emerald-400" },
          { icon: Gem, label: "You Earn 50 💎", desc: "For every friend who joins", color: "text-secondary" },
        ].map(({ icon: Icon, label, desc, color }) => (
          <Card key={label} className="glass-panel border-white/10 text-center">
            <CardContent className="pt-5 pb-5 space-y-2">
              <Icon className={`w-8 h-8 mx-auto ${color}`} />
              <p className="font-semibold text-sm">{label}</p>
              <p className="text-xs text-muted-foreground">{desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Your Code */}
      <Card className="glass-panel border-primary/30">
        <CardHeader>
          <CardTitle>Your Referral Code</CardTitle>
          <CardDescription>Share this code with friends to earn rewards</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3">
            <div className="flex-1 font-mono text-2xl font-bold tracking-[0.3em] text-center bg-black/40 border border-white/10 rounded-xl py-4 text-primary">
              {data?.code || "Loading..."}
            </div>
            <Button onClick={copyCode} className="gap-2 px-5 h-auto">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copied!" : "Copy"}
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-lg bg-black/30 border border-white/5 text-center">
              <p className="text-2xl font-bold text-primary">{data?.referralCount || 0}</p>
              <p className="text-xs text-muted-foreground">Friends Referred</p>
            </div>
            <div className="p-4 rounded-lg bg-black/30 border border-white/5 text-center">
              <p className="text-2xl font-bold text-emerald-400">{data?.totalCommission || 0} 💎</p>
              <p className="text-xs text-muted-foreground">Total Earned</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Apply a referral code */}
      {!(user as any)?.referredBy && (
        <Card className="glass-panel border-secondary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Star className="w-5 h-5 text-secondary" />
              Have a Referral Code?
            </CardTitle>
            <CardDescription>Enter a friend's code to claim your 100 💎 welcome bonus</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-3">
              <Input
                placeholder="Enter code (e.g. USER-A1B2)"
                value={applyCode}
                onChange={e => setApplyCode(e.target.value.toUpperCase())}
                className="bg-background/50 border-secondary/30 font-mono"
              />
              <Button onClick={handleApply} disabled={applying || !applyCode.trim()}
                className="bg-secondary hover:bg-secondary/90 text-secondary-foreground gap-1 shrink-0">
                {applying ? "Applying..." : "Apply"}
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Referral list */}
      {data?.referrals && data.referrals.length > 0 && (
        <Card className="glass-panel border-white/10">
          <CardHeader><CardTitle>Your Referrals</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {data.referrals.map(r => (
              <div key={r.id} className="flex items-center justify-between p-3 rounded-lg bg-card/50 border border-white/5">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold">
                    {(r as any).referredUsername?.[0]?.toUpperCase() || "?"}
                  </div>
                  <div>
                    <p className="font-medium text-sm">@{(r as any).referredUsername || `User #${r.referredUserId}`}</p>
                    <p className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
                <Badge variant="outline" className="text-emerald-400 border-emerald-500/30">
                  +{r.commissionDiamonds} 💎
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
