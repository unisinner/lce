import { useEffect, useRef, useState, useCallback } from "react";
import { useLocation, useParams } from "wouter";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft, Users, Gem, Send, Gift, MessageCircle, Radio,
  Gamepad2, Heart,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useGetMe } from "@workspace/api-client-react";
import AgoraRTC, { type IAgoraRTCClient, type IRemoteVideoTrack, type IRemoteAudioTrack } from "agora-rtc-sdk-ng";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { getGetMeQueryKey } from "@workspace/api-client-react";

type ChatMsg = { id: number; userId: number; username: string; message: string; createdAt: string };
type GiftItem = { id: number; name: string; emoji: string; price: number; animationType: string; color: string };
type FlyingGift = { id: string; emoji: string; x: number; senderUsername: string; giftName: string };

const USER_COLORS = ["text-blue-400","text-purple-400","text-pink-400","text-emerald-400","text-amber-400","text-cyan-400","text-rose-400","text-indigo-400"];
const getUserColor = (id: number) => USER_COLORS[id % USER_COLORS.length];

export default function WatchPage() {
  const params = useParams<{ channelName: string }>();
  const channelName = params.channelName;
  const [, setLocation] = useLocation();
  const { userId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: me } = useGetMe();

  const [streamInfo, setStreamInfo] = useState<{ streamerId: number; username: string; title: string; viewerCount: number; avatarUrl: string } | null>(null);
  const [joined, setJoined] = useState(false);
  const [connecting, setConnecting] = useState(true);

  const videoRef = useRef<HTMLDivElement>(null);
  const clientRef = useRef<IAgoraRTCClient | null>(null);

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [giftCatalog, setGiftCatalog] = useState<GiftItem[]>([]);
  const [sendingGift, setSendingGift] = useState<number | null>(null);
  const [flyingGifts, setFlyingGifts] = useState<FlyingGift[]>([]);
  const [lastGiftPoll, setLastGiftPoll] = useState(Date.now());
  const [activeTab, setActiveTab] = useState<"chat" | "gifts">("chat");
  const [liked, setLiked] = useState(false);

  // Fetch stream info
  const fetchStreamInfo = useCallback(async () => {
    try {
      const res = await fetch("/api/explore");
      if (!res.ok) return;
      const streams: any[] = await res.json();
      const found = streams.find(s => s.channelName === channelName);
      if (found) {
        setStreamInfo({ streamerId: found.streamerId, username: found.username, title: found.title, viewerCount: found.viewerCount, avatarUrl: found.avatarUrl });
      }
    } catch {}
  }, [channelName]);

  useEffect(() => {
    fetchStreamInfo();
    const iv = setInterval(fetchStreamInfo, 10000);
    return () => clearInterval(iv);
  }, [fetchStreamInfo]);

  // Connect to Agora as audience
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const tokenRes = await fetch("/api/agora/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channelName, uid: userId || 0 }),
        });
        const { token, appId } = await tokenRes.json();

        const client = AgoraRTC.createClient({ mode: "live", codec: "vp8" });
        client.setClientRole("audience");
        clientRef.current = client;

        client.on("user-published", async (user, mediaType) => {
          await client.subscribe(user, mediaType);
          if (mediaType === "video" && videoRef.current && !cancelled) {
            user.videoTrack?.play(videoRef.current);
          }
          if (mediaType === "audio") {
            user.audioTrack?.play();
          }
        });
        client.on("user-unpublished", (user, mediaType) => {
          if (mediaType === "video") user.videoTrack?.stop();
          if (mediaType === "audio") user.audioTrack?.stop();
        });

        const tryJoin = async (useToken: string | null) => {
          await client.join(appId, channelName, useToken, userId || 0);
        };
        try {
          await tryJoin(token);
        } catch (e: any) {
          const msg: string = e?.message ?? "";
          if (msg.includes("invalid token") || msg.includes("CAN_NOT_GET_GATEWAY_SERVER") || msg.includes("authorized failed")) {
            await tryJoin(null);
          } else {
            throw e;
          }
        }

        if (!cancelled) { setJoined(true); setConnecting(false); }
      } catch (err: any) {
        if (!cancelled) {
          setConnecting(false);
          toast({ title: "Could not connect", description: err?.message || "Stream may have ended", variant: "destructive" });
        }
      }
    })();
    return () => {
      cancelled = true;
      clientRef.current?.leave().catch(() => {});
      clientRef.current = null;
    };
  }, [channelName, userId, toast]);

  // Update viewer count
  useEffect(() => {
    if (!streamInfo?.streamerId || !joined) return;
    const count = (clientRef.current?.remoteUsers?.length ?? 0) + 1;
    fetch("/api/explore/viewer-count", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ streamerId: streamInfo.streamerId, count }),
    }).catch(() => {});
  }, [joined, streamInfo?.streamerId]);

  // Chat polling
  const fetchMessages = useCallback(async () => {
    try {
      const res = await fetch(`/api/chat/${channelName}`);
      if (res.ok) setMessages(await res.json());
    } catch {}
  }, [channelName]);
  useEffect(() => {
    fetchMessages();
    const iv = setInterval(fetchMessages, 3000);
    return () => clearInterval(iv);
  }, [fetchMessages]);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const sendMessage = async () => {
    if (!userId || !me || !chatInput.trim()) return;
    setIsSending(true);
    const text = chatInput.trim(); setChatInput("");
    try {
      await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelName, userId, username: me.username, message: text }),
      });
      fetchMessages();
    } catch { toast({ title: "Failed to send", variant: "destructive" }); }
    finally { setIsSending(false); }
  };

  // Gift catalog
  useEffect(() => {
    fetch("/api/gifts/catalog").then(r => r.json()).then(setGiftCatalog).catch(() => {});
  }, []);

  // Poll gifts
  const pollGifts = useCallback(async () => {
    try {
      const res = await fetch(`/api/gifts/stream/${channelName}?since=${lastGiftPoll}`);
      if (!res.ok) return;
      const newGifts = await res.json();
      if (newGifts.length > 0) {
        setLastGiftPoll(Date.now());
        newGifts.forEach((g: any, idx: number) => {
          setTimeout(() => {
            const fg: FlyingGift = { id: `${g.id}-${Date.now()}-${idx}`, emoji: g.giftEmoji, x: 10 + Math.random() * 70, senderUsername: g.senderUsername, giftName: g.giftName };
            setFlyingGifts(prev => [...prev, fg]);
            setTimeout(() => setFlyingGifts(prev => prev.filter(f => f.id !== fg.id)), 3500);
          }, idx * 400);
        });
      }
    } catch {}
  }, [lastGiftPoll, channelName]);
  useEffect(() => { const iv = setInterval(pollGifts, 3000); return () => clearInterval(iv); }, [pollGifts]);

  const sendGift = async (gift: GiftItem) => {
    if (!userId || !streamInfo?.streamerId || sendingGift) return;
    setSendingGift(gift.id);
    try {
      const res = await fetch("/api/gifts/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senderId: userId, streamerId: streamInfo.streamerId, giftId: gift.id, channelName }),
      });
      if (!res.ok) { const e = await res.json(); toast({ title: "Gift failed", description: e.error, variant: "destructive" }); return; }
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      toast({ title: `${gift.emoji} Sent!`, description: `You sent ${gift.name} to @${streamInfo.username}!`, className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" });
    } catch { toast({ title: "Gift failed", variant: "destructive" }); }
    finally { setSendingGift(null); }
  };

  const diamonds = me?.diamonds ?? 0;

  return (
    <div className="flex flex-col h-[100dvh] bg-background overflow-hidden">
      <style>{`@keyframes giftFloat { 0%{transform:translateY(0) scale(0.5);opacity:0} 15%{opacity:1;transform:translateY(-20px) scale(1.2)} 50%{opacity:1;transform:translateY(-120px) scale(1)} 100%{transform:translateY(-280px) scale(0.7);opacity:0} }`}</style>

      {/* Mobile-first: stack video on top, sidebar below */}
      <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">

        {/* === VIDEO PANEL === */}
        <div className="relative flex-shrink-0 h-[55vw] min-h-[260px] max-h-[65vh] lg:h-auto lg:max-h-none lg:flex-1 bg-black overflow-hidden">

          {/* Agora video container */}
          <div ref={videoRef} className="absolute inset-0 w-full h-full" />

          {/* Flying gifts */}
          {flyingGifts.map(fg => (
            <div key={fg.id} className="absolute bottom-16 z-30 pointer-events-none flex flex-col items-center gap-0.5"
              style={{ left: `${fg.x}%`, animation: "giftFloat 3.5s ease-out forwards" }}>
              <span className="text-4xl filter drop-shadow-lg">{fg.emoji}</span>
              <span className="text-xs font-bold bg-black/60 text-white px-2 py-0.5 rounded-full backdrop-blur-sm">
                @{fg.senderUsername} • {fg.giftName}
              </span>
            </div>
          ))}

          {/* Connecting overlay */}
          {connecting && (
            <div className="absolute inset-0 z-20 bg-black/80 flex flex-col items-center justify-center gap-3">
              <div className="w-12 h-12 rounded-full border-4 border-primary/30 border-t-primary animate-spin" />
              <p className="text-sm text-muted-foreground">Connecting to stream...</p>
            </div>
          )}

          {/* No video overlay (joined but no host yet) */}
          {joined && !connecting && (
            <div className="absolute inset-0 z-10 bg-gradient-to-b from-black/60 via-transparent to-black/80 pointer-events-none" />
          )}

          {/* Top bar overlay */}
          <div className="absolute top-0 left-0 right-0 z-30 flex items-center gap-2 px-3 pt-3 pb-2 bg-gradient-to-b from-black/70 to-transparent">
            <button onClick={() => setLocation("/explore")}
              className="w-8 h-8 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center hover:bg-black/80 transition-colors">
              <ArrowLeft className="w-4 h-4 text-white" />
            </button>
            <div className="flex-1 min-w-0">
              {streamInfo && (
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-xs font-bold overflow-hidden shrink-0">
                    {streamInfo.avatarUrl ? <img src={streamInfo.avatarUrl} alt="" className="w-full h-full object-cover" /> : streamInfo.username[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-white text-sm font-bold truncate">@{streamInfo.username}</p>
                    <p className="text-white/60 text-xs truncate">{streamInfo.title || "Live Stream"}</p>
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="bg-red-500/90 backdrop-blur-sm text-white text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> LIVE
              </div>
              <div className="bg-black/60 backdrop-blur-sm text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
                <Users className="w-3 h-3" /> {streamInfo?.viewerCount ?? 0}
              </div>
            </div>
          </div>

          {/* Bottom like + balance bar */}
          <div className="absolute bottom-0 left-0 right-0 z-30 px-3 py-2 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent">
            <button onClick={() => setLiked(l => !l)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${liked ? "bg-red-500/80 text-white scale-110" : "bg-black/50 text-white/70 hover:bg-red-500/30"}`}>
              <Heart className={`w-3.5 h-3.5 ${liked ? "fill-white" : ""}`} /> Like
            </button>
            <div className="flex items-center gap-1 bg-black/50 px-2.5 py-1 rounded-full text-xs text-primary font-bold">
              <Gem className="w-3 h-3" /> {diamonds.toLocaleString()}
            </div>
          </div>
        </div>

        {/* === SIDEBAR: Chat + Gifts === */}
        <div className="flex flex-col flex-1 min-h-0 lg:w-80 lg:flex-none lg:border-l border-white/10">

          {/* Tabs */}
          <div className="flex shrink-0 border-b border-white/10">
            {[{ id: "chat", label: "Chat", icon: MessageCircle }, { id: "gifts", label: "Gifts", icon: Gift }].map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setActiveTab(id as any)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors ${activeTab === id ? "text-primary border-b-2 border-primary bg-primary/5" : "text-muted-foreground hover:text-white"}`}>
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>

          {/* Chat */}
          {activeTab === "chat" && (
            <div className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="flex-1 overflow-y-auto p-3 space-y-1.5 min-h-0">
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground gap-2">
                    <MessageCircle className="w-8 h-8 opacity-20" />
                    <p className="text-xs">No messages yet. Say hello!</p>
                  </div>
                ) : messages.map(msg => (
                  <div key={msg.id} className="text-sm leading-snug rounded px-1 py-0.5">
                    <span className={`font-bold mr-1.5 text-xs ${getUserColor(msg.userId)}`}>{msg.username}</span>
                    <span className="text-white/80 break-words text-xs">{msg.message}</span>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
              <div className="shrink-0 p-2.5 border-t border-white/10 flex gap-2">
                <Input placeholder="Say something..." value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), sendMessage())}
                  maxLength={200} className="bg-background/50 border-white/10 text-xs h-8 flex-1" />
                <Button onClick={sendMessage} disabled={isSending || !chatInput.trim()} size="sm"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground h-8 px-2.5 shrink-0">
                  <Send className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}

          {/* Gifts */}
          {activeTab === "gifts" && (
            <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
              <p className="text-xs text-muted-foreground text-center pt-1">Support <span className="text-primary font-bold">@{streamInfo?.username}</span> with a gift 🎁</p>
              <div className="grid grid-cols-3 gap-2">
                {giftCatalog.map(gift => (
                  <button key={gift.id} onClick={() => sendGift(gift)}
                    disabled={sendingGift === gift.id || diamonds < gift.price}
                    className={`p-2 rounded-xl border transition-all text-center hover:scale-105 active:scale-95
                      ${diamonds < gift.price ? "border-white/5 bg-card/20 opacity-40 cursor-not-allowed" : "border-white/10 bg-card/40 hover:border-primary/40 cursor-pointer"}
                      ${sendingGift === gift.id ? "animate-pulse" : ""}`}>
                    <div className="text-2xl mb-0.5">{gift.emoji}</div>
                    <p className="text-xs font-medium truncate leading-tight">{gift.name}</p>
                    <p className="text-xs text-primary flex items-center justify-center gap-0.5 mt-0.5">
                      <Gem className="w-2.5 h-2.5" />{gift.price.toLocaleString()}
                    </p>
                  </button>
                ))}
              </div>
              <div className="text-center text-xs text-muted-foreground pt-1 border-t border-white/10">
                Your balance: <span className="text-primary font-bold">{diamonds.toLocaleString()} 💎</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
