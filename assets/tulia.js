/* ============================================================
   Baptist Healthcare — TULIA  |  Interactions
   Designed by Baptist Digitek
   ============================================================ */
(function () {
  "use strict";

  /* ---- Header shadow on scroll ---- */
  var header = document.querySelector(".site-header");
  function onScroll() {
    if (!header) return;
    header.classList.toggle("scrolled", window.scrollY > 12);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---- Mobile nav ---- */
  var toggle = document.querySelector(".nav-toggle");
  var overlay = document.querySelector(".nav-overlay");
  function closeNav() { document.body.classList.remove("nav-open"); }
  if (toggle) {
    toggle.addEventListener("click", function () {
      document.body.classList.toggle("nav-open");
    });
  }
  if (overlay) overlay.addEventListener("click", closeNav);
  document.querySelectorAll(".nav-links a").forEach(function (a) {
    a.addEventListener("click", function () {
      if (window.innerWidth <= 980 && !a.parentElement.classList.contains("has-drop")) closeNav();
    });
  });
  window.addEventListener("keyup", function (e) { if (e.key === "Escape") closeNav(); });

  /* ---- Scroll reveal ---- */
  var revealEls = document.querySelectorAll("[data-reveal]");
  if ("IntersectionObserver" in window && revealEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.14, rootMargin: "0px 0px -40px 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---- Animated counters ---- */
  var counters = document.querySelectorAll("[data-count]");
  if (counters.length && "IntersectionObserver" in window) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        var target = parseInt(el.getAttribute("data-count"), 10) || 0;
        var dur = 1500, start = null;
        function step(ts) {
          if (!start) start = ts;
          var p = Math.min((ts - start) / dur, 1);
          var eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.floor(eased * target).toLocaleString();
          if (p < 1) requestAnimationFrame(step);
          else el.textContent = target.toLocaleString();
        }
        requestAnimationFrame(step);
        cio.unobserve(el);
      });
    }, { threshold: 0.5 });
    counters.forEach(function (el) { cio.observe(el); });
  }

  /* ---- Product filters (tulia.html / product grids) ---- */
  var pills = document.querySelectorAll(".filter-pill");
  function applyFilter(f) {
    pills.forEach(function (p) { p.classList.toggle("active", p.getAttribute("data-filter") === f); });
    document.querySelectorAll("[data-cat]").forEach(function (card) {
      var show = f === "all" || card.getAttribute("data-cat") === f;
      card.style.display = show ? "" : "none";
    });
  }
  if (pills.length) {
    pills.forEach(function (pill) {
      pill.addEventListener("click", function () { applyFilter(pill.getAttribute("data-filter")); });
    });
    // Support deep-linking by category, e.g. tulia.html#hair
    function fromHash() {
      var h = (location.hash || "").replace("#", "");
      if (["skin", "hair", "face", "lip"].indexOf(h) > -1) {
        applyFilter(h);
        var grid = document.querySelector(".filters");
        if (grid) grid.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
    fromHash();
    window.addEventListener("hashchange", fromHash);
  }

  /* ---- Accordion (product detail) ---- */
  document.querySelectorAll(".acc-head").forEach(function (head) {
    head.addEventListener("click", function () {
      var item = head.closest(".acc-item");
      var body = item.querySelector(".acc-body");
      var open = item.classList.contains("open");
      if (open) { item.classList.remove("open"); body.style.maxHeight = null; }
      else { item.classList.add("open"); body.style.maxHeight = body.scrollHeight + "px"; }
    });
  });

  /* ---- Gallery lightbox ---- */
  var lb = document.querySelector(".lightbox");
  if (lb) {
    var lbImg = lb.querySelector("img");
    document.querySelectorAll(".masonry img").forEach(function (img) {
      img.addEventListener("click", function () {
        lbImg.src = img.getAttribute("data-full") || img.src;
        lb.classList.add("open");
        document.body.style.overflow = "hidden";
      });
    });
    function closeLb() { lb.classList.remove("open"); document.body.style.overflow = ""; }
    lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("lb-close")) closeLb(); });
    window.addEventListener("keyup", function (e) { if (e.key === "Escape") closeLb(); });
  }

  /* ---- Enquiry / contact form (front-end only) ---- */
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

  /* ---- Footer year ---- */
  var y = document.querySelector("[data-year]");
  if (y) y.textContent = new Date().getFullYear();
})();
