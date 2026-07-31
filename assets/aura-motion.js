/* ============================================================
   TULIA — AURA Motion  (GSAP + ScrollTrigger + SplitText + Lenis)
   Home page choreography. Reduced-motion + mobile aware.
   ============================================================ */
(function () {
  "use strict";
  var gsap = window.gsap;
  if (!gsap) { document.documentElement.classList.remove("js"); return; }

  gsap.registerPlugin(ScrollTrigger, SplitText, ScrollToPlugin);
  gsap.defaults({ ease: "power3.out", duration: 0.9 });

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ==========================================================
     0. Preloader
     ========================================================== */
  function runPreloader(done) {
    var pl = document.querySelector(".preloader");
    if (!pl) { done(); return; }
    var bar = pl.querySelector(".preloader__bar i");
    var num = pl.querySelector(".preloader__count");
    var mark = pl.querySelectorAll(".preloader__mark span");

    if (reduce) {
      gsap.set(pl, { autoAlpha: 0, display: "none" });
      done();
      return;
    }

    var counter = { v: 0 };
    var tl = gsap.timeline({ onComplete: done });
    tl.from(mark, { yPercent: 120, autoAlpha: 0, stagger: 0.08, duration: 0.7, ease: "power4.out" })
      .to(counter, {
        v: 100, duration: 1.15, ease: "power2.inOut",
        onUpdate: function () {
          var p = Math.round(counter.v);
          if (bar) bar.style.width = p + "%";
          if (num) num.textContent = p.toString().padStart(3, "0");
        },
      }, "-=0.3")
      .to(".preloader__inner", { yPercent: -30, autoAlpha: 0, duration: 0.6, ease: "power3.in" }, "+=0.15")
      .to(pl, {
        yPercent: -100, duration: 0.9, ease: "power4.inOut",
        onStart: function () { pl.classList.add("is-done"); },
        onComplete: function () { pl.style.display = "none"; },
      }, "-=0.2");
  }

  /* ==========================================================
     1. Always-on UI (works with or without motion)
     ========================================================== */
  function initUI() {
    // Header shadow on scroll
    var header = document.querySelector(".site-header");
    function onScroll() { if (header) header.classList.toggle("scrolled", window.scrollY > 12); }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // Mobile nav
    var toggle = document.querySelector(".nav-toggle");
    var overlay = document.querySelector(".nav-overlay");
    var navLinks = document.querySelector(".nav-links");

    // The header has backdrop-filter, which makes it the containing block for the
    // fixed mobile drawer — offsetting the drawer by the topbar height and clipping
    // its bottom. Reparent the drawer to <body> on mobile (viewport-relative), and
    // move it back into the header nav on desktop (inline menu).
    var navEl = document.querySelector(".nav");
    var navCta = document.querySelector(".nav-cta");
    var navMq = window.matchMedia("(max-width: 980px)");
    function placeNav() {
      if (!navLinks || !navEl) return;
      if (navMq.matches) {
        if (navLinks.parentElement !== document.body) document.body.appendChild(navLinks);
      } else if (navLinks.parentElement !== navEl) {
        navEl.insertBefore(navLinks, navCta);
      }
    }
    placeNav();
    if (navMq.addEventListener) navMq.addEventListener("change", placeNav);

    function closeNav() { document.body.classList.remove("nav-open"); }
    if (toggle) toggle.addEventListener("click", function () { document.body.classList.toggle("nav-open"); });
    if (overlay) overlay.addEventListener("click", closeNav);
    // inject an always-visible close (×) button inside the mobile panel
    if (navLinks && !navLinks.querySelector(".nav-close")) {
      var closeBtn = document.createElement("button");
      closeBtn.className = "nav-close";
      closeBtn.setAttribute("aria-label", "Close menu");
      closeBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      closeBtn.addEventListener("click", closeNav);
      navLinks.appendChild(closeBtn);
    }
    document.querySelectorAll(".nav-links a").forEach(function (a) {
      a.addEventListener("click", function () {
        if (window.innerWidth <= 980 && !a.parentElement.classList.contains("has-drop")) closeNav();
      });
    });
    window.addEventListener("keyup", function (e) { if (e.key === "Escape") closeNav(); });

    // FAQ accordion
    document.querySelectorAll(".ed-faq__q").forEach(function (q) {
      q.addEventListener("click", function () {
        var item = q.closest(".ed-faq__item");
        var body = item.querySelector(".ed-faq__a");
        var open = item.classList.toggle("open");
        body.style.maxHeight = open ? body.scrollHeight + "px" : null;
      });
    });

    // In-page subnav scrollspy (About etc.)
    var subnav = document.querySelector(".aura-subnav");
    if (subnav) {
      var links = Array.prototype.slice.call(subnav.querySelectorAll("a"));
      var map = {};
      links.forEach(function (a) {
        var href = a.getAttribute("href") || "";
        if (href.charAt(0) === "#") { var sec = document.getElementById(href.slice(1)); if (sec) map[sec.id] = a; }
      });
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          links.forEach(function (l) { l.classList.remove("active"); });
          if (map[en.target.id]) map[en.target.id].classList.add("active");
        });
      }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
      Object.keys(map).forEach(function (id) { spy.observe(document.getElementById(id)); });
    }

    // Product category filter (tulia.html)
    var pills = Array.prototype.slice.call(document.querySelectorAll(".filter-pill"));
    if (pills.length) {
      var cards = Array.prototype.slice.call(document.querySelectorAll("[data-cat]"));
      var empty = document.querySelector(".product-empty");
      var applyFilter = function (f) {
        pills.forEach(function (p) { p.classList.toggle("active", p.getAttribute("data-filter") === f); });
        var shown = 0;
        cards.forEach(function (card) {
          var show = f === "all" || card.getAttribute("data-cat") === f;
          if (show) {
            card.style.display = "";
            shown++;
            if (!reduce) gsap.fromTo(card, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "power3.out", overwrite: true });
          } else {
            card.style.display = "none";
          }
        });
        if (empty) empty.style.display = shown ? "none" : "block";
      };
      pills.forEach(function (p) {
        p.addEventListener("click", function () { applyFilter(p.getAttribute("data-filter")); });
      });
      var fromHash = function () {
        var h = (location.hash || "").replace("#", "");
        if (["skin", "hair", "face", "lip"].indexOf(h) > -1) applyFilter(h);
      };
      fromHash();
      window.addEventListener("hashchange", fromHash);
    }

    // Footer year
    var y = document.querySelector("[data-year]");
    if (y) y.textContent = new Date().getFullYear();

    // Accordion (product detail / FAQ)
    document.querySelectorAll(".acc-item.open .acc-body").forEach(function (b) { b.style.maxHeight = b.scrollHeight + "px"; });
    document.querySelectorAll(".acc-head").forEach(function (head) {
      head.addEventListener("click", function () {
        var item = head.closest(".acc-item");
        var body = item.querySelector(".acc-body");
        var open = item.classList.toggle("open");
        body.style.maxHeight = open ? body.scrollHeight + "px" : null;
      });
    });

    // Front-end forms (contact / enquiry)
    document.querySelectorAll("form[data-form]").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var note = form.querySelector(".form-note");
        if (note) {
          note.textContent = "Thank you! Your enquiry has been received. Our team will contact you shortly.";
          note.style.display = "block";
        }
        form.reset();
      });
    });

    // Gallery lightbox (creates the overlay on demand)
    var masonry = document.querySelector(".masonry");
    if (masonry) {
      var lb = document.querySelector(".lightbox");
      if (!lb) {
        lb = document.createElement("div");
        lb.className = "lightbox";
        lb.innerHTML = '<button class="lb-close" aria-label="Close">&times;</button><img alt="" />';
        document.body.appendChild(lb);
      }
      var lbImg = lb.querySelector("img");
      var closeLb = function () { lb.classList.remove("open"); document.body.style.overflow = ""; };
      masonry.querySelectorAll("img").forEach(function (img) {
        img.style.cursor = "zoom-in";
        img.addEventListener("click", function () {
          lbImg.src = img.getAttribute("data-full") || img.src;
          lb.classList.add("open");
          document.body.style.overflow = "hidden";
        });
      });
      lb.addEventListener("click", function (e) {
        if (e.target === lb || e.target.classList.contains("lb-close")) closeLb();
      });
      window.addEventListener("keyup", function (e) { if (e.key === "Escape") closeLb(); });
    }

    // Counters
    var counters = document.querySelectorAll("[data-count]");
    counters.forEach(function (el) {
      var target = parseInt(el.getAttribute("data-count"), 10) || 0;
      if (reduce) { el.textContent = target.toLocaleString(); return; }
      ScrollTrigger.create({
        trigger: el, start: "top 90%", once: true,
        onEnter: function () {
          var o = { v: 0 };
          gsap.to(o, {
            v: target, duration: 1.6, ease: "power2.out",
            onUpdate: function () { el.textContent = Math.floor(o.v).toLocaleString(); },
            onComplete: function () { el.textContent = target.toLocaleString(); },
          });
        },
      });
    });
  }

  /* ==========================================================
     2. Magnetic buttons (desktop, fine pointer)
     ========================================================== */
  function initMagnetic() {
    if (!finePointer || reduce) return;
    document.querySelectorAll(".magnetic").forEach(function (wrap) {
      var inner = wrap.firstElementChild || wrap;
      var xTo = gsap.quickTo(wrap, "x", { duration: 0.6, ease: "power3" });
      var yTo = gsap.quickTo(wrap, "y", { duration: 0.6, ease: "power3" });
      var ixTo = gsap.quickTo(inner, "x", { duration: 0.6, ease: "power3" });
      var iyTo = gsap.quickTo(inner, "y", { duration: 0.6, ease: "power3" });
      wrap.addEventListener("mousemove", function (e) {
        var r = wrap.getBoundingClientRect();
        var mx = e.clientX - (r.left + r.width / 2);
        var my = e.clientY - (r.top + r.height / 2);
        xTo(mx * 0.4); yTo(my * 0.5);
        ixTo(mx * 0.15); iyTo(my * 0.2);
      });
      wrap.addEventListener("mouseleave", function () { xTo(0); yTo(0); ixTo(0); iyTo(0); });
    });
  }

  /* ==========================================================
     3. Smooth scroll (Lenis) — skipped on reduced motion
     ========================================================== */
  function initLenis() {
    if (reduce || typeof Lenis === "undefined") return null;
    var lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1 });
    window.__lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
    // anchor links
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var href = a.getAttribute("href");
      if (href.length < 2) return;
      a.addEventListener("click", function (e) {
        var target = document.querySelector(href);
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: -80 });
      });
    });
    return lenis;
  }

  /* ==========================================================
     4. Text reveals — hero + section headings + generic
     ========================================================== */
  function initReveals() {
    // Hero title (pre-wrapped .i lines rise out of masks) — above the fold, play immediately
    var heroLines = gsap.utils.toArray(".aura-hero__title .i");
    if (heroLines.length) {
      gsap.set(".aura-hero__title", { visibility: "visible" });
      gsap.from(heroLines, {
        yPercent: 118, duration: 1.15, ease: "power4.out", stagger: 0.12, delay: 0.05,
      });
    }
    gsap.from("[data-hero-fade]", {
      y: 26, autoAlpha: 0, duration: 1, stagger: 0.12, delay: 0.5, ease: "power3.out",
    });

    /* Reveals below the fold are driven by IntersectionObserver — NOT scroll-synced
       ScrollTrigger — so smooth-scroll/mobile can never leave content stuck hidden. */
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && en.target.__reveal) {
          en.target.__reveal();
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

    // Section headings — masked line reveal via SplitText
    document.querySelectorAll('[data-split="lines"]').forEach(function (el) {
      SplitText.create(el, {
        type: "lines", mask: "lines", autoSplit: false,
        onSplit: function (self) {
          gsap.set(el, { visibility: "visible" });
          gsap.set(self.lines, { yPercent: 115 });
          el.__reveal = function () {
            gsap.to(self.lines, { yPercent: 0, duration: 0.95, ease: "power4.out", stagger: 0.1 });
          };
        },
      });
      io.observe(el);
    });

    // Generic block reveals
    gsap.utils.toArray("[data-anim]").forEach(function (el) {
      var d = parseFloat(el.getAttribute("data-anim-delay")) || 0;
      gsap.set(el, { visibility: "visible", autoAlpha: 0, y: 54 });
      el.__reveal = function () {
        gsap.to(el, { autoAlpha: 1, y: 0, duration: 1, ease: "power3.out", delay: d });
      };
      io.observe(el);
    });

    // Staggered groups (cards)
    gsap.utils.toArray("[data-stagger]").forEach(function (group) {
      var kids = group.children;
      gsap.set(kids, { visibility: "visible", autoAlpha: 0, y: 60 });
      group.__reveal = function () {
        gsap.to(kids, { autoAlpha: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.1 });
      };
      io.observe(group);
    });

    // Legacy [data-reveal] elements (interior pages) — simple IO fade-up
    gsap.utils.toArray("[data-reveal]").forEach(function (el) {
      var d = (parseFloat(el.getAttribute("data-delay")) || 0) * 0.08;
      gsap.set(el, { autoAlpha: 0, y: 44 });
      el.__reveal = function () {
        gsap.to(el, { autoAlpha: 1, y: 0, duration: 0.9, ease: "power3.out", delay: d });
      };
      io.observe(el);
    });
  }

  /* ==========================================================
     5. Parallax on [data-speed] within clipping frames
     ========================================================== */
  function initParallax() {
    gsap.utils.toArray("[data-speed]").forEach(function (el) {
      var sp = parseFloat(el.getAttribute("data-speed")) || 1;
      gsap.to(el, {
        yPercent: -14 * sp, ease: "none",
        scrollTrigger: { trigger: el.closest("section") || el, start: "top bottom", end: "bottom top", scrub: true },
      });
    });
  }

  /* ==========================================================
     6. Kinetic marquee (velocity reactive)
     ========================================================== */
  function initMarquee() {
    document.querySelectorAll(".kmarquee").forEach(function (m) {
      var inner = m.querySelector(".kmarquee__inner");
      if (!inner) return;
      var loop = gsap.to(inner, { xPercent: -50, ease: "none", duration: 24, repeat: -1 });
      var skewer = gsap.quickTo(inner, "skewX", { duration: 0.5, ease: "power3" });
      ScrollTrigger.create({
        trigger: m, start: "top bottom", end: "bottom top",
        onUpdate: function (self) {
          var v = self.getVelocity();
          loop.timeScale(1 + Math.min(Math.abs(v) / 700, 4) * (v < 0 ? -1 : 1) * 0.001 * 1000 / 1000);
          skewer(gsap.utils.clamp(-10, 10, v / 300));
          gsap.to(inner, { skewX: 0, duration: 0.6, ease: "power3", overwrite: false });
        },
      });
    });
  }

  /* ==========================================================
     7. Interactive category showcase (Skin/Hair/Face/Lip)
     ========================================================== */
  function initCategories() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll(".cat-tab"));
    var panels = Array.prototype.slice.call(document.querySelectorAll(".cat-panel"));
    if (!tabs.length) return;

    function activate(cat) {
      tabs.forEach(function (t) { t.classList.toggle("active", t.getAttribute("data-cat") === cat); });
      panels.forEach(function (p) {
        var on = p.getAttribute("data-panel") === cat;
        if (!on) { p.classList.remove("active"); return; }
        p.classList.add("active");
        if (reduce) return;
        var cards = p.querySelectorAll(".pcard, .cat-cta");
        gsap.fromTo(cards, { y: 34, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.6, ease: "power3.out", stagger: 0.07, overwrite: true });
      });
      if (window.ScrollTrigger) ScrollTrigger.refresh();
    }

    tabs.forEach(function (t) {
      t.addEventListener("click", function () { activate(t.getAttribute("data-cat")); });
    });
  }

  /* ==========================================================
     8. Manifesto — words light up as you read (scrubbed)
     ========================================================== */
  function initManifesto() {
    var el = document.querySelector("[data-manifesto]");
    if (!el) return;
    SplitText.create(el, {
      type: "words", autoSplit: true,
      onSplit: function (self) {
        gsap.set(el, { visibility: "visible" });
        gsap.set(self.words, { opacity: 0.38 });
        return gsap.to(self.words, {
          opacity: 1, ease: "none", stagger: 0.06,
          scrollTrigger: { trigger: el, start: "top 82%", end: "bottom 60%", scrub: true },
        });
      },
    });
  }

  /* ==========================================================
     9. Testimonials — gentle auto marquee, pause on hover
     ========================================================== */
  function initTestimonials() {
    var reel = document.querySelector(".ed-treel");
    if (!reel) return;
    var loop = gsap.to(reel, { xPercent: -50, ease: "none", duration: 40, repeat: -1 });
    reel.addEventListener("mouseenter", function () { gsap.to(loop, { timeScale: 0, duration: 0.4 }); });
    reel.addEventListener("mouseleave", function () { gsap.to(loop, { timeScale: 1, duration: 0.4 }); });
  }

  /* ==========================================================
     Boot
     ========================================================== */
  function start() {
    initUI();
    initMagnetic();
    initCategories();

    if (reduce) {
      // Everything already visible via CSS; just make sure ScrollTrigger settles.
      ScrollTrigger.refresh();
      return;
    }

    initLenis();
    initReveals();
    initParallax();
    initMarquee();
    initManifesto();
    initTestimonials();

    // Re-measure once images/fonts are in
    window.addEventListener("load", function () { ScrollTrigger.refresh(); });
    ScrollTrigger.refresh();
  }

  // Fonts first (correct SplitText line breaks), then preloader, then choreography.
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () {
    runPreloader(start);
  });
})();
