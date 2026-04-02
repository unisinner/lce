import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { setAuthTokenGetter } from "@workspace/api-client-react";
import NotFound from "@/pages/not-found";

import Login from "@/pages/login";
import Signup from "@/pages/signup";
import Dashboard from "@/pages/dashboard";
import LiveRoom from "@/pages/live";
import WatchPage from "@/pages/watch";
import Wallet from "@/pages/wallet";
import Leaderboard from "@/pages/leaderboard";
import Contract from "@/pages/contract";
import Agencies from "@/pages/agencies";
import AdminPanel from "@/pages/admin";
import DiamondStore from "@/pages/store";
import ExplorePage from "@/pages/explore";
import ProfilePage from "@/pages/profile";
import ReferralsPage from "@/pages/referrals";
import TournamentsPage from "@/pages/tournaments";
import MessagesPage from "@/pages/messages";
import SettingsPage from "@/pages/settings";
import SearchPage from "@/pages/search";
import ForgotPassword from "@/pages/forgot-password";
import ResetPassword from "@/pages/reset-password";
import TermsPage from "@/pages/terms";
import PrivacyPage from "@/pages/privacy";
import { AuthGuard } from "@/lib/auth";
import { Layout } from "@/components/layout";

setAuthTokenGetter(() => localStorage.getItem("lce_token"));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Login} />
      <Route path="/signup" component={Signup} />

      <Route path="/dashboard">
        <AuthGuard><Layout><Dashboard /></Layout></AuthGuard>
      </Route>
      <Route path="/live">
        <AuthGuard><Layout><LiveRoom /></Layout></AuthGuard>
      </Route>
      <Route path="/watch/:channelName">
        <AuthGuard><WatchPage /></AuthGuard>
      </Route>
      <Route path="/wallet">
        <AuthGuard><Layout><Wallet /></Layout></AuthGuard>
      </Route>
      <Route path="/leaderboard">
        <AuthGuard><Layout><Leaderboard /></Layout></AuthGuard>
      </Route>
      <Route path="/contract">
        <AuthGuard><Layout><Contract /></Layout></AuthGuard>
      </Route>
      <Route path="/agencies">
        <AuthGuard><Layout><Agencies /></Layout></AuthGuard>
      </Route>
      <Route path="/store">
        <AuthGuard><Layout><DiamondStore /></Layout></AuthGuard>
      </Route>
      <Route path="/admin">
        <AuthGuard><Layout><AdminPanel /></Layout></AuthGuard>
      </Route>
      <Route path="/explore">
        <AuthGuard><Layout><ExplorePage /></Layout></AuthGuard>
      </Route>
      <Route path="/profile/:username">
        <AuthGuard><Layout><ProfilePage /></Layout></AuthGuard>
      </Route>
      <Route path="/referrals">
        <AuthGuard><Layout><ReferralsPage /></Layout></AuthGuard>
      </Route>
      <Route path="/tournaments">
        <AuthGuard><Layout><TournamentsPage /></Layout></AuthGuard>
      </Route>
      <Route path="/messages">
        <AuthGuard><Layout><MessagesPage /></Layout></AuthGuard>
      </Route>
      <Route path="/settings">
        <AuthGuard><Layout><SettingsPage /></Layout></AuthGuard>
      </Route>
      <Route path="/search">
        <AuthGuard><Layout><SearchPage /></Layout></AuthGuard>
      </Route>
      <Route path="/login" component={Login} />
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      <Route path="/terms" component={TermsPage} />
      <Route path="/privacy" component={PrivacyPage} />

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <div className="dark min-h-[100dvh] bg-background text-foreground font-sans">
            <Router />
          </div>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
