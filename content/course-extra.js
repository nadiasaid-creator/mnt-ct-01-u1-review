/* Course extras agreed for every coded course (G6 sounds, C3 zoom on pictures, G20 numbers from 1 per scene). Loaded after the engine.
   1. Sound effects: a click on every button; right / wrong on practice answers, and from simulations by postMessage {action:'sfx'} (media/sfx).
   2. Hover sound on every button. (The no-skipping lock moved into the player, 2026-11-04.) */
(function () {
  /* ---------- 1. sound effects (made with createElement so the engine's Audio hook does not take them for narration) ---------- */
  var SFX = {};
  ["click", "hover", "correct", "wrong"].forEach(function (k) { var a = document.createElement("audio"); a.src = "media/sfx/" + k + ".wav"; a.preload = "auto"; SFX[k] = a; });
  function play(k) {
    var a = SFX[k]; if (!a) return;
    try { var c = a.cloneNode(); c.volume = k === "hover" ? 0.45 : k === "click" ? 0.7 : 0.8; /* hover was too quiet to hear (Nadia 2026-11-18) */ c.play().catch(function () {}); } catch (e) {}
  }
  window.__sfx = play;
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button, [role=button], [role=radio], .v2-tile4");
    if (!b || b.disabled) return;
    var screen = b.closest(".screen");
    if (screen && screen.querySelector(".v2-tiles4:not(.list)") && /v2-btn/.test(b.className) && !b.closest(".v2-tiles4")) {
      setTimeout(function () {
        var picked = screen.querySelector(".v2-tile4.ok[aria-checked=true], .v2-tile4.no[aria-checked=true]");
        if (picked) play(picked.classList.contains("ok") ? "correct" : "wrong"); else play("click");
      }, 60);
      return;
    }
    play("click");
  }, true);
  window.addEventListener("message", function (e) { var d = e.data || {}; if (d.action === "sfx") play(d.kind); });

  /* hover: a soft tick when the mouse enters a button (Nadia G6, 2026-11-04) */
  var lastHover = null;
  document.addEventListener("mouseover", function (e) {
    var b = e.target.closest && e.target.closest("button, [role=button], [role=radio], .v2-tile4");
    if (!b || b === lastHover || b.disabled) { if (!b) lastHover = null; return; }
    lastHover = b; play("hover");
  });

  /* 2. no skipping: now in the player itself (first-visit lock, template v2, 2026-11-04) */

  /* zoom (Nadia C3, 2026-11-04): every system picture on a lesson screen gets a zoom button; it opens the picture full size */
  /* Arrows pointing at the same row of a small picture would hide each other's number: keep them at least one circle
     apart, as close to their own target as possible (each arrow keeps its measured height in data-y) */
  function spread(shot) {
    var h = shot.offsetHeight, GAP = 38; if (!h) return;
    var ms = [].slice.call(shot.querySelectorAll(".mk-ar")).map(function (m) {
      if (!m.dataset.y) m.dataset.y = parseFloat(m.style.top);
      return { m: m, y: m.dataset.y / 100 * h };
    }).sort(function (a, b) { return a.y - b.y; });
    for (var i = 0; i < ms.length; i++) {            // clusters of arrows closer than GAP are spread around their centre
      var j = i; while (j + 1 < ms.length && ms[j + 1].y - ms[j].y < GAP) j++;
      if (j > i) {
        var mid = (ms[i].y + ms[j].y) / 2, top = Math.max(0, Math.min(h - (j - i) * GAP, mid - (j - i) * GAP / 2));
        for (var k = i; k <= j; k++) ms[k].y = top + (k - i) * GAP;
      }
      i = j;
    }
    ms.forEach(function (a) { a.m.style.top = a.y + "px"; });
  }

  function addZoom() {
    document.querySelectorAll(".ds-shot:not([data-zoom])").forEach(function (shot) {
      var img = shot.querySelector("img"); if (!img) return;
      shot.setAttribute("data-zoom", "1");
      var b = document.createElement("button"); b.type = "button"; b.className = "ds-zoom"; b.setAttribute("aria-label", "تكبير الصورة"); b.title = "تكبير الصورة";
      b.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15 15l6 6M10 7v6M7 10h6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
      b.onclick = function (e) {
        e.stopPropagation();
        var box = document.createElement("div"); box.className = "ds-lightbox";
        box.innerHTML = '<img alt=""><button type="button" class="ds-lb-x" aria-label="إغلاق">✕</button>';
        box.querySelector("img").src = img.currentSrc || img.src;
        box.onclick = function () { box.remove(); };
        (document.querySelector(".app") || document.body).appendChild(box);
      };
      shot.appendChild(b);
      if (window.ResizeObserver) new ResizeObserver(function () { spread(shot); }).observe(shot);   // also when its scene shows
      else img.addEventListener("load", function () { spread(shot); });
    });
  }
  /* Numbers on a lesson scene count 1, 2, 3 ... (Nadia, 2026-11-04): the notes and arrows carry the part numbers used for
     timing (6, 7 or 4, 5); here each scene shows them again from 1, in reading order, the note and its arrow alike */
  function renumber() {
    document.querySelectorAll(".scn:not([data-renum])").forEach(function (scn) {
      var labels = [].slice.call(scn.querySelectorAll(".ds-nt > i, .mk-ar b")); if (!labels.length) return;
      scn.setAttribute("data-renum", "1");
      var map = {}, k = 0;
      [].slice.call(scn.querySelectorAll(".ds-nt > i")).concat(labels).forEach(function (e) {
        var n = e.textContent.trim(); if (/^\d+$/.test(n) && !(n in map)) map[n] = String(++k);   // only numbers: marks such as ✗ stay as they are
      });
      labels.forEach(function (e) { var n = e.textContent.trim(); if (n in map) e.textContent = map[n]; });
    });
  }
  new MutationObserver(function () { addZoom(); renumber(); }).observe(document.body, { subtree: true, childList: true });

})();
