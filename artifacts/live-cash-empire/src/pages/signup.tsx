import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRegister } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { useLocation, Link } from "wouter";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Gem, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

const signupSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters").max(20, "Max 20 characters"),
  email: z.string().email("Enter a valid email address").optional().or(z.literal("")),
  password: z.string().min(6, "Password must be at least 6 characters"),
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  ageConfirm: z.boolean().refine(v => v === true, { message: "You must confirm you are 18 or older" }),
});

type SignupFormValues = z.infer<typeof signupSchema>;

export default function Signup() {
  const [, setLocation] = useLocation();
  const { login: setAuth } = useAuth();
  const { toast } = useToast();
  const [showPass, setShowPass] = useState(false);

  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { username: "", email: "", password: "", dateOfBirth: "", ageConfirm: false },
  });

  const registerMutation = useRegister();

  const onSubmit = async (data: SignupFormValues) => {
    try {
      const res = await registerMutation.mutateAsync({
        data: {
          username: data.username,
          password: data.password,
          email: data.email || "",
          dateOfBirth: data.dateOfBirth,
        } as any,
      });
      setAuth(res.token, res.user.id);
      localStorage.setItem("lce_is_new_user", "1");
      toast({
        title: "Welcome to LiveCashEmpire!",
        description: "Your account is ready. You start with 500 💎!",
      });
      setLocation("/dashboard");
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Registration Failed",
        description: error?.message || "Could not create account. Please try again.",
      });
    }
  };

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex items-center justify-center relative overflow-hidden px-4">
      {/* Ambient glow — blue to match landing page */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-primary/15 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-primary/8 blur-[100px] rounded-full" />
      </div>

      <div className="w-full max-w-md z-10 py-10">
        {/* Back link */}
        <button onClick={() => setLocation("/")} className="flex items-center gap-1.5 text-muted-foreground hover:text-white transition-colors text-sm mb-8">
          <ArrowLeft className="w-4 h-4" /> Back to home
        </button>

        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-primary/20 border border-primary/40 flex items-center justify-center shadow-[0_0_25px_rgba(0,180,255,0.3)] mb-4">
            <Gem className="w-7 h-7 text-primary" />
          </div>
          <h1 className="text-3xl font-black text-glow-primary tracking-tight text-center">JOIN THE EMPIRE</h1>
          <p className="text-muted-foreground mt-2 text-sm">Start earning today. Must be 18+.</p>
        </div>

        {/* Form card */}
        <div className="bg-card/80 backdrop-blur-xl border border-white/10 rounded-2xl p-7 shadow-2xl">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <FormField control={form.control} name="username" render={({ field }) => (
                <FormItem>
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input placeholder="Choose a username (3–20 chars)" {...field} className="bg-background/50 border-white/10 focus:border-primary/50 h-12" data-testid="input-signup-username" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem>
                  <FormLabel>Email <span className="text-muted-foreground text-xs">(optional)</span></FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="your@email.com" {...field} className="bg-background/50 border-white/10 focus:border-primary/50 h-12" data-testid="input-signup-email" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="password" render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input type={showPass ? "text" : "password"} placeholder="Create a password (min 6 chars)" {...field} className="bg-background/50 border-white/10 focus:border-primary/50 h-12 pr-10" data-testid="input-signup-password" />
                      <button type="button" onClick={() => setShowPass(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white">
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="dateOfBirth" render={({ field }) => (
                <FormItem>
                  <FormLabel>Date of Birth <span className="text-destructive text-xs">*18+ required</span></FormLabel>
                  <FormControl>
                    <Input type="date" {...field} className="bg-background/50 border-white/10 focus:border-primary/50 h-12" data-testid="input-signup-dob" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="ageConfirm" render={({ field }) => (
                <FormItem>
                  <div className="flex items-start gap-3 p-3 rounded-xl border border-white/10 bg-white/3">
                    <FormControl>
                      <input type="checkbox" checked={field.value} onChange={field.onChange}
                        className="mt-0.5 accent-primary w-4 h-4 flex-shrink-0"
                        data-testid="input-signup-age-confirm" />
                    </FormControl>
                    <FormLabel className="text-sm font-normal text-muted-foreground cursor-pointer leading-relaxed">
                      I confirm I am <strong className="text-white">18 years of age or older</strong> and agree to LiveCashEmpire's Terms of Service.
                    </FormLabel>
                  </div>
                  <FormMessage />
                </FormItem>
              )} />

              <Button type="submit"
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-base h-12 shadow-[0_0_20px_rgba(0,180,255,0.4)] hover:shadow-[0_0_30px_rgba(0,180,255,0.6)] transition-all"
                disabled={registerMutation.isPending}
                data-testid="button-signup-submit">
                {registerMutation.isPending ? "Creating your profile..." : "BECOME A STREAMER →"}
              </Button>
            </form>
          </Form>

          <div className="mt-5 pt-5 border-t border-white/8 space-y-3 text-center">
            <p className="text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/" className="text-primary hover:text-primary/80 font-medium underline underline-offset-4" data-testid="link-login">
                Sign in
              </Link>
            </p>
            <p className="text-xs text-muted-foreground/70">
              By signing up you agree to our{" "}
              <Link href="/terms" className="hover:text-primary underline underline-offset-2">Terms</Link>
              {" "}and{" "}
              <Link href="/privacy" className="hover:text-primary underline underline-offset-2">Privacy Policy</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
