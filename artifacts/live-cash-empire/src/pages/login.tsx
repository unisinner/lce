import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLogin } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { useLocation, Link } from "wouter";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Gem, Radio, Zap, DollarSign, Users, Star, ArrowRight, Eye, EyeOff, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const loginSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(6),
});
type LoginFormValues = z.infer<typeof loginSchema>;

const FEATURES = [
  { icon: Radio, label: "Broadcast Live", desc: "Stream to thousands in HD" },
  { icon: Gem, label: "Earn Diamonds", desc: "Get tipped by your fans" },
  { icon: DollarSign, label: "Cash Out Monthly", desc: "Real money via Stripe" },
  { icon: Zap, label: "Interactive Games", desc: "Spin wheels, jackpots & more" },
];

const STATS = [
  { value: "50K+", label: "Streamers" },
  { value: "2M+", label: "Viewers" },
  { value: "$1M+", label: "Paid Out" },
  { value: "99%", label: "Uptime" },
];

const HOW = [
  { step: "01", title: "Sign Up Free", desc: "Create your profile in 60 seconds. No credit card needed." },
  { step: "02", title: "Go Live", desc: "Start broadcasting instantly with filters, effects & games." },
  { step: "03", title: "Earn & Cash Out", desc: "Fans send gifts → you earn diamonds → cash out monthly." },
];

export default function Login() {
  const [, setLocation] = useLocation();
  const { login: setAuth } = useAuth();
  const { toast } = useToast();
  const [showLogin, setShowLogin] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const loginMutation = useLogin();

  const onSubmit = async (data: LoginFormValues) => {
    try {
      const res = await loginMutation.mutateAsync({ data });
      setAuth(res.token, res.user.id);
      setLocation("/dashboard");
    } catch (error: any) {
      toast({ variant: "destructive", title: "Login Failed", description: error?.message || "Invalid username or password" });
    }
  };

  return (
    <div className="min-h-[100dvh] bg-background text-foreground overflow-x-hidden">
      {/* Ambient background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-primary/15 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-secondary/10 blur-[100px] rounded-full" />
        <div className="absolute top-[40%] left-[50%] w-[300px] h-[300px] bg-accent/8 blur-[80px] rounded-full" />
      </div>

      {/* Nav */}
      <nav className="relative z-20 flex items-center justify-between px-6 md:px-12 py-5 border-b border-white/5 backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center shadow-[0_0_20px_rgba(0,180,255,0.3)]">
            <Gem className="w-5 h-5 text-primary" />
          </div>
          <span className="font-bold text-lg tracking-wider text-glow-primary hidden sm:block">LiveCashEmpire</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/terms" className="text-xs text-muted-foreground hover:text-white transition-colors hidden md:block">Terms</Link>
          <Link href="/privacy" className="text-xs text-muted-foreground hover:text-white transition-colors hidden md:block">Privacy</Link>
          <Button variant="ghost" size="sm" onClick={() => setShowLogin(true)} className="text-muted-foreground hover:text-white">Sign In</Button>
          <Button size="sm" onClick={() => setLocation("/signup")} className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-[0_0_15px_rgba(0,180,255,0.4)]">
            Start Free <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 pt-16 md:pt-24 pb-16 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/30 rounded-full px-3 py-1.5 text-xs text-primary font-medium mb-6">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            Live streaming platform that pays you
          </div>
          <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-tight mb-6">
            Stream. Earn.
            <br />
            <span className="text-glow-primary bg-clip-text text-transparent bg-gradient-to-r from-primary to-cyan-400">
              Build Your Empire.
            </span>
          </h1>
          <p className="text-lg text-muted-foreground leading-relaxed mb-8 max-w-lg">
            Go live, receive diamond gifts from fans, play interactive games, and cash out real money every month. The arena is waiting.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" onClick={() => setLocation("/signup")}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-14 px-8 text-base shadow-[0_0_30px_rgba(0,180,255,0.5)] hover:shadow-[0_0_40px_rgba(0,180,255,0.7)] transition-all">
              Start Streaming Free <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
            <Button size="lg" variant="outline" onClick={() => setShowLogin(true)}
              className="h-14 px-8 text-base border-white/20 hover:border-white/40 hover:bg-white/5">
              Sign In
            </Button>
          </div>

          {/* Stats */}
          <div className="flex flex-wrap gap-6 mt-10 pt-10 border-t border-white/10">
            {STATS.map(s => (
              <div key={s.label}>
                <div className="text-2xl font-black text-glow-primary">{s.value}</div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Login panel / feature grid */}
        <div className="relative">
          {showLogin ? (
            <div className="bg-card/80 backdrop-blur-xl border border-white/10 rounded-2xl p-8 shadow-2xl">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold">Welcome back</h2>
                <button onClick={() => setShowLogin(false)} className="text-muted-foreground hover:text-white transition-colors text-sm">✕ Cancel</button>
              </div>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                  <FormField control={form.control} name="username" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input placeholder="Your username" {...field} className="bg-background/50 border-border/50 h-12" data-testid="input-login-username" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="password" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input type={showPass ? "text" : "password"} placeholder="Your password" {...field} className="bg-background/50 border-border/50 h-12 pr-10" data-testid="input-login-password" />
                          <button type="button" onClick={() => setShowPass(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white">
                            {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <Button type="submit" className="w-full bg-primary hover:bg-primary/90 font-bold h-12 text-base shadow-[0_0_20px_rgba(0,180,255,0.4)]"
                    disabled={loginMutation.isPending} data-testid="button-login-submit">
                    {loginMutation.isPending ? "Signing in..." : "ENTER ARENA"}
                  </Button>
                </form>
              </Form>
              <div className="flex items-center justify-between mt-5 text-xs text-muted-foreground">
                <Link href="/forgot-password" className="hover:text-primary transition-colors underline underline-offset-2">Forgot password?</Link>
                <Link href="/signup" className="hover:text-primary transition-colors">No account? <span className="text-primary font-medium">Sign up</span></Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {FEATURES.map((f, i) => (
                <div key={i} className="bg-card/50 border border-white/8 rounded-2xl p-5 hover:border-primary/30 hover:bg-card/70 transition-all group">
                  <div className="w-10 h-10 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center mb-3 group-hover:shadow-[0_0_12px_rgba(0,180,255,0.3)] transition-all">
                    <f.icon className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="font-bold text-sm mb-1">{f.label}</h3>
                  <p className="text-xs text-muted-foreground">{f.desc}</p>
                </div>
              ))}
              <div className="col-span-2 bg-gradient-to-r from-primary/15 to-secondary/15 border border-primary/20 rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm">Ready to cash out?</p>
                  <p className="text-xs text-muted-foreground">Top streamers earn $2,000+/month</p>
                </div>
                <Button size="sm" onClick={() => setLocation("/signup")} className="bg-primary hover:bg-primary/90 font-bold shrink-0">
                  Start Now <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 py-16 border-t border-white/5">
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-black mb-3">How it works</h2>
          <p className="text-muted-foreground">Three steps to your first diamond payout</p>
        </div>
        <div className="grid md:grid-cols-3 gap-8">
          {HOW.map((h, i) => (
            <div key={i} className="relative text-center">
              {i < 2 && <div className="hidden md:block absolute top-6 left-[60%] w-[40%] h-px bg-gradient-to-r from-primary/50 to-transparent" />}
              <div className="w-14 h-14 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center mx-auto mb-4 text-primary font-black text-lg shadow-[0_0_20px_rgba(0,180,255,0.2)]">
                {h.step}
              </div>
              <h3 className="font-bold text-lg mb-2">{h.title}</h3>
              <p className="text-sm text-muted-foreground">{h.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Banner */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 py-16">
        <div className="bg-gradient-to-r from-primary/20 via-primary/10 to-secondary/20 border border-primary/25 rounded-3xl p-10 md:p-14 text-center shadow-[0_0_60px_rgba(0,180,255,0.1)]">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Star className="w-5 h-5 text-secondary fill-secondary" />
            <Star className="w-5 h-5 text-secondary fill-secondary" />
            <Star className="w-5 h-5 text-secondary fill-secondary" />
            <Star className="w-5 h-5 text-secondary fill-secondary" />
            <Star className="w-5 h-5 text-secondary fill-secondary" />
          </div>
          <h2 className="text-3xl md:text-4xl font-black mb-4">Join 50,000+ streamers earning today</h2>
          <p className="text-muted-foreground max-w-xl mx-auto mb-8">No fees to start. No equipment needed. Just your talent and an audience ready to support you.</p>
          <Button size="lg" onClick={() => setLocation("/signup")}
            className="bg-primary hover:bg-primary/90 font-bold h-14 px-10 text-base shadow-[0_0_30px_rgba(0,180,255,0.5)]">
            Create Your Free Account <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/5 px-6 md:px-12 py-8">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Gem className="w-4 h-4 text-primary" />
            <span className="font-bold">LiveCashEmpire</span>
            <span>© 2026</span>
          </div>
          <div className="flex gap-6">
            <Link href="/terms" className="hover:text-primary transition-colors">Terms of Service</Link>
            <Link href="/privacy" className="hover:text-primary transition-colors">Privacy Policy</Link>
            <Link href="/forgot-password" className="hover:text-primary transition-colors">Support</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
