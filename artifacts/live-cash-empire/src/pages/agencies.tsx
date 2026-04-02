import { useAuth } from "@/lib/auth";
import { useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetMeQueryKey } from "@workspace/api-client-react";
import { Users, Gem, Trophy, PlusCircle, Crown, Lock, Clock } from "lucide-react";

interface Agency {
  id: number;
  name: string;
  ownerId: number;
  description: string;
  totalDiamonds: number;
  memberCount: number;
  status: string;
  createdAt: string;
}

export default function AgenciesPage() {
  const { userId } = useAuth();
  const { data: user, refetch: refetchUser } = useGetMe();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createDesc, setCreateDesc] = useState("");
  const [creating, setCreating] = useState(false);

  const fetchAgencies = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/agencies");
      const data = await res.json();
      setAgencies(Array.isArray(data) ? data : []);
    } catch {
      toast({ title: "Error", description: "Could not load agencies", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAgencies(); }, []);

  const handleJoin = async (agencyId: number, agencyName: string) => {
    if (!userId) return;
    setJoining(agencyId);
    try {
      const res = await fetch(`/api/agencies/${agencyId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({
        title: "Joined Agency!",
        description: `Welcome to ${agencyName}! Your membership contract has been issued — check the Contract page.`,
        className: "bg-emerald-500/20 border-emerald-500 text-emerald-300",
      });
      await refetchUser();
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      await fetchAgencies();
    } catch (err: any) {
      toast({ title: "Could Not Join", description: err?.message, variant: "destructive" });
    } finally {
      setJoining(null);
    }
  };

  const handleCreate = async () => {
    if (!userId || !createName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/agencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, name: createName.trim(), description: createDesc.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({
        title: "Agency Created!",
        description: `${createName} has been submitted for admin review. You'll receive 100,000 💎 once approved!`,
        className: "bg-primary/20 border-primary text-primary",
      });
      setShowCreate(false);
      setCreateName("");
      setCreateDesc("");
      await refetchUser();
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      await fetchAgencies();
    } catch (err: any) {
      toast({ title: "Could Not Create", description: err?.message, variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  const userInAgency = !!user?.agencyId;

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold text-glow-primary tracking-tight flex items-center gap-3">
            <Crown className="w-8 h-8 text-secondary" /> Agencies
          </h1>
          <p className="text-muted-foreground mt-1">Join or create an agency — compete together and earn more.</p>
        </div>
        {!userInAgency && (
          <Button
            onClick={() => setShowCreate(!showCreate)}
            className="bg-secondary hover:bg-secondary/90 text-secondary-foreground font-bold gap-2"
          >
            <PlusCircle className="w-4 h-4" /> Create Agency
          </Button>
        )}
      </div>

      {/* Create Agency Form */}
      {showCreate && !userInAgency && (
        <Card className="glass-panel border-secondary/30 animate-in slide-in-from-top-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-secondary">
              <Crown className="w-5 h-5" /> Create Your Agency
            </CardTitle>
            <CardDescription>
              Requires 1,000 💎 to create. Must be 21+ years old. Your agency goes to admin review — once approved, you receive <span className="font-bold text-secondary">100,000 💎</span> as your starter incentive and contracts are issued to all members.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground mb-1 block">Agency Name</label>
              <Input
                placeholder="e.g. Diamond Dynasty"
                value={createName}
                onChange={e => setCreateName(e.target.value)}
                className="bg-background/50 border-secondary/30 focus:border-secondary"
                maxLength={40}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground mb-1 block">Description (optional)</label>
              <Input
                placeholder="What's your agency about?"
                value={createDesc}
                onChange={e => setCreateDesc(e.target.value)}
                className="bg-background/50 border-border"
                maxLength={200}
              />
            </div>
            <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm text-amber-300">
              <p className="font-semibold mb-1">Cost: 1,000 💎 (non-refundable)</p>
              <p>Your current balance: <span className="font-bold">{user?.diamonds?.toLocaleString() || 0} 💎</span></p>
            </div>
            <div className="flex gap-3">
              <Button
                onClick={handleCreate}
                disabled={creating || !createName.trim() || (user?.diamonds || 0) < 1000}
                className="bg-secondary hover:bg-secondary/90 text-secondary-foreground font-bold flex-1"
              >
                {creating ? "Creating..." : "Submit for Approval"}
              </Button>
              <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* User's Agency Status */}
      {userInAgency && (
        <Card className="glass-panel border-emerald-500/30">
          <CardContent className="pt-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center">
              <Crown className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <p className="font-bold text-lg">You're in an agency</p>
              <p className="text-sm text-muted-foreground">Your contracts are available on the Contract page.</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Agencies List */}
      <Card className="glass-panel border-white/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-secondary" /> Active Agencies
          </CardTitle>
          <CardDescription>Ranked by total diamonds. Join an agency to access group bonuses and battles.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12 text-muted-foreground">Loading agencies...</div>
          ) : agencies.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Crown className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p>No agencies yet. Be the first to create one!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {agencies.map((agency, index) => (
                <div key={agency.id} className="flex items-center gap-4 p-5 rounded-xl border border-white/10 bg-card/50 hover:border-secondary/30 transition-all">
                  <div className="w-10 h-10 rounded-full bg-secondary/20 border border-secondary/40 flex items-center justify-center font-bold text-secondary text-lg flex-shrink-0">
                    #{index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <h3 className="font-bold text-base">{agency.name}</h3>
                      {agency.status === "approved" && (
                        <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">VERIFIED</Badge>
                      )}
                    </div>
                    {agency.description && (
                      <p className="text-xs text-muted-foreground mb-2 line-clamp-1">{agency.description}</p>
                    )}
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {agency.memberCount}</span>
                      <span className="flex items-center gap-1"><Gem className="w-3 h-3 text-primary" /> {agency.totalDiamonds.toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="flex-shrink-0">
                    {userInAgency ? (
                      <Button size="sm" variant="outline" disabled className="gap-1 text-muted-foreground">
                        <Lock className="w-3 h-3" /> {user?.agencyId === agency.id ? "Your Agency" : "In Agency"}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => handleJoin(agency.id, agency.name)}
                        disabled={joining === agency.id}
                        className="bg-primary hover:bg-primary/90 text-primary-foreground"
                      >
                        {joining === agency.id ? "Joining..." : "Join"}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payout Info */}
      <Card className="glass-panel border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            <Clock className="w-4 h-4" /> Agency Cashout Rules
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="p-4 rounded-lg bg-card/60 border border-white/5">
            <p className="font-bold text-secondary mb-1">Monthly Only</p>
            <p className="text-muted-foreground">Cashouts are only processed at the end of each calendar month.</p>
          </div>
          <div className="p-4 rounded-lg bg-card/60 border border-white/5">
            <p className="font-bold text-primary mb-1">3× Multiplier</p>
            <p className="text-muted-foreground">Your monthly diamonds are multiplied by 3 before converting.</p>
          </div>
          <div className="p-4 rounded-lg bg-card/60 border border-white/5">
            <p className="font-bold text-emerald-400 mb-1">$0.30 / Diamond</p>
            <p className="text-muted-foreground">Each diamond converts at $0.30. Formula: monthly × 3 × $0.30.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
