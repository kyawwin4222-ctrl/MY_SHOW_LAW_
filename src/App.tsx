/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  Scale, 
  Search, 
  Sparkles, 
  Bookmark, 
  BookmarkCheck, 
  Send, 
  Trash2, 
  AlertTriangle, 
  ChevronRight, 
  HelpCircle, 
  RefreshCw, 
  BookOpen, 
  FileText,
  Briefcase,
  Layers,
  ArrowRight,
  Database,
  Check,
  Copy,
  X,
  ExternalLink
} from "lucide-react";
import { MYANMAR_LAWS } from "./data/laws";
import { LawSection, ChatMessage, LawCategory } from "./types";
import { isSupabaseConfigured } from "./lib/supabase";

export default function App() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<LawCategory>("all");
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isPlayingWelcome, setIsPlayingWelcome] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [apiHealth, setApiHealth] = useState<{ status: string; aiInitialized: boolean; hasApiKey: boolean; supabaseConfigured?: boolean } | null>(null);
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);
  
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load Bookmarks and check API Health on Mount
  useEffect(() => {
    // Bookmarks loaded from localStorage
    const savedBookmarks = localStorage.getItem("myanmar_law_bookmarks");
    if (savedBookmarks) {
      try {
        setBookmarks(JSON.parse(savedBookmarks));
      } catch (e) {
        console.error("Failed to parse saved bookmarks", e);
      }
    }

    // Set initial welcome messages
    setMessages([
      {
        id: "welcome-1",
        role: "assistant",
        content: `မင်္ဂလာပါခင်ဗျာ။ မြန်မာနိုင်ငံ ဥပဒေဆိုင်ရာပုဒ်မများနှင့် AI အမေးအဖြေစနစ် (Myanmar Law AI Assistant) မှ နွေးထွေးစွာ ကြိုဆိုပါသည်။

သင်သိလိုသော ရာဇတ်သတ်ကြီး ပြစ်မှုဆိုင်ရာများ သို့မဟုတ် ဥပဒေဆိုင်ရာ ကိစ္စရပ် တစ်ခုခုကို အောက်ပါ Chatbox တွင် မြန်မာလို လွတ်လပ်စွာ ရိုက်နှိပ်မေးမြန်းနိုင်ပါသည်။ 

ဥပမာ-
* **"သူတစ်ပါးပစ္စည်း ခိုးယူလျှင် ဘယ်ပုဒ်မနဲ့ အပြစ်ပေးနိုင်သလဲ"**
* **"လိမ်လည်မှု ပုဒ်မ ၄၂၀ ၏ ပြစ်ဒဏ်က ဘာလဲ"**
* **"အလုပ်ရှင်က ရက် ၃၀ အတွင်း အလုပ်ခန့်စာချုပ် မချုပ်ပေးရင် ဘာလုပ်ရမလဲ"**

ကျွန်ုပ်မှ မြန်မာနိုင်ငံ တရားစီရင်ထုံးစံနစ်ကို မှီငြမ်းကာ အသေးစိတ် ရှင်းလင်းဖြေကြားပေးသွားပါမည်။ 😊`,
        timestamp: new Date()
      }
    ]);

    // Check API availability
    fetch("/api/health")
      .then(res => res.json())
      .then(data => setApiHealth(data))
      .catch(err => {
        console.error("API Health Check failed", err);
        setApiHealth({ status: "error", aiInitialized: false, hasApiKey: false });
      });
  }, []);

  // Sync Bookmarks to localStorage
  const toggleBookmark = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    let updated: string[];
    if (bookmarks.includes(id)) {
      updated = bookmarks.filter(bId => bId !== id);
    } else {
      updated = [...bookmarks, id];
    }
    setBookmarks(updated);
    localStorage.setItem("myanmar_law_bookmarks", JSON.stringify(updated));
  };

  // Scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Handle Search & Filter
  const filteredLaws = MYANMAR_LAWS.filter(law => {
    // Filter Category First
    if (selectedCategory === "bookmarks") {
      if (!bookmarks.includes(law.id)) return false;
    } else if (selectedCategory !== "all" && law.category !== selectedCategory) {
      return false;
    }

    // Search query matches
    if (!searchTerm) return true;
    const cleanSearch = searchTerm.toLowerCase().trim();
    return (
      law.sectionNo.toLowerCase().includes(cleanSearch) ||
      law.sectionNoEn.toLowerCase().includes(cleanSearch) ||
      law.titleMy.toLowerCase().includes(cleanSearch) ||
      law.titleEn.toLowerCase().includes(cleanSearch) ||
      law.reference.toLowerCase().includes(cleanSearch) ||
      law.description.toLowerCase().includes(cleanSearch) ||
      (law.penalties && law.penalties.toLowerCase().includes(cleanSearch)) ||
      law.keyKeywords.some(kw => kw.toLowerCase().includes(cleanSearch))
    );
  });

  // Populate prompt in chat and scroll to box
  const askAboutLaw = (law: LawSection) => {
    const prompt = `${law.reference} ပုဒ်မ ${law.sectionNo} (${law.titleMy}) နှင့် ပတ်သက်ပြီး အသေးစိတ် ပြစ်ဒဏ်၊ ထောင်ဒဏ် သတ်မှတ်ချက်များကို ရှင်းပြပေးပါ။`;
    setChatInput(prompt);
    // Smooth scroll to chat session card
    document.getElementById("ai-chat-box")?.scrollIntoView({ behavior: "smooth" });
  };

  // Handle Send Chat Input
  const handleSendChat = async (e?: React.FormEvent, customPrompt?: string) => {
    if (e) e.preventDefault();
    const query = customPrompt || chatInput;
    if (!query.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: query,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setChatInput("");
    setIsLoading(true);

    try {
      // Build history payload for server-side API (limit last 8 messages to keep token sizes predictable and fast)
      const chatHistoryForAPI = messages
        .slice(-8)
        .map(msg => ({
          role: msg.role,
          content: msg.content
        }));

      const response = await fetch("/api/law-assistant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          prompt: query,
          chatHistory: chatHistoryForAPI
        })
      });

      const data = await response.json();

      if (response.ok) {
        setMessages(prev => [...prev, {
          id: `ai-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          timestamp: new Date()
        }]);
      } else {
        setMessages(prev => [...prev, {
          id: `ai-err-${Date.now()}`,
          role: "assistant",
          content: `⚠️ **အမှားအယွင်း ဖြစ်ပေါ်ခဲ့သည်** \n\n${data.error || "ဆာဗာ တုံ့ပြန်မှု မရရှိပါ။ ကျေးဇူးပြု၍ နောက်တစ်ကြိမ် ထပ်မံကြိုးစားပါ။"}`,
          timestamp: new Date()
        }]);
      }
    } catch (err: any) {
      console.error("Chat Error:", err);
      setMessages(prev => [...prev, {
        id: `ai-err-${Date.now()}`,
        role: "assistant",
        content: `⚠️ **ဆက်သွယ်မှု ပြတ်တောက်သွားပါသည်** \n\nကျေးဇူးပြု၍ အင်တာနက် လိုင်းအခြေအနေကို စစ်ဆေးပြီး ထပ်မံကြိုးစားကြည့်ပါ။ (အမှားအယွင်း အသေးစိတ်: ${err.message || "Network Error"})`,
        timestamp: new Date()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearChatHistory = () => {
    if (window.confirm("Chat သမိုင်းကြောင်းအားလုံးကို ဖျက်ပစ်ရန် သေချာပါသလား။")) {
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          role: "assistant",
          content: "Chat သမိုင်းကြောင်းများကို ဖျက်သိမ်းပြီးပါပြီ။ သင်သိရှိလိုသော ဥပဒေဆိုင်ရာ မေးခွန်းများကို ပြန်လည်မေးမြန်းနိုင်ပါသည်။ ⚖️",
          timestamp: new Date()
        }
      ]);
    }
  };

  // Safe renderer for rich content replies with simple markdown elements
  const renderMessageContent = (text: string) => {
    // Split into paragraphs/lines
    const lines = text.split("\n");
    return lines.map((line, idx) => {
      let content: React.ReactNode = line;

      // Check for bullet lists
      if (line.trim().startsWith("* ") || line.trim().startsWith("- ")) {
        const rawText = line.trim().substring(2);
        content = (
          <li className="ml-5 list-disc my-1 pl-1 text-slate-700 dark:text-slate-300">
            {parseInlineStyles(rawText)}
          </li>
        );
        return <span key={idx}>{content}</span>;
      }

      // Check for numbered list or sub-items
      if (/^\d+\.\s/.test(line.trim())) {
        const rawText = line.trim().replace(/^\d+\.\s/, "");
        const num = line.trim().match(/^\d+/)?.[0] || "";
        content = (
          <ol className="ml-5 list-decimal my-1 pl-1 text-slate-700 dark:text-slate-300" start={parseInt(num)}>
            <li>{parseInlineStyles(rawText)}</li>
          </ol>
        );
        return <span key={idx}>{content}</span>;
      }

      // Check for Bold headers, Warnings, list bullets
      if (line.startsWith("⚠️")) {
        return (
          <div key={idx} className="my-3 p-3.5 bg-amber-50/90 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 rounded-xl flex items-start gap-2.5 text-sm leading-relaxed text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-500 mt-0.5" />
            <div>{parseInlineStyles(line.replace("⚠️", "").trim())}</div>
          </div>
        );
      }

      // Standard inline styling (like **text**)
      const parsed = parseInlineStyles(line);
      return (
        <p key={idx} className={`min-h-[1.25rem] leading-relaxed text-slate-800 dark:text-slate-200 ${line.trim() ? "mb-2" : "mb-3"}`}>
          {parsed}
        </p>
      );
    });
  };

  // Parse inline text bold blocks **text** and `text`
  const parseInlineStyles = (text: string): React.ReactNode[] => {
    const parts: React.ReactNode[] = [];
    let currentIdx = 0;

    // Bold pattern **something**
    const boldRegex = /\*\*([^*]+)\*\*/g;
    let match;

    while ((match = boldRegex.exec(text)) !== null) {
      const matchStart = match.index;
      const matchEnd = boldRegex.lastIndex;

      // Append text before bold
      if (matchStart > currentIdx) {
        parts.push(text.substring(currentIdx, matchStart));
      }

      // Append bold element
      parts.push(
        <strong key={matchStart} className="font-semibold text-slate-900 dark:text-white underline decoration-amber-500/20 underline-offset-2">
          {match[1]}
        </strong>
      );

      currentIdx = matchEnd;
    }

    if (currentIdx < text.length) {
      parts.push(text.substring(currentIdx));
    }

    return parts.length > 0 ? parts : [text];
  };

  return (
    <div id="app-container" className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 font-sans selection:bg-amber-100 selection:bg-opacity-80 transition-colors">
      {/* Dynamic Visual Glowing Accents (Modern UI touch) */}
      <div className="absolute top-0 left-1/4 w-[35rem] h-[35rem] bg-amber-500/5 dark:bg-amber-500/5 rounded-full blur-[80px] pointer-events-none -z-10" />
      <div className="absolute top-1/3 right-1/4 w-[28rem] h-[28rem] bg-blue-500/5 dark:bg-blue-500/5 rounded-full blur-[90px] pointer-events-none -z-10" />

      {/* Main Structural Wrapper / Fluid desktop resolution constraints */}
      <div className="max-w-7xl mx-auto px-4 py-6 md:py-8">
        
        {/* Header Branding */}
        <header id="header-bar" className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 pb-6 border-b border-slate-200/70 dark:border-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-tr from-amber-500 to-amber-600 dark:from-amber-600 dark:to-amber-500 rounded-2xl shadow-md text-white flex justify-center items-center">
              <Scale className="h-7 w-7" id="launcher-icon" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold tracking-wider uppercase px-2 py-0.5 bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 rounded-full">
                  တရားစီရင်ထုံး
                </span>
                <span className="text-xs text-slate-500 font-mono">v1.2.0</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight mt-0.5 text-slate-900 dark:text-slate-100">
                မြန်မာနိုင်ငံ ဥပဒေဆိုင်ရာပုဒ်မများ နှင့် AI အထောက်အကူပြုစနစ်
              </h1>
            </div>
          </div>

          {/* Connected API Secrets Badge & Local Time info */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button 
              onClick={() => setIsSupabaseModalOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800/80 rounded-xl text-xs text-emerald-800 dark:text-emerald-300 font-medium transition-all cursor-pointer shadow-xs"
            >
              <Database className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Supabase ချိတ်ဆက်မှု</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${apiHealth?.supabaseConfigured || isSupabaseConfigured() ? "bg-emerald-200 dark:bg-emerald-800 text-emerald-900 dark:text-emerald-100" : "bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200"}`}>
                {apiHealth?.supabaseConfigured || isSupabaseConfigured() ? "Connected" : "Setup Guide"}
              </span>
            </button>

            <div className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs shadow-xs text-slate-600 dark:text-slate-400 font-mono">
              <span className="relative flex h-2 w-2">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${apiHealth?.hasApiKey ? "bg-emerald-400" : "bg-amber-400"}`}></span>
                <span className={`relative inline-flex rounded-full h-2 w-2 ${apiHealth?.hasApiKey ? "bg-emerald-500" : "bg-amber-500"}`}></span>
              </span>
              <span>Gemini AI:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {apiHealth?.hasApiKey ? "အဆင်သင့်ရှိသည် (Active)" : "မြန်မာစာအမေးအဖြေ စတင်နိုင်သည်"}
              </span>
            </div>

            <div className="text-xs text-slate-400 dark:text-slate-500 px-1 font-mono">
              ယနေ့: ၂၀၂၆-ဇွန်-၀၉
            </div>
          </div>
        </header>

        {/* Info banners & Bento Metrics row */}
        <section id="info-metrics-row" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          
          <div className="bg-white dark:bg-slate-900/95 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex items-center gap-3">
            <div className="p-3 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-xl">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
                {MYANMAR_LAWS.length}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                ထင်ရှားသော ပုဒ်မပေါင်း
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/95 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex items-center gap-3">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-500 rounded-xl">
              <Bookmark className="h-5 w-5" />
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
                {bookmarks.length}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                သိမ်းဆည်းထားသော ပုဒ်မများ
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/95 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex items-center gap-3">
            <div className="p-3 bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 rounded-xl font-medium">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1">
                Gemini 3.5 Flash
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                တရားဝင် လျှပ်တပြက် AI အကူအညီ
              </div>
            </div>
          </div>

          <div className="bg-amber-500/10 dark:bg-amber-500/5 p-4 rounded-2xl border border-amber-500/20 dark:border-amber-500/10 shadow-xs flex items-center gap-3 lg:col-span-1">
            <div className="p-2 sm:p-2 bg-amber-500 dark:bg-amber-600 text-white rounded-xl shadow-xs">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="text-xs font-bold text-amber-900 dark:text-amber-300">
                ဗဟုသုတအဆင့်သာ
              </div>
              <div className="text-[10px] text-amber-800 dark:text-amber-400 mt-0.5">
                အရေးတကြီးမေးခွန်းများအတွက် ရှေ့နေနှင့် တိုင်ပင်ပါ။
              </div>
            </div>
          </div>
        </section>

        {/* Content Layout Grid (Explorer Left, Live Dynamic Assistant Right) */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Main Left Columns (Law Explorer & Browser) */}
          <section id="law-explorer-section" className="lg:col-span-7 flex flex-col gap-6">
            
            {/* Search Frame */}
            <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col gap-4">
              <div className="flex justify-between items-center">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-amber-500" />
                  ပုဒ်မများနှင့် ဥပဒေအညွှန်းများ ရှာဖွေရန်
                </h2>
                <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                  {filteredLaws.length} ခု တွေ့ရှိသည်
                </span>
              </div>

              {/* Search input field with Touch optimized target size */}
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 pointer-events-none" />
                <input 
                  type="text"
                  placeholder="ပုဒ်မနံပါတ် သို့မဟုတ် သော့ချက်စကားလုံး ရိုက်ရှာပါ... (ဥပမာ - ၃၇၉၊ ခိုး၊ လူသတ်၊ cheat)"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-11 pr-10 py-3 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 focus:border-amber-500/80 focus:ring-2 focus:ring-amber-500/10 rounded-2xl text-sm transition-all focus:outline-hidden text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600"
                />
                {searchTerm && (
                  <button 
                    onClick={() => setSearchTerm("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                  >
                    ရှင်းလင်းပါ
                  </button>
                )}
              </div>

              {/* Filter Tabs / Quick selection chips */}
              <div className="flex flex-wrap gap-1.5 border-t border-slate-100 dark:border-slate-800/60 pt-3">
                <button 
                  onClick={() => setSelectedCategory("all")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${selectedCategory === "all" ? "bg-amber-500 text-white shadow-xs" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/80"}`}
                >
                  အားလုံး
                </button>
                <button 
                  onClick={() => setSelectedCategory("penal")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${selectedCategory === "penal" ? "bg-amber-500 text-white shadow-xs" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/80"}`}
                >
                  ရာဇသတ်ကြီး ဥပဒေ (Penal)
                </button>
                <button 
                  onClick={() => setSelectedCategory("const")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${selectedCategory === "const" ? "bg-amber-500 text-white shadow-xs" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/80"}`}
                >
                  ဖွဲ့စည်းပုံအခြေခံဥပဒေ (Constitution)
                </button>
                <button 
                  onClick={() => setSelectedCategory("labor")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${selectedCategory === "labor" ? "bg-amber-500 text-white shadow-xs" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/80"}`}
                >
                  အလုပ်သမား ဥပဒေ (Labor)
                </button>
                <button 
                  onClick={() => setSelectedCategory("bookmarks")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all inline-flex items-center gap-1 ${selectedCategory === "bookmarks" ? "bg-amber-600 text-white shadow-xs" : "bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-slate-800/80"}`}
                >
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  မှတ်သားထားမှုများ ({bookmarks.length})
                </button>
              </div>
            </div>

            {/* List / Grid of preloaded law blocks */}
            <div className="flex flex-col gap-4">
              {filteredLaws.length > 0 ? (
                filteredLaws.map((law) => {
                  const isBookmarked = bookmarks.includes(law.id);
                  return (
                    <div 
                      key={law.id}
                      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs hover:shadow-md transition-all duration-300 group hover:border-amber-500/20"
                    >
                      {/* Top Badges */}
                      <div className="flex justify-between items-start gap-4 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold px-2.5 py-1 bg-amber-500/10 text-amber-700 dark:text-amber-400 rounded-lg">
                            ပုဒ်မ {law.sectionNo}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono tracking-wider">
                            ID: {law.sectionNoEn}
                          </span>
                        </div>

                        {/* Bookmark Button */}
                        <button 
                          onClick={(e) => toggleBookmark(law.id, e)}
                          title={isBookmarked ? "အမှတ်အသား ဖျက်သိမ်းပါ" : "အမှတ်အသား ပြုလုပ်ပါ"}
                          className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer text-slate-400 hover:text-amber-500"
                        >
                          {isBookmarked ? (
                            <BookmarkCheck className="h-5 w-5 text-amber-500" />
                          ) : (
                            <Bookmark className="h-5 w-5" />
                          )}
                        </button>
                      </div>

                      {/* Header Title */}
                      <h3 className="text-base font-bold text-slate-950 dark:text-white leading-snug group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                        {law.titleMy}
                      </h3>
                      <p className="text-xs text-slate-400 dark:text-slate-500 font-mono mt-0.5 mb-3">
                        {law.titleEn}
                      </p>

                      {/* Content Description */}
                      <p className="text-sm text-slate-600 dark:text-slate-350 leading-relaxed mb-4">
                        {law.description}
                      </p>

                      {/* Dynamic Penalties Details section if exists */}
                      {law.penalties && (
                        <div className="mb-4 p-3 bg-slate-50 dark:bg-slate-950/50 rounded-xl border border-slate-100 dark:border-slate-800/60">
                          <span className="text-xs font-bold text-red-600 dark:text-red-400 flex items-center gap-1.5 mb-1">
                            <Scale className="h-3.5 w-3.5 shrink-0" />
                            ပြစ်ဒဏ်နှင့် ပြစ်ဒဏ်ကန့်သတ်ချက်များ -
                          </span>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-sans font-medium">
                            {law.penalties}
                          </p>
                        </div>
                      )}

                      {/* Card Footer Actions & Reference */}
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/50 text-xs">
                        <span className="text-slate-500 font-medium flex items-center gap-1">
                          <FileText className="h-3.5 w-3.5 text-slate-400" />
                          {law.reference}
                        </span>
                        
                        {/* Ask AI Trigger Button - beautifully redirects to interaction box */}
                        <button
                          onClick={() => askAboutLaw(law)}
                          className="self-end sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-medium shadow-xs hover:shadow-md transition-all cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3" />
                          AI အားမေးမြန်းမှုတွင် ထည့်သွင်းပါ
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-10 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
                  <HelpCircle className="h-10 w-10 text-slate-300 dark:text-slate-700" />
                  <div>
                    <h3 className="font-bold text-slate-800 dark:text-white">ရှာဖွေမှုမတွေ့ရှိပါ</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      အခြားသော သော့ချက်စကားလုံး သို့မဟုတ် ပုဒ်မနံပါတ်များဖြင့် ကြိုးစားရှာဖွေကြည့်ပါ။
                    </p>
                  </div>
                  <button 
                    onClick={() => { setSearchTerm(""); setSelectedCategory("all"); }}
                    className="text-xs font-semibold px-3 py-1.5 bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400 rounded-lg hover:underline transition-all cursor-pointer mt-2"
                  >
                    ရှာဖွေမှုမူလအတိုင်းပြန်ထားပါ
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Right Column (Aesthetic Law Assist Chatbox - persistent and functional) */}
          <section id="ai-chat-box" className="lg:col-span-5 flex flex-col bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-md overflow-hidden sticky top-6">
            
            {/* Header of Chatbox with active breathing light */}
            <div className="bg-slate-950 dark:bg-slate-950/70 p-5 text-white flex justify-between items-center z-10">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-500 rounded-xl text-slate-950">
                  <Sparkles className="h-5 w-5 animate-pulse" />
                </div>
                <div>
                  <h2 className="text-sm font-bold tracking-tight">ဥပဒေရေးရာ AI လက်ထောက်</h2>
                  <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                    </span>
                    မြန်မာနိုင်ငံ တရားစီရင်ရေး အထောက်အကူပြု
                  </p>
                </div>
              </div>

              {/* Reset chat button */}
              <button 
                onClick={clearChatHistory}
                title="Chat သိမ်းဆည်းချက်များကို ဖျက်ပစ်ပါ"
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            {/* Main Chat Area scrollable container */}
            <div className="flex-1 p-5 overflow-y-auto max-h-[460px] md:max-h-[520px] space-y-4 bg-slate-50/50 dark:bg-slate-950/40">
              
              {messages.map((message) => (
                <div 
                  key={message.id}
                  className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div className={`max-w-[88%] rounded-2xl p-4 text-sm leading-relaxed shadow-xs border ${
                    message.role === "user" 
                      ? "bg-amber-500 text-white border-amber-600/10 font-medium" 
                      : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-200/50 dark:border-slate-800/80"
                  }`}>
                    {/* Role header for styling */}
                    <div className="flex items-center justify-between gap-6 mb-1.5 border-b border-white/10 dark:border-slate-800 pb-1 text-[10px] opacity-75">
                      <span className="font-bold flex items-center gap-1">
                        {message.role === "user" ? "သင် (User)" : "AI Assistant ⚖️"}
                      </span>
                      <span>
                        {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    {/* Formatted body */}
                    <div className="space-y-1 font-sans">
                      {message.role === "assistant" 
                        ? renderMessageContent(message.content) 
                        : <p className="whitespace-pre-wrap">{message.content}</p>
                      }
                    </div>
                  </div>
                </div>
              ))}

              {/* Typing Loader Indicator */}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800 max-w-[85%] rounded-2xl p-4 shadow-xs text-sm">
                    <div className="flex items-center gap-2 mb-2 pb-1 text-[10px] border-b border-slate-100 dark:border-slate-800 opacity-60">
                      <span className="font-bold">AI Assistant ⚖️</span>
                      <span>စဉ်းစားသုံးသပ်နေပါသည်...</span>
                    </div>
                    
                    <div className="flex items-center gap-2 py-1 text-slate-500 dark:text-slate-400">
                      <RefreshCw className="h-4 w-4 animate-spin text-amber-500" />
                      <span className="text-xs font-medium font-mono animate-pulse">
                        ဥပဒေဆိုင်ရာ ဆုံးဖြတ်ထုံးများနှင့် နှိုင်းယှဉ်ရှာဖွေနေပါသည် ...
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Quick Suggestion Chips (Touch Targets) */}
            <div className="p-4 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200/60 dark:border-slate-800/60">
              <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-2">
                လျင်မြန်စွာမေးမြန်းမှု ကြိုတင်သတ်မှတ်ချက်များ -
              </span>
              <div className="flex flex-wrap gap-2">
                <button 
                  onClick={() => handleSendChat(undefined, "သူတစ်ပါးပစ္စည်းခိုးယူမှု (ပုဒ်မ ၃၇၉) အရ ပေးဆောင်ရမည့် ထောင်ဒဏ်နှင့် ပြစ်ဒဏ်ကန့်သတ်ချက်များ")}
                  disabled={isLoading}
                  className="px-2.5 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300 rounded-xl font-medium shadow-xs transition-all cursor-pointer text-left truncate max-w-full disabled:opacity-40"
                >
                  📌 ခိုးမှု (ပုဒ်မ ၃၇၉) ပြစ်ဒဏ်
                </button>
                <button 
                  onClick={() => handleSendChat(undefined, "လိမ်လည်လှည့်ဖြားမှု (ပုဒ်မ ၄၂၀) အတွက် အမြင့်ဆုံးထောင်ဒဏ်နှင့် စည်းမျဉ်းများ")}
                  disabled={isLoading}
                  className="px-2.5 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300 rounded-xl font-medium shadow-xs transition-all cursor-pointer text-left truncate max-w-full disabled:opacity-40"
                >
                  📌 လိမ်လည်မှု (ပုဒ်မ ၄၂၀) ပြစ်ဒဏ်
                </button>
                <button 
                  onClick={() => handleSendChat(undefined, "လူပုံအလယ်တွင် အခြားသူတစ်ဦးအား မမှန်မကန် စွပ်စွဲ၍ အသရေဖျက်ဆဲဆိုပါက မည်သည့် ရာဇသတ်ကြီးပုဒ်မနှင့် ငြိစွန်းသလဲရှင်းပြပါ")}
                  disabled={isLoading}
                  className="px-2.5 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300 rounded-xl font-medium shadow-xs transition-all cursor-pointer text-left truncate max-w-full disabled:opacity-40"
                >
                  📌 အသရေဖျက်မှု (ပုဒ်မ ၄၉၉၊ ၅၀၀)
                </button>
                <button 
                  onClick={() => handleSendChat(undefined, "မြန်မာနိုင်ငံတွင် ယာဉ်ကို မဆင်မခြင်မောင်းနှင်၍ တိုက်မိပါက ချမှတ်နိုင်သော ပြစ်ဒဏ်ထောင်ဒဏ်များ")}
                  disabled={isLoading}
                  className="px-2.5 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300 rounded-xl font-medium shadow-xs transition-all cursor-pointer text-left truncate max-w-full disabled:opacity-40"
                >
                  📌 မဆင်မခြင် ယာဉ်မောင်းမှု ပြစ်ဒဏ်
                </button>
              </div>
            </div>

            {/* Input Submission Bar - Desktop/Mobile responsive and beautifully formatted */}
            <form 
              onSubmit={handleSendChat}
              className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex gap-2.5 items-center justify-between"
            >
              <input 
                type="text"
                placeholder="ပြစ်မှုဆိုင်ရာကိစ္စ သို့မဟုတ် ပုဒ်မများကို မြန်မာလိုမေးပါ..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={isLoading}
                className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500/10 rounded-2xl px-4 py-3 text-sm focus:outline-hidden text-slate-900 dark:text-white disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || isLoading}
                className="px-4 py-3 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 font-medium rounded-2xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>မေးပါ</span>
                <Send className="h-4 w-4" />
              </button>
            </form>

            {/* Footer warning info */}
            <div className="bg-slate-50 dark:bg-slate-950 p-3 border-t border-slate-200/50 dark:border-slate-800/80 text-[10px] text-center text-slate-400 leading-normal flex items-center justify-center gap-1">
              <AlertTriangle className="h-3 w-3 text-amber-500 shrink-0" />
              <span>ဥပဒေဆိုင်ရာ အကြံဉာဏ် မဟုတ်ပါ၊ အထွေထွေပညာပေးရန်သာ ရည်ရွယ်သည်။</span>
            </div>

          </section>

        </main>

        {/* Footer branding of application */}
        <footer className="text-center mt-12 pt-8 border-t border-slate-200/70 dark:border-slate-800/60 text-xs text-slate-400 dark:text-slate-500 font-mono flex flex-col sm:flex-row justify-between items-center gap-3">
          <div>
            ⚖️ မြန်မာနိုင်ငံ ဥပဒေဆိုင်ရာပုဒ်မများ အမေးအဖြေစနစ် (မြန်မာနိုင်ငံ တရားစီရင်ထုံးစနစ်ကို မှီငြမ်းသည်)
          </div>
          <div>
            © 2026 Myanmar Law Assistant Applet
          </div>
        </footer>

      </div>

      {/* Supabase Connection Setup Modal */}
      {isSupabaseModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full shadow-2xl p-6 relative my-8 text-slate-900 dark:text-slate-100">
            
            {/* Modal Header */}
            <div className="flex justify-between items-start mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-2xl">
                  <Database className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    Supabase Database ချိတ်ဆက်ရန် လမ်းညွှန်
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Supabase PostgreSQL Cloud Database ဖြင့် ဒေတာများ အမြဲတမ်း သိမ်းဆည်းရန်
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsSupabaseModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body / Steps */}
            <div className="space-y-6 text-sm text-slate-700 dark:text-slate-300">
              
              {/* Step 1: Create Supabase Project */}
              <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-sm">
                  <span className="w-6 h-6 rounded-full bg-emerald-500 text-white text-xs flex items-center justify-center">၁</span>
                  <span>Supabase အကောင့်နှင့် Project ဖန်တီးပါ</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed ml-8">
                  1. <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-emerald-600 dark:text-emerald-400 font-medium underline inline-flex items-center gap-1">supabase.com <ExternalLink className="h-3 w-3" /></a> သို့သွားပြီး အကောင့်အသစ်ဖွင့်ပါ (သို့မဟုတ်) Login ဝင်ပါ။<br />
                  2. <b>New Project</b> ကိုနှိပ်၍ Project အသစ်တစ်ခု ဖန်တီးပါ။
                </p>
              </div>

              {/* Step 2: Set API Keys */}
              <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 space-y-3">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-sm">
                  <span className="w-6 h-6 rounded-full bg-emerald-500 text-white text-xs flex items-center justify-center">၂</span>
                  <span>API Keys များကို .env တွင် ထည့်သွင်းပါ</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed ml-8">
                  Supabase Dashboard ၏ <b>Project Settings {'>'} API</b> မှ <b>Project URL</b> နှင့် <b>anon public key</b> ကို ကူးယူပြီး <code>.env</code> ဖိုင်ထဲတွင် ထည့်ပါ:
                </p>
                <div className="ml-8 relative bg-slate-900 text-emerald-400 font-mono text-xs p-3 rounded-xl overflow-x-auto border border-slate-800">
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(`VITE_SUPABASE_URL="https://your-project.supabase.co"\nVITE_SUPABASE_ANON_KEY="your-supabase-anon-key"`);
                      setCopiedEnv(true);
                      setTimeout(() => setCopiedEnv(false), 2000);
                    }}
                    className="absolute right-2 top-2 p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors cursor-pointer"
                    title="Copy env keys"
                  >
                    {copiedEnv ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                  </button>
                  <pre>{`VITE_SUPABASE_URL="https://your-project.supabase.co"\nVITE_SUPABASE_ANON_KEY="your-anon-key"`}</pre>
                </div>
              </div>

              {/* Step 3: Database Tables SQL Script */}
              <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-sm">
                    <span className="w-6 h-6 rounded-full bg-emerald-500 text-white text-xs flex items-center justify-center">၃</span>
                    <span>Database Tables SQL Script ခေတ္တ run ပေးပါ</span>
                  </div>
                  <button 
                    onClick={() => {
                      const sqlScript = `-- Supabase Table Setup for Myanmar Law Application
CREATE TABLE IF NOT EXISTS myanmar_laws (
  id TEXT PRIMARY KEY,
  section_no TEXT NOT NULL,
  section_no_en TEXT,
  title_my TEXT NOT NULL,
  title_en TEXT,
  category TEXT DEFAULT 'penal',
  description TEXT NOT NULL,
  penalties TEXT,
  reference TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS law_chat_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_query TEXT NOT NULL,
  ai_response TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);`;
                      navigator.clipboard.writeText(sqlScript);
                      setCopiedSql(true);
                      setTimeout(() => setCopiedSql(false), 2000);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-xs font-medium shadow-xs transition-colors cursor-pointer"
                  >
                    {copiedSql ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedSql ? "ကူးယူပြီးပါပြီ" : "SQL ကူးယူပါ"}</span>
                  </button>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed ml-8">
                  Supabase Dashboard ၏ <b>SQL Editor</b> သို့သွားပြီး အောက်ပါ SQL ကုဒ်ကို Paste လုပ်ကာ Run နှိပ်လိုက်ပါ:
                </p>
                <div className="ml-8 bg-slate-900 text-slate-200 font-mono text-[11px] p-3 rounded-xl max-h-40 overflow-y-auto border border-slate-800 leading-normal">
                  <pre>{`-- Supabase Tables for Myanmar Law App
CREATE TABLE IF NOT EXISTS myanmar_laws (
  id TEXT PRIMARY KEY,
  section_no TEXT NOT NULL,
  section_no_en TEXT,
  title_my TEXT NOT NULL,
  title_en TEXT,
  category TEXT DEFAULT 'penal',
  description TEXT NOT NULL,
  penalties TEXT,
  reference TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS law_chat_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_query TEXT NOT NULL,
  ai_response TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);`}</pre>
                </div>
              </div>

            </div>

            {/* Footer */}
            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button 
                onClick={() => setIsSupabaseModalOpen(false)}
                className="px-5 py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium rounded-xl text-xs hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
              >
                ပိတ်မည် (Close)
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
