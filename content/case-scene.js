/* MNT-CT-01 U1 · S24 case scene (course content, not engine). Loaded after engine/drawn.js.
   1. The ten line clips play in order on one screen as ONE time line for the player: the screen's audio name
      (CASE.audio, no such file) gives an audio element that plays the clips one after the other; currentTime / duration /
      ended are the scene's own, so the player's time line, seek, replay, captions, Next lock (G2) and the drawing's beats
      work unchanged. Clips are never cut or joined.
   2. The student who speaks steps forward a little and the others dim (data-spk on the drawing; style in course-unit.css).
   CASE is written by build_course_U1.py: { audio, total, clips: [{ src, at, dur, speaker }] }. */
(function () {
  var CASE = {"audio": "media/U1-S24.mp3", "total": 51.96, "clips": [{"src": "media/U1-S24-L01.mp3", "at": 0.0, "dur": 7.39, "speaker": "narrator"}, {"src": "media/U1-S24-L02.mp3", "at": 7.39, "dur": 4.49, "speaker": "s1"}, {"src": "media/U1-S24-L03.mp3", "at": 11.88, "dur": 4.62, "speaker": "narrator"}, {"src": "media/U1-S24-L04.mp3", "at": 16.5, "dur": 6.9, "speaker": "s3"}, {"src": "media/U1-S24-L05.mp3", "at": 23.4, "dur": 3.24, "speaker": "narrator"}, {"src": "media/U1-S24-L06.mp3", "at": 26.64, "dur": 7.03, "speaker": "s2"}, {"src": "media/U1-S24-L07.mp3", "at": 33.67, "dur": 1.57, "speaker": "narrator"}, {"src": "media/U1-S24-L08.mp3", "at": 35.24, "dur": 3.84, "speaker": "s3"}, {"src": "media/U1-S24-L09.mp3", "at": 39.08, "dur": 4.34, "speaker": "s1"}, {"src": "media/U1-S24-L10.mp3", "at": 43.42, "dur": 8.54, "speaker": "narrator"}]};
  if (!CASE) return;
  var P = HTMLMediaElement.prototype, D = function (k) { return Object.getOwnPropertyDescriptor(P, k); };
  var dSrc = D("src"), dT = D("currentTime"), dEnd = D("ended"), last = CASE.clips.length - 1;
  var Prev = window.Audio, scene = null;

  function clipAt(t) { var i = 0; CASE.clips.forEach(function (c, k) { if (t >= c.at) i = k; }); return i; }

  window.Audio = function (src) {
    if (String(src).indexOf(CASE.audio) < 0) return new Prev(src);
    var a = new Prev(CASE.clips[0].src), k = 0, pend = null;
    function load(i, t, play) {
      k = i; pend = t; dSrc.set.call(a, CASE.clips[i].src);
      if (play) a.play().catch(function () {});
    }
    a.addEventListener("loadedmetadata", function () { if (pend) dT.set.call(a, pend); pend = null; });
    // registered before the player's own listeners: a clip that is not the last one never reaches them as "ended"
    a.addEventListener("ended", function (e) { if (k < last) { e.stopImmediatePropagation(); load(k + 1, 0, true); } });
    Object.defineProperty(a, "src", { get: function () { return new URL(CASE.audio, location.href).href; }, set: function () {} });
    Object.defineProperty(a, "duration", { get: function () { return CASE.total; } });
    Object.defineProperty(a, "ended", { get: function () { return k === last && dEnd.get.call(a); } });
    Object.defineProperty(a, "currentTime", {
      get: function () { return CASE.clips[k].at + (pend != null ? pend : dT.get.call(a)); },
      set: function (v) {
        v = Math.max(0, Math.min(CASE.total - 0.05, +v || 0));
        var i = clipAt(v), off = v - CASE.clips[i].at;
        if (i === k && pend == null) dT.set.call(a, off); else load(i, off, !a.paused);
      }
    });
    scene = a;
    return a;
  };
  window.Audio.prototype = Prev.prototype;

  (function loop() {
    var m = document.querySelector(".mntd.case");
    if (m && scene && window.__dwAudio === scene) {
      var t = scene.currentTime, spk = (t > 0.05 && !scene.ended) ? CASE.clips[clipAt(t)].speaker : "";
      if (m.dataset.spk !== spk) m.dataset.spk = spk;
    }
    requestAnimationFrame(loop);
  })();
})();
