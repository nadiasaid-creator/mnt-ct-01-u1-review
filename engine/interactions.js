/* Interactions I05-I18, behaviour (template v2, approved by Nadia 2026-11-19; from the CS-C06-T33 demo).
   Loaded after engine/drawn.js and before engine/player.js. A course uses an interaction by drawing its markup
   (engine/interactions-kit.js: XF(...) with class .ix and data-ix="I05".."I18") in a drawn screen, normally an
   "activity" + "drawn": true + "requireCompletion": true screen of the course spec.
   When the screen is drawn, the matching INIT below runs on that markup; when the learner completes it, it posts
   {action:"stepCompleted"}, the message the player already uses to unlock Next (drawn.js does the same).
   Inert without .ix markup: no document listener, no observer, no sound is loaded. The only hook wraps the drawn renderers
   (and only when the course has drawn screens), to find .ix markup in the screen it returns.
   Sounds: the course's own media/sfx/{click,hover,correct,wrong}.wav, loaded on the first .ix screen; a missing file is
   skipped. If the course has its own sound script (window.__sfx, e.g. course-sfx.js), that one is used instead.
   Plain JS, Pointer Events, no library. Every drag has a click alternative; every control is a button or a native input. */
(function () {
  "use strict";

  /* the engine's own learner texts (Arabic, fusha); a course may replace any of them with window.IX_TEXT = {key: text} */
  var T = {
    right: "صحيح.", rightAnswer: "إجابة صحيحة. ", notRight: "ليست الإجابة الصحيحة.", notRightSp: "ليست الإجابة الصحيحة. ",
    again: "حاول مرة أخرى.", notHere: "ليس هنا. ", notThere: "ليست هنا. ", placeNow: "اختر الآن المكان الذي تضع فيه: «{x}».",
    pickFirst: "اختر بطاقة أولًا، ثم المكان.", opened: "فتحت {n} من {t}", openRest: "فتحت {n} من {t}. افتح الباقي.",
    revealDone: "أحسنت. فتحت كل الأيقونات.", qsDone: "أجبت عن كل الأسئلة.",
    afterSeen: "رأيت الحالة بعد التغيير. أجب الآن عن السؤال.", setAside: " ضعها جانبًا، وأكمل بالبقية.", shaded: " مكانها مظلّل الآن.",
    sortDone: "أحسنت. وضعت كل البطاقات في أماكنها الصحيحة.", yoursRight: "إجابتك صحيحة", yoursWrong: "إجابتك: {x} (ليست الصحيحة)",
    flipDone: "قلبت كل البطاقات. راجع أي بطاقة أخطأت فيها.", tabsDone: "أحسنت. قرأت كل التبويبات.", tabsRead: "قرأت {n} من {t}. افتح التبويبات الأخرى.",
    branchWrong: "ليس هذا هو التصرف الصحيح. اقرأ النتيجة، ثم أعد المحاولة.", branchOther: "اختر تصرفًا آخر.", branchAgain: "القصة من البداية.",
    chatWrong: "ليس هذا الرد المناسب. ", customer: "العميل", you: "أنت",
    fieldOk: "صحيح.", fieldEmpty: "الخانة مطلوبة، فلا نتركها فارغة.", fieldElse: "ليست هذه القيمة.",
    zoomSeen: "رأيت {n} من {t}", zoomDone: "أحسنت. رأيت كل أجزاء الشاشة.", zoomMore: "رأيت {n} من {t}. اضغط «تصغير الشاشة» أو اختر جزءًا آخر.",
    near: "قريب. ", rateDone: "شكرًا. اقرأ النصائح، وراجع ما تحتاج إليه قبل التقييم النهائي.", rated: "قيّمت {n} من {t}.",
    gameNext: "الطلب التالي", gameResult: "النتيجة", gameRight: "صحيح. ", gameWrong: "ليس هذا التصرف الصحيح. ", gameTime: "انتهى الوقت. ",
    gameScore: "النتيجة: {n} من {t}. رضا العميل: {x}.", moods: ["منخفض جدًا", "منخفض", "متوسط", "مرتفع", "مرتفع جدًا"],
    gameAll: "ممتاز. أجبت عن كل الطلبات.", gameOver: "انتهت الجولة. يمكنك أن تلعب مرة أخرى لترفع نقاطك.",
    pauseOn: "تشغيل المؤقت", pauseOff: "إيقاف المؤقت", doneBefore: "أكملت هذا النشاط من قبل، والشاشة التالية مفتوحة. يمكنك أن تعيده."
  };
  for (var k0 in (window.IX_TEXT || {})) T[k0] = window.IX_TEXT[k0];
  function fill(s, o) { return s.replace(/\{(\w)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); }

  /* ---------- sounds: only on .ix screens; loaded on the first one (createElement, so the engine's Audio hook does not take them for narration) ---------- */
  var SFX = null;
  function sfx(k) {
    if (window.__sfx && window.__sfx !== sfx) { window.__sfx(k); return; }          // the course's own sound script
    if (!SFX) {
      SFX = {}; var M = window.__MEDIA || {};
      ["click", "hover", "correct", "wrong"].forEach(function (n) {
        var a = document.createElement("audio"); a.preload = "auto";
        a.addEventListener("error", function () { SFX[n] = null; });             // the course has no such file: stay silent
        a.src = M["media/sfx/" + n + ".wav"] || ("media/sfx/" + n + ".wav"); SFX[n] = a;
      });
    }
    var a = SFX[k]; if (!a) return;
    try { var c = a.cloneNode(); c.volume = k === "hover" ? 0.45 : k === "click" ? 0.7 : 0.8; c.play().catch(function () {}); } catch (e) {}
  }
  /* click and hover sounds on the buttons of one .ix screen (judged choices, class ix-j, get right / wrong instead).
     A course with its own sound script already plays click and hover on every button. */
  function sounds(root) {
    var lastHover = null;
    root.addEventListener("click", function (e) {
      if (window.__sfx && window.__sfx !== sfx) return;
      var b = e.target.closest && e.target.closest("button, [role=button]");
      if (b && !b.disabled && !b.classList.contains("ix-j")) sfx("click");
    }, true);
    root.addEventListener("mouseover", function (e) {
      if (window.__sfx && window.__sfx !== sfx) return;
      var b = e.target.closest && e.target.closest("button, [role=button]");
      if (!b || b === lastHover || b.disabled) { if (!b) lastHover = null; return; }
      lastHover = b; sfx("hover");
    });
  }

  /* ---------- shared helpers ---------- */
  var OK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', NO = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  function $(r, q) { return r.querySelector(q); }
  function $$(r, q) { return [].slice.call(r.querySelectorAll(q)); }
  /* feedback line: kind "ok" (right), "no" (wrong) or "" (information); html comes from the course's own markup only */
  function say(root, html, kind) {
    var f = $(root, ".ix-fb");
    f.className = "ix-fb" + (kind ? " " + kind : "");
    f.innerHTML = (kind === "ok" ? '<i class="ix-fbi">' + OK + "</i>" : kind === "no" ? '<i class="ix-fbi">' + NO + "</i>" : "") + "<span>" + html + "</span>";
    if (kind === "ok") sfx("correct"); else if (kind === "no") sfx("wrong");
    f.classList.remove("ix-pop"); void f.offsetWidth; f.classList.add("ix-pop");
  }
  /* the interaction is done: the player records the activity and unlocks Next (same message as drawn.js) */
  function complete(root) {
    if (root._sent) return; root._sent = true; root.classList.add("ix-complete");
    window.postMessage({ action: "stepCompleted" }, "*");
  }
  /* completed with the course's own message (XF opt.done) or the engine's */
  function finish(root, text) { say(root, root.dataset.done || text, "ok"); complete(root); }
  function shake(el) { el.classList.remove("ix-shake"); void el.offsetWidth; el.classList.add("ix-shake"); }
  function mark(el, kind) { el.classList.remove("ix-r", "ix-w"); if (kind) el.classList.add(kind); }

  /* a group of choice buttons (data-ok, data-fb): right -> onRight; wrong -> feedback, the choice is closed,
     after two wrong tries the right one is shown (the learner still picks it) */
  function choices(root, box, onRight, onWrong) {
    var wrong = 0, btns = $$(box, ".ix-ch");
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.disabled) return;
        if (b.dataset.ok === "1") {
          mark(b, "ix-r"); btns.forEach(function (x) { x.disabled = true; });
          say(root, b.dataset.fb || T.right, "ok"); if (onRight) onRight(b);
        } else {
          wrong++; mark(b, "ix-w"); b.disabled = true; shake(b);
          if (onWrong) onWrong(b, wrong); else say(root, b.dataset.fb || T.notRight, "no");
          if (wrong >= 2) btns.forEach(function (x) { if (x.dataset.ok === "1") x.classList.add("ix-show"); });
        }
      });
    });
  }

  /* drag with Pointer Events + the click alternative. items: draggable buttons; targets: elements with data-drop.
     drop(item, target) decides. The page is scaled twice (canvas + drawn screen): moves are divided by the real scale. */
  function dnd(root, items, targets, drop) {
    var picked = null;
    function arm(on) { targets.forEach(function (t) { t.classList.toggle("ix-armed", on); }); }
    function pick(it) {
      if (picked) picked.setAttribute("aria-pressed", "false");
      picked = picked === it ? null : it;
      if (picked) picked.setAttribute("aria-pressed", "true");
      arm(!!picked);
      if (picked) say(root, fill(T.placeNow, { x: picked.textContent.trim() }), "");
    }
    function at(x, y) { return targets.filter(function (t) { var r = t.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })[0]; }
    items.forEach(function (it) {
      it.setAttribute("aria-pressed", "false");
      it.addEventListener("pointerdown", function (e) {
        if (it.disabled || e.button > 0) return;
        var sx = e.clientX, sy = e.clientY, moved = false, k = it.getBoundingClientRect().width / it.offsetWidth || 1, over = null;
        try { it.setPointerCapture(e.pointerId); } catch (x) {}
        function mv(ev) {
          var dx = ev.clientX - sx, dy = ev.clientY - sy;
          if (!moved && Math.abs(dx) + Math.abs(dy) < 8) return;
          moved = true; it.classList.add("ix-drag"); it.style.transform = "translate(" + dx / k + "px," + dy / k + "px)";
          var t = at(ev.clientX, ev.clientY); if (t !== over) { if (over) over.classList.remove("ix-hov"); over = t; if (t) t.classList.add("ix-hov"); }
        }
        function up(ev) {
          it.removeEventListener("pointermove", mv); it.removeEventListener("pointerup", up); it.removeEventListener("pointercancel", up);
          if (over) over.classList.remove("ix-hov");
          it.classList.remove("ix-drag"); it.style.transform = "";
          if (moved) { if (picked) pick(picked); var t = ev.type === "pointerup" && at(ev.clientX, ev.clientY); if (t) drop(it, t); }
          else if (ev.type === "pointerup" && !it.disabled) pick(it);   // a tap or a click picks the item here (after a touch drag some browsers send no click)
          it._up = Date.now();
        }
        it.addEventListener("pointermove", mv); it.addEventListener("pointerup", up); it.addEventListener("pointercancel", up);
      });
      it.addEventListener("click", function () { if (Date.now() - (it._up || 0) < 600) return; if (!it.disabled) pick(it); });   // keyboard Enter / Space
    });
    targets.forEach(function (t) {
      t.addEventListener("click", function () {
        if (!picked) { say(root, T.pickFirst, ""); return; }
        var it = picked; pick(it); drop(it, t);
      });
    });
  }

  /* ---------- the 14 interactions ---------- */
  var INIT = {};

  /* I05 click icon to reveal: every icon opens its detail; all opened -> done */
  INIT.I05 = function (root) {
    var btns = $$(root, ".ix-rv"), seen = {}, count = $(root, ".ix-count");
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.dataset.k; seen[k] = 1;
        btns.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        b.classList.add("ix-seen");
        $$(root, ".ix-rvp").forEach(function (p) { p.hidden = p.dataset.k !== k; });
        var n = Object.keys(seen).length;
        if (count) count.textContent = fill(T.opened, { n: n, t: btns.length });
        if (n === btns.length) finish(root, T.revealDone);
        else say(root, fill(T.openRest, { n: n, t: btns.length }), "");
      });
    });
  };

  /* I06 hotspots: questions, each answered by clicking a place (.ix-hs) on the screen picture */
  INIT.I06 = function (root) {
    var qs = $$(root, ".ix-qs li"), qi = 0, wrong = 0, hs = $$(root, ".ix-hs"), qi1 = $(root, ".ix-qi");
    function show() { $(root, ".ix-q").textContent = qs[qi].textContent; if (qi1) qi1.textContent = qi + 1; wrong = 0; hs.forEach(function (h) { h.classList.remove("ix-show"); }); }
    hs.forEach(function (h) {
      h.addEventListener("click", function () {
        if (qi >= qs.length) return;
        var q = qs[qi];
        if (h.dataset.k === q.dataset.ans) {
          h.classList.add("ix-hit"); say(root, q.dataset.ok || T.right, "ok"); qi++;
          if (qi < qs.length) show(); else { $(root, ".ix-q").textContent = root.dataset.done || T.qsDone; complete(root); }
        } else {
          wrong++; shake(h);
          say(root, T.notHere + (h.dataset.what || "") + (wrong >= 3 ? " " + q.dataset.solve : wrong >= 2 ? " " + q.dataset.hint : " " + T.again), "no");
          if (wrong >= 3) $$(root, '.ix-hs[data-k="' + q.dataset.ans + '"]').forEach(function (x) { x.classList.add("ix-show"); });
        }
      });
    });
    show();
  };

  /* I07 slider: the panel changes with the value; "check" judges the chosen stop (the stop with data-ok) */
  INIT.I07 = function (root) {
    var r = $(root, ".ix-range"), sl = $(root, ".ix-sl"), ticks = $$(root, ".ix-ticks span"), wrong = 0, max = +r.max || 1;
    ticks.forEach(function (t) { var f = t.dataset.v / max; t.style.right = "calc(" + (20 - 40 * f) + "px + " + (100 * f) + "%)"; });   // labels under their stops
    function upd() {
      var v = r.value;
      $$(root, ".ix-stp").forEach(function (p) { p.hidden = p.dataset.v !== v; });
      ticks.forEach(function (t) { t.classList.toggle("on", t.dataset.v === v); });
      if (ticks[+v]) r.setAttribute("aria-valuetext", ticks[+v].textContent);
      r.style.setProperty("--p", (v / max * 100) + "%");
    }
    r.addEventListener("input", upd);
    ticks.forEach(function (t) { t.addEventListener("click", function () { r.value = t.dataset.v; upd(); r.focus({ preventScroll: true }); }); });
    $(root, ".ix-check").addEventListener("click", function () {
      var t = ticks[+r.value];
      if (t.dataset.ok) { say(root, t.dataset.fb, "ok"); complete(root); return; }
      wrong++; shake(r.parentNode);
      say(root, t.dataset.fb + (wrong >= 3 ? " " + sl.dataset.solve : wrong >= 2 ? " " + sl.dataset.hint : ""), "no");
      if (wrong >= 3) ticks.forEach(function (x) { x.classList.toggle("ix-show", !!x.dataset.ok); });
    });
    upd();
  };

  /* I08 before / after: the divider is a native range (drag, touch, arrow keys); the question opens once "after" is seen */
  INIT.I08 = function (root) {
    var ba = $(root, ".ix-ba"), r = $(root, ".ix-ba-r"), q = $(root, ".ix-baq");
    function upd() {
      ba.style.setProperty("--v", r.value);
      if (+r.value >= 80 && q.hidden) { q.hidden = false; say(root, T.afterSeen, ""); }
    }
    r.addEventListener("input", upd); upd();
    choices(root, $(root, ".ix-chs"), function () { complete(root); });
  };

  /* I09 / I10 drag to sort or place: right -> the item stays in its place; wrong -> it goes back, with the reason */
  function sorter(root, single) {
    var items = $$(root, ".ix-it"), targets = $$(root, "[data-drop]"), wrongs = {};
    function left() { return items.filter(function (it) { return !it.disabled && it.dataset.to !== "none"; }).length; }
    dnd(root, items, targets, function (it, t) {
      if (it.dataset.to === t.dataset.drop && !(single && t.classList.contains("ix-full"))) {
        it.disabled = true; it.classList.add("ix-placed"); it.removeAttribute("aria-pressed");
        (single ? t : $(t, ".ix-in")).appendChild(it);
        if (single) { t.classList.add("ix-full"); var i = $(t, "i"); if (i) i.remove(); t.setAttribute("aria-label", t.getAttribute("aria-label") + ": " + it.textContent.trim()); }
        targets.forEach(function (x) { x.classList.remove("ix-show"); });
        say(root, T.right + " " + it.dataset.why, "ok");
        if (!left()) { complete(root); setTimeout(function () { say(root, root.dataset.done || T.sortDone, "ok"); }, 1600); }
      } else {
        var k = items.indexOf(it); wrongs[k] = (wrongs[k] || 0) + 1; shake(it);
        var hint = "";
        if (it.dataset.to === "none") hint = T.setAside;
        else if (wrongs[k] >= 2) { var right = targets.filter(function (x) { return x.dataset.drop === it.dataset.to; })[0]; right.classList.add("ix-show"); hint = T.shaded; }
        say(root, T.notThere + it.dataset.why + hint, "no");
        if (it.dataset.to === "none" && wrongs[k] >= 1) { it.disabled = true; it.classList.add("ix-out"); }
      }
    });
  }
  INIT.I09 = function (root) { sorter(root, false); };
  INIT.I10 = function (root) { sorter(root, true); };

  /* I11 flip cards: pick right / wrong, the card turns to the fact; all cards turned -> done */
  INIT.I11 = function (root) {
    var cards = $$(root, ".ix-card"), n = 0;
    cards.forEach(function (c) {
      $$(c, ".ix-tf button").forEach(function (b) {
        b.addEventListener("click", function () {
          if (c.classList.contains("ix-flip")) return;
          var right = b.dataset.v === c.dataset.ans;
          c.classList.add("ix-flip", right ? "ix-ok" : "ix-bad");   // not ix-r / ix-w: their opacity would flatten the 3D flip
          $(c, ".ix-fr").setAttribute("aria-hidden", "true"); $$(c, ".ix-tf button").forEach(function (x) { x.disabled = true; });
          var bk = $(c, ".ix-bk2"); bk.setAttribute("aria-hidden", "false");
          $(c, ".ix-yours").textContent = right ? T.yoursRight : fill(T.yoursWrong, { x: b.textContent });
          say(root, (right ? T.rightAnswer : T.notRightSp) + $(c, ".ix-verd").textContent + ": " + $(c, ".ix-bk2 p").innerHTML, right ? "ok" : "no");
          setTimeout(function () { bk.focus({ preventScroll: true }); }, 50);
          if (++n === cards.length) { complete(root); setTimeout(function () { say(root, root.dataset.done || T.flipDone, ""); }, 2600); }
        });
      });
    });
  };

  /* I12 tabs (WAI-ARIA): click or arrow keys (right to left: the left arrow goes to the next tab); all opened -> done */
  INIT.I12 = function (root) {
    var tabs = $$(root, "[role=tab]"), seen = {};
    function open(t, focus) {
      tabs.forEach(function (x) { var on = x === t; x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1; root.querySelector("#" + x.getAttribute("aria-controls")).hidden = !on; });
      t.classList.add("ix-seen"); seen[t.id] = 1; if (focus) t.focus({ preventScroll: true });
      var n = Object.keys(seen).length;
      if (n === tabs.length) finish(root, T.tabsDone);
      else say(root, fill(T.tabsRead, { n: n, t: tabs.length }), "");
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { open(t); });
      t.addEventListener("keydown", function (e) {
        var j = { ArrowLeft: i + 1, ArrowRight: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (j == null) return; e.preventDefault(); open(tabs[(j + tabs.length) % tabs.length], true);
      });
    });
    open(tabs[0]);
  };

  /* I13 branching scenario: right choice -> next step; wrong (data-go="c..") -> its consequence, then retry from that step */
  INIT.I13 = function (root) {
    var steps = $$(root, ".ix-path li");
    function go(n, focus) {
      $$(root, ".ix-node, .ix-cons").forEach(function (x) { x.hidden = x.dataset.n !== n; });
      var cur = $(root, '[data-n="' + n + '"]'), st = +(cur.dataset.step || 0);
      steps.forEach(function (li) { var s = +li.dataset.step; li.classList.toggle("on", s === st); li.classList.toggle("done", s < st); });
      if (focus) { var f = $(cur, "button:not(:disabled)"); if (f) f.focus({ preventScroll: true }); }
    }
    $$(root, ".ix-node").forEach(function (node) {
      var btns = $$(node, ".ix-ch"), wrong = 0;
      btns.forEach(function (b) {
        b.addEventListener("click", function () {
          var to = b.dataset.go;
          if (to.charAt(0) === "c") {                    // a consequence: the story shows what happens, then the learner retries
            wrong++; b.disabled = true; mark(b, "ix-w");
            if (wrong >= 2) btns.forEach(function (x) { if (x.dataset.go.charAt(0) !== "c") x.classList.add("ix-show"); });
            say(root, T.branchWrong, "no"); go(to, true);
          } else { say(root, b.dataset.fb || T.right, "ok"); go(to, true); if (to === "end") complete(root); }
        });
      });
    });
    $$(root, ".ix-retry").forEach(function (b) { b.addEventListener("click", function () { go(b.closest(".ix-cons").dataset.back, true); say(root, T.branchOther, ""); }); });
    var again = $(root, ".ix-again");
    if (again) again.addEventListener("click", function () { var nr = reset(root); say(nr, T.branchAgain, ""); $(nr, ".ix-ch").focus({ preventScroll: true }); });
    go("n1");
  };

  /* I14 chat: the customer writes (data-c of each .ix-turn), the learner picks the agent's reply; wrong replies get the reason and close */
  INIT.I14 = function (root) {
    var log = $(root, ".ix-log"), ops = $(root, ".ix-ops"), turns = $$(root, ".ix-turn"), ti = 0, end = ($(root, ".ix-chat") || root).dataset.end;
    function bubble(html, who) {
      var d = document.createElement("div"); d.className = "ix-msg " + who;
      d.innerHTML = "<small>" + (who === "c" ? T.customer : T.you) + "</small><p>" + html + "</p>";
      log.appendChild(d); log.scrollTop = log.scrollHeight;
    }
    function turn() {
      var t = turns[ti]; bubble(t.dataset.c.replace(/</g, "&lt;"), "c");
      ops.innerHTML = ""; var wrong = 0;
      $$(t, ".ix-op").forEach(function (src) {
        var b = src.cloneNode(true); ops.appendChild(b);
        b.addEventListener("click", function () {
          if (b.disabled) return;
          if (b.dataset.ok === "1") {
            $$(ops, "button").forEach(function (x) { x.disabled = true; });
            bubble(b.innerHTML, "a"); say(root, b.dataset.fb || T.right, "ok"); ti++;
            if (ti < turns.length) setTimeout(turn, 1200);
            else { ops.innerHTML = ""; if (end) setTimeout(function () { bubble(end, "c"); }, 900); complete(root); }
          } else {
            wrong++; b.disabled = true; mark(b, "ix-w"); shake(b);
            say(root, T.chatWrong + (b.dataset.fb || ""), "no");
            if (wrong >= 2) $$(ops, "button").forEach(function (x) { if (x.dataset.ok === "1") x.classList.add("ix-show"); });
          }
        });
      });
    }
    turn();
  };

  /* I15 fill the field: the typed value is checked on Enter or "check". The form (.ix-form) carries the answer:
     data-ans = accepted values "a|b" (Arabic digits read as Latin, case ignored), data-ok = right message,
     data-rules = JSON [[regex, reason], ...] for typical wrong values, data-empty / data-else = other reasons,
     data-hint after 2 wrong tries, data-solve after 3 */
  INIT.I15 = function (root) {
    var inp = $(root, ".ix-field"), form = $(root, ".ix-form"), wrong = 0, d = form.dataset;
    var ans = String(d.ans || "").toLowerCase().split("|"), rules = [];
    try { rules = JSON.parse(d.rules || "[]"); } catch (e) {}
    function check() {
      var v = inp.value.trim().replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 0x660); });
      if (ans.indexOf(v.toLowerCase()) >= 0 && v !== "") { inp.classList.add("ix-r"); inp.readOnly = true; say(root, d.ok || T.fieldOk, "ok"); complete(root); return; }
      wrong++; shake(inp); inp.classList.add("ix-w"); setTimeout(function () { inp.classList.remove("ix-w"); }, 900);
      var hit = v && rules.filter(function (x) { return new RegExp(x[0]).test(v); })[0];
      var why = !v ? (d.empty || T.fieldEmpty) : hit ? hit[1] : (d.else || T.fieldElse);
      say(root, why + " " + (wrong >= 3 ? d.solve : wrong >= 2 ? d.hint : T.again), "no");
      inp.focus({ preventScroll: true });
    }
    $(root, ".ix-check").addEventListener("click", check);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); check(); } });
  };

  /* I16 explore and zoom: a click on a part zooms the window to it ("camera") and shows its note; all parts seen -> done */
  INIT.I16 = function (root) {
    var view = $(root, ".ix-zv"), zw = $(root, ".ix-zw"), parts = $$(root, ".ix-zp"), out = $(root, ".ix-zout"), seen = {}, cur = null;
    function zoom(p) {
      var W = view.clientWidth, H = view.clientHeight, s = 1.9;
      var cx = p.offsetLeft + p.offsetWidth / 2, cy = p.offsetTop + p.offsetHeight / 2;
      for (var e = p.offsetParent; e && e !== zw; e = e.offsetParent) { cx += e.offsetLeft; cy += e.offsetTop; }
      var tx = Math.min(0, Math.max(W - s * W, W / 2 - s * cx)), ty = Math.min(0, Math.max(H - s * H, H / 2 - s * cy));
      zw.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + s + ")";
      parts.forEach(function (x) { x.classList.toggle("on", x === p); x.setAttribute("aria-pressed", String(x === p)); });
      $$(root, ".ix-zn").forEach(function (n) { n.hidden = n.dataset.k !== p.dataset.k; });
      out.hidden = false; cur = p;
      seen[p.dataset.k] = 1; p.classList.add("ix-seen");
      var n = Object.keys(seen).length, count = $(root, ".ix-count");
      if (count) count.textContent = fill(T.zoomSeen, { n: n, t: parts.length });
      if (n === parts.length) finish(root, T.zoomDone);
      else say(root, fill(T.zoomMore, { n: n, t: parts.length }), "");
    }
    function unzoom() {
      zw.style.transform = ""; out.hidden = true;
      parts.forEach(function (x) { x.classList.remove("on"); x.setAttribute("aria-pressed", "false"); });
      $$(root, ".ix-zn").forEach(function (n) { n.hidden = !n.classList.contains("ix-zn0"); });
      if (cur) { cur.focus({ preventScroll: true }); cur = null; }
    }
    parts.forEach(function (p) { p.setAttribute("aria-pressed", "false"); p.addEventListener("click", function (e) { e.stopPropagation(); if (cur === p) unzoom(); else zoom(p); }); });
    out.addEventListener("click", unzoom);
    view.addEventListener("click", function () { if (cur) unzoom(); });
    root.addEventListener("keydown", function (e) { if (e.key === "Escape" && cur) unzoom(); });
  };

  /* I17 self-check: one radio group per skill (arrow keys move the choice); each rating shows its tip; all rated -> done */
  INIT.I17 = function (root) {
    var rows = $$(root, ".ix-rate");
    rows.forEach(function (row) {
      var rs = $$(row, "[role=radio]"), tip = $(row, ".ix-tip");
      function set(b, focus) {
        rs.forEach(function (x) { var on = x === b; x.setAttribute("aria-checked", String(on)); x.tabIndex = on ? 0 : -1; });
        if (focus) b.focus({ preventScroll: true });
        var v = b.dataset.v; row.dataset.v = v; tip.hidden = false;
        tip.innerHTML = v === "3" ? row.dataset.hi : (v === "2" ? T.near : "") + row.dataset.lo;
        var n = rows.filter(function (r) { return r.dataset.v; }).length;
        if (n === rows.length) finish(root, T.rateDone);
        else say(root, fill(T.rated, { n: n, t: rows.length }), "");
      }
      rs.forEach(function (b, i) {
        b.addEventListener("click", function () { set(b); });
        b.addEventListener("keydown", function (e) {
          var j = { ArrowLeft: i + 1, ArrowDown: i + 1, ArrowRight: i - 1, ArrowUp: i - 1 }[e.key];
          if (j == null) return; e.preventDefault(); set(rs[(j + rs.length) % rs.length], true);
        });
      });
    });
  };

  /* I18 mini game: timed requests (.ix-rd), a customer mood meter and a score; the timer can be paused; one full round -> done */
  INIT.I18 = function (root) {
    var game = $(root, ".ix-game"), SEC = +game.dataset.sec || 20, rounds = $$(root, ".ix-rd"), ri, pts, mood, left, timer = null, paused = false, answered;
    var bar = $(root, ".ix-timer i"), pause = $(root, ".ix-pausebtn"), play = $(root, ".ix-play"), opsBox = $(root, ".ix-gops"), nextBtn = $(root, ".ix-nextr");
    var FACES = ['<path d="M8 16.5c1.2-1.6 2.5-2.3 4-2.3s2.8.7 4 2.3"/>', '<path d="M8 16h8"/>', '<path d="M8 15c1.2 1.6 2.5 2.3 4 2.3s2.8-.7 4-2.3"/>'];
    function face() {
      $(root, ".ix-face").innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M9 9.5v.5M15 9.5v.5"/>' + FACES[mood <= 1 ? 0 : mood === 2 ? 1 : 2] + "</svg>";
      $$(root, ".ix-meter i").forEach(function (i, k) { i.classList.toggle("on", k < mood); });
      $(root, ".ix-meter").setAttribute("aria-valuenow", mood);
      game.dataset.mood = mood <= 1 ? "low" : mood === 2 ? "mid" : "high";
    }
    function stop() { clearInterval(timer); timer = null; pause.disabled = true; }
    function tick() {
      if (!root.isConnected) { stop(); return; }
      if (paused || answered) return;
      left -= 0.1; bar.style.width = Math.max(0, left / SEC * 100) + "%"; game.classList.toggle("ix-late", left < 5);
      if (left <= 0) judge(null);
    }
    function start() {
      ri = 0; pts = 0; mood = 2; face();
      $(root, ".ix-intro").hidden = true; $(root, ".ix-over").hidden = true; play.hidden = false;
      $(root, ".ix-pts").textContent = 0; round();
    }
    function round() {
      var r = rounds[ri]; answered = false; left = SEC; bar.style.width = "100%"; nextBtn.hidden = true;
      $(root, ".ix-ri").textContent = ri + 1;
      $(root, ".ix-rq span").innerHTML = $(r, ".ix-rqt").innerHTML;
      opsBox.innerHTML = "";
      $$(r, ".ix-ch").forEach(function (src) { var b = src.cloneNode(true); opsBox.appendChild(b); b.addEventListener("click", function () { judge(b); }); });
      say(root, "", ""); pause.disabled = false;
      clearInterval(timer); timer = setInterval(tick, 100);
      var f = opsBox.querySelector("button"); if (f) f.focus({ preventScroll: true });
    }
    function judge(b) {
      if (answered) return; answered = true; pause.disabled = true;
      var r = rounds[ri], right = b && b.dataset.ok === "1";
      $$(opsBox, "button").forEach(function (x) { x.disabled = true; if (x.dataset.ok === "1") x.classList.add(right ? "ix-r" : "ix-show"); });
      if (b && !right) { mark(b, "ix-w"); shake(b); }
      if (right) { pts++; mood = Math.min(4, mood + 1); } else mood = Math.max(0, mood - 1);
      $(root, ".ix-pts").textContent = pts; face();
      say(root, (right ? T.gameRight : b ? T.gameWrong : T.gameTime) + r.dataset.why, right ? "ok" : "no");
      nextBtn.textContent = ri + 1 < rounds.length ? T.gameNext : T.gameResult;
      nextBtn.hidden = false; nextBtn.focus({ preventScroll: true });
    }
    nextBtn.addEventListener("click", function () {
      ri++;
      if (ri < rounds.length) { round(); return; }
      stop(); play.hidden = true; $(root, ".ix-over").hidden = false;
      $(root, ".ix-res2").textContent = fill(T.gameScore, { n: pts, t: rounds.length, x: T.moods[mood] });
      say(root, pts === rounds.length ? (root.dataset.done || T.gameAll) : T.gameOver, pts === rounds.length ? "ok" : "");
      complete(root); $(root, ".ix-over .ix-again").focus({ preventScroll: true });
    });
    pause.addEventListener("click", function () {
      paused = !paused; pause.setAttribute("aria-pressed", String(paused));
      pause.querySelector("span:last-child").textContent = paused ? T.pauseOn : T.pauseOff;
      game.classList.toggle("ix-paused", paused);
    });
    $(root, ".ix-start").addEventListener("click", start);
    $(root, ".ix-over .ix-again").addEventListener("click", start);
    mood = 2; face();
  };

  /* ---------- start ---------- */
  /* run an interaction on its markup; the untouched markup is kept for "start again" */
  function init(root, done) {
    if (root.dataset.on) return;
    root._html = root._html || root.outerHTML; root.dataset.on = "1";
    var f = INIT[root.dataset.ix]; if (!f) return;
    sounds(root); f(root);
    if (done) { root._sent = true; root.classList.add("ix-complete"); say(root, T.doneBefore, ""); }
  }
  /* restart an interaction from its untouched markup (used by "start again" buttons) */
  function reset(root) {
    var fresh = document.createElement("div"); fresh.innerHTML = root._html;
    var nr = fresh.firstElementChild; nr._html = root._html; root.parentNode.replaceChild(nr, root);
    var sent = root._sent; init(nr); if (sent) { nr._sent = true; nr.classList.add("ix-complete"); }
    return nr;
  }
  /* the drawn renderers (engine/drawn.js) return the screen with its markup: start every .ix in it.
     Only when the course has drawn screens; otherwise nothing is wrapped. */
  var base = window.V2 && V2.install;
  if (!base) return;
  V2.install = function (R, E) {
    base(R, E);
    if (!window.DW_SCREENS) return;
    ["activity", "drawn"].forEach(function (type) {
      var draw = R[type]; if (!draw) return;
      R[type] = function (s) {
        var el = draw.apply(this, arguments);
        if (el && el.querySelectorAll) $$(el, ".ix[data-ix]").forEach(function (root) { init(root, s && s._done); });
        return el;
      };
    });
  };
})();
