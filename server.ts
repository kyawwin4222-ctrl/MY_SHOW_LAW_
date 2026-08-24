import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { createClient } from "@supabase/supabase-js";

dotenv.config();

const app = express();
const PORT = 3000;

// Parse JSON request bodies
app.use(express.json());

// Initialize Supabase Client lazily
const getSupabase = () => {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (url && key && url !== "https://your-project.supabase.co") {
    try {
      return createClient(url, key);
    } catch (e) {
      console.error("Supabase init error:", e);
    }
  }
  return null;
};

// Initialize Gemini SDK with recommended user-agent header
let ai: GoogleGenAI | null = null;
try {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
} catch (error) {
  console.error("Failed to initialize Google Gen AI SDK:", error);
}

// Health check endpoint
app.get("/api/health", (req, res) => {
  const supabase = getSupabase();
  res.json({ 
    status: "ok", 
    aiInitialized: !!ai,
    hasApiKey: !!process.env.GEMINI_API_KEY,
    supabaseConfigured: !!supabase
  });
});

// API endpoint to query the Gemini AI about legal sections
app.post("/api/law-assistant", async (req, res) => {
  try {
    const { prompt, chatHistory } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: "မေးခွန်း သို့မဟုတ် ခေါင်းစဉ် ထည့်သွင်းပေးရန် လိုအပ်ပါသည်။" });
    }

    if (!ai) {
      // Lazy re-initialization try
      const apiKey = process.env.GEMINI_API_KEY;
      if (apiKey) {
        ai = new GoogleGenAI({
          apiKey,
          httpOptions: { headers: { "User-Agent": "aistudio-build" } }
        });
      } else {
        return res.status(503).json({ 
          error: "Gemini API Key ကို Settings > Secrets တွင် မသတ်မှတ်ရသေးပါ။ ကျေးဇူးပြု၍ API Key သတ်မှတ်ပေးပါ။" 
        });
      }
    }

    const systemInstruction = `You are a professional, helpful, and highly objective legal education assistant specializing in Myanmar Laws (မြန်မာနိုင်ငံ၏ ဥပဒေဆိုင်ရာပုဒ်မများ).
Your goal is to explain and clarify legal sections, penalty limits, civil or criminal codes, and general legal questions in a friendly, pedagogical, and simple manner.
Always write in elegant, clean, and grammatically correct Myanmar Unicode (မြန်မာဘာသာ). 
Follow these formatting rules:
- Use bullet points, bold headers, and empty lines to separate sections so the text is fully readable and formatted beautifully.
- Be clear and avoid confusing jargon where simple words can be used.
- Include the exact relevant penal code section references (e.g., ရာဇသတ်ကြီး ပုဒ်မ ၃၇၉၊ ပုဒ်မ ၄၂၀) when discussing crimes like theft, fraud, or defamation.
- Always append the following warning/disclaimers in Myanmar at the very end of your response:
"⚠️ **ဥပဒေဆိုင်ရာ အသိပေးချက်**
ဤဖော်ပြချက်များသည် အထွေထွေဗဟုသုတနှင့် ပညာပေးရည်ရွယ်ချက်အတွက်သာဖြစ်ပြီး တရားဝင်ဥပဒေဆိုင်ရာ အကြံဉာဏ် သို့မဟုတ် တရားရုံးလျှောက်လဲချက် မဟုတ်ပါ။ အရေးကြီးသော ကိစ္စရပ်များအတွက် သက်ဆိုင်ရာ ရှေ့နေ သို့မဟုတ် ဥပဒေပညာရှင်များနှင့်သာ တိုင်ပင်ဆွေးနွေးရန် အကြံပြုအပ်ပါသည်။"`;

    // Process chat history into content format for generateContent if needed
    // Or we can use the chat API
    // Let's pass the prompt. We can prepend simple historical context if present to keep it robust.
    let contents: any[] = [];
    if (chatHistory && Array.isArray(chatHistory) && chatHistory.length > 0) {
      // Append previous exchanges
      chatHistory.forEach(item => {
        contents.push({
          role: item.role === "user" ? "user" : "model",
          parts: [{ text: item.content }]
        });
      });
      // Append current user prompt
      contents.push({
        role: "user",
        parts: [{ text: prompt }]
      });
    } else {
      contents = [prompt];
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        systemInstruction,
        temperature: 0.7,
      },
    });

    const reply = response.text || "အချက်အလက်များကို မရယူနိုင်ပါ။ ကျေးဇူးပြု၍ ထပ်မံကြိုးစားကြည့်ပါ။";
    res.json({ reply });

  } catch (error: any) {
    console.error("Gemini API Error:", error);
    res.status(500).json({ 
      error: "AI တုံ့ပြန်မှု ရယူရာတွင် အမှားတစ်ခု ဖြစ်ပွားခဲ့ပါသည်။ ကျေးဇူးပြုပြီး ခေတ္တစောင့်ပြီး ထပ်ကြိုးစားပါ။", 
      details: error.message 
    });
  }
});

// Setup Vite development server or static file serving
async function setupVite() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Setting up Express in DEVELOPMENT mode with Vite Middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Setting up Express in PRODUCTION mode serving /dist...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
}

setupVite().catch((err) => {
  console.error("Vite setup error:", err);
});
