import { Link } from "wouter";
import { ArrowLeft, Gem } from "lucide-react";

export default function PrivacyPage() {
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

        <h1 className="text-3xl font-bold mb-2">Privacy Policy</h1>
        <p className="text-muted-foreground text-sm mb-10">Last updated: April 2, 2026</p>

        <div className="prose prose-invert max-w-none space-y-8 text-sm leading-relaxed">
          <section>
            <h2 className="text-lg font-bold text-white mb-3">1. Information We Collect</h2>
            <p className="text-muted-foreground mb-2">We collect the following types of information when you use LiveCashEmpire:</p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li><strong className="text-white">Account information:</strong> Username, email address, phone number, date of birth, and password hash.</li>
              <li><strong className="text-white">Financial information:</strong> Diamond balance, transaction history, and Stripe Connect account ID (we never store full card numbers).</li>
              <li><strong className="text-white">Usage data:</strong> Watch time, stream activity, gifts sent and received, check-in streaks, and referral data.</li>
              <li><strong className="text-white">Profile content:</strong> Bio and profile photo (stored as provided by you).</li>
              <li><strong className="text-white">Communications:</strong> Messages sent through our Direct Message system.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">2. How We Use Your Information</h2>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li>To provide, operate, and improve the Platform.</li>
              <li>To process diamond purchases and streamer payouts via Stripe.</li>
              <li>To send SMS notifications about payouts, password resets, and live alerts (only if you provide a phone number).</li>
              <li>To display public profile information such as username, avatar, and streamer level.</li>
              <li>To detect and prevent fraud, abuse, and violations of our Terms of Service.</li>
              <li>To send you account-related communications and product updates.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">3. Information Sharing</h2>
            <p className="text-muted-foreground mb-2">We do not sell your personal information. We share information only in these circumstances:</p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li><strong className="text-white">Stripe:</strong> To process payments and payouts. Subject to Stripe's Privacy Policy.</li>
              <li><strong className="text-white">Twilio:</strong> To send SMS notifications. Subject to Twilio's Privacy Policy.</li>
              <li><strong className="text-white">Agora:</strong> To power live video streaming. Subject to Agora's Privacy Policy.</li>
              <li><strong className="text-white">Legal requirements:</strong> If required by law, court order, or government authority.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">4. Data Retention</h2>
            <p className="text-muted-foreground">We retain your account data for as long as your account is active. You can request deletion of your account and associated data by contacting us at <a href="mailto:support@livecashempire.com" className="text-primary hover:underline">support@livecashempire.com</a>. Some data may be retained for legal and financial compliance purposes for up to 7 years.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">5. Cookies and Local Storage</h2>
            <p className="text-muted-foreground">We use browser local storage to keep you logged in (session token). We do not use third-party tracking cookies. Our live streaming provider (Agora) may use session-level cookies for connection management.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">6. Security</h2>
            <p className="text-muted-foreground">We use industry-standard security measures including password hashing, HTTPS encryption, and secure database connections. However, no method of transmission over the internet is 100% secure. You are responsible for keeping your login credentials confidential.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">7. Your Rights</h2>
            <p className="text-muted-foreground mb-2">Depending on your jurisdiction, you may have the right to:</p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li>Access the personal data we hold about you.</li>
              <li>Correct inaccurate data via Account Settings.</li>
              <li>Request deletion of your account and data.</li>
              <li>Object to or restrict certain types of processing.</li>
              <li>Port your data to another service.</li>
            </ul>
            <p className="text-muted-foreground mt-2">To exercise these rights, email <a href="mailto:support@livecashempire.com" className="text-primary hover:underline">support@livecashempire.com</a>.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">8. Children's Privacy</h2>
            <p className="text-muted-foreground">LiveCashEmpire is not intended for users under 18 years of age. We do not knowingly collect personal information from minors. If we discover a minor's account, we will terminate it and delete associated data.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">9. Changes to This Policy</h2>
            <p className="text-muted-foreground">We may update this Privacy Policy from time to time. We will notify you of significant changes via email or in-app notification. Continued use of the Platform after changes constitutes your acceptance of the updated policy.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white mb-3">10. Contact Us</h2>
            <p className="text-muted-foreground">For privacy-related questions or requests, contact our Privacy team at <a href="mailto:privacy@livecashempire.com" className="text-primary hover:underline">privacy@livecashempire.com</a>.</p>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t border-white/10 flex flex-wrap gap-4 text-xs text-muted-foreground">
          <Link href="/terms" className="hover:text-primary transition-colors">Terms of Service</Link>
          <Link href="/login" className="hover:text-primary transition-colors">Sign In</Link>
          <Link href="/signup" className="hover:text-primary transition-colors">Sign Up</Link>
        </div>
      </div>
    </div>
  );
}
