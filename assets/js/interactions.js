(function () {
  "use strict";

  /* ---------- Timeline: scroll to newest + hover summary card ---------- */
  function initTimeline() {
    var links = document.querySelectorAll(".htimeline-link");
    if (!links.length) return;

    var track = document.querySelector(".timeline-scroll");
    if (track && track.scrollWidth > track.clientWidth) {
      track.scrollLeft = track.scrollWidth;
    }

    var tip = null;
    var show = function (link) {
      var text = (link.getAttribute("data-description") || "").trim();
      if (!text) return;
      if (!tip) {
        tip = document.createElement("div");
        tip.className = "timeline-tooltip";
        tip.setAttribute("role", "tooltip");
        document.body.appendChild(tip);
      }
      tip.textContent = text;
      tip.classList.add("visible");

      var rect = link.getBoundingClientRect();
      var tw = tip.offsetWidth;
      var th = tip.offsetHeight;
      var left = rect.left + rect.width / 2 - tw / 2;
      left = Math.max(8, Math.min(left, window.innerWidth - tw - 8));
      var top = rect.top - th - 8;
      if (top < 8) top = rect.bottom + 8;
      tip.style.left = left + "px";
      tip.style.top = top + "px";
    };
    var hide = function () {
      if (tip) tip.classList.remove("visible");
    };

    links.forEach(function (link) {
      link.addEventListener("mouseenter", function () { show(link); });
      link.addEventListener("mouseleave", hide);
      link.addEventListener("focus", function () { show(link); });
      link.addEventListener("blur", hide);
    });
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") hide();
    });
  }

  /* ---------- Reading progress bar (article pages) ---------- */
  function initProgress() {
    var wrap = document.querySelector(".reading-progress");
    if (!wrap) return;
    var bar = wrap.querySelector(".reading-progress-bar");
    var ticking = false;

    var update = function () {
      ticking = false;
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = "scaleX(" + ratio + ")";
    };

    var onScroll = function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
  }

  /* ---------- Table of contents: highlight current section ---------- */
  function initTocSpy() {
    var toc = document.querySelector("details.toc");
    if (!toc) return;
    var content = document.querySelector(".post-content");
    if (!content) return;

    var links = Array.prototype.slice.call(toc.querySelectorAll('.inner a[href^="#"]'));
    if (!links.length) return;

    var items = [];
    links.forEach(function (link) {
      var id = decodeURIComponent(link.getAttribute("href").slice(1));
      var el = document.getElementById(id);
      if (el) items.push({ el: el, link: link });
    });
    if (!items.length) return;

    var active = null;
    var ticking = false;
    var update = function () {
      ticking = false;
      var current = null;
      for (var i = 0; i < items.length; i++) {
        if (items[i].el.getBoundingClientRect().top <= 120) current = items[i];
        else break;
      }
      if (!current) current = items[0];
      if (current === active) return;
      if (active) {
        active.link.classList.remove("active");
        active.link.removeAttribute("aria-current");
      }
      active = current;
      active.link.classList.add("active");
      active.link.setAttribute("aria-current", "location");
    };

    var onScroll = function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
  }

  function init() {
    initTimeline();
    initProgress();
    initTocSpy();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
