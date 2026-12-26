SADDA-E-HUSSAIN — CLOUDFLARE WORKER (FINAL SETUP)
==================================================

AHEM SECURITY NOTE
------------------
Aapne chat mein jo key `sk-proj-...` format mein paste ki thi woh OpenAI project key hai, Claude key nahi. Woh key chat mein expose ho chuki hai, is liye OpenAI Platform par ja kar usay REVOKE karein aur agar zaroorat ho to nayi key banayein. Is Worker mein OpenAI key use nahi hoti.

1) CLAUDE API KEY BANAYEIN
-------------------------
1. https://platform.claude.com/keys/api-keys open karein.
2. Claude Console mein sign in karein.
3. Create Key par click karein.
4. Developer API Key banayein (Admin API Key nahi).
5. Name rakh dein: Sadda-E-Hussain-Cloudflare
6. Expiry mein agar longer option available ho to apni zaroorat ke mutabiq choose karein. Agar 30 days hi select hai to key 30 din baad expire hogi; expiry se pehle nayi key bana kar Cloudflare Secret replace karna hoga.
7. Create ke baad key copy karein. Key kisi ko na bhejein aur GitHub/code mein na rakhein.

2) CLOUDFLARE SECRET SET KAREIN
-------------------------------
1. Cloudflare Dashboard kholein.
2. Workers & Pages > sadda-e-hussain > Settings > Variables and Secrets par jayein.
3. Environment mein Production select karein. Aapki live app isi production Worker URL ko call karti hai.
4. Add variable / Edit par click karein.
5. Type: Secret
6. Key/Name: ANTHROPIC_API_KEY
7. Value: Claude Console se abhi banayi hui Developer API Key paste karein.
8. Save karein aur Deploy zaroor karein.

Yaad rakhein:
- `ANTHROPIC_API_KEY` mein sirf Claude Console wali Developer API key jayegi.
- `OPENAI_API_KEY` is Worker ke liye zaroori nahi. OpenAI ki `sk-proj-...` key yahan paste na karein.
- API key ko `vars`, JSON file, GitHub ya app ke andar kabhi na rakhein. Secret type hi use karein.

3) KV BINDING CHECK KAREIN
--------------------------
Settings > Bindings mein pehle se mojood KV namespace ko rehne dein.
Binding ka naam bilkul `LIMIT` hona chahiye, aur woh aapke existing `SADDA_AI_LIMIT` namespace se connected ho.
Naya namespace banane ya existing binding delete karne ki zaroorat nahi.

4) OPTIONAL VARIABLES
---------------------
Agar ye variables pehle se hain to inki values check karein:
MODEL=claude-haiku-5-5
PER_USER=10
DAILY_TOTAL=300
MARJA= (optional; agar set karna ho to sirf naam)

Agar MODEL variable nahi hai to Worker khud claude-haiku-5-5 use karega. Agar MODEL kisi purane/ghalat model par set hai to usay claude-haiku-5-5 kar dein.

5) WORKER CODE DEPLOY KAREIN
----------------------------
1. Is package mein cloudflare-worker/worker.js file kholein.
2. Poori file ka code copy karein.
3. Cloudflare > Workers & Pages > sadda-e-hussain > Edit Code kholein.
4. Purana code poora select karke naya code paste karein.
5. Deploy par click karein.
6. Deploy complete hone ke baad live Worker URL browser mein kholein:
   https://sadda-e-hussain.mhcheena786.workers.dev/

GET health check kuch is tarah aana chahiye:
{
  "worker": "ok",
  "kvConfigured": true,
  "apiKeyConfigured": true,
  "model": "claude-haiku-5-5"
}

apiKeyConfigured=true ka matlab sirf Secret mojood hai; is se API key ki validity confirm nahi hoti. Actual validity POST test se check hoti hai.

6) REAL API TEST
----------------
Windows PowerShell mein package ki Test-Worker.ps1 file chala sakte hain:

powershell -ExecutionPolicy Bypass -File .\Test-Worker.ps1

Ya app mein AI chat khol kar ye sawal bhejein:
Hadith-e-Kisa ki fazilat kya hai?

Agar answer aa jaye to Claude API successfully connect ho gayi.

7) ERROR KA MATLAB
------------------
- code=provider_key: ANTHROPIC_API_KEY mein OpenAI key lagi hui hai. Claude Developer API key paste karein.
- code=auth_error / 401: key invalid, revoked, expired, ya ghalat Production environment mein hai. Claude key ko dobara copy karke Secret replace karein.
- code=permission / 403: key/account/workspace permission check karein.
- code=credit / 402: Claude Console mein API billing/payment/spend limit check karein.
- code=model / 404: MODEL ko claude-haiku-5-5 karein ya MODEL variable hata dein.
- code=limit / 429: daily quota poori ho gayi.

8) WEBSITE AUR ANDROID APP
--------------------------
Aapke bheje hue GitHub index.html aur Android app ke assets/index.html mein AI_URL pehle se isi Worker URL par set hai. Android MainActivity mein bhi is Worker domain ki network permission mojood hai. Is liye sirf Worker fix deploy karne ke baad aam tor par GitHub site ya APK dobara build karne ki zaroorat nahi.

Agar test fail ho to sirf error JSON bhejein. API KEY, password ya Secret kabhi share na karein.
