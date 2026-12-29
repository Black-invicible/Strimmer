import { useEffect, useRef, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { Bot, Sparkles, Send, Plus, Settings2, MessageSquare, ShieldCheck, LoaderCircle, Save, WandSparkles, AlarmClock, Menu, PanelLeftClose, Search, Mic, MicOff, ChevronDown, BookOpen, Target, CalendarClock } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import "./StrimmerAIPage.css";
import { AnalyzerAlarmPanel } from "./AnalyzerAlarmPanel";

type AssistantMode = "official" | "personal";
type ChatMessage = { role: "user" | "assistant"; content: string; created_at?: string };
type AIProfile = {
  ai_name: string; about_user: string; instructions: string; tone: string;
  is_enabled: boolean; auto_reply_enabled: boolean; auto_reply_scope: string; away_message: string;
};
type Conversation = { id: string; assistant_type: AssistantMode; title: string; messages: ChatMessage[]; updated_at: string };

const DEFAULT_PROFILE: AIProfile = {
  ai_name: "My AI", about_user: "", instructions: "", tone: "friendly",
  is_enabled: true, auto_reply_enabled: false, auto_reply_scope: "everyone",
  away_message: "I am away right now. My AI assistant can help until I return."
};

export function StrimmerAIPage({ user }: { user: User }) {
  const [mode, setMode] = useState<AssistantMode>("official");
  const [view, setView] = useState<"chat" | "studio">("chat");
  const [showAlarms, setShowAlarms] = useState(false);\n  const [sidebarOpen, setSidebarOpen] = useState(true);\n  const [historyQuery, setHistoryQuery] = useState("");\n  const [showTools, setShowTools] = useState(false);\n  const [listening, setListening] = useState(false);\n  const [voiceError, setVoiceError] = useState("");\n  const recognitionRef = useRef<any>(null);\n  const voiceBaseRef = useRef("");
  const [profile, setProfile] = useState<AIProfile>(DEFAULT_PROFILE);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [booting, setBooting] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      setBooting(true);
      const [profileResult, conversationResult] = await Promise.all([
        (supabase as any).from("strimmer_ai_profiles").select("*").eq("user_id", user.id).maybeSingle(),
        (supabase as any).from("strimmer_ai_conversations").select("id,assistant_type,title,messages,updated_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(30)
      ]);
      if (!active) return;
      if (profileResult.error) setError(profileResult.error.message);
      else if (profileResult.data) setProfile({ ...DEFAULT_PROFILE, ...profileResult.data });
      if (conversationResult.error) setError(conversationResult.error.message);
      else setConversations(conversationResult.data || []);
      setBooting(false);
    })();
    return () => { active = false; };
  }, [user.id]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, loading]);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "o") {
        event.preventDefault();
        startNew();
      }
      if (event.key === "Escape") {
        setShowTools(false);
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  function toggleVoiceTyping() {
    setVoiceError("");
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError("Voice typing is not supported by this browser. Try a supported browser or your device voice keyboard.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || "en-NG";\n    voiceBaseRef.current = draft.trim() ? draft.trim() + " " : "";
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.onresult = (event: any) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) transcript += event.results[i][0].transcript;
      if (transcript) setDraft(voiceBaseRef.current + transcript);
    };
    recognition.onerror = (event: any) => {
      setListening(false);
      setVoiceError(event.error === "not-allowed" ? "Microphone permission was denied. Allow microphone access and try again." : "Voice typing stopped. Please try again.");
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try { recognition.start(); setListening(true); }
    catch { setListening(false); setVoiceError("Could not start voice typing. Please try again."); }
  }

  function chooseMode(next: AssistantMode) {
    setShowAlarms(false);
    setMode(next);
    setView("chat");
    setActiveId(null);
    setMessages([]);
    setError("");
    setNotice("");
  }

  function openConversation(conversation: Conversation) {
    setMode(conversation.assistant_type);
    setView("chat");
    setActiveId(conversation.id);
    setMessages(Array.isArray(conversation.messages) ? conversation.messages : []);
    setError("");
  }

  function startNew() {
    setActiveId(null);
    setMessages([]);
    setDraft("");
    setError("");
    setNotice("");
  }

  async function saveProfile() {
    setSaving(true); setError(""); setNotice("");
    const result = await (supabase as any).from("strimmer_ai_profiles").upsert({
      user_id: user.id, ...profile, updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
    setSaving(false);
    if (result.error) setError(result.error.message);
    else setNotice("Your AI settings have been saved.");
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || loading) return;
    if (mode === "personal" && !profile.is_enabled) {
      setError("Turn on your personal AI in My AI Studio before chatting with it.");
      return;
    }
    const optimistic: ChatMessage[] = [...messages, { role: "user", content: message, created_at: new Date().toISOString() }];
    setMessages(optimistic);
    setDraft("");
    setLoading(true); setError(""); setNotice("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("strimmer-ai", {
        body: { mode, message, conversation_id: activeId }
      });
      if (invokeError) throw invokeError;
      if (!data?.reply || !data?.conversation_id) throw new Error(data?.error || "Analyzer did not return a response.");
      const assistantMessage: ChatMessage = { role: "assistant", content: data.reply, created_at: new Date().toISOString() };
      setActiveId(data.conversation_id);
      setMessages([...optimistic, assistantMessage]);
      setConversations((current) => {
        const existing = current.find((item) => item.id === data.conversation_id);
        const updated: Conversation = {
          id: data.conversation_id, assistant_type: mode,
          title: existing?.title || message.slice(0, 58) || "New conversation",
          messages: [...optimistic, assistantMessage], updated_at: new Date().toISOString()
        };
        return [updated, ...current.filter((item) => item.id !== data.conversation_id)].slice(0, 30);
      });
    } catch (cause) {
      setMessages(optimistic);
      setError(cause instanceof Error ? cause.message : "Could not reach Strimmer AI. Please try again.");
    } finally { setLoading(false); }
  }

  return <main className="strimmer-ai-page">
    <header className="strimmer-ai-heading">
      <div className="strimmer-ai-brandmark"><Sparkles size={22}/></div>
      <div><p className="strimmer-ai-eyebrow">BLACK ORGANIZATION PRESENTS</p><h1>Analyzer</h1><p className="strimmer-ai-subtitle">Your Strimmer intelligence for focus, faith, creativity and goals.</p></div>
    </header>

    <div className="strimmer-ai-modebar">
      <button className={mode === "official" && view === "chat" ? "active" : ""} onClick={() => chooseMode("official")} type="button"><Bot size={17}/> Analyzer Assistant</button>
      <button className={mode === "personal" && view === "chat" ? "active" : ""} onClick={() => chooseMode("personal")} type="button"><WandSparkles size={17}/> My AI</button>
      <button className={view === "studio" ? "active" : ""} onClick={() => { setShowAlarms(false); setMode("personal"); setView("studio"); setError(""); setNotice(""); }} type="button"><Settings2 size={17}/> My AI Studio</button>
      <button className={showAlarms ? "active" : ""} onClick={() => { setShowAlarms(true); setError(""); setNotice(""); }} type="button"><AlarmClock size={17}/> Alarms</button>
    </div>

    {showAlarms ? <AnalyzerAlarmPanel userId={user.id}/> : view === "studio" ? <section className="strimmer-ai-studio">
      <div className="strimmer-ai-panel-heading"><div><span className="strimmer-ai-kicker">PERSONAL CONFIGURATION</span><h2>Build your AI identity</h2><p>Give your assistant the context and boundaries it needs to represent you accurately.</p></div><div className="strimmer-ai-avatar"><Bot size={28}/></div></div>
      <label className="strimmer-ai-field"><span>AI name</span><input maxLength={40} value={profile.ai_name} onChange={(e) => setProfile({ ...profile, ai_name: e.target.value })} placeholder="My AI"/></label>
      <label className="strimmer-ai-field"><span>About you / your work</span><textarea rows={4} maxLength={3000} value={profile.about_user} onChange={(e) => setProfile({ ...profile, about_user: e.target.value })} placeholder="Tell your AI what you do, what you offer, your interests, public information and things it may share."/></label>
      <label className="strimmer-ai-field"><span>Custom instructions</span><textarea rows={5} maxLength={5000} value={profile.instructions} onChange={(e) => setProfile({ ...profile, instructions: e.target.value })} placeholder="Example: Be respectful, concise and warm. Do not make promises on my behalf. If someone asks for a meeting, tell them I will confirm personally."/></label>
      <label className="strimmer-ai-field"><span>Personality</span><select value={profile.tone} onChange={(e) => setProfile({ ...profile, tone: e.target.value })}><option value="friendly">Friendly</option><option value="professional">Professional</option><option value="casual">Casual</option><option value="warm">Warm and welcoming</option><option value="concise">Short and direct</option></select></label>
      <div className="strimmer-ai-toggle-row"><div><strong>Enable My AI</strong><small>Allow you to chat with your personal assistant.</small></div><button type="button" className={profile.is_enabled ? "strimmer-ai-switch on" : "strimmer-ai-switch"} aria-pressed={profile.is_enabled} onClick={() => setProfile({ ...profile, is_enabled: !profile.is_enabled })}><span/></button></div>
      <div className="strimmer-ai-section-divider"/>
      <div className="strimmer-ai-panel-heading compact"><div><span className="strimmer-ai-kicker">AWAY MODE</span><h2>Automatic replies</h2><p>Configure how your AI should respond when you are unavailable. Replies are not activated until the messaging integration is enabled.</p></div></div>
      <div className="strimmer-ai-toggle-row"><div><strong>Enable automatic replies</strong><small>Let your AI respond to eligible incoming private messages.</small></div><button type="button" className={profile.auto_reply_enabled ? "strimmer-ai-switch on" : "strimmer-ai-switch"} aria-pressed={profile.auto_reply_enabled} onClick={() => setProfile({ ...profile, auto_reply_enabled: !profile.auto_reply_enabled })}><span/></button></div>
      <label className="strimmer-ai-field"><span>Who can your AI reply to?</span><select value={profile.auto_reply_scope} onChange={(e) => setProfile({ ...profile, auto_reply_scope: e.target.value })}><option value="everyone">Everyone who messages me</option><option value="following">People I follow</option><option value="approved">Approved contacts only (coming with contact approval controls)</option></select></label>
      <label className="strimmer-ai-field"><span>Away greeting</span><textarea rows={2} maxLength={500} value={profile.away_message} onChange={(e) => setProfile({ ...profile, away_message: e.target.value })}/></label>
      <div className="strimmer-ai-privacy-note"><ShieldCheck size={18}/><span>Your AI only receives the profile details and instructions you save here. Never add passwords, payment details or private information you do not want shared.</span></div>
      <button className="strimmer-ai-save" type="button" disabled={saving} onClick={() => void saveProfile()}>{saving ? <LoaderCircle className="spin" size={17}/> : <Save size={17}/>} {saving ? "Saving…" : "Save my AI settings"}</button>
    </section> : <div className={sidebarOpen ? "strimmer-ai-workspace" : "strimmer-ai-workspace analyzer-workspace-wide"}>
      {sidebarOpen && <aside className="strimmer-ai-history analyzer-sidebar">
        <button className="strimmer-ai-new" type="button" onClick={startNew}><Plus size={17}/> New chat <kbd>Ctrl ⇧ O</kbd></button>
        <label className="analyzer-history-search"><Search size={16}/><input value={historyQuery} onChange={(event) => setHistoryQuery(event.target.value)} placeholder="Search chats"/></label>
        <p className="strimmer-ai-history-label">YOUR CHATS</p>
        {conversations.filter((item) => item.assistant_type === mode && item.title.toLowerCase().includes(historyQuery.toLowerCase())).map((item) => <button key={item.id} type="button" className={activeId === item.id ? "strimmer-ai-history-item selected" : "strimmer-ai-history-item"} onClick={() => openConversation(item)}><MessageSquare size={15}/><span>{item.title}</span></button>)}
        {!conversations.some((item) => item.assistant_type === mode && item.title.toLowerCase().includes(historyQuery.toLowerCase())) && <p className="strimmer-ai-empty-history">{historyQuery ? "No matching conversations." : "Your conversations will appear here."}</p>}
        {mode === "personal" && <button className="strimmer-ai-config-link" type="button" onClick={() => setView("studio")}><Settings2 size={15}/> Configure My AI</button>}
        <div className="analyzer-sidebar-bottom"><span>STRIMMER ANALYZER</span><small>Private workspace · Your chats are saved</small></div>
      </aside>}
      <section className="strimmer-ai-chat">
        <div className="strimmer-ai-chat-top"><div className="strimmer-ai-avatar small">{mode === "official" ? <Sparkles size={20}/> : <Bot size={20}/>}</div><div><strong>{mode === "official" ? "Analyzer" : profile.ai_name}</strong><small>{mode === "official" ? "Your Strimmer assistant" : "Your personal AI assistant"} · <span>AI</span></small></div><button className="analyzer-chat-menu" type="button" onClick={() => setShowTools((open) => !open)} aria-expanded={showTools}><Settings2 size={17}/><span>Tools</span><ChevronDown size={14}/></button></div>
        {showTools && <div className="analyzer-tools-menu">
          <button type="button" onClick={() => { setShowAlarms(true); setShowTools(false); }}><AlarmClock size={18}/><span><strong>Alarms & reminders</strong><small>Posts, prayer and daily goals</small></span></button>
          <button type="button" onClick={() => { setDraft("Give me a Bible verse for today and help me reflect on it."); setShowTools(false); }}><BookOpen size={18}/><span><strong>Bible verse</strong><small>Scripture and reflection</small></span></button>
          <button type="button" onClick={() => { setDraft("Help me break my goal into practical steps."); setShowTools(false); }}><Target size={18}/><span><strong>Plan a goal</strong><small>Turn an idea into action</small></span></button>
          <button type="button" onClick={() => { setDraft("Help me create a consistent Strimmer posting schedule."); setShowTools(false); }}><CalendarClock size={18}/><span><strong>Post planner</strong><small>Build a posting routine</small></span></button>
          <button type="button" onClick={() => { setView("studio"); setMode("personal"); setShowTools(false); }}><Settings2 size={18}/><span><strong>Personal AI settings</strong><small>Configure your own assistant</small></span></button>
        </div>}
        <div className="strimmer-ai-messages">
          {messages.length === 0 ? <div className="strimmer-ai-welcome"><div className="strimmer-ai-welcome-icon"><Sparkles size={28}/></div><h2>{mode === "official" ? "Welcome to Strimmer AI." : "Meet your personal AI."}</h2><p>{mode === "official" ? "Ask me how to use Strimmer, understand a feature, solve a problem or discover what you can create here." : "Chat with the assistant you configured. Add your information and preferences in My AI Studio."}</p><div className="strimmer-ai-prompts">{(mode === "official" ? ["Help me plan my goals for this week.","Give me a Bible verse and help me reflect on it.","Remind me to post and stay consistent on Strimmer."] : ["Introduce yourself.","What can you help me with?","How should you respond to my contacts?"]).map((prompt) => <button type="button" key={prompt} onClick={() => setDraft(prompt)}>{prompt}<Send size={13}/></button>)}</div></div> : messages.map((item, index) => <div key={index} className={"strimmer-ai-message " + item.role}><div className="strimmer-ai-message-avatar">{item.role === "assistant" ? <Sparkles size={14}/> : (user.email?.slice(0,1).toUpperCase() || "U")}</div><div className="strimmer-ai-message-content"><span>{item.role === "assistant" ? (mode === "official" ? "ANALYZER" : profile.ai_name.toUpperCase() + " · AI") : "YOU"}</span><p>{item.content}</p></div></div>)}
          {loading && <div className="strimmer-ai-message assistant"><div className="strimmer-ai-message-avatar"><Sparkles size={14}/></div><div className="strimmer-ai-thinking"><i/><i/><i/></div></div>}
          <div ref={bottomRef}/>
        </div>
        {error && <p className="strimmer-ai-error" role="alert">{error}</p>}
        {notice && <p className="strimmer-ai-notice" role="status">{notice}</p>}
        <form className="strimmer-ai-composer analyzer-composer" onSubmit={sendMessage}>
          <div className="analyzer-composer-tools">
            <button type="button" className="analyzer-tool-trigger" onClick={() => setShowTools((open) => !open)} aria-label="Open tools"><Plus size={19}/></button>
            <button type="button" className={listening ? "analyzer-tool-trigger listening" : "analyzer-tool-trigger"} onClick={toggleVoiceTyping} aria-label={listening ? "Stop voice typing" : "Start voice typing"}>{listening ? <MicOff size={18}/> : <Mic size={18}/>}</button>
            <span className="analyzer-voice-label">{listening ? "Listening…" : "Voice"}</span>
          </div>
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(e as unknown as FormEvent); } }} placeholder={mode === "official" ? "Message Analyzer…" : "Message your AI…"} rows={1} maxLength={4000}/>
          <button type="submit" disabled={loading || !draft.trim()} aria-label="Send message"><Send size={18}/></button>
        </form>
        {voiceError && <p className="analyzer-voice-error" role="status">{voiceError}</p>}
        <p className="strimmer-ai-disclaimer">AI can make mistakes. Check important information before acting. {mode === "personal" ? "This is an AI assistant, not the account owner." : "Strimmer Assistant only answers about Strimmer and its services."}</p>
      </section>
    </div>}
    {error && view === "studio" && <p className="strimmer-ai-error" role="alert">{error}</p>}
    {notice && view === "studio" && <p className="strimmer-ai-notice" role="status">{notice}</p>}
  </main>;
}
