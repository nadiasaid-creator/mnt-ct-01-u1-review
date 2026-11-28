/* SCORM 1.2 wrapper (single SCO). Non-developers never need to edit this.
   If no LMS is found (e.g. opening index.html from a folder), the course
   runs in "preview mode" and keeps nothing between sessions. */
(function () {
  var api = null, started = false, startTime = null;

  function findAPI(win) {
    var tries = 0;
    while (win && tries < 10) {
      try { if (win.API) return win.API; } catch (e) { /* cross-origin */ }
      if (win.parent && win.parent !== win) { win = win.parent; tries++; } else break;
    }
    return null;
  }

  function locate() {
    var a = findAPI(window);
    if (!a && window.opener) a = findAPI(window.opener);
    return a;
  }

  function pad(n, len) { n = String(n); while (n.length < len) n = "0" + n; return n; }
  // SCORM 1.2 CMITimespan: HHHH:MM:SS
  function timespan(ms) {
    var s = Math.round(ms / 1000);
    return pad(Math.floor(s / 3600), 4) + ":" + pad(Math.floor(s % 3600 / 60), 2) + ":" + pad(s % 60, 2);
  }

  var SCORM = {
    connected: false,

    init: function () {
      api = locate();
      startTime = Date.now();
      if (!api) { console.info("[SCORM] No LMS found: preview mode."); return false; }
      started = String(api.LMSInitialize("")) === "true";
      SCORM.connected = started;
      if (started && SCORM.get("cmi.core.lesson_status") === "not attempted") {
        SCORM.set("cmi.core.lesson_status", "incomplete");
      }
      return started;
    },

    get: function (key) { return started ? api.LMSGetValue(key) : ""; },

    set: function (key, value) {
      if (!started) return false;
      var ok = String(api.LMSSetValue(key, String(value))) === "true";
      if (!ok) console.warn("[SCORM] set failed:", key, api.LMSGetLastError());
      return ok;
    },

    commit: function () { if (started) api.LMSCommit(""); },

    finish: function () {
      if (!started) return;
      SCORM.set("cmi.core.session_time", timespan(Date.now() - startTime));
      SCORM.set("cmi.core.exit", "suspend");   // keeps resume data
      api.LMSCommit("");
      api.LMSFinish("");
      started = false;
    }
  };

  window.SCORM = SCORM;
})();
