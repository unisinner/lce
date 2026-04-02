import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Gem, ArrowLeft, Mail, CheckCircle2, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function ForgotPassword() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ token?: string; smsSent?: boolean; message?: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim() }),
      });
      const data = await res.json();
      setResult(data);
    } catch {
      toast({ title: "Error", description: "Something went wrong. Please try again.", variant: "destructive" });
    } finally { setLoading(false); }
  };

  const copyToken = () => {
    if (result?.token) { navigator.clipboard.writeText(result.token); toast({ title: "Copied!", description: "Reset token copied to clipboard." }); }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-background relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="w-full max-w-md z-10 px-4">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-card border border-primary/30 flex items-center justify-center shadow-[0_0_30px_rgba(0,180,255,0.4)] mb-4">
            <Gem className="w-10 h-10 text-primary animate-pulse-glow" />
          </div>
          <h1 className="text-3xl font-bold text-glow-primary tracking-wider text-center">LIVE CASH EMPIRE</h1>
        </div>

        <Card className="glass-panel border-primary/20">
          <CardHeader>
            <CardTitle className="text-2xl text-center">Forgot Password</CardTitle>
            <CardDescription className="text-center">Enter your username to get a reset link</CardDescription>
          </CardHeader>
          <CardContent>
            {!result ? (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <Input id="username" placeholder="Your username" value={username}
                    onChange={e => setUsername(e.target.value)}
                    className="bg-background/50 border-border focus:border-primary/50" />
                </div>
                <Button type="submit" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-12" disabled={loading}>
                  {loading ? "Generating reset link..." : "Send Reset Link"}
                </Button>
              </form>
            ) : (
              <div className="space-y-4 text-center">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                <p className="text-sm text-muted-foreground">{result.message}</p>
                {result.smsSent && (
                  <p className="text-sm text-emerald-400 font-medium">Reset link sent to your registered phone number via SMS!</p>
                )}
                {result.token && !result.smsSent && (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">No phone on file — use this token to reset:</p>
                    <div className="flex items-center gap-2 bg-card/50 border border-white/10 rounded-lg p-3">
                      <code className="flex-1 text-xs text-primary break-all font-mono">{result.token}</code>
                      <button onClick={copyToken} className="shrink-0 text-muted-foreground hover:text-white"><Copy className="w-4 h-4" /></button>
                    </div>
                    <Button className="w-full" onClick={() => setLocation(`/reset-password?token=${result.token}`)}>
                      Continue to Reset Password
                    </Button>
                  </div>
                )}
                {result.smsSent && (
                  <Button variant="outline" className="w-full" onClick={() => setLocation("/reset-password")}>
                    Enter Reset Code
                  </Button>
                )}
              </div>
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
