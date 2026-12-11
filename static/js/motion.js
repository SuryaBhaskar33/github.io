// PINK NOTE motion and small UI state (README section 6). No dependencies.
// Loaded with `defer` BEFORE alpine.min.js so the Alpine components below register in time.
// Alpine runs as the CSP build: templates reference only the names defined here.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const root = document.documentElement;

  // M1: header turns to frosted glass after 24px of scroll.
  const header = document.querySelector("[data-header]");
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      if (header) header.toggleAttribute("data-scrolled", scrollY > 24);
      ticking = false;
    });
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // M10: scroll reveals, once per element. What is on screen now already rose in with CSS
  // (see .reveal in input.css); only what starts below the fold is hidden until scrolled to.
  const reveals = document.querySelectorAll(".reveal");
  if (reduce || !("IntersectionObserver" in window)) {
    reveals.forEach((el) => el.classList.add("is-visible"));
  } else {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -10% 0px" },
    );
    const fold = innerHeight * 0.9;
    reveals.forEach((el) => {
      if (el.getBoundingClientRect().top > fold) el.classList.add("reveal-pending");
      io.observe(el);
    });
  }

  // M8: cursor spotlight on cards (desktop only).
  if (finePointer && !reduce) {
    document.addEventListener("pointermove", (ev) => {
      const card = ev.target.closest && ev.target.closest(".card-note");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${ev.clientX - r.left}px`);
      card.style.setProperty("--my", `${ev.clientY - r.top}px`);
    }, { passive: true });
  }

  // M11: hero logo follows the pointer by at most 12px (desktop only).
  const heroMark = document.querySelector("[data-hero-mark]");
  if (heroMark && finePointer && !reduce) {
    const hero = heroMark.closest("section") || document.body;
    let frame = 0;
    hero.addEventListener("pointermove", (ev) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = hero.getBoundingClientRect();
        const x = ((ev.clientX - r.left) / r.width - 0.5) * 24;
        const y = ((ev.clientY - r.top) / r.height - 0.5) * 24;
        heroMark.style.setProperty("--px", `${Math.max(-12, Math.min(12, x)).toFixed(1)}px`);
        heroMark.style.setProperty("--py", `${Math.max(-12, Math.min(12, y)).toFixed(1)}px`);
      });
    }, { passive: true });
    hero.addEventListener("pointerleave", () => {
      heroMark.style.setProperty("--px", "0px");
      heroMark.style.setProperty("--py", "0px");
    });
  }

  // M9: leadership cards tilt up to 3 degrees toward the pointer (desktop only).
  if (finePointer && !reduce) {
    document.querySelectorAll(".leader-card").forEach((card) => {
      card.addEventListener("pointermove", (ev) => {
        const r = card.getBoundingClientRect();
        const x = (ev.clientX - r.left) / r.width - 0.5;
        const y = (ev.clientY - r.top) / r.height - 0.5;
        card.style.setProperty("--ry", `${(x * 6).toFixed(2)}deg`);
        card.style.setProperty("--rx", `${(-y * 6).toFixed(2)}deg`);
      }, { passive: true });
      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
  }

  // M19: reading progress bar on article pages.
  const progress = document.querySelector("[data-read-progress]");
  const article = document.querySelector("[data-article]");
  // M22: back-to-top button after two screens of scroll.
  const toTop = document.querySelector("[data-to-top]");
  let progressTicking = false;
  const onProgress = () => {
    if (progressTicking) return;
    progressTicking = true;
    requestAnimationFrame(() => {
      if (progress && article) {
        const r = article.getBoundingClientRect();
        const total = Math.max(1, r.height - innerHeight);
        const done = Math.min(1, Math.max(0, -r.top / total));
        progress.style.transform = `scaleX(${done.toFixed(4)})`;
      }
      if (toTop) toTop.classList.toggle("is-shown", scrollY > innerHeight * 2);
      progressTicking = false;
    });
  };
  if (progress || toTop) {
    addEventListener("scroll", onProgress, { passive: true });
    addEventListener("resize", onProgress, { passive: true });
    onProgress();
  }
  if (toTop) {
    toTop.addEventListener("click", (ev) => {
      ev.preventDefault();
      scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      const main = document.getElementById("main");
      if (main) main.focus({ preventScroll: true });
    });
  }

  // M18: floating call / WhatsApp buttons (phones) pop in once the first section scrolls away.
  // A pulse ring runs every 6 s for the first 30 s after they first appear.
  const fab = document.querySelector("[data-fab]");
  if (fab) {
    let pulsed = false;
    const showFab = (shown) => {
      fab.classList.toggle("is-shown", shown);
      if (shown && !pulsed && !reduce) {
        pulsed = true;
        fab.classList.add("is-pulsing");
        setTimeout(() => fab.classList.remove("is-pulsing"), 30000);
      }
    };
    const hero = document.querySelector("#main > section");
    if (!hero || !("IntersectionObserver" in window)) {
      showFab(true);
    } else {
      new IntersectionObserver(([entry]) => {
        showFab(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      }).observe(hero);
    }
  }

  // Enquiry form (M14, M15): after HTMX swaps in errors or the success message, move focus
  // there so keyboard and screen-reader users hear the result. Re-render Turnstile if used.
  document.addEventListener("htmx:afterSettle", () => {
    const box = document.querySelector("[data-form-box][data-swapped]");
    if (!box) return;
    box.removeAttribute("data-swapped");
    const target = box.querySelector("[data-form-alert], [aria-invalid='true']") || box;
    if (target === box && !box.hasAttribute("tabindex")) box.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    box.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
    if (window.turnstile) box.querySelectorAll(".cf-turnstile").forEach((w) => window.turnstile.render(w));
  });

  // ---------- Alpine components ----------
  const CONSENT = "pn_consent";

  document.addEventListener("alpine:init", () => {
    const Alpine = window.Alpine;

    // Whole-page state: the mobile full-screen menu.
    Alpine.data("site", () => ({
      menuOpen: false,
      get menuClosed() { return !this.menuOpen; },
      get menuExpanded() { return this.menuOpen ? "true" : "false"; },
      get menuLabel() { return this.menuOpen ? "Close menu" : "Open menu"; },
      toggleMenu() { this.setMenu(!this.menuOpen); },
      closeMenu() { if (this.menuOpen) this.setMenu(false); },
      setMenu(open) {
        this.menuOpen = open;
        root.classList.toggle("menu-open", open);
        // Keep keyboard focus inside the full-screen menu while it is open.
        ["main", "site-footer"].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.inert = open;
        });
        // x-show reveals the menu on the next frame; focus once it is displayed.
        if (open) setTimeout(() => {
          const first = document.querySelector("#mobile-menu a, #mobile-menu button");
          if (first) first.focus();
        }, 80);
      },
    }));

    // M3: Services mega-menu. Opens on hover (desktop) or on the chevron button (keyboard, touch).
    Alpine.data("megaMenu", () => ({
      open: false,
      timer: null,
      get expanded() { return this.open ? "true" : "false"; },
      get itemClass() { return this.open ? "is-open" : ""; },
      show() { clearTimeout(this.timer); this.open = true; },
      hide() { this.timer = setTimeout(() => { this.open = false; }, 120); },
      toggle() { this.open = !this.open; },
      close() { this.open = false; },
      escape() {
        if (!this.open) return;
        this.open = false;
        this.$refs.trigger.focus();
      },
      focusOut(ev) {
        if (!this.$root.contains(ev.relatedTarget)) this.open = false;
      },
    }));

    // Simple show/hide (mobile Services list, FAQ later).
    Alpine.data("disclosure", () => ({
      open: false,
      get expanded() { return this.open ? "true" : "false"; },
      get chevronClass() { return this.open ? "rotate-180" : ""; },
      toggle() { this.open = !this.open; },
    }));

    // M13: one FAQ item. Panels are open without JavaScript (see the <noscript> style).
    Alpine.data("faqItem", () => ({
      open: false,
      get expanded() { return this.open ? "true" : "false"; },
      get itemClass() { return this.open ? "is-open" : ""; },
      init() { this.$refs.panel.inert = true; },
      toggle() {
        this.open = !this.open;
        this.$refs.panel.inert = !this.open;
      },
    }));

    // Contact map: the outside map loads only when the visitor asks for it.
    Alpine.data("mapEmbed", () => ({
      loaded: false,
      get notLoaded() { return !this.loaded; },
      load() {
        if (this.loaded) return;
        const frame = document.createElement("iframe");
        frame.src = this.$root.dataset.src;
        frame.title = this.$root.dataset.title || "Map";
        frame.className = "map-frame";
        frame.loading = "lazy";
        frame.referrerPolicy = "no-referrer-when-downgrade";
        frame.allowFullscreen = true;
        this.$refs.slot.appendChild(frame);
        this.loaded = true;
        frame.focus();
      },
    }));

    // Share: copy the article link.
    Alpine.data("copyLink", () => ({
      status: "",
      get label() { return this.status ? this.status : "Copy link"; },
      copy() {
        const url = this.$root.dataset.url;
        const done = () => {
          this.status = "Link copied";
          setTimeout(() => { this.status = ""; }, 2500);
        };
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => { this.status = url; });
        else this.status = url;
      },
    }));

    // Cookie notice page: reopen the cookie banner to change the choice.
    Alpine.data("cookieSettings", () => ({
      open() { window.dispatchEvent(new CustomEvent("cookie-settings")); },
    }));

    // Cookie banner: analytics only after Accept. Choice kept for 180 days.
    Alpine.data("cookieBanner", () => ({
      show: false,
      init() { this.show = !document.cookie.split("; ").some((c) => c.startsWith(`${CONSENT}=`)); },
      accept() { this.save("accepted"); window.dispatchEvent(new CustomEvent("pn:consent", { detail: "accepted" })); },
      reject() { this.save("rejected"); },
      reopen() { this.show = true; },
      save(value) {
        const secure = location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `${CONSENT}=${value}; Max-Age=15552000; Path=/; SameSite=Lax${secure}`;
        this.show = false;
      },
    }));
  });
})();
