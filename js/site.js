/* =========================================================================
   indieZAM portfolio — front-end renderer
   Reads /data/projects.json and builds the public pages.
   Each page sets <body data-page="home|games|design">.
   ========================================================================= */
(function () {
  "use strict";

  // keep ".html" (and "index") out of the address bar
  const clean = location.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
  if (clean !== location.pathname && location.protocol !== "file:") {
    history.replaceState(history.state, "", clean + location.search + location.hash);
  }

  const DATA_URL = "data/projects.json";

  /* ---------- tiny helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, cls) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  };
  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const hasText = (s) => typeof s === "string" && s.trim().length > 0;

  /* ---------- media ---------- */
  function youTubeId(url) {
    const m = String(url).match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/
    );
    return m ? m[1] : null;
  }
  function vimeoId(url) {
    const m = String(url).match(/vimeo\.com\/(?:video\/)?(\d+)/);
    return m ? m[1] : null;
  }
  function isVideoFile(url) {
    return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(String(url));
  }

  /** Returns a thumbnail descriptor for a card. */
  function thumbFor(p) {
    if (hasText(p.image)) return { kind: "img", src: p.image };
    if (hasText(p.media)) {
      const yt = youTubeId(p.media);
      if (yt) return { kind: "img", src: `https://img.youtube.com/vi/${yt}/hqdefault.jpg`, play: true };
      if (isVideoFile(p.media)) return { kind: "video", src: p.media };
      return { kind: "img", src: "", play: true };
    }
    return { kind: "none" };
  }

  /** Returns an embed node for a large showcase (video if available, else image). */
  function embedFor(p) {
    if (hasText(p.media)) {
      const yt = youTubeId(p.media);
      if (yt) {
        const wrap = el("div");
        wrap.style.cssText = "width:100%;height:100%;aspect-ratio:16/9;";
        const f = el("iframe");
        f.src = `https://www.youtube.com/embed/${yt}`;
        f.title = p.title || "video";
        f.loading = "lazy";
        f.allow = "accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
        f.allowFullscreen = true;
        f.style.cssText = "width:100%;height:100%;border:0;display:block;";
        wrap.appendChild(f);
        return wrap;
      }
      const vm = vimeoId(p.media);
      if (vm) {
        const f = el("iframe");
        f.src = `https://player.vimeo.com/video/${vm}`;
        f.loading = "lazy";
        f.allow = "autoplay; fullscreen; picture-in-picture";
        f.allowFullscreen = true;
        f.style.cssText = "width:100%;height:100%;border:0;display:block;aspect-ratio:16/9;";
        return f;
      }
      if (isVideoFile(p.media)) {
        const v = el("video");
        v.src = p.media;
        v.controls = true;
        if (hasText(p.image)) v.poster = p.image;
        return v;
      }
    }
    if (hasText(p.image)) {
      const img = el("img");
      img.src = p.image;
      img.alt = p.title || "";
      img.loading = "lazy";
      return img;
    }
    const ph = el("div", "ph");
    ph.textContent = "no preview yet";
    return ph;
  }

  /** Ordered list of media sources for a project: video, cover, then gallery. */
  function slidesFor(p) {
    const out = [];
    if (hasText(p.media)) out.push(p.media);
    if (hasText(p.image)) out.push(p.image);
    (p.gallery || []).forEach((g) => {
      const s = typeof g === "string" ? g : g && g.src;
      if (hasText(s)) out.push(s);
    });
    return out.filter((s, i) => out.indexOf(s) === i);
  }

  /** Build a DOM node for a single media source (image / gif / video / embed). */
  function slideNodeFor(src, title, poster) {
    if (youTubeId(src) || vimeoId(src) || isVideoFile(src)) {
      return embedFor({ media: src, image: poster, title: title });
    }
    return embedFor({ image: src, title: title });
  }

  function thumbNode(p) {
    const t = thumbFor(p);
    const box = el("div", "work-thumb");
    if (t.kind === "img" && hasText(t.src)) {
      const img = el("img");
      img.src = t.src;
      img.alt = p.title || "";
      img.loading = "lazy";
      box.appendChild(img);
    } else if (t.kind === "video") {
      const v = el("video");
      v.src = t.src;
      v.muted = true;
      v.playsInline = true;
      box.appendChild(v);
    } else {
      const ph = el("div", "ph");
      ph.textContent = "no preview yet";
      box.appendChild(ph);
    }
    if (t.play) {
      const play = el("div", "play");
      play.textContent = "\u25B6";
      box.appendChild(play);
    }
    const n = slidesFor(p).length;
    if (n > 1) {
      const badge = el("div", "thumb-count");
      badge.innerHTML = '<span class="tc-ico">\u25A3</span>' + n;
      box.appendChild(badge);
    }
    return box;
  }

  /* ---------- builders ---------- */
  function chips(tags) {
    const c = el("div", "chips");
    (tags || []).forEach((t) => {
      const chip = el("span", "chip");
      chip.textContent = t;
      c.appendChild(chip);
    });
    return c;
  }

  function linkButtons(links, variant) {
    const frag = document.createDocumentFragment();
    (links || []).forEach((l) => {
      if (!hasText(l.url) && !hasText(l.label)) return;
      const a = el("a");
      a.href = hasText(l.url) ? l.url : "#";
      if (hasText(l.url)) {
        a.target = "_blank";
        a.rel = "noopener";
      }
      if (variant === "btn") {
        a.className = "btn " + (l.secondary ? "btn--ghost" : "btn--dark");
        a.innerHTML = esc(l.label) + ' <span class="arrow">\u2197</span>';
      } else {
        a.innerHTML = esc(l.label) + " \u2197";
      }
      frag.appendChild(a);
    });
    return frag;
  }

  function underConstruction(label) {
    const d = el("div", "under");
    d.innerHTML =
      '<div class="uc-ico">\uD83C\uDF31</div>' +
      "<h3>under construction</h3>" +
      "<p>This part of the garden is still growing. New " +
      esc(String(label).toLowerCase()) +
      " work is on the way \u2014 check back soon!</p>" +
      '<div class="uc-bar"><span></span></div>';
    return d;
  }

  /* ---------- game showcase card ---------- */
  function showCard(p) {
    const card = el("article", "show-card");

    const media = el("div", "show-media");
    media.appendChild(embedFor(p));
    if (slidesFor(p).length > 1) {
      const more = el("button", "show-gallery-btn");
      more.innerHTML = '<span class="tc-ico">\u25A3</span> view gallery (' + slidesFor(p).length + ")";
      more.addEventListener("click", (e) => { e.stopPropagation(); openLightbox(p); });
      media.appendChild(more);
    }

    const body = el("div", "show-body");
    if ((p.tags || []).length) body.appendChild(chips(p.tags));

    const h = el("h2");
    h.textContent = (p.title || "untitled").toLowerCase();
    body.appendChild(h);

    if (hasText(p.status)) {
      const st = el("div", "status-pill");
      st.textContent = p.status;
      body.appendChild(st);
    }
    if (hasText(p.description)) {
      const desc = el("p");
      desc.textContent = p.description;
      body.appendChild(desc);
    }
    const hasStory = storyBlocks(p).length > 0;
    if ((p.links || []).length || hasStory) {
      const btns = el("div", "btns");
      if (hasStory) btns.appendChild(storyButton(p));
      btns.appendChild(linkButtons(p.links, "btn"));
      body.appendChild(btns);
    }

    card.appendChild(media);
    card.appendChild(body);
    return card;
  }

  /* ---------- project stories ---------- */
  const isVideoSrc = (s) => !!(youTubeId(s) || vimeoId(s) || isVideoFile(s));

  /** The story blocks that actually have something in them. */
  function storyBlocks(p) {
    return (p.story || []).filter((b) => {
      if (!b) return false;
      if (b.type === "heading" || b.type === "text") return hasText(b.text);
      if (b.type === "image") return hasText(b.src);
      if (b.type === "pair") return hasText(b.src) || hasText(b.src2);
      if (b.type === "video") return hasText(b.url);
      return false;
    });
  }

  function storyHref(p) {
    const preview = /[?&]preview=1\b/.test(location.search) ? "&preview=1" : "";
    return "project?id=" + encodeURIComponent(p.id) + preview;
  }

  function storyButton(p) {
    const a = el("a", "btn story-btn");
    a.href = storyHref(p);
    a.innerHTML = 'read the story <span class="arrow">\u2192</span>';
    return a;
  }

  function storyImage(src, alt) {
    const box = el("div", "story-frame");
    const img = el("img");
    img.src = src;
    img.alt = alt || "";
    img.loading = "lazy";
    box.appendChild(img);
    return box;
  }

  function storyNode(b, p) {
    if (b.type === "heading") {
      const h = el("h2");
      h.textContent = b.text;
      return h;
    }
    if (b.type === "text") {
      const d = el("div", "story-text");
      b.text.split(/\n\s*\n/).filter(hasText).forEach((para) => {
        const n = el("p");
        n.textContent = para.trim();
        d.appendChild(n);
      });
      return d;
    }
    const fig = el("figure", "story-" + b.type);
    const alt = b.caption || p.title;
    if (b.type === "pair") {
      const row = el("div", "story-pair-row");
      [b.src, b.src2].filter(hasText).forEach((src) => row.appendChild(storyImage(src, alt)));
      fig.appendChild(row);
    } else if (b.type === "image") {
      fig.appendChild(storyImage(b.src, alt));
    } else if (isVideoSrc(b.url)) {
      const v = el("div", "story-embed");
      v.appendChild(slideNodeFor(b.url, p.title, ""));
      fig.appendChild(v);
    } else {
      const a = el("a");
      a.href = b.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "watch the video \u2197";
      fig.appendChild(a);
    }
    if (hasText(b.caption)) {
      const c = el("figcaption");
      c.textContent = b.caption;
      fig.appendChild(c);
    }
    return fig;
  }

  function renderProjectPage(data) {
    const id = getParam("id");
    const p = (data.projects || []).find((x) => x.id === id);
    const title = $("#story-title");
    const host = $("#story-body");
    renderSocials(data);
    if (!p) {
      title.textContent = "project not found";
      $("#story-lead").textContent = "That link doesn't match a project. It may have been renamed or removed.";
      $("#story-eyebrow").textContent = "oops";
      return;
    }
    const cat = (data.categories || []).find((c) => c.id === p.category);
    document.title = (p.title || "project") + " \u2014 " + (data.site.handle || data.site.name);
    title.textContent = (p.title || "untitled").toLowerCase();
    $("#story-eyebrow").textContent =
      [cat && cat.label, p.status, p.year].filter(hasText).join(" \u00B7 ").toLowerCase();
    $("#story-lead").textContent = p.description || "";
    if (cat) {
      const back = $("#story-back");
      back.href = catHref(cat);
      back.innerHTML = '<span class="arrow">\u2190</span> back to ' + esc(cat.label.toLowerCase());
    }
    const extra = $("#story-extra");
    if ((p.tags || []).length) extra.appendChild(chips(p.tags));
    if ((p.links || []).length) {
      const btns = el("div", "btns");
      btns.appendChild(linkButtons(p.links, "btn"));
      extra.appendChild(btns);
    }

    const cover = hasText(p.media) ? p.media : p.image;
    if (hasText(cover)) {
      const fig = el("figure", "story-cover");
      if (isVideoSrc(cover)) {
        const v = el("div", "story-embed");
        v.appendChild(slideNodeFor(cover, p.title, p.image));
        fig.appendChild(v);
      } else {
        fig.appendChild(storyImage(cover, p.title));
      }
      host.appendChild(fig);
    }
    storyBlocks(p).forEach((b) => host.appendChild(storyNode(b, p)));
  }

  /* ---------- design work card ---------- */
  function workCard(p) {
    const card = el("article", "work-card");
    card.appendChild(thumbNode(p));

    const body = el("div", "work-body");
    const h = el("h3");
    h.textContent = (p.title || "untitled").toLowerCase();
    body.appendChild(h);

    const metaBits = [];
    if (hasText(p.status)) metaBits.push(p.status);
    if (hasText(p.year)) metaBits.push(p.year);
    if (hasText(p.description)) {
      const desc = el("p");
      desc.textContent = p.description;
      body.appendChild(desc);
    } else if (metaBits.length) {
      const desc = el("p");
      desc.textContent = metaBits.join(" \u00B7 ");
      body.appendChild(desc);
    }

    if ((p.tags || []).length) {
      const t = el("div", "work-tags");
      t.appendChild(chips(p.tags));
      body.appendChild(t);
    }
    if ((p.links || []).length) {
      const lk = el("div", "work-links");
      lk.appendChild(linkButtons(p.links));
      // external links shouldn't also trigger the lightbox
      lk.querySelectorAll("a").forEach((a) =>
        a.addEventListener("click", (e) => e.stopPropagation())
      );
      body.appendChild(lk);
    }

    // click goes to the story (or the preview when there isn't one);
    // resting the mouse on a card opens the preview
    const hasStory = storyBlocks(p).length > 0;
    const open = () => {
      stopHover();
      if (!hasStory) return openLightbox(p);
      const a = storyButton(p);       // a real link click, so the page wipe plays
      a.hidden = true;
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
    card.tabIndex = 0;
    card.setAttribute("role", hasStory ? "link" : "button");
    card.style.cursor = "pointer";
    hoverPreview(card, p);
    card.addEventListener("click", (e) => {
      if (hasStory && (e.ctrlKey || e.metaKey)) return window.open(storyHref(p), "_blank");
      open();
    });
    card.addEventListener("keydown", (e) => {
      if (e.target !== card) return;  // let the link buttons inside work
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });

    card.appendChild(body);
    return card;
  }

  /* ---------- hover preview ---------- */
  const HOVER_DELAY = 300;
  let hoverTimer = null;
  let hoverShown = null;   // don't reopen until the mouse has left this card
  let restAt = { x: 0, y: 0 };
  function stopHover() { clearTimeout(hoverTimer); hoverTimer = null; }
  function hoverPreview(card, p) {
    const arm = (e) => {
      stopHover();
      if (e.pointerType !== "mouse" || hoverShown === card || lbEl) return;
      // resting on a link button shouldn't pop the preview over it
      if (e.target.closest("a")) return;
      restAt = { x: e.clientX, y: e.clientY };
      hoverTimer = setTimeout(() => {
        if (!card.isConnected) return;
        hoverShown = card;
        cameFrom = card;
        openLightbox(p, true);
      }, HOVER_DELAY);
    };
    card.addEventListener("pointerleave", stopHover);
    // only real movement starts the wait (not a preview closing under the mouse),
    // and the wait only counts while the mouse is resting
    card.addEventListener("pointermove", (e) => {
      if (!hoverTimer || e.target.closest("a")
          || Math.hypot(e.clientX - restAt.x, e.clientY - restAt.y) > 6) arm(e);
    });
  }
  document.addEventListener("pointerover", (e) => {
    if (hoverShown && !lbEl && !hoverShown.contains(e.target)) hoverShown = null;
  });
  window.addEventListener("pagehide", stopHover);

  /* ---------- lightbox (with gallery carousel) ---------- */
  let lbEl = null;
  let lbKeyHandler = null;
  let lbCleanup = null;
  let cameFrom = null;   // the card (or button) the preview was opened from
  document.addEventListener("click", (e) => {
    stopHover();   // a click beats a preview that is still waiting
    cameFrom = e.target.closest(".work-card, .show-card") || e.target;
  }, true);
  function closeLightbox() {
    if (lbKeyHandler) { document.removeEventListener("keydown", lbKeyHandler); lbKeyHandler = null; }
    if (lbEl) {
      const gone = lbEl;
      gone.classList.add("lightbox--out");   // fade away, then drop it
      setTimeout(() => gone.remove(), 200);
      lbEl = null;
      document.body.style.overflow = "";
    }
    if (lbCleanup) { lbCleanup(); lbCleanup = null; }
  }

  /* A hover preview is only a peek: it lets clicks through to the card
     and goes away as soon as the mouse moves or the page scrolls. */
  function peekUntilMoved() {
    const from = { x: restAt.x, y: restAt.y };
    const moved = (e) => {
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) closeLightbox();
    };
    document.addEventListener("pointermove", moved);
    window.addEventListener("scroll", closeLightbox);
    return () => {
      document.removeEventListener("pointermove", moved);
      window.removeEventListener("scroll", closeLightbox);
    };
  }

  function openLightbox(p, peek) {
    closeLightbox();
    const slides = slidesFor(p);
    if (!slides.length) slides.push("");
    const poster = hasText(p.image) ? p.image : "";
    let idx = 0;

    const overlay = el("div", "lightbox");
    const box = el("div", "lb-box" + (slides.length > 1 ? " has-gallery" : ""));

    /* --- media stage --- */
    const stage = el("div", "lb-media");
    const prev = el("button", "lb-nav lb-prev");
    prev.setAttribute("aria-label", "Previous");
    prev.innerHTML = "\u2039";
    const next = el("button", "lb-nav lb-next");
    next.setAttribute("aria-label", "Next");
    next.innerHTML = "\u203A";
    const counter = el("div", "lb-counter");

    const thumbs = el("div", "lb-thumbs");

    const showSlide = (i) => {
      idx = (i + slides.length) % slides.length;
      stage.querySelectorAll(".lb-slide").forEach((n) => n.remove());
      const slide = el("div", "lb-slide");
      slide.appendChild(slideNodeFor(slides[idx], p.title, poster));
      stage.insertBefore(slide, prev.parentNode === stage ? prev : null);
      counter.textContent = idx + 1 + " / " + slides.length;
      thumbs.querySelectorAll(".lb-thumb").forEach((t, j) =>
        t.classList.toggle("is-active", j === idx)
      );
    };

    if (slides.length > 1) {
      prev.addEventListener("click", (e) => { e.stopPropagation(); showSlide(idx - 1); });
      next.addEventListener("click", (e) => { e.stopPropagation(); showSlide(idx + 1); });
      stage.appendChild(prev);
      stage.appendChild(next);
      stage.appendChild(counter);

      slides.forEach((src, j) => {
        const t = el("button", "lb-thumb");
        const isVid = youTubeId(src) || vimeoId(src) || isVideoFile(src);
        if (isVid) {
          const yt = youTubeId(src);
          if (yt) {
            const im = el("img"); im.src = "https://img.youtube.com/vi/" + yt + "/default.jpg"; t.appendChild(im);
          } else if (hasText(poster)) {
            const im = el("img"); im.src = poster; t.appendChild(im);
          }
          const pl = el("span", "lb-thumb-play"); pl.textContent = "\u25B6"; t.appendChild(pl);
        } else {
          const im = el("img"); im.src = src; im.alt = ""; im.loading = "lazy"; t.appendChild(im);
        }
        t.addEventListener("click", (e) => { e.stopPropagation(); showSlide(j); });
        thumbs.appendChild(t);
      });
    }
    box.appendChild(stage);

    /* --- info panel --- */
    const info = el("div", "lb-info");
    const h = el("h3");
    h.textContent = (p.title || "untitled").toLowerCase();
    info.appendChild(h);

    const meta = [];
    if (hasText(p.status)) meta.push(p.status);
    if (hasText(p.year)) meta.push(p.year);
    if (meta.length) {
      const m = el("div", "lb-meta");
      m.textContent = meta.join(" \u00B7 ");
      info.appendChild(m);
    }
    if (hasText(p.description)) {
      const d = el("p");
      d.textContent = p.description;
      info.appendChild(d);
    }
    if ((p.tags || []).length) info.appendChild(chips(p.tags));
    if (slides.length > 1) info.appendChild(thumbs);
    if (storyBlocks(p).length) {
      const more = el("div", "lb-links");
      more.appendChild(storyButton(p));
      info.appendChild(more);
    }
    if ((p.links || []).length) {
      const lk = el("div", "lb-links");
      lk.appendChild(linkButtons(p.links, "btn"));
      info.appendChild(lk);
    }
    box.appendChild(info);

    const close = el("button", "lb-close");
    close.setAttribute("aria-label", "Close");
    close.innerHTML = "\u2715";
    close.addEventListener("click", closeLightbox);
    box.appendChild(close);

    overlay.appendChild(box);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) closeLightbox(); });
    lbKeyHandler = (e) => {
      if (e.key === "Escape") closeLightbox();
      else if (slides.length > 1 && e.key === "ArrowLeft") showSlide(idx - 1);
      else if (slides.length > 1 && e.key === "ArrowRight") showSlide(idx + 1);
    };
    document.addEventListener("keydown", lbKeyHandler);

    document.body.appendChild(overlay);
    lbEl = overlay;
    showSlide(0);
    if (peek) {
      overlay.classList.add("lightbox--peek");
      lbCleanup = peekUntilMoved();
    } else {
      document.body.style.overflow = "hidden";
      hoverShown = cameFrom;   // closing it shouldn't bring a peek straight back
    }
  }

  /* ---------- page renderers ---------- */
  function getParam(name) {
    try { return new URLSearchParams(location.search).get(name) || ""; }
    catch (e) { return ""; }
  }
  function catLayout(c) {
    // new "layout" field wins; fall back to the old "page" field for older data
    return c.layout || (c.page === "games" ? "showcase" : "grid");
  }
  function catHref(c) { return "category?cat=" + encodeURIComponent(c.id); }

  function byCategory(data, catId) {
    return (data.projects || []).filter((p) => p.category === catId);
  }

  function renderNavBrand(data) {
    document.querySelectorAll("[data-brand-name]").forEach((n) => {
      n.textContent = data.site.handle || data.site.name;
    });
  }

  function renderHome(data) {
    const s = data.site;
    const setText = (sel, val) => {
      const n = $(sel);
      if (n && hasText(val)) n.textContent = val;
    };

    const h1 = $("#hero-title");
    if (h1) h1.innerHTML = "hey, i'm " + esc((s.firstName || s.name || "azam").toLowerCase()) + '<span class="dot">.</span>';
    setText("#hero-tag", s.tagline);
    const bubble = $("#hero-bubble");
    if (bubble && hasText(s.heroBubble)) bubble.textContent = s.heroBubble;

    // about
    const at = $("#about-text");
    if (at) {
      at.innerHTML = "";
      (s.about || []).forEach((para) => {
        const p = el("p");
        p.textContent = para;
        at.appendChild(p);
      });
    }
    const stats = $("#about-stats");
    if (stats) {
      stats.innerHTML = "";
      (s.stats || []).forEach((st) => {
        const row = el("div", "stat");
        row.innerHTML = "<b>" + esc(st.value) + "</b><span>" + esc(st.label) + "</span>";
        stats.appendChild(row);
      });
    }

    // featured row: first three featured projects that have a picture
    const featured = $("#featured-grid");
    if (featured) {
      const items = (data.projects || [])
        .filter((p) => p.featured && thumbFor(p).kind !== "none" &&
          (data.categories || []).some((c) => c.id === p.category))
        .slice(0, 3);
      featured.innerHTML = "";
      items.forEach((p) => featured.appendChild(workCard(p)));
      $("#featured").hidden = !items.length;
    }

    // category cards
    const grid = $("#cat-grid");
    if (grid) {
      grid.innerHTML = "";
      (data.categories || [])
        .filter((c) => c.home !== false)
        .forEach((c) => {
          const count = byCategory(data, c.id).length;
          const a = el("a", "cat-card" + (count === 0 ? " is-empty" : ""));
          a.href = catHref(c);
          a.innerHTML =
            '<div class="cat-ico">' + esc(c.icon || "\u2B50") + "</div>" +
            "<h3>" + esc(c.label.toLowerCase()) + "</h3>" +
            "<p>" + esc(c.blurb || "") + "</p>" +
            '<div class="cat-meta">' +
            '<span class="cat-count">' +
            (count === 0 ? "under construction" : count + (count === 1 ? " project" : " projects")) +
            "</span>" +
            '<span class="cat-go">view \u2192</span>' +
            "</div>";
          grid.appendChild(a);
        });
    }

    // contact email
    document.querySelectorAll("[data-email]").forEach((a) => {
      if (hasText(s.email)) {
        a.href = gmailLink(s.email);
        a.target = "_blank";
        a.rel = "noopener";
      }
    });

    wireAppleBonk();

    // footer socials
    renderSocials(data);
  }

  /* ---------- interactive hero apple (click = bonk + screen shake) ---------- */
  function wireAppleBonk() {
    const logo = $(".hero-logo");
    if (!logo || logo._bonkWired) return;
    logo._bonkWired = true;
    logo.setAttribute("title", "give it a poke!");
    const bonk = () => {
      logo.classList.remove("bonk");
      document.body.classList.remove("screen-shake");
      void logo.offsetWidth; // force reflow so the animation restarts on rapid clicks
      logo.classList.add("bonk");
      document.body.classList.add("screen-shake");
    };
    logo.addEventListener("click", bonk);
    logo.addEventListener("animationend", (e) => {
      if (e.animationName === "apple-bonk") logo.classList.remove("bonk");
    });
    document.body.addEventListener("animationend", (e) => {
      if (e.target === document.body && e.animationName === "screen-shake")
        document.body.classList.remove("screen-shake");
    });
  }

  function renderSocials(data) {
    const box = $("#footer-social");
    if (!box) return;
    box.innerHTML = "";
    (data.site.socials || [])
      .filter((x) => hasText(x.url))
      .forEach((x) => {
        const a = el("a");
        a.href = x.url;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = x.label;
        box.appendChild(a);
      });
  }

  function renderGamesPage(data) {
    const host = $("#games-list");
    if (!host) return;
    const cat = (data.categories || []).find((c) => c.id === "games");
    const lead = $("#page-lead");
    if (lead && cat && hasText(cat.longBlurb)) lead.textContent = cat.longBlurb;

    const items = byCategory(data, "games");
    host.innerHTML = "";
    if (!items.length) {
      host.appendChild(underConstruction("game"));
      return;
    }
    const wrap = el("div", "showcase");
    items.forEach((p) => wrap.appendChild(showCard(p)));
    host.appendChild(wrap);
    renderSocials(data);
  }

  function renderDesignPage(data) {
    const host = $("#design-sections");
    if (!host) return;
    host.innerHTML = "";
    const cats = (data.categories || []).filter((c) => c.page === "design");
    const single = cats.length === 1; // page header already names it
    cats.forEach((c) => {
      const section = el("section", "cat-section");
      section.id = c.id;

      if (!single) {
        const head = el("div", "cat-head");
        head.innerHTML =
          "<div><h2>" + esc(c.label.toLowerCase()) + "</h2>" +
          (hasText(c.longBlurb) ? "<p>" + esc(c.longBlurb) + "</p>" : "") +
          "</div>";
        section.appendChild(head);
      }

      const items = byCategory(data, c.id);
      if (!items.length) {
        section.appendChild(underConstruction(c.label));
      } else {
        const grid = el("div", "work-grid");
        items.forEach((p) => grid.appendChild(workCard(p)));
        section.appendChild(grid);
      }
      host.appendChild(section);
    });
    renderSocials(data);
  }

  /* ---------- category page (generic, one template for every category) ---------- */
  function renderCategoryPage(data) {
    const host = $("#category-body");
    if (!host) return;
    const cats = data.categories || [];
    const id = getParam("cat");
    const c = cats.find((x) => x.id === id);
    const eyebrow = $("#cat-eyebrow"), title = $("#cat-title"), lead = $("#cat-lead");

    if (!c) {
      document.title = "Not found — indieZAM";
      if (eyebrow) eyebrow.textContent = "hmm";
      if (title) title.textContent = "category not found";
      if (lead) lead.textContent = "That category doesn't exist (yet). Pick one below:";
      host.innerHTML = "";
      const grid = el("div", "cat-grid");
      cats.filter((x) => x.home !== false).forEach((cc) => {
        const a = el("a", "cat-card" + (byCategory(data, cc.id).length ? "" : " is-empty"));
        a.href = catHref(cc);
        a.innerHTML =
          '<div class="cat-ico">' + esc(cc.icon || "\u2B50") + "</div>" +
          "<h3>" + esc((cc.label || "").toLowerCase()) + "</h3>" +
          "<p>" + esc(cc.blurb || "") + "</p>";
        grid.appendChild(a);
      });
      host.appendChild(grid);
      renderSocials(data);
      return;
    }

    document.title = c.label + " — indieZAM";
    if (eyebrow) eyebrow.textContent = (c.label || "").toLowerCase();
    if (title) title.textContent = (c.label || "").toLowerCase();
    if (lead) lead.textContent = hasText(c.longBlurb) ? c.longBlurb : (c.blurb || "");

    const items = byCategory(data, c.id);
    host.innerHTML = "";
    if (!items.length) {
      host.appendChild(underConstruction(c.label));
      renderSocials(data);
      return;
    }
    if (catLayout(c) === "showcase") {
      const wrap = el("div", "showcase");
      items.forEach((p) => wrap.appendChild(showCard(p)));
      host.appendChild(wrap);
    } else {
      const grid = el("div", "work-grid");
      items.forEach((p) => grid.appendChild(workCard(p)));
      host.appendChild(grid);
    }
    renderSocials(data);
  }

  /** Packages are public once published; before that, only the owner sees them. */
  function packagesVisible(data) {
    const s = data.services;
    if (!s || !(s.packages || []).length) return false;
    if (s.published) return true;
    let preview = false;
    try {
      preview = /[?&]preview=1\b/.test(location.search) && !!localStorage.getItem("indiezam_portfolio_draft");
    } catch (e) {}
    return preview || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  }
  window.izPackagesVisible = packagesVisible;

  /* Gmail's compose window, for visitors with no email app set up */
  function gmailLink(to, subject, body) {
    return "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(to) +
      (subject ? "&su=" + encodeURIComponent(subject) : "") +
      (body ? "&body=" + encodeURIComponent(body) : "");
  }
  window.izGmailLink = gmailLink;

  /* ---------- nav (data-driven: one link per category) ---------- */
  function buildNav(data) {
    const links = $(".nav-links");
    const page = document.body.getAttribute("data-page");
    const open = page === "project" && (data.projects || []).find((p) => p.id === getParam("id"));
    const curCat = open ? open.category : getParam("cat");
    if (links) {
      const parts = [];
      parts.push('<li><a href="./"' + (page === "home" ? ' class="active"' : "") + ">home</a></li>");
      (data.categories || []).forEach((c) => {
        const active = (page === "category" || page === "project") && curCat === c.id ? ' class="active"' : "";
        parts.push('<li><a href="' + catHref(c) + '"' + active + ">" + esc((c.label || "").toLowerCase()) + "</a></li>");
      });
      if (packagesVisible(data)) {
        parts.push('<li><a href="packages"' + (page === "packages" ? ' class="active"' : "") + ">packages</a></li>");
      }
      const aboutHref = page === "home" ? "#about" : "./#about";
      parts.push('<li><a href="' + aboutHref + '">about</a></li>');
      const email = (data.site && data.site.email) || "";
      let contact = "";
      if (hasText(email)) contact = ' href="' + esc(gmailLink(email)) + '" target="_blank" rel="noopener"';
      parts.push('<li class="nav-cta"><a class="btn btn--dark"' + contact + ">email me <span class=\"arrow\">\u2197</span></a></li>");
      links.innerHTML = parts.join("");
    }
    const toggle = $(".nav-toggle");
    if (toggle && links) {
      toggle.onclick = () => links.classList.toggle("open");
      links.querySelectorAll("a").forEach((a) =>
        a.addEventListener("click", () => links.classList.remove("open"))
      );
    }
  }

  /* ---------- boot ---------- */
  function showError(msg) {
    const banner = el("div");
    banner.style.cssText =
      "position:fixed;left:16px;right:16px;bottom:16px;z-index:999;background:#fff3f3;" +
      "border:3px solid #a33;border-radius:12px;padding:14px 18px;font-family:var(--font-body);" +
      "color:#a33;box-shadow:4px 4px 0 #a33;max-width:720px;margin:auto;font-size:14px;";
    banner.textContent = msg;
    document.body.appendChild(banner);
  }

  async function boot() {
    let data = window.PORTFOLIO_DATA || null;
    // Admin "live preview" mode: ?preview=1 renders the unsaved draft from localStorage.
    if (!data && /[?&]preview=1\b/.test(location.search)) {
      try {
        const draft = localStorage.getItem("indiezam_portfolio_draft");
        if (draft) data = JSON.parse(draft);
      } catch (e) { /* ignore */ }
    }
    if (!data) {
      try {
        const res = await fetch(DATA_URL, { cache: "no-store" });
        if (!res.ok) throw new Error("HTTP " + res.status);
        data = await res.json();
      } catch (e) {
        showError(
          "Couldn't load project data (" + e.message + "). If you opened this file directly, run it through a web server or GitHub Pages."
        );
        return;
      }
    }
    renderNavBrand(data);
    buildNav(data);
    const page = document.body.getAttribute("data-page");
    if (page === "home") renderHome(data);
    else if (page === "category") renderCategoryPage(data);
    else if (page === "project") renderProjectPage(data);
    else if (page === "packages") renderSocials(data);
    else if (page === "games") renderGamesPage(data);
    else if (page === "design") renderDesignPage(data);
    document.dispatchEvent(new CustomEvent("site:ready", { detail: data }));
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
