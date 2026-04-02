import { useAuth } from "@/lib/auth";
import { useGetUserContract, useSignContract, getGetUserContractQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileSignature, ShieldCheck, Calendar, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export default function Contract() {
  const { userId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: contract, isLoading } = useGetUserContract(userId || 0, { query: { enabled: !!userId } });
  const signMutation = useSignContract();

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

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">Loading contract details...</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold text-glow-secondary tracking-tight flex items-center gap-3">
          <FileSignature className="w-8 h-8 text-secondary" />
          Streamer Contract
        </h1>
        <p className="text-muted-foreground mt-1">Official partnership agreement.</p>
      </div>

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
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="glass-panel border-primary/30 shadow-[0_0_30px_rgba(0,180,255,0.1)]">
          <CardHeader className="border-b border-border/50 pb-6">
            <CardTitle className="text-2xl text-center">Partnership Agreement</CardTitle>
          </CardHeader>
          <CardContent className="p-8 space-y-8 text-sm leading-relaxed text-muted-foreground">
            <p>
              This Live Cash Empire Streamer Agreement is entered into by and between Live Cash Empire ("Platform") and the registered user ("Streamer").
            </p>
            <div className="space-y-4">
              <h3 className="text-white font-bold text-base">1. Terms of Engagement</h3>
              <p>The Streamer agrees to broadcast exclusively on the Platform for a period of 1 year from the date of signature. The Platform agrees to provide the technical infrastructure to monetize broadcasts.</p>
              
              <h3 className="text-white font-bold text-base">2. Revenue Share & Payouts</h3>
              <p>Payouts are calculated based on the Streamer's current Tier at the time of withdrawal. The base conversion rate begins at 40% and scales up to 55% + 20% bonus for Platinum members.</p>
              
              <h3 className="text-white font-bold text-base">3. Prohibited Conduct</h3>
              <p>Any use of automated bots to farm diamonds, exploit games, or artificially inflate viewer counts will result in immediate termination of this agreement and forfeiture of all balances.</p>
            </div>
            
            <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/30 flex items-start gap-3 mt-8">
              <AlertCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
              <p className="text-destructive/90 text-xs">
                By signing below, you agree to the Terms of Service. This action is legally binding and locks your account to the 1-year exclusive period.
              </p>
            </div>
          </CardContent>
          <CardFooter className="border-t border-border/50 p-6 flex justify-between items-center bg-black/20">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="w-4 h-4" />
              <span className="text-sm">Valid for 1 Year</span>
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
