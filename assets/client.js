/* Hot Takes — thin vanilla JS layer: votes, bets, roast form, sharing.
   No frameworks, no innerHTML of user content (textContent only). */
(() => {
  "use strict";

  const lang = document.body.dataset.lang || "en";

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) =>
    Array.from((root || document).querySelectorAll(sel));

  const postJson = async (url, body) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return {
      ok: res.ok,
      status: res.status,
      data: await res.json().catch(() => ({})),
    };
  };

  /* ---------- votes ---------- */

  const issueEl = $(".issue[data-issue-id]");
  if (issueEl) {
    const issueId = parseInt(issueEl.dataset.issueId, 10);
    const status = $("[data-vote-status]", issueEl);
    const applyPercentages = (pcts) => {
      let top = null;
      for (const [persona, pct] of Object.entries(pcts)) {
        const seg = $(`[data-bar="${persona}"]`, issueEl);
        if (seg) seg.style.width = pct + "%";
        if (!top || pct > top.pct) top = { persona, pct };
      }
      if (top && top.pct > 0 && status) {
        status.textContent = issueEl.dataset.i18nSides
          .replace("{pct}", top.pct)
          .replace(
            "{name}",
            issueEl.dataset["name" + cap(top.persona)] || top.persona,
          );
      }
    };
    $$(".vote-btn", issueEl).forEach((btn) => {
      btn.addEventListener("click", async () => {
        $$(".vote-btn", issueEl).forEach((b) => (b.disabled = true));
        const { ok, data } = await postJson("/api/vote", {
          issueId,
          persona: btn.dataset.vote,
        });
        if (ok) {
          applyPercentages(data.percentages || {});
          if (status) {
            status.textContent = data.counted
              ? issueEl.dataset.i18nThanks
              : issueEl.dataset.i18nAlready;
          }
          if (data.counted) {
            btn.dispatchEvent(
              new CustomEvent("hottakes:counted", { bubbles: true }),
            );
          }
        } else {
          $$(".vote-btn", issueEl).forEach((b) => (b.disabled = false));
        }
      });
    });
  }

  /* ---------- bets ---------- */

  const betRow = $("[data-prediction-id]");
  if (betRow) {
    const predictionId = parseInt(betRow.dataset.predictionId, 10);
    const status = $("[data-bet-status]");
    const applyBets = (pcts) => {
      for (const choice of ["hit", "miss"]) {
        const el = $(`[data-bet-pct="${choice}"]`, betRow);
        if (el && typeof pcts[choice] === "number") {
          el.textContent = pcts[choice] + "%";
        }
      }
    };
    $$(".bet-btn", betRow).forEach((btn) => {
      btn.addEventListener("click", async () => {
        $$(".bet-btn", betRow).forEach((b) => (b.disabled = true));
        const choice = btn.dataset.bet;
        const { ok, data } = await postJson("/api/bet", {
          predictionId,
          choice,
        });
        if (ok) {
          applyBets(data.percentages || {});
          if (status) {
            status.textContent = data.counted
              ? betRow.dataset.i18nThanks
              : betRow.dataset.i18nAlready;
          }
          if (data.counted) {
            rememberBet(predictionId, choice);
            btn.dispatchEvent(
              new CustomEvent("hottakes:counted", { bubbles: true }),
            );
          }
        } else {
          $$(".bet-btn", betRow).forEach((b) => (b.disabled = false));
        }
      });
    });
  }

  const BETS_KEY = "hottakes-bets";
  const myBets = () => {
    try {
      return JSON.parse(localStorage.getItem(BETS_KEY) || "{}");
    } catch {
      return {};
    }
  };
  const rememberBet = (id, choice) => {
    const bets = myBets();
    bets[id] = choice;
    try {
      localStorage.setItem(BETS_KEY, JSON.stringify(bets));
    } catch { /* private mode */ }
  };

  /* ---------- oracle page: personal score vs the network ---------- */

  const oraclePage = $(".oracle-page");
  if (oraclePage) {
    const bets = myBets();
    const rows = $$("[data-pred-id]", oraclePage);
    let wins = 0, losses = 0;
    const grid = [];
    rows.slice().reverse().forEach((row) => {
      const outcome = row.dataset.predStatus;
      const mine = bets[row.dataset.predId];
      if (!mine || outcome === "pending" || outcome === "unverifiable") return;
      // Betting "miss" wins when the Oracle misses; betting "hit" wins on a hit.
      const won = mine === outcome;
      if (won) wins++;
      else losses++;
      grid.push(won ? "🟩" : "🟥");
    });
    if (wins + losses > 0) {
      const box = $("[data-my-score]", oraclePage);
      const line = $("[data-my-score-line]", oraclePage);
      const scoreText = `${oraclePage.dataset.i18nMyscore}: ${wins}–${losses} ${
        grid.join("")
      }`;
      if (box && line) {
        box.hidden = false;
        line.textContent = (wins >= losses
          ? oraclePage.dataset.i18nBeat
          : oraclePage.dataset.i18nLost) + " · " + scoreText;
      }
      const shareBtn = $("[data-share-score]", oraclePage);
      if (shareBtn) {
        shareBtn.addEventListener("click", () => {
          share(
            scoreText + " hottakes.iuma.dev/oracle",
            "https://hottakes.iuma.dev/oracle",
            shareBtn,
            oraclePage.dataset.i18nCopied,
          );
        });
      }
    }
  }

  /* ---------- roast form ---------- */

  const roastBox = $("[data-roast-form]");
  if (roastBox) {
    const form = $("form", roastBox);
    const textarea = $("textarea", form);
    const submitBtn = $(".roast-btn", form);
    const result = $("[data-roast-result]", roastBox);
    const scoreEl = $("[data-roast-score]", roastBox);
    const textEl = $("[data-roast-text]", roastBox);
    const shareRow = $("[data-share-row]", roastBox);
    const shareBtn = $("[data-share-roast]", roastBox);
    const shareLabel = $("[data-share-label]", roastBox);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = textarea.value.trim();
      if (!text) return;
      const tokenInput = form.querySelector('[name="cf-turnstile-response"]');
      const token = tokenInput ? tokenInput.value : "";
      submitBtn.disabled = true;
      const original = submitBtn.textContent;
      submitBtn.textContent = roastBox.dataset.i18nLoading;

      const { ok, data } = await postJson("/api/roast", {
        text,
        lang,
        turnstileToken: token,
      });

      submitBtn.disabled = false;
      submitBtn.textContent = original;
      if (window.turnstile && tokenInput) window.turnstile.reset();

      result.hidden = false;
      if (ok && data.roast) {
        scoreEl.textContent = roastBox.dataset.i18nRated.replace(
          "{n}",
          data.score,
        );
        textEl.textContent = data.roast;
        if (data.id && shareRow && shareBtn) {
          shareRow.hidden = false;
          shareLabel.textContent = roastBox.dataset.i18nShare;
          shareBtn.dataset.roastId = data.id;
        }
      } else {
        scoreEl.textContent = "";
        textEl.textContent = data.message || roastBox.dataset.i18nError;
        if (shareRow) shareRow.hidden = true;
      }
    });
  }

  /* ---------- sharing ---------- */

  function roastUrl(id) {
    const prefix = lang === "ru" ? "/ru" : "";
    return "https://hottakes.iuma.dev" + prefix + "/roast/" + id;
  }

  async function share(text, url, btn, copiedLabel) {
    if (navigator.share) {
      try {
        await navigator.share({ text, url });
        return;
      } catch { /* cancelled — fall through to copy */ }
    }
    try {
      await navigator.clipboard.writeText(
        text.includes(url) ? text : text + " " + url,
      );
      const label = btn.querySelector("span") || btn;
      const prev = label.textContent;
      label.textContent = copiedLabel || "copied";
      setTimeout(() => (label.textContent = prev), 2000);
    } catch {
      window.open(
        "https://x.com/intent/post?text=" +
          encodeURIComponent(text + " " + url),
        "_blank",
        "noopener",
      );
    }
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-share-roast]");
    if (!btn || !btn.dataset.roastId) return;
    const container = btn.closest("[data-roast-form], .roast-page");
    const copied = container ? container.dataset.i18nCopied : "copied";
    share(document.title, roastUrl(btn.dataset.roastId), btn, copied);
  });

  function cap(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
})();

/* ---------- modern dynamics: spotlight, count-up, pop ---------- */
(() => {
  "use strict";

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* pointer spotlight on glossy cards (single delegated listener) */
  if (!reducedMotion && matchMedia("(pointer: fine)").matches) {
    let raf = 0;
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest ? e.target.closest(".card") : null;
      if (!card || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = card.getBoundingClientRect();
        card.style.setProperty(
          "--mx",
          ((e.clientX - r.left) / r.width) * 100 + "%",
        );
        card.style.setProperty(
          "--my",
          ((e.clientY - r.top) / r.height) * 100 + "%",
        );
      });
    }, { passive: true });
  }

  /* count-up for big numbers (oracle accuracy, roast score) */
  const countUp = (el) => {
    const m = /^(\d+)(%?)$/.exec(el.textContent.trim());
    if (!m) return;
    const target = parseInt(m[1], 10);
    const suffix = m[2];
    if (target === 0) return;
    const t0 = performance.now();
    const dur = 900;
    const tick = (now) => {
      const k = Math.min((now - t0) / dur, 1);
      const eased = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (!reducedMotion) {
    document.querySelectorAll(".acc-number, .score-number").forEach(countUp);
  }

  /* success pop on counted votes/bets (client.js sets data on response) */
  document.addEventListener("hottakes:counted", (e) => {
    if (reducedMotion) return;
    const el = e.target;
    el.classList.remove("pop");
    void el.offsetWidth; /* restart animation */
    el.classList.add("pop");
  });
})();

/* ---------- admin link (shown only if Cloudflare Access lets us in) ---------- */
(() => {
  "use strict";

  const slot = document.getElementById("admin-nav-slot");
  if (!slot) return;

  // redirect: "manual" — if Access isn't satisfied it redirects to a login
  // page (not JSON); we must not follow that redirect or try to parse HTML
  // as JSON. Any failure here (network, non-200, non-JSON) is silently
  // treated as "not admin" — no console noise, the link just never appears.
  fetch("/admin/whoami", { redirect: "manual" })
    .then((res) => {
      if (!res.ok) return null;
      const ct = res.headers.get("content-type") || "";
      if (!ct.includes("application/json")) return null;
      return res.json();
    })
    .then((data) => {
      if (!data || !data.email) return;
      const a = document.createElement("a");
      a.href = "/admin";
      a.textContent = "admin";
      slot.appendChild(a);
    })
    .catch(() => {/* not admin — stay silent */});
})();
