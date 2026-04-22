import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import {
  useGetMe, useGetDashboardSummary, useSpinWheel, useGetTriviaQuestion,
  useAnswerTrivia, useGetCurrentJackpot, useEnterJackpot, useDrawJackpot, useRollDice,
  getGetMeQueryKey, getGetDashboardSummaryQueryKey, getGetCurrentJackpotQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useEffect, useRef, useState, useCallback } from "react";
import {
  Gem, Video, Activity, Dice1, RotateCw, Ticket, HelpCircle,
  Radio, MessageCircle, Users, Send, Gamepad2, Gift, Target, X,
  Sparkles, Wand2, Ban, ShieldOff, SwitchCamera
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import AgoraRTC, { type IAgoraRTCClient, type ILocalAudioTrack, type ILocalVideoTrack } from "agora-rtc-sdk-ng";
import { format } from "date-fns";

type ChatMsg = { id: number; userId: number; username: string; message: string; createdAt: string };
type GiftItem = { id: number; name: string; emoji: string; price: number; animationType: string; color: string };
type FlyingGift = { id: string; emoji: string; x: number; senderUsername: string; giftName: string };
type StreamGoal = { id: number; title: string; targetDiamonds: number; currentDiamonds: number; isActive: boolean };

const CHANNEL = "live_arena";

const FILTERS = [
  { id: "natural",  label: "Natural",  css: "none",                                                    color: "#64b5f6" },
  { id: "beauty",   label: "Beauty",   css: "brightness(1.12) contrast(0.9) saturate(1.1)",             color: "#f48fb1" },
  { id: "warm",     label: "Warm",     css: "sepia(0.28) saturate(1.35) brightness(1.06)",              color: "#ffb74d" },
  { id: "cool",     label: "Cool",     css: "hue-rotate(15deg) saturate(0.85) brightness(1.06)",        color: "#4fc3f7" },
  { id: "vintage",  label: "Vintage",  css: "sepia(0.5) contrast(1.12) brightness(0.93)",               color: "#bcaaa4" },
  { id: "neon",     label: "Neon",     css: "saturate(2) contrast(1.2) brightness(1.05)",               color: "#e040fb" },
  { id: "noir",     label: "Noir",     css: "grayscale(1) contrast(1.15) brightness(0.95)",             color: "#78909c" },
  { id: "drama",    label: "Drama",    css: "contrast(1.45) brightness(0.85) saturate(0.75)",           color: "#ef5350" },
  { id: "rosy",     label: "Rosy",     css: "hue-rotate(330deg) saturate(1.4) brightness(1.08)",        color: "#f06292" },
  { id: "golden",   label: "Golden",   css: "sepia(0.6) brightness(1.12) contrast(1.06) saturate(1.2)", color: "#ffd54f" },
  { id: "dream",    label: "Dream",    css: "brightness(1.15) saturate(1.3) blur(0.4px) contrast(0.92)", color: "#ce93d8" },
  { id: "fresh",    label: "Fresh",    css: "brightness(1.1) saturate(1.5) hue-rotate(350deg)",          color: "#80cbc4" },
];

const STICKERS = [
  { id: "none",      label: "Off",      display: "✕",  overlay: null },
  { id: "crown",     label: "Crown",    display: "👑",  overlay: { top: "4%",  left: "50%", transform: "translateX(-50%)", fontSize: "clamp(32px,8vw,56px)" } },
  { id: "catears",   label: "Cat",      display: "🐱",  overlay: null, multi: [
    { top: "2%", left: "22%", fontSize: "clamp(24px,5vw,40px)" },
    { top: "2%", left: "68%", fontSize: "clamp(24px,5vw,40px)", transform: "scaleX(-1)" },
  ]},
  { id: "sparkles",  label: "Stars",    display: "✨",  overlay: null, multi: [
    { top: "5%",  left: "5%",  fontSize: "clamp(18px,3vw,28px)" },
    { top: "5%",  right: "5%", fontSize: "clamp(18px,3vw,28px)" },
    { bottom: "12%", left: "5%",  fontSize: "clamp(14px,2.5vw,22px)" },
    { bottom: "12%", right: "5%", fontSize: "clamp(14px,2.5vw,22px)" },
  ]},
  { id: "hearts",    label: "Hearts",   display: "❤️",  overlay: null, multi: [
    { bottom: "12%", left: "8%",  fontSize: "clamp(18px,3vw,28px)" },
    { bottom: "12%", right: "8%", fontSize: "clamp(18px,3vw,28px)" },
    { top: "8%",  left: "10%", fontSize: "clamp(14px,2vw,20px)" },
    { top: "8%",  right: "10%", fontSize: "clamp(14px,2vw,20px)" },
  ]},
  { id: "flowers",   label: "Flowers",  display: "🌸",  overlay: null, multi: [
    { top: "3%",  left: "8%",  fontSize: "clamp(20px,4vw,32px)" },
    { top: "3%",  right: "8%", fontSize: "clamp(20px,4vw,32px)" },
    { bottom: "14%", left: "10%", fontSize: "clamp(16px,3vw,24px)" },
  ]},
  { id: "fire",      label: "Fire",     display: "🔥",  overlay: null, multi: [
    { bottom: "10%", left: "6%",  fontSize: "clamp(22px,4vw,36px)" },
    { bottom: "10%", right: "6%", fontSize: "clamp(22px,4vw,36px)" },
  ]},
  { id: "rainbow",   label: "Rainbow",  display: "🌈",  overlay: { bottom: "10%", left: "50%", transform: "translateX(-50%)", fontSize: "clamp(28px,6vw,48px)" } },
  { id: "sunglasses",label: "Shades",   display: "🕶️",  overlay: { top: "28%", left: "50%", transform: "translateX(-50%)", fontSize: "clamp(28px,6vw,48px)" } },
];

export default function LiveRoom() {
  const { userId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  // Camera / canvas
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rawVideoRef = useRef<HTMLVideoElement>(null);
  const rawStreamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number>(0);
  const filterRef = useRef<string>("none");

  const [isLive, setIsLive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [viewerCount, setViewerCount] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);

  const agoraClientRef = useRef<IAgoraRTCClient | null>(null);
  const videoTrackRef = useRef<ILocalVideoTrack | null>(null);
  const audioTrackRef = useRef<ILocalAudioTrack | null>(null);

  // Filters & stickers
  const [activeFilter, setActiveFilter] = useState("natural");
  const [activeSticker, setActiveSticker] = useState("none");
  const [showFilters, setShowFilters] = useState(false);
  const [showStickers, setShowStickers] = useState(false);

  // Chat
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [bannedUserIds, setBannedUserIds] = useState<Set<number>>(new Set());
  const [hoveredMsgId, setHoveredMsgId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"chat" | "games" | "gifts">("chat");
  const chatEndRef = useRef<HTMLDivElement>(null);

  const { data: user, refetch: refetchUser } = useGetMe();
  const { data: summary } = useGetDashboardSummary(userId || 0, { query: { enabled: !!userId } });

  // Gifts
  const [giftCatalog, setGiftCatalog] = useState<GiftItem[]>([]);
  const [flyingGifts, setFlyingGifts] = useState<FlyingGift[]>([]);
  const [lastGiftPoll, setLastGiftPoll] = useState(Date.now());
  const [sendingGift, setSendingGift] = useState<number | null>(null);

  // Stream goal
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("500");
  const [streamGoal, setStreamGoal] = useState<StreamGoal | null>(null);

  // Update filter ref whenever state changes (used inside animation loop)
  useEffect(() => {
    const f = FILTERS.find(f => f.id === activeFilter);
    filterRef.current = f?.css || "none";
  }, [activeFilter]);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [cameraAttempt, setCameraAttempt] = useState(0);

  // Start camera preview immediately on mount (and on retry / facing change)
  useEffect(() => {
    let cancelled = false;
    setCameraError(null);

    (async () => {
      // Pre-flight checks
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraError("Your browser does not support camera access. Try Chrome or Safari.");
        return;
      }
      if (typeof window !== "undefined" && window.location.protocol !== "https:" && window.location.hostname !== "localhost") {
        setCameraError("Camera requires HTTPS. Open this page over https:// to go live.");
        return;
      }

      // Stop any existing stream before requesting a new one
      rawStreamRef.current?.getTracks().forEach(t => t.stop());
      rawStreamRef.current = null;

      // Mobile-friendly constraints: use `ideal` so phones can downscale
      const constraints: MediaStreamConstraints = {
        video: {
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 },
          frameRate: { ideal: 30, max: 30 },
          facingMode: { ideal: facingMode },
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      };

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err: any) {
        // Retry with bare-minimum constraints (helps older Android browsers)
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        } catch (err2: any) {
          if (cancelled) return;
          const name = err2?.name || err?.name || "";
          let msg = "Could not access camera.";
          if (name === "NotAllowedError" || name === "PermissionDeniedError") {
            msg = "Camera permission denied. Tap the lock icon in the address bar and allow camera + mic.";
          } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
            msg = "No camera detected on this device.";
          } else if (name === "NotReadableError" || name === "TrackStartError") {
            msg = "Camera is already in use by another app. Close other apps and try again.";
          } else if (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError") {
            msg = "Camera doesn't support the requested resolution.";
          } else if (name === "NotSupportedError" || name === "SecurityError") {
            msg = "Camera blocked. Make sure you are on HTTPS and using a supported browser.";
          } else if (err2?.message) {
            msg = `Camera error: ${err2.message}`;
          }
          setCameraError(msg);
          return;
        }
      }

      if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
      rawStreamRef.current = stream;

      if (rawVideoRef.current) {
        const v = rawVideoRef.current;
        v.srcObject = stream;
        v.muted = true;
        v.setAttribute("playsinline", "true");
        v.setAttribute("webkit-playsinline", "true");
        try { await v.play(); } catch { /* iOS may need user gesture; the canvas loop still draws once metadata loads */ }
      }

      const canvas = canvasRef.current;
      if (!canvas) return;

      // Match canvas size to actual track resolution (mobile may be smaller)
      const settings = stream.getVideoTracks()[0]?.getSettings() || {};
      canvas.width = settings.width || 1280;
      canvas.height = settings.height || 720;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setCameraError("This browser cannot draw the camera filter pipeline.");
        return;
      }
      const render = () => {
        if (!rawVideoRef.current || rawVideoRef.current.readyState < 2) {
          animFrameRef.current = requestAnimationFrame(render);
          return;
        }
        ctx.filter = filterRef.current;
        ctx.drawImage(rawVideoRef.current, 0, 0, canvas.width, canvas.height);
        animFrameRef.current = requestAnimationFrame(render);
      };
      render();
      if (!cancelled) setCameraReady(true);
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(animFrameRef.current);
      rawStreamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, [facingMode, cameraAttempt]);

  const startStream = useCallback(async () => {
    if (!userId || !canvasRef.current) return;
    setIsStarting(true);
    try {
      const res = await fetch("/api/agora/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelName: CHANNEL, uid: userId }),
      });
      const { token, appId, channelName } = await res.json();

      const client = AgoraRTC.createClient({ mode: "live", codec: "vp8" });
      client.setClientRole("host");
      agoraClientRef.current = client;
      client.on("user-joined", () => setViewerCount(c => c + 1));
      client.on("user-left", () => setViewerCount(c => Math.max(0, c - 1)));

      // Canvas stream (filtered video) → custom Agora video track
      const canvasStream = canvasRef.current.captureStream(30);
      const customVideoTrack = AgoraRTC.createCustomVideoTrack({
        mediaStreamTrack: canvasStream.getVideoTracks()[0],
        frameRate: 30,
      });

      // Audio from original camera stream
      const audioSource = rawStreamRef.current?.getAudioTracks()[0];
      let audioTrack: ILocalAudioTrack;
      if (audioSource) {
        audioTrack = AgoraRTC.createCustomAudioTrack({ mediaStreamTrack: audioSource });
      } else {
        audioTrack = await AgoraRTC.createMicrophoneAudioTrack();
      }

      videoTrackRef.current = customVideoTrack;
      audioTrackRef.current = audioTrack;

      // Try joining with the backend-generated token first. If Agora rejects it
      // (e.g. App Certificate is disabled in the Agora console, or the stored
      // certificate value is malformed), fall back to tokenless mode (null).
      const tryJoin = async (useToken: string | null) => {
        await client.join(appId, channelName, useToken, userId);
      };
      try {
        await tryJoin(token);
      } catch (joinErr: any) {
        const msg: string = joinErr?.message ?? "";
        if (msg.includes("invalid token") || msg.includes("CAN_NOT_GET_GATEWAY_SERVER") || msg.includes("authorized failed")) {
          // Certificate is likely disabled in Agora console — retry without token
          await tryJoin(null);
        } else {
          throw joinErr;
        }
      }
      await client.publish([audioTrack, customVideoTrack]);

      fetch("/api/explore/go-live", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ streamerId: userId, channelName: CHANNEL, title: "Live Stream" }),
      }).catch(() => {});

      setIsLive(true);
      toast({ title: "You are LIVE! 🔴", description: "Viewers see your filtered feed.", className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" });
    } catch (err: any) {
      toast({ title: "Stream Error", description: err?.message || "Could not start stream", variant: "destructive" });
    } finally { setIsStarting(false); }
  }, [userId, toast]);

  const stopStream = useCallback(async () => {
    videoTrackRef.current?.stop(); videoTrackRef.current?.close();
    audioTrackRef.current?.stop(); audioTrackRef.current?.close();
    await agoraClientRef.current?.leave();
    agoraClientRef.current = null; videoTrackRef.current = null; audioTrackRef.current = null;
    if (userId) {
      fetch("/api/explore/end-stream", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ streamerId: userId }),
      }).catch(() => {});
    }
    setIsLive(false); setViewerCount(0);
    toast({ title: "Stream ended.", description: "You have gone offline." });
  }, [toast, userId]);

  useEffect(() => {
    return () => {
      videoTrackRef.current?.stop(); videoTrackRef.current?.close();
      audioTrackRef.current?.stop(); audioTrackRef.current?.close();
      agoraClientRef.current?.leave();
    };
  }, []);

  // Gift catalog + polling
  useEffect(() => { fetch("/api/gifts/catalog").then(r => r.json()).then(setGiftCatalog).catch(() => {}); }, []);

  const pollGifts = useCallback(async () => {
    try {
      const res = await fetch(`/api/gifts/stream/${CHANNEL}?since=${lastGiftPoll}`);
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
  }, [lastGiftPoll]);

  useEffect(() => { const iv = setInterval(pollGifts, 3000); return () => clearInterval(iv); }, [pollGifts]);

  // Stream goal
  const fetchGoal = useCallback(async () => {
    if (!userId) return;
    const res = await fetch(`/api/stream-goals/${userId}`);
    if (res.ok) setStreamGoal(await res.json());
  }, [userId]);
  useEffect(() => { fetchGoal(); }, [fetchGoal]);

  // Watchtime ping
  useEffect(() => {
    if (!userId || isLive) return;
    const iv = setInterval(async () => {
      try {
        await fetch("/api/watchtime/ping", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ viewerId: userId, streamerId: 1, channelName: CHANNEL }) });
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      } catch {}
    }, 5 * 60 * 1000);
    return () => clearInterval(iv);
  }, [userId, isLive, queryClient]);

  const fetchMessages = useCallback(async () => {
    try { const res = await fetch(`/api/chat/${CHANNEL}`); if (res.ok) setMessages(await res.json()); } catch {}
  }, []);
  useEffect(() => { fetchMessages(); const iv = setInterval(fetchMessages, 3000); return () => clearInterval(iv); }, [fetchMessages]);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const refreshBalance = () => {
    queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
    if (userId) queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey(userId) });
  };

  const sendMessage = async () => {
    if (!userId || !user || !chatInput.trim()) return;
    setIsSending(true);
    const text = chatInput.trim(); setChatInput("");
    try {
      await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channelName: CHANNEL, userId, username: user.username, message: text }) });
      fetchMessages();
    } catch { toast({ title: "Failed to send", variant: "destructive" }); }
    finally { setIsSending(false); }
  };

  const banUser = async (targetUserId: number, targetUsername: string) => {
    if (!userId || !isLive) return;
    try {
      await fetch("/api/chat-bans", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ streamerId: userId, bannedUserId: targetUserId, channelName: CHANNEL }),
      });
      setBannedUserIds(prev => new Set([...prev, targetUserId]));
      setMessages(prev => prev.filter(m => m.userId !== targetUserId));
      toast({ title: `@${targetUsername} banned`, description: "They can no longer send messages in your stream.", className: "bg-red-500/20 border-red-500 text-red-300" });
    } catch { toast({ title: "Ban failed", variant: "destructive" }); }
  };

  const unbanUser = async (targetUserId: number, targetUsername: string) => {
    if (!userId || !isLive) return;
    try {
      await fetch(`/api/chat-bans/${CHANNEL}/${targetUserId}`, { method: "DELETE" });
      setBannedUserIds(prev => { const s = new Set(prev); s.delete(targetUserId); return s; });
      toast({ title: `@${targetUsername} unbanned`, description: "They can chat again.", className: "bg-emerald-500/20 border-emerald-500 text-emerald-300" });
    } catch { toast({ title: "Unban failed", variant: "destructive" }); }
  };

  const sendGift = async (gift: GiftItem) => {
    if (!userId) return;
    setSendingGift(gift.id);
    try {
      const res = await fetch("/api/gifts/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senderId: userId, streamerId: userId, giftId: gift.id, quantity: 1, channelName: CHANNEL }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      refreshBalance(); fetchGoal();
      toast({ title: `${gift.emoji} ${gift.name} sent!`, description: `-${gift.price} 💎`, className: "bg-primary/20 border-primary text-primary" });
    } catch (err: any) { toast({ title: "Gift failed", description: err?.message, variant: "destructive" }); }
    finally { setSendingGift(null); }
  };

  const createGoal = async () => {
    if (!userId || !goalTitle || !goalTarget) return;
    const res = await fetch("/api/stream-goals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ streamerId: userId, title: goalTitle, targetDiamonds: parseInt(goalTarget), channelName: CHANNEL }) });
    if (res.ok) { fetchGoal(); setShowGoalModal(false); setGoalTitle(""); setGoalTarget("500"); toast({ title: "Goal set! 🎯" }); }
  };

  const cancelGoal = async () => { if (!userId) return; await fetch(`/api/stream-goals/${userId}`, { method: "DELETE" }); setStreamGoal(null); };

  // Games
  const spinMutation = useSpinWheel();
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinResult, setSpinResult] = useState<number | null>(null);
  const handleSpin = async () => {
    if (!userId) return; setIsSpinning(true); setSpinResult(null);
    try {
      const res = await spinMutation.mutateAsync({ data: { userId, cost: 10 } });
      setTimeout(() => { setIsSpinning(false); setSpinResult(res.prize); refreshBalance(); toast(res.prize > 0 ? { title: `Won ${res.prize} 💎!`, className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" } : { title: "No luck this time." }); }, 2000);
    } catch (err: any) { setIsSpinning(false); toast({ title: "Spin failed", description: err?.message, variant: "destructive" }); }
  };

  const { data: triviaQuestion, refetch: refetchTrivia } = useGetTriviaQuestion({ query: { enabled: false } });
  const answerMutation = useAnswerTrivia();
  const [triviaActive, setTriviaActive] = useState(false);
  const startTrivia = () => { refetchTrivia(); setTriviaActive(true); };
  const handleTriviaAnswer = async (answer: string) => {
    if (!userId || !triviaQuestion) return;
    try { const res = await answerMutation.mutateAsync({ data: { userId, questionId: triviaQuestion.id, answer } }); setTriviaActive(false); refreshBalance(); toast(res.correct ? { title: `Correct! +${res.reward} 💎`, className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" } : { title: "Wrong answer.", variant: "destructive" }); }
    catch (err: any) { toast({ title: "Error", description: err?.message, variant: "destructive" }); }
  };

  const { data: jackpot } = useGetCurrentJackpot();
  const enterJackpotMutation = useEnterJackpot();
  const drawJackpotMutation = useDrawJackpot();
  const handleEnterJackpot = async () => {
    if (!userId || !jackpot) return;
    try { await enterJackpotMutation.mutateAsync({ data: { userId, entryDiamonds: jackpot.entryDiamonds } }); refreshBalance(); queryClient.invalidateQueries({ queryKey: getGetCurrentJackpotQueryKey() }); toast({ title: `Entered jackpot for ${jackpot.entryDiamonds} 💎` }); }
    catch (err: any) { toast({ title: "Error", description: err?.message, variant: "destructive" }); }
  };
  const handleDrawJackpot = async () => {
    if (!jackpot) return;
    try { const res = await drawJackpotMutation.mutateAsync({ data: { jackpotId: jackpot.id } }); refreshBalance(); queryClient.invalidateQueries({ queryKey: getGetCurrentJackpotQueryKey() }); toast({ title: `${res.winnerUsername} won ${res.prize} 💎!`, className: "bg-secondary/20 border-secondary text-secondary" }); }
    catch (err: any) { toast({ title: "Error", description: err?.message, variant: "destructive" }); }
  };

  const rollMutation = useRollDice();
  const [diceBet, setDiceBet] = useState("10");
  const [diceGuess, setDiceGuess] = useState("1");
  const [isRolling, setIsRolling] = useState(false);
  const [rollResult, setRollResult] = useState<number | null>(null);
  const handleRollDice = async () => {
    if (!userId) return;
    const betNum = parseInt(diceBet), guessNum = parseInt(diceGuess);
    if (isNaN(betNum) || isNaN(guessNum) || betNum <= 0 || guessNum < 1 || guessNum > 6) { toast({ title: "Invalid input", variant: "destructive" }); return; }
    setIsRolling(true); setRollResult(null);
    try {
      const res = await rollMutation.mutateAsync({ data: { userId, bet: betNum, guess: guessNum } });
      setTimeout(() => { setIsRolling(false); setRollResult(res.rolled); refreshBalance(); toast(res.won ? { title: `Won! Rolled ${res.rolled}. +${res.reward} 💎`, className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" } : { title: `Rolled ${res.rolled}. Better luck next time.` }); }, 1500);
    } catch (err: any) { setIsRolling(false); toast({ title: "Roll failed", description: err?.message, variant: "destructive" }); }
  };

  const userColors = ["text-primary", "text-secondary", "text-accent", "text-chart-4", "text-emerald-400", "text-amber-400"];
  const getUserColor = (uid: number) => userColors[uid % userColors.length];
  const goalPct = streamGoal ? Math.min(100, Math.round((streamGoal.currentDiamonds / streamGoal.targetDiamonds) * 100)) : 0;
  const currentFilterObj = FILTERS.find(f => f.id === activeFilter)!;
  const currentStickerObj = STICKERS.find(s => s.id === activeSticker)!;

  // Build sticker overlay elements
  const stickerEls = (() => {
    if (activeSticker === "none") return null;
    const s = currentStickerObj;
    const positions = (s as any).multi || (s.overlay ? [s.overlay] : []);
    return positions.map((pos: any, i: number) => (
      <div key={i} className="absolute pointer-events-none select-none" style={{ ...pos, lineHeight: 1, zIndex: 25 }}>
        {s.display}
      </div>
    ));
  })();

  return (
    <div className="h-full flex flex-col gap-4">
      {/* Flying gift animations */}
      <div className="fixed inset-0 pointer-events-none z-50">
        {flyingGifts.map(fg => (
          <div key={fg.id} className="absolute bottom-20" style={{ left: `${fg.x}%`, animation: "giftFloat 3.5s ease-out forwards" }}>
            <div className="flex flex-col items-center gap-1">
              <span className="text-4xl" style={{ filter: "drop-shadow(0 0 8px gold)" }}>{fg.emoji}</span>
              <div className="bg-black/70 text-white text-xs px-2 py-0.5 rounded-full whitespace-nowrap">
                @{fg.senderUsername} sent {fg.giftName}
              </div>
            </div>
          </div>
        ))}
      </div>
      <style>{`@keyframes giftFloat { 0%{transform:translateY(0) scale(0.5);opacity:0} 15%{opacity:1;transform:translateY(-20px) scale(1.2)} 50%{opacity:1;transform:translateY(-120px) scale(1)} 100%{transform:translateY(-280px) scale(0.7);opacity:0} }`}</style>

      {/* Top Bar */}
      <div className="flex items-center justify-between glass-panel p-3 rounded-xl border-primary/20 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
          <h2 className="text-lg font-bold tracking-wider">LIVE ARENA</h2>
          {isLive && (
            <div className="flex items-center gap-1.5 bg-black/40 px-2.5 py-1 rounded-full border border-white/10">
              <Users className="w-3.5 h-3.5 text-primary" />
              <span className="text-sm font-medium text-primary">{viewerCount.toLocaleString()} watching</span>
            </div>
          )}
          {activeFilter !== "natural" && (
            <Badge className="text-xs font-bold" style={{ backgroundColor: currentFilterObj.color + "33", color: currentFilterObj.color, border: `1px solid ${currentFilterObj.color}66` }}>
              {currentFilterObj.label} Filter
            </Badge>
          )}
        </div>
        <div className="flex gap-5 items-center">
          <div className="flex flex-col items-end">
            <span className="text-xs text-muted-foreground uppercase tracking-widest">Balance</span>
            <div className="text-lg font-bold text-glow-primary flex items-center gap-1">{user?.diamonds?.toLocaleString() || 0} <Gem className="w-4 h-4 text-primary" /></div>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-xs text-muted-foreground uppercase tracking-widest">Tier</span>
            <div className="text-lg font-bold text-glow-secondary capitalize">{summary?.currentTier || "Bronze"}</div>
          </div>
        </div>
      </div>

      {/* Mobile-first: flex column on phone, side-by-side on desktop */}
      <div className="flex-1 flex flex-col lg:flex-row gap-4 overflow-hidden min-h-0">
        {/* Left: Video + Controls */}
        <div className="flex flex-col gap-3 lg:flex-1 overflow-hidden min-h-0">

          {/* Video Stage — takes ≥55% of viewport height on mobile, flex-1 on desktop */}
          <Card className="glass-panel border-primary/30 relative overflow-hidden flex flex-col"
            style={{ minHeight: "min(56vw, 340px)", flex: "1 1 0" }}>
            <div className="absolute inset-0 bg-black z-0 flex items-center justify-center p-4">
              {!cameraReady && !cameraError && (
                <div className="text-center text-muted-foreground">
                  <Video className="w-14 h-14 mx-auto mb-3 opacity-20 animate-pulse" />
                  <p className="text-sm">Requesting camera access…</p>
                  <p className="text-xs mt-1 opacity-60">Tap "Allow" when your browser asks.</p>
                </div>
              )}
              {!cameraReady && cameraError && (
                <div className="text-center text-white max-w-sm space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-full bg-red-500/20 border border-red-500/40 flex items-center justify-center">
                    <Video className="w-7 h-7 text-red-400" />
                  </div>
                  <p className="text-sm font-semibold text-red-300">Camera blocked</p>
                  <p className="text-xs text-white/70 leading-relaxed">{cameraError}</p>
                  <Button
                    onClick={() => setCameraAttempt(a => a + 1)}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-9 px-4"
                    data-testid="button-retry-camera"
                  >
                    Try Again
                  </Button>
                </div>
              )}
            </div>

            {/* Hidden raw video element */}
            <video ref={rawVideoRef} className="hidden" muted playsInline />

            {/* Canvas preview (filtered) — fills card */}
            <canvas
              ref={canvasRef}
              className={`absolute inset-0 w-full h-full object-cover z-10 transition-opacity duration-500 ${cameraReady ? "opacity-100" : "opacity-0"}`}
              style={{ transform: "scaleX(-1)" }}
            />

            {/* Sticker overlay */}
            {stickerEls && (
              <div className="absolute inset-0 z-20 pointer-events-none" style={{ transform: "scaleX(-1)" }}>
                {stickerEls}
              </div>
            )}

            {/* Stream Goal overlay */}
            {streamGoal && isLive && (
              <div className="absolute top-3 right-3 z-30 w-44">
                <div className="bg-black/70 backdrop-blur-md rounded-xl p-3 border border-white/10">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1 text-xs font-bold text-amber-400"><Target className="w-3 h-3" /> Goal</div>
                    <button onClick={cancelGoal}><X className="w-3 h-3 text-muted-foreground hover:text-white" /></button>
                  </div>
                  <p className="text-xs text-white mb-2 truncate">{streamGoal.title}</p>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden mb-1">
                    <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${goalPct}%` }} />
                  </div>
                  <p className="text-xs text-muted-foreground text-right">{streamGoal.currentDiamonds.toLocaleString()} / {streamGoal.targetDiamonds.toLocaleString()} 💎 ({goalPct}%)</p>
                </div>
              </div>
            )}

            {/* LIVE badge */}
            <div className="absolute top-3 left-3 z-30 flex gap-2">
              {isLive && (
                <>
                  <div className="bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10 flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-xs font-bold">LIVE</span>
                  </div>
                  <div className="bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-primary" />
                    <span className="text-xs font-medium text-primary">{viewerCount.toLocaleString()} viewers</span>
                  </div>
                </>
              )}
            </div>

            {/* ── Filter picker overlay (inside card, no layout shift) ── */}
            {showFilters && (
              <div className="absolute bottom-14 left-0 right-0 z-40 px-3 pb-2">
                <div className="bg-black/80 backdrop-blur-md rounded-2xl p-3 border border-white/10 shadow-xl">
                  <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wider">Camera Filters</p>
                  <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
                    {FILTERS.map(f => (
                      <button key={f.id} onClick={() => setActiveFilter(f.id)}
                        className={`flex flex-col items-center gap-1 shrink-0 transition-all ${activeFilter === f.id ? "scale-105" : "opacity-60 hover:opacity-90"}`}>
                        <div className="w-12 h-12 rounded-xl overflow-hidden border-2 transition-all"
                          style={{ borderColor: activeFilter === f.id ? f.color : "transparent", boxShadow: activeFilter === f.id ? `0 0 10px ${f.color}88` : "none" }}>
                          <div className="w-full h-full flex items-center justify-center text-xl"
                            style={{ background: `linear-gradient(135deg, ${f.color}33, ${f.color}11)`, filter: f.css !== "none" ? f.css : undefined }}>
                            😊
                          </div>
                        </div>
                        <span className="text-xs font-medium" style={{ color: activeFilter === f.id ? f.color : undefined }}>{f.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── Sticker picker overlay (inside card, no layout shift) ── */}
            {showStickers && (
              <div className="absolute bottom-14 left-0 right-0 z-40 px-3 pb-2">
                <div className="bg-black/80 backdrop-blur-md rounded-2xl p-3 border border-white/10 shadow-xl">
                  <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wider">AR Stickers</p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {STICKERS.map(s => (
                      <button key={s.id} onClick={() => setActiveSticker(s.id)}
                        className={`flex flex-col items-center gap-1 shrink-0 transition-all ${activeSticker === s.id ? "scale-105" : "opacity-60 hover:opacity-90"}`}>
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl border-2 transition-all ${activeSticker === s.id ? "border-primary bg-primary/10 shadow-[0_0_10px_rgba(0,180,255,0.4)]" : "border-white/10 bg-black/50"}`}>
                          {s.display}
                        </div>
                        <span className={`text-xs font-medium ${activeSticker === s.id ? "text-primary" : ""}`}>{s.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Bottom controls */}
            <div className="absolute bottom-3 left-0 right-0 z-30 flex items-center justify-center gap-2 flex-wrap px-3">
              <Button onClick={isLive ? stopStream : startStream} variant={isLive ? "destructive" : "default"}
                disabled={isStarting} size="sm"
                className={`rounded-full shadow-lg px-5 ${!isLive ? "bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_20px_rgba(0,180,255,0.5)]" : ""}`}
                data-testid="button-toggle-stream">
                <Radio className="w-3.5 h-3.5 mr-1.5" />
                {isStarting ? "Connecting..." : isLive ? "End Stream" : "Go Live"}
              </Button>
              {!isLive && !streamGoal && (
                <Button size="sm" variant="outline" className="rounded-full border-amber-500/50 text-amber-400 hover:bg-amber-500/10 px-4" onClick={() => setShowGoalModal(true)}>
                  <Target className="w-3.5 h-3.5 mr-1.5" /> Set Goal
                </Button>
              )}
              <Button size="sm" variant="outline"
                className={`rounded-full px-3 border-white/20 ${showFilters ? "bg-white/10 text-white" : "text-muted-foreground hover:text-white"}`}
                onClick={() => { setShowFilters(v => !v); setShowStickers(false); }}>
                <Wand2 className="w-3.5 h-3.5 mr-1.5" /> Filters
              </Button>
              <Button size="sm" variant="outline"
                className={`rounded-full px-3 border-white/20 ${showStickers ? "bg-white/10 text-white" : "text-muted-foreground hover:text-white"}`}
                onClick={() => { setShowStickers(v => !v); setShowFilters(false); }}>
                <Sparkles className="w-3.5 h-3.5 mr-1.5" /> Stickers
              </Button>
              <Button size="sm" variant="outline"
                className="rounded-full px-3 border-white/20 text-muted-foreground hover:text-white"
                onClick={() => { setFacingMode(m => m === "user" ? "environment" : "user"); setCameraReady(false); }}
                title="Switch front/back camera"
                data-testid="button-flip-camera">
                <SwitchCamera className="w-3.5 h-3.5 mr-1.5" /> Flip
              </Button>
            </div>
          </Card>

          {/* Stream goal (non-live) */}
          {streamGoal && !isLive && (
            <Card className="glass-panel border-amber-500/30 bg-amber-500/5 shrink-0">
              <CardContent className="py-3 px-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-amber-400" />
                    <span className="font-medium text-sm">{streamGoal.title}</span>
                    <Badge variant="outline" className="text-amber-400 border-amber-500/30 text-xs">{goalPct}%</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{streamGoal.currentDiamonds.toLocaleString()} / {streamGoal.targetDiamonds.toLocaleString()} 💎</span>
                    <button onClick={cancelGoal}><X className="w-3.5 h-3.5 text-muted-foreground hover:text-destructive" /></button>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${goalPct}%` }} />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Games Row */}
          <div className="grid grid-cols-2 gap-4 shrink-0">
            <Card className="glass-panel border-secondary/20 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-secondary/5 to-transparent pointer-events-none" />
              <CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm flex items-center gap-2"><RotateCw className="w-4 h-4 text-secondary" /> Diamond Wheel</CardTitle></CardHeader>
              <CardContent className="px-4 pb-4 flex flex-col items-center gap-3">
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <div className={`absolute inset-0 rounded-full border-4 border-dashed border-secondary/50 ${isSpinning ? "animate-spin" : ""}`} />
                  <div className={`w-10 h-10 rounded-full bg-secondary/20 flex items-center justify-center ${isSpinning ? "animate-pulse" : ""}`}>
                    <Gem className="w-5 h-5 text-secondary" />
                  </div>
                  {spinResult !== null && !isSpinning && <div className="absolute -top-3 -right-3 bg-emerald-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">+{spinResult}</div>}
                </div>
                <Button onClick={handleSpin} disabled={isSpinning || spinMutation.isPending} size="sm" className="w-full bg-secondary hover:bg-secondary/90 text-secondary-foreground text-xs" data-testid="button-spin-wheel">
                  Spin (10 <Gem className="w-3 h-3 ml-1" />)
                </Button>
              </CardContent>
            </Card>

            <Card className="glass-panel border-accent/20 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-accent/5 to-transparent pointer-events-none" />
              <CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm flex items-center gap-2"><Dice1 className="w-4 h-4 text-accent" /> High Roller</CardTitle></CardHeader>
              <CardContent className="px-4 pb-4 space-y-3">
                <div className="flex gap-2">
                  <div className="flex-1"><label className="text-xs text-muted-foreground mb-1 block">Bet</label><Input type="number" value={diceBet} onChange={e => setDiceBet(e.target.value)} className="bg-background/50 border-accent/30 h-7 text-xs" data-testid="input-dice-bet" /></div>
                  <div className="flex-1"><label className="text-xs text-muted-foreground mb-1 block">Guess (1-6)</label><Input type="number" min="1" max="6" value={diceGuess} onChange={e => setDiceGuess(e.target.value)} className="bg-background/50 border-accent/30 h-7 text-xs" data-testid="input-dice-guess" /></div>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-9 h-9 rounded-lg bg-accent/20 border border-accent/50 flex items-center justify-center text-base font-bold text-accent shrink-0 ${isRolling ? "animate-spin" : ""}`}>{rollResult !== null && !isRolling ? rollResult : "?"}</div>
                  <Button onClick={handleRollDice} disabled={isRolling || rollMutation.isPending} className="flex-1 bg-accent hover:bg-accent/90 text-accent-foreground text-xs h-9" data-testid="button-roll-dice">Roll</Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Right Sidebar — fixed width on desktop, min-height on mobile */}
        <div className="flex flex-col gap-0 overflow-hidden rounded-xl border border-white/10 glass-panel lg:w-80 lg:flex-none" style={{ minHeight: "320px" }}>
          <div className="flex shrink-0 border-b border-white/10">
            {[{ id: "chat", label: "Chat", icon: MessageCircle }, { id: "gifts", label: "Gifts", icon: Gift }, { id: "games", label: "Games", icon: Gamepad2 }].map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setActiveTab(id as any)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-medium transition-colors ${activeTab === id ? "text-primary border-b-2 border-primary bg-primary/5" : "text-muted-foreground hover:text-white"}`}>
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>

          {/* Chat */}
          {activeTab === "chat" && (
            <div className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground gap-2"><MessageCircle className="w-10 h-10 opacity-20" /><p className="text-xs">No messages yet. Be first!</p></div>
                ) : messages.map(msg => (
                  <div key={msg.id}
                    className="relative text-sm leading-snug group/msg rounded-lg px-1 py-0.5 hover:bg-white/5 transition-colors"
                    onMouseEnter={() => setHoveredMsgId(msg.id)}
                    onMouseLeave={() => setHoveredMsgId(null)}
                    data-testid={`chat-msg-${msg.id}`}>
                    <button onClick={() => setLocation(`/profile/${msg.username}`)} className={`font-bold mr-1.5 hover:underline cursor-pointer ${getUserColor(msg.userId)}`}>{msg.username}</button>
                    <span className="text-xs text-muted-foreground mr-1.5">{format(new Date(msg.createdAt), "h:mm a")}</span>
                    <span className="text-white/90 break-words">{msg.message}</span>
                    {isLive && msg.userId !== userId && hoveredMsgId === msg.id && (
                      <button
                        onClick={() => bannedUserIds.has(msg.userId) ? unbanUser(msg.userId, msg.username) : banUser(msg.userId, msg.username)}
                        title={bannedUserIds.has(msg.userId) ? `Unban @${msg.username}` : `Ban @${msg.username} from chat`}
                        className={`absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded transition-colors ${bannedUserIds.has(msg.userId) ? "text-emerald-400 hover:bg-emerald-500/20" : "text-red-400 hover:bg-red-500/20"}`}>
                        {bannedUserIds.has(msg.userId) ? <ShieldOff className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
              <div className="shrink-0 p-3 border-t border-white/10 flex gap-2">
                <Input placeholder="Say something..." value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), sendMessage())} maxLength={200}
                  className="bg-background/50 border-white/10 text-sm h-9 flex-1" data-testid="input-chat" />
                <Button onClick={sendMessage} disabled={isSending || !chatInput.trim()} size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground h-9 px-3 shrink-0" data-testid="button-send-chat"><Send className="w-4 h-4" /></Button>
              </div>
            </div>
          )}

          {/* Gifts */}
          {activeTab === "gifts" && (
            <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
              <p className="text-xs text-muted-foreground text-center pt-1">Send gifts to support the streamer 🎁</p>
              <div className="grid grid-cols-2 gap-2">
                {giftCatalog.map(gift => (
                  <button key={gift.id} onClick={() => sendGift(gift)}
                    disabled={sendingGift === gift.id || (user?.diamonds || 0) < gift.price}
                    className={`p-3 rounded-xl border transition-all text-center hover:scale-105 active:scale-95
                      ${(user?.diamonds || 0) < gift.price ? "border-white/5 bg-card/20 opacity-40 cursor-not-allowed" : "border-white/10 bg-card/40 hover:border-primary/40 cursor-pointer"}
                      ${sendingGift === gift.id ? "animate-pulse" : ""}`}>
                    <div className="text-2xl mb-1">{gift.emoji}</div>
                    <p className="text-xs font-medium truncate">{gift.name}</p>
                    <p className="text-xs text-primary flex items-center justify-center gap-0.5 mt-0.5"><Gem className="w-2.5 h-2.5" />{gift.price.toLocaleString()}</p>
                  </button>
                ))}
              </div>
              <div className="text-center text-xs text-muted-foreground pt-2 border-t border-white/10">Balance: <span className="text-primary font-bold">{user?.diamonds?.toLocaleString() || 0} 💎</span></div>
            </div>
          )}

          {/* Games */}
          {activeTab === "games" && (
            <div className="flex-1 overflow-y-auto p-3 space-y-4 min-h-0">
              <Card className="bg-black/40 border-chart-4/20">
                <CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm flex items-center gap-2 text-chart-4"><Ticket className="w-4 h-4" /> Mega Jackpot</CardTitle></CardHeader>
                <CardContent className="px-4 pb-4 space-y-3">
                  <div className="text-center py-3 rounded-lg bg-black/40 border border-white/5">
                    <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Current Pool</div>
                    <div className="text-2xl font-bold text-glow-primary flex justify-center items-center gap-1.5">{jackpot?.totalPool || 0} <Gem className="w-5 h-5 text-primary animate-pulse" /></div>
                    <div className="text-xs text-muted-foreground mt-1">{jackpot?.entrantCount || 0} entries</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" size="sm" className="border-chart-4 text-chart-4 hover:bg-chart-4/10 text-xs" onClick={handleEnterJackpot} disabled={enterJackpotMutation.isPending} data-testid="button-enter-jackpot">Enter ({jackpot?.entryDiamonds || 50})</Button>
                    <Button size="sm" className="bg-chart-4 hover:bg-chart-4/90 text-background text-xs" onClick={handleDrawJackpot} disabled={drawJackpotMutation.isPending} data-testid="button-draw-jackpot">Draw!</Button>
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-black/40 border-primary/20">
                <CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm flex items-center gap-2 text-primary"><HelpCircle className="w-4 h-4" /> Trivia</CardTitle></CardHeader>
                <CardContent className="px-4 pb-4 space-y-3">
                  {!triviaActive ? (
                    <Button onClick={startTrivia} size="sm" className="w-full bg-primary/20 hover:bg-primary/30 border border-primary/30 text-xs" data-testid="button-start-trivia">Start Trivia (+50 💎 if correct)</Button>
                  ) : triviaQuestion ? (
                    <div className="space-y-2">
                      <p className="text-xs font-medium">{triviaQuestion.question}</p>
                      {triviaQuestion.options.map((opt: string) => (
                        <Button key={opt} variant="outline" size="sm" className="w-full text-xs border-primary/20 hover:bg-primary/10 justify-start" onClick={() => handleTriviaAnswer(opt)}>{opt}</Button>
                      ))}
                    </div>
                  ) : <p className="text-xs text-muted-foreground text-center py-2">Loading question...</p>}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Goal creation modal */}
      {showGoalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <Card className="glass-panel border-amber-500/30 w-full max-w-sm mx-4">
            <CardHeader><CardTitle className="flex items-center gap-2 text-amber-400"><Target className="w-5 h-5" /> Set Stream Goal</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div><label className="text-xs text-muted-foreground mb-1.5 block">Goal Title</label><Input value={goalTitle} onChange={e => setGoalTitle(e.target.value)} placeholder="e.g. New Gaming Setup!" className="bg-background/50 border-amber-500/30" /></div>
              <div><label className="text-xs text-muted-foreground mb-1.5 block">Target Diamonds</label><Input type="number" value={goalTarget} onChange={e => setGoalTarget(e.target.value)} placeholder="500" className="bg-background/50 border-amber-500/30" /></div>
              <div className="flex gap-2">
                <Button onClick={createGoal} disabled={!goalTitle || !goalTarget} className="flex-1 bg-amber-500 hover:bg-amber-600 text-white">Set Goal</Button>
                <Button variant="ghost" onClick={() => setShowGoalModal(false)} className="flex-1">Cancel</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
