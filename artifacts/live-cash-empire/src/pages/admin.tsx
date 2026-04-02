import { useAuth } from "@/lib/auth";
import { useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { Shield, CheckCircle, XCircle, Clock, Users, Gem, AlertTriangle } from "lucide-react";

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

export default function AdminPanel() {
  const { userId } = useAuth();
  const { data: user } = useGetMe();
  const { toast } = useToast();

  const [pendingAgencies, setPendingAgencies] = useState<Agency[]>([]);
  const [allAgencies, setAllAgencies] = useState<Agency[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [tab, setTab] = useState<"pending" | "approved">("pending");

  const fetchAgencies = async () => {
    setLoading(true);
    try {
      const [pendingRes, approvedRes] = await Promise.all([
        fetch("/api/agencies/pending"),
        fetch("/api/agencies"),
      ]);
      const pending = await pendingRes.json();
      const approved = await approvedRes.json();
      setPendingAgencies(Array.isArray(pending) ? pending : []);
      setAllAgencies(Array.isArray(approved) ? approved : []);
    } catch (e) {
      toast({ title: "Error", description: "Could not load agencies", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAgencies(); }, []);

  const handleApprove = async (agencyId: number, agencyName: string) => {
    setActionLoading(agencyId);
    try {
      const res = await fetch(`/api/agencies/${agencyId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminUserId: userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({
        title: "Agency Approved!",
        description: `${agencyName} is now live. Owner received 100,000 💎 and ${data.contractsCreated} contract(s) were issued.`,
        className: "bg-emerald-500/20 border-emerald-500 text-emerald-300",
      });
      await fetchAgencies();
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (agencyId: number, agencyName: string) => {
    setActionLoading(agencyId);
    try {
      const res = await fetch(`/api/agencies/${agencyId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminUserId: userId, reason: "Does not meet requirements" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({ title: "Agency Rejected", description: `${agencyName} has been rejected.` });
      await fetchAgencies();
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    } finally {
      setActionLoading(null);
    }
  };

  if (user?.role !== "admin") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <AlertTriangle className="w-16 h-16 text-destructive" />
        <h2 className="text-2xl font-bold text-destructive">Access Denied</h2>
        <p className="text-muted-foreground">You need admin privileges to access this panel.</p>
      </div>
    );
  }

  const displayList = tab === "pending" ? pendingAgencies : allAgencies;

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-destructive/20 border border-destructive/50 flex items-center justify-center">
          <Shield className="w-7 h-7 text-destructive" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-glow-primary">Admin Panel</h1>
          <p className="text-muted-foreground">Manage agency approvals and platform oversight</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="glass-panel border-amber-500/30">
          <CardContent className="pt-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-amber-500/20 flex items-center justify-center">
              <Clock className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{pendingAgencies.length}</p>
              <p className="text-sm text-muted-foreground">Pending Approval</p>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-panel border-emerald-500/30">
          <CardContent className="pt-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{allAgencies.length}</p>
              <p className="text-sm text-muted-foreground">Active Agencies</p>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-panel border-primary/30">
          <CardContent className="pt-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
              <Gem className="w-6 h-6 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">100,000</p>
              <p className="text-sm text-muted-foreground">Incentive / Approval</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-2">
        <Button
          variant={tab === "pending" ? "default" : "outline"}
          onClick={() => setTab("pending")}
          className="gap-2"
        >
          <Clock className="w-4 h-4" /> Pending ({pendingAgencies.length})
        </Button>
        <Button
          variant={tab === "approved" ? "default" : "outline"}
          onClick={() => setTab("approved")}
          className="gap-2"
        >
          <CheckCircle className="w-4 h-4" /> Approved ({allAgencies.length})
        </Button>
      </div>

      <Card className="glass-panel border-white/10">
        <CardHeader>
          <CardTitle>{tab === "pending" ? "Pending Agency Applications" : "Approved Agencies"}</CardTitle>
          <CardDescription>
            {tab === "pending"
              ? "Review and approve agency applications. Approval awards the owner 100,000 💎 and issues contracts to all members."
              : "All currently active approved agencies on the platform."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12 text-muted-foreground">Loading agencies...</div>
          ) : displayList.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              {tab === "pending" ? "No pending applications." : "No approved agencies yet."}
            </div>
          ) : (
            <div className="space-y-4">
              {displayList.map((agency) => (
                <div key={agency.id} className="p-5 rounded-xl border border-white/10 bg-card/50 hover:border-primary/30 transition-all">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <h3 className="font-bold text-lg">{agency.name}</h3>
                        <Badge variant={agency.status === "approved" ? "default" : agency.status === "rejected" ? "destructive" : "secondary"}>
                          {agency.status.toUpperCase()}
                        </Badge>
                      </div>
                      {agency.description && (
                        <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{agency.description}</p>
                      )}
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {agency.memberCount} member(s)</span>
                        <span className="flex items-center gap-1"><Gem className="w-3 h-3 text-primary" /> {agency.totalDiamonds.toLocaleString()} diamonds</span>
                        <span>Applied {new Date(agency.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    {tab === "pending" && (
                      <div className="flex gap-2 flex-shrink-0">
                        <Button
                          size="sm"
                          className="bg-emerald-500 hover:bg-emerald-600 text-white gap-1"
                          onClick={() => handleApprove(agency.id, agency.name)}
                          disabled={actionLoading === agency.id}
                        >
                          <CheckCircle className="w-4 h-4" />
                          {actionLoading === agency.id ? "Processing..." : "Approve"}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="gap-1"
                          onClick={() => handleReject(agency.id, agency.name)}
                          disabled={actionLoading === agency.id}
                        >
                          <XCircle className="w-4 h-4" />
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
