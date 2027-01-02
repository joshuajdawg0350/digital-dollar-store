/* ============================================================================
   HUSTLE CITY ARCADE — HIGH SCORES (shared module, every cabinet + the room)
   ----------------------------------------------------------------------------
   HOW IT WORKS
   - HC_HS.offer(gameKey, score) is called by a game at its finish line.
     If the score makes the board, the classic arcade overlay opens:
     enter your name, hit REGISTER, and the score posts to the board in
     the arcade (https://digitaldollarstore.org/arcade/high-scores.html).
   - HC_HS.renderBoard(el) draws the board (used by the arcade page).

   STORAGE — THE HONEST TRUTH
   - Scores live in localStorage on the digitaldollarstore.org origin,
     under one key, so the arcade and every game on that origin share one
     board ON THIS DEVICE, IN THIS BROWSER.
   - Games hosted on jdawgsindustries.com (HC1, HC2, Craps) cannot touch
     that storage directly (browsers wall origins off from each other),
     so they write through hs-bridge.html — a tiny page on the arcade's
     origin that receives the score by postMessage, checks the sender's
     origin, and files it on the same board.
   - There is no server in this stack that a visitor's browser can write
     scores to, so this is a per-device board: the scores you see are the
     scores set on this device. A single world board for every player
     would need a small backend (an endpoint + a database) that does not
     exist in the stack today. Nothing here pretends otherwise.
   ============================================================================ */
(function () {
  "use strict";

  var DDS_ORIGIN = "https://digitaldollarstore.org";
  var KEY = "hcArcadeScoresV1";
  var NAME_KEY = "hcArcadeName";
  var KEEP = 50;      /* stored per game */
  var SHOW = 10;      /* shown per game */

  /* Cabinet order matches the arcade room. unit = what the number means.
     money = format with $ · lower = smaller number wins (golf strokes). */
  var GAMES = {
    dragRacing:    { name: "Hustle City Drag Racing", unit: "career earnings", money: true },
    hc1:           { name: "Hustle City",             unit: "final net worth", money: true },
    hc2:           { name: "Hustle City 2",           unit: "final net worth", money: true },
    craps:         { name: "Hustle City Craps",       unit: "best bankroll",   money: true },
    solitaire:     { name: "Hustle City Solitaire",   unit: "points" },
    slotsClassics: { name: "Casino Classics — Slots", unit: "peak credits" },
    slotsSkyline:  { name: "Midnight Skyline — Slots", unit: "peak credits" },
    slotsLuxe:     { name: "Poker Luxe — Slots",      unit: "peak credits" },
    playMidas:     { name: "Play Midas — 10 Hands",   unit: "final chips" },
    holdem:        { name: "Hustle City Hold'em",     unit: "final stack" },
    cosmicBowling: { name: "Cosmic Bowling",         unit: "game score" },
    farms:         { name: "Hustle City Farms",       unit: "cash earned",     money: true },
    spades:        { name: "Hustle City Spades",      unit: "match points" }
  };
  var ORDER = ["dragRacing","hc1","hc2","craps","solitaire","slotsClassics",
    "slotsSkyline","slotsLuxe","playMidas","holdem","cosmicBowling","farms",
    "spades"];

  function isHome() {
    try { return location.origin === DDS_ORIGIN; } catch (e) { return false; }
  }
  function cleanName(s) {
    s = String(s == null ? "" : s).replace(/[<>&"']/g, "").replace(/\s+/g, " ").trim();
    return s.slice(0, 12) || "PLAYER";
  }
  function today() {
    var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  function fmtScore(gameKey, s) {
    var g = GAMES[gameKey] || {};
    var n = Number(s) || 0;
    var body = Math.abs(n).toLocaleString("en-US");
    return (n < 0 ? "-" : "") + (g.money ? "$" : "") + body;
  }
  function fmtDate(iso) {
    var M = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    var p = String(iso || "").split("-");
    if (p.length !== 3) return "";
    return M[(+p[1] || 1) - 1] + " " + (+p[2] || 1);
  }

  /* ---------- board storage (arcade origin only) ---------- */
  function readBoard() {
    try {
      var raw = localStorage.getItem(KEY);
      var b = raw ? JSON.parse(raw) : {};
      return (b && typeof b === "object") ? b : {};
    } catch (e) { return {}; }
  }
  function writeBoard(b) {
    try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) {}
  }
  function sortFor(gameKey, arr) {
    var lower = !!(GAMES[gameKey] || {}).lower;
    return arr.slice().sort(function (a, b) {
      return lower ? (a.s - b.s) || (a.d < b.d ? -1 : 1)
                   : (b.s - a.s) || (a.d < b.d ? -1 : 1);
    });
  }
  function saveLocal(gameKey, name, score) {
    var b = readBoard();
    var arr = Array.isArray(b[gameKey]) ? b[gameKey] : [];
    arr.push({ n: name, s: Math.round(Number(score) || 0), d: today() });
    b[gameKey] = sortFor(gameKey, arr).slice(0, KEEP);
    writeBoard(b);
  }
  function qualifies(gameKey, score) {
    var arr = readBoard()[gameKey] || [];
    if (arr.length < SHOW) return true;
    var sorted = sortFor(gameKey, arr);
    var tenth = sorted[SHOW - 1];
    if (!tenth) return true;
    return (GAMES[gameKey] || {}).lower ? score < tenth.s : score > tenth.s;
  }

  /* ---------- cross-origin bridge (games on jdawgsindustries.com) ---------- */
  var bridgeFrame = null, bridgeReady = null;
  function bridgeSave(gameKey, name, score, done) {
    var finished = false;
    function finish(ok) { if (!finished) { finished = true; done(ok); } }
    function onMsg(e) {
      if (e.origin !== DDS_ORIGIN) return;
      if (e.data && e.data.type === "hc-hs-saved" && e.data.game === gameKey) {
        window.removeEventListener("message", onMsg);
        finish(true);
      }
    }
    window.addEventListener("message", onMsg);
    if (!bridgeFrame) {
      bridgeFrame = document.createElement("iframe");
      bridgeFrame.src = DDS_ORIGIN + "/arcade/hs-bridge.html";
      bridgeFrame.style.cssText = "position:absolute;width:1px;height:1px;left:-9999px;top:-9999px;border:0";
      bridgeFrame.setAttribute("aria-hidden", "true");
      bridgeFrame.tabIndex = -1;
      bridgeReady = new Promise(function (res) {
        bridgeFrame.addEventListener("load", function () { res(); });
        setTimeout(res, 2500);
      });
      (document.body || document.documentElement).appendChild(bridgeFrame);
    }
    bridgeReady.then(function () {
      try {
        bridgeFrame.contentWindow.postMessage(
          { type: "hc-hs-save", game: gameKey, name: name, score: Math.round(Number(score) || 0) },
          DDS_ORIGIN);
      } catch (e) { finish(false); }
      setTimeout(function () { finish(false); }, 3000);
    });
  }

  /* ---------- the registration overlay ---------- */
  var overlay = null, offering = false;
  var CSS = [
    ".hchs-shade{position:fixed;inset:0;background:rgba(2,6,14,.82);z-index:99998;display:flex;align-items:center;justify-content:center;padding:14px}",
    ".hchs-card{background:linear-gradient(180deg,#0C1B30,#05080E);border:1px solid rgba(111,195,255,.55);border-top:4px solid #0096FF;border-radius:18px;max-width:24rem;width:100%;padding:1.4rem 1.3rem 1.3rem;text-align:center;color:#E8EEF6;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;box-shadow:0 18px 60px rgba(0,0,0,.65)}",
    ".hchs-kicker{color:#6FC3FF;font-weight:800;letter-spacing:.24em;text-transform:uppercase;font-size:.72rem;margin:0}",
    ".hchs-title{font-size:1.7rem;font-weight:900;color:#fff;margin:.35rem 0 .1rem;line-height:1.1;text-transform:uppercase}",
    ".hchs-score{font-size:2.3rem;font-weight:900;line-height:1.1;margin:.2rem 0 0;background:linear-gradient(180deg,#F4F7FB 20%,#C7CEDA 48%,#7E8CA3 55%,#F4F7FB 90%);-webkit-background-clip:text;background-clip:text;color:transparent}",
    ".hchs-unit{color:#9FB2CC;font-size:.92rem;margin:.1rem 0 .8rem}",
    ".hchs-label{display:block;text-align:left;color:#C7CEDA;font-weight:700;font-size:.85rem;margin:.4rem 0 .3rem}",
    ".hchs-input{width:100%;box-sizing:border-box;min-height:52px;border-radius:12px;border:1px solid rgba(111,195,255,.6);background:#02040A;color:#fff;font-size:1.25rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;padding:.6rem .8rem;text-align:center}",
    ".hchs-input:focus{outline:2px solid #0096FF;outline-offset:1px}",
    ".hchs-reg{display:flex;align-items:center;justify-content:center;width:100%;min-height:56px;margin:.9rem 0 .5rem;padding:.8rem 1rem;font-size:1.12rem;font-weight:800;border-radius:12px;border:1px solid rgba(111,195,255,.65);background:linear-gradient(180deg,#6FC3FF,#2B7FD4);color:#04101F;cursor:pointer}",
    ".hchs-skip{display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;padding:.6rem 1rem;font-size:.98rem;font-weight:700;border-radius:12px;border:1px solid rgba(126,140,163,.5);background:transparent;color:#9FB2CC;cursor:pointer}",
    ".hchs-link{display:inline-block;margin-top:.7rem;color:#6FC3FF;font-weight:700}",
    ".hchs-done{font-size:1.05rem;color:#E8EEF6;line-height:1.5;margin:.4rem 0 0}"
  ].join("\n");

  function closeOverlay() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null; offering = false;
  }

  function offer(gameKey, score) {
    var g = GAMES[gameKey];
    score = Math.round(Number(score) || 0);
    if (!g || !(score > 0) || offering) return;
    if (isHome() && !qualifies(gameKey, score)) return;
    offering = true;

    if (!document.getElementById("hchs-style")) {
      var st = document.createElement("style");
      st.id = "hchs-style"; st.textContent = CSS;
      document.head.appendChild(st);
    }
    overlay = document.createElement("div");
    overlay.className = "hchs-shade";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", "Register your high score");
    var lastName = "";
    try { lastName = localStorage.getItem(NAME_KEY) || ""; } catch (e) {}
    overlay.innerHTML =
      '<div class="hchs-card">' +
        '<p class="hchs-kicker">Hustle City Arcade</p>' +
        '<p class="hchs-title">New High Score!</p>' +
        '<p class="hchs-score">' + fmtScore(gameKey, score) + '</p>' +
        '<p class="hchs-unit">' + g.name + ' · ' + g.unit + '</p>' +
        '<label class="hchs-label" for="hchs-name">Your name for the board</label>' +
        '<input class="hchs-input" id="hchs-name" type="text" maxlength="12" autocomplete="off" ' +
          'autocapitalize="characters" spellcheck="false" placeholder="YOUR NAME" value="">' +
        '<button class="hchs-reg" id="hchs-reg" type="button">🏆 REGISTER MY SCORE</button>' +
        '<button class="hchs-skip" id="hchs-skip" type="button">No thanks</button>' +
      '</div>';
    document.body.appendChild(overlay);
    var input = overlay.querySelector("#hchs-name");
    input.value = lastName;
    try { input.focus({ preventScroll: true }); } catch (e) {}

    overlay.querySelector("#hchs-skip").addEventListener("click", closeOverlay);
    overlay.querySelector("#hchs-reg").addEventListener("click", function () {
      var name = cleanName(input.value);
      try { localStorage.setItem(NAME_KEY, name); } catch (e) {}
      var card = overlay.querySelector(".hchs-card");
      function showDone(boardConfirmed) {
        card.innerHTML =
          '<p class="hchs-kicker">Hustle City Arcade</p>' +
          '<p class="hchs-title">You\'re on the board!</p>' +
          '<p class="hchs-done"><b>' + name + '</b> · ' + fmtScore(gameKey, score) + '<br>' +
          g.name + ' · ' + g.unit + '</p>' +
          (boardConfirmed
            ? '<a class="hchs-link" href="' + DDS_ORIGIN + '/arcade/high-scores.html">See the leaderboard →</a>'
            : '<p class="hchs-done" style="font-size:.9rem;color:#9FB2CC">Saved on this device — the board lives in the arcade.</p>') +
          '<button class="hchs-reg" id="hchs-close" type="button">KEEP PLAYING</button>';
        card.querySelector("#hchs-close").addEventListener("click", closeOverlay);
      }
      if (isHome()) {
        saveLocal(gameKey, name, score);
        showDone(true);
      } else {
        var btn = overlay.querySelector("#hchs-reg");
        btn.textContent = "POSTING…"; btn.disabled = true;
        bridgeSave(gameKey, name, score, function (ok) {
          if (!ok) { try { saveLocal(gameKey, name, score); } catch (e) {} }
          showDone(ok);
        });
      }
    });
  }

  /* ---------- the board (arcade page) ---------- */
  function renderBoard(el) {
    if (!el) return;
    var board = readBoard();
    var html = "";
    ORDER.forEach(function (key) {
      var g = GAMES[key];
      var arr = sortFor(key, Array.isArray(board[key]) ? board[key] : []).slice(0, SHOW);
      html += '<article class="hs-card"><h3>' + g.name + '</h3>' +
              '<p class="hs-unit">' + g.unit + '</p>';
      if (!arr.length) {
        html += '<p class="hs-none">No scores yet —<br>be the first to put a number up.</p>';
      } else {
        html += '<ol class="hs-list">';
        arr.forEach(function (e, i) {
          html += '<li class="hs-row' + (i < 3 ? " hs-top" + (i + 1) : "") + '">' +
            '<span class="hs-rank">' + (i + 1) + '</span>' +
            '<span class="hs-name">' + cleanName(e.n) + '</span>' +
            '<span class="hs-score">' + fmtScore(key, e.s) + '</span>' +
            '<span class="hs-date">' + fmtDate(e.d) + '</span></li>';
        });
        html += '</ol>';
      }
      html += '</article>';
    });
    el.innerHTML = html;
  }

  window.HC_HS = { offer: offer, renderBoard: renderBoard, GAMES: GAMES, _read: readBoard };
})();

/* The Arcade room keeps its original cabinet ID so bookmarks still work.
   Render the Heist art and copy only in that cabinet and its shelf tile. */
(function showHeistDemo() {
  var cabinet = document.getElementById("g-gone-in-62-seconds");
  if (!cabinet) return;
  var shelf = document.querySelector('a[href="#g-gone-in-62-seconds"]');
  var poster = "../assets/arcade-cover-gone-in-62-seconds.webp?v=heist-10";
  function label(parent, selector, value) {
    var element = parent.querySelector(selector);
    if (element) element.textContent = value;
  }
  function cover(parent) {
    var image = parent.querySelector("img");
    if (!image) return;
    image.alt = "Hustle City Heist — black Charger and the JDAWGS driver under the city lights";
    if (image.hasAttribute("width")) {
      image.width = 1550;
      image.height = 872;
    }
    image.src = poster;
  }
  cover(cabinet);
  if (shelf) {
    cover(shelf);
    label(shelf, "span", "Hustle City Heist");
  }
  label(cabinet, "h3", "Hustle City Heist");
  label(cabinet, ".badge.demo", "Test demo");
  label(cabinet, ".badge.free", "Free — no pass needed");
  label(cabinet, ".body p", "Steal 25 cars, lose the cops and roll into JDAWGS Chop Shop. Make a delivery in 62 seconds for a cash bonus. Try Free Race or Crash Test, day or night. Touch, keyboard or controller. For adults 18+.");
})();
