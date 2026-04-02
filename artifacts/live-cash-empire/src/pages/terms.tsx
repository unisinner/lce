import { Link } from "wouter";
import { ArrowLeft, Gem } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <div className="flex items-center gap-4 mb-10">
          <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center">
            <Gem className="w-5 h-5 text-primary" />
          </div>
          <span className="font-bold text-xl tracking-wider text-glow-primary">LiveCashEmpire</span>
          <Link href="/login" className="ml-auto flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back
          </Link>
        </div>

        <h1 className="text-3xl font-bold mb-2">Terms of Service</h1>
        <p className="text-muted-foreground text-sm mb-10">Last updated: April 2, 2026</p>

        <div className="prose prose-invert max-w-none space-y-8 text-sm leading-relaxed">
          <section>
            <h2 className="text-lg font-bold text-white mb-3">1. Acceptance of Terms</h2>
            <p className="text-muted-foreground">By creating an account or using LiveCashEmpire ("Platform", "we", "us"), you agree to be bound by these Terms of Service. If you do not agree, do not use the Platform.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">2. Eligibility</h2>
            <p className="text-muted-foreground">You must be at least 18 years old to use LiveCashEmpire. By registering, you confirm that you meet this age requirement. We reserve the right to terminate accounts of users who misrepresent their age.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">3. Account Responsibilities</h2>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li>You are responsible for maintaining the security of your account credentials.</li>
              <li>You must not share your account with others or use another person's account.</li>
              <li>You are responsible for all activity that occurs under your account.</li>
              <li>Notify us immediately of any unauthorised use at support@livecashempire.com.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">4. Diamonds and Virtual Currency</h2>
            <p className="text-muted-foreground mb-2">Diamonds are virtual currency within the Platform. They have no cash value and cannot be refunded once purchased, except as required by applicable law. Diamonds earned through streaming activities may be converted to real-world value subject to our payout policies.</p>
            <p className="text-muted-foreground">We reserve the right to adjust diamond exchange rates, payout thresholds, and conversion policies at any time with 30 days' notice.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">5. Payouts and Stripe Connect</h2>
            <p className="text-muted-foreground">Streamer payouts are processed monthly via Stripe Connect. You must complete Stripe's identity verification to receive funds. Payouts are subject to a minimum threshold and applicable fees. LiveCashEmpire is not responsible for delays caused by Stripe or your financial institution.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">6. Prohibited Conduct</h2>
            <p className="text-muted-foreground mb-2">You agree not to:</p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li>Stream, upload, or share illegal, harmful, or sexually explicit content.</li>
              <li>Harass, threaten, or abuse other users.</li>
              <li>Use bots, scripts, or automated tools to manipulate the Platform.</li>
              <li>Attempt to reverse-engineer or exploit the Platform's systems.</li>
              <li>Engage in any fraudulent activity, including diamond farming or gift abuse.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">7. Content You Stream</h2>
            <p className="text-muted-foreground">You retain ownership of your streamed content but grant LiveCashEmpire a non-exclusive, worldwide licence to store, display, and distribute that content on the Platform. You are solely responsible for ensuring your content does not infringe third-party rights.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">8. Termination</h2>
            <p className="text-muted-foreground">We may suspend or terminate your account at any time for violation of these Terms, with or without notice. Upon termination, any unused diamonds are forfeited. Pending payouts will be reviewed on a case-by-case basis.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">9. Disclaimers and Limitation of Liability</h2>
            <p className="text-muted-foreground">The Platform is provided "as is" without warranties of any kind. To the maximum extent permitted by law, LiveCashEmpire shall not be liable for any indirect, incidental, or consequential damages arising from your use of the Platform.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">10. Changes to Terms</h2>
            <p className="text-muted-foreground">We may update these Terms at any time. Continued use of the Platform after changes constitutes your acceptance of the new Terms. We will notify users of material changes via email or in-app notification.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">11. Contact</h2>
            <p className="text-muted-foreground">For questions about these Terms, contact us at <a href="mailto:support@livecashempire.com" className="text-primary hover:underline">support@livecashempire.com</a>.</p>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t border-white/10 flex flex-wrap gap-4 text-xs text-muted-foreground">
          <Link href="/privacy" className="hover:text-primary transition-colors">Privacy Policy</Link>
          <Link href="/login" className="hover:text-primary transition-colors">Sign In</Link>
          <Link href="/signup" className="hover:text-primary transition-colors">Sign Up</Link>
        </div>
      </div>
    </div>
  );
}
