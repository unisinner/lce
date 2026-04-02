import { useAuth } from "@/lib/auth";
import { useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect, useCallback } from "react";
import { Shield, CheckCircle, XCircle, Clock, Users, Gem, AlertTriangle, DollarSign, FileText, Banknote } from "lucide-react";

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

interface Payout {
  id: number;
  userId: number;
  username: string;
  diamonds: number;
  cashAmount: string;
  status: string;
  note: string;
  hasStripe: boolean;
  createdAt: string;
}

type AdminTab = "pending-agencies" | "approved-agencies" | "pending-payouts" | "approved-payouts";

export default function AdminPanel() {
  const { userId } = useAuth();
  const { data: user } = useGetMe();
  const { toast } = useToast();

  const [pendingAgencies, setPendingAgencies] = useState<Agency[]>([]);
  const [approvedAgencies, setApprovedAgencies] = useState<Agency[]>([]);
  const [pendingPayouts, setPendingPayouts] = useState<Payout[]>([]);
  const [approvedPayouts, setApprovedPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [tab, setTab] = useState<AdminTab>("pending-agencies");

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pa, aa, pp, ap] = await Promise.all([
        fetch("/api/agencies/pending").then(r => r.json()),
        fetch("/api/agencies").then(r => r.json()),
        fetch("/api/payouts/pending").then(r => r.json()),
        fetch("/api/payouts/approved").then(r => r.json()),
      ]);
      setPendingAgencies(Array.isArray(pa) ? pa : []);
      setApprovedAgencies(Array.isArray(aa) ? aa : []);
      setPendingPayouts(Array.isArray(pp) ? pp : []);
      setApprovedPayouts(Array.isArray(ap) ? ap : []);
    } catch {
      toast({ title: "Error", description: "Could not load data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleApproveAgency = async (agencyId: number, name: string) => {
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
        description: `${name} is live. Owner got 100,000 💎 and ${data.contractsCreated} contract(s) issued.`,
        className: "bg-emerald-500/20 border-emerald-500 text-emerald-300",
      });
      await fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    } finally { setActionLoading(null); }
  };

  const handleRejectAgency = async (agencyId: number, name: string) => {
    setActionLoading(agencyId);
    try {
      const res = await fetch(`/api/agencies/${agencyId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminUserId: userId, reason: "Does not meet requirements" }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast({ title: "Agency Rejected", description: `${name} has been rejected.` });
      await fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    } finally { setActionLoading(null); }
  };

  const handleApprovePayout = async (payoutId: number, username: string) => {
    setActionLoading(payoutId);
    try {
      const res = await fetch(`/api/payouts/${payoutId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminUserId: userId }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast({
        title: "Payout Approved",
        description: `${username}'s payout is approved and ready for transfer.`,
        className: "bg-emerald-500/20 border-emerald-500 text-emerald-300",
      });
      await fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    } finally { setActionLoading(null); }
  };

  const handlePayPayout = async (payoutId: number, username: string, amount: string) => {
    setActionLoading(payoutId);
    try {
      const res = await fetch(`/api/payouts/${payoutId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminUserId: userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({
        title: "Payment Sent!",
        description: `$${amount} transferred to ${username} via Stripe. Transfer ID: ${data.transferId}`,
        className: "bg-emerald-500/20 border-emerald-500 text-emerald-300",
      });
      await fetchAll();
    } catch (err: any) {
      toast({ title: "Transfer Failed", description: err?.message, variant: "destructive" });
    } finally { setActionLoading(null); }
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

  const tabs: { id: AdminTab; label: string; icon: any; count: number; color: string }[] = [
    { id: "pending-agencies", label: "Pending Agencies", icon: Clock, count: pendingAgencies.length, color: "amber" },
    { id: "approved-agencies", label: "Active Agencies", icon: CheckCircle, count: approvedAgencies.length, color: "emerald" },
    { id: "pending-payouts", label: "Pending Payouts", icon: DollarSign, count: pendingPayouts.length, color: "blue" },
    { id: "approved-payouts", label: "Ready to Pay", icon: Banknote, count: approvedPayouts.length, color: "purple" },
  ];

  const colorClass: Record<string, string> = {
    amber: "border-amber-500/30 text-amber-400 bg-amber-500/10",
    emerald: "border-emerald-500/30 text-emerald-400 bg-emerald-500/10",
    blue: "border-blue-500/30 text-blue-400 bg-blue-500/10",
    purple: "border-purple-500/30 text-purple-400 bg-purple-500/10",
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-destructive/20 border border-destructive/50 flex items-center justify-center">
          <Shield className="w-7 h-7 text-destructive" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-glow-primary">Admin Panel</h1>
          <p className="text-muted-foreground">Manage agencies and payout approvals</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {tabs.map(t => (
          <Card key={t.id} className={`glass-panel cursor-pointer transition-all ${colorClass[t.color].split(" ").slice(0, 1).join(" ")} ${tab === t.id ? "ring-2 ring-offset-1 ring-offset-background ring-white/20" : ""}`}
            onClick={() => setTab(t.id)}>
            <CardContent className="pt-4 pb-4 flex items-center gap-3">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center ${colorClass[t.color].split(" ").slice(2).join(" ")}`}>
                <t.icon className={`w-5 h-5 ${colorClass[t.color].split(" ")[1]}`} />
              </div>
              <div>
                <p className="text-xl font-bold">{t.count}</p>
                <p className="text-xs text-muted-foreground leading-tight">{t.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map(t => (
          <Button key={t.id} variant={tab === t.id ? "default" : "outline"} size="sm"
            onClick={() => setTab(t.id)} className="gap-2">
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
            {t.count > 0 && (
              <span className="ml-1 bg-primary/20 text-primary text-xs rounded-full px-1.5 py-0.5">{t.count}</span>
            )}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-16 text-muted-foreground">Loading...</div>
      ) : (
        <>
          {(tab === "pending-agencies" || tab === "approved-agencies") && (
            <Card className="glass-panel border-white/10">
              <CardHeader>
                <CardTitle>{tab === "pending-agencies" ? "Pending Agency Applications" : "Approved Agencies"}</CardTitle>
                <CardDescription>
                  {tab === "pending-agencies"
                    ? "Approve to grant owner 100,000 💎 and issue 1-year contracts to all members."
                    : "All active agencies on the platform."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {(tab === "pending-agencies" ? pendingAgencies : approvedAgencies).length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    {tab === "pending-agencies" ? "No pending applications." : "No approved agencies yet."}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(tab === "pending-agencies" ? pendingAgencies : approvedAgencies).map((agency) => (
                      <div key={agency.id} className="p-5 rounded-xl border border-white/10 bg-card/50 hover:border-primary/30 transition-all">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-1 flex-wrap">
                              <h3 className="font-bold text-lg">{agency.name}</h3>
                              <Badge variant={agency.status === "approved" ? "default" : agency.status === "rejected" ? "destructive" : "secondary"}>
                                {agency.status.toUpperCase()}
                              </Badge>
                            </div>
                            {agency.description && <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{agency.description}</p>}
                            <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                              <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {agency.memberCount} member(s)</span>
                              <span className="flex items-center gap-1"><Gem className="w-3 h-3 text-primary" /> {agency.totalDiamonds.toLocaleString()} 💎</span>
                              <span>Applied {new Date(agency.createdAt).toLocaleDateString()}</span>
                            </div>
                          </div>
                          {tab === "pending-agencies" && (
                            <div className="flex gap-2 flex-shrink-0">
                              <Button size="sm" className="bg-emerald-500 hover:bg-emerald-600 text-white gap-1"
                                onClick={() => handleApproveAgency(agency.id, agency.name)} disabled={actionLoading === agency.id}>
                                <CheckCircle className="w-4 h-4" />
                                {actionLoading === agency.id ? "..." : "Approve"}
                              </Button>
                              <Button size="sm" variant="destructive" className="gap-1"
                                onClick={() => handleRejectAgency(agency.id, agency.name)} disabled={actionLoading === agency.id}>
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
          )}

          {(tab === "pending-payouts" || tab === "approved-payouts") && (
            <Card className="glass-panel border-white/10">
              <CardHeader>
                <CardTitle>
                  {tab === "pending-payouts" ? "Pending Payout Requests" : "Approved — Ready to Transfer"}
                </CardTitle>
                <CardDescription>
                  {tab === "pending-payouts"
                    ? "Review and approve payout requests before sending the Stripe transfer."
                    : "These payouts are approved. Click \"Pay Now\" to trigger the Stripe transfer."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {(tab === "pending-payouts" ? pendingPayouts : approvedPayouts).length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    {tab === "pending-payouts" ? "No pending payout requests." : "No payouts awaiting transfer."}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(tab === "pending-payouts" ? pendingPayouts : approvedPayouts).map((payout) => (
                      <div key={payout.id} className="p-5 rounded-xl border border-white/10 bg-card/50 hover:border-primary/30 transition-all">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-1 flex-wrap">
                              <h3 className="font-bold text-lg">@{payout.username}</h3>
                              <Badge variant={payout.status === "paid" ? "default" : payout.status === "approved" ? "secondary" : "outline"}>
                                {payout.status.toUpperCase()}
                              </Badge>
                              {!payout.hasStripe && (
                                <Badge variant="destructive" className="text-xs">No Stripe Account</Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                              <span className="flex items-center gap-1"><Gem className="w-3 h-3 text-primary" /> {payout.diamonds.toLocaleString()} monthly 💎</span>
                              <span className="flex items-center gap-1 text-emerald-400 font-semibold"><DollarSign className="w-3 h-3" /> ${payout.cashAmount}</span>
                              <span className="text-xs">{payout.note}</span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              Requested {new Date(payout.createdAt).toLocaleString()}
                            </p>
                          </div>
                          <div className="flex gap-2 flex-shrink-0">
                            {tab === "pending-payouts" && (
                              <Button size="sm" className="bg-emerald-500 hover:bg-emerald-600 text-white gap-1"
                                onClick={() => handleApprovePayout(payout.id, payout.username)} disabled={actionLoading === payout.id}>
                                <CheckCircle className="w-4 h-4" />
                                {actionLoading === payout.id ? "..." : "Approve"}
                              </Button>
                            )}
                            {tab === "approved-payouts" && (
                              <Button size="sm"
                                className="bg-purple-500 hover:bg-purple-600 text-white gap-1"
                                onClick={() => handlePayPayout(payout.id, payout.username, payout.cashAmount)}
                                disabled={actionLoading === payout.id || !payout.hasStripe}
                                title={!payout.hasStripe ? "User has no Stripe account" : ""}>
                                <Banknote className="w-4 h-4" />
                                {actionLoading === payout.id ? "Sending..." : `Pay $${payout.cashAmount}`}
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
