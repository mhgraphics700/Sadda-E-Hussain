# صدائے حسینؑ — updated source project

## اس مرحلے میں شامل تبدیلیاں
- Android native Friday-night Kumayl reminder at 8:00 PM device-local time.
- Notification channel and Android 13+ notification permission request.
- Reminder preference is saved natively and re-scheduled after device reboot.
- Native manual OTA update bridge is now exposed to the WebView.
- Native keep-screen-on bridge is exposed for the web UI to use.
- Champagne/gold theme palette added.
- Hadith-e-Kisa screen includes the existing Surah Yaseen tab, now containing all 83 Arabic ayahs and the supplied Allama Syed Zeeshan Haider Jawadi Urdu translation offline.
- Existing 11 mojzaat entries now include an additional detail/context note and a caution to verify narration details from cited sources.


## ورژن 1.2 — مرکزِ عبادات کی اندرونی سہولیات
- مرکزِ عبادات کے مرکزی کارڈ اب بیرونی ویب لنکس نہیں کھولتے؛ تمام انتخاب ایپ کے اندر مقامی اسکرین یا موجودہ ریڈر کھولتے ہیں۔
- قرآن کے حصے میں موجودہ پیکج کی سورۃ یٰسین (83 آیات) عربی اور فراہم کردہ اردو ترجمے کے ساتھ کھلتی ہے؛ مکمل قرآن اس پیکج میں موجود نہیں۔
- اسلامی مطالعہ میں صرف مقامی طور پر شامل سورۃ یٰسین، حدیثِ کساء، دعائیں/زیارات اور معجزات/فضائل کھلتے ہیں۔
- قبلہ فائنڈر GPS یا منتخب پاکستانی شہر سے قبلہ کا زاویہ نکالتا ہے؛ کمپاس تیر کے لیے فون کا absolute compass sensor درکار ہے۔
- اوقاتِ نماز ڈیوائس کی تاریخ اور ٹائم زون کے مطابق آف لائن تخمینہ دیتے ہیں؛ جعفری اور کراچی یونیورسٹی حساب منتخب کیے جا سکتے ہیں۔ اپنے مرجع یا مقامی مسجد کے اوقات سے تصدیق کریں۔
- GPS کے لیے Android coarse/fine location permission شامل کی گئی ہے۔
- مرجع کا انتخاب ایپ میں محفوظ رہتا ہے، مگر مکمل تصدیق شدہ فقہی ڈیٹا بیس اس پیکج میں شامل نہیں؛ ایپ غیر مصدقہ فتویٰ نہیں بناتی۔

## Important limitations / next development items
- This is a source-project update, not a verified release APK. The build could not be run here because Gradle distribution download and Android SDK are unavailable in this environment.
- Surah Yaseen Arabic and the user-supplied Jawadi Urdu translation are bundled offline; source wording follows the supplied PDF.
- The requested additional duas/ziyarat (Nudba, Tawassul, Sabah, Jamia Kabira, Ziyarat-e-Jamia, Munajat Shabaniyah), their full Arabic, Urdu translations, Roman Urdu and source verification are not all populated yet. Existing `tr` rendering support is present in `duas.js`/`index.html`.
- Qari audio URLs and synchronized word/line highlighting require licensed audio files/URLs and timestamp alignment data; none were supplied in the original project.
- Friday reminder is implemented; Ashura and Ramadan reminders still need a reliable Hijri calendar source and user-configurable local notification schedule.

## Build
Open the `MyGallery` folder in Android Studio and sync Gradle. Remove/replace `local.properties` with the SDK path on your own computer; it is intentionally excluded from this updated ZIP.

## اس مرحلے میں شامل کردہ تبدیلیاں
- ایپ کے مینو میں Admin Panel کا لنک شامل ہے؛ ایڈمن صفحہ `admin.html` میں ہے۔
- ایڈمن سے نوحے، معجزات اور دعاؤں/زیارات کا GitHub-based انتظام، draft، undo/redo، backup/restore اور publish موجود ہے۔
- دعا کے ریکارڈ میں عربی متن، اردو ترجمہ، Roman Urdu، فضیلت، مستحب وقت، قاری آڈیو URL اور ماخذ کے فیلڈز شامل کیے گئے؛ ایپ ریڈر یہ اضافی معلومات دکھا سکتا ہے۔
- GitHub token کو HTML میں hardcode نہیں کیا گیا، اور plaintext auto-login HTML export بند ہے۔ GitHub token صرف ایڈمن لاگ اِن میں خود درج کریں۔
- WebView میں صرف `api.github.com` اور `raw.githubusercontent.com` کو ایڈمن پبلش کے لیے اجازت دی گئی ہے؛ دیگر بیرونی نیٹ ورک درخواستیں بلاک رہتی ہیں۔
- Champagne/Gold تھیم اور پڑھتے وقت اسکرین روشن رکھنے کا ٹوگل شامل کیا گیا ہے۔

## دینی مواد سے متعلق احتیاط
ایپ کا رخ فقہِ جعفری اثنا عشری ہے۔ نئی دعا/زیارت، عربی متن، ترجمہ، فضیلت اور اوقات کو معتبر شیعہ مصادر (مثلاً مفاتیح الجنان، اصل زیارت/دعا کے نسخے، اور متعلقہ مستند حوالہ) سے جانچ کر ہی شائع کریں۔ مختلف نسخوں یا اسناد کے اختلاف کو ماخذ کے ساتھ واضح کریں؛ غیر مصدقہ فضائل یا آڈیو لنکس خودکار طور پر شامل نہیں کیے گئے۔

## باقی کام / حدود
- اس اپ ڈیٹ میں دعا و زیارت کے لیے ایڈمن فیلڈز اور ریڈر سپورٹ شامل ہے، مگر تمام مطلوبہ دعاؤں (ندبہ، توسل، صباح، جامعہ کبیرہ، زیارت جامعہ، مناجات شعبانیہ) کے مکمل عربی متن، مستند اردو ترجمے اور Roman Urdu کی مکمل تدوین/مراجعہ ابھی باقی ہے۔
- قاری آڈیو کا URL فی دعا محفوظ اور کھولا جا سکتا ہے؛ لفظ بہ لفظ آڈیو سنک/ہائی لائٹنگ شامل نہیں۔
- Ashura اور Ramadan کے الگ الگ native scheduled reminders، نماز کے اوقات، قبلہ، ہوم اسکرین widget مکمل offline سورۂ یٰسین متن/ترجمہ اب موجودہ یٰسین ٹیب میں شامل ہے۔
- Android APK کی build یہاں مکمل نہیں ہو سکی؛ سورس کی Java/Gradle compilation حقیقی Android SDK کے ساتھ الگ verify کرنا ضروری ہے۔

### سورۂ یٰسین: آف لائن عربی + علامہ جوادیؒ کا ترجمہ
- حدیثِ کساء اسکرین کے موجودہ `سورۃ یٰسین` ٹیب میں ہی مکمل سورہ دکھائی جاتی ہے؛ کوئی نئی اسکرین یا نیا مینو شامل نہیں کیا گیا۔
- عربی متن کی 83 آیات اور فراہم کردہ PDF میں موجود علامہ سید ذیشان حیدر جوادی کا اردو ترجمہ `yaseen.js` اور `yaseen-urdu.js` میں آف لائن محفوظ ہیں۔
- چار آیات کے حصوں میں ہر آیت عربی متن اور گول نمبر کے ساتھ inline-flow میں رہتی ہے؛ دستیاب جگہ کے مطابق ایک لائن میں ایک سے زیادہ آیات آ سکتی ہیں۔ ہر آیت کا اپنا اردو ترجمہ اسی آیت کے بالکل نیچے رہتا ہے؛ تراجم آپس میں نہیں ملائے جاتے۔ حصوں کے درمیان ہلکی جداکنندہ لکیر ہے۔
- عربی، اردو ترجمہ اور بسم اللہ ایک ہی مقامی `NotoNaskhArabic.ttf` فونٹ استعمال کرتے ہیں تاکہ دونوں زبانوں کا انداز یکساں رہے۔
- ایک مشترک A− / A+ کنٹرول عربی اور اردو دونوں کے فونٹ سائز کو بیک وقت چھوٹا/بڑا کرتا ہے؛ `اصل` بٹن default سائز بحال کرتا ہے۔
- ترجمہ ڈیفالٹ طور پر دکھتا ہے؛ اوپر موجود بٹن سے اسے چھپایا یا دوبارہ دکھایا جا سکتا ہے۔ ریڈر موجودہ ایپ کے Dark/Light theme variables استعمال کرتا ہے۔
- ترجمے کا حوالہ فراہم کردہ `Surah Ya-Sin in Urdu — علامہ جوادی` PDF ہے؛ پرانا فتح محمد جالندھری والا chunk data اب استعمال نہیں ہوتا۔


## Update 1.3 — UI and reading tools
- Removed the Marja-e-Taqleed selector from the worship center.
- Added a direct Daily A'maal button in the header; it opens the in-app worship tracker.
- Reworked the logo header into a balanced three-button stack on both sides.
- Unified font-size controls and added a translation visibility switch to the dua/ziyarat reader.
- Translation notice is shown for entries that do not yet include an Urdu translation; no placeholder translation is fabricated.


### Update 1.4 — Header button alignment
- Logo stays centered.
- Left button group is anchored to the left edge; right button group is anchored to the right edge.
- Responsive sizing added for narrow phones, tablets, and desktop widths.
