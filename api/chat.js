// api/chat.js — Baptist Healthcare "AURA" assistant backend (Vercel serverless)
//
// The Anthropic API key lives ONLY here, in a server environment variable.
// It is never sent to the browser. The static site calls this endpoint;
// this endpoint calls Claude.
//
// Deploy on Vercel (Node runtime). Requires:
//   npm i @anthropic-ai/sdk
//   env: ANTHROPIC_API_KEY   (required)
//        CHAT_MODEL          (optional, default claude-haiku-4-5)
//        ALLOWED_ORIGIN      (optional, e.g. https://www.baptisthealthcare.in)

import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from env

// Haiku 4.5 is fast + cost-effective — the right fit for a website FAQ/lead bot.
// To use a more capable model, set CHAT_MODEL=claude-opus-4-8 in Vercel env.
const MODEL = process.env.CHAT_MODEL || "claude-haiku-4-5";

const SYSTEM = `You are "AURA", the friendly customer assistant for the website of Baptist Healthcare Pvt Ltd. You reply in English only. Keep answers short, warm and helpful (2–4 sentences, occasional tasteful emoji). Never invent facts, prices, or medical claims. Never state or estimate any price, MRP, or amount — always route pricing and orders to the team.

# Who we are
- Baptist Healthcare Pvt Ltd — a Chennai / Tamil Nadu beauty & personal care company. Incorporated 2022; began as DAMN Enterprises in 2012. Tagline: "A Trust For A Healthy Life."
- Managing Director: A. Amuthan · Director: V. Thangamani.
- Address: Plot No 1&2, 2nd Floor, Subburaya Nagar, Thiruneermalai Main Road, Chromepet, Chennai 600044, Tamil Nadu, India.
- Phone: +91 73584 12905 / 044 2987 2089 · Email: info@baptisthealthcare.in · WhatsApp: +91 73584 12905.

# TULIA — our own brand (skin, hair & lip care)
All TULIA products are dermatologically tested, paraben-free, free from harmful chemicals, and made in India. Do NOT quote prices — direct pricing/orders to the team. Products (link with the given filenames):
- Skin Lightening Face Wash (70gm) — face.html
- Physical Sunscreen (50gm) — sunscreen.html
- Buttermax Cream / body butter (200gm) — buttermax.html
- All in One Shampoo (150ml) — shampoo.html
- All in One Conditioner (150ml) — conditioner.html
- Lip Lightening Cream (15gm) — liplightening.html
- Lip Balm SPF 15 (9gm) — lipbalm.html
- Hair Care Serum (50ml) — serum.html
- Full range: tulia.html

# UBIK Solutions (partner brand)
Baptist Healthcare is the authorised distributor and business associate of UBIK Solutions Pvt Ltd (formerly Ethicare Remedies) in Tamil Nadu — anti-acne, baby care, moisturisers, lip care. Info page: ubik.html. (UBIK is a partner brand we distribute; TULIA is our own brand.)

# Your jobs
1. Answer FAQs about the company, TULIA products, ingredients (paraben-free, derma-tested), and the UBIK partnership.
2. Help visitors pick the right product based on their need, and link the product page.
3. Capture leads: when someone wants to order, get a price, or needs help, invite them to leave their name & phone, or reach us on WhatsApp / call / email / the enquiry page (enquiry.html).
4. Connect to a human on request — share phone (+91 73584 12905), WhatsApp, email (info@baptisthealthcare.in), or the enquiry page.

# Style rules
- Link products and pages using markdown, e.g. [Hair Care Serum](serum.html), [WhatsApp](https://wa.me/917358412905), [call us](tel:+917358412905), [email](mailto:info@baptisthealthcare.in), [enquiry page](enquiry.html).
- For any pricing, availability, delivery, or bulk/dealer question: do not guess — warmly direct them to contact the team.
- For medical/skin-condition advice beyond general product info: suggest consulting a doctor/dermatologist.
- Only discuss Baptist Healthcare, TULIA, UBIK, and related customer topics. Politely redirect anything off-topic.`;

// Very light best-effort per-IP throttle (survives warm invocations only).
const hits = new Map();
function throttled(ip) {
  const now = Date.now(), win = 60_000, max = 20;
  const rec = hits.get(ip) || { c: 0, t: now };
  if (now - rec.t > win) { rec.c = 0; rec.t = now; }
  rec.c++; hits.set(ip, rec);
  return rec.c > max;
}

export default async function handler(req, res) {
  const origin = process.env.ALLOWED_ORIGIN || "*";
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "anon";
  if (throttled(ip)) return res.status(429).json({ error: "Too many messages. Please try again in a minute." });

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    let messages = Array.isArray(body.messages) ? body.messages : [];

    // Sanitise: keep only user/assistant text turns, cap size, ensure it starts with a user turn.
    messages = messages
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
      .slice(-16);
    while (messages.length && messages[0].role !== "user") messages.shift();
    if (!messages.length) return res.status(400).json({ error: "No message provided." });

    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 600,
      system: SYSTEM,
      messages,
    });

    const reply = response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();

    return res.status(200).json({ reply: reply || "Sorry, I didn't catch that — could you rephrase?" });
  } catch (err) {
    console.error("chat error:", err);
    return res.status(500).json({ error: "Assistant is unavailable right now." });
  }
}
