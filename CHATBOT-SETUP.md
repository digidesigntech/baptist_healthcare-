# AURA — chatbot setup

AURA is the AI assistant on the Baptist Healthcare website. It answers FAQs,
helps visitors pick a product, captures leads (name + phone → WhatsApp), and
connects people to a human (call / WhatsApp / email / enquiry page).

## How it fits together

```
Visitor ─▶ assets/chat.js  (the widget, runs in the browser)
                 │  POST /api/chat  { messages }
                 ▼
          api/chat.js       (your serverless backend — holds the API key)
                 │
                 ▼
          Claude API        (Anthropic)
```

**Why a backend?** An AI API key must never sit in website/browser code — anyone
could copy it and run up your bill. `api/chat.js` keeps the key in a private
server environment variable; the browser only ever talks to your own endpoint.

**Works before the backend is live.** Until you deploy the backend, the widget
automatically falls back to a built-in FAQ + contact handoff, so it's useful on
day one. Once the backend is deployed, answers become fully AI-powered.

## Deploy on Vercel (recommended — free tier is enough)

1. Create a free account at https://vercel.com and install the Vercel CLI
   (`npm i -g vercel`) — or use the Vercel dashboard's "Import Project".
2. Get an Anthropic API key at https://console.anthropic.com → **API Keys**.
3. In the project folder, install the one dependency and deploy:

   ```bash
   npm install
   vercel
   ```

4. In the Vercel dashboard → your project → **Settings → Environment Variables**,
   add:

   | Name                | Value                                   | Notes |
   |---------------------|-----------------------------------------|-------|
   | `ANTHROPIC_API_KEY` | `sk-ant-...` (your key)                  | Required. Keep secret. |
   | `CHAT_MODEL`        | `claude-haiku-4-5`                       | Optional. Default. Fast + low cost. Use `claude-opus-4-8` for higher-quality answers (more expensive). |
   | `ALLOWED_ORIGIN`    | `https://www.baptisthealthcare.in`      | Optional but recommended once live — locks the API to your domain. |

5. Redeploy (`vercel --prod`). The widget calls `/api/chat` on the same domain,
   so nothing else needs changing.

### Hosting the static site somewhere else?

If the website is hosted separately from the API (e.g. site on another host,
API on Vercel), set the full endpoint URL on each page **before** `chat.js` loads
— the pages already include this line, just change the value:

```html
<script>window.TULIA_CHAT = { endpoint: "https://your-api.vercel.app/api/chat" };</script>
<script src="assets/chat.js"></script>
```

## Cost

Haiku 4.5 (the default) is about **$1 per 1M input tokens / $5 per 1M output
tokens**. A typical short FAQ exchange is a few thousand tokens, so real-world
cost is a fraction of a cent per conversation. Set a monthly spend limit in the
Anthropic Console for peace of mind.

## Changing what AURA knows or says

- **Personality, facts, product list, rules** → edit the `SYSTEM` prompt in
  `api/chat.js`.
- **Offline fallback answers, quick-reply buttons, products** → edit the
  `PRODUCTS`, `STARTERS`, and `localAnswer()` sections in `assets/chat.js`.
- **Name / colours / icon** → top of `assets/chat.js` (name is "AURA", theme
  colours are the `--tc-*` CSS variables, the icon is the `FACE` SVG).

## Notes

- **Session history** is kept per browser tab (via `sessionStorage`), so the
  conversation follows the visitor as they browse between pages. It clears when
  they close the tab. No personal data is stored on any server by the widget.
- Lead capture routes the visitor's name, phone, and message into a pre-filled
  WhatsApp message to +91 73584 12905 — no database required. To store leads in a
  CRM or email instead, that's a small addition to `api/chat.js` (ask when ready).
