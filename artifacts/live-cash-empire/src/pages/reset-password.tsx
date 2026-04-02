import { useState, useEffect } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Gem, ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function ResetPassword() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const { toast } = useToast();
  const params = new URLSearchParams(search);
  const tokenFromUrl = params.get("token") || "";

  const [token, setToken] = useState(tokenFromUrl);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [tokenValid, setTokenValid] = useState<boolean | null>(tokenFromUrl ? null : false);
  const [tokenUsername, setTokenUsername] = useState("");

  useEffect(() => {
    if (!tokenFromUrl) return;
    fetch(`/api/auth/reset-token/${tokenFromUrl}`)
      .then(r => r.json())
      .then(d => { setTokenValid(d.valid || false); setTokenUsername(d.username || ""); })
      .catch(() => setTokenValid(false));
  }, [tokenFromUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim() || !password || password !== confirm) {
      toast({ title: "Check your input", description: "Passwords must match and token is required.", variant: "destructive" }); return;
    }
    if (password.length < 6) { toast({ title: "Password too short", description: "Minimum 6 characters.", variant: "destructive" }); return; }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setDone(true);
    } catch (err: any) {
      toast({ title: "Reset failed", description: err?.message, variant: "destructive" });
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-background relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="w-full max-w-md z-10 px-4">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-card border border-primary/30 flex items-center justify-center shadow-[0_0_30px_rgba(0,180,255,0.4)] mb-4">
            <Gem className="w-10 h-10 text-primary animate-pulse-glow" />
          </div>
          <h1 className="text-3xl font-bold text-glow-primary tracking-wider">LIVE CASH EMPIRE</h1>
        </div>

        <Card className="glass-panel border-primary/20">
          <CardHeader>
            <CardTitle className="text-2xl text-center">Reset Password</CardTitle>
            <CardDescription className="text-center">
              {tokenUsername ? `Resetting password for @${tokenUsername}` : "Enter your reset token and new password"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {done ? (
              <div className="text-center space-y-4">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                <p className="text-emerald-400 font-medium">Password reset successfully!</p>
                <Button className="w-full" onClick={() => setLocation("/login")}>Sign In Now</Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {!tokenFromUrl && (
                  <div className="space-y-2">
                    <Label>Reset Token</Label>
                    <Input placeholder="Paste your reset token" value={token} onChange={e => setToken(e.target.value)}
                      className="bg-background/50 border-border focus:border-primary/50 font-mono text-xs" />
                  </div>
                )}
                <div className="space-y-2">
                  <Label>New Password</Label>
                  <div className="relative">
                    <Input type={showPass ? "text" : "password"} placeholder="Min 6 characters" value={password}
                      onChange={e => setPassword(e.target.value)}
                      className="bg-background/50 border-border focus:border-primary/50 pr-10" />
                    <button type="button" onClick={() => setShowPass(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white">
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Confirm Password</Label>
                  <Input type="password" placeholder="Repeat new password" value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    className={`bg-background/50 border-border focus:border-primary/50 ${confirm && password !== confirm ? "border-destructive" : ""}`} />
                  {confirm && password !== confirm && <p className="text-xs text-destructive">Passwords don't match</p>}
                </div>
                <Button type="submit" className="w-full bg-primary hover:bg-primary/90 font-bold h-12" disabled={loading}>
                  {loading ? "Resetting..." : "Reset Password"}
                </Button>
              </form>
            )}
          </CardContent>
          <CardFooter className="justify-center border-t border-border/50 pt-6">
            <Link href="/login" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
