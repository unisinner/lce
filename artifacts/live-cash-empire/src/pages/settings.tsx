import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Settings, Lock, User, Phone, Mail, Shield, Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function SettingsPage() {
  const { userId } = useAuth();
  const { data: user, refetch } = useGetMe();
  const { toast } = useToast();

  // Profile settings
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Password change
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showPasses, setShowPasses] = useState(false);
  const [changingPass, setChangingPass] = useState(false);

  const saveProfile = async () => {
    if (!userId) return;
    setSavingProfile(true);
    try {
      const res = await fetch(`/api/auth/settings/${userId}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(email.trim() && { email: email.trim() }),
          ...(phone.trim() && { phone: phone.trim() }),
          ...(bio.trim() !== undefined && { bio: bio.trim() }),
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      toast({ title: "Profile updated!", description: "Your account details have been saved.", className: "bg-emerald-500/20 border-emerald-500 text-emerald-300" });
      refetch();
      setEmail(""); setPhone(""); setBio("");
    } catch {
      toast({ title: "Error", description: "Could not save changes.", variant: "destructive" });
    } finally { setSavingProfile(false); }
  };

  const changePassword = async () => {
    if (!userId) return;
    if (!currentPass || !newPass || newPass.length < 6) {
      toast({ title: "Invalid input", description: "New password must be at least 6 characters.", variant: "destructive" }); return;
    }
    if (newPass !== confirmPass) {
      toast({ title: "Passwords don't match", variant: "destructive" }); return;
    }
    setChangingPass(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST", headers: { "Content-Type": "application/json", "x-user-id": String(userId) },
        body: JSON.stringify({ currentPassword: currentPass, newPassword: newPass }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast({ title: "Password changed!", description: "Your password has been updated.", className: "bg-emerald-500/20 border-emerald-500 text-emerald-300" });
      setCurrentPass(""); setNewPass(""); setConfirmPass("");
    } catch (err: any) {
      toast({ title: "Failed", description: err?.message, variant: "destructive" });
    } finally { setChangingPass(false); }
  };

  const roleColor: Record<string, string> = {
    admin: "bg-red-500/20 text-red-400 border-red-500/30",
    agency_owner: "bg-amber-500/20 text-amber-400 border-amber-500/30",
    user: "bg-primary/10 text-primary border-primary/20",
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center border border-primary/30">
          <Settings className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-glow-primary">Account Settings</h1>
          <p className="text-sm text-muted-foreground">Manage your account details and security</p>
        </div>
      </div>

      {/* Account overview */}
      {user && (
        <Card className="glass-panel border-white/10">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center font-bold text-xl overflow-hidden">
                {(user as any).avatarUrl ? <img src={(user as any).avatarUrl} alt="" className="w-full h-full object-cover" /> : user.username?.[0]?.toUpperCase()}
              </div>
              <div className="flex-1">
                <p className="font-bold text-lg">@{user.username}</p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge className={`text-xs border ${roleColor[(user as any).role || "user"] || roleColor.user}`}>
                    <Shield className="w-3 h-3 mr-1" />{(user as any).role || "user"}
                  </Badge>
                  {(user as any).email && <span className="text-xs text-muted-foreground">{(user as any).email}</span>}
                  {(user as any).phone && <span className="text-xs text-muted-foreground">{(user as any).phone}</span>}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="profile">
        <TabsList className="bg-card/50 border border-white/10">
          <TabsTrigger value="profile" className="gap-2"><User className="w-3.5 h-3.5" />Profile</TabsTrigger>
          <TabsTrigger value="security" className="gap-2"><Lock className="w-3.5 h-3.5" />Security</TabsTrigger>
        </TabsList>

        {/* Profile tab */}
        <TabsContent value="profile" className="mt-4">
          <Card className="glass-panel border-white/10">
            <CardHeader>
              <CardTitle className="text-lg">Profile Information</CardTitle>
              <CardDescription>Update your email, phone number, and bio. Leave blank to keep current value.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-muted-foreground" />Email Address</Label>
                <Input placeholder={(user as any)?.email || "Add your email"} value={email} onChange={e => setEmail(e.target.value)}
                  className="bg-background/50 border-border focus:border-primary/50" type="email" />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-muted-foreground" />Phone Number</Label>
                <Input placeholder={(user as any)?.phone || "+1 (555) 000-0000 — for SMS alerts"} value={phone}
                  onChange={e => setPhone(e.target.value)} className="bg-background/50 border-border focus:border-primary/50" type="tel" />
                <p className="text-xs text-muted-foreground">Used for password recovery and payout notifications</p>
              </div>
              <div className="space-y-2">
                <Label>Bio</Label>
                <Input placeholder={(user as any)?.bio || "Tell the world about yourself..."} value={bio}
                  onChange={e => setBio(e.target.value)} className="bg-background/50 border-border focus:border-primary/50" />
              </div>
              <Button onClick={saveProfile} disabled={savingProfile || (!email.trim() && !phone.trim() && !bio.trim())}
                className="w-full bg-primary hover:bg-primary/90 font-bold h-11">
                {savingProfile ? "Saving..." : "Save Changes"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security tab */}
        <TabsContent value="security" className="mt-4">
          <Card className="glass-panel border-white/10">
            <CardHeader>
              <CardTitle className="text-lg">Change Password</CardTitle>
              <CardDescription>Enter your current password then choose a new one.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label>Current Password</Label>
                <div className="relative">
                  <Input type={showPasses ? "text" : "password"} placeholder="Your current password" value={currentPass}
                    onChange={e => setCurrentPass(e.target.value)} className="bg-background/50 border-border focus:border-primary/50 pr-10" />
                  <button type="button" onClick={() => setShowPasses(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white">
                    {showPasses ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <Label>New Password</Label>
                <Input type={showPasses ? "text" : "password"} placeholder="Min 6 characters" value={newPass}
                  onChange={e => setNewPass(e.target.value)} className="bg-background/50 border-border focus:border-primary/50" />
              </div>
              <div className="space-y-2">
                <Label>Confirm New Password</Label>
                <Input type="password" placeholder="Repeat new password" value={confirmPass}
                  onChange={e => setConfirmPass(e.target.value)}
                  className={`bg-background/50 border-border focus:border-primary/50 ${confirmPass && newPass !== confirmPass ? "border-destructive" : ""}`} />
                {confirmPass && newPass !== confirmPass && <p className="text-xs text-destructive">Passwords don't match</p>}
                {confirmPass && newPass === confirmPass && confirmPass.length >= 6 && (
                  <p className="text-xs text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Passwords match</p>
                )}
              </div>
              <Button onClick={changePassword} disabled={changingPass || !currentPass || !newPass || !confirmPass}
                className="w-full bg-primary hover:bg-primary/90 font-bold h-11">
                {changingPass ? "Changing..." : "Change Password"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
