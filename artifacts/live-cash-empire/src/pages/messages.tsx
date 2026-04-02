import { useEffect, useState, useCallback, useRef } from "react";
import { useAuth } from "@/lib/auth";
import { useGetMe } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Send, ArrowLeft, Search, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface Conversation {
  partnerId: number;
  username: string;
  avatarUrl: string;
  lastMessage: string;
  createdAt: string;
  unread: number;
}

interface Message {
  id: number;
  senderId: number;
  receiverId: number;
  message: string;
  readAt: string | null;
  createdAt: string;
  senderUsername: string;
  senderAvatar: string;
}

export default function MessagesPage() {
  const { userId } = useAuth();
  const { data: me } = useGetMe();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activePartner, setActivePartner] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState("");
  const [newRecipient, setNewRecipient] = useState("");
  const [showNewDM, setShowNewDM] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const fetchConversations = useCallback(async () => {
    if (!userId) return;
    const res = await fetch(`/api/dm/conversations/${userId}`);
    if (res.ok) setConversations(await res.json());
  }, [userId]);

  const fetchMessages = useCallback(async () => {
    if (!userId || !activePartner) return;
    const res = await fetch(`/api/dm/conversation/${userId}/${activePartner.partnerId}`);
    if (res.ok) {
      setMessages(await res.json());
      fetchConversations(); // refresh unread counts
    }
  }, [userId, activePartner, fetchConversations]);

  useEffect(() => { fetchConversations(); const iv = setInterval(fetchConversations, 5000); return () => clearInterval(iv); }, [fetchConversations]);
  useEffect(() => { if (activePartner) { fetchMessages(); const iv = setInterval(fetchMessages, 3000); return () => clearInterval(iv); } }, [activePartner, fetchMessages]);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const sendMessage = async () => {
    if (!userId || !activePartner || !input.trim()) return;
    setSending(true);
    const text = input.trim(); setInput("");
    try {
      await fetch("/api/dm/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senderId: userId, receiverId: activePartner.partnerId, message: text }) });
      fetchMessages();
    } catch { toast({ title: "Failed to send", variant: "destructive" }); }
    finally { setSending(false); }
  };

  const startDMWithUsername = async () => {
    if (!newRecipient.trim()) return;
    setLoadingSearch(true);
    try {
      const res = await fetch(`/api/profile/${newRecipient.trim()}`);
      if (!res.ok) { toast({ title: "User not found", variant: "destructive" }); return; }
      const profile = await res.json();
      if (profile.id === userId) { toast({ title: "Can't message yourself", variant: "destructive" }); return; }
      const partner: Conversation = { partnerId: profile.id, username: profile.username, avatarUrl: profile.avatarUrl || "", lastMessage: "", createdAt: new Date().toISOString(), unread: 0 };
      setActivePartner(partner);
      setShowNewDM(false);
      setNewRecipient("");
    } catch { toast({ title: "Error finding user", variant: "destructive" }); }
    finally { setLoadingSearch(false); }
  };

  const filtered = conversations.filter(c => c.username.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="max-w-5xl mx-auto h-[calc(100vh-10rem)] flex flex-col gap-0 overflow-hidden animate-in fade-in duration-500">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-glow-primary flex items-center gap-3">
          <MessageCircle className="w-7 h-7 text-primary" /> Messages
        </h1>
        <Button size="sm" onClick={() => setShowNewDM(true)} className="bg-primary/20 border border-primary/30 text-primary hover:bg-primary/30">
          <Send className="w-3.5 h-3.5 mr-2" /> New Message
        </Button>
      </div>

      <div className="flex flex-1 gap-4 overflow-hidden min-h-0 rounded-2xl border border-white/10 glass-panel">
        {/* Sidebar: Conversations */}
        <div className={`w-72 flex-shrink-0 border-r border-white/10 flex flex-col overflow-hidden ${activePartner ? "hidden md:flex" : "flex"}`}>
          <div className="p-3 border-b border-white/10">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-xs bg-background/50 border-white/10" />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground gap-3 p-6">
                <MessageCircle className="w-12 h-12 opacity-20" />
                <p className="text-sm">No conversations yet.</p>
                <Button size="sm" variant="outline" onClick={() => setShowNewDM(true)} className="border-primary/30 text-primary text-xs">Start a conversation</Button>
              </div>
            ) : filtered.map(conv => (
              <button key={conv.partnerId} onClick={() => setActivePartner(conv)}
                className={`w-full flex items-center gap-3 px-3 py-3 text-left hover:bg-white/5 border-b border-white/5 transition-colors ${activePartner?.partnerId === conv.partnerId ? "bg-primary/10 border-l-2 border-l-primary" : ""}`}>
                <div className="w-10 h-10 rounded-full bg-secondary/20 border border-secondary/30 flex items-center justify-center font-bold text-secondary shrink-0">
                  {conv.avatarUrl ? <img src={conv.avatarUrl} alt={conv.username} className="w-full h-full rounded-full object-cover" /> : conv.username[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-sm truncate">@{conv.username}</p>
                    {conv.unread > 0 && <Badge className="bg-primary text-primary-foreground text-xs px-1.5 py-0 min-w-[18px] text-center">{conv.unread}</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{conv.lastMessage || "Say hi!"}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col overflow-hidden min-h-0">
          {!activePartner ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-4">
              <MessageCircle className="w-16 h-16 opacity-20" />
              <p className="text-lg font-medium">Select a conversation</p>
              <p className="text-sm">or start a new one</p>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center gap-3 p-4 border-b border-white/10 shrink-0">
                <button onClick={() => setActivePartner(null)} className="md:hidden text-muted-foreground hover:text-white">
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="w-9 h-9 rounded-full bg-secondary/20 border border-secondary/30 flex items-center justify-center font-bold text-secondary shrink-0">
                  {activePartner.avatarUrl ? <img src={activePartner.avatarUrl} alt={activePartner.username} className="w-full h-full rounded-full object-cover" /> : activePartner.username[0]?.toUpperCase()}
                </div>
                <div className="flex-1">
                  <button onClick={() => setLocation(`/profile/${activePartner.username}`)} className="font-bold hover:text-primary transition-colors">@{activePartner.username}</button>
                  <p className="text-xs text-muted-foreground">Tap name to view profile</p>
                </div>
                <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-white text-xs" onClick={() => setLocation(`/profile/${activePartner.username}`)}>
                  <User className="w-3.5 h-3.5 mr-1" /> Profile
                </Button>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
                {messages.length === 0 && (
                  <div className="text-center text-muted-foreground text-sm py-8">Send a message to start the conversation!</div>
                )}
                {messages.map(msg => {
                  const isMe = msg.senderId === userId;
                  return (
                    <div key={msg.id} className={`flex items-end gap-2 ${isMe ? "flex-row-reverse" : "flex-row"}`}>
                      {!isMe && (
                        <div className="w-7 h-7 rounded-full bg-secondary/20 border border-secondary/30 flex items-center justify-center text-xs font-bold text-secondary shrink-0">
                          {msg.senderAvatar ? <img src={msg.senderAvatar} alt={msg.senderUsername} className="w-full h-full rounded-full object-cover" /> : msg.senderUsername[0]?.toUpperCase()}
                        </div>
                      )}
                      <div className={`max-w-[70%] group`}>
                        <div className={`px-4 py-2.5 rounded-2xl text-sm break-words ${isMe ? "bg-primary text-primary-foreground rounded-br-sm" : "bg-card/80 border border-white/10 rounded-bl-sm"}`}>
                          {msg.message}
                        </div>
                        <p className={`text-xs text-muted-foreground mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity ${isMe ? "text-right" : "text-left"}`}>
                          {format(new Date(msg.createdAt), "h:mm a")}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>

              {/* Input */}
              <div className="shrink-0 p-3 border-t border-white/10 flex gap-2">
                <Input placeholder={`Message @${activePartner.username}...`} value={input} onChange={e => setInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), sendMessage())}
                  className="bg-background/50 border-white/10 flex-1 h-10" maxLength={1000} />
                <Button onClick={sendMessage} disabled={sending || !input.trim()} size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground h-10 px-4 shrink-0">
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* New DM modal */}
      {showNewDM && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <Card className="glass-panel border-primary/30 w-full max-w-sm mx-4">
            <CardContent className="pt-6 space-y-4">
              <h3 className="font-bold text-lg">New Message</h3>
              <div>
                <label className="text-xs text-muted-foreground mb-1.5 block">Username</label>
                <Input value={newRecipient} onChange={e => setNewRecipient(e.target.value)}
                  placeholder="Enter username..." className="bg-background/50 border-white/10"
                  onKeyDown={e => e.key === "Enter" && startDMWithUsername()} />
              </div>
              <div className="flex gap-2">
                <Button onClick={startDMWithUsername} disabled={loadingSearch || !newRecipient.trim()} className="flex-1 bg-primary hover:bg-primary/90">
                  {loadingSearch ? "Finding..." : "Start Chat"}
                </Button>
                <Button variant="ghost" onClick={() => { setShowNewDM(false); setNewRecipient(""); }} className="flex-1">Cancel</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
