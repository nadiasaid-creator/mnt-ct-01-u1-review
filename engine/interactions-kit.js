/* Interactions I05-I18, markup kit (template v2, approved by Nadia 2026-11-19; from the CS-C06-T33 demo).
   Loaded before content/drawn-screens.js, so a course's drawn-screens file can build interaction screens with these helpers.
   The course's own texts, right answers and feedback stay in its screens file; behaviour is engine/interactions.js,
   style engine/interactions.css. Defines globals only (no listeners, nothing drawn): courses that do not call them are unchanged.
   Fields of each interaction: COURSE-BUILD-SPEC-v2.md, "Interactions I05-I18". Example: examples/interactions-example.js. */

/* icons drawn in code, Icons8 iOS-Outlined look (thin round strokes); no emoji, no Unicode icons */
window.XI = {
 car:'<svg viewBox="0 0 24 24"><path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v3H3z"/><circle cx="7.5" cy="16" r="1.6"/><circle cx="16.5" cy="16" r="1.6"/><path d="M5 11h14"/></svg>',
 plane:'<svg viewBox="0 0 24 24"><path d="M2 14l20-7-3 9-6-2-3 5-1-6z"/></svg>',
 map:'<svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
 ok:'<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
 no:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 mail:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14"/><path d="M3 6l9 7 9-7"/></svg>',
 bell:'<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/></svg>',
 stop:'<svg viewBox="0 0 24 24"><path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z"/><path d="M9 9l6 6M15 9l-6 6"/></svg>',
 doc:'<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>',
 user:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/></svg>',
 head:'<svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0116 0v2"/><rect x="3" y="14" width="4" height="6"/><rect x="17" y="14" width="4" height="6"/></svg>',
 bag:'<svg viewBox="0 0 24 24"><rect x="5" y="7" width="14" height="13"/><path d="M9 7V4h6v3M9 11v6M15 11v6"/></svg>',
 lang:'<svg viewBox="0 0 24 24"><path d="M4 6h9M8.5 4v2M6 6c.8 3.5 3 6 6 7.5M11 6c-.8 3.5-3 6-6 7.5"/><path d="M13 20l4-9 4 9M14.5 17h5"/></svg>',
 clock:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
 cash:'<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/></svg>',
 cal:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
 pin:'<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
 flag:'<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h12l-2.5 4L17 12H5"/></svg>',
 zoom:'<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6M10 7v6M7 10h6"/></svg>',
 link:'<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/></svg>',
 team:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c.8-3.5 3.2-5 6-5s5.2 1.5 6 5M15 15c2.6 0 4.6 1.3 5.5 4"/></svg>',
 play:'<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>',
 pause:'<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>'
};
/* Library icons (Nadia 2026-11-22). Template icon name (XI here, V2.icon in screens-v2.js) -> studio library icon
   (Magnific/Freepik "Basic Rounded Lineal" PNG, Premium licence, 2026-11-22; shared/brand/design-system/assets/library/icons/icon_<name>_<teal|aqua|white>.png).
   Used ONLY when the course spec sets "icons": "library"; without it every icon is drawn in code as before.
   Names not listed (UI glyphs and gaps) stay drawn. Keep this map on one line: build_course_v2.py reads it to copy the files. */
window.ICON_LIB = {"car": "car", "plane": "plane", "map": "map", "mail": "email", "bell": "bell", "doc": "document", "user": "user", "head": "headset", "bag": "luggage", "lang": "language", "clock": "clock", "cash": "cash", "cal": "calendar", "pin": "map-pin", "flag": "flag", "link": "link", "team": "team", "home": "home", "menu": "list", "ask": "chat", "folder": "case", "help": "question", "exit": "cross", "phone": "phone", "ticket": "voucher", "list": "list", "download": "download", "search": "search", "check": "check", "warn": "warning", "tag": "tag", "eye": "eye", "repeat": "repeat", "stop": "stop", "zoom": "zoom", "play": "play", "pause": "pause"};
/* library file for an icon name ("lib:<name>" = a library name) in colour c (teal | aqua | white); "" = draw it in code */
window.libIcon = (k, c) => {
  if (!(window.COURSE && COURSE.settings && COURSE.settings.icons === "library")) return "";
  const n = /^lib:/.test(k) ? k.slice(4) : ICON_LIB[k];
  return n ? `media/img/icon_${n}_${c}.png` : "";
};
/* XI in library mode: teal PNG (white where the frame is dark, interactions.css .lib-ic rules) */
Object.keys(XI).forEach(k => { const src = libIcon(k, "teal"); if (src) XI[k] = `<img class="lib-ic" src="${src}" alt="">`; });
/* an icon from XI in its frame; cls "big" = large circle */
window.XIC = (k, cls = "") => `<span class="ix-ic ${cls}" aria-hidden="true">${XI[k]}</span>`;
/* a system term, kept left to right inside Arabic text */
window.XE = t => `<bdi class="ix-en">${t}</bdi>`;
/* text placed inside an attribute (data-fb, data-why, ...) */
window.XA = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/* one interaction screen: code = "I05".."I18" (which behaviour runs), instr = the one-line instruction ("دورك" bar),
   body = the interaction markup, opt.done = the message shown when it is completed, opt.tag = a label shown at the end of
   the instruction bar (e.g. the code in a demo; leave it out in a real course) */
window.XF = (code, instr, body, opt = {}) => `<div class="ix ix-${code}" data-ix="${code}"${opt.done ? ` data-done="${XA(opt.done)}"` : ""}>
  <div class="ix-task"><b>دورك</b><span>${instr}</span>${opt.tag ? `<i class="ix-code">${opt.tag}</i>` : ""}</div>
  <div class="ix-body">${body}</div>
  <div class="ix-fb" role="status" aria-live="polite"></div>
</div>`;
/* a system window in the approved white look (dark-teal bar, three dots, label) */
window.XW = (label, inner, cls = "") => `<div class="ix-win ${cls}"><div class="ix-wb"><i></i><i></i><i></i><span>${label}</span></div><div class="ix-wc">${inner}</div></div>`;
/* a judged choice button: ok = right answer; fb = why (shown after the pick) */
window.XCH = (text, ok, fb) => `<button type="button" class="ix-ch ix-j" data-ok="${ok ? 1 : 0}" data-fb="${XA(fb || "")}">${text}</button>`;
