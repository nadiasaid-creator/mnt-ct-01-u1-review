/* Course template v2 screens (Nadia's approved design, 22 Oct 2026).
   Adds screen types and restyles video, mcq, activity, result and title.
   Every screen still uses the template frame (shell), the narration timing (.beat) and edit mode (bind).

   New types (see COURSE-BUILD-SPEC-v2.md for the fields):
     visual · cards · steps · compare · rule            content layouts 1–5
     howto · objectives · contents · final-intro · summary · next-steps   course screens
   Restyled: video (full screen), mcq (practice = 2x2 tiles, scored = progress bar),
             activity (system window + task bar), result (score ring), title (background "thanks"). */
(function () {
  var NS = "http://www.w3.org/2000/svg";
  var P = {   /* outline icons, Icons8 iOS-outlined spirit (to swap for the Icons8 files) */
    home: "M3 11l9-7 9 7|M5 10v10h14V10", menu: "M4 6h16M4 12h16M4 18h16", doc: "M6 3h9l4 4v14H6z|M9 11h7M9 15h7",
    ask: "M4 5h16v11H9l-5 4z|M10 9.5a2 2 0 1 1 2.5 1.9V12", folder: "M3 6h7l2 2h9v11H3z",
    help: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z|M9.5 9.5a2.5 2.5 0 1 1 3.2 2.4c-.5.2-.7.6-.7 1.1V14|M12 17h.01", exit: "M6 6l12 12M18 6L6 18",
    user: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z|M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1",
    plane: "M10.5 13.5L3 11l1.5-1.5 8 1 4-4.5a2 2 0 0 1 3 3l-4.5 4 1 8L14.5 22 12 14.5",
    phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
    tag: "M3 12V4h8l10 10-8 8z|M7.5 7a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z", ticket: "M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 0 0-4V4H3z|M14 4v12",
    list: "M9 6h11M9 12h11M9 18h11|M4 6h.01M4 12h.01M4 18h.01", eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z|M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    repeat: "M17 2l4 4-4 4|M3 11V9a3 3 0 0 1 3-3h15|M7 22l-4-4 4-4|M21 13v2a3 3 0 0 1-3 3H3",
    team: "M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z|M2.5 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1|M16 4.5a3.5 3.5 0 0 1 0 7M18 14a5 5 0 0 1 3.5 5v1",
    download: "M12 4v11M7 10l5 5 5-5|M4 20h16", search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4", check: "M5 12.5l4.5 4.5L19 7.5",
    warn: "M12 3l10 18H2z|M12 10v5|M12 18h.01", next: "M15 5l-7 7 7 7", play: "M7 4l13 8-13 8z"
  };
  /* spec "icons": "library" (2026-11-22): the library PNG in colour c (default white: icons sit on dark circles); otherwise drawn */
  function icon(name, sw, c) {
    var src = window.libIcon && libIcon(name, c || "white");
    if (!src) return draw(name, sw);
    var i = document.createElement("img"); i.className = "lib-ic"; i.src = src; i.alt = ""; i.setAttribute("aria-hidden", "true");
    return i;
  }
  function draw(name, sw) {
    var s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", sw || 1.6);
    s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round");
    String(P[name] || P.doc).split("|").forEach(function (d) { var p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.appendChild(p); });
    if (name === "play") s.firstChild.setAttribute("fill", "currentColor");
    return s;
  }
  var ORD = ["الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة"];
  var BAR = [["home", "الرئيسية", "العودة لأول التدريب"], ["menu", "القائمة", "الوحدات وتقدّمك فيها"], ["doc", "النص", "كل ما يقوله الصوت مكتوبًا"],
             ["ask", "اسأل عن الكورس", "ابحث في الشرح"], ["folder", "الموارد", "الـ Job Aid والملفات"], ["help", "المساعدة", "طريقة الاستخدام"], ["exit", "الخروج", "يحفظ مكانك ويخرج"]];

  window.V2 = { icon: icon, install: function (R, E) {
    var h = E.h, bind = E.bind, flag = E.flag, shell = E.shell, C = E.C, S = E.S;
    function T(tag, cls, text, obj, key) { var n = h(tag, { class: cls, text: text }); return obj ? bind(n, obj, key) : n; }
    /* icon "lib:<name>" = the studio library icon (white PNG, copied into media/img by the build) instead of the code-drawn one */
    /* library mode: white on the dark / aqua circles, aqua on the aqua-tint rule circles (v2-fic), teal on the warning circle */
    var CIRC_C = { "v2-fic": "aqua", "v2-warn": "teal" };
    function circle(name, cls) {
      cls = cls || "v2-circ";
      var lib = window.libIcon && libIcon(name, "white");
      return h("span", { class: cls }, [!lib && /^lib:/.test(name) ? h("img", { src: "media/img/icon_" + name.slice(4) + "_white.png", alt: "" }) : icon(name, null, CIRC_C[cls])]);
    }

    /* Approved 2026-11-22: 8 more screen looks. Called by the player's shell() for every screen; does nothing
       for band, white, dark and split. Only the content area changes; header, logo, progress and player bar stay as they are.
       Picture: image (path in the course) | art (library illustration, media/img/ill_<art>.svg) | photo (theme/img/photo-<name>.jpg).
       big = one huge number or word (hero, magazine, diagonal, dark-accent). */
    var LOOKS = { "photo-bg": 1, "side-illus": 1, hero: 1, tint: 1, sheet: 1, diagonal: 1, magazine: 1, "dark-accent": 1 };
    window.V2.look = function (sec, s, look) {
      if (!LOOKS[look]) return;
      var pic = s.image || (s.art ? "media/img/ill_" + s.art + (C.settings.artExt || ".svg") : s.photo ? "theme/img/photo-" + s.photo + ".jpg" : "");
      var bd = sec.querySelector(".slide-body");
      sec.classList.add("lk");
      if (pic) sec.style.setProperty("--pic", "url(\"" + new URL(pic, location.href).href + "\")");   // absolute: a url() in a custom property resolves against the stylesheet
      if (s.big) bd.insertBefore(T("div", "lk-big beat", s.big, s, "big"), bd.firstChild);
      if (pic && /^(photo-bg|side-illus|sheet|diagonal|magazine)$/.test(look)) bd.insertBefore(h("div", { class: "lk-pic" + (s.art ? " art" : ""), "aria-hidden": "true" }), bd.firstChild);
    };
    function chips(list) { return h("span", { class: "v2-chips" }, (list || []).map(function (c) { return h("span", { class: "v2-chip", dir: "ltr", text: c }); })); }
    function intro(s) { return s.intro ? T("p", "v2-lead beat", s.intro, s, "intro") : null; }
    function outro(s) { return s.outro ? T("p", "v2-outro beat", s.outro, s, "outro") : null; }
    function body(s, kids, cls) { return shell(s, [h("div", { class: "v2 " + (cls || "") }, kids.concat((s.flags || []).map(flag)))]); }

    /* 1. text + big visual tiles */
    R.visual = function (s) {
      var pts = (s.points || []).map(function (p) {
        return h("div", { class: "v2-krow beat" }, [h("span", { class: "v2-kn", dir: "ltr", text: p.big || "" }),
          h("span", null, [T("b", "", p.label || "", p, "label"), h("br"), T("span", "", p.text || "", p, "text")])]);
      });
      var tiles = h("div", { class: "v2-tiles" }, (s.tiles || []).map(function (t, k) {
        return h("div", { class: "v2-tile t" + (k % 3) + " beat" }, [T("span", "big", t.big, t, "big"), T("span", "small", t.small || "", t, "small")]);
      }));
      /* no tiles + art / photo / image on a look without its own picture slot: the picture fills the tiles column (2026-11-22) */
      var pic = s.image || (s.art ? "media/img/ill_" + s.art + (C.settings.artExt || ".svg") : s.photo ? "theme/img/photo-" + s.photo + ".jpg" : "");
      if (pic && !(s.tiles || []).length && !/^(photo-bg|side-illus|sheet|diagonal|magazine|split)$/.test(s.look || ""))
        tiles = h("div", { class: "v2-vpic beat" + (s.art ? " art" : "") }, [h("img", { src: pic, alt: "" })]);
      return body(s, [h("div", { class: "v2-visual" }, [h("div", null, [intro(s)].concat(pts).concat([outro(s)])), tiles])], "v2-pad");
    };

    /* 2. cards with circles on their top edge */
    R.cards = function (s) {
      var row = h("div", { class: "v2-cards n" + (s.cards || []).length }, (s.cards || []).map(function (c) {
        return h("div", { class: "v2-card beat" }, [circle(c.icon || "doc", "v2-ecirc"), T("b", "", c.label, c, "label"),
          c.tag ? h("span", { class: "v2-chip big", dir: "ltr", text: c.tag }) : null, c.text ? T("span", "v2-ctext", c.text, c, "text") : null]);
      }));
      return body(s, [intro(s), row, outro(s)], "v2-pad");
    };

    /* 3. steps as chevrons, with optional phases underneath */
    R.steps = function (s) {
      var steps = s.steps || [];
      var row = h("div", { class: "v2-chevs" }, steps.map(function (st, k) {
        return h("div", { class: "v2-chev c" + (st.tone || Math.min(2, Math.floor(k / Math.max(1, Math.ceil(steps.length / 3))))) + " beat" }, [
          h("span", { class: "cn", text: String(k + 1) }), h("span", { class: "code", dir: "ltr", text: st.code || "" }), T("span", "lab", st.label || "", st, "label")]);
      }));
      var ph = (s.phases || []).length ? h("div", { class: "v2-phases" }, s.phases.map(function (p, k) {
        return T("span", "ph p" + (k % 3) + " beat", p.text, p, "text");
      })) : null;
      if (ph) [].forEach.call(ph.children, function (n, k) { n.style.flex = s.phases[k].span || 1; });
      return body(s, [intro(s), row, ph, outro(s)], "v2-pad");
    };

    /* 4. comparison: two sides, from -> to */
    R.compare = function (s) {
      var sides = (s.sides || []).slice(0, 2).map(function (x, k) {
        return h("div", { class: "v2-side s" + k + " beat" }, [
          h("div", { class: "t" }, [T("b", "", x.title, x, "title"), x.en ? h("span", { class: "en", dir: "ltr", text: " (" + x.en + ")" }) : null]),
          x.sub ? T("div", "sub", x.sub, x, "sub") : null,
          h("div", { class: "ft" }, [T("span", "from", x.from || "", x, "from"), h("span", { class: "arr" }, [icon("next", 2.4)]), T("span", "to", x.to || "", x, "to")])]);
      });
      return body(s, [intro(s), h("div", { class: "v2-compare" }, sides.concat([h("span", { class: "vs", text: s.vs || "VS" })]))], "v2-pad");
    };

    /* 5. one key rule, big, with a warning circle */
    R.rule = function (s) {
      if (!s.look) s.look = "split";
      return body(s, [h("div", { class: "v2-rule" }, [circle(s.icon || "warn", "v2-warn"), T("div", "v2-rule-text beat", s.rule, s, "rule"), outro(s)])]);
    };

    /* CS-01 how to use: the bottom bar, enlarged, with callouts */
    R.howto = function (s) {
      if (!s.look) s.look = "dark";
      var bar = h("div", { class: "v2-howbar beat" }, BAR.map(function (b, k) {
        return h("div", { class: "v2-howbtn " + (k % 2 ? "dn" : "up") }, [
          h("div", { class: "cap" }, [h("b", { text: b[1] }), h("span", { text: b[2] })]), h("i", { class: "ln" }),
          h("span", { class: "box" }, [draw(b[0]), h("b", { class: "nb", text: String(k + 1) })])]);
      }));
      return body(s, [intro(s), bar, outro(s)], "v2-pad v2-how");
    };

    /* CS-02 objectives: columns with numbered circles */
    R.objectives = function (s) {
      if (!s.look) s.look = "white";
      var cols = h("div", { class: "v2-ocols n" + (s.items || []).length }, (s.items || []).map(function (it, k) {
        return h("div", { class: "v2-ocol beat" }, [h("span", { class: "v2-ocirc", text: E.pad2(k + 1) }), T("b", "v2-verb", it.verb || "", it, "verb"),
          T("span", "txt", it.text || "", it, "text"), chips(it.tags)]);
      }));
      return body(s, [intro(s), cols], "v2-pad");
    };

    /* CS-03 contents: a staircase, one step per unit; the current unit is marked */
    R.contents = function (s) {
      if (!s.look) s.look = "white";
      var list = s.units || E.units().slice(1).map(function (u) { return { name: u.n }; });
      var me = E.S.indexOf(s), cur = s.current != null ? s.current : Math.max(0, E.unitOf(me + 1) - 1);
      var steps = h("div", { class: "v2-stairs" }, list.map(function (u, k) {
        var st = k < cur ? "done" : k === cur ? "now" : "next";
        var n = h("div", { class: "v2-stair " + st + " beat", style: "height:" + (260 + k * Math.min(95, 380 / Math.max(1, list.length - 1))) + "px" }, [
          st === "now" ? h("span", { class: "here", text: "أنت هنا" }) : null,
          h("span", { class: "no", text: st === "done" ? "✓" : E.pad2(k + 1) }), T("b", "", u.name, u, "name"),
          u.en ? h("span", { class: "en", dir: "ltr", text: "(" + u.en + ")" }) : null, u.note ? T("span", "note", u.note, u, "note") : null]);
        n.style.setProperty("--k", k); return n;
      }));
      return body(s, [intro(s), steps], "v2-pad v2-col");
    };

    /* CS-04 before the final: pass mark ring + rules + start button */
    R["final-intro"] = function (s) {
      if (!s.look) s.look = "dark";
      var pm = C.settings.passingScore || 70, n = E.scored().length;
      var rules = [{ icon: "list", title: n + " سؤالًا", text: s.from || "" }].concat(s.rules || []).map(function (r) {
        return h("div", { class: "v2-frule beat" }, [circle(r.icon || "list", "v2-fic"), h("span", null, [T("b", "", r.title, r, "title"), T("span", "", r.text || "", r, "text")])]);
      });
      var start = h("button", { class: "btn v2-btn", type: "button", text: s.start || "ابدأ التقييم", onclick: function () { E.go(E.S.indexOf(s) + 1); } });
      var ring = h("div", { class: "v2-ring beat", style: "--p:" + pm }, [h("div", { class: "in" }, [h("b", { dir: "ltr", text: pm + "%" }), h("span", { text: "درجة النجاح" })])]);
      return body(s, [h("div", { class: "v2-final" }, [h("div", null, [intro(s)].concat(rules).concat([start])), ring])], "v2-pad");
    };

    /* CS-06 summary: "you can now" cards; items can come from the objectives screen (from: its id) */
    R.summary = function (s) {
      if (!s.look) s.look = "dark";
      var src = s.from ? (E.S.filter(function (x) { return x.id === s.from; })[0] || {}) : s;
      var items = s.items || src.items || [];
      var row = h("div", { class: "v2-sums n" + items.length }, items.map(function (it) {
        return h("div", { class: "v2-sum beat" }, [circle("check", "v2-tick"), h("b", { class: "v2-verb", text: it.verb || "" }), h("span", { class: "txt", text: it.text || "" }), chips(it.tags)]);
      }));
      return body(s, [intro(s), row], "v2-pad");
    };

    /* CS-07 next steps: photo cards with an icon circle on the photo edge */
    R["next-steps"] = function (s) {
      var row = h("div", { class: "v2-next" }, (s.cards || []).map(function (c) {
        return h("div", { class: "v2-ncard beat" }, [h("div", { class: "ph", style: "background-image:url(" + (c.image || "theme/img/photo-" + (c.photo || "notes") + ".jpg") + ")" }),
          h("div", { class: "bd" }, [circle(c.icon || "doc", "v2-ncirc"), T("b", "", c.title, c, "title"), T("span", "", c.text || "", c, "text"),
            c.button ? h("a", { class: "btn v2-btn", href: c.file || "#", target: "_blank", rel: "noopener", text: c.button }) : null])]);
      }));
      return body(s, [row], "v2-pad");
    };

    /* title: background "thanks" = office photo with the dark-teal -> coral overlay, a lead line and an end button */
    var title0 = R.title;
    R.title = function (s) {
      var sec = title0(s);
      if (s.lead) sec.querySelector(".title-block").appendChild(T("p", "lead", s.lead, s, "lead"));
      if (s.button) sec.appendChild(h("button", { class: "btn v2-btn v2-end", type: "button", text: s.button, onclick: E.exit }));
      return sec;
    };

    /* video A: the video is the screen; the title fades out when it plays */
    var video0 = R.video;
    R.video = function (s) {
      var sec = video0(s), v = sec._video;
      sec.className = "screen v2-video";
      sec.innerHTML = "";
      var over = h("div", { class: "v2-vover" }, [h("div", { class: "v2-vtitle" }, [s.eyebrow ? T("div", "eb", s.eyebrow, s, "eyebrow") : null, T("h1", "", s.title, s, "title"),
        s.lead ? T("p", "", s.lead, s, "lead") : null]), h("div", { class: "logo white", role: "img", "aria-label": ((window.BRAND && BRAND.name) || "") })]);
      var play = h("button", { class: "v2-vplay", type: "button", "aria-label": "تشغيل" }, [icon("play")]);
      if (s.poster) v.setAttribute("poster", s.poster);
      sec.appendChild(h("div", { class: "v2-vwrap" }, [v])); sec.appendChild(over); sec.appendChild(play);
      play.onclick = function () { v.play(); };
      v.addEventListener("play", function () { sec.classList.add("playing"); });
      v.addEventListener("pause", function () { sec.classList.remove("playing"); });
      sec._video = v;
      return sec;
    };

    /* mcq: practice = dark, 2x2 tiles, feedback strip with "explain"; scored = dark, progress bar, no right/wrong */
    R.mcq = function (s) {
      var st = E.state, chosen = st.answers[s.id], locked = chosen != null, final = !!s.scored;
      var qs = E.scored(), qn = qs.indexOf(s);
      var sv = { look: s.look || "dark", eyebrow: s.eyebrow || (final ? "التقييم النهائي" : ""), title: final ? "السؤال " + (qn + 1) + " من " + qs.length : (s.title || "اختبر فهمك"), id: s.id };
      var tiles = h("div", { class: "v2-tiles4" + (final ? " list" : "") });
      var fb = h("div", { class: "v2-fb", hidden: "" });
      var submit = h("button", { class: "btn v2-btn", type: "button", text: final ? "تأكيد الإجابة" : (E.L.submit || "تأكيد") });
      var btns = s.choices.map(function (c, k) {
        var b = h(E.EDIT ? "div" : "button", { class: "v2-tile4", type: "button", role: "radio", "aria-checked": "false" },
          [h("span", { class: "l", text: (C.settings.choiceLetters || "ABCD").charAt(k) }), bind(h("span", { text: c.text }), c, "text")]);
        b.onclick = function () { if (!locked) { chosen = k; paint(); } };
        tiles.appendChild(b); return b;
      });
      function paint() {
        btns.forEach(function (b, k) {
          b.setAttribute("aria-checked", String(k === chosen)); b.disabled = locked;
          b.classList.toggle("picked", k === chosen && (final || !locked));
          if (locked && !final) { b.classList.toggle("ok", !!s.choices[k].correct); b.classList.toggle("no", k === chosen && !s.choices[k].correct); }
        });
        submit.disabled = locked || chosen == null; submit.hidden = locked || E.EDIT;
        if (locked && !final) {
          var right = s.choices[chosen] && s.choices[chosen].correct;
          fb.hidden = false; fb.className = "v2-fb " + (right ? "ok" : "no"); fb.innerHTML = "";
          fb.appendChild(h("b", { text: right ? (E.L.right || "إجابة صحيحة") : (E.L.wrong || "ليست الإجابة الصحيحة") }));
          if (s.explain) fb.appendChild(h("span", { text: s.explain }));
        }
      }
      submit.onclick = function () { if (chosen == null) return; locked = true; st.answers[s.id] = chosen; paint(); E.save(); E.updateNav(); if (window.XAPI) XAPI.answered(s, s.choices[chosen] && s.choices[chosen].correct); };
      paint();
      var stem = h("div", { class: "v2-stem" }, s.stem.map(function (p, k) { return bind(h("p", { text: p }), s.stem, k); }));
      var kids = [];
      if (final) kids.push(h("div", { class: "v2-segs" }, qs.map(function (q, k) { return h("i", { class: k < qn ? "done" : k === qn ? "now" : "" }); })));
      if (final) kids.push(h("div", { class: "v2-qgrid" }, [h("div", null, [stem, h("p", { class: "v2-note", text: "اختر إجابة واحدة، ثم اضغط \"تأكيد الإجابة\". لن تظهر الإجابة الصحيحة الآن." }), submit]), tiles]));
      else kids.push(stem, tiles, h("div", { class: "v2-qfoot" }, [fb, submit]));
      if (s.flag) kids.push(flag(s.flag));
      return shell(sv, [h("div", { class: "v2 v2-pad v2-q" + (final ? " final" : "") }, kids)]);
    };

    /* activity C: system window in the middle, task bar at the bottom. The activity can update the task
       with postMessage({action:"task", text, step, total}); "hint"/"solve" are sent to the activity. */
    R.activity = function (s) {
      var frame = h("iframe", { class: "v2-sysframe", src: s.src, title: s.title, allow: "fullscreen" });
      var dots = h("span", { class: "v2-dots" });
      var kick = h("span", { class: "k", text: "جرّب الآن بنفسك" }), text = T("b", "", s.task || s.intro || "", s, "task");
      function setDots(step, total) { dots.innerHTML = ""; for (var k = 0; k < (total || 0); k++) dots.appendChild(h("i", { class: k < step ? "done" : k === step ? "now" : "" })); kick.textContent = "جرّب الآن بنفسك" + (total ? " · الخطوة " + (step + 1) + " من " + total : ""); }
      setDots(0, s.steps || 0);
      function send(a) { try { frame.contentWindow.postMessage({ action: a }, "*"); } catch (e) {} }
      var bar = h("div", { class: "v2-task" }, [h("span", { class: "tx" }, [kick, text]), dots,
        h("span", { class: "bt" }, [h("button", { class: "btn v2-btn ghost", type: "button", text: "تلميح", onclick: function () { send("hint"); } }),
          h("button", { class: "btn v2-btn", type: "button", text: "أرني الحل", onclick: function () { send("solve"); } })])]);
      var win = h("div", { class: "v2-syswin" }, [h("div", { class: "v2-sysbar" }, [h("i"), h("i"), h("i"), h("span", { dir: "ltr", text: s.system || "" })]), frame]);
      var sec = h("section", { class: "screen look-dark v2-sim" }, [win, bar]);
      window.__v2task = function (d) { if (d.text) text.textContent = d.text; if (d.total != null) setDots(d.step || 0, d.total); };
      return sec;
    };
    window.addEventListener("message", function (e) { if (e.data && e.data.action === "task" && window.__v2task) window.__v2task(e.data); });

    /* result: score ring, pass in light teal, fail in coral */
    R.result = function (s) {
      var r = E.score(), pm = C.settings.passingScore, pass = r.pct >= pm;
      if (window.SCORM && SCORM.connected) {
        SCORM.set("cmi.core.score.min", "0"); SCORM.set("cmi.core.score.max", "100"); SCORM.set("cmi.core.score.raw", String(r.pct));
        SCORM.set("cmi.core.lesson_status", pass ? "passed" : "failed"); SCORM.commit();
      }
      if (window.XAPI) XAPI.result(pass, r.pct);
      var ring = h("div", { class: "v2-ring score " + (pass ? "pass" : "fail"), style: "--p:" + r.pct + ";--m:" + pm }, [h("i", { class: "mark" }),
        h("div", { class: "in" }, [h("b", { dir: "ltr", text: r.pct + "%" }), h("span", { text: "درجتك · النجاح من " + pm + "%" })])]);
      var msg = h("div", { class: "v2-res" }, [h("div", { class: "big " + (pass ? "pass" : "fail"), text: pass ? s.passText : s.failText }),
        pass ? null : h("button", { class: "btn v2-btn fail", type: "button", text: E.L.retry, onclick: function () { var qs = E.scored(); qs.forEach(function (q) { delete E.state.answers[q.id]; }); E.go(E.S.indexOf(qs[0])); } })]);
      var sec = shell({ look: s.look || "white", eyebrow: s.eyebrow || "التقييم النهائي", title: s.title, id: s.id }, [h("div", { class: "v2 v2-pad v2-result" }, [ring, msg])]);
      sec._audio = pass ? s.passAudio : s.failAudio;
      return sec;
    };
  } };
})();
