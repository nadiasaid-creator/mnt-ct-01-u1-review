/* Course player: builds each screen from content/course-content.js.
   Non-developers never need to edit this file.

   Layout: a fixed 1920x1080 canvas, scaled to fit the window (no scrollbars).
   Player: minimal style (round Back/Next on the sides, icon bar at the bottom
   with tooltips, course progress on hover, unit progress in the menu). */
(function () {
  var C = window.COURSE, S = C.screens;
  var L = Object.assign({
    prev: "السابق", next: "التالي", submit: "تأكيد", retry: "إعادة الاختبار",
    yourScore: "درجتك", yourPoints: "نقاطك", menu: "قائمة المحتوى", captions: "الترجمة (CC)",
    videoMissing: "ملف الفيديو غير موجود بعد", screenOf: "من",
    home: "الرئيسية", transcript: "النص المكتوب", resources: "المصادر", help: "المساعدة", exit: "خروج", replay: "إعادة تشغيل الشاشة",
    ask: "اسأل عن الكورس", play: "تشغيل", pause: "إيقاف", volume: "الصوت", progress: "تقدّمك في الكورس",
    screen: "الشاشة", noTranscript: "مافيش نص مكتوب للشاشة دي.",
    askPlaceholder: "اكتب سؤالك هنا…",
    askNote: "بيدوّر في محتوى الكورس بس، وبيوريك الجزء اللي فيه الإجابة ورقم الشاشة.",
    askNothing: "مالقيتش حاجة في الكورس عن السؤال ده. جرّب كلمات تانية، أو اسأل المدرب.",
    askGo: "روح للشاشة", askLocked: "هتوصل للشاشة دي في الكورس",
    exitDone: "تم حفظ تقدّمك. تقدر تقفل النافذة دلوقتي."
  }, C.labels || {});
  var state = { i: 0, visited: {}, answers: {}, done: {} };   // done: screens played to the end once (Nadia G1/G2, 2026-11-04)   // answers: { questionId: choiceIndex }
  var el = {}, media = null, cues = [], ccOn = false, pageTimes = [], manualPage = null, onTick = [];
  // Edit mode: open index.html#edit (only outside the LMS). See EDITING-GUIDE.md.
  var EDIT = /^#edit/.test(location.hash) && !window.API, dirty = false;

  /* ---------- tiny DOM helpers ---------- */
  function h(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (attrs[k] == null) continue;
      if (k === "text") rich(n, attrs[k]);
      else if (k === "class") n.className = attrs[k];
      else if (k.indexOf("on") === 0) n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  /* Keeps English terms in brackets, e.g. "(Amend & Split)", on one line and in order. */
  function rich(n, text) {
    String(text).split(/(\([^()؀-ۿ]*[A-Za-z][^()؀-ۿ]*\))/).forEach(function (p, k) {
      if (!p) return;
      if (k % 2) { var b = document.createElement("bdi"); b.className = "nw"; b.textContent = p; n.appendChild(b); }
      else n.appendChild(document.createTextNode(p));
    });
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function ico(name) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS("http://www.w3.org/2000/svg", "use");
    u.setAttribute("href", "#i-" + name); s.appendChild(u); s.setAttribute("aria-hidden", "true"); return s;
  }
  function replaySvg() {   /* circular arrow; no sprite symbol needed */
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24");
    s.innerHTML = '<path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z" fill="currentColor"/>';
    return s;
  }
  function iconBtn(name, label, onclick, id) {
    var b = h("button", { class: "ib", type: "button", "data-tip": label, "aria-label": label, id: id, onclick: onclick }, [ico(name)]);
    return b;
  }

  /* ---------- edit mode helper ---------- */
  function bind(node, obj, key) {
    if (!EDIT || !node || !obj) return node;
    node.contentEditable = "true"; node.spellcheck = false; node.classList.add("editable");
    node.addEventListener("click", function (e) { e.stopPropagation(); });
    node.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); node.blur(); } });
    node.addEventListener("paste", function (e) { e.preventDefault(); document.execCommand("insertText", false, (e.clipboardData || window.clipboardData).getData("text/plain")); });
    node.addEventListener("input", function () { obj[key] = node.textContent.replace(/\s+/g, " ").trim(); markDirty(); });
    return node;
  }
  function markDirty() { dirty = true; if (el.saveBtn) el.saveBtn.classList.add("pending"); }

  /* ---------- save / resume (SCORM suspend_data, max 4096 chars) ---------- */
  function save() {
    if (!SCORM.connected) return;
    var v = S.map(function (s) { return state.visited[s.id] ? 1 : 0; }).join("");
    SCORM.set("cmi.core.lesson_location", String(state.i));
    var dn = S.map(function (s) { return state.done[s.id] ? 1 : 0; }).join("");
    SCORM.set("cmi.suspend_data", JSON.stringify({ v: v, a: state.answers, d: dn }));
    SCORM.commit();
  }
  function restore() {
    if (!SCORM.connected) return;
    try {
      var d = JSON.parse(SCORM.get("cmi.suspend_data") || "{}");
      if (d.v) S.forEach(function (s, k) { if (d.v[k] === "1") state.visited[s.id] = true; });
      if (d.a) state.answers = d.a;
      if (d.d) S.forEach(function (s, k) { if (d.d[k] === "1") state.done[s.id] = true; });
      var loc = parseInt(SCORM.get("cmi.core.lesson_location"), 10);
      if (loc >= 0 && loc < S.length) state.i = loc;
    } catch (e) { console.warn("Could not read saved progress", e); }
  }

  /* ---------- scoring ---------- */
  function scored() { return S.filter(function (s) { return s.type === "mcq" && s.scored; }); }
  function score() {
    var qs = scored(), right = 0;
    qs.forEach(function (q) { var a = state.answers[q.id]; if (a != null && q.choices[a] && q.choices[a].correct) right++; });
    return { right: right, total: qs.length, pct: qs.length ? Math.round(right / qs.length * 100) : 0 };
  }

  /* ---------- units (for the menu and the progress bar) ----------
     A new unit starts at every title screen with an "eyebrow" (e.g. الوحدة الأولى)
     and at any screen with  unit: "name". The first unit is the course intro. */
  var units = (function () {
    var starts = [{ i: 0, n: C.settings.introUnitName || "المقدمة" }];
    S.forEach(function (s, i) {
      if (!i) return;
      if (s.unit) starts.push({ i: i, n: s.unit });
      else if (s.type === "title" && s.eyebrow) starts.push({ i: i, n: s.eyebrow });
    });
    return starts.map(function (u, k) { return { n: u.n, a: u.i, b: (starts[k + 1] ? starts[k + 1].i : S.length) - 1 }; });
  })();
  function unitOf(i) { for (var k = 0; k < units.length; k++) if (i >= units[k].a && i <= units[k].b) return k; return 0; }
  function seenIn(u) { var c = 0; for (var i = u.a; i <= u.b; i++) if (state.visited[S[i].id]) c++; return c; }
  function pct() { var c = 0; S.forEach(function (s) { if (state.visited[s.id]) c++; }); return Math.round(c / S.length * 100); }

  /* ---------- captions ---------- */
  function parseVTT(t) {
    var out = [], re = /(\d+):(\d+):(\d+)\.(\d+)\s*-->\s*(\d+):(\d+):(\d+)\.(\d+)[^\n]*\n([\s\S]*?)(?:\n\n|$)/g, m;
    function sec(a, b, c, d) { return (+a) * 3600 + (+b) * 60 + (+c) + (+d) / 1000; }
    while ((m = re.exec(String(t || "").replace(/\r/g, "")))) out.push({ a: sec(m[1], m[2], m[3], m[4]), b: sec(m[5], m[6], m[7], m[8]), t: m[9].trim() });
    return out;
  }
  function captionsFor(src) { return parseVTT(((window.CAPTIONS || {})[String(src || "").replace(/\.mp3$/i, ".vtt")]) || ""); }

  /* Normalised Arabic/English text, used for timing and for search. */
  function norm(t) {
    return String(t).replace(/[ً-ْٰـ]/g, "")
      .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
      .replace(/[^ء-يa-zA-Z0-9]+/g, " ").replace(/(^| )ال(?= |$)/g, " ")
      .replace(/ +/g, " ").toLowerCase().trim();
  }
  function transcriptIndex(list) {     // one long text + the start time of every character
    var text = "", times = [];
    list.forEach(function (c) { var n = norm(c.t) + " "; text += n; for (var k = 0; k < n.length; k++) times.push(c.a); });
    return { text: text, times: times };
  }
  function findTime(idx, phrase, from) {
    var w = norm(phrase).split(" ").filter(Boolean);
    for (var n = Math.min(6, w.length); n >= 2; n--) { var p = idx.text.indexOf(w.slice(0, n).join(" "), from || 0); if (p >= 0) return { t: idx.times[p], pos: p }; }
    return null;
  }

  /* ---------- motion: text and images appear in step with the narration ----------
     Each element is matched to the caption line where the narrator starts saying it.
     Manual override in the content file: showAt: [seconds, ...] (one per element). */
  function motion(sec, s) {
    var beats = [].slice.call(sec.querySelectorAll(".beat")), figs = [].slice.call(sec.querySelectorAll(".img-beat"));
    if ((!beats.length && !figs.length) || !media || !cues.length) return;
    var idx = transcriptIndex(cues), at = [], from = 0, k;
    beats.forEach(function (b, i) {
      if (s.showAt && s.showAt[i] != null) { at[i] = s.showAt[i]; return; }
      var say = b._say || [].slice.call(b.childNodes).filter(   /* _say: diagram parts give the words that bring them in */function (c) { return !(c.classList && (c.classList.contains("num") || c.classList.contains("flag"))); }).map(function (c) { return c.textContent; }).join(" ");
      var f = findTime(idx, say, from);
      if (f) { at[i] = f.t; from = f.pos + 1; } else at[i] = null;
    });
    var end = cues[cues.length - 1].b;
    for (k = 0; k < at.length; k++) if (at[k] == null) {          // not found: between neighbours
      var prev = k ? at[k - 1] : 0, j = k + 1;
      while (j < at.length && at[j] == null) j++;
      var next = j < at.length ? at[j] : Math.max(end, prev);
      for (var m = k; m < j; m++) at[m] = prev + (next - prev) * (m - k + 1) / (j - k + 1);
      k = j - 1;
    }
    for (k = 1; k < at.length; k++) if (at[k] < at[k - 1]) at[k] = at[k - 1];
    var figAt = figs.map(function (f) { if (f._at != null) return f._at; if (!f._with) return 0; var r = findTime(idx, f._with); return r ? r.t : 0; });
    sec._beatTimes = at; sec._figTimes = figAt;              // used by QA tests
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    /* Hide the parts without a fade on the first frame (fix, 21 Oct 2026): fitText has already laid the screen out
       with everything visible, so adding "animate" alone made the learner see the content fade away before it built up. */
    sec.classList.add("no-tr", "animate");
    void sec.offsetWidth;
    requestAnimationFrame(function () { requestAnimationFrame(function () { sec.classList.remove("no-tr"); }); });
    onTick.push(function (t, ended) {
      var last = -1, cur = 0;                                // the first image shows from the start
      beats.forEach(function (b, i) { var on = ended || t >= at[i]; b.classList.toggle("in", on); if (on) last = i; });
      beats.forEach(function (b, i) { b.classList.toggle("now", i === last && !ended); });
      figs.forEach(function (f, i) { if (ended || t >= figAt[i]) cur = i; });
      figs.forEach(function (f, i) { f.classList.toggle("in", ended || t >= figAt[i]); f.classList.toggle("current", i === cur); });
    });
    sec._showAll = function () { sec.classList.remove("animate"); };
  }

  function flag(text) { return (text && C.settings.showFlags) ? h("span", { class: "flag", text: text }) : null; }

  /* ---------- screen renderers (one per type) ---------- */
  var R = {
    title: function (s) {
      var block = h("div", { class: "title-block" }, [
        s.eyebrow ? bind(h("div", { class: "eyebrow", text: s.eyebrow }), s, "eyebrow") : null,
        bind(h("h1", { text: s.title }), s, "title")
      ]);
      return h("section", { class: "screen title-screen " + (s.background || "photo-1") }, [
        h("div", { class: "logo white", role: "img", "aria-label": ((window.BRAND && BRAND.name) || "") }), block
      ]);
    },

    text: function (s) {
      var body = [];
      function item(it, k, list) {
        if (typeof it === "string") return h("li", { class: "beat" }, [bind(h("span", { text: it }), list, k)]);
        return h("li", { class: "beat" }, [
          it.label ? bind(h("b", { text: it.label }), it, "label") : null, it.label ? " " : null,
          bind(h("span", { text: it.text || "" }), it, "text"), flag(it.flag)]);
      }
      if (s.intro) body.push(bind(h("p", { class: "intro beat", text: s.intro }), s, "intro"));
      (s.paragraphs || []).forEach(function (p, k) { body.push(bind(h("p", { class: "beat", text: p }), s.paragraphs, k)); });
      if (s.items) {
        if (s.style === "numbered") {
          body.push(h("div", { class: "cols" }, s.items.map(function (it, k) {
            return h("div", { class: "beat" }, [
              h("span", { class: "num", text: pad2(k + 1) }),
              it.label ? bind(h("h3", { text: it.label }), it, "label") : null,
              bind(h("p", { text: it.text }), it, "text"), flag(it.flag)]);
          })));
        } else body.push(h("ul", { class: "bullets" }, s.items.map(item)));
      }
      var groups = s.groups || [], paged = groups.length > 1 && !EDIT;
      if (paged) {          // one group at a time, in step with the narration
        body.push(h("div", { class: "pages-nav", role: "tablist" }, groups.map(function (g, k) {
          return h("button", { type: "button", role: "tab", "data-page": k, onclick: function () { pickPage(k); } },
            [h("i", { text: String(k + 1) }), h("span", { text: (g.heading || "").replace(/[:：].*$/, "") })]);
        })));
      }
      groups.forEach(function (g, k) {
        body.push(h("div", { class: "group" + (paged ? " page" : ""), "data-p": k }, [
          g.heading ? bind(h("h2", { class: "beat", text: g.heading }), g, "heading") : null,
          g.items ? h("ul", { class: "bullets" }, g.items.map(item)) : null
        ]));
      });
      (s.outro || []).forEach(function (p, k) { body.push(bind(h("p", { class: "outro beat", text: p }), s.outro, k)); });
      (s.flags || []).forEach(function (f) { body.push(flag(f)); });
      if (s.images && s.images.length) {
        var col = h("div", { class: "media-col" }, s.images.map(function (im) {
          var fig = h("figure", { class: "img-beat" + (s.imageStyle === "stack" ? " stack" : "") }, [h("img", { src: im.src, alt: im.alt || "", onerror: function () { this.parentNode.hidden = true; } })]);
          fig._with = im["with"] || ""; fig._at = im.showAt; return fig;
        }));
        body = [h("div", { class: "with-media" + (s.imageStyle === "side-photo" ? " photo" : "") }, [h("div", { class: "text-col fit" }, body), col])];
      } else body = [h("div", { class: "text-col fit" }, body)];
      var sec = shell(s, body);
      sec._paged = paged; sec._groups = groups;
      return sec;
    },

    /* Diagram built from parts that appear in step with the narration (studio addition, 21 Oct 2026).
       Content: diagram: { heading, headingSay, rows: [{ say, tone, tag: {title, sub}, from: {text, sub} | {code}, to: ... }],
                           note: { say, text }, footer }
       Each row comes in when the narrator says its "say" words; inside a row, the tag, the first card, the arrow and the
       second card come in one after another. Every text stays real text (readable, searchable, editable in edit mode). */
    diagram: function (s) {
      var d = s.diagram || {}, body = [];
      function node(n, cls) {
        if (!n) return null;
        if (n.code) return h("div", { class: "dg-node code " + cls }, [bind(h("span", { class: "dg-code", dir: "ltr", text: n.code }), n, "code")]);
        return h("div", { class: "dg-node " + cls }, [bind(h("b", { text: n.text || "" }), n, "text"),
          n.sub ? bind(h("small", { dir: "ltr", text: n.sub }), n, "sub") : null]);
      }
      if (d.heading) { var hd = bind(h("h2", { class: "dg-head beat", text: d.heading }), d, "heading"); hd._say = d.headingSay || d.heading; body.push(hd); }
      body.push(h("div", { class: "dg-rows" }, (d.rows || []).map(function (r) {
        var tag = r.tag || {};
        var row = h("div", { class: "dg-row beat " + (r.tone || "dark") }, [
          h("div", { class: "dg-tag" }, [bind(h("b", { dir: "ltr", text: tag.title || "" }), tag, "title"), tag.sub ? bind(h("small", { text: tag.sub }), tag, "sub") : null]),
          node(r.from, "dg-from"), h("div", { class: "dg-arrow", "aria-hidden": "true" }, [h("i")]), node(r.to, "dg-to")]);
        row._say = r.say || ""; return row;
      })));
      if (d.note) { var nt = bind(h("p", { class: "dg-note beat", text: d.note.text }), d.note, "text"); nt._say = d.note.say || d.note.text; body.push(nt); }
      if (d.footer) body.push(h("p", { class: "dg-foot", text: d.footer }));
      (s.flags || []).forEach(function (f) { body.push(flag(f)); });
      return shell(s, [h("div", { class: "diagram text-col fit" }, body)]);
    },

    activity: function (s) {
      var body = [];
      if (s.intro) body.push(bind(h("p", { class: "intro", text: s.intro }), s, "intro"));
      body.push(h("iframe", { class: "activity-frame", src: s.src, title: s.title, allow: "fullscreen" }));
      (s.flags || []).forEach(function (f) { body.push(flag(f)); });
      return shell(s, body, "activity");
    },

    video: function (s) {
      var wrap = h("div", { class: "video-wrap" });
      var v = h("video", { playsinline: "", preload: "metadata", src: s.video, title: s.title });
      if (s.captions) v.appendChild(h("track", { kind: "captions", srclang: "ar", label: L.captions, src: s.captions }));
      v.addEventListener("error", function () { wrap.innerHTML = ""; wrap.appendChild(h("div", { class: "media-missing", text: L.videoMissing + " (" + s.video + ")" })); }, true);
      v.addEventListener("click", function () { v.paused ? v.play() : v.pause(); });
      v.addEventListener("dblclick", function () { if (v.requestFullscreen) v.requestFullscreen(); });
      wrap.appendChild(v);
      var sec = shell(s, [wrap], "video");
      sec._video = v;
      return sec;
    },

    mcq: function (s) {
      var chosen = state.answers[s.id], locked = chosen != null;
      var group = h("div", { class: "choices", role: "radiogroup", "aria-label": s.title });
      var submit = h("button", { class: "btn", type: "button", text: L.submit });
      var btns = s.choices.map(function (c, k) {
        var b = h(EDIT ? "div" : "button", { class: "choice", type: "button", role: "radio", "aria-checked": "false" },
          [h("span", { class: "letter", text: "ABCD".charAt(k) }), bind(h("span", { text: c.text }), c, "text")]);
        if (EDIT) {
          var mark = h("button", { type: "button", class: "mark-correct" + (c.correct ? " on" : ""), text: c.correct ? "✓ الإجابة الصحيحة" : "اجعلها الإجابة الصحيحة" });
          mark.onclick = function (e) { e.stopPropagation(); s.choices.forEach(function (x) { delete x.correct; }); c.correct = true; markDirty(); go(state.i); };
          b.appendChild(mark);
        }
        b.onclick = function () { if (locked) return; chosen = k; paint(); };
        group.appendChild(b);
        return b;
      });
      function paint() {
        btns.forEach(function (b, k) {
          b.setAttribute("aria-checked", String(k === chosen));
          b.disabled = locked;
          if (locked && !s.scored) {                     // practice questions show right/wrong
            if (s.choices[k].correct) b.classList.add("is-correct");
            else if (k === chosen) b.classList.add("is-wrong");
          }
        });
        submit.disabled = locked || chosen == null;
        submit.hidden = locked || EDIT;
      }
      submit.onclick = function () { if (chosen == null) return; locked = true; state.answers[s.id] = chosen; paint(); save(); updateNav(); };
      paint();
      return shell(s, [h("div", { class: "text-col fit" }, [
        h("div", { class: "stem" }, s.stem.map(function (p, k) { return bind(h("p", { text: p }), s.stem, k); })), flag(s.flag), group, submit])]);
    },

    result: function (s) {
      var r = score(), pass = r.pct >= C.settings.passingScore;
      if (SCORM.connected) {
        SCORM.set("cmi.core.score.min", "0"); SCORM.set("cmi.core.score.max", "100");
        SCORM.set("cmi.core.score.raw", String(r.pct));
        SCORM.set("cmi.core.lesson_status", pass ? "passed" : "failed");
        SCORM.commit();
      }
      var pts = C.settings.pointsPerQuestion || 10;
      var body = [
        h("div", { class: "score-row" }, [
          h("div", null, [h("div", { class: "circle", text: r.pct + "%" }), h("div", { class: "label", text: L.yourScore })]),
          h("div", null, [h("div", { class: "circle", text: (r.right * pts) + "/" + (r.total * pts) }), h("div", { class: "label", text: L.yourPoints })])
        ]),
        bind(h("p", { class: "result-msg " + (pass ? "pass" : "fail"), text: pass ? s.passText : s.failText }), s, pass ? "passText" : "failText")
      ];
      if (EDIT) body.push(bind(h("p", { class: "result-msg pass", text: s.passText }), s, "passText"));
      if (!pass) body.push(h("button", { class: "btn", type: "button", text: L.retry, onclick: retry }));
      var sec = shell(s, [h("div", { class: "text-col fit" }, body)]);
      sec._audio = pass ? s.passAudio : s.failAudio;
      return sec;
    }
  };

  /* v2 screens (engine/screens-v2.js): new types and the restyled video, mcq, activity, result and title. */
  if (window.V2 && V2.install) V2.install(R, { h: h, bind: bind, flag: flag, shell: function (s, b, k) { return shell(s, b, k); }, rich: rich, pad2: pad2,
    C: C, L: L, S: S, state: state, score: score, scored: scored, units: function () { return units; }, unitOf: function (i) { return unitOf(i); },
    go: function (i) { go(i); }, save: function () { save(); }, updateNav: function () { updateNav(); }, exit: function () { exitCourse(); }, EDIT: EDIT });

  /* Content screen frame. look (v2, Nadia 22 Oct 2026): "band" (default), "white", "dark", "split".
     band = dark-teal band, bold white title, aqua tab next to it; white = no band, dark-teal title;
     dark = whole screen dark teal; split = one-third photo panel with a chevron (photo: theme/img/photo-<name>.jpg).
     eyebrow = small aqua line above the title (where the learner is). icon = circle on the band edge (band only).
     Approved 2026-11-22: 8 more looks, drawn by V2.look in screens-v2.js (photo-bg, side-illus, hero, tint,
     sheet, diagonal, magazine, dark-accent). Header, logo, progress and player bar stay where they are on every look. */
  function shell(s, bodyKids, kind) {
    var look = s.look || (s.header === "white" ? "white" : "band");
    var light = /^(white|side-illus|hero|tint|sheet|magazine|diagonal)$/.test(look);
    var text = h("div", { class: "head-text" }, [
      s.eyebrow ? bind(h("div", { class: "eb", text: s.eyebrow }), s, "eyebrow") : null,
      bind(h("h1", { text: s.title }), s, "title"),
      s.subtitle ? bind(h("p", { class: "subtitle", text: s.subtitle }), s, "subtitle") : null]);
    var logo = h("div", { class: "logo" + (light ? "" : " white"), role: "img", "aria-label": ((window.BRAND && BRAND.name) || "") });
    var cls = "screen look-" + look + (kind ? " " + kind : "");
    if (look === "split") {
      var panel = h("aside", { class: "panel", style: "background-image:var(--ov),url(" + (s.image || "theme/img/photo-" + (s.photo || "desk") + ".jpg") + ")" }, [logo,
        h("div", { class: "pt" }, [text, s.panelText ? bind(h("p", { class: "lead", text: s.panelText }), s, "panelText") : null])]);
      return h("section", { class: cls }, [panel, h("div", { class: "slide-body" }, bodyKids)]);
    }
    var head = h("header", { class: "slide-head" + (look === "band" || look === "photo-bg" ? " band" : " plain") }, [text, logo]);
    if (look === "band" && s.icon && window.V2 && V2.icon) head.appendChild(h("span", { class: "straddle" }, [V2.icon(s.icon)]));
    var sec = h("section", { class: cls + (look === "band" && s.icon ? " has-straddle" : "") }, [head, h("div", { class: "slide-body" }, bodyKids)]);
    if (window.V2 && V2.look) V2.look(sec, s, look);
    return sec;
  }

  /* Shrink the text a little if a screen is still too long. The canvas never scrolls. */
  function fitText(sec) {
    var box = sec.querySelector(".slide-body"), fit = sec.querySelector(".fit");
    if (!box || !fit) return;
    var pages = [].slice.call(sec.querySelectorAll(".page")), fs = C.settings.fontSize || 30, min = 20;
    function tooBig() {
      var limit = box.clientHeight - 20;
      if (!pages.length) return fit.scrollHeight > limit;
      var big = false;
      pages.forEach(function (p) { pages.forEach(function (q) { q.style.display = q === p ? "block" : "none"; }); if (fit.scrollHeight > limit) big = true; });
      pages.forEach(function (q) { q.style.display = ""; });
      return big;
    }
    box.style.setProperty("--fs", fs + "px");
    while (fs > min && tooBig()) { fs--; box.style.setProperty("--fs", fs + "px"); }
    sec.dataset.fs = fs;
  }

  /* ---------- pages (one group at a time) ---------- */
  function showPage(k) {
    var sec = el.stage.firstChild; if (!sec) return;
    sec.querySelectorAll(".page").forEach(function (p) { p.classList.toggle("on", +p.dataset.p === k); });
    sec.querySelectorAll(".pages-nav button").forEach(function (b) {
      var n = +b.dataset.page; b.classList.toggle("on", n === k); b.classList.toggle("seen", n < k); b.setAttribute("aria-selected", String(n === k));
    });
  }
  function pickPage(k) {
    if (media && pageTimes[k] != null && media.duration) { manualPage = null; media.currentTime = pageTimes[k]; if (media.paused) media.play().catch(function () {}); }
    else { manualPage = k; showPage(k); }
  }

  /* ---------- the one media timeline (narration or video) ---------- */
  function fmt(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ":" + ("0" + t % 60).slice(-2); }
  function tick() {
    var has = !!media;
    el.tl.classList.toggle("off", !has);
    if (!has) { el.tCur.textContent = el.tTot.textContent = "0:00"; el.fill.style.width = "0"; el.knob.style.right = "0"; el.ccLine.textContent = ""; return; }
    var d = media.duration || 0, t = media.currentTime || 0, p = d ? t / d * 100 : 0;
    el.tCur.textContent = fmt(t); el.tTot.textContent = fmt(d);
    el.fill.style.width = p + "%"; el.knob.style.right = p + "%";
    el.track.setAttribute("aria-valuenow", Math.round(p));
    el.playIco.setAttribute("href", media.paused ? "#i-play" : "#i-pause");
    el.play.setAttribute("aria-label", media.paused ? L.play : L.pause);
    el.volIco.setAttribute("href", media.muted ? "#i-mute" : "#i-vol");
    var line = "";
    if (ccOn) cues.forEach(function (q) { if (t >= q.a && t <= q.b) line = q.t; });
    el.ccLine.textContent = line;
    el.txList.querySelectorAll("p[data-a]").forEach(function (p) { p.classList.toggle("on", t >= +p.dataset.a && t <= +p.dataset.b); });
    if (pageTimes.length) {
      var k = 0; pageTimes.forEach(function (pt, i) { if (pt != null && t + .15 >= pt) k = i; });
      if (manualPage != null && media.paused) k = manualPage;
      showPage(k);
    }
    var ended = media.ended;
    onTick.forEach(function (f) { f(t + .15, ended); });
  }
  function setMedia(m) {
    media = m;
    if (!m) return tick();
    ["timeupdate", "loadedmetadata", "play", "pause", "ended", "volumechange", "seeked"].forEach(function (ev) { m.addEventListener(ev, tick); });
    m.addEventListener("ended", markDone);
    m.addEventListener("error", function () { var sec = el.stage.firstChild; if (sec && sec._showAll) sec._showAll(); media = null; markDone(); tick(); });
    tick();
  }

  /* ---------- transcript ---------- */
  function buildTranscript() {
    el.txList.innerHTML = "";
    if (!cues.length) { el.txList.appendChild(h("p", { class: "placeholder", text: L.noTranscript })); return; }
    cues.forEach(function (c) {
      var p = h("p", { "data-a": c.a, "data-b": c.b, text: c.t });
      p.onclick = function () { if (media) { media.currentTime = c.a; manualPage = null; } };
      el.txList.appendChild(p);
    });
  }

  /* ---------- progress: hover strip + menu ---------- */
  function buildProgress() {
    var u = units[unitOf(state.i)];
    el.hpUnit.textContent = u.n + " · " + L.screen + " " + (state.i + 1) + " " + L.screenOf + " " + S.length;
    el.hpPct.textContent = pct() + "%";
    el.hpSegs.innerHTML = "";
    units.forEach(function (x) {
      var n = x.b - x.a + 1, seg = h("div", { class: "seg", style: "flex:" + n }, [h("i", { style: "width:" + Math.round(seenIn(x) / n * 100) + "%" })]);
      el.hpSegs.appendChild(seg);
    });
  }
  function buildMenu() {
    el.mPct.textContent = pct() + "%"; el.mBar.style.width = pct() + "%";
    el.mUnits.innerHTML = "";
    var cu = unitOf(state.i);
    units.forEach(function (u, k) {
      var n = u.b - u.a + 1, p = Math.round(seenIn(u) / n * 100), list = h("ol");
      for (var i = u.a; i <= u.b; i++) (function (i) {
        var s = S[i]; if (s.type === "mcq" || s.type === "result") return;
        var seen = state.visited[s.id], now = i === state.i;
        var b = h("button", { type: "button", class: now ? "now" : seen ? "done" : "", "aria-current": now ? "true" : null },
          [h("span", { class: "st", text: seen && !now ? "✓" : "" }), h("span", { text: s.menuTitle || s.title })]);
        b.disabled = !EDIT && !seen && !now;
        b.onclick = function () { closeDrawers(); go(i); };
        list.appendChild(h("li", null, [b]));
      })(i);
      var d = h("details", { class: "unit" + (k === cu ? " cur" : "") }, [
        h("summary", null, [h("div", { class: "uh" }, [h("span", { text: u.n }), h("span", { class: "upct", text: p + "%" })]), h("div", { class: "pbar" }, [h("i", { style: "width:" + p + "%" })])]),
        list]);
      if (k === cu) d.open = true;
      el.mUnits.appendChild(d);
    });
  }

  /* ---------- "Ask about the course": search inside the course content ----------
     No AI and no internet: it finds the passages of the course (screen text and
     narration) that best match the question and shows them with their screen.
     If C.settings.askEndpoint is set (a company server, see AI-ASSISTANT-SPEC.md),
     the question and those passages are sent there for an AI answer. */
  var STOP = "في من على عن الى الي ما ماذا لماذا متى كيف هل هو هي هم انا انت ده دي دا ايه اية ازاي امتى ليه يعني لو او و ثم مع كل اي التي الذي اللي بين عند قبل بعد كان تكون يكون the a an of to is in and or for what how when why do does".split(" ");
  function stem(w) {
    w = w.replace(/^(وال|بال|فال|كال|لل|ال)(?=..)/, "").replace(/^و(?=...)/, "").replace(/^[اينت](?=....)/, "");
    return w.replace(/(ات|ين|ون|ها|هم|يه|ه)$/, function (m) { return w.length > 4 ? "" : m; });
  }
  function tokens(t) {
    var syn = C.askSynonyms || {}, out = [];
    norm(t).split(" ").forEach(function (w) {
      if (!w || STOP.indexOf(w) >= 0 || w.length < 2) return;
      var s = stem(w); out.push(s);
      Object.keys(syn).forEach(function (k) { var group = [k].concat(syn[k]).map(function (x) { return stem(norm(x)); }); if (group.indexOf(s) >= 0) group.forEach(function (g) { if (out.indexOf(g) < 0) out.push(g); }); });
    });
    return out;
  }
  var askIndex = null;
  function buildAskIndex() {
    askIndex = [];
    S.forEach(function (s, i) {
      if (s.type === "result" || s.searchable === false) return;
      var bits = [];
      function add(t, kind) { if (t && String(t).trim()) bits.push({ t: String(t), kind: kind }); }
      add(s.intro); (s.paragraphs || []).forEach(function (p) { add(p); });
      (s.items || []).forEach(function (it) { add(typeof it === "string" ? it : ((it.label ? it.label + " " : "") + (it.text || ""))); });
      (s.groups || []).forEach(function (g) { (g.items || []).forEach(function (it) { add((g.heading ? g.heading + ": " : "") + (typeof it === "string" ? it : ((it.label || "") + " " + (it.text || "")))); }); });
      (s.outro || []).forEach(function (p) { add(p); });
      if (s.type === "mcq" && !s.scored) { /* practice questions are not used as answers */ }
      var cc = captionsFor(s.audio);           // narration, in windows of two caption lines
      for (var k = 0; k < cc.length; k += 2) add(cc[k].t + " " + (cc[k + 1] ? cc[k + 1].t : ""), "voice");
      bits.forEach(function (b) {
        if (s.type === "mcq") return;            // never answer from quiz questions
        askIndex.push({ i: i, title: s.menuTitle || s.title, text: b.t, kind: b.kind, tok: tokens(b.t + " " + (s.title || "")) });
      });
    });
  }
  function search(q) {
    if (!askIndex) buildAskIndex();
    var qt = tokens(q); if (!qt.length) return [];
    var df = {}; qt.forEach(function (t) { df[t] = 0; askIndex.forEach(function (p) { if (p.tok.some(function (x) { return x === t || (t.length > 3 && x.indexOf(t) === 0); })) df[t]++; }); });
    var res = askIndex.map(function (p) {
      var sc = 0, hit = 0;
      qt.forEach(function (t) { if (p.tok.some(function (x) { return x === t || (t.length > 3 && x.indexOf(t) === 0); })) { sc += Math.log(1 + askIndex.length / (1 + df[t])); hit++; } });
      return { p: p, s: hit ? sc * (hit / qt.length) : 0 };
    }).filter(function (r) { return r.s > 0; }).sort(function (a, b) { return b.s - a.s; });
    var seen = {}, out = [];
    res.forEach(function (r) { if (out.length < 3 && !seen[r.p.i]) { seen[r.p.i] = 1; out.push(r.p); } });
    return out.length && res[0].s >= 1 ? out : [];
  }
  function highlight(node, text, q) {
    var qt = tokens(q), words = String(text).split(/(\s+)/);
    words.forEach(function (w) {
      var t = stem(norm(w));
      if (t && qt.some(function (x) { return t === x || (x.length > 3 && t.indexOf(x) === 0); })) node.appendChild(h("mark", { text: w }));
      else node.appendChild(document.createTextNode(w));
    });
  }
  function ask(q) {
    q = (q || "").trim(); if (!q) return;
    el.askOut.innerHTML = "";
    el.askOut.appendChild(h("div", { class: "q", text: q }));
    var hits = search(q);
    if (!hits.length) { el.askOut.appendChild(h("div", { class: "a none", text: L.askNothing })); return; }
    var aiBox = null;
    if (C.settings.askEndpoint) { aiBox = h("div", { class: "a ai", text: "…" }); el.askOut.appendChild(aiBox); }
    hits.forEach(function (p) {
      var open = EDIT || state.visited[S[p.i].id] || p.i === state.i;
      var snip = h("p"); highlight(snip, p.text, q);
      el.askOut.appendChild(h("div", { class: "a hit" }, [
        h("div", { class: "src", text: L.screen + " " + (p.i + 1) + " · " + p.title }),
        snip,
        open ? h("button", { type: "button", class: "go", text: L.askGo + " ←", onclick: function () { closeDrawers(); go(p.i); } })
             : h("span", { class: "locked", text: L.askLocked + " (" + units[unitOf(p.i)].n + ")" })
      ]));
    });
    if (aiBox) {
      var ctrl = window.AbortController ? new AbortController() : null;
      if (ctrl) setTimeout(function () { ctrl.abort(); }, 15000);
      fetch(C.settings.askEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl && ctrl.signal,
        body: JSON.stringify({ course: C.settings.title, question: q, passages: hits.map(function (p) { return { screen: p.i + 1, title: p.title, text: p.text }; }) }) })
        .then(function (r) { return r.json(); })
        .then(function (d) { aiBox.textContent = d && d.answer ? d.answer : ""; if (!aiBox.textContent) aiBox.remove(); })
        .catch(function () { aiBox.remove(); });
    }
  }

  /* ---------- navigation ---------- */
  function retry() { var qs = scored(); qs.forEach(function (q) { delete state.answers[q.id]; }); go(S.indexOf(qs[0])); }
  function canGoNext() {
    var s = S[state.i];
    if (state.i >= S.length - 1) return false;
    if (EDIT) return true;
    if (!isDone(s)) return false;
    if (s.type === "mcq" && s.scored && state.answers[s.id] == null) return false;
    if (s.type === "activity" && s.requireCompletion && !state.answers[s.id]) return false;
    if (s.type === "result" && score().pct < C.settings.passingScore) return false;
    return true;
  }
  function isDone(s) { return EDIT || !!state.done[s.id] || (s.type === "mcq" && state.answers[s.id] != null); }
  function markDone() {
    var s = S[state.i]; if (!s || state.done[s.id]) return;
    state.done[s.id] = true; save(); updateNav();
  }
  function updateNav() {
    el.app.classList.toggle("first-visit", !isDone(S[state.i]));
    el.prev.disabled = state.i === 0;
    el.next.disabled = !canGoNext();
    el.count.textContent = (state.i + 1) + " / " + S.length;
    buildProgress(); buildMenu();
  }
  function go(i) {
    if (i < 0 || i >= S.length) return;
    if (media) { media.pause(); }
    media = null; onTick = []; pageTimes = []; manualPage = null;
    state.i = i;
    var s = S[i];
    state.visited[s.id] = true;
    if (window.XAPI) XAPI.screen(i, s);
    var r = R[s.type];
    var sec = r ? r(s) : h("section", { class: "screen" }, [h("p", { text: "Unknown screen type: " + s.type })]);
    el.stage.innerHTML = ""; el.stage.appendChild(sec);
    // media for this screen: its video, or its narration
    var src = s.audio || sec._audio;
    cues = captionsFor(src);
    if (sec._video) setMedia(sec._video);
    else if (src) setMedia(new Audio(src));
    else setMedia(null);
    if (!media && s.type !== "mcq") state.done[s.id] = true;   // nothing to play: the screen is open at once
    if (sec._paged) {
      var idx = transcriptIndex(cues);
      pageTimes = sec._groups.map(function (g, k) { if (!k) return 0; var f = findTime(idx, g.heading || ""); return f ? f.t : null; });
      showPage(0);
    }
    fitText(sec);
    if (!EDIT) motion(sec, s);
    if (media && !sec._video && !EDIT) {
      // If the browser blocks autoplay, show the text and wait for the learner to press play.
      media.addEventListener("play", function () { sec.classList.remove("blocked"); });
      media.play().catch(function () { sec.classList.add("blocked"); tick(); });
    }
    buildTranscript(); tick();
    if (i === S.length - 1 && SCORM.connected && SCORM.get("cmi.core.lesson_status") === "incomplete" && !scored().length) SCORM.set("cmi.core.lesson_status", "completed");
    if (i === S.length - 1 && window.XAPI && !scored().length) XAPI.completed();
    updateNav(); save();
    el.hp.classList.add("flash"); clearTimeout(go.t); go.t = setTimeout(function () { el.hp.classList.remove("flash"); }, 1800);
    var h1 = sec.querySelector("h1"); if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
  }

  function exitCourse() {
    if (media) media.pause();
    save(); SCORM.finish();
    el.stage.innerHTML = ""; el.stage.appendChild(h("section", { class: "screen title-screen plain" }, [h("div", { class: "title-block" }, [h("h1", { text: L.exitDone })])]));
  }

  /* ---------- activity completion (former Storyline Web Objects) ---------- */
  function activityDone() {
    var s = S[state.i];
    if (s.type !== "activity" || state.answers[s.id]) return;
    state.answers[s.id] = 1; save(); updateNav();
  }
  window.GetPlayer = function () { return { SetVar: activityDone, GetVar: function () { return null; } }; };
  window.addEventListener("message", function (e) { if (e.data && e.data.action === "stepCompleted") activityDone(); });

  /* ---------- drawers ---------- */
  function closeDrawers() {
    document.querySelectorAll(".drawer").forEach(function (d) { d.classList.remove("open"); d.setAttribute("aria-hidden", "true"); });
    el.shade.classList.remove("on");
    document.querySelectorAll("[data-drawer]").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
  }
  function toggleDrawer(name, btn) {
    var d = el["d_" + name], was = d.classList.contains("open");
    closeDrawers();
    if (was) return;
    d.classList.add("open"); d.setAttribute("aria-hidden", "false"); el.shade.classList.add("on"); btn.setAttribute("aria-pressed", "true");
    if (name === "ask") setTimeout(function () { el.askIn.focus(); }, 250);
  }
  function drawer(name, title, kids) {
    var d = h("aside", { class: "drawer", id: "d-" + name, "aria-label": title, "aria-hidden": "true" }, [
      h("header", null, [h("h2", { text: title }), h("button", { class: "x", type: "button", "aria-label": "إغلاق", text: "✕", onclick: closeDrawers })]),
      h("div", { class: "inner" }, kids)
    ]);
    el["d_" + name] = d; return d;
  }
  function drawerBtn(icon, label, name) {
    var b = iconBtn(icon, label); b.setAttribute("data-drawer", name); b.setAttribute("aria-pressed", "false");
    b.onclick = function () { toggleDrawer(name, b); }; return b;
  }

  /* ---------- edit mode: toolbar + save ---------- */
  var NOTE = {
    passingScore: "Final assessment pass mark (%). Storyline: 60",
    pointsPerQuestion: "Storyline: 10 points per question",
    showFlags: "true = show yellow [TO CONFIRM WITH SME] notes. Set to false before release.",
    language: "\"ar\" = Arabic (right-to-left)",
    requireCompletion: "true = Next stays locked until the activity is finished",
    scored: "true = counts in the final score",
    askEndpoint: "Leave empty. Only IT sets this (AI-ASSISTANT-SPEC.md)"
  };
  function ser(v, ind, key) {
    ind = ind || ""; var pad = ind + "  ";
    if (typeof v === "string") return JSON.stringify(v);
    if (typeof v !== "object" || v === null) return String(v);
    if (Array.isArray(v)) {
      if (!v.length) return "[]";
      return "[\n" + v.map(function (x, i) {
        var c = (key === "screens") ? pad + "/* " + (i + 1) + ". " + (x.menuTitle || x.title || x.id) + " */\n" : "";
        return c + pad + ser(x, pad);
      }).join(key === "screens" ? ",\n\n" : ",\n") + "\n" + ind + "]";
    }
    var keys = Object.keys(v).filter(function (k) { return v[k] !== undefined; });
    return "{\n" + keys.map(function (k, i) {
      var name = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
      return pad + name + ": " + ser(v[k], pad, k) + (i < keys.length - 1 ? "," : "") + (NOTE[k] && typeof v[k] !== "object" ? "   // " + NOTE[k] : "");
    }).join("\n") + "\n" + ind + "}";
  }
  function contentFile() {
    return "/* =====================================================================\n" +
      "   COURSE CONTENT  —  " + C.settings.title + "\n" +
      "   Saved from edit mode (index.html#edit) on " + new Date().toISOString().slice(0, 10) + ".\n" +
      "   Edit the text between the quotes \"...\". Inside text, a quote mark is written as \\\".\n" +
      "   Screen types: title, text, video, activity, mcq, result.\n" +
      "   ===================================================================== */\n\nwindow.COURSE = " + ser(C) + ";\n";
  }
  if (EDIT) window.__contentFile = contentFile;              // used by QA tests
  function saveContent() {
    var text = contentFile();
    function done(msg) { dirty = false; el.saveBtn.classList.remove("pending"); el.saveMsg.textContent = msg || "✓ تم الحفظ"; }
    function download() {
      var a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/javascript" })), download: "course-content.js" });
      document.body.appendChild(a); a.click(); a.remove();
      done("✓ اتنزّل course-content.js في Downloads. انقليه لفولدر content مكان القديم.");
    }
    if (window.showSaveFilePicker) {
      window.showSaveFilePicker({ suggestedName: "course-content.js", types: [{ description: "Course content", accept: { "text/javascript": [".js"] } }] })
        .then(function (fh) { return fh.createWritable(); })
        .then(function (w) { return w.write(text).then(function () { return w.close(); }); })
        .then(function () { done(); }).catch(function (e) { if (e && e.name !== "AbortError") download(); });
    } else download();
  }
  function editBar() {
    el.saveBtn = h("button", { class: "btn", type: "button", text: "💾 حفظ ملف المحتوى", onclick: saveContent });
    el.saveMsg = h("span", { class: "save-msg" });
    var exit = h("button", { class: "btn secondary", type: "button", text: "خروج من التعديل", onclick: function () { location.hash = String(state.i + 1); location.reload(); } });
    window.addEventListener("beforeunload", function (e) { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
    return h("div", { class: "edit-bar" }, [h("b", { text: "✎ وضع التعديل" }), h("span", { text: "اضغطي على أي نص وعدّليه. الإجابة الصحيحة تتغير من الزرار جنب الاختيار." }), el.saveMsg, el.saveBtn, exit]);
  }

  /* ---------- fixed 1920x1080 canvas, scaled to fit ---------- */
  function fitCanvas() {
    var sc = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    el.app.style.transform = "scale(" + sc + ")";
    el.app.style.left = (window.innerWidth - 1920 * sc) / 2 + "px";
    el.app.style.top = (window.innerHeight - 1080 * sc) / 2 + "px";
  }

  /* ---------- start ---------- */
  function start() {
    document.documentElement.lang = C.settings.language;
    document.documentElement.dir = C.settings.language === "ar" ? "rtl" : "ltr";
    document.title = C.settings.title;

    // stage
    el.stage = h("div", { class: "stage-inner" });
    el.prev = h("button", { class: "side prev", type: "button", "aria-label": L.prev, onclick: function () { go(state.i - 1); } }, [ico("prev")]);
    el.next = h("button", { class: "side next", type: "button", "aria-label": L.next, onclick: function () { go(state.i + 1); } }, [ico("next")]);
    el.ccLine = h("div", { class: "cc-line", "aria-hidden": "true" });
    el.hpUnit = h("span"); el.hpPct = h("b"); el.hpSegs = h("div", { class: "segs" });
    el.hp = h("div", { class: "hover-prog", "aria-hidden": "true" }, [h("div", { class: "lab" }, [el.hpUnit, el.hpPct]), el.hpSegs]);
    var stage = h("main", { class: "stage" }, [el.stage, el.prev, el.next, el.ccLine, el.hp]);

    // drawers
    el.mPct = h("span"); el.mBar = h("i"); el.mUnits = h("div");
    el.txList = h("div", { class: "tx" });
    el.askIn = h("input", { type: "text", class: "ask-in", placeholder: L.askPlaceholder, "aria-label": L.ask });
    el.askOut = h("div", { class: "ask-out", "aria-live": "polite" });
    var askForm = h("form", { class: "ask-form", onsubmit: function (e) { e.preventDefault(); ask(el.askIn.value); } },
      [el.askIn, h("button", { class: "btn", type: "submit", text: "اسأل" })]);
    var resList = (C.resources || []).length
      ? h("ul", { class: "res" }, C.resources.map(function (r) { return h("li", null, [h("a", { href: r.file, target: "_blank", rel: "noopener", text: r.title })]); }))
      : h("p", { class: "placeholder", text: "هنا هتظهر الملفات اللي المتعلم يقدر ينزّلها. [محتاجين نحدد المحتوى]" });
    /* G8 (Nadia, 2026-11-04): the help shows the same icons as the player bar, each with what it does */
    function sym(name) { var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS("http://www.w3.org/2000/svg", "use"); u.setAttribute("href", "#i-" + name); s.appendChild(u); return s; }
    var HELP_ICONS = [
      [ico("next"), "السابق والتالي", "للتنقل بين الشاشات. يُفتح زر التالي بعد انتهاء الشاشة في المرة الأولى، ويبقى مفتوحًا بعد ذلك."],
      [replaySvg(), L.replay, "يعيد الشاشة الحالية من بدايتها."],
      [sym("play"), L.play, "يشغّل الشرح الصوتي أو يوقفه مؤقتًا."],
      [h("span", { class: "help-track" }), "شريط الوقت", "يُظهر تقدّم الشاشة، ويمكن التنقل فيه بعد مشاهدة الشاشة كاملة مرة واحدة."],
      [ico("cc"), L.captions, "يُظهر الشرح الصوتي مكتوبًا على الشاشة."],
      [sym("vol"), L.volume, "يكتم الصوت أو يعيده."],
      [ico("home"), L.home, "يعود إلى الشاشة الأولى."],
      [ico("menu"), L.menu, "يعرض الوحدات والدروس ونسبة تقدّمك."],
      [ico("tx"), L.transcript, "يعرض نص الشرح الصوتي للشاشة الحالية."],
      [ico("ask"), L.ask, "يبحث لك في محتوى التدريب."],
      [ico("res"), L.resources, "الملفات المتاحة للتحميل والطباعة."],
      [ico("help"), L.help, "هذه الصفحة."],
      [ico("x"), L.exit, "يغلق التدريب ويحفظ تقدّمك."]
    ];
    var helpBody = h("div", { class: "help" }, [h("div", { class: "help-icons" }, HELP_ICONS.map(function (r) {
      return h("div", { class: "help-row" }, [h("span", { class: "help-ico" }, [r[0]]), h("div", null, [h("b", { text: r[1] }), h("p", { text: r[2] })])]);
    }))].concat((C.help || []).map(function (t) { return h("p", { class: "help-note", text: t }); })));
    var drawers = [
      drawer("menu", L.menu, [h("div", { class: "total" }, [h("div", { class: "row" }, [h("span", { text: L.progress }), el.mPct]), h("div", { class: "pbar" }, [el.mBar])]), el.mUnits]),
      drawer("tx", L.transcript, [el.txList]),
      drawer("ask", L.ask, [h("p", { class: "ask-note", text: L.askNote }), askForm, el.askOut]),
      drawer("res", L.resources, [resList]),
      drawer("help", L.help, [helpBody])
    ];
    el.shade = h("div", { class: "shade", onclick: closeDrawers });

    // bottom bar
    el.playIco = document.createElementNS("http://www.w3.org/2000/svg", "use"); el.playIco.setAttribute("href", "#i-play");
    var playSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); playSvg.appendChild(el.playIco);
    el.play = h("button", { class: "play", type: "button", "aria-label": L.play, onclick: function () { if (media) { manualPage = null; media.paused ? media.play().catch(function () {}) : media.pause(); } } }, [playSvg]);
    el.tCur = h("span", { class: "time", text: "0:00" }); el.tTot = h("span", { class: "time", text: "0:00" });
    el.fill = h("div", { class: "fill" }); el.knob = h("div", { class: "knob" });
    el.track = h("div", { class: "track", role: "slider", tabindex: "0", "aria-label": "الوقت", "aria-valuemin": "0", "aria-valuemax": "100" }, [el.fill, el.knob]);
    el.track.onclick = function (e) {
      if (!media || !media.duration || !isDone(S[state.i])) return;
      var r = el.track.getBoundingClientRect(); manualPage = null;
      media.currentTime = Math.max(0, Math.min(1, (r.right - e.clientX) / r.width)) * media.duration;   // RTL: starts on the right
    };
    el.track.onkeydown = function (e) { if (!media || !isDone(S[state.i])) return; if (e.key === "ArrowLeft") media.currentTime += 5; if (e.key === "ArrowRight") media.currentTime -= 5; };
    var cc = iconBtn("cc", L.captions); cc.setAttribute("aria-pressed", "false");   // captions start off (Nadia, 2026-11-04)
    cc.onclick = function () { ccOn = !ccOn; cc.setAttribute("aria-pressed", String(ccOn)); tick(); };
    el.volIco = document.createElementNS("http://www.w3.org/2000/svg", "use"); el.volIco.setAttribute("href", "#i-vol");
    var volSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); volSvg.appendChild(el.volIco);
    var vol = h("button", { class: "ib", type: "button", "data-tip": L.volume, "aria-label": L.volume, onclick: function () { if (media) media.muted = !media.muted; } }, [volSvg]);
    el.replay = h("button", { class: "ib replay", type: "button", "data-tip": L.replay, "aria-label": L.replay, onclick: function () {
      if (!media) return; manualPage = null; media.currentTime = 0; media.play().catch(function () {});
    } }, [replaySvg()]);
    el.tl = h("div", { class: "tl" }, [el.replay, el.play, el.tCur, el.track, el.tTot, cc, vol]);
    el.count = h("span", { class: "count" });
    var bottom = h("footer", { class: "bottom" }, [
      iconBtn("home", L.home, function () { go(0); }),
      drawerBtn("menu", L.menu, "menu"),
      drawerBtn("tx", L.transcript, "tx"),
      drawerBtn("ask", L.ask, "ask"),
      drawerBtn("res", L.resources, "res"),
      drawerBtn("help", L.help, "help"),
      iconBtn("x", L.exit, exitCourse),
      h("span", { class: "sep" }), el.tl, el.count
    ]);

    el.app = h("div", { class: "app" + (EDIT ? " editing" : "") }, [EDIT ? editBar() : null, stage, el.shade].concat(drawers).concat([bottom]));
    document.body.appendChild(el.app);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawers(); });
    window.addEventListener("resize", fitCanvas); fitCanvas();

    SCORM.init();
    if (window.XAPI) XAPI.init(C.settings.title);
    restore();
    var jump = parseInt((location.hash || "").replace(/^#(edit)?/, ""), 10);   // preview: index.html#7
    if (!SCORM.connected && jump >= 1 && jump <= S.length) state.i = jump - 1;
    go(state.i);
    window.__go = go; window.__ask = search;                                  // used by QA tests
    window.addEventListener("beforeunload", SCORM.finish);
    window.addEventListener("pagehide", SCORM.finish);
    window.addEventListener("pagehide", function () { if (window.XAPI) XAPI.terminated(); });
  }

  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : start();
})();
