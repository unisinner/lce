import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRegister } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { useLocation, Link } from "wouter";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Gem } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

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
  
  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      dateOfBirth: "",
      ageConfirm: false,
    },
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
        title: "Account Created",
        description: "Welcome to Live Cash Empire. You start with 500 💎!",
      });
      setLocation("/dashboard");
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Registration Failed",
        description: error?.message || "Could not create account",
      });
    }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-background relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-secondary/20 blur-[120px] rounded-full pointer-events-none" />
      
      <div className="w-full max-w-md z-10 px-4 py-8">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-card border border-secondary/30 flex items-center justify-center shadow-[0_0_30px_rgba(255,200,0,0.3)] mb-4">
            <Gem className="w-10 h-10 text-secondary" />
          </div>
          <h1 className="text-3xl font-bold text-glow-secondary tracking-wider text-center">JOIN THE EMPIRE</h1>
          <p className="text-muted-foreground mt-2">Start earning today. Must be 18+.</p>
        </div>

        <Card className="glass-panel border-secondary/20">
          <CardHeader>
            <CardTitle className="text-2xl text-center">Register</CardTitle>
            <CardDescription className="text-center">Create your streamer profile</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input placeholder="Choose a username (3–20 chars)" {...field} className="bg-background/50 border-border focus:border-secondary/50" data-testid="input-signup-username" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email <span className="text-muted-foreground text-xs">(optional)</span></FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="your@email.com" {...field} className="bg-background/50 border-border focus:border-secondary/50" data-testid="input-signup-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="Create a password (min 6 chars)" {...field} className="bg-background/50 border-border focus:border-secondary/50" data-testid="input-signup-password" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="dateOfBirth"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date of Birth <span className="text-destructive text-xs">(18+ required)</span></FormLabel>
                      <FormControl>
                        <Input type="date" {...field} className="bg-background/50 border-border focus:border-secondary/50" data-testid="input-signup-dob" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="ageConfirm"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-start gap-3 p-3 rounded-lg border border-secondary/20 bg-secondary/5">
                        <FormControl>
                          <input
                            type="checkbox"
                            checked={field.value}
                            onChange={field.onChange}
                            className="mt-0.5 accent-secondary w-4 h-4 flex-shrink-0"
                            data-testid="input-signup-age-confirm"
                          />
                        </FormControl>
                        <FormLabel className="text-sm font-normal text-muted-foreground cursor-pointer">
                          I confirm I am <strong>18 years of age or older</strong> and agree to LiveCashEmpire's Terms of Service.
                        </FormLabel>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button 
                  type="submit" 
                  className="w-full bg-secondary hover:bg-secondary/90 text-secondary-foreground font-bold text-lg h-12 shadow-[0_0_20px_rgba(255,200,0,0.4)] transition-all hover:shadow-[0_0_30px_rgba(255,200,0,0.6)]"
                  disabled={registerMutation.isPending}
                  data-testid="button-signup-submit"
                >
                  {registerMutation.isPending ? "Creating Profile..." : "BECOME A STREAMER"}
                </Button>
              </form>
            </Form>
          </CardContent>
          <CardFooter className="flex flex-col items-center gap-3 border-t border-border/50 pt-6">
            <p className="text-muted-foreground text-sm">
              Already have an account?{" "}
              <Link href="/" className="text-secondary hover:text-secondary/80 font-medium underline underline-offset-4" data-testid="link-login">
                Sign in
              </Link>
            </p>
            <p className="text-xs text-muted-foreground text-center">
              By signing up you agree to our{" "}
              <Link href="/terms" className="hover:text-primary underline underline-offset-2">Terms of Service</Link>
              {" "}and{" "}
              <Link href="/privacy" className="hover:text-primary underline underline-offset-2">Privacy Policy</Link>
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
