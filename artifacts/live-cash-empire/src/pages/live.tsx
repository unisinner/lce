import { useAuth } from "@/lib/auth";
import {
  useGetMe,
  useGetDashboardSummary,
  useSpinWheel,
  useGetTriviaQuestion,
  useAnswerTrivia,
  useGetCurrentJackpot,
  useEnterJackpot,
  useDrawJackpot,
  useRollDice,
  getGetMeQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetCurrentJackpotQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEffect, useRef, useState, useCallback } from "react";
import {
  Gem, Video, Activity, Dice1, RotateCw, Ticket, HelpCircle,
  Radio, MessageCircle, Users, Send, Gamepad2
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import AgoraRTC, { type IAgoraRTCClient, type ICameraVideoTrack, type IMicrophoneAudioTrack } from "agora-rtc-sdk-ng";
import { format } from "date-fns";

type ChatMsg = { id: number; userId: number; username: string; message: string; createdAt: string };

const CHANNEL = "live_arena";

export default function LiveRoom() {
  const { userId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // — Agora state —
  const videoRef = useRef<HTMLDivElement>(null);
  const [isLive, setIsLive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [viewerCount, setViewerCount] = useState(0);
  const agoraClientRef = useRef<IAgoraRTCClient | null>(null);
  const videoTrackRef = useRef<ICameraVideoTrack | null>(null);
  const audioTrackRef = useRef<IMicrophoneAudioTrack | null>(null);

  // — Chat state —
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [activeTab, setActiveTab] = useState<"chat" | "games">("chat");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // — User data —
  const { data: user } = useGetMe();
  const { data: summary } = useGetDashboardSummary(userId || 0, { query: { enabled: !!userId } });

  // — Agora stream start/stop —
  const startStream = useCallback(async () => {
    if (!userId) return;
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

      const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
      audioTrackRef.current = audioTrack;
      videoTrackRef.current = videoTrack;

      if (videoRef.current) videoTrack.play(videoRef.current);

      await client.join(appId, channelName, token, userId);
      await client.publish([audioTrack, videoTrack]);

      setIsLive(true);
      toast({ title: "You are LIVE!", description: "Broadcasting to the arena.", className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" });
    } catch (err: any) {
      toast({ title: "Stream Error", description: err?.message || "Could not start stream", variant: "destructive" });
    } finally {
      setIsStarting(false);
    }
  }, [userId, toast]);

  const stopStream = useCallback(async () => {
    videoTrackRef.current?.stop();
    videoTrackRef.current?.close();
    audioTrackRef.current?.stop();
    audioTrackRef.current?.close();
    await agoraClientRef.current?.leave();
    agoraClientRef.current = null;
    videoTrackRef.current = null;
    audioTrackRef.current = null;
    setIsLive(false);
    setViewerCount(0);
    toast({ title: "Stream ended", description: "You have gone offline." });
  }, [toast]);

  useEffect(() => {
    return () => {
      videoTrackRef.current?.stop();
      videoTrackRef.current?.close();
      audioTrackRef.current?.stop();
      audioTrackRef.current?.close();
      agoraClientRef.current?.leave();
    };
  }, []);

  // — Chat polling (every 3s) —
  const fetchMessages = useCallback(async () => {
    try {
      const res = await fetch(`/api/chat/${CHANNEL}`);
      if (res.ok) setMessages(await res.json());
    } catch {}
  }, []);

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 3000);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    if (!userId || !user || !chatInput.trim()) return;
    setIsSending(true);
    const text = chatInput.trim();
    setChatInput("");
    try {
      await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelName: CHANNEL, userId, username: user.username, message: text }),
      });
      fetchMessages();
    } catch {
      toast({ title: "Failed to send", description: "Message could not be sent.", variant: "destructive" });
    } finally {
      setIsSending(false);
    }
  };

  const handleChatKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  // — Balance refresh —
  const refreshBalance = () => {
    queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
    if (userId) queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey(userId) });
  };

  // — Spin Wheel —
  const spinMutation = useSpinWheel();
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinResult, setSpinResult] = useState<number | null>(null);

  const handleSpin = async () => {
    if (!userId) return;
    setIsSpinning(true); setSpinResult(null);
    try {
      const res = await spinMutation.mutateAsync({ data: { userId, cost: 10 } });
      setTimeout(() => {
        setIsSpinning(false); setSpinResult(res.prize); refreshBalance();
        toast(res.prize > 0
          ? { title: "Winner!", description: `You won ${res.prize} diamonds!`, className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" }
          : { title: "No luck", description: "Better luck next spin." });
      }, 2000);
    } catch (err: any) {
      setIsSpinning(false);
      toast({ title: "Spin failed", description: err?.message || "Not enough diamonds?", variant: "destructive" });
    }
  };

  // — Trivia —
  const { data: triviaQuestion, refetch: refetchTrivia } = useGetTriviaQuestion({ query: { enabled: false } });
  const answerMutation = useAnswerTrivia();
  const [triviaActive, setTriviaActive] = useState(false);

  const startTrivia = () => { refetchTrivia(); setTriviaActive(true); };

  const handleTriviaAnswer = async (answer: string) => {
    if (!userId || !triviaQuestion) return;
    try {
      const res = await answerMutation.mutateAsync({ data: { userId, questionId: triviaQuestion.id, answer } });
      setTriviaActive(false); refreshBalance();
      toast(res.correct
        ? { title: "Correct!", description: `You earned ${res.reward} diamonds!`, className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" }
        : { title: "Wrong!", description: "That's incorrect.", variant: "destructive" });
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    }
  };

  // — Jackpot —
  const { data: jackpot } = useGetCurrentJackpot();
  const enterJackpotMutation = useEnterJackpot();
  const drawJackpotMutation = useDrawJackpot();

  const handleEnterJackpot = async () => {
    if (!userId || !jackpot) return;
    try {
      await enterJackpotMutation.mutateAsync({ data: { userId, entryDiamonds: jackpot.entryDiamonds } });
      refreshBalance();
      queryClient.invalidateQueries({ queryKey: getGetCurrentJackpotQueryKey() });
      toast({ title: "Entered!", description: `You entered the jackpot for ${jackpot.entryDiamonds} 💎` });
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    }
  };

  const handleDrawJackpot = async () => {
    if (!jackpot) return;
    try {
      const res = await drawJackpotMutation.mutateAsync({ data: { jackpotId: jackpot.id } });
      refreshBalance();
      queryClient.invalidateQueries({ queryKey: getGetCurrentJackpotQueryKey() });
      toast({ title: "Jackpot Drawn!", description: `${res.winnerUsername} won ${res.prize} diamonds!`, className: "bg-secondary/20 border-secondary text-secondary" });
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" });
    }
  };

  // — Dice —
  const rollMutation = useRollDice();
  const [diceBet, setDiceBet] = useState("10");
  const [diceGuess, setDiceGuess] = useState("1");
  const [isRolling, setIsRolling] = useState(false);
  const [rollResult, setRollResult] = useState<number | null>(null);

  const handleRollDice = async () => {
    if (!userId) return;
    const betNum = parseInt(diceBet, 10);
    const guessNum = parseInt(diceGuess, 10);
    if (isNaN(betNum) || isNaN(guessNum) || betNum <= 0 || guessNum < 1 || guessNum > 6) {
      toast({ title: "Invalid Input", description: "Check your bet and guess.", variant: "destructive" });
      return;
    }
    setIsRolling(true); setRollResult(null);
    try {
      const res = await rollMutation.mutateAsync({ data: { userId, bet: betNum, guess: guessNum } });
      setTimeout(() => {
        setIsRolling(false); setRollResult(res.rolled); refreshBalance();
        toast(res.won
          ? { title: "You Won!", description: `Rolled ${res.rolled}. Won ${res.reward} diamonds!`, className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" }
          : { title: "You Lost", description: `Rolled ${res.rolled}. Better luck next time.` });
      }, 1500);
    } catch (err: any) {
      setIsRolling(false);
      toast({ title: "Roll failed", description: err?.message, variant: "destructive" });
    }
  };

  const userColors = ["text-primary", "text-secondary", "text-accent", "text-chart-4", "text-emerald-400", "text-amber-400"];
  const getUserColor = (uid: number) => userColors[uid % userColors.length];

  return (
    <div className="h-full flex flex-col gap-4">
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
        </div>
        <div className="flex gap-5 items-center">
          <div className="flex flex-col items-end">
            <span className="text-xs text-muted-foreground uppercase tracking-widest">Balance</span>
            <div className="text-lg font-bold text-glow-primary flex items-center gap-1">
              {user?.diamonds?.toLocaleString() || 0} <Gem className="w-4 h-4 text-primary" />
            </div>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-xs text-muted-foreground uppercase tracking-widest">Tier</span>
            <div className="text-lg font-bold text-glow-secondary capitalize">{summary?.currentTier || "Bronze"}</div>
          </div>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 overflow-hidden min-h-0">
        {/* Left: Video + Games */}
        <div className="lg:col-span-2 flex flex-col gap-4 overflow-hidden min-h-0">
          {/* Video Stage */}
          <Card className="glass-panel border-primary/30 flex-1 relative overflow-hidden flex flex-col min-h-0">
            <div className="absolute inset-0 bg-black z-0 flex items-center justify-center">
              {!isLive && !isStarting && (
                <div className="text-center text-muted-foreground">
                  <Video className="w-14 h-14 mx-auto mb-3 opacity-20" />
                  <p className="text-sm">Click "Go Live" to start broadcasting</p>
                </div>
              )}
              {isStarting && (
                <div className="text-center text-primary animate-pulse">
                  <Radio className="w-14 h-14 mx-auto mb-3" />
                  <p className="text-sm">Connecting to Agora...</p>
                </div>
              )}
            </div>
            <div ref={videoRef} className={`w-full h-full relative z-10 transition-opacity duration-500 ${isLive ? 'opacity-100' : 'opacity-0'}`} />

            {/* Overlays */}
            <div className="absolute top-3 left-3 z-20 flex gap-2">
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

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20">
              <Button
                onClick={isLive ? stopStream : startStream}
                variant={isLive ? "destructive" : "default"}
                disabled={isStarting}
                size="sm"
                className={`rounded-full shadow-lg px-5 ${!isLive && 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_20px_rgba(0,180,255,0.5)]'}`}
                data-testid="button-toggle-stream"
              >
                <Radio className="w-3.5 h-3.5 mr-1.5" />
                {isStarting ? 'Connecting...' : isLive ? 'End Stream' : 'Go Live'}
              </Button>
            </div>
          </Card>

          {/* Games Row */}
          <div className="grid grid-cols-2 gap-4 shrink-0">
            {/* Spin Wheel */}
            <Card className="glass-panel border-secondary/20 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-secondary/5 to-transparent pointer-events-none" />
              <CardHeader className="pb-2 pt-3 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <RotateCw className="w-4 h-4 text-secondary" /> Diamond Wheel
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 flex flex-col items-center gap-3">
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <div className={`absolute inset-0 rounded-full border-4 border-dashed border-secondary/50 ${isSpinning ? 'animate-spin' : ''}`} />
                  <div className={`w-10 h-10 rounded-full bg-secondary/20 flex items-center justify-center ${isSpinning ? 'animate-pulse' : ''}`}>
                    <Gem className="w-5 h-5 text-secondary" />
                  </div>
                  {spinResult !== null && !isSpinning && (
                    <div className="absolute -top-3 -right-3 bg-emerald-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">+{spinResult}</div>
                  )}
                </div>
                <Button onClick={handleSpin} disabled={isSpinning || spinMutation.isPending} size="sm"
                  className="w-full bg-secondary hover:bg-secondary/90 text-secondary-foreground text-xs"
                  data-testid="button-spin-wheel">
                  Spin (10 <Gem className="w-3 h-3 ml-1" />)
                </Button>
              </CardContent>
            </Card>

            {/* Dice */}
            <Card className="glass-panel border-accent/20 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-accent/5 to-transparent pointer-events-none" />
              <CardHeader className="pb-2 pt-3 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Dice1 className="w-4 h-4 text-accent" /> High Roller
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-3">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground mb-1 block">Bet</label>
                    <Input type="number" value={diceBet} onChange={e => setDiceBet(e.target.value)}
                      className="bg-background/50 border-accent/30 h-7 text-xs" data-testid="input-dice-bet" />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground mb-1 block">Guess (1-6)</label>
                    <Input type="number" min="1" max="6" value={diceGuess} onChange={e => setDiceGuess(e.target.value)}
                      className="bg-background/50 border-accent/30 h-7 text-xs" data-testid="input-dice-guess" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-9 h-9 rounded-lg bg-accent/20 border border-accent/50 flex items-center justify-center text-base font-bold text-accent shrink-0 ${isRolling ? 'animate-spin' : ''}`}>
                    {rollResult !== null && !isRolling ? rollResult : '?'}
                  </div>
                  <Button onClick={handleRollDice} disabled={isRolling || rollMutation.isPending}
                    className="flex-1 bg-accent hover:bg-accent/90 text-accent-foreground text-xs h-9"
                    data-testid="button-roll-dice">Roll</Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Right Sidebar: Chat + Games tabs */}
        <div className="flex flex-col gap-0 overflow-hidden min-h-0 rounded-xl border border-white/10 glass-panel">
          {/* Tab Headers */}
          <div className="flex shrink-0 border-b border-white/10">
            <button
              onClick={() => setActiveTab("chat")}
              className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors ${activeTab === "chat" ? "text-primary border-b-2 border-primary bg-primary/5" : "text-muted-foreground hover:text-white"}`}
            >
              <MessageCircle className="w-4 h-4" /> Live Chat
            </button>
            <button
              onClick={() => setActiveTab("games")}
              className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors ${activeTab === "games" ? "text-secondary border-b-2 border-secondary bg-secondary/5" : "text-muted-foreground hover:text-white"}`}
            >
              <Gamepad2 className="w-4 h-4" /> Games
            </button>
          </div>

          {/* Chat Panel */}
          {activeTab === "chat" && (
            <div className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground gap-2">
                    <MessageCircle className="w-10 h-10 opacity-20" />
                    <p className="text-xs">No messages yet. Be the first!</p>
                  </div>
                ) : (
                  messages.map(msg => (
                    <div key={msg.id} className="text-sm leading-snug" data-testid={`chat-msg-${msg.id}`}>
                      <span className={`font-bold mr-1.5 ${getUserColor(msg.userId)}`}>{msg.username}</span>
                      <span className="text-xs text-muted-foreground mr-1.5">
                        {format(new Date(msg.createdAt), "h:mm a")}
                      </span>
                      <span className="text-white/90 break-words">{msg.message}</span>
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>

              <div className="shrink-0 p-3 border-t border-white/10 flex gap-2">
                <Input
                  placeholder="Say something..."
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={handleChatKey}
                  maxLength={200}
                  className="bg-background/50 border-white/10 text-sm h-9 flex-1"
                  data-testid="input-chat"
                />
                <Button
                  onClick={sendMessage}
                  disabled={isSending || !chatInput.trim()}
                  size="sm"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground h-9 px-3 shrink-0"
                  data-testid="button-send-chat"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Games Panel */}
          {activeTab === "games" && (
            <div className="flex-1 overflow-y-auto p-3 space-y-4 min-h-0">
              {/* Jackpot */}
              <Card className="bg-black/40 border-chart-4/20">
                <CardHeader className="pb-2 pt-3 px-4">
                  <CardTitle className="text-sm flex items-center gap-2 text-chart-4">
                    <Ticket className="w-4 h-4" /> Mega Jackpot
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-3">
                  <div className="text-center py-3 rounded-lg bg-black/40 border border-white/5">
                    <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Current Pool</div>
                    <div className="text-2xl font-bold text-glow-primary flex justify-center items-center gap-1.5">
                      {jackpot?.totalPool || 0} <Gem className="w-5 h-5 text-primary animate-pulse" />
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">{jackpot?.entrantCount || 0} entries</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" size="sm" className="border-chart-4 text-chart-4 hover:bg-chart-4/10 text-xs"
                      onClick={handleEnterJackpot} disabled={enterJackpotMutation.isPending} data-testid="button-enter-jackpot">
                      Enter ({jackpot?.entryDiamonds || 50})
                    </Button>
                    <Button size="sm" className="bg-chart-4 text-black hover:bg-chart-4/90 text-xs"
                      onClick={handleDrawJackpot} disabled={drawJackpotMutation.isPending} data-testid="button-draw-jackpot">
                      Draw Winner
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Trivia */}
              <Card className="bg-black/40 border-primary/20">
                <CardHeader className="pb-2 pt-3 px-4">
                  <CardTitle className="text-sm flex items-center gap-2 text-primary">
                    <HelpCircle className="w-4 h-4" /> Live Trivia
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  {!triviaActive ? (
                    <div className="flex flex-col items-center gap-3 py-2">
                      <p className="text-xs text-muted-foreground text-center">Answer fast to win diamonds.</p>
                      <Button onClick={startTrivia} size="sm"
                        className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_15px_rgba(0,180,255,0.4)] w-full"
                        data-testid="button-start-trivia">
                        Start Trivia
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2 animate-in fade-in duration-300">
                      <div className="p-3 rounded-lg bg-black/40 border border-primary/30 text-center text-sm font-medium">
                        {triviaQuestion?.question || "Loading..."}
                      </div>
                      <div className="space-y-1.5">
                        {triviaQuestion?.options?.map((opt, i) => (
                          <Button key={i} variant="outline" size="sm"
                            className="w-full justify-start text-left h-auto py-2 border-primary/20 hover:bg-primary/20 text-xs"
                            onClick={() => handleTriviaAnswer(opt)} disabled={answerMutation.isPending}
                            data-testid={`button-trivia-option-${i}`}>
                            {opt}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
