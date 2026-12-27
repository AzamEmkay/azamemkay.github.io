/* =========================================================================
   Packages page: cards, prices in the visitor's currency, quote form.
   Content lives in data/projects.json under "services" (edit it in admin).
   ========================================================================= */
(function () {
  "use strict";

  const RATES_URL = "https://open.er-api.com/v6/latest/";
  const SEND_URL = "https://api.web3forms.com/submit";
  const PICKED = "iz_currency";
  const CACHE = "iz_rates";
  const COMMON = ["AED", "USD", "EUR", "GBP", "INR", "PKR", "SAR", "QAR", "KWD", "OMR",
    "BHD", "EGP", "CAD", "AUD", "NZD", "SGD", "MYR", "JPY", "CNY", "ZAR", "TRY", "CHF"];

  /* time zone → country (the best hint a browser gives without asking for location) */
  const ZONES = {
    AE: "Asia/Dubai", IN: "Asia/Kolkata Asia/Calcutta", PK: "Asia/Karachi", SA: "Asia/Riyadh",
    QA: "Asia/Qatar", KW: "Asia/Kuwait", OM: "Asia/Muscat", BH: "Asia/Bahrain", EG: "Africa/Cairo",
    GB: "Europe/London", ZA: "Africa/Johannesburg", TR: "Europe/Istanbul", CH: "Europe/Zurich",
    JP: "Asia/Tokyo", CN: "Asia/Shanghai", SG: "Asia/Singapore", MY: "Asia/Kuala_Lumpur",
    NZ: "Pacific/Auckland",
    US: "America/New_York America/Chicago America/Denver America/Los_Angeles America/Phoenix America/Anchorage Pacific/Honolulu",
    CA: "America/Toronto America/Vancouver America/Edmonton America/Winnipeg America/Halifax",
    DE: "Europe/Berlin Europe/Paris Europe/Madrid Europe/Rome Europe/Amsterdam Europe/Brussels Europe/Vienna Europe/Dublin Europe/Lisbon Europe/Athens Europe/Helsinki"
  };
  const MONEY = {
    AE: "AED", IN: "INR", PK: "PKR", SA: "SAR", QA: "QAR", KW: "KWD", OM: "OMR", BH: "BHD",
    EG: "EGP", GB: "GBP", ZA: "ZAR", TR: "TRY", CH: "CHF", JP: "JPY", CN: "CNY", SG: "SGD",
    MY: "MYR", NZ: "NZD", US: "USD", CA: "CAD", AU: "AUD", DE: "EUR", FR: "EUR", ES: "EUR",
    IT: "EUR", NL: "EUR", BE: "EUR", AT: "EUR", IE: "EUR", PT: "EUR", GR: "EUR", FI: "EUR"
  };

  function guessCurrency(base) {
    let zone = "";
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    if (zone.indexOf("Australia/") === 0) return "AUD";
    for (const country in ZONES) {
      if (ZONES[country].split(" ").indexOf(zone) >= 0) return MONEY[country];
    }
    const langs = navigator.languages || [navigator.language || ""];
    for (const l of langs) {
      const region = String(l).split("-")[1];
      if (region && MONEY[region.toUpperCase()]) return MONEY[region.toUpperCase()];
    }
    return base;
  }

  function read(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }

  async function loadRates(base) {
    let saved = null;
    try { saved = JSON.parse(read(CACHE)); } catch (e) {}
    if (saved && saved.base === base && Date.now() - saved.at < 12 * 3600 * 1000) return saved.rates;
    try {
      const res = await fetch(RATES_URL + encodeURIComponent(base));
      const body = await res.json();
      if (body.result !== "success") return null;
      write(CACHE, JSON.stringify({ base, at: Date.now(), rates: body.rates }));
      return body.rates;
    } catch (e) {
      return null; // offline or blocked: prices stay in the base currency
    }
  }

  function money(amount, currency) {
    try {
      return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
    } catch (e) {
      return currency + " " + Math.round(amount);
    }
  }

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  function start(data) {
    const s = data.services || {};
    const list = (s.packages || []).filter((p) => p && (p.name || "").trim());
    const grid = document.getElementById("pack-grid");
    const form = document.getElementById("quote-form");
    const email = (data.site && data.site.email) || "";
    const base = s.baseCurrency || "AED";

    if (s.title) document.getElementById("pack-title").textContent = s.title;
    document.getElementById("pack-lead").textContent = s.intro || "";

    // unpublished packages are only visible while working on the site
    if (!window.izPackagesVisible(data)) {
      document.getElementById("pack-lead").textContent =
        "Packages are coming soon. In the meantime, email me and tell me what you need.";
      document.getElementById("pack-main").hidden = true;
      return;
    }
    if (!s.published) document.getElementById("pack-draft").hidden = false;

    let currency = read(PICKED) || guessCurrency(base);
    let rates = null;

    /** "AED 750", or "≈ $204" when the visitor uses another currency. */
    function price(p) {
      const n = parseFloat(p.price);
      if (!isFinite(n)) return { main: "price on request", sub: "" };
      const own = money(n, base);
      if (currency === base || !rates || !rates[currency]) return { main: own, sub: "" };
      return { main: "\u2248 " + money(n * rates[currency], currency), sub: own };
    }

    function drawCards() {
      grid.innerHTML = "";
      list.forEach((p) => {
        const card = el("article", "pack-card" + (p.highlight ? " is-top" : ""));
        if (p.highlight) card.appendChild(el("span", "pack-flag", "popular"));
        card.appendChild(el("h2", null, p.name.toLowerCase()));
        const cost = price(p);
        const tag = el("div", "pack-price", cost.main);
        if (p.unit && cost.main !== "price on request") tag.appendChild(el("small", null, " " + p.unit));
        card.appendChild(tag);
        if (cost.sub) card.appendChild(el("div", "pack-base", cost.sub));
        if (p.description) card.appendChild(el("p", null, p.description));
        const ul = el("ul");
        (p.features || []).forEach((f) => ul.appendChild(el("li", null, f)));
        card.appendChild(ul);
        const ask = el("button", "btn", "get a quote");
        ask.type = "button";
        ask.addEventListener("click", () => {
          form.elements.pack.value = p.name;
          document.getElementById("quote").scrollIntoView({ behavior: "smooth" });
          form.elements.name.focus({ preventScroll: true });
        });
        card.appendChild(ask);
        grid.appendChild(card);
      });
    }

    const picker = document.getElementById("pack-currency");
    [base, currency].concat(COMMON).forEach((c, i, all) => {
      if (all.indexOf(c) !== i) return;
      const o = el("option", null, c);
      o.value = c;
      picker.appendChild(o);
    });
    picker.value = currency;
    picker.addEventListener("change", () => {
      currency = picker.value;
      write(PICKED, currency);
      drawCards();
    });

    const select = form.elements.pack;
    list.map((p) => p.name).concat("something else").forEach((name) => {
      const o = el("option", null, name);
      o.value = name;
      select.appendChild(o);
    });

    document.getElementById("pack-note").textContent = s.note || "";
    document.getElementById("quote-email").textContent = email;

    // With a Web3Forms key the request is sent from the page; without one it opens Gmail.
    const key = String(s.formKey || "").trim();
    const send = document.getElementById("quote-send");
    const after = document.getElementById("quote-after");
    const status = document.getElementById("quote-status");
    const backup = document.getElementById("quote-backup");
    const gmail = document.getElementById("quote-gmail");
    const label = (text) => { send.firstChild.textContent = text + " "; };
    const idle = key ? "send request" : "open in gmail";
    label(idle);
    document.getElementById("quote-privacy").hidden = !key;

    function show(text, needBackup) {
      status.textContent = text;
      backup.hidden = !needBackup;
      after.hidden = false;
    }

    let message = "";
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = form.elements;
      if (f.botcheck.checked || send.disabled) return;
      const chosen = list.find((p) => p.name === f.pack.value);
      const lines = ["Name: " + f.name.value, "Email: " + f.email.value, "Package: " + f.pack.value];
      if (chosen) {
        const cost = price(chosen);
        lines.push("Listed price: " + cost.main + (cost.sub ? " (" + cost.sub + ")" : "") +
          (chosen.unit ? " " + chosen.unit : ""));
      }
      if (f.deadline.value) lines.push("Needed by: " + f.deadline.value);
      lines.push("", f.details.value);
      message = lines.join("\n");
      const subject = "Quote request: " + f.pack.value + " \u2014 " + f.name.value;
      gmail.href = window.izGmailLink(email, subject, message);

      if (!key) {
        window.open(gmail.href, "_blank", "noopener");
        show("Gmail should open in a new tab with your message filled in. Press send there.", true);
        return;
      }

      after.hidden = true;
      send.disabled = true;
      label("sending...");
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), 15000);
      let sent = false;
      try {
        const res = await fetch(SEND_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            access_key: key, subject, from_name: "indieZAM website",
            name: f.name.value, email: f.email.value, message
          }),
          signal: stop.signal
        });
        sent = (await res.json()).success === true;
      } catch (err) {}
      clearTimeout(timer);
      send.disabled = false;
      label(idle);
      if (sent) {
        form.reset();
        show("Sent! I'll reply to your email.", false);
      } else {
        show("Sorry, that didn't send. Your message is still here.", true);
      }
    });

    const copy = document.getElementById("quote-copy");
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(message);
        copy.textContent = "copied!";
      } catch (e) {
        copy.textContent = "couldn't copy";
      }
      setTimeout(() => { copy.textContent = "copy message"; }, 2000);
    });

    drawCards();

    // "email me" buttons land here: pick the general option and bring the form into view
    if (location.hash === "#quote") {
      select.value = "something else";
      document.getElementById("quote").scrollIntoView();
    }

    loadRates(base).then((r) => {
      rates = r;
      if (r) drawCards();
      else document.getElementById("rate-line").textContent = "Prices shown in " + base + " (exchange rates unavailable).";
    });
  }

  document.addEventListener("site:ready", (e) => start(e.detail));
})();
