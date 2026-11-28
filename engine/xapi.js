/* xAPI (Tin Can) tracking, template v2 (Nadia G14, 2026-11-04).
   Works when the LMS launches the course as an xAPI package (tincan.xml) with the standard launch parameters
   ?endpoint=&auth=&actor=&registration=&activity_id= . Without them it does nothing, so the SCORM 1.2 copy is unaffected.
   Statements: initialized, experienced (each screen), answered (each question), completed, passed / failed, terminated. */
(function () {
  var q = {};
  location.search.slice(1).split("&").forEach(function (p) { var k = p.split("="); if (k[0]) q[decodeURIComponent(k[0])] = decodeURIComponent((k[1] || "").replace(/\+/g, " ")); });
  var on = !!(q.endpoint && q.actor);
  var endpoint = on ? q.endpoint.replace(/\/?$/, "/") : "", actor = null, base = q.activity_id || "";
  try { actor = on ? agent(JSON.parse(q.actor)) : null; } catch (e) { on = false; }
  /* Disprz (2026-11-08) launches with a Tin Can 0.95 actor: name, mbox and account are arrays, account uses
     accountServiceHomePage/accountName. Its LRS (lrs.disprz.com) rejects that with 400, so turn it into an
     xAPI 1.0 Agent with exactly one identifier (mbox, else account). Tested: both forms return 200. */
  function agent(a) {
    var one = function (v) { return Array.isArray(v) ? v[0] : v; };
    var out = { objectType: "Agent" }, name = one(a.name), mbox = one(a.mbox), acc = one(a.account);
    if (name) out.name = name;
    if (mbox) out.mbox = mbox;
    else if (acc) out.account = { homePage: acc.homePage || acc.accountServiceHomePage, name: acc.name || acc.accountName };
    else return a;  // already xAPI 1.0 (mbox_sha1sum / openid): pass through
    return out;
  }
  var V = "http://adlnet.gov/expapi/verbs/";
  function verb(id) { return { id: V + id, display: { "en-US": id } }; }
  function send(v, objId, name, result) {
    if (!on) return;
    var st = { actor: actor, verb: verb(v), timestamp: new Date().toISOString(),
      object: { objectType: "Activity", id: objId, definition: { name: { "en-US": name } } },
      context: { contextActivities: { parent: [{ id: base }] } } };
    if (q.registration) st.context.registration = q.registration;
    if (objId === base) delete st.context.contextActivities;
    if (result) st.result = result;
    try {
      fetch(endpoint + "statements", { method: "POST", keepalive: true,
        headers: { "Content-Type": "application/json", "X-Experience-API-Version": "1.0.3", "Authorization": q.auth || "" },
        body: JSON.stringify(st) }).catch(function () {});
    } catch (e) {}
  }
  var title = "", done = false;
  window.XAPI = {
    on: on,
    init: function (t) { title = t || base; if (!base) base = location.origin + location.pathname; send("initialized", base, title); },
    screen: function (i, s) { send("experienced", base + "/screen/" + (s.id || i + 1), (s.title || s.menuTitle || s.id || "screen " + (i + 1))); },
    answered: function (s, correct) { send("answered", base + "/question/" + s.id, s.menuTitle || s.id, { success: !!correct }); },
    completed: function () { if (done) return; done = true; send("completed", base, title, { completion: true }); },
    result: function (pass, pct) { send(pass ? "passed" : "failed", base, title, { success: !!pass, completion: true, score: { scaled: pct / 100, raw: pct, min: 0, max: 100 } }); done = true; },
    terminated: function () { send("terminated", base, title); }
  };
})();
