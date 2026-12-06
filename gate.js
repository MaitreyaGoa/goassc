/* gate.js — Excel Goa: every page except the home page opens only after
   Google sign-in + profile. auth.js sets localStorage "eg_signed" once the
   student is signed in and has filled name, education and constituency. */
(function () {
  var f = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  var open = { "": 1, "index.html": 1, "offline.html": 1, "admin.html": 1, "admin-livestream.html": 1, "analytics.html": 1, "teacher.html": 1, "events.html": 1, "alerts.html": 1 };
  if (open[f]) return;
  var ok = false;
  try { ok = !!localStorage.getItem("eg_signed"); } catch (e) { ok = true; }
  if (!ok) location.replace("/?signin=1&next=" + encodeURIComponent(location.pathname.replace(/^\//, "") + location.search + location.hash));
})();
