/* ==========================================================================
   AURA — Baptist Healthcare chat widget (session-persistent)
   Self-contained. Injects its own styles + DOM. English only.
   - Talks to your own serverless backend (see api/chat.js) at CHAT.endpoint
   - Falls back to a built-in FAQ + contact handoff if the backend is
     unreachable or not yet deployed, so the widget is useful on day one.
   Configure (optional) before this script loads:
     <script>window.BH_CHAT = { endpoint: "/api/chat" };</script>
   ========================================================================== */
(function () {
  "use strict";
  if (window.__tuliaChatLoaded) return;
  window.__tuliaChatLoaded = true;

  var CFG = window.BH_CHAT || window.TULIA_CHAT || {};
  var ENDPOINT = CFG.endpoint || "/api/chat";
  var PHONE = "+917358412905";        // display / tel
  var PHONE_LANDLINE = "04429872089";
  var WHATSAPP = "917358412905";      // wa.me number, no +
  var EMAIL = "info@baptisthealthcare.in";

  /* ----- knowledge for the local fallback (backend has its own copy) ----- */
  var PRODUCTS = [
    { n: "Skin Lightening Face Wash", u: "face.html", k: ["face wash","lighten","brighten","cleanser","skin"] },
    { n: "Physical Sunscreen", u: "sunscreen.html", k: ["sunscreen","spf","sun","uv"] },
    { n: "Buttermax Cream", u: "buttermax.html", k: ["buttermax","body butter","cream","moistur","dry skin"] },
    { n: "All in One Shampoo", u: "shampoo.html", k: ["shampoo","hair wash"] },
    { n: "All in One Conditioner", u: "conditioner.html", k: ["conditioner"] },
    { n: "Lip Lightening Cream", u: "liplightening.html", k: ["lip lighten","dark lips","pigment"] },
    { n: "Lip Balm SPF 15", u: "lipbalm.html", k: ["lip balm","chapped","lips"] },
    { n: "Hair Care Serum", u: "serum.html", k: ["serum","frizz","hair care","hair fall"] }
  ];

  var STARTERS = [
    { t: "Browse products", a: "products" },
    { t: "Help me choose", a: "choose" },
    { t: "Where to buy", a: "buy" },
    { t: "Talk to a human", a: "human" }
  ];

  var messages = []; // {role, content} conversation for the API (model context)
  var hist = [];     // rendered transcript for session persistence
  var opened = false, sending = false, teaserShown = false, replaying = false;
  var STORE = "auraChat";
  function save() {
    if (replaying) return;
    try { sessionStorage.setItem(STORE, JSON.stringify({ v: 1, messages: messages.slice(-24), hist: hist.slice(-40) })); } catch (e) {}
  }

  /* ------------------------------- styles ------------------------------- */
  var css = "\
  .tc-root{--tc-rose:#A85D67;--tc-terra:#D98E73;--tc-plum:#43272C;--tc-cream:#FBF1EA;--tc-ivory:#FDF8F4;--tc-blush:#F3D2D3;--tc-muted:#8C7378;--tc-line:rgba(67,39,44,.12);font-family:'Manrope',system-ui,-apple-system,Segoe UI,Roboto,sans-serif;}\
  .tc-root *{box-sizing:border-box;}\
  .tc-launch{position:fixed;right:22px;bottom:22px;z-index:2147483000;width:62px;height:62px;border:none;border-radius:50%;cursor:pointer;background:linear-gradient(135deg,var(--tc-rose),var(--tc-terra));box-shadow:0 14px 34px rgba(168,93,103,.44);display:grid;place-items:center;transition:transform .25s ease,box-shadow .25s;}\
  .tc-launch:hover{transform:translateY(-3px) scale(1.04);box-shadow:0 20px 42px rgba(168,93,103,.5);}\
  .tc-launch svg{width:32px;height:32px;transition:opacity .2s,transform .2s;position:absolute;overflow:visible;}\
  .tc-launch .tc-ic-close{width:24px;height:24px;stroke:#fff;fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;}\
  @keyframes tc-blink-eyes{0%,90%,100%{transform:scaleY(1);}95%{transform:scaleY(.1);}}\
  .tc-launch .tc-eyes{transform-origin:center 41%;animation:tc-blink-eyes 5s infinite;}\
  .tc-launch:hover .tc-face{animation:tc-boing .5s ease;}\
  @keyframes tc-boing{0%,100%{transform:none;}30%{transform:translateY(-2px) scale(1.05);}60%{transform:translateY(1px) scale(.98);}}\
  .tc-launch .tc-ic-close{opacity:0;transform:rotate(-40deg) scale(.6);}\
  .tc-root.tc-open .tc-launch .tc-ic-chat{opacity:0;transform:rotate(40deg) scale(.6);}\
  .tc-root.tc-open .tc-launch .tc-ic-close{opacity:1;transform:none;}\
  .tc-dot{position:absolute;top:-2px;right:-2px;width:16px;height:16px;border-radius:50%;background:#4caf50;border:2px solid #fff;}\
  .tc-teaser{position:fixed;right:96px;bottom:34px;z-index:2147482999;max-width:230px;background:#fff;color:var(--tc-plum);border:1px solid var(--tc-line);border-radius:16px 16px 4px 16px;padding:12px 14px;font-size:13.5px;line-height:1.45;box-shadow:0 16px 40px rgba(67,39,44,.18);animation:tc-pop .35s ease;cursor:pointer;}\
  .tc-teaser b{display:block;font-weight:700;margin-bottom:2px;}\
  .tc-teaser .tc-x{position:absolute;top:-8px;right:-8px;width:22px;height:22px;border-radius:50%;background:var(--tc-plum);color:#fff;border:none;font-size:13px;line-height:1;cursor:pointer;}\
  .tc-panel{position:fixed;right:22px;bottom:96px;z-index:2147483000;width:380px;max-width:calc(100vw - 32px);height:600px;max-height:calc(100vh - 130px);background:var(--tc-ivory);border:1px solid var(--tc-line);border-radius:22px;box-shadow:0 30px 70px rgba(67,39,44,.3);display:flex;flex-direction:column;overflow:hidden;opacity:0;transform:translateY(16px) scale(.98);pointer-events:none;transition:opacity .28s ease,transform .28s ease;}\
  .tc-root.tc-open .tc-panel{opacity:1;transform:none;pointer-events:auto;}\
  .tc-head{background:linear-gradient(135deg,var(--tc-rose),var(--tc-terra));color:#fff;padding:16px 18px;display:flex;align-items:center;gap:12px;}\
  .tc-ava{width:42px;height:42px;border-radius:14px;background:rgba(255,255,255,.2);display:grid;place-items:center;flex:none;}\
  .tc-ava svg{width:30px;height:30px;overflow:visible;}\
  .tc-head .tc-meta{flex:1;min-width:0;}\
  .tc-head b{font-family:'Fraunces',Georgia,serif;font-size:16.5px;font-weight:600;display:block;line-height:1.1;}\
  .tc-head small{font-size:11.5px;opacity:.9;display:flex;align-items:center;gap:6px;}\
  .tc-head small::before{content:'';width:7px;height:7px;border-radius:50%;background:#8ff0a4;box-shadow:0 0 0 3px rgba(143,240,164,.3);}\
  .tc-head .tc-min{background:rgba(255,255,255,.16);border:none;color:#fff;width:32px;height:32px;border-radius:9px;cursor:pointer;font-size:18px;line-height:1;flex:none;}\
  .tc-head .tc-min:hover{background:rgba(255,255,255,.28);}\
  .tc-body{flex:1;overflow-y:auto;padding:18px 16px 8px;scroll-behavior:smooth;}\
  .tc-body::-webkit-scrollbar{width:7px;}.tc-body::-webkit-scrollbar-thumb{background:var(--tc-blush);border-radius:8px;}\
  .tc-msg{display:flex;margin-bottom:12px;animation:tc-rise .3s ease;}\
  .tc-msg.tc-me{justify-content:flex-end;}\
  .tc-bub{max-width:82%;padding:11px 14px;font-size:14px;line-height:1.5;border-radius:16px;word-wrap:break-word;}\
  .tc-bot .tc-bub{background:#fff;color:var(--tc-plum);border:1px solid var(--tc-line);border-bottom-left-radius:5px;box-shadow:0 6px 16px rgba(67,39,44,.05);}\
  .tc-me .tc-bub{background:linear-gradient(135deg,var(--tc-rose),var(--tc-terra));color:#fff;border-bottom-right-radius:5px;}\
  .tc-bub a{color:var(--tc-rose);font-weight:700;text-decoration:underline;}\
  .tc-me .tc-bub a{color:#fff;}\
  .tc-bub p{margin:0 0 8px;}.tc-bub p:last-child{margin:0;}\
  .tc-chips{display:flex;flex-wrap:wrap;gap:8px;padding:2px 2px 14px;}\
  .tc-chip{background:#fff;border:1px solid var(--tc-line);color:var(--tc-rose);font-weight:600;font-size:13px;padding:8px 14px;border-radius:30px;cursor:pointer;font-family:inherit;transition:.18s;}\
  .tc-chip:hover{background:var(--tc-rose);color:#fff;border-color:var(--tc-rose);}\
  .tc-cards{display:grid;gap:8px;padding:2px 0 12px;}\
  .tc-card{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid var(--tc-line);border-radius:14px;padding:11px 13px;text-decoration:none;color:var(--tc-plum);font-size:13.5px;font-weight:600;transition:.18s;}\
  .tc-card:hover{border-color:var(--tc-rose);transform:translateX(3px);}\
  .tc-card .tc-ci{width:30px;height:30px;border-radius:9px;background:linear-gradient(150deg,var(--tc-cream),var(--tc-blush));display:grid;place-items:center;color:var(--tc-rose);flex:none;}\
  .tc-card .tc-ci svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2;}\
  .tc-typing{display:inline-flex;gap:4px;padding:13px 15px;}\
  .tc-typing span{width:7px;height:7px;border-radius:50%;background:var(--tc-blush);animation:tc-blink 1.2s infinite;}\
  .tc-typing span:nth-child(2){animation-delay:.2s;}.tc-typing span:nth-child(3){animation-delay:.4s;}\
  .tc-foot{padding:10px 12px 12px;border-top:1px solid var(--tc-line);background:var(--tc-ivory);}\
  .tc-inrow{display:flex;align-items:flex-end;gap:8px;background:#fff;border:1px solid var(--tc-line);border-radius:16px;padding:6px 6px 6px 14px;}\
  .tc-inrow textarea{flex:1;border:none;outline:none;resize:none;font-family:inherit;font-size:14px;color:var(--tc-plum);background:transparent;max-height:96px;line-height:1.45;padding:6px 0;}\
  .tc-send{width:38px;height:38px;border-radius:12px;border:none;cursor:pointer;background:linear-gradient(135deg,var(--tc-rose),var(--tc-terra));display:grid;place-items:center;flex:none;transition:.18s;}\
  .tc-send:hover{filter:brightness(1.06);}.tc-send:disabled{opacity:.45;cursor:default;}\
  .tc-send svg{width:18px;height:18px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}\
  .tc-credit{text-align:center;font-size:10.5px;color:var(--tc-muted);margin-top:8px;letter-spacing:.02em;}\
  .tc-form{background:#fff;border:1px solid var(--tc-line);border-radius:14px;padding:12px;margin-bottom:12px;}\
  .tc-form label{display:block;font-size:11.5px;font-weight:700;color:var(--tc-plum);margin:8px 0 4px;letter-spacing:.02em;}\
  .tc-form label:first-child{margin-top:0;}\
  .tc-form input,.tc-form textarea{width:100%;border:1px solid var(--tc-line);border-radius:10px;padding:9px 11px;font-family:inherit;font-size:13.5px;color:var(--tc-plum);outline:none;}\
  .tc-form input:focus,.tc-form textarea:focus{border-color:var(--tc-rose);}\
  .tc-form .tc-wa{width:100%;margin-top:10px;background:#25d366;color:#fff;border:none;border-radius:11px;padding:11px;font-weight:700;font-size:13.5px;cursor:pointer;font-family:inherit;display:flex;align-items:center;justify-content:center;gap:8px;}\
  @keyframes tc-rise{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:none;}}\
  @keyframes tc-pop{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:none;}}\
  @keyframes tc-blink{0%,60%,100%{opacity:.3;transform:translateY(0);}30%{opacity:1;transform:translateY(-3px);}}\
  @media (max-width:480px){.tc-panel{right:10px;left:10px;width:auto;bottom:88px;height:calc(100vh - 108px);}.tc-launch{right:16px;bottom:16px;}.tc-teaser{right:84px;bottom:26px;}}";

  /* ------------------------------ helpers ------------------------------- */
  function el(html) { var d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  // Minimal, safe markdown: escape first, then re-enable **bold**, [text](url), newlines.
  function fmt(s) {
    var t = esc(s);
    t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|[\w./#?=-]+\.html[\w#?=-]*|tel:[+\d]+|mailto:[^\s)]+)\)/g,
      function (_, txt, url) { return '<a href="' + url + '" target="_blank" rel="noopener">' + txt + "</a>"; });
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    return t.split(/\n{2,}/).map(function (p) { return "<p>" + p.replace(/\n/g, "<br>") + "</p>"; }).join("");
  }

  /* ------------------------------ build UI ------------------------------ */
  var style = document.createElement("style"); style.textContent = css; document.head.appendChild(style);

  var root = el('<div class="tc-root" aria-live="polite"></div>');
  var FACE = '<g class="tc-face">\
    <path d="M16 3.4C9.7 3.4 5 8.3 5 14.6c0 6.4 4.9 11.4 11 11.4s11-5 11-11.4C27 8.3 22.3 3.4 16 3.4Z" fill="#fff"/>\
    <circle cx="10.9" cy="16.6" r="2.1" fill="#F3D2D3"/><circle cx="21.1" cy="16.6" r="2.1" fill="#F3D2D3"/>\
    <g class="tc-eyes"><circle cx="12.4" cy="13.2" r="1.75" fill="#A85D67"/><circle cx="19.6" cy="13.2" r="1.75" fill="#A85D67"/>\
    <circle cx="13" cy="12.5" r=".55" fill="#fff"/><circle cx="20.2" cy="12.5" r=".55" fill="#fff"/></g>\
    <path d="M12.8 17.4c1.1 1.5 5.3 1.5 6.4 0" fill="none" stroke="#A85D67" stroke-width="1.5" stroke-linecap="round"/>\
    <path d="M25.6 4.6l.62 1.86 1.86.62-1.86.62-.62 1.86-.62-1.86-1.86-.62 1.86-.62z" fill="#fff"/>\
    <path d="M6.6 6.1l.4 1.2 1.2.4-1.2.4-.4 1.2-.4-1.2-1.2-.4 1.2-.4z" fill="#fff" opacity=".9"/></g>';
  var launch = el('<button class="tc-launch" aria-label="Open chat">\
    <svg class="tc-ic-chat" viewBox="0 0 32 32">' + FACE + '</svg>\
    <svg class="tc-ic-close" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>\
    <span class="tc-dot"></span></button>');
  var panel = el('<div class="tc-panel" role="dialog" aria-label="AURA – Baptist Healthcare"></div>');
  panel.appendChild(el('<div class="tc-head">\
    <div class="tc-ava"><svg viewBox="0 0 32 32">' + FACE + '</svg></div>\
    <div class="tc-meta"><b>AURA</b><small>Baptist Healthcare · online</small></div>\
    <button class="tc-min" aria-label="Minimise">&#8211;</button></div>'));
  var body = el('<div class="tc-body"></div>');
  panel.appendChild(body);
  var foot = el('<div class="tc-foot">\
    <div class="tc-inrow"><textarea rows="1" placeholder="Ask about a product, price, or where to buy…" aria-label="Message"></textarea>\
    <button class="tc-send" aria-label="Send"><svg viewBox="0 0 24 24"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg></button></div>\
    <div class="tc-credit">AI assistant · answers may need confirmation from our team</div></div>');
  panel.appendChild(foot);
  root.appendChild(panel);
  root.appendChild(launch);
  document.body.appendChild(root);

  var input = foot.querySelector("textarea");
  var sendBtn = foot.querySelector(".tc-send");

  /* --------------------------- rendering msgs --------------------------- */
  function scroll() { body.scrollTop = body.scrollHeight; }
  function paintBot(html, isFormatted) {
    var m = el('<div class="tc-msg tc-bot"><div class="tc-bub"></div></div>');
    m.querySelector(".tc-bub").innerHTML = isFormatted ? html : fmt(html);
    body.appendChild(m); scroll();
  }
  function paintMe(text) {
    var m = el('<div class="tc-msg tc-me"><div class="tc-bub"></div></div>');
    m.querySelector(".tc-bub").textContent = text; body.appendChild(m); scroll();
  }
  function addBot(html, isFormatted) { paintBot(html, isFormatted); hist.push({ t: "bot", x: html, f: !!isFormatted }); save(); }
  function addMe(text) { paintMe(text); hist.push({ t: "me", x: text }); save(); }
  function addChips(list) {
    var wrap = el('<div class="tc-chips"></div>');
    list.forEach(function (c) {
      var b = el('<button class="tc-chip"></button>'); b.textContent = c.t;
      b.addEventListener("click", function () { wrap.remove(); onChip(c); });
      wrap.appendChild(b);
    });
    body.appendChild(wrap); scroll();
  }
  function typing() {
    var t = el('<div class="tc-msg tc-bot"><div class="tc-typing"><span></span><span></span><span></span></div></div>');
    body.appendChild(t); scroll(); return t;
  }

  var CONTACT_CARDS = '<div class="tc-cards">\
    <a class="tc-card" href="tel:' + PHONE + '"><span class="tc-ci"><svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg></span>Call +91 73584 12905</a>\
    <a class="tc-card" href="https://wa.me/' + WHATSAPP + '?text=Hi%20Baptist%20Healthcare%2C%20I%20have%20a%20question" target="_blank" rel="noopener"><span class="tc-ci"><svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg></span>Chat on WhatsApp</a>\
    <a class="tc-card" href="mailto:' + EMAIL + '"><span class="tc-ci"><svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg></span>Email us</a>\
    <a class="tc-card" href="enquiry.html"><span class="tc-ci"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg></span>Send an enquiry</a></div>';

  function productCards() {
    var h = '<div class="tc-cards">';
    PRODUCTS.forEach(function (p) {
      h += '<a class="tc-card" href="' + p.u + '"><span class="tc-ci"><svg viewBox="0 0 24 24"><path d="M20 7 12 3 4 7l8 4 8-4z"/><path d="M4 7v10l8 4 8-4V7"/></svg></span>' + esc(p.n) + '</a>';
    });
    return h + "</div>";
  }

  /* --------------------------- enquiry mini-form ------------------------ */
  function showEnquiryForm(prefill) {
    var form = el('<div class="tc-form">\
      <label>Your name</label><input class="tc-f-name" placeholder="Full name">\
      <label>Phone number</label><input class="tc-f-phone" inputmode="tel" placeholder="e.g. 98765 43210">\
      <label>What can we help with?</label><textarea class="tc-f-msg" rows="2" placeholder="Your question or requirement"></textarea>\
      <button class="tc-wa"><svg width="16" height="16" viewBox="0 0 24 24" fill="#fff"><path d="M12 2a10 10 0 0 0-8.6 15l-1.3 4.7 4.8-1.3A10 10 0 1 0 12 2z"/></svg> Send via WhatsApp</button></div>');
    if (prefill) form.querySelector(".tc-f-msg").value = prefill;
    form.querySelector(".tc-wa").addEventListener("click", function () {
      var n = form.querySelector(".tc-f-name").value.trim();
      var p = form.querySelector(".tc-f-phone").value.trim();
      var q = form.querySelector(".tc-f-msg").value.trim();
      var txt = "New enquiry from baptisthealthcare.in%0A%0AName: " + encodeURIComponent(n || "-") +
        "%0APhone: " + encodeURIComponent(p || "-") + "%0AMessage: " + encodeURIComponent(q || "-");
      window.open("https://wa.me/" + WHATSAPP + "?text=" + txt, "_blank", "noopener");
      form.remove();
      addBot("Thank you " + (n ? esc(n) : "") + "! Your details are ready in WhatsApp — just press send and our team will get back to you shortly. 🌸");
    });
    body.appendChild(form); scroll();
    form.querySelector(".tc-f-name").focus();
  }

  /* ------------------------------ welcome ------------------------------- */
  function welcome() {
    addBot("Hi there! 🌸 I'm **AURA**, your Baptist Healthcare assistant. I can help you explore our skin, hair & lip care range, pick the right product, or connect you with our team. How can I help?");
    addChips(STARTERS);
  }

  function onChip(c) {
    if (c.a === "products") {
      addMe("Browse products");
      addBot("Here's our full TULIA range — tap any product to see details:", false);
      addBot(productCards(), true);
      addChips([{ t: "Help me choose", a: "choose" }, { t: "Where to buy", a: "buy" }]);
    } else if (c.a === "choose") {
      addMe("Help me choose");
      send("I'd like help choosing the right product. Ask me what I'm looking for.");
    } else if (c.a === "buy") {
      addMe("Where to buy");
      addBot("TULIA products are supplied by **Baptist Healthcare Pvt Ltd**, Chromepet, Chennai — across Tamil Nadu. Reach us to order or find a stockist:", false);
      addBot(CONTACT_CARDS, true);
    } else if (c.a === "human") {
      addMe("Talk to a human");
      addBot("Of course — our team is happy to help. Choose a way to reach us:", false);
      addBot(CONTACT_CARDS, true);
    } else if (c.a === "enquiry") {
      addMe("Send an enquiry");
      addBot("Great — pop your details below and I'll open a ready-to-send WhatsApp message for our team:", false);
      showEnquiryForm(c.prefill);
    }
  }

  /* ------------------------- local fallback brain ----------------------- */
  function localAnswer(q) {
    var s = q.toLowerCase();
    // product match
    var hit = null;
    PRODUCTS.forEach(function (p) { if (!hit && p.k.some(function (k) { return s.indexOf(k) > -1; })) hit = p; });
    if (/paraben|chemical|safe|ingredient|derma|tested/.test(s))
      return { html: "All TULIA products are **dermatologically tested, paraben-free** and made in India — gentle for everyday care. 🌿 Which product would you like to know more about?", chips: [{ t: "Browse products", a: "products" }] };
    if (/price|cost|mrp|rate|how much/.test(s))
      return { html: "For current pricing and offers, please contact our team directly — they'll give you the best rate and stockist details:", cards: CONTACT_CARDS };
    if (/buy|order|purchase|stockist|dealer|available|shop|store/.test(s))
      return { html: "TULIA is supplied by **Baptist Healthcare Pvt Ltd**, Chromepet, Chennai, across Tamil Nadu. Here's how to order:", cards: CONTACT_CARDS };
    if (/ubik/.test(s))
      return { html: "Baptist Healthcare is the **authorised distributor & business associate of UBIK Solutions in Tamil Nadu**. See the [UBIK range](ubik.html) or contact us to order.", chips: [{ t: "Talk to a human", a: "human" }] };
    if (/deliver|ship|courier/.test(s))
      return { html: "For delivery and dispatch details, our team will help you directly:", cards: CONTACT_CARDS };
    if (/address|location|where are you|reach|contact|phone|call|email|whatsapp/.test(s))
      return { html: "We're at Plot No 1&2, Subburaya Nagar, Thiruneermalai Main Road, **Chromepet, Chennai 600044**. Reach us here:", cards: CONTACT_CARDS };
    if (hit)
      return { html: "**" + hit.n + "** is part of our TULIA range — paraben-free and dermatologically tested. See full details here: [" + hit.n + "](" + hit.u + "). Would you like to order?", chips: [{ t: "Where to buy", a: "buy" }, { t: "Talk to a human", a: "human" }] };
    return { html: "I'd love to help with that! For a detailed answer, our team is just a tap away — or browse our range:", cards: CONTACT_CARDS, chips: [{ t: "Browse products", a: "products" }] };
  }

  /* ------------------------------ send flow ----------------------------- */
  function send(text) {
    if (sending) return;
    sending = true; sendBtn.disabled = true;
    messages.push({ role: "user", content: text });
    var t = typing();

    fetchReply().then(function (reply) {
      t.remove();
      messages.push({ role: "assistant", content: reply });
      addBot(reply);
      offerFollowups(reply);
      done();
    }).catch(function () {
      t.remove();
      var a = localAnswer(text);
      addBot(a.html);
      if (a.cards) addBot(a.cards, true);
      if (a.chips) addChips(a.chips);
      // keep local reply out of API history to avoid confusing the model later
      messages.pop();
      done();
    });
  }

  function done() { sending = false; sendBtn.disabled = false; input.focus(); }

  // If the AI mentions contacting/ordering, surface quick action chips.
  function offerFollowups(reply) {
    var r = reply.toLowerCase();
    if (/whatsapp|call us|contact|enquir|our team|order|stockist|reach us/.test(r))
      addChips([{ t: "Send an enquiry", a: "enquiry" }, { t: "Talk to a human", a: "human" }]);
  }

  function fetchReply() {
    return fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: messages.slice(-16) })
    }).then(function (res) {
      if (!res.ok) throw new Error("bad status " + res.status);
      return res.json();
    }).then(function (data) {
      var reply = data && (data.reply || data.text || (data.content && data.content[0] && data.content[0].text));
      if (!reply) throw new Error("no reply");
      return reply;
    });
  }

  /* ------------------------------ events -------------------------------- */
  function submit() {
    var v = input.value.trim();
    if (!v || sending) return;
    addMe(v); input.value = ""; input.style.height = "auto";
    send(v);
  }
  sendBtn.addEventListener("click", submit);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
  });
  input.addEventListener("input", function () {
    input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 96) + "px";
  });

  function open() {
    if (opened === false) { welcome(); }
    opened = true; root.classList.add("tc-open");
    launch.setAttribute("aria-label", "Close chat");
    hideTeaser();
    setTimeout(function () { input.focus(); }, 300);
  }
  function close() { root.classList.remove("tc-open"); launch.setAttribute("aria-label", "Open chat"); }
  launch.addEventListener("click", function () { root.classList.contains("tc-open") ? close() : open(); });
  panel.querySelector(".tc-min").addEventListener("click", close);

  /* --------------------------- greeting teaser -------------------------- */
  var teaser;
  function hideTeaser() { if (teaser) { teaser.remove(); teaser = null; } }
  function showTeaser() {
    if (teaserShown || opened || root.classList.contains("tc-open")) return;
    teaserShown = true;
    teaser = el('<div class="tc-teaser"><button class="tc-x" aria-label="Dismiss">&times;</button><b>Need help? 🌸</b>Ask about our products or where to buy in Tamil Nadu.</div>');
    teaser.addEventListener("click", function (e) { if (!e.target.classList.contains("tc-x")) open(); });
    teaser.querySelector(".tc-x").addEventListener("click", function (e) { e.stopPropagation(); hideTeaser(); });
    root.appendChild(teaser);
    setTimeout(function () { if (teaser) teaser.style.transition = "opacity .4s"; }, 8000);
  }

  /* --------------------- session restore (per-tab) ---------------------- */
  // Replays the transcript saved this browser session so the conversation
  // survives navigation between pages within the same tab.
  function restore() {
    var raw; try { raw = sessionStorage.getItem(STORE); } catch (e) { return; }
    if (!raw) return;
    var data; try { data = JSON.parse(raw); } catch (e) { return; }
    if (!data || !Array.isArray(data.hist) || !data.hist.length) return;
    replaying = true;
    messages = Array.isArray(data.messages) ? data.messages : [];
    data.hist.forEach(function (h) { h.t === "me" ? paintMe(h.x) : paintBot(h.x, h.f); });
    replaying = false;
    opened = true;                  // conversation exists → skip welcome + teaser
    addChips(STARTERS.slice());     // keep quick actions handy on every page
  }
  restore();

  setTimeout(showTeaser, 3500);
})();
