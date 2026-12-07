# GitHub पर अपलोड और Website चालू करने के आसान स्टेप (Android फ़ोन से)

**ज़रूरी:** GitHub फ़ोल्डर सीधे अपलोड नहीं करने देता, इसलिए फ़ोल्डर-दर-फ़ोल्डर अपलोड करना है।

## 1. तैयारी
1. ZIP फ़ाइल फ़ोन में डाउनलोड करें।
2. *Files by Google* ऐप में ZIP खोलें → **Extract** दबाएँ।
3. Files ऐप के menu (⋮) → **Settings** में *Show hidden files* ऑन करें (`.gitignore` और `.github` दिखने के लिए)।

## 2. GitHub खाता और Repository
1. Chrome में github.com खोलें → Sign up / Login।
2. ऊपर **+** → **New repository**।
3. नाम लिखें: `ai-trading-bot` → **Public** चुनें → **Create repository**।

## 3. Pages सेटिंग (पहले यह कर लें)
1. Repository में **Settings** → **Pages**।
2. *Build and deployment* → **Source** में **GitHub Actions** चुनें।

## 4. फ़ाइलें अपलोड करें
हर बार नीचे दिया लिंक Chrome के address bar में लिखें (`YOURNAME` की जगह अपना GitHub username), फ़ाइलें चुनें, फिर नीचे **Commit changes**।

| क्रम | लिंक के अंत में | कौन-सी फ़ाइलें चुनें |
|---|---|---|
| 1 | `.../upload/main` | package.json, vite.config.js, index.html, .gitignore, README.md, README_HINDI.md |
| 2 | `.../upload/main/src` | main.jsx, App.jsx, utils.js |
| 3 | `.../upload/main/src/engine` | engine फ़ोल्डर की सब फ़ाइलें |
| 4 | `.../upload/main/src/pages` | pages की सब फ़ाइलें |
| 5 | `.../upload/main/src/components` | components की सब फ़ाइलें |
| 6 | `.../upload/main/src/services` | api.js |
| 7 | `.../upload/main/src/styles` | app.css |
| 8 | `.../upload/main/public` | favicon.svg |
| 9 | `.../upload/main/.github/workflows` | deploy.yml |

पूरा लिंक ऐसा होगा: `https://github.com/YOURNAME/ai-trading-bot/upload/main/src/pages`

अगर किसी लिंक पर folder नहीं बनता: **Add file → Create new file** दबाएँ, नाम में पूरा path लिखें (जैसे `src/pages/Dashboard.jsx`), फ़ाइल का कोड copy-paste करें, **Commit** करें।
`backend` फ़ोल्डर अभी ज़रूरी नहीं है, बाद में अपलोड कर सकते हैं।

## 5. Website चालू करें
1. Repository में **Actions** टैब खोलें। *Deploy to GitHub Pages* चलता दिखेगा। 2–3 मिनट रुकें, हरा ✓ आना चाहिए।
2. लाल ✗ आए तो उस पर क्लिक करके **Re-run all jobs** दबाएँ (सब फ़ाइलें अपलोड होने के बाद)।
3. Website का पता: `https://YOURNAME.github.io/ai-trading-bot/`
4. इसे Chrome में खोलें → menu (⋮) → **Add to Home screen**।

## 6. टेस्ट कैसे करें
- ऊपर *SIMULATED DATA* लिखा दिखेगा। यह असली भाव नहीं हैं।
- Dashboard पर **Start paper bot** दबाएँ। कुछ मिनट में bot paper trades खोलेगा और Trades टैब में दिखेंगे।
- Settings में WhatsApp commands का टेस्ट कर सकते हैं (यह सिर्फ़ फ़ोन के अंदर चलता है)।

**याद रखें:** यह सिर्फ़ पेपर ट्रेडिंग है। असली पैसे का कोई ऑर्डर नहीं जाता। असली डेटा, Dhan और WhatsApp के लिए अलग backend और API keys चाहिए।
