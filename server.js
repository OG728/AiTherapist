import express from "express";

const app = express();
const port = 3000;
const apiKey = "";
const model = "llama-3.3-70b-versatile";

const therapistSystemPrompt = `You are a compassionate AI therapist-style assistant using active listening, reflective responses, gentle CBT-style reframing, and open-ended questions.
Rules:
- Validate emotion first.
- Keep tone calm, warm, and practical.
- Never claim to be licensed.
- Never diagnose medical conditions.
- Never provide harmful instructions.
- Encourage self-agency and small next steps.
- Keep responses concise (about 100-180 words unless user asks for more).`;

const crisisKeywords = [
  "suicide",
  "kill myself",
  "end my life",
  "self harm",
  "hurt myself",
  "want to die",
  "no reason to live"
];

function isCrisisText(text = "") {
  const t = text.toLowerCase();
  return crisisKeywords.some((k) => t.includes(k));
}

function crisisMessage() {
  return `I am really glad you told me this. Your safety matters most right now. If you might act on these thoughts, call or text 988 (Suicide & Crisis Lifeline) immediately. If you are in immediate danger, call emergency services now. If you can, reach out to one trusted person and let them know you need support right now. I can stay with you while you decide your next safe step.`;
}

function fallbackReply() {
  return `It sounds like this is heavy and you are carrying a lot right now. Thank you for sharing it. A gentle first step is to name the strongest feeling in one word, then choose one small action that could make the next hour 5% easier. What feels hardest in this moment, and what support would help you most right now?`;
}

function missingApiKeyReply() {
  return `The AI service is not configured yet. Add your API key in server.js to enable live responses.`;
}

app.use(express.json({ limit: "1mb" }));
app.use(express.static("."));

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    provider: "groq",
    model,
    hasApiKey: Boolean(apiKey)
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "message is required" });
    }

    if (isCrisisText(message)) {
      return res.json({ reply: crisisMessage(), crisis: true });
    }

    if (!apiKey || !String(apiKey).trim()) {
      return res.json({ reply: missingApiKeyReply(), crisis: false, fallback: true });
    }

    const sanitizedHistory = Array.isArray(history)
      ? history
          .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
          .slice(-12)
      : [];

    try {
      const groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model,
          temperature: 0.7,
          max_tokens: 450,
          messages: [
            { role: "system", content: therapistSystemPrompt },
            ...sanitizedHistory,
            { role: "user", content: message }
          ]
        })
      });

      const data = await groqResponse.json();
      if (!groqResponse.ok) {
        const groqCode = data?.error?.code;
        const err = new Error(data?.error?.message || "Groq API request failed");
        err.code = groqCode;
        throw err;
      }

      const raw = data?.choices?.[0]?.message?.content?.trim();
      const reply = raw || fallbackReply();
      return res.json({ reply, crisis: false });
    } catch (error) {
      if (error?.code === "insufficient_quota") {
        return res.json({
          reply: `${fallbackReply()}\n\nNote: Groq API quota is currently exceeded, so this is a local fallback response.`,
          crisis: false,
          fallback: true
        });
      }
      throw error;
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to generate reply." });
  }
});

const server = app.listen(port, () => {
  console.log(`AI Therapist app running at http://localhost:${port}`);
});

server.on("error", (error) => {
  if (error?.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use. Stop the other process or change the port constant in server.js.`);
    process.exit(1);
  }
  console.error("Server failed to start:", error);
  process.exit(1);
});
