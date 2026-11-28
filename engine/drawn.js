/* Drawn screens for template v2 (studio addition, 2026-10-29). Loaded after screens-v2.js, before player.js.
   Only in the course copy that needs it; the shared template v2 and Nadia's original template are not changed.

   1. type "drawn": the screen is drawn with the APPROVED visual storyboard's own code (window.DW_SCREENS, built from
      02_storyboard/visual-storyboard-screens_<topic>.js) inside the normal frame (band, logo, title, player bar, captions).
      Each numbered part appears when the narrator says its words (s.beatTimes, seconds, from the word times of the clip).
   2. type "activity" with s.drawn: an exercise screen. The step is shown with the narration (show-me), then the learner
      types or clicks it (try-me). Next stays locked until it is right (template rule requireCompletion). Hint after 2 wrong
      tries, the answer after 3 (the learner still types or clicks it).
   3. type "activity" with s.quiz: questions. Retry until right, hint after 2, answer shown after 3, feedback for each choice,
      Next locked until every item is right, first try sent to the LMS (SCORM 1.2 interactions). With s.quiz.bind the
      choices are the parts of the approved drawing ("picks" = the pick buttons of each tile, "tiles" = the tiles).
   s.afterBeats: drawing parts shown only once the screen is completed (bridges to the next lesson).
   s.doneAudio / s.doneTexts: clips played when the screen is completed, their text in the player's caption place.
   COURSE.textFix: { "old text": "new text" } applied to the player's own labels (fusha on learner screens). */
(function () {
  /* the player makes `new Audio(src)` for each screen: keep a handle so drawn screens can follow the narration */
  var A = window.Audio;
  window.Audio = function (src) { var a = new A(src); window.__dwAudio = a; return a; };
  window.Audio.prototype = A.prototype;

  /* fusha for the template's built-in texts, without touching the template */
  var FIX = (window.COURSE && COURSE.textFix) || {};
  function fixText(root) {
    if (!Object.keys(FIX).length || !root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) { var v = n.nodeValue; for (var k in FIX) if (v.indexOf(k) >= 0) v = v.split(k).join(FIX[k]); if (v !== n.nodeValue) n.nodeValue = v; }
    [].slice.call(root.querySelectorAll ? root.querySelectorAll("[aria-label],[title],[placeholder]") : []).forEach(function (e) {
      ["aria-label", "title", "placeholder"].forEach(function (a) { var v = e.getAttribute(a); if (v && FIX[v]) e.setAttribute(a, FIX[v]); });
    });
  }
  new MutationObserver(function (ms) { ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (x) { fixText(x.nodeType === 1 ? x : x.parentNode); }); }); })
    .observe(document.documentElement, { childList: true, subtree: true });
  addEventListener("load", function () { fixText(document.body); });

  /* Arabic text read right to left; Latin runs (commands, codes) kept left to right and in code style */
  function rtl(h, text, tag) {
    var el = h(tag || "span", { dir: "rtl" });
    String(text).split(/((?:-+ |\* )?[A-Z][A-Z0-9/ .\-]*[A-Z0-9](?: -+)?|[A-Z]{2,}\d*)/).forEach(function (part, i) {
      if (!part) return;
      if (i % 2) { var c = document.createElement("bdi"); c.setAttribute("dir", "ltr"); c.className = "dw-code"; c.textContent = part; el.appendChild(c); }
      else el.appendChild(document.createTextNode(part));
    });
    return el;
  }

  var base = window.V2 && V2.install;
  if (!base) return;
  V2.install = function (R, E) {
    base(R, E);
    var h = E.h, shell = E.shell;
    var LIB = window.DW_SCREENS || {};

    var playing = null, capEl = null;          // completion clip now playing, and its caption
    function caption(text) {                   // in the player's own caption place, only when captions are on
      var line = document.querySelector(".cc-line"); if (!line) return;
      if (!text) { if (capEl) { capEl.remove(); capEl = null; } line.style.visibility = ""; return; }
      var cc = document.querySelector('button[aria-pressed][aria-label*="CC"]'); if (cc && cc.getAttribute("aria-pressed") === "false") return;
      if (!capEl) { capEl = line.cloneNode(false); capEl.classList.add("dw-donecap"); line.parentNode.insertBefore(capEl, line.nextSibling); }
      capEl.textContent = text; line.style.visibility = "hidden";
    }
    function transcript(text) {                // the clip's text is also added to the transcript drawer
      var tx = document.querySelector("#d-tx .tx"); if (!tx || !text) return;
      if ([].some.call(tx.querySelectorAll("p.dw-txdone"), function (p) { return p.textContent === text; })) return;
      var ph = tx.querySelector("p.placeholder"); if (ph) ph.remove();
      tx.appendChild(h("p", { class: "dw-txdone", text: text }));
    }
    function stopDone() { if (playing) { playing.pause(); playing = null; } caption(""); }
    function done(s, box) {
      s._done = true;
      window.postMessage({ action: "stepCompleted" }, "*");
      var list = (s.doneAudio || []).map(function (src, i) { return [src, (s.doneTexts || [])[i] || ""]; });
      var main = window.__dwAudio; if (list.length && main && !main.paused) main.pause();   // the narration stops only for a completion clip
      (function next() {
        var it = list.shift();
        if (!it || (box && !box.isConnected)) { playing = null; caption(""); return; }
        var a = new A(it[0]); playing = a;
        if (main) { a.muted = main.muted; a.volume = main.volume; }
        caption(it[1]); transcript(it[1]);
        a.onended = next; a.play().catch(function () {});
      })();
    }
    var firstTry = {};
    function report(id, ok, answer) {          // SCORM 1.2: one interaction per item, first try only
      if (firstTry[id]) return; firstTry[id] = 1;
      var S = window.SCORM; if (!S || !S.connected) return;
      var n = +S.get("cmi.interactions._count") || 0, p = "cmi.interactions." + n + ".";
      S.set(p + "id", id); S.set(p + "type", "choice"); S.set(p + "student_response", String(answer)); S.set(p + "result", ok ? "correct" : "wrong");
    }

    /* the drawn body, scaled from the storyboard size (1280 x 628) to fit the screen above the caption bar */
    function body(s, def) {
      var inner = h("div", { class: "dwb play nonum" }); inner.innerHTML = def.html;
      if (E.C && E.C.settings && E.C.settings.showFlags === false) [].slice.call(inner.querySelectorAll(".flagy")).forEach(function (f) { f.remove(); });
      var box = h("div", { class: "dw" }, [inner]);
      var parts = [].slice.call(inner.querySelectorAll(".b[data-b]"));
      var times = s.beatTimes || {}, after = (s.afterBeats || []).map(String);
      (function loop() {
        if (!box.isConnected) { if (!box._seen) { box._seen = 1; requestAnimationFrame(loop); } else if (playing) stopDone(); return; }
        box._seen = 1;
        var W = box._W || 1280, H = box._H || 628, R = box._R || (s.captionRoom != null ? s.captionRoom : 230);   // exercise layouts use a bigger canvas; a screen may keep less room for the caption bar
        if (inner.style.width !== W + "px") { inner.style.width = W + "px"; inner.style.height = H + "px"; }
        var slot = box.parentNode, pw = 0, ph = 0;
        if (slot.parentNode && slot.parentNode.classList.contains("lk")) { var cs = getComputedStyle(slot); pw = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight); ph = parseFloat(cs.paddingTop); }   // new looks (proposal 2026-11-19): fit inside the content side
        var k = Math.min((slot.clientWidth - pw) / W, (slot.clientHeight - ph - R) / H) || 1;   // room for the caption bar
        inner.style.transform = "scale(" + k + ")"; box.style.height = (H * k) + "px"; box.style.width = (W * k) + "px";
        var a = window.__dwAudio, sec = box.closest(".screen"), t = Infinity;
        if (a && s.audio && a.src.indexOf(s.audio) >= 0 && !(sec && sec.classList.contains("blocked")) && !a.ended) t = a.currentTime;
        parts.forEach(function (p) {
          var n = p.dataset.b, at = times[n];
          p.classList.toggle("in", after.indexOf(n) >= 0 ? !!s._done : (at == null || t >= at - 0.05));
        });
        requestAnimationFrame(loop);
      })();
      return box;
    }

    /* exercise layouts f-j (2026-11-01): the Amadeus window leads; task, buttons and "دورك" sit on or inside it */
    function relayout(b, look, youText, input, msg, isClick) {
      var simc = b.querySelector(".simc"), win = simc.querySelector(".win"), show = simc.querySelector(":scope > .tbar");
      var showTx = show ? show.querySelector(".tx").textContent : "", btns = show && show.querySelector(".bt"), dots = show && show.querySelector(".dots");
      var you = h("div", { class: "dwx-you" }, [h("b", { class: "k", text: "دورك" }), h("span", { class: "t", text: youText })]);
      if (look === "f" && !isClick) you.appendChild(input);
      var task = h("div", { class: "dwx-task" }, [h("b", { class: "k", text: "شاهد ثم جرّب" }), h("span", { class: "t", text: showTx }), dots]);
      var tools = h("div", { class: "dwx-tools" }, [btns]);
      b._W = 1600; b._H = 600; b._R = 230;
      simc.innerHTML = ""; simc.className = "simc dwx dwx-" + look;
      var head = win.querySelector(".wb");
      if (look === "f") { head.innerHTML = ""; head.appendChild(task); head.appendChild(tools); win.appendChild(you); simc.appendChild(win); simc.appendChild(msg); }
      else if (look === "g") { simc.appendChild(win); simc.appendChild(h("div", { class: "dwx-card" }, [task, tools])); simc.appendChild(you); simc.appendChild(msg); }
      else if (look === "h") { b.classList.add("dwx-dark"); simc.appendChild(h("div", { class: "dwx-top" }, [task, tools])); simc.appendChild(win); simc.appendChild(h("div", { class: "dwx-bottom" }, [you, msg])); }
      else if (look === "i") { simc.appendChild(h("div", { class: "dwx-steps" }, [h("div", { class: "st1" }, [h("i", { text: "1" }), task]), h("div", { class: "st2" }, [h("i", { text: "2" }), you]), tools])); simc.appendChild(win); simc.appendChild(msg); }
      else { simc.appendChild(win); simc.appendChild(h("div", { class: "dwx-note" }, [task, you, tools])); simc.appendChild(msg); }
      return you;
    }

    R.drawn = function (s) {
      var def = LIB[s.screen] || { html: "<p>Missing drawn screen " + s.screen + "</p>" };
      return shell({ title: s.title || def.title, eyebrow: s.eyebrow, look: s.look || "band", id: s.id, art: s.art, image: s.image, photo: s.photo, big: s.big }, [body(s, def)], "dw-screen");
    };

    var activity = R.activity;
    R.activity = function (s) {
      s._done = !!E.state.answers[s.id];
      if (s._done) setTimeout(function () { (s.doneTexts || []).forEach(transcript); }, 50);   // back on a done screen: clip texts stay in the transcript
      if (s.quiz && s.quiz.bind) return drawnQuiz(s);
      if (s.quiz) return quiz(s);
      if (!s.drawn) return activity(s);
      var def = LIB[s.screen] || { html: "" };
      var b = body(s, def), task = s.task || {}, steps = task.steps || [], st = 0, wrong = 0, finished = s._done;
      var you = b.querySelector(".tbar[style] .tx") || b.querySelector(".tbar .tx") || b.querySelector(".win .tb");   // the "دورك" bar (try-me)
      var termBox = b.querySelector(".term");
      var look = window.__simLook || (E.C.settings && E.C.settings.simLook) || "";   // exercise screen design (Nadia's choice); __simLook only for previews
      if (look && b.querySelector(".simc")) b.classList.add("sim-" + look);
      var prompt = null;                                                  // look "e": the learner types on the Amadeus command line itself
      var hintBtn = b.querySelector(".tbar .bt span"), solveBtn = b.querySelector(".tbar .bt span.f");
      var msg = h("div", { class: "dw-msg" });
      var turn = you && you.closest(".b[data-b]");                 // the "دورك" part: try-me starts when it shows
      function ready() { return !turn || turn.classList.contains("in"); }
      if (task.clearTerm && termBox) termBox.innerHTML = "";
      if (s.checklist) [].slice.call(b.querySelectorAll(".check > div")).forEach(function (d) { d.classList.add("todo"); });
      var input = h("input", { class: "dw-in", dir: "ltr", type: "text", autocomplete: "off", spellcheck: "false", "aria-label": "سطر الأوامر" });
      var youNew = null;
      (function gate() { if (!b.isConnected && b._g) return; b._g = 1; input.disabled = finished || !ready(); if (youNew) youNew.classList.toggle("on", ready() || finished); requestAnimationFrame(gate); })();   // no typing before "دورك"
      function say(text, kind) { msg.innerHTML = ""; msg.appendChild(rtl(h, text)); msg.className = "dw-msg " + (kind || ""); }
      function line(text, cmd) {          // the window keeps its size: the oldest lines scroll away, as in Amadeus
        if (!termBox) return; termBox.insertBefore(h("div", { class: cmd ? "cmd" : "", text: text }), prompt && prompt.parentNode === termBox ? prompt : null);
        while (termBox.scrollHeight > termBox.clientHeight + 2 && termBox.children.length > 1) termBox.removeChild(termBox.firstChild);
      }
      function step() { return steps[st]; }
      function finish() {
        finished = true; input.disabled = true; say(task.doneText || "أحسنت!", "ok");
        if (s.checklist) [].slice.call(b.querySelectorAll(".check > div")).forEach(function (d) { d.classList.remove("todo"); });
        done(s, b);
      }
      function hintOn() { if (wrong >= 2) b.classList.add("hint-on"); }
      function good() {
        var c = step(); (c.out || []).forEach(function (o) { line(o); }); wrong = 0;
        if (s.checklist && c.item != null) { var items = b.querySelectorAll(".check > div"); if (items[c.item]) items[c.item].classList.remove("todo"); }
        st++;
        if (st >= steps.length) finish(); else say(step().prompt || "", "");
      }
      function bad(v) {
        wrong++; hintOn();
        var known = (step().no || []).filter(function (x) { return new RegExp(x[0]).test(v); })[0];   // a typical mistake gets its own reason (OF-M3-T42)
        if (task.noHelp) { say(known ? known[1] : "هذا ليس المطلوب في هذه الخطوة. حاول مرة أخرى.", "no"); return; }   // final assessment: no hint, no answer
        say(known && wrong < 3 ? known[1] : wrong >= 3 ? "اكتب: " + step().solve : wrong >= 2 ? step().hint : "هذا ليس المطلوب في هذه الخطوة. حاول مرة أخرى.", "no");
      }
      input.addEventListener("keydown", function (e) {
        if (e.key !== "Enter" || finished) return;
        if (!ready()) { e.preventDefault(); return; }
        var v = input.value.trim().toUpperCase().replace(/\s+/g, " "); if (!v) return;
        line(v, true); input.value = "";
        if (new RegExp(step().ok).test(v)) good(); else bad(v);
      });
      if (task.type === "click") {
        (task.targets || []).forEach(function (n) {
          b.querySelectorAll('.b[data-b="' + n + '"]').forEach(function (t) {
            t.classList.add("dw-tgt");
            t.addEventListener("click", function (e) { e.stopPropagation(); if (finished || !ready() || t.classList.contains("hit")) return;
              if (task.ordered && String(n) !== String(task.targets[b.querySelectorAll(".dw-tgt.hit").length])) {   // targets must be clicked in their order (OF-M3-T42)
                wrong++; hintOn(); say(wrong >= 3 ? task.solve : wrong >= 2 ? task.hint : "ليست هذه الخطوة التالية. حاول مرة أخرى.", "no"); return; }
              t.classList.add("hit");
              if (!b.querySelectorAll(".dw-tgt:not(.hit)").length) finish(); else say(task.ordered ? "صحيح. اختر الخطوة التالية." : "صحيح. بقيت علامة أخرى.", "ok"); });
          });
        });
        if (termBox) termBox.addEventListener("click", function () { if (!finished && ready()) { wrong++; hintOn(); say(wrong >= 3 ? task.solve : wrong >= 2 ? task.hint : "ليس هذا السطر. حاول مرة أخرى.", "no"); } });
      }
      if (hintBtn) hintBtn.addEventListener("click", function () { if (finished) return; hintOn(); say(wrong >= 2 ? (task.type === "click" ? task.hint : step().hint) : "حاول أولًا. يظهر التلميح بعد محاولتين.", ""); });
      if (solveBtn) solveBtn.addEventListener("click", function () { if (finished) return; say(wrong >= 3 ? (task.type === "click" ? task.solve : "اكتب: " + step().solve) : "يظهر الحل بعد 3 محاولات.", ""); });
      if (you) { var p0 = task.prompt || you.textContent; you.textContent = ""; you.appendChild(h("span", { text: p0 })); if (task.type !== "click") you.appendChild(input); }
      if (/[eghij]/.test(look) && look.length === 1 && termBox && task.type !== "click" && b.querySelector(".simc")) { prompt = h("div", { class: "cmd dw-prompt" }, [input]); termBox.appendChild(prompt); }
      if (/^[fghij]$/.test(look) && b.querySelector(".simc")) youNew = relayout(b, look, p0, input, msg, task.type === "click");
      var slot = b.querySelector(".simc") || b.firstChild; slot.appendChild(msg);
      if (finished) { input.disabled = true; say("تم.", "ok"); }
      return shell({ title: s.title || def.title, look: "band", id: s.id }, [b], "dw-screen");
    };

    /* a question bound to the approved drawing: the drawing's tiles / pick buttons are the choices */
    function drawnQuiz(s) {
      var q = s.quiz, def = LIB[s.screen] || { html: "" }, b = body(s, def), tiles = [].slice.call(b.querySelectorAll(".tl"));
      var fbEl = b.querySelector(".fb"); if (fbEl) { fbEl.textContent = ""; fbEl.classList.add("dw-fb"); fbEl.hidden = true; }
      var solved = q.items.map(function () { return s._done; }), wrongs = q.items.map(function () { return 0; });
      q.items.forEach(function (it, ii) {
        var els;
        if (q.bind === "picks") { els = [].slice.call(tiles[ii].querySelectorAll(".pick span")); els.forEach(function (e) { e.classList.remove("ok"); }); }
        else { tiles.forEach(function (t) { var p = t.querySelector(".pick"); if (p) p.remove(); }); els = tiles; }
        els.forEach(function (el, k) {
          var c = it.choices[k]; if (!c) return;
          el.classList.add("dw-choice"); el.setAttribute("role", "button"); el.tabIndex = 0;
          el.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); } });
          if (s._done && c.correct) el.classList.add("ok");
          el.addEventListener("click", function () {
            if (solved[ii]) return;
            report(s.id + (q.items.length > 1 ? "-" + (ii + 1) : ""), !!c.correct, "ABCD".charAt(k));
            if (fbEl) { fbEl.hidden = false; fbEl.innerHTML = ""; fbEl.className = "fb dw-fb " + (c.correct ? "ok" : "no");
              fbEl.appendChild(h("b", { text: (c.correct ? "✔ إجابة صحيحة. " : "✘ ليست الإجابة الصحيحة. ") })); fbEl.appendChild(rtl(h, c.fb || "")); }
            if (c.correct) {
              solved[ii] = true; el.classList.add("ok"); els.forEach(function (x) { x.classList.add("off"); });
              if (solved.every(Boolean)) done(s, b);
            } else {
              wrongs[ii]++; el.classList.add("no"); setTimeout(function () { el.classList.remove("no"); }, 900);
              if (wrongs[ii] >= 2 && it.hint && fbEl) fbEl.appendChild(h("span", { class: "dw-hint", text: " تلميح: " + it.hint }));
              if (wrongs[ii] >= 3) els.forEach(function (x, j) { if (it.choices[j] && it.choices[j].correct) x.classList.add("dw-show"); });
            }
          });
        });
      });
      return shell({ title: s.title || def.title, look: "band", id: s.id }, [b], "dw-screen");
    }

    function quiz(s) {
      var q = s.quiz, items = q.items, wrongs = items.map(function () { return 0; }), solved = items.map(function () { return false; });
      var wrap = h("div", { class: "v2 v2-pad v2-q dw-quiz" });
      items.forEach(function (it, ii) {
        var fb = h("div", { class: "v2-fb", hidden: "" });
        var tiles = h("div", { class: "v2-tiles4" });
        var btns = it.choices.map(function (c, k) {
          var bt = h("button", { class: "v2-tile4", type: "button" }, [h("span", { class: "l", text: (E.C.settings.choiceLetters || "ABCD").charAt(k) }), rtl(h, c.text)]);
          bt.onclick = function () {
            if (solved[ii]) return;
            report(s.id + (items.length > 1 ? "-" + (ii + 1) : ""), !!c.correct, "ABCD".charAt(k));
            fb.hidden = false; fb.innerHTML = "";
            if (c.correct) {
              solved[ii] = true; bt.classList.add("ok"); fb.className = "v2-fb ok";
              fb.appendChild(h("b", { text: "إجابة صحيحة" })); fb.appendChild(rtl(h, c.fb || ""));
              btns.forEach(function (x) { x.disabled = true; });
              if (solved.every(Boolean)) done(s, null);   // stepCompleted -> the player records it and unlocks Next
            } else {
              wrongs[ii]++; bt.classList.add("no"); fb.className = "v2-fb no";
              fb.appendChild(h("b", { text: (E.L && E.L.wrong) || "ليست الإجابة الصحيحة" })); fb.appendChild(rtl(h, c.fb || ""));
              if (wrongs[ii] >= 2 && it.hint) fb.appendChild(h("span", { class: "dw-hint", text: "تلميح: " + it.hint }));
              if (wrongs[ii] >= 3) btns.forEach(function (x, j) { if (it.choices[j].correct) x.classList.add("dw-show"); });
            }
          };
          tiles.appendChild(bt); return bt;
        });
        if (s._done) { solved[ii] = true; btns.forEach(function (x, j) { x.disabled = true; if (it.choices[j].correct) x.classList.add("ok"); }); }
        wrap.appendChild(h("div", { class: "dw-item" }, [h("div", { class: "v2-stem" }, [rtl(h, it.stem, "p")]), ii === 0 && s.flag ? E.flag(s.flag) : null, tiles, h("div", { class: "v2-qfoot" }, [fb])]));
      });
      return shell({ look: s.look || "dark", eyebrow: s.eyebrow || "", title: s.title, id: s.id }, [wrap]);
    }
  };
})();
