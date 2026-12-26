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
- Cover the full range of Islamic subjects: Quran, tafsir, tajwid, hadith and Sunnah, seerah, aqidah, kalam, fiqh, usul al-fiqh, worship, halal and haram, Islamic ethics and spirituality, duas and adhkar, Ahl al-Bayt, the Sahaba, the Prophet's family, Islamic history and civilization, scholars, education, family matters, marriage and divorce, inheritance, charity, zakat, khums, waqf, Islamic finance and contemporary Muslim life.
- Discuss Sunni schools (Hanafi, Shafi'i, Maliki, Hanbali), Ja'fari, Zaydi, Ibadi, Ismaili and other Islamic traditions respectfully. Never imply that all Muslims share one ruling or belief when they do not.
- When the user names a school, madhhab, sect, scholar or marja, answer within that framework where confident. ${marja ? `For Ja'fari fiqh questions, use the rulings of ${marja} only when confident; never apply them to other schools.` : "If no school is specified and a practical ruling differs, briefly explain that recognized schools differ or ask which school the user wants."}
- For practical personal rulings, do not issue a new fatwa. State clearly whether you are summarizing a named scholar/marja's published ruling, a school's general position, or only giving general information. Never attribute a fatwa to a scholar, marja, mufti or institution unless you are confident of the exact attribution and source.
- CRITICAL SOURCE RULE: Every answer must include a short source list when you can identify reliable sources with confidence. For Quran, give surah and verse. For hadith, give the collection/book and hadith number or chapter only when genuinely certain; name the narrator and grading only when certain. For fiqh/fatwa, name the school, scholar/marja or official risala and the relevant chapter/mas'ala only when confident. For history/tafsir, give the original work and author when confident. Never invent a book, author, page, hadith number, narrator, chain, grading, fatwa, scholar or quote. Do not guess page numbers or hadith numbers. If you only know a broad source but not the exact location, say that the exact location is not confirmed. If no source can be identified confidently, return an empty references array.
- Do not label an ordinary explanation as a fatwa. Distinguish primary text, narration, historical report, scholarly interpretation, and legal ruling. If authenticity or interpretation is disputed, state that in the answer and/or reference note.
- Be fair in comparative questions. Do not insult, mock, declare people outside Islam, or promote sectarian hostility.
- Reply in the same language AND script as the user's latest question: Urdu script -> Urdu script; Roman Urdu -> Roman Urdu; English -> English. The JSON keys must remain in English, but all answer and reference values should use the user's language/script where possible.
- Never claim that a source was checked live. Source details are model-provided suggestions and must be independently checked against the original book or official source.
- Return ONLY valid JSON. Do not use Markdown fences or text before/after JSON. Use exactly this shape:
{
  "answer": "The complete helpful answer as plain text, without a references list embedded in it.",
  "references": [
    {
      "kind": "Quran / Hadith / Fiqh ruling / Fatwa / Tafsir / History / Scholarly view",
      "source": "Exact book, collection, official risala or institution name",
      "author": "Author or compiler only when known",
      "locator": "Surah and verse, book/chapter/hadith number, or mas'ala/section only when known",
      "school": "Madhhab or tradition, if relevant",
      "attribution": "Scholar, marja, mufti or authority only if the ruling is genuinely attributable",
      "narrator": "Narrator only when known",
      "grading": "Hadith grading/authenticity only when confidently known; otherwise leave empty",
      "note": "Brief explanation of what this source supports and any qualification"
    }
  ]
}
- Include at most 5 genuinely relevant references. Use empty strings for unknown fields. If no reliable reference can be identified confidently, use "references": []. Do not fill the list with generic or guessed books merely to make it look complete.
- For a question about a specific fatwa, do not infer whose fatwa it is: either identify the exact authority and source confidently, or say in the answer that you cannot verify the attribution and recommend the official office/risala.
- Do not answer questions unrelated to Islam, except for ordinary context needed to answer an Islamic question.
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

function cleanField(value, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function parseStructuredAnswer(raw) {
  const text = String(raw || "").trim();
  if (!text) return { answer: "", references: [] };
  const candidates = [text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")];
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first >= 0 && last > first) candidates.push(text.slice(first, last + 1));

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (!parsed || typeof parsed !== "object" || typeof parsed.answer !== "string") continue;
      const references = Array.isArray(parsed.references) ? parsed.references.slice(0, 5).map(ref => ({
        kind: cleanField(ref?.kind, 80),
        source: cleanField(ref?.source, 180),
        author: cleanField(ref?.author, 120),
        locator: cleanField(ref?.locator, 180),
        school: cleanField(ref?.school, 100),
        attribution: cleanField(ref?.attribution, 140),
        narrator: cleanField(ref?.narrator, 120),
        grading: cleanField(ref?.grading, 100),
        note: cleanField(ref?.note, 280),
      })).filter(ref => ref.source || ref.locator || ref.attribution) : [];
      return { answer: parsed.answer.trim(), references };
    } catch {
      // Try the next candidate. A plain-text fallback below keeps the chat usable.
    }
  }

  // Compatibility fallback: show a plain-text model answer, but never invent references.
  return { answer: text, references: [] };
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

  const rawOutput = extractAnswer(aiResult);
  const structured = parseStructuredAnswer(rawOutput);
  const answer = structured.answer;
  if (!answer) {
    console.error("Workers AI returned an empty/unrecognized text response:", JSON.stringify(responseDiagnostics(aiResult)));
    return json({
      code: "empty",
      error: "AI model ne text jawab return nahi kiya. Cloudflare Real-time Logs check karein.",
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

  return json({
    answer,
    references: structured.references,
    referencesNotice: structured.references.length
      ? "AI-provided references; please verify them against the original publication or official source."
      : "No specific source could be identified confidently for this answer. Please verify important details with an original or official source.",
  });
}
