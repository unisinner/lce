import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { useGetMe } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Gem, Crown, Trophy, Flame, Users, Gift, Star, Edit3, Check, X } from "lucide-react";

interface ProfileData {
  id: number;
  username: string;
  bio: string;
  avatarUrl: string;
  diamonds: number;
  totalDiamondsEarned: number;
  level: { label: string; emoji: string; color: string };
  levelProgress: number;
  nextLevelThreshold: number;
  currentStreak: number;
  role: string;
  agency: { id: number; name: string; logoUrl: string } | null;
  recentGifts: any[];
  topFans: any[];
}

const LEVEL_EMOJIS: Record<string, string> = {
  Legend: "🔮", Crown: "👑", Diamond: "💎", Platinum: "⚡", Gold: "⭐", Silver: "🌙", Bronze: "🔥",
};

export default function ProfilePage() {
  const [, params] = useRoute("/profile/:username");
  const username = params?.username;
  const { userId } = useAuth();
  const { data: me } = useGetMe();
  const { toast } = useToast();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingBio, setEditingBio] = useState(false);
  const [bioInput, setBioInput] = useState("");

  const isOwnProfile = me?.username === username;

  useEffect(() => {
    if (!username) return;
    setLoading(true);
    fetch(`/api/profile/${username}`)
      .then(r => r.json())
      .then(d => { setProfile(d); setBioInput(d.bio || ""); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [username]);

  const saveBio = async () => {
    if (!userId) return;
    await fetch(`/api/profile/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bio: bioInput }),
    });
    setProfile(p => p ? { ...p, bio: bioInput } : p);
    setEditingBio(false);
    toast({ title: "Bio updated!" });
  };

  if (loading) return (
    <div className="max-w-3xl mx-auto space-y-6 animate-pulse">
      <div className="h-40 rounded-2xl bg-card/30 border border-white/5" />
      <div className="h-32 rounded-2xl bg-card/30 border border-white/5" />
    </div>
  );

  if (!profile) return (
    <div className="text-center py-24 text-muted-foreground">
      <p className="text-xl font-medium">@{username} not found</p>
    </div>
  );

  const levelColor = profile.level.color;
  const levelEmoji = LEVEL_EMOJIS[profile.level.label] || "🔥";

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-500">
      {/* Header Card */}
      <Card className="glass-panel border-white/10 overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-primary/30 via-secondary/20 to-accent/20 relative">
          <div className="absolute inset-0 opacity-10 text-8xl flex items-center justify-center select-none pointer-events-none">
            {levelEmoji}
          </div>
        </div>
        <CardContent className="px-6 pb-6">
          <div className="flex items-end gap-4 -mt-10">
            <div className="w-20 h-20 rounded-2xl border-4 border-background bg-primary/20 flex items-center justify-center text-3xl font-bold shadow-xl">
              {profile.avatarUrl ? (
                <img src={profile.avatarUrl} alt={profile.username} className="w-full h-full rounded-xl object-cover" />
              ) : (
                profile.username[0]?.toUpperCase()
              )}
            </div>
            <div className="flex-1 pb-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold">@{profile.username}</h1>
                <Badge style={{ backgroundColor: levelColor + "22", color: levelColor, borderColor: levelColor + "55" }}
                  className="font-bold text-sm">
                  {levelEmoji} {profile.level.label}
                </Badge>
                {profile.role === "admin" && <Badge variant="destructive" className="text-xs">Admin</Badge>}
                {profile.agency && (
                  <Badge variant="outline" className="text-xs border-secondary/50 text-secondary">
                    <Crown className="w-3 h-3 mr-1" />{profile.agency.name}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Level progress bar */}
          <div className="mt-4 space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{profile.level.label}</span>
              <span>{profile.totalDiamondsEarned.toLocaleString()} / {profile.nextLevelThreshold.toLocaleString()} 💎</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${profile.levelProgress}%`, backgroundColor: levelColor }}
              />
            </div>
          </div>

          {/* Bio */}
          <div className="mt-4">
            {editingBio ? (
              <div className="space-y-2">
                <Textarea value={bioInput} onChange={e => setBioInput(e.target.value)}
                  placeholder="Tell your fans about yourself..." maxLength={200}
                  className="bg-background/50 border-white/10 text-sm resize-none" rows={3} />
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveBio} className="bg-emerald-500 hover:bg-emerald-600 text-white gap-1">
                    <Check className="w-3 h-3" /> Save
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingBio(false)} className="gap-1">
                    <X className="w-3 h-3" /> Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2">
                <p className="text-sm text-muted-foreground flex-1">{profile.bio || (isOwnProfile ? "Add a bio to let fans know who you are..." : "No bio yet.")}</p>
                {isOwnProfile && (
                  <Button size="icon" variant="ghost" className="w-6 h-6 shrink-0" onClick={() => setEditingBio(true)}>
                    <Edit3 className="w-3 h-3" />
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="glass-panel border-primary/20">
          <CardContent className="pt-5 pb-5 text-center">
            <Gem className="w-6 h-6 text-primary mx-auto mb-2" />
            <p className="text-xl font-bold">{profile.diamonds.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Current Balance</p>
          </CardContent>
        </Card>
        <Card className="glass-panel border-secondary/20">
          <CardContent className="pt-5 pb-5 text-center">
            <Trophy className="w-6 h-6 text-secondary mx-auto mb-2" />
            <p className="text-xl font-bold">{profile.totalDiamondsEarned.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Total Earned</p>
          </CardContent>
        </Card>
        <Card className="glass-panel border-amber-500/20">
          <CardContent className="pt-5 pb-5 text-center">
            <Flame className="w-6 h-6 text-amber-400 mx-auto mb-2" />
            <p className="text-xl font-bold">{profile.currentStreak}</p>
            <p className="text-xs text-muted-foreground">Day Streak 🔥</p>
          </CardContent>
        </Card>
      </div>

      {/* Top Fans */}
      {profile.topFans.length > 0 && (
        <Card className="glass-panel border-white/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Star className="w-5 h-5 text-amber-400" />
              Top Fans
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {profile.topFans.map((fan, i) => {
              const tierColors: Record<string, string> = { gold: "#ffd700", silver: "#e0e0e0", bronze: "#cd7f32" };
              const tierEmojis: Record<string, string> = { gold: "🥇", silver: "🥈", bronze: "🥉" };
              return (
                <div key={fan.id} className="flex items-center justify-between p-3 rounded-lg bg-card/50 border border-white/5">
                  <div className="flex items-center gap-3">
                    <span className="text-lg">{tierEmojis[fan.tier] || "🏅"}</span>
                    <div>
                      <p className="font-medium text-sm">@{fan.fanUsername}</p>
                      <Badge style={{ backgroundColor: tierColors[fan.tier] + "22", color: tierColors[fan.tier], borderColor: tierColors[fan.tier] + "55" }}
                        className="text-xs capitalize">{fan.tier}</Badge>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-primary text-sm flex items-center gap-1">
                      <Gift className="w-3 h-3" /> {fan.totalGifted.toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground">total gifted</p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Recent Gifts Received */}
      {profile.recentGifts.length > 0 && (
        <Card className="glass-panel border-white/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Gift className="w-5 h-5 text-primary" />
              Recent Gifts Received
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {profile.recentGifts.map(g => (
                <div key={g.id} className="flex items-center gap-2 bg-card/50 border border-white/5 px-3 py-2 rounded-xl">
                  <span className="text-xl">{g.giftEmoji}</span>
                  <div>
                    <p className="text-xs font-medium">{g.giftName} ×{g.quantity}</p>
                    <p className="text-xs text-muted-foreground">from @{g.senderUsername}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
