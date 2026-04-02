import { useAuth } from "@/lib/auth";
import { useGetUserContract, useSignContract, getGetUserContractQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileSignature, ShieldCheck, Calendar, AlertCircle, Crown, CheckCircle } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";

interface AgencyContract {
  id: number;
  agencyId: number;
  contractType: string;
  terms: string;
  startDate: string;
  endDate: string;
  signed: boolean;
}

export default function Contract() {
  const { userId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: contract, isLoading } = useGetUserContract(userId || 0, { query: { enabled: !!userId } });
  const signMutation = useSignContract();

  const [agencyContracts, setAgencyContracts] = useState<AgencyContract[]>([]);
  const [signingAgency, setSigningAgency] = useState<number | null>(null);

  useEffect(() => {
    if (!userId) return;
    fetch(`/api/contracts/agency/${userId}`)
      .then(r => r.json())
      .then(data => setAgencyContracts(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [userId]);

  const handleSign = async () => {
    if (!userId) return;
    try {
      await signMutation.mutateAsync({ data: { userId } });
      queryClient.invalidateQueries({ queryKey: getGetUserContractQueryKey(userId) });
      toast({
        title: "Contract Signed",
        description: "Welcome to the elite tier of streamers.",
        className: "bg-primary/20 border-primary text-primary"
      });
    } catch (err: any) {
      toast({ title: "Signature Failed", description: err?.message || "Could not sign contract", variant: "destructive" });
    }
  };

  const handleSignAgency = async (contractId: number) => {
    if (!userId) return;
    setSigningAgency(contractId);
    try {
      const res = await fetch(`/api/contracts/${contractId}/sign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAgencyContracts(prev => prev.map(c => c.id === contractId ? { ...c, signed: true } : c));
      toast({
        title: "Agency Contract Signed!",
        description: "Your 1-year agency membership agreement is now active.",
        className: "bg-emerald-500/20 border-emerald-500 text-emerald-300",
      });
    } catch (err: any) {
      toast({ title: "Signature Failed", description: err?.message, variant: "destructive" });
    } finally {
      setSigningAgency(null);
    }
  };

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">Loading contract details...</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold text-glow-secondary tracking-tight flex items-center gap-3">
          <FileSignature className="w-8 h-8 text-secondary" />
          Contracts
        </h1>
        <p className="text-muted-foreground mt-1">Your official partnership and agency agreements — all 1-year terms.</p>
      </div>

      {/* Agency Contracts */}
      {agencyContracts.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Crown className="w-5 h-5 text-secondary" /> Agency Contracts
          </h2>
          {agencyContracts.map((ac) => (
            <Card key={ac.id} className={`glass-panel ${ac.signed ? "border-emerald-500/30" : "border-secondary/30"}`}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Crown className="w-4 h-4 text-secondary" />
                    Agency Membership Agreement
                    <Badge variant={ac.signed ? "default" : "secondary"} className={ac.signed ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" : ""}>
                      {ac.signed ? "SIGNED" : "PENDING SIGNATURE"}
                    </Badge>
                  </CardTitle>
                </div>
                <div className="flex gap-6 text-sm text-muted-foreground mt-1">
                  <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Starts {format(new Date(ac.startDate), "MMM d, yyyy")}</span>
                  <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Expires {format(new Date(ac.endDate), "MMM d, yyyy")}</span>
                  <span className="font-semibold text-secondary">1-Year Term</span>
                </div>
              </CardHeader>
              <CardContent>
                <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono bg-black/40 rounded-lg p-4 max-h-64 overflow-y-auto border border-white/5 leading-relaxed">
                  {ac.terms}
                </pre>
              </CardContent>
              {!ac.signed && (
                <CardFooter className="border-t border-border/50 p-4">
                  <Button
                    className="w-full bg-secondary hover:bg-secondary/90 text-secondary-foreground font-bold"
                    onClick={() => handleSignAgency(ac.id)}
                    disabled={signingAgency === ac.id}
                    data-testid={`button-sign-agency-contract-${ac.id}`}
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    {signingAgency === ac.id ? "Signing..." : "I Agree & Sign Agency Contract"}
                  </Button>
                </CardFooter>
              )}
              {ac.signed && (
                <CardFooter className="border-t border-emerald-500/20 p-4">
                  <div className="flex items-center gap-2 text-emerald-400 text-sm">
                    <ShieldCheck className="w-4 h-4" /> Contract Active — Valid through {format(new Date(ac.endDate), "MMMM d, yyyy")}
                  </div>
                </CardFooter>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Standard Streamer Contract */}
      <h2 className="text-lg font-bold flex items-center gap-2">
        <FileSignature className="w-5 h-5 text-primary" /> Streamer Contract
      </h2>

      {contract?.signed ? (
        <Card className="glass-panel border-emerald-500/30 bg-emerald-500/5">
          <CardContent className="p-12 text-center flex flex-col items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mb-4">
              <ShieldCheck className="w-10 h-10 text-emerald-500" />
            </div>
            <h2 className="text-2xl font-bold text-emerald-500">Contract Active</h2>
            <p className="text-white/80 max-w-md">
              You are an officially signed streamer. You have access to premium payout rates and priority support.
            </p>
            <div className="flex gap-8 mt-6 p-6 rounded-xl bg-black/40 border border-emerald-500/20 w-full justify-center">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Start Date</p>
                <p className="font-bold text-white">{format(new Date(contract.startDate), "MMM d, yyyy")}</p>
              </div>
              <div className="w-px bg-border"></div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">End Date</p>
                <p className="font-bold text-white">{format(new Date(contract.endDate), "MMM d, yyyy")}</p>
              </div>
              <div className="w-px bg-border"></div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Term</p>
                <p className="font-bold text-secondary">1 Year</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="glass-panel border-primary/30 shadow-[0_0_30px_rgba(0,180,255,0.1)]">
          <CardHeader className="border-b border-border/50 pb-6">
            <CardTitle className="text-2xl text-center">Partnership Agreement</CardTitle>
            <p className="text-center text-sm text-muted-foreground mt-1">Contract Term: 1 (One) Year</p>
          </CardHeader>
          <CardContent className="p-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
            <p>
              This Live Cash Empire Streamer Agreement is entered into by and between Live Cash Empire ("Platform") and the registered user ("Streamer"). This contract is valid for one (1) year from the date of signature.
            </p>
            <div className="space-y-4">
              <h3 className="text-white font-bold text-base">1. Contract Duration</h3>
              <p>This agreement is binding for one (1) full year from the date signed. Renewal is subject to mutual agreement at expiration.</p>

              <h3 className="text-white font-bold text-base">2. Monthly Payout Schedule</h3>
              <p>Diamonds accumulated during each calendar month are eligible for cashout at the end of the month. Cashout is only available during the final 3 days of each calendar month. A minimum of <strong className="text-white">5,000 diamonds</strong> must be accumulated to request a payout.</p>

              <h3 className="text-white font-bold text-base">3. Revenue Share &amp; Payout Calculation</h3>
              <p>Each diamond is valued at <strong className="text-white">$0.005 USD</strong>. The following deductions and bonuses apply to your gross diamond value:</p>
              <ul className="list-disc list-inside space-y-1 mt-2">
                <li><strong className="text-white">Platform fee:</strong> 20% deducted from gross value</li>
                <li><strong className="text-white">Agency fee:</strong> 10% deducted if you are signed to an agency</li>
                <li><strong className="text-white">Performance bonuses:</strong> Earn extra based on monthly diamonds earned — 5% bonus at 10,000+ 💎, 10% at 50,000+ 💎, 15% at 100,000+ 💎</li>
              </ul>
              <p className="mt-2">Example: 10,000 diamonds (no agency) = $50.00 gross − $10.00 (20%) + $2.50 (5% bonus) = <strong className="text-primary">$42.50 net payout</strong>.</p>
              
              <h3 className="text-white font-bold text-base">4. Prohibited Conduct</h3>
              <p>Any use of automated bots, diamond farming exploits, or artificial inflation of viewer counts will result in immediate termination and forfeiture of all balances.</p>
            </div>
            
            <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/30 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
              <p className="text-destructive/90 text-xs">
                By signing below, you agree to a legally binding 1-year contract with LiveCashEmpire.
              </p>
            </div>
          </CardContent>
          <CardFooter className="border-t border-border/50 p-6 flex justify-between items-center bg-black/20">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="w-4 h-4" />
              <span className="text-sm font-semibold text-secondary">1-Year Agreement</span>
            </div>
            <Button 
              size="lg"
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 shadow-[0_0_15px_rgba(0,180,255,0.4)]"
              onClick={handleSign}
              disabled={signMutation.isPending}
              data-testid="button-sign-contract"
            >
              {signMutation.isPending ? "Signing..." : "I AGREE & SIGN"}
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}
