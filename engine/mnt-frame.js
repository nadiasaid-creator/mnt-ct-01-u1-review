/* Muntaliq approved frame (layout-approved.html, Nadia 2026-11-26) on the coded engine (2026-11-27).
   Loaded after player.js. Moves the player's own controls (same buttons, same behaviour) into the approved layout:
   top bar = logo · content name + unit · counter «n من N» · Resources · Help · Home · Menu (navy);
   floating white card with the section path «أنت هنا» (screens of the unit that have "part");
   navy bottom bar (64 px in the 1280 design) = «السابق» · play/pause · time line · time · replay · sound · CC · «التالي»
   (locked Next = same size, light colour + lock). Title screens are full bleed, no top bar (approved title layout).
   Nothing in player.js changes: only where its elements sit and how they look (mnt-frame.css). */
(function () {
  function run() {
    var app = document.querySelector(".app"); if (!app || app.dataset.mnt) return;
    app.dataset.mnt = "1";
    var C = window.COURSE, S = C.screens;
    var foot = app.querySelector("footer.bottom"), stage = app.querySelector("main.stage");
    var by = function (lab) { return [].slice.call(foot.querySelectorAll("button")).filter(function (b) { return b.getAttribute("aria-label") === lab; })[0]; };
    var L = Object.assign({ home: "الرئيسية", menu: "قائمة المحتوى", resources: "المصادر", help: "المساعدة", exit: "خروج", transcript: "النص المكتوب", ask: "اسأل عن الكورس" }, C.labels || {});

    /* top bar */
    var count = foot.querySelector(".count");
    var sec = document.createElement("span"); sec.className = "sec";
    var top = document.createElement("div"); top.className = "mnt-top";
    top.innerHTML = '<div class="logo" role="img" aria-label="' + ((window.BRAND && BRAND.name) || "") + '"></div><span class="vr"></span>' +
      '<div class="tt"><b></b></div>';
    top.querySelector(".tt b").textContent = C.settings.title;
    top.querySelector(".tt").appendChild(sec);
    var pill = document.createElement("span"); pill.className = "mnt-count"; pill.appendChild(count);
    top.appendChild(pill);
    [L.resources, L.help, L.home, L.menu].forEach(function (lab) { var b = by(lab); if (b) { b.classList.add("mnt-ic"); top.appendChild(b); } });
    var menuBtn = by(L.menu) || top.querySelector(".mnt-ic:last-child"); if (menuBtn) menuBtn.classList.add("navy");
    app.insertBefore(top, stage);
    [L.transcript, L.ask, L.exit].forEach(function (lab) { var b = by(lab); if (b) b.classList.add("mnt-hide"); });   // not in the approved frame (exit: the LMS window)

    /* bottom bar: labelled Previous / Next around the time line */
    var prev = stage.querySelector(".side.prev"), next = stage.querySelector(".side.next"), tl = foot.querySelector(".tl");
    function label(b, text, after) { var s = document.createElement("span"); s.className = "lb"; s.textContent = text; after ? b.appendChild(s) : b.insertBefore(s, b.firstChild); }
    label(prev, L.prev || "السابق", true); label(next, L.next || "التالي", false);
    var lock = document.createElementNS("http://www.w3.org/2000/svg", "svg"); lock.setAttribute("viewBox", "0 0 24 24"); lock.setAttribute("class", "lk");
    lock.innerHTML = '<rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/>';
    next.insertBefore(lock, next.firstChild);
    foot.insertBefore(prev, foot.firstChild); foot.appendChild(next);
    /* time line order: play · line · 0:21 / 0:52 · replay · sound · CC */
    var play = tl.querySelector(".play"), track = tl.querySelector(".track"), times = tl.querySelectorAll(".time"), replay = tl.querySelector(".replay");
    var cc = tl.querySelector('[aria-label*="CC"]') || tl.querySelectorAll(".ib")[1], vol = [].slice.call(tl.querySelectorAll(".ib")).filter(function (b) { return b !== replay && b !== cc; })[0];
    var tm = document.createElement("span"); tm.className = "mnt-time"; tm.dir = "ltr";
    var slash = document.createElement("span"); slash.textContent = " / ";
    tm.appendChild(times[0]); tm.appendChild(slash); tm.appendChild(times[1]);
    [play, track, tm, replay, vol, cc].forEach(function (x) { if (x) tl.appendChild(x); });

    /* «n من N» and the unit name; path «أنت هنا»; title screens full bleed */
    var path = document.createElement("div"); path.className = "mnt-path"; path.setAttribute("aria-hidden", "true"); stage.appendChild(path);
    function unitRange(i) {
      var a = 0, b = S.length;
      for (var k = i; k >= 0; k--) if (S[k].type === "title" && S[k].eyebrow && /الوحدة/.test(S[k].eyebrow)) { a = k; break; }
      for (var j = i + 1; j < S.length; j++) if (S[j].type === "title" && S[j].eyebrow && /الوحدة/.test(S[j].eyebrow) && S[j].eyebrow !== "أنهيت الوحدة") { b = j; break; }
      return [a, b];
    }
    var last = -1;
    /* title screens: a big centred start button (its words from the screen's "start", default «ابدأ») that moves on like «التالي» */
    function startBtn(s) {
      var old = stage.querySelector(".mnt-start"); if (old) old.remove();
      if (s.type !== "title" || s.button || s.noStart) return;
      var scr = stage.querySelector(".title-screen"); if (!scr) return;
      var w = document.createElement("div"); w.className = "mnt-start";
      var b = document.createElement("button"); b.type = "button"; b.textContent = s.start || "ابدأ";
      b.onclick = function () { next.click(); };
      w.appendChild(b); scr.appendChild(w);
    }
    function update() {
      var m = /^(\d+)\s*\/\s*(\d+)$/.exec(count.textContent.trim());
      if (m) count.textContent = m[1] + " من " + m[2];
      var n = parseInt(count.textContent, 10); if (!n) return;
      var i = n - 1; last = i;
      var s = S[i] || {}, hp = app.querySelector(".hover-prog .lab span");
      sec.textContent = s.part || (s.eyebrow ? s.eyebrow.split(" · ")[0] : (hp ? hp.textContent.split(" · ")[0] : ""));
      app.classList.toggle("is-title", s.type === "title");
      startBtn(s);
      var r = unitRange(i), parts = [];
      for (var k = r[0]; k < r[1]; k++) if (S[k].part && parts.indexOf(S[k].part) < 0) parts.push(S[k].part);
      var at = parts.indexOf(s.part);
      app.classList.toggle("has-path", at >= 0 && s.type !== "title");
      path.innerHTML = "";
      if (at < 0) return;
      var line = document.createElement("i"); line.className = "ln"; path.appendChild(line);
      var done = document.createElement("i"); done.className = "ln done"; done.style.width = (parts.length > 1 ? at * 100 / (parts.length - 1) : 0) + "%"; path.appendChild(done);
      parts.forEach(function (p, k) {
        var d = document.createElement("span"); d.className = "nd " + (k < at ? "done" : k === at ? "now" : "");
        d.style.right = (parts.length > 1 ? k * 100 / (parts.length - 1) : 0) + "%"; d.title = p;
        d.innerHTML = "<i></i>" + (k === at ? "<b>أنت هنا</b>" : "");
        path.appendChild(d);
      });
    }
    new MutationObserver(update).observe(count, { childList: true, characterData: true, subtree: true });
    new MutationObserver(update).observe(stage.querySelector(".stage-inner"), { childList: true });   // same screen opened again
    update();
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", function () { setTimeout(run, 0); }) : setTimeout(run, 0);
})();
