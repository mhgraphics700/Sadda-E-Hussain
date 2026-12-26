SADDA-E-HUSSAIN — FREE AI WORKER SETUP
======================================

AB CLAUDE / OPENAI API KEY KI ZAROORAT NAHI
-------------------------------------------
Ye naya Worker Cloudflare Workers AI ka free daily allowance use karta hai.
Workers Free plan par 10,000 Neurons rozana muft milte hain. Limit poori hone par
Free plan par AI requests ruk jati hain; is package ko chalane ke liye Anthropic
credits, OpenAI credits, Google API key ya kisi provider ki API key nahi chahiye.
Free quota unlimited nahi hai. Cloudflare ki current pricing aur limits yahan dekhein:
https://developers.cloudflare.com/workers-ai/platform/pricing/

MODEL
-----
@cf/zai-org/glm-4.7-flash
Ye multilingual model hai aur Cloudflare ke Free plan ke liye available models mein
shamil hai. Free plan par Workers AI ke 10,000 Neurons/day account-level allowance
ke andar istemal hota hai. Quota rozana 00:00 UTC par reset hota hai.

STEP 1 — PEHLE CLOUDFLARE PLAN CHECK KAREIN
-------------------------------------------
1. Cloudflare Dashboard kholein: https://dash.cloudflare.com/
2. Ensure karein ke aap Workers Free plan par hain.
3. Workers Paid plan par upgrade na karein agar aap bilkul free rehna chahte hain.
   Free plan ki daily AI allowance khatam hone par requests fail hongi; paid plan
   par free allowance se upar usage bill ho sakta hai.

STEP 2 — WORKER MEIN WORKERS AI BINDING ADD KAREIN
--------------------------------------------------
1. Cloudflare Dashboard > Workers & Pages kholein.
2. Apna existing Worker `sadda-e-hussain` select karein.
3. Settings > Bindings mein jayein.
4. Add binding par click karein.
5. Binding type `Workers AI` select karein.
6. Variable name bilkul `AI` rakhein (capital letters).
7. Save / Add binding karein.
8. Agar Cloudflare Deploy ka kahe to Deploy karein.

Official guide:
https://developers.cloudflare.com/workers-ai/configuration/bindings/

STEP 3 — PURANI KV BINDING KO NAHI CHHERNA
------------------------------------------
Settings > Bindings mein KV binding ka naam `LIMIT` hi rehna chahiye.
Ye aapke existing `SADDA_AI_LIMIT` namespace se connected rehni chahiye.
Isay delete na karein, naya KV namespace banane ki zaroorat nahi.

STEP 4 — NAYA WORKER CODE DEPLOY KAREIN
---------------------------------------
1. Is ZIP mein `worker.js` file kholein.
2. Poori file copy karein.
3. Cloudflare > Workers & Pages > sadda-e-hussain > Edit Code kholein.
4. Purana Worker code poora replace karke naya code paste karein.
5. Deploy dabayein.

STEP 5 — PURANI API SETTINGS
----------------------------
Is naye Worker ko in cheezon ki zaroorat nahi:
- ANTHROPIC_API_KEY
- OPENAI_API_KEY
- MODEL=claude-haiku-5-5

Aap in purani settings ko remove kar sakte hain. Naye code mein ye use nahi hotin.
API key ko GitHub ya app mein add bilkul na karein.

STEP 6 — WORKER HEALTH CHECK
----------------------------
Browser mein ye URL kholein:
https://sadda-e-hussain.mhcheena786.workers.dev/

Expected response mein ye values honi chahiye:
- worker: ok
- provider: cloudflare-workers-ai
- aiBindingConfigured: true
- kvConfigured: true
- model: @cf/zai-org/glm-4.7-flash
- apiKeyRequired: false

Agar aiBindingConfigured false aaye to Step 2 dobara check karein.

STEP 7 — REAL CHAT TEST
-----------------------
Windows PowerShell mein is folder ke andar ye command chalayein:
powershell -ExecutionPolicy Bypass -File .\Test-Worker.ps1

Ya app mein ye sawal bhejein:
Hadith-e-Kisa ki fazilat kya hai?

EXPECTED BEHAVIOUR
------------------
- Jawab Urdu script, Roman Urdu ya English mein user ke sawal ke mutabiq hoga.
- App ka existing request/response format {messages} -> {answer} hi rahega.
- GitHub index.html aur Android APK ko sirf AI provider change karne ke liye update
  karne ki zaroorat nahi, kyun ke dono pehle se isi Worker URL ko call karte hain.
- Per user daily limit maximum 10 aur total daily question safety cap maximum 120 hai.
  Agar Cloudflare dashboard mein PER_USER ya DAILY_TOTAL zyada set hon to code inhen
  phir bhi 10 aur 120 se upar nahi jane dega.

ERRORS
------
- aiBindingConfigured false / code=setup: Workers AI binding ka naam AI check karein.
- kvConfigured false / code=setup: LIMIT KV binding aur SADDA_AI_LIMIT namespace check karein.
- code=limit: Aaj ki question limit ya Cloudflare free daily Neurons quota poori ho gayi.
- code=busy: Model capacity temporarily available nahi; kuch dair baad retry karein.
- code=model: Model ID ya model availability ka issue; Cloudflare model catalog check karein.
- code=upstream: Cloudflare Worker ke Real-time Logs check karein.

SECURITY
--------
Aapne pehle chat mein OpenAI `sk-proj-...` key share ki thi. Us key ko OpenAI
Dashboard par revoke kar dein. Naye free Worker mein kisi API key ki zaroorat nahi.

Useful official pages:
Workers AI pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
GLM-4.7-Flash model: https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/
Workers AI binding: https://developers.cloudflare.com/workers-ai/configuration/bindings/


LATEST UPDATE — TAMAM ISLAMI MAUZUAAT AUR MASALIK
-------------------------------------------------
Ab AI sirf Shia/Jafariya sawalat tak mehdood nahi. Updated system prompt Islam ke wasee
mawzuaat aur mukhtalif Islami riwayaat ko cover karta hai, misaal ke taur par:
- Quran, tafseer, tajwid, hadith, Sunnat aur seerat
- Aqaid, fiqh, ibadat, halal-o-haram aur Islami akhlaq
- Sunni fiqhi schools (Hanafi, Shafi'i, Maliki, Hanbali)
- Ja'fari, Zaydi, Ibadi, Ismaili aur doosri Islami riwayaat
- Ahl-e-Bayt, Sahaba, Islamic history, duas, azkar aur spirituality
- Nikah, talaq, wirasat, zakat, khums, tijarat aur Islamic finance
- Aaj ke daur ke Islami aur Muslim muashray se mutaliq sawalat

AI user ke bataye hue maslak/school ke mutabiq jawab dene ki koshish karega. Agar
fiqhi maslay mein ikhtilaf ho aur user ne school nahi bataya, to aham recognized
views ko alag alag wazeh karega. Ye mufti ya marja ka badal nahi; personal fatwa
ke liye apne qualified alim, mufti ya marja se tasdeeq zaroor karein.

Is update ke liye sirf worker.js ko Cloudflare mein replace karke Deploy karein.
AI aur LIMIT bindings ko change karne ki zaroorat nahi.
