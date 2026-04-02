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
import { useEffect, useRef, useState, useCallback } from "react";
import { Gem, Video, Activity, Dice1, RotateCw, Ticket, HelpCircle, Radio } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import AgoraRTC, { type IAgoraRTCClient, type ICameraVideoTrack, type IMicrophoneAudioTrack } from "agora-rtc-sdk-ng";

export default function LiveRoom() {
  const { userId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isLive, setIsLive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const agoraClientRef = useRef<IAgoraRTCClient | null>(null);
  const videoTrackRef = useRef<ICameraVideoTrack | null>(null);
  const audioTrackRef = useRef<IMicrophoneAudioTrack | null>(null);

  const { data: user } = useGetMe();
  const { data: summary } = useGetDashboardSummary(userId || 0, { query: { enabled: !!userId } });

  const startStream = useCallback(async () => {
    if (!userId) return;
    setIsStarting(true);
    try {
      const res = await fetch("/api/agora/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelName: `live_${userId}`, uid: userId }),
      });
      const { token, appId, channelName } = await res.json();

      const client = AgoraRTC.createClient({ mode: "live", codec: "vp8" });
      client.setClientRole("host");
      agoraClientRef.current = client;

      const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
      audioTrackRef.current = audioTrack;
      videoTrackRef.current = videoTrack;

      if (videoRef.current) videoTrack.play(videoRef.current);

      await client.join(appId, channelName, token, userId);
      await client.publish([audioTrack, videoTrack]);

      setIsLive(true);
      toast({ title: "You are LIVE!", description: "Your stream has started.", className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" });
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

  const refreshBalance = () => {
    queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
    if (userId) queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey(userId) });
  };

  // -- Games State & Hooks --

  // Spin Wheel
  const spinMutation = useSpinWheel();
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinResult, setSpinResult] = useState<number | null>(null);

  const handleSpin = async () => {
    if (!userId) return;
    setIsSpinning(true);
    setSpinResult(null);
    try {
      const res = await spinMutation.mutateAsync({ data: { userId, cost: 10 } });
      setTimeout(() => {
        setIsSpinning(false);
        setSpinResult(res.prize);
        refreshBalance();
        if (res.prize > 0) {
          toast({ title: "Winner!", description: `You won ${res.prize} diamonds!`, className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" });
        } else {
          toast({ title: "No luck", description: "Better luck next spin." });
        }
      }, 2000); // Fake animation delay
    } catch (err: any) {
      setIsSpinning(false);
      toast({ title: "Spin failed", description: err?.message || "Not enough diamonds?", variant: "destructive" });
    }
  };

  // Trivia
  const { data: triviaQuestion, refetch: refetchTrivia } = useGetTriviaQuestion({ query: { enabled: false } });
  const answerMutation = useAnswerTrivia();
  const [triviaActive, setTriviaActive] = useState(false);

  const startTrivia = () => {
    refetchTrivia();
    setTriviaActive(true);
  };

  const handleTriviaAnswer = async (answer: string) => {
    if (!userId || !triviaQuestion) return;
    try {
      const res = await answerMutation.mutateAsync({ data: { userId, questionId: triviaQuestion.id, answer } });
      setTriviaActive(false);
      refreshBalance();
      if (res.correct) {
        toast({ title: "Correct!", description: `You earned ${res.reward} diamonds!`, className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" });
      } else {
        toast({ title: "Wrong!", description: "That's incorrect.", variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err?.message || "Failed to submit answer", variant: "destructive" });
    }
  };

  // Jackpot
  const { data: jackpot } = useGetCurrentJackpot();
  const enterJackpotMutation = useEnterJackpot();
  const drawJackpotMutation = useDrawJackpot();

  const handleEnterJackpot = async () => {
    if (!userId || !jackpot) return;
    try {
      await enterJackpotMutation.mutateAsync({ data: { userId, entryDiamonds: jackpot.entryDiamonds } });
      refreshBalance();
      queryClient.invalidateQueries({ queryKey: getGetCurrentJackpotQueryKey() });
      toast({ title: "Entered", description: `You entered the jackpot for ${jackpot.entryDiamonds} diamonds.` });
    } catch (err: any) {
      toast({ title: "Error", description: err?.message || "Could not enter jackpot", variant: "destructive" });
    }
  };

  const handleDrawJackpot = async () => {
    if (!jackpot) return;
    try {
      const res = await drawJackpotMutation.mutateAsync({ data: { jackpotId: jackpot.id } });
      refreshBalance();
      queryClient.invalidateQueries({ queryKey: getGetCurrentJackpotQueryKey() });
      toast({ 
        title: "Jackpot Drawn!", 
        description: `${res.winnerUsername} won ${res.prize} diamonds!`,
        className: "bg-secondary/20 border-secondary text-secondary"
      });
    } catch (err: any) {
      toast({ title: "Error", description: err?.message || "Could not draw", variant: "destructive" });
    }
  };

  // Dice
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
    setIsRolling(true);
    setRollResult(null);
    try {
      const res = await rollMutation.mutateAsync({ data: { userId, bet: betNum, guess: guessNum } });
      setTimeout(() => {
        setIsRolling(false);
        setRollResult(res.rolled);
        refreshBalance();
        if (res.won) {
          toast({ title: "You Won!", description: `Rolled ${res.rolled}. You won ${res.reward} diamonds!`, className: "bg-emerald-500/20 border-emerald-500 text-emerald-500" });
        } else {
          toast({ title: "You Lost", description: `Rolled ${res.rolled}. Better luck next time.` });
        }
      }, 1500); // Fake animation delay
    } catch (err: any) {
      setIsRolling(false);
      toast({ title: "Roll failed", description: err?.message || "Not enough diamonds?", variant: "destructive" });
    }
  };

  return (
    <div className="h-full flex flex-col gap-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between glass-panel p-4 rounded-xl border-primary/20 shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
          <h2 className="text-xl font-bold tracking-wider">LIVE ARENA</h2>
        </div>
        <div className="flex gap-6 items-center">
          <div className="flex flex-col items-end">
            <span className="text-xs text-muted-foreground uppercase tracking-widest">Balance</span>
            <div className="text-xl font-bold text-glow-primary flex items-center gap-1">
              {user?.diamonds?.toLocaleString() || 0} <Gem className="w-4 h-4 text-primary" />
            </div>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-xs text-muted-foreground uppercase tracking-widest">Tier</span>
            <div className="text-xl font-bold text-glow-secondary capitalize">
              {summary?.currentTier || "Bronze"}
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-hidden">
        {/* Main Stage (Camera) */}
        <div className="lg:col-span-2 flex flex-col gap-6 overflow-hidden">
          <Card className="glass-panel border-primary/30 flex-1 relative overflow-hidden flex flex-col">
            <div className="absolute inset-0 bg-black z-0 flex items-center justify-center">
              {!isLive && !isStarting && (
                <div className="text-center text-muted-foreground">
                  <Video className="w-16 h-16 mx-auto mb-4 opacity-20" />
                  <p className="text-sm">Click "Go Live" to start broadcasting</p>
                </div>
              )}
              {isStarting && (
                <div className="text-center text-primary animate-pulse">
                  <Radio className="w-16 h-16 mx-auto mb-4" />
                  <p className="text-sm">Connecting to stream...</p>
                </div>
              )}
            </div>
            <div
              ref={videoRef as any}
              className={`w-full h-full object-cover relative z-10 transition-opacity duration-500 ${isLive ? 'opacity-100' : 'opacity-0'}`}
            />
            
            {/* Stream Overlays */}
            <div className="absolute top-4 left-4 z-20 flex gap-2">
              <div className="bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <span className="text-sm font-medium">LIVE</span>
              </div>
              <div className="bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium text-primary">1.2k Viewers</span>
              </div>
            </div>

            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20">
              <Button
                onClick={isLive ? stopStream : startStream}
                variant={isLive ? "destructive" : "default"}
                disabled={isStarting}
                className={`rounded-full shadow-lg px-6 ${!isLive && 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_20px_rgba(0,180,255,0.5)]'}`}
                data-testid="button-toggle-stream"
              >
                <Radio className="w-4 h-4 mr-2" />
                {isStarting ? 'Connecting...' : isLive ? 'End Stream' : 'Go Live'}
              </Button>
            </div>
          </Card>

          {/* Games Row Bottom */}
          <div className="grid grid-cols-2 gap-4 shrink-0">
            {/* Spin Wheel Card */}
            <Card className="glass-panel border-secondary/20 relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-br from-secondary/5 to-transparent z-0 pointer-events-none" />
              <CardHeader className="pb-2 relative z-10">
                <CardTitle className="text-lg flex items-center gap-2">
                  <RotateCw className="w-5 h-5 text-secondary" />
                  Diamond Wheel
                </CardTitle>
              </CardHeader>
              <CardContent className="relative z-10 flex flex-col items-center gap-4">
                <div className="relative w-24 h-24 flex items-center justify-center">
                  <div className={`absolute inset-0 rounded-full border-4 border-dashed border-secondary/50 ${isSpinning ? 'animate-spin-fast' : ''}`} />
                  <div className={`w-16 h-16 rounded-full bg-secondary/20 flex items-center justify-center ${isSpinning ? 'animate-pulse' : ''}`}>
                    <Gem className="w-8 h-8 text-secondary" />
                  </div>
                  {spinResult !== null && !isSpinning && (
                    <div className="absolute -top-4 -right-4 bg-emerald-500 text-white text-xs font-bold px-2 py-1 rounded-full animate-in zoom-in duration-300">
                      +{spinResult}
                    </div>
                  )}
                </div>
                <Button 
                  onClick={handleSpin} 
                  disabled={isSpinning || spinMutation.isPending}
                  className="w-full bg-secondary hover:bg-secondary/90 text-secondary-foreground"
                  data-testid="button-spin-wheel"
                >
                  Spin (10 <Gem className="w-3 h-3 ml-1" />)
                </Button>
              </CardContent>
            </Card>

            {/* Dice Card */}
            <Card className="glass-panel border-accent/20 relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-br from-accent/5 to-transparent z-0 pointer-events-none" />
              <CardHeader className="pb-2 relative z-10">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Dice1 className="w-5 h-5 text-accent" />
                  High Roller
                </CardTitle>
              </CardHeader>
              <CardContent className="relative z-10 space-y-4">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground mb-1 block">Bet</label>
                    <Input 
                      type="number" 
                      value={diceBet} 
                      onChange={e => setDiceBet(e.target.value)} 
                      className="bg-background/50 border-accent/30 h-8"
                      data-testid="input-dice-bet"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground mb-1 block">Guess (1-6)</label>
                    <Input 
                      type="number" 
                      min="1" max="6" 
                      value={diceGuess} 
                      onChange={e => setDiceGuess(e.target.value)} 
                      className="bg-background/50 border-accent/30 h-8"
                      data-testid="input-dice-guess"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-xl bg-accent/20 border border-accent/50 flex items-center justify-center text-xl font-bold text-accent ${isRolling ? 'animate-spin-fast' : ''}`}>
                    {rollResult !== null && !isRolling ? rollResult : '?'}
                  </div>
                  <Button 
                    onClick={handleRollDice} 
                    disabled={isRolling || rollMutation.isPending}
                    className="flex-1 bg-accent hover:bg-accent/90 text-accent-foreground"
                    data-testid="button-roll-dice"
                  >
                    Roll
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Sidebar Games */}
        <div className="flex flex-col gap-4 overflow-y-auto pr-2">
          {/* Jackpot */}
          <Card className="glass-panel border-chart-4/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2 text-chart-4">
                <Ticket className="w-5 h-5" />
                Mega Jackpot
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center py-4 rounded-lg bg-black/40 border border-white/5">
                <div className="text-sm text-muted-foreground uppercase tracking-widest mb-1">Current Pool</div>
                <div className="text-3xl font-bold text-glow-primary flex justify-center items-center gap-2">
                  {jackpot?.totalPool || 0} <Gem className="w-6 h-6 text-primary animate-pulse" />
                </div>
                <div className="text-xs text-muted-foreground mt-2">
                  {jackpot?.entrantCount || 0} entries
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button 
                  variant="outline" 
                  className="border-chart-4 text-chart-4 hover:bg-chart-4/10"
                  onClick={handleEnterJackpot}
                  disabled={enterJackpotMutation.isPending}
                  data-testid="button-enter-jackpot"
                >
                  Enter ({jackpot?.entryDiamonds || 50})
                </Button>
                <Button 
                  className="bg-chart-4 text-black hover:bg-chart-4/90"
                  onClick={handleDrawJackpot}
                  disabled={drawJackpotMutation.isPending}
                  data-testid="button-draw-jackpot"
                >
                  Draw Winner
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Trivia */}
          <Card className="glass-panel border-primary/20 flex-1 flex flex-col">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2 text-primary">
                <HelpCircle className="w-5 h-5" />
                Live Trivia
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col">
              {!triviaActive ? (
                <div className="flex-1 flex flex-col items-center justify-center min-h-[150px] text-center gap-4">
                  <p className="text-sm text-muted-foreground">Answer fast to win diamonds.</p>
                  <Button onClick={startTrivia} className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_15px_rgba(0,180,255,0.4)]" data-testid="button-start-trivia">
                    Start Trivia
                  </Button>
                </div>
              ) : (
                <div className="space-y-4 flex-1 flex flex-col animate-in fade-in duration-300">
                  <div className="p-4 rounded-lg bg-black/40 border border-primary/30 text-center font-medium">
                    {triviaQuestion?.question || "Loading..."}
                  </div>
                  <div className="grid grid-cols-1 gap-2 mt-auto">
                    {triviaQuestion?.options?.map((opt, i) => (
                      <Button 
                        key={i} 
                        variant="outline" 
                        className="w-full justify-start text-left h-auto py-3 border-primary/20 hover:bg-primary/20 hover:border-primary/50"
                        onClick={() => handleTriviaAnswer(opt)}
                        disabled={answerMutation.isPending}
                        data-testid={`button-trivia-option-${i}`}
                      >
                        {opt}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
