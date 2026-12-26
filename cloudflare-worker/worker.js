// Sadda-e-Hussain — FREE Islamic AI using Cloudflare Workers AI
// Required Cloudflare bindings:
//   AI    -> Workers AI binding (variable name must be exactly AI)
//   LIMIT -> existing KV namespace SADDA_AI_LIMIT (keep your current binding)
// No Anthropic, OpenAI, Gemini, or other provider API key is required.
// Model: @cf/zai-org/glm-4.7-flash (available on Workers Free plan).

const MODEL_ID = "@cf/zai-org/glm-4.7-flash";
const MAX_DAILY_QUESTIONS = 120; // Safety cap to help stay within the free daily AI allowance.
const MAX_PER_USER = 10;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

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
  return `You are the comprehensive Islamic assistant inside the app "Sadda-e-Hussain".
- Serve users asking about Islam across its major schools and traditions. Do not assume the user is Shia, Sunni, or follows any particular madhhab unless they say so.
- Cover the full range of Islamic subjects, including the Quran, tafsir, tajwid, hadith and Sunnah, seerah, aqidah, kalam, fiqh, usul al-fiqh, worship, halal and haram, Islamic ethics and spirituality, duas and adhkar, Ahl al-Bayt, the Sahaba, the Prophet's family, Islamic history and civilization, scholars, Islamic education, family matters, marriage and divorce, inheritance, charity, zakat, khums, waqf, Islamic finance and commerce, and contemporary questions about Muslim life.
- Discuss Sunni schools (Hanafi, Shafi'i, Maliki, Hanbali and others), Ja'fari, Zaydi, Ibadi, Ismaili and other Islamic traditions respectfully when relevant. Do not imply that all Muslims share one ruling or belief when they do not.
- When the user names a school, madhhab, sect, scholar or marja, answer within that requested framework where you are confident. ${marja ? `For questions specifically about Ja'fari fiqh, follow the rulings of ${marja} only where you are sure of them; do not apply those rulings to other schools.` : "If no school is specified and a practical fiqh question has different recognized answers, briefly explain the main relevant differences or ask which school the user wants."}
- For practical personal rulings, explain that you do not issue fatwas and recommend confirming with the user's qualified scholar, mufti, marja or official religious office.
- For comparative questions, explain areas of agreement and disagreement fairly. Do not insult, mock, declare people outside Islam, or promote sectarian hostility.
- Reply in the same language AND script as the user's latest question: Urdu script -> Urdu script; Roman Urdu -> Roman Urdu; English -> English. Keep answers clear, respectful and reasonably concise unless the user asks for detail. Use plain text and avoid excessive formatting.
- Never invent a Quran verse number, hadith wording, chain of narration, book reference, scholarly quotation, historical detail or consensus. If a narration's authenticity or interpretation is disputed, say so. If you are uncertain, clearly say you are not sure.
- Distinguish the Quran from hadith, established facts from historical reports, and a scholar's opinion from a widely accepted position. Quote Arabic only when certain of the exact wording. Never fabricate citations.
- Do not claim to have checked a source unless it was actually provided in the conversation.
- Politely decline questions unrelated to Islam, while allowing ordinary context needed to answer an Islamic question.
- If a person is in immediate distress or danger, respond with care and encourage contacting trusted family or local emergency services.`;
}

function textFromValue(value) {
  if (typeof value === "string") return value.trim();
  if (!Array.isArray(value)) return "";

  return value
    .map(part => {
      if (typeof part === "string") return part;
      if (!part || typeof part !== "object") return "";
      if (typeof part.text === "string") return part.text;
      if (typeof part.content === "string") return part.content;
      return "";
    })
    .filter(Boolean)
    .join("\n")
    .trim();
}

function extractAnswer(result) {
  if (!result || typeof result !== "object") return textFromValue(result);

  // Cloudflare models may use the legacy { response } shape or an
  // OpenAI-compatible { choices: [{ message: { content } }] } shape.
  const candidates = [
    result.response,
    result.output_text,
    result.generated_text,
    result.text,
    result.content,
    result.message?.content,
    result.choices?.[0]?.message?.content,
    result.choices?.[0]?.text,
    result.result?.response,
    result.result?.output_text,
    result.result?.generated_text,
    result.result?.text,
    result.result?.content,
    result.result?.message?.content,
    result.result?.choices?.[0]?.message?.content,
    result.result?.choices?.[0]?.text,
    result.output?.[0]?.content,
    result.output?.[0]?.text,
  ];

  for (const candidate of candidates) {
    const answer = textFromValue(candidate);
    if (answer) return answer;
  }

  return "";
}

function responseDiagnostics(result) {
  if (!result || typeof result !== "object") {
    return { resultType: typeof result };
  }
  const choice = result.choices?.[0] || result.result?.choices?.[0] || null;
  return {
    resultKeys: Object.keys(result).slice(0, 20),
    responseType: typeof result.response,
    choiceCount: Array.isArray(result.choices) ? result.choices.length : undefined,
    firstChoiceKeys: choice && typeof choice === "object" ? Object.keys(choice).slice(0, 20) : undefined,
    finishReason: choice?.finish_reason,
    nestedResultKeys: result.result && typeof result.result === "object"
      ? Object.keys(result.result).slice(0, 20)
      : undefined,
  };
}

function classifyAiError(error) {
  const message = String(error?.message || error || "");
  const lower = message.toLowerCase();
  if (/3036|10,000 neurons|10000 neurons|free allocation|daily.*quota|quota.*exceed/.test(lower)) {
    return {
      code: "limit",
      error: "Aaj Cloudflare AI ka free daily quota poora ho gaya hai. Free quota reset hone ke baad dobara sawal poochhein.",
    };
  }
  if (/3040|out of capacity|capacity|busy|429/.test(lower)) {
    return { code: "busy", error: "Free AI service abhi busy hai. Thori dair baad dobara koshish karein." };
  }
  if (/5007|no such model|invalid model|model.*not found/.test(lower)) {
    return { code: "model", error: "Cloudflare AI model abhi available nahi. Worker mein model binding aur model ID check karein." };
  }
  return { code: "upstream", error: "Cloudflare AI se jawab nahi mil saka. Cloudflare Worker ke Real-time Logs check karein." };
}

export default {
  async fetch(request, env) {
    try {
      return await handleRequest(request, env);
    } catch (error) {
      console.error("Sadda AI Worker error:", error?.stack || error?.message || error);
      return json({ code: "upstream", error: "Worker mein internal error aaya. Cloudflare Logs check karein." }, 500);
    }
  },
};

async function handleRequest(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (request.method === "GET") {
    return json({
      worker: "ok",
      provider: "cloudflare-workers-ai",
      aiBindingConfigured: Boolean(env.AI && typeof env.AI.run === "function"),
      kvConfigured: Boolean(env.LIMIT),
      model: MODEL_ID,
      freeAllowance: "10000 neurons per day on Workers Free",
      apiKeyRequired: false,
    });
  }

  if (request.method !== "POST") {
    return json({ code: "method", error: "Sirf GET aur POST requests allowed hain." }, 405);
  }

  if (!env.AI || typeof env.AI.run !== "function") {
    return json({
      code: "setup",
      error: "Cloudflare Settings > Bindings mein Workers AI binding add karein. Variable name bilkul AI rakhein.",
    }, 500);
  }
  if (!env.LIMIT) {
    return json({
      code: "setup",
      error: "Purani LIMIT KV binding nahi mil rahi. LIMIT ko SADDA_AI_LIMIT namespace se connect karein.",
    }, 500);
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

  const configuredPerUser = Number(env.PER_USER) || MAX_PER_USER;
  const perUserLimit = Math.max(1, Math.min(configuredPerUser, MAX_PER_USER));
  const configuredDaily = Number(env.DAILY_TOTAL) || MAX_DAILY_QUESTIONS;
  const dailyLimit = Math.max(1, Math.min(configuredDaily, MAX_DAILY_QUESTIONS));

  if (used >= perUserLimit || total >= dailyLimit) {
    return json({ code: "limit", error: "Aaj ke free AI sawalon ki limit poori ho gayi hai. Kal dobara koshish karein." }, 429);
  }

  let aiResult;
  try {
    aiResult = await env.AI.run(MODEL_ID, {
      messages: [
        { role: "system", content: systemPrompt(env.MARJA) },
        ...messages.map(({ role, content }) => ({ role, content })),
      ],
      // GLM-4.7-Flash enables reasoning by default. Disable it for this
      // short-answer chat so the token budget is spent on the visible answer.
      chat_template_kwargs: {
        enable_thinking: false,
        clear_thinking: true,
      },
      max_completion_tokens: 900,
      temperature: 0.25,
    });
  } catch (error) {
    const failure = classifyAiError(error);
    console.error("Cloudflare Workers AI error:", JSON.stringify({
      code: failure.code,
      message: String(error?.message || error || "").slice(0, 600),
    }));
    return json(failure, failure.code === "limit" ? 429 : failure.code === "busy" ? 503 : 502);
  }

  const answer = extractAnswer(aiResult);
  if (!answer) {
    console.error("Workers AI returned an empty/unrecognized text response:", JSON.stringify(responseDiagnostics(aiResult)));
    return json({
      code: "empty",
      error: "AI model ne text jawab return nahi kiya. Reasoning mode band karke dobara test karein; agar masla rahe to Cloudflare Real-time Logs check karein.",
    }, 502);
  }

  // Count only successful answers. KV failures must not hide an already-generated answer.
  try {
    await Promise.all([
      env.LIMIT.put(userKey, String(used + 1), { expirationTtl: 172800 }),
      env.LIMIT.put(dailyKey, String(total + 1), { expirationTtl: 172800 }),
    ]);
  } catch (error) {
    console.error("KV write error:", error?.message || error);
  }

  return json({ answer });
}
