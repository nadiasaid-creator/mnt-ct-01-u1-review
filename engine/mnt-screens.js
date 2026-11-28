/* Muntaliq screens (2026-11-27): the approved shared-screen designs the engine had no type for.
   Loaded after drawn.js, before player.js. Designs: 02_storyboard/shared-screens (approved 2026-11-26).
   Screen types / fields (content/course-content.js):
   - mcq "axis": 1..5      the question's skill axis (محور); "test": "pre" | "post" | "<unit id>" groups questions
   - mcq "quiet": true     answer is kept, no right/wrong shown (pre-test, SH-P07)
   - "axis-result"         test "pre": SH-P08 (start point, not counted) · test "post": SH-P12 (pass = settings.passingScore %
                           AND at least settings.minPerAxis right in every axis; sent to SCORM / xAPI), fail path: review + retry
   - "unit-result"         test "<unit>": SH-U14 (n of N right, what to review with its section from the question's "review")
   - "survey"              SH-P15: three questions + «إرسال» (kept in the browser; sent as SCORM cmi.comments when in an LMS)
   - "reflection"          SH-P05: the situation + one question + a writing box (kept in the browser only)
   Also: exit asks first (SH-L04); the practice quiz shows «المحاولة n من 3» (SH-U07). */
(function () {
  var base = window.V2 && V2.install;
  if (!base) return;
  V2.install = function (R, E) {
    base(R, E);
    var h = E.h, C = E.C, S = E.S, st = E.state;
    var AX = ["المحور الأول", "المحور الثاني", "المحور الثالث", "المحور الرابع", "المحور الخامس"];
    var minAxis = C.settings.minPerAxis || 2;

    function qsOf(test) { return S.filter(function (q) { return q.type === "mcq" && q.test === test; }); }
    function right(q) { var a = st.answers[q.id]; return a != null && q.choices[a] && !!q.choices[a].correct; }
    function byAxis(qs) {
      var m = {};
      qs.forEach(function (q) { if (!q.axis) return; var k = q.axis; m[k] = m[k] || { n: 0, ok: 0 }; m[k].n++; if (right(q)) m[k].ok++; });
      return Object.keys(m).sort().map(function (k) { return { axis: +k, name: AX[k - 1] || ("المحور " + k), n: m[k].n, ok: m[k].ok }; });
    }
    function ring(v, max, dark) {
      var p = max ? v / max : 0;
      return h("div", { class: "mnt-ring" + (dark ? " dark" : ""), style: "--p:" + Math.round(p * 100) }, [h("div", { class: "in" }, [
        h("b", { dir: "ltr", text: String(v) }), h("span", { text: "من " + max })])]);
    }
    function band(kind, ringEl, head, sub, tag) {
      return h("div", { class: "mnt-band " + kind + " beat" }, [ringEl, h("div", { class: "tx" }, [h("b", { text: head }), h("span", { text: sub })]),
        tag ? h("span", { class: "mnt-chip", text: tag }) : null]);
    }
    function row(good, name, v, max, extra) {
      var segs = max ? h("span", { class: "segs" }, Array.apply(null, Array(max)).map(function (_, k) { return h("i", { class: k < v ? "on" : "" }); })) : null;
      return h("div", { class: "mnt-row" }, [h("span", { class: "ic " + (good ? "good" : ""), text: good ? "✓" : "؟" }), h("b", { text: name }),
        extra ? h("span", { class: "ex", text: extra }) : null, segs, max ? h("span", { class: "num", text: v + " من " + max }) : null]);
    }
    function col(kind, title, kids) { return h("div", { class: "mnt-col " + kind + " beat" }, [h("div", { class: "mnt-kick", text: title })].concat(kids)); }
    function page(s, kids) { return E.shell({ look: "white", eyebrow: s.eyebrow, title: s.title, id: s.id }, [h("div", { class: "v2 v2-pad mnt-res" }, kids)]); }
    function btn(text, cls, fn) { return h("button", { class: "btn v2-btn " + (cls || ""), type: "button", text: text, onclick: fn }); }

    /* SH-P08 / SH-P12 */
    R["axis-result"] = function (s) {
      var qs = qsOf(s.test), ok = qs.filter(right).length, ax = byAxis(qs);
      if (s.test === "pre") {
        var strong = ax.filter(function (a) { return a.ok === a.n; }), focus = ax.filter(function (a) { return a.ok < a.n; });
        return page(s, [
          band("navy", ring(ok, qs.length, true), "أجبت إجابة صحيحة عن " + ok + " أسئلة من " + qs.length,
            "هذه النتيجة تصف نقطة البداية ولا تحكم عليك، وتساعدك على معرفة ما ستركز عليه.", "لا تُحتسب"),
          h("div", { class: "mnt-cols" }, [
            col("tint", "نقاط قوتك", strong.length ? strong.map(function (a) { return row(true, a.name, a.ok, a.n); }) : [h("p", { class: "mnt-empty", text: "ستظهر هنا المحاور التي أجبت عن أسئلتها كلها." })]),
            col("paper", "ستركز عليها في الوحدات", focus.map(function (a) { return row(false, a.name, a.ok, a.n); }))])]);
      }
      var pm = C.settings.passingScore || 80, pct = qs.length ? Math.round(100 * ok / qs.length) : 0;
      var weak = ax.filter(function (a) { return a.ok < minAxis; }), pass = pct >= pm && !weak.length;
      if (window.SCORM && SCORM.connected) {
        SCORM.set("cmi.core.score.min", "0"); SCORM.set("cmi.core.score.max", "100"); SCORM.set("cmi.core.score.raw", String(pct));
        SCORM.set("cmi.core.lesson_status", pass ? "passed" : "failed"); SCORM.commit();
      }
      if (window.XAPI) XAPI.result(pass, pct);
      var need = Math.ceil(qs.length * pm / 100);
      var rule = "النجاح: " + need + " من " + qs.length + "، وسؤالان صحيحان على الأقل في كل محور";
      var axisRows = ax.map(function (a) { return row(a.ok >= minAxis, a.name, a.ok, a.n); });
      var next = pass
        ? col("paper", "خطوتك التالية", [h("p", { class: "mnt-p", text: s.nextText || "طبّق ما تعلمته خلال 4 أسابيع بالقوالب المرفقة." }),
            btn("خطة التطبيق", "", function () { E.go(S.indexOf(s) + 1); })])
        : col("paper", "راجعها قبل أن تعيد", weak.map(function (a) { return row(false, a.name, a.ok, a.n); }).concat([
            btn("أعد الاختبار", "", function () { qs.forEach(function (q) { delete st.answers[q.id]; }); E.save(); E.go(S.indexOf(qs[0])); })]));
      return page(s, [
        band(pass ? "acc" : "navy", ring(ok, qs.length, true), pass ? (s.passText || "أحسنت، نجحت في الاختبار") : (s.failText || "اقتربت، راجع هذه المحاور"),
          rule + (pass ? " — وقد حققت الشرطين." : "."), pass ? "ناجح" : "لم تنجح بعد"),
        h("div", { class: "mnt-cols wide" }, [col("tint", "نتيجتك في كل محور", [h("div", { class: "mnt-grid2" }, axisRows)]), next])]);
    };

    /* SH-U14 */
    R["unit-result"] = function (s) {
      var qs = qsOf(s.test), good = qs.filter(right), bad = qs.filter(function (q) { return !right(q); });
      var num = function (q) { return "السؤال " + (qs.indexOf(q) + 1); };
      return page(s, [
        band("navy", ring(good.length, qs.length, true), "أجبت إجابة صحيحة عن " + good.length + " أسئلة من " + qs.length,
          bad.length ? "راجع ما أخطأت فيه قبل أن تنتقل، أو تابع." : "فهم جيد للوحدة. تابع إلى الوحدة التالية.", "لا يُحتسب"),
        h("div", { class: "mnt-cols" }, [
          col("tint", "أجبت عنها صحيحًا", [h("div", { class: "mnt-grid2" }, good.map(function (q) { return row(true, num(q), 0, 0, "صحيح"); }))]),
          col("paper", "راجعها قبل أن تنتقل", bad.length ? bad.map(function (q) { return row(false, num(q), 0, 0, q.review || ""); })
            : [h("p", { class: "mnt-empty", text: "لا شيء للمراجعة." })])])]);
    };

    /* SH-P15 */
    R.survey = function (s) {
      var key = "mnt-survey-" + (C.settings.title || ""), saved = {};
      try { saved = JSON.parse(localStorage.getItem(key) || "{}"); } catch (e) {}
      var boxes = (s.questions || []).map(function (q, k) {
        var t = h("textarea", { class: "mnt-box", rows: "3", placeholder: "اكتب هنا…", "aria-label": q }); t.value = saved[k] || "";
        return { q: q, t: t, el: h("label", { class: "mnt-q beat" }, [h("b", { text: q }), t]) };
      });
      var note = h("p", { class: "mnt-note", role: "status" });
      var send = btn("إرسال", "", function () {
        var out = {}, txt = boxes.map(function (b, k) { out[k] = b.t.value.trim(); return b.q + " " + out[k]; }).join(" | ");
        try { localStorage.setItem(key, JSON.stringify(out)); } catch (e) {}
        if (window.SCORM && SCORM.connected) { SCORM.set("cmi.comments", txt.slice(0, 4000)); SCORM.commit(); }
        note.textContent = "شكرًا لك، وصلنا رأيك.";
      });
      return page(s, [h("div", { class: "mnt-survey" }, boxes.map(function (b) { return b.el; }).concat([h("div", { class: "mnt-foot" }, [send, note])]))]);
    };

    /* SH-P05 */
    R.reflection = function (s) {
      var key = "mnt-reflect-" + s.id, t = h("textarea", { class: "mnt-box", rows: "4", placeholder: "اكتب رأيك هنا…", "aria-label": s.question || "رأيك" });
      try { t.value = localStorage.getItem(key) || ""; } catch (e) {}
      t.oninput = function () { try { localStorage.setItem(key, t.value); } catch (e) {} };
      return page(s, [h("div", { class: "mnt-reflect" }, [
        h("div", { class: "mnt-situ beat" }, [h("div", { class: "mnt-kick", text: "الموقف" }), h("p", { text: s.situation || "" })]),
        h("label", { class: "mnt-q beat" }, [h("b", { text: s.question || "" }), t]),
        h("p", { class: "mnt-note", text: "ما تكتبه يبقى على جهازك فقط، ولا يُرسل." })])]);
    };

    /* quiet questions (pre-test): the answer is kept, nothing right/wrong is shown */
    var mcq0 = R.mcq;
    R.mcq = function (s) { var sec = mcq0(s); if (s.quiet) sec.classList.add("mnt-quiet"); return sec; };
  };

  /* SH-L04: exit asks first */
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button");
    if (!b || b.dataset.mntOk) return;
    var lab = (b.getAttribute("aria-label") || b.title || "").trim();
    if (lab !== "خروج" && !b.classList.contains("v2-end")) return;   // the bar's exit and the end screen's «إنهاء»
    e.preventDefault(); e.stopPropagation();
    var app = document.querySelector(".app") || document.body;
    var box = document.createElement("div"); box.className = "mnt-exit"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    box.innerHTML = '<div class="card"><b>هل تريد الخروج؟</b><p>سيُحفظ تقدمك، وتكمل من هذه الشاشة.</p><div class="row">' +
      '<button type="button" class="btn v2-btn yes">خروج</button><button type="button" class="btn v2-btn ghost no">البقاء</button></div></div>';
    box.querySelector(".no").onclick = function () { box.remove(); b.focus(); };
    box.querySelector(".yes").onclick = function () { box.remove(); b.dataset.mntOk = "1"; b.click(); delete b.dataset.mntOk; };
    app.appendChild(box); box.querySelector(".no").focus();
  }, true);

  /* SH-U07: the practice quiz says which attempt this is (hint after 2, answer after 3: drawn.js) */
  new MutationObserver(function () {
    document.querySelectorAll(".dw-quiz .v2-fb.no").forEach(function (fb) {
      if (fb.querySelector(".mnt-try")) return;   // the quiz rewrites the strip on every try
      var item = fb.closest(".dw-item"), n = item ? item.querySelectorAll(".v2-tile4.no").length : 1;
      var tag = document.createElement("span"); tag.className = "mnt-try"; tag.textContent = "المحاولة " + Math.min(n, 3) + " من 3";
      fb.appendChild(tag);
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
