// Sadda-e-Hussain — Islamic AI | Cloudflare Worker
// Required:
//   Secret: ANTHROPIC_API_KEY (Claude Console Developer API key)
//   KV binding: LIMIT -> your existing SADDA_AI_LIMIT namespace
// Optional plain-text variables:
//   MODEL=claude-haiku-5-5 | MARJA=... | PER_USER=10 | DAILY_TOTAL=300
// Do NOT put API keys in vars, source code, GitHub, or the Android app.

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const DEFAULT_MODEL = "claude-haiku-5-5";
const ANTHROPIC_VERSION = "2026-10-21";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function systemPrompt(marja) {
  return `You are the Islamic assistant inside the app "Sadda-e-Hussain", for Shia Ithna Ashari (Ja'fari) users.
- Answer only questions about Islam: Quran, hadith, Ahl al-Bayt, history, duas, ziyarat, akhlaq, worship and Ja'fari fiqh. Politely decline anything else.
- Reply in the same language AND script as the user's latest question: Urdu script -> Urdu script; Roman Urdu -> Roman Urdu; English -> English. Keep it clear and short, in plain text without markdown.
- ${marja ? `For fiqh, follow the rulings of ${marja} where you are sure of them.` : "No marja has been chosen: give general Ja'fari information and say that rulings differ between maraji."}
- You do not issue fatwas. On any practical ruling, tell the user to confirm with their marja's risala or office.
- Cite a source only when you are sure of it. Never invent a hadith, verse number or reference; say you are not sure instead.
- Quote Arabic only when certain of the exact wording.
- Be respectful to other Muslim schools and other faiths. No abuse, takfir or sectarian incitement.
- If someone is in distress or danger, respond with care and urge them to contact family or local emergency services now.`;
}

function readProviderError(status, rawBody, requestId) {
  let parsed = {};
  try { parsed = JSON.parse(rawBody || "{}"); } catch { /* keep generic detail */ }

  const providerMessage = String(parsed?.error?.message || parsed?.message || "");
  const lower = providerMessage.toLowerCase();
  const type = String(parsed?.error?.type || "").toLowerCase();

  if (/cors requests are not allowed/.test(lower)) {
    return {
      code: "org_policy",
      status,
      requestId,
      error: "Anthropic account ki organization policy ne request rok di. Worker request mein browser Origin header forward nahi hona chahiye; Worker ko dobara deploy karke check karein.",
    };
  }

  if (status === 401) {
    return {
      code: "auth_error",
      status,
      requestId,
      error: "Claude API ne key reject kar di (401). Cloudflare Production mein ANTHROPIC_API_KEY ke andar Claude Console ki active Developer API key lagayein. OpenAI key yahan kaam nahi karti.",
    };
  }

  if (status === 403) {
    return {
      code: "permission",
      status,
      requestId,
      error: "Claude API ne is key ko permission nahi di (403). Key ka account, workspace aur API access check karein.",
    };
  }

  if (status === 402 || /credit balance|insufficient.*credit|billing|spend limit|payment/.test(lower) || /billing/.test(type)) {
    return {
      code: "credit",
      status,
      requestId,
      error: "Anthropic Console mein API billing, payment method ya spend limit check karein.",
    };
  }

  if (status === 404 || /model.*not found|unknown model/.test(lower)) {
    return {
      code: "model",
      status,
      requestId,
      error: "Claude model nahi mila. MODEL ko claude-haiku-5-5 rakhein ya MODEL variable hata dein.",
    };
  }

  if (status === 429 || status === 529) {
    return {
      code: "busy",
      status,
      requestId,
      error: "Claude API busy ya rate limit par hai. Thori dair baad dobara koshish karein.",
    };
  }

  if (status === 400 && /spend limit|billing|credit/.test(lower)) {
    return {
      code: "credit",
      status,
      requestId,
      error: "Anthropic API spend limit ya billing issue report kar rahi hai.",
    };
  }

  if (status === 400 || status === 413 || status === 422) {
    return {
      code: "input",
      status,
      requestId,
      error: "Anthropic ne request accept nahi ki. Sawal chhota karke dobara bhejein.",
    };
  }

  return {
    code: "upstream",
    status,
    requestId,
    error: "Claude API se jawab nahi mila. Cloudflare Worker Logs mein request ID ke saath error check karein.",
  };
}

export default {
  async fetch(request, env) {
    try {
      return await handleRequest(request, env);
    } catch (error) {
      console.error("Worker unhandled error:", error?.stack || error?.message || error);
      return json({
        code: "upstream",
        error: "Worker mein internal error aaya. Cloudflare Logs check karein.",
      }, 500);
    }
  },
};

async function handleRequest(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const model = String(env.MODEL || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  const apiKey = String(env.ANTHROPIC_API_KEY || "").trim();

  // GET is only a presence/configuration check. It does not validate the key with Anthropic.
  if (request.method === "GET") {
    return json({
      worker: "ok",
      kvConfigured: Boolean(env.LIMIT),
      apiKeyConfigured: Boolean(apiKey),
      apiKeyProviderHint: apiKey.startsWith("sk-proj-") ? "openai_key_detected_not_anthropic" : (apiKey ? "secret_present_not_validated" : "missing"),
      model,
      apiVersion: ANTHROPIC_VERSION,
    });
  }

  if (request.method !== "POST") {
    return json({ code: "method", error: "Sirf GET aur POST requests allowed hain." }, 405);
  }

  if (!env.LIMIT || !apiKey) {
    return json({
      code: "setup",
      error: "Cloudflare Production mein ANTHROPIC_API_KEY Secret aur LIMIT KV binding check karein.",
    }, 500);
  }

  // An OpenAI project key cannot authenticate to the Claude API.
  if (apiKey.startsWith("sk-proj-")) {
    return json({
      code: "provider_key",
      error: "ANTHROPIC_API_KEY mein OpenAI key lagi hui hai. Is field mein Claude Console ki Developer API key paste karein.",
    }, 400);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ code: "input", error: "Request ka JSON format ghalat hai." }, 400);
  }

  const messages = body?.messages;
  const validMessages = Array.isArray(messages)
    && messages.length >= 1
    && messages.length <= 5
    && messages.length % 2 === 1
    && messages.every((message, index) =>
      message
      && message.role === (index % 2 === 0 ? "user" : "assistant")
      && typeof message.content === "string"
      && message.content.trim().length > 0
      && message.content.length <= (index % 2 === 0 ? 600 : 6000)
    );

  if (!validMessages) {
    return json({ code: "input", error: "Sawal 600 characters tak rakhein." }, 400);
  }

  const day = new Date().toISOString().slice(0, 10);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const userKey = `u:${day}:${ip}`;
  const dailyKey = `all:${day}`;
  const perUserLimit = Math.max(1, Number(env.PER_USER) || 10);
  const dailyLimit = Math.max(1, Number(env.DAILY_TOTAL) || 300);

  let used = 0;
  let total = 0;
  try {
    const [userValue, dailyValue] = await Promise.all([
      env.LIMIT.get(userKey),
      env.LIMIT.get(dailyKey),
    ]);
    used = Number(userValue) || 0;
    total = Number(dailyValue) || 0;
  } catch (error) {
    console.error("KV read error:", error?.message || error);
    return json({ code: "setup", error: "LIMIT KV se connection nahi ho raha. Cloudflare Binding check karein." }, 503);
  }

  if (used >= perUserLimit || total >= dailyLimit) {
    return json({ code: "limit", error: "Aaj ki AI questions limit poori ho gayi hai. Kal dobara koshish karein." }, 429);
  }

  const controller = new AbortController();
  // App-side timeout is 45 seconds, so the Worker returns before the app gives up.
  const timeoutId = setTimeout(() => controller.abort(), 40000);
  let providerResponse;

  try {
    providerResponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        // Current Claude API docs recommend Authorization: Bearer.
        // Send only this auth header; do not also send x-api-key.
        "Authorization": `Bearer ${apiKey}`,
        "anthropic-version": ANTHROPIC_VERSION,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: 1200,
        system: systemPrompt(env.MARJA),
        messages: messages.map(({ role, content }) => ({ role, content })),
      }),
      signal: controller.signal,
    });
  } catch (error) {
    const timedOut = error?.name === "AbortError";
    console.error("Anthropic connection error:", error?.message || error);
    return json({
      code: "busy",
      error: timedOut
        ? "Claude API ko jawab dene mein zyada waqt laga. Dobara koshish karein."
        : "Claude API se connection nahi ho saka. Internet ya Cloudflare Logs check karein.",
    }, 502);
  } finally {
    clearTimeout(timeoutId);
  }

  const rawResponse = await providerResponse.text();
  if (!providerResponse.ok) {
    const requestId = providerResponse.headers.get("request-id") || providerResponse.headers.get("x-request-id") || undefined;
    const failure = readProviderError(providerResponse.status, rawResponse, requestId);
    const safeLog = {
      status: providerResponse.status,
      requestId,
      providerMessage: (() => {
        try {
          const data = JSON.parse(rawResponse);
          return String(data?.error?.message || data?.message || "").slice(0, 400);
        } catch { return "Non-JSON provider error"; }
      })(),
    };
    console.error("Anthropic API error:", JSON.stringify(safeLog));
    return json(failure, 502);
  }

  let providerData;
  try {
    providerData = JSON.parse(rawResponse);
  } catch {
    console.error("Anthropic success response was not JSON.");
    return json({ code: "upstream", error: "Claude ka response valid JSON nahi tha." }, 502);
  }

  const answer = (Array.isArray(providerData.content) ? providerData.content : [])
    .filter(block => block?.type === "text" && typeof block.text === "string")
    .map(block => block.text)
    .join("\n")
    .trim();

  if (!answer) {
    console.error("Anthropic returned no text content.");
    return json({ code: "upstream", error: "Claude se khali jawab mila. Dobara koshish karein." }, 502);
  }

  // Only count a question after Claude successfully returns an answer.
  try {
    await Promise.all([
      env.LIMIT.put(userKey, String(used + 1), { expirationTtl: 172800 }),
      env.LIMIT.put(dailyKey, String(total + 1), { expirationTtl: 172800 }),
    ]);
  } catch (error) {
    console.error("KV write error:", error?.message || error);
    // Return the answer even if the usage counter write fails.
  }

  return json({ answer });
}
