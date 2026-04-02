import { useAuth } from "@/lib/auth";
import { useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetMeQueryKey } from "@workspace/api-client-react";
import {
  Users, Gem, Trophy, PlusCircle, Crown, Lock, Clock,
  CheckCircle, XCircle, UserMinus, Send, Loader2, Shield,
  ChevronRight, Bell, UserCheck
} from "lucide-react";

interface Agency {
  id: number;
  name: string;
  ownerId: number;
  ownerUsername?: string;
  description: string;
  totalDiamonds: number;
  memberCount: number;
  status: string;
  createdAt: string;
  members?: AgencyMember[];
}

interface AgencyMember {
  id: number;
  username: string;
  diamonds: number;
}

interface JoinRequest {
  id: number;
  userId: number;
  username: string;
  diamonds: number;
  message: string;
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

  // Create agency
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createDesc, setCreateDesc] = useState("");
  const [creating, setCreating] = useState(false);

  // Join request
  const [requestingId, setRequestingId] = useState<number | null>(null);
  const [joinMessage, setJoinMessage] = useState("");
  const [submittingRequest, setSubmittingRequest] = useState<number | null>(null);
  const [myRequests, setMyRequests] = useState<Record<number, { status: string } | null>>({});

  // Owner dashboard
  const [ownerAgency, setOwnerAgency] = useState<Agency | null>(null);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [processingRequest, setProcessingRequest] = useState<number | null>(null);
  const [kickingMember, setKickingMember] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"directory" | "dashboard">("directory");

  const isOwner = user?.role === "agency_owner";
  const userInAgency = !!user?.agencyId;

  const fetchAgencies = useCallback(async () => {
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
  }, []);

  const fetchOwnerDashboard = useCallback(async () => {
    if (!userId || !user?.agencyId || !isOwner) return;
    setLoadingDashboard(true);
    try {
      const [agRes, reqRes] = await Promise.all([
        fetch(`/api/agencies/${user.agencyId}`),
        fetch(`/api/agencies/${user.agencyId}/join-requests?userId=${userId}`),
      ]);
      if (agRes.ok) setOwnerAgency(await agRes.json());
      if (reqRes.ok) setJoinRequests(await reqRes.json());
    } catch {
      // ignore
    } finally {
      setLoadingDashboard(false);
    }
  }, [userId, user?.agencyId, isOwner]);

  // Fetch user's own request status for each agency
  const fetchMyRequests = useCallback(async (agencyList: Agency[]) => {
    if (!userId || userInAgency) return;
    const results: Record<number, { status: string } | null> = {};
    await Promise.all(
      agencyList.map(async (a) => {
        try {
          const res = await fetch(`/api/agencies/${a.id}/my-request?userId=${userId}`);
          if (res.ok) results[a.id] = await res.json();
          else results[a.id] = null;
        } catch {
          results[a.id] = null;
        }
      })
    );
    setMyRequests(results);
  }, [userId, userInAgency]);

  useEffect(() => { fetchAgencies(); }, [fetchAgencies]);

  useEffect(() => {
    if (agencies.length > 0) fetchMyRequests(agencies);
  }, [agencies, fetchMyRequests]);

  useEffect(() => {
    if (isOwner && user?.agencyId) {
      fetchOwnerDashboard();
      setActiveTab("dashboard");
    }
  }, [isOwner, user?.agencyId, fetchOwnerDashboard]);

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
        description: `${createName} is now pending admin review. You'll receive 100,000 💎 once approved!`,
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

  const handleRequestJoin = async (agencyId: number, agencyName: string) => {
    if (!userId) return;
    setSubmittingRequest(agencyId);
    try {
      const res = await fetch(`/api/agencies/${agencyId}/join-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, message: joinMessage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({
        title: "Request Sent!",
        description: `Your join request for ${agencyName} has been submitted. The owner will review it shortly.`,
        className: "bg-primary/20 border-primary text-primary",
      });
      setRequestingId(null);
      setJoinMessage("");
      setMyRequests(prev => ({ ...prev, [agencyId]: { status: "pending" } }));
    } catch (err: any) {
      toast({ title: "Request Failed", description: err?.message, variant: "destructive" });
    } finally {
      setSubmittingRequest(null);
    }
  };

  const handleApprove = async (agencyId: number, requestId: number, username: string) => {
    if (!userId) return;
    setProcessingRequest(requestId);
    try {
      const res = await fetch(`/api/agencies/${agencyId}/join-requests/${requestId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({
        title: "Approved!",
        description: `${username} has joined your agency. A membership contract has been issued.`,
        className: "bg-emerald-500/20 border-emerald-500 text-emerald-300",
      });
      await fetchOwnerDashboard();
      await fetchAgencies();
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    } finally {
      setProcessingRequest(null);
    }
  };

  const handleDeny = async (agencyId: number, requestId: number) => {
    if (!userId) return;
    setProcessingRequest(requestId);
    try {
      const res = await fetch(`/api/agencies/${agencyId}/join-requests/${requestId}/deny`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({ title: "Request Denied", description: "The join request has been declined." });
      await fetchOwnerDashboard();
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    } finally {
      setProcessingRequest(null);
    }
  };

  const handleKick = async (agencyId: number, memberId: number, memberName: string) => {
    if (!userId) return;
    if (!confirm(`Remove ${memberName} from your agency?`)) return;
    setKickingMember(memberId);
    try {
      const res = await fetch(`/api/agencies/${agencyId}/kick/${memberId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({ title: "Member Removed", description: `${memberName} has been removed from your agency.` });
      await fetchOwnerDashboard();
      await fetchAgencies();
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    } finally {
      setKickingMember(null);
    }
  };

  const handleLeave = async () => {
    if (!userId || !user?.agencyId) return;
    if (!confirm("Leave your agency? This action cannot be undone.")) return;
    try {
      const res = await fetch(`/api/agencies/${user.agencyId}/leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({ title: "Left Agency", description: "You have left your agency." });
      await refetchUser();
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      await fetchAgencies();
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    }
  };

  const pendingCount = joinRequests.filter(r => r.status === "pending").length;

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">

      {/* Header */}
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
              Requires 1,000 💎 to create. Must be 21+ years old. Your agency goes to admin review — once approved, you receive{" "}
              <span className="font-bold text-secondary">100,000 💎</span> as your starter incentive and contracts are issued to all members.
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
                {creating ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating...</> : "Submit for Approval"}
              </Button>
              <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tab bar for owner */}
      {isOwner && user?.agencyId && (
        <div className="flex gap-2 border-b border-white/10 pb-0">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`px-4 py-2 text-sm font-semibold rounded-t-lg transition-colors relative ${
              activeTab === "dashboard"
                ? "bg-secondary/20 text-secondary border border-b-background border-secondary/40"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="flex items-center gap-2">
              <Shield className="w-4 h-4" /> Owner Dashboard
              {pendingCount > 0 && (
                <span className="bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
                  {pendingCount}
                </span>
              )}
            </span>
          </button>
          <button
            onClick={() => setActiveTab("directory")}
            className={`px-4 py-2 text-sm font-semibold rounded-t-lg transition-colors ${
              activeTab === "directory"
                ? "bg-primary/20 text-primary border border-b-background border-primary/40"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="flex items-center gap-2">
              <Trophy className="w-4 h-4" /> Agency Directory
            </span>
          </button>
        </div>
      )}

      {/* ── OWNER DASHBOARD ────────────────────────────────── */}
      {(activeTab === "dashboard" && isOwner && user?.agencyId) && (
        <div className="space-y-6 animate-in fade-in duration-300">

          {/* Agency Overview */}
          {ownerAgency && (
            <Card className="glass-panel border-secondary/30">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <CardTitle className="flex items-center gap-2 text-secondary">
                    <Crown className="w-5 h-5" /> {ownerAgency.name}
                    {ownerAgency.status === "approved" && (
                      <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs ml-2">APPROVED</Badge>
                    )}
                    {ownerAgency.status === "pending" && (
                      <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs ml-2">PENDING REVIEW</Badge>
                    )}
                  </CardTitle>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1"><Users className="w-4 h-4" /> {ownerAgency.memberCount} members</span>
                    <span className="flex items-center gap-1"><Gem className="w-4 h-4 text-primary" /> {ownerAgency.totalDiamonds.toLocaleString()}</span>
                  </div>
                </div>
                {ownerAgency.description && (
                  <p className="text-sm text-muted-foreground">{ownerAgency.description}</p>
                )}
              </CardHeader>
            </Card>
          )}

          {/* Pending Join Requests */}
          <Card className="glass-panel border-amber-500/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-amber-400">
                <Bell className="w-5 h-5" /> Join Requests
                {pendingCount > 0 && (
                  <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">{pendingCount} pending</Badge>
                )}
              </CardTitle>
              <CardDescription>Review and approve or deny creator join requests.</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingDashboard ? (
                <div className="flex items-center justify-center py-8 text-muted-foreground gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" /> Loading requests...
                </div>
              ) : joinRequests.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <UserCheck className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p className="text-sm">No pending join requests.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {joinRequests.map(req => (
                    <div key={req.id} className="flex items-start gap-4 p-4 rounded-xl border border-white/10 bg-card/50">
                      <div className="w-10 h-10 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center font-bold text-primary text-sm flex-shrink-0">
                        {req.username.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-semibold">{req.username}</span>
                          <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                            <Gem className="w-3 h-3 text-primary" /> {req.diamonds.toLocaleString()}
                          </span>
                        </div>
                        {req.message && (
                          <p className="text-sm text-muted-foreground italic mb-2">"{req.message}"</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          {new Date(req.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <Button
                          size="sm"
                          onClick={() => handleApprove(user.agencyId!, req.id, req.username)}
                          disabled={processingRequest === req.id}
                          className="bg-emerald-600 hover:bg-emerald-500 text-white gap-1"
                        >
                          {processingRequest === req.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle className="w-3 h-3" />}
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDeny(user.agencyId!, req.id)}
                          disabled={processingRequest === req.id}
                          className="border-red-500/40 text-red-400 hover:bg-red-500/10 gap-1"
                        >
                          <XCircle className="w-3 h-3" /> Deny
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Member Management */}
          <Card className="glass-panel border-white/10">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" /> Members
              </CardTitle>
              <CardDescription>Manage your agency's current members.</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingDashboard ? (
                <div className="flex items-center justify-center py-8 text-muted-foreground gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" /> Loading members...
                </div>
              ) : !ownerAgency?.members || ownerAgency.members.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p className="text-sm">No members yet. Approve join requests to add creators.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {ownerAgency.members.map(member => {
                    const isOwnerSelf = member.id === ownerAgency.ownerId;
                    return (
                      <div key={member.id} className="flex items-center gap-3 p-3 rounded-lg border border-white/5 bg-card/40">
                        <div className="w-9 h-9 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-sm font-bold text-primary flex-shrink-0">
                          {member.username.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">{member.username}</span>
                            {isOwnerSelf && (
                              <Badge className="bg-secondary/20 text-secondary border-secondary/30 text-xs">Owner</Badge>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                            <Gem className="w-3 h-3 text-primary" /> {member.diamonds.toLocaleString()}
                          </span>
                        </div>
                        {!isOwnerSelf && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleKick(ownerAgency.id, member.id, member.username)}
                            disabled={kickingMember === member.id}
                            className="text-red-400 hover:text-red-300 hover:bg-red-500/10 gap-1"
                          >
                            {kickingMember === member.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <UserMinus className="w-3 h-3" />
                            )}
                            Kick
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── AGENCY DIRECTORY ───────────────────────────────── */}
      {(activeTab === "directory" || !isOwner || !user?.agencyId) && (

        <div className="space-y-6">

          {/* Member status banner (non-owner in an agency) */}
          {userInAgency && !isOwner && (
            <Card className="glass-panel border-emerald-500/30">
              <CardContent className="pt-6 flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center">
                    <Crown className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <p className="font-bold text-lg">You're in an agency</p>
                    <p className="text-sm text-muted-foreground">Your contracts are available on the Contract page.</p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLeave}
                  className="border-red-500/40 text-red-400 hover:bg-red-500/10"
                >
                  Leave Agency
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Agencies List */}
          <Card className="glass-panel border-white/10">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-secondary" /> Active Agencies
              </CardTitle>
              <CardDescription>Ranked by total diamonds. Request to join an agency to access group bonuses and battles.</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" /> Loading agencies...
                </div>
              ) : agencies.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Crown className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p>No agencies yet. Be the first to create one!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {agencies.map((agency, index) => {
                    const myReq = myRequests[agency.id];
                    const hasPending = myReq?.status === "pending";
                    const isMyAgency = user?.agencyId === agency.id;
                    const isExpanded = requestingId === agency.id;

                    return (
                      <div key={agency.id} className="rounded-xl border border-white/10 bg-card/50 overflow-hidden transition-all hover:border-secondary/20">
                        <div className="flex items-center gap-4 p-5">
                          <div className="w-10 h-10 rounded-full bg-secondary/20 border border-secondary/40 flex items-center justify-center font-bold text-secondary text-lg flex-shrink-0">
                            #{index + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                              <h3 className="font-bold text-base">{agency.name}</h3>
                              <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">VERIFIED</Badge>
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
                            {isMyAgency ? (
                              <Badge className="bg-secondary/20 text-secondary border-secondary/40">Your Agency</Badge>
                            ) : userInAgency ? (
                              <Button size="sm" variant="outline" disabled className="gap-1 text-muted-foreground">
                                <Lock className="w-3 h-3" /> In Agency
                              </Button>
                            ) : hasPending ? (
                              <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">
                                <Clock className="w-3 h-3 mr-1" /> Pending
                              </Badge>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() => setRequestingId(isExpanded ? null : agency.id)}
                                className="bg-primary hover:bg-primary/90 text-primary-foreground gap-1"
                              >
                                <ChevronRight className={`w-3 h-3 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                                Request to Join
                              </Button>
                            )}
                          </div>
                        </div>

                        {/* Join Request Inline Form */}
                        {isExpanded && !userInAgency && (
                          <div className="px-5 pb-5 pt-0 border-t border-white/5 bg-card/30 animate-in slide-in-from-top-2 duration-200">
                            <p className="text-sm text-muted-foreground mb-3 mt-3">
                              Send a message to the agency owner (optional):
                            </p>
                            <Textarea
                              placeholder="Introduce yourself — why do you want to join?"
                              value={joinMessage}
                              onChange={e => setJoinMessage(e.target.value)}
                              className="bg-background/50 border-white/10 mb-3 resize-none text-sm"
                              rows={2}
                              maxLength={300}
                            />
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleRequestJoin(agency.id, agency.name)}
                                disabled={submittingRequest === agency.id}
                                className="bg-primary hover:bg-primary/90 text-primary-foreground gap-1"
                              >
                                {submittingRequest === agency.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Send className="w-3 h-3" />
                                )}
                                Send Request
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => { setRequestingId(null); setJoinMessage(""); }}>
                                Cancel
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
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
                <p className="text-muted-foreground">Cashouts processed at end of each calendar month. Min 5,000 💎 required.</p>
              </div>
              <div className="p-4 rounded-lg bg-card/60 border border-white/5">
                <p className="font-bold text-primary mb-1">$0.005 / Diamond</p>
                <p className="text-muted-foreground">Diamonds convert at $0.005 each. 10,000 💎 = $50 gross before fees.</p>
              </div>
              <div className="p-4 rounded-lg bg-card/60 border border-white/5">
                <p className="font-bold text-emerald-400 mb-1">70% Net Payout</p>
                <p className="text-muted-foreground">20% platform fee + 10% agency fee deducted. You keep 70% net.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
