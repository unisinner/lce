import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Gem, Radio, Gift, DollarSign, ArrowRight, X, CheckCircle2 } from "lucide-react";

const STEPS = [
  {
    emoji: "🎉",
    title: "Welcome to LiveCashEmpire!",
    desc: "You've joined a platform where streaming pays. Here's what you can do in 60 seconds...",
    color: "from-primary/30 to-cyan-500/10",
    action: null,
  },
  {
    emoji: "📡",
    title: "Go Live & Earn",
    desc: "Start your first live stream from the Live Room. Viewers can send you diamond gifts in real time — the more you stream, the more you earn.",
    color: "from-red-500/20 to-orange-500/10",
    action: { label: "Go to Live Room", href: "/live" },
  },
  {
    emoji: "💎",
    title: "Collect Diamonds",
    desc: "Fans send gifts worth 1 to 5,000 diamonds each. Play games like Spin the Wheel and Jackpot to multiply your earnings.",
    color: "from-cyan-500/20 to-primary/10",
    action: { label: "Visit the Store", href: "/store" },
  },
  {
    emoji: "💸",
    title: "Cash Out Monthly",
    desc: "Every month, convert your diamonds into real money via Stripe. Connect your bank account in the Wallet to get started.",
    color: "from-emerald-500/20 to-green-500/10",
    action: { label: "Open Wallet", href: "/wallet" },
  },
];

const STORAGE_KEY = "lce_onboarding_done";

export function OnboardingModal() {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const [, setLocation] = useLocation();

  useEffect(() => {
    const isDone = localStorage.getItem(STORAGE_KEY);
    const isNew = localStorage.getItem("lce_is_new_user");
    if (!isDone && isNew) {
      setTimeout(() => setVisible(true), 800);
    }
  }, []);

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, "1");
    localStorage.removeItem("lce_is_new_user");
    setVisible(false);
  };

  const next = () => {
    if (step < STEPS.length - 1) setStep(s => s + 1);
    else dismiss();
  };

  const goTo = (href: string) => {
    dismiss();
    setLocation(href);
  };

  if (!visible) return null;

  const current = STEPS[step];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={dismiss} />

      {/* Modal */}
      <div className="relative w-full max-w-md animate-in fade-in zoom-in-95 duration-300">
        <div className={`bg-card/95 backdrop-blur-xl border border-white/15 rounded-3xl overflow-hidden shadow-2xl`}>
          {/* Top gradient band */}
          <div className={`h-2 bg-gradient-to-r ${current.color}`} />

          <div className="p-7">
            {/* Close */}
            <button onClick={dismiss} className="absolute top-4 right-4 text-muted-foreground hover:text-white transition-colors p-1">
              <X className="w-4 h-4" />
            </button>

            {/* Step indicator */}
            <div className="flex gap-1.5 mb-6">
              {STEPS.map((_, i) => (
                <div key={i} className={`h-1 rounded-full transition-all duration-300 ${i === step ? "flex-1 bg-primary" : i < step ? "flex-1 bg-primary/40" : "flex-1 bg-white/10"}`} />
              ))}
            </div>

            {/* Content */}
            <div className="text-center space-y-4">
              <div className="text-6xl">{current.emoji}</div>
              <h2 className="text-xl font-black">{current.title}</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">{current.desc}</p>
            </div>

            {/* Actions */}
            <div className="mt-8 space-y-3">
              {current.action ? (
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1 border-white/15" onClick={next}>
                    Skip <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                  <Button className="flex-1 bg-primary hover:bg-primary/90 font-bold shadow-[0_0_15px_rgba(0,180,255,0.4)]" onClick={() => goTo(current.action!.href)}>
                    {current.action.label}
                  </Button>
                </div>
              ) : (
                <Button className="w-full bg-primary hover:bg-primary/90 font-bold h-12 shadow-[0_0_15px_rgba(0,180,255,0.4)]" onClick={next}>
                  Let's Go! <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              )}
              {step === STEPS.length - 1 && (
                <Button variant="ghost" className="w-full text-muted-foreground text-sm" onClick={dismiss}>
                  <CheckCircle2 className="w-4 h-4 mr-2" /> Got it, close this
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
