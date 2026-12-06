/* events.js — Excel Goa: one list of exam dates & events, shown on the home
   tile (index.html) and the Events page (events.html).
   To add an event, copy a row. date / end = "YYYY-MM-DD" (end is optional).
   type: "Exam" | "Apply" | "Result" | "Excel Goa".  link: optional page on this site. */
var EG_EVENTS = [
  { date: "2026-12-12", end: "2026-12-13", type: "Exam",  title: "CTET exam",               note: "Central Teacher Eligibility Test — Paper I & II.", link: "tet.html#ctet" },
  { date: "2026-12-13",                    type: "Excel Goa", title: "All-Goa Grand Test #1", note: "100 questions · 90 min · open 9 AM – 9 PM. Get your all-Goa and constituency rank.", link: "grand.html" },
  { date: "2026-12-13",                    type: "Exam",  title: "GSSC CBT-II (PC Driver, Greaser, Electrician, Lab & Analytical Asst)", note: "Computer-based test for these Advt. No. 2 of 2026 posts.", link: "alerts.html" },
  { date: "2026-12-15",                    type: "Apply", title: "GTET applications close", note: "Last day to apply online for the Goa Teacher Eligibility Test (window opened 1 Dec).", link: "tet.html#gtet" },
  { date: "2026-12-20",                    type: "Exam",  title: "Goa Police CBT-II",       note: "Constable and related posts — Reasoning, Numerical Ability, English, History of Goa. 60 marks, 75 min.", link: "tests.html" },
  { date: "2027-01-09", end: "2027-01-10", type: "Exam",  title: "GTET exam",               note: "Goa Teacher Eligibility Test — Paper I & II.", link: "tet.html#gtet" }
];

(function () {
  var M = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function day0() { var t = new Date(); t.setHours(0, 0, 0, 0); return t; }
  function d(s) { return new Date(s + "T00:00:00"); }
  function dayLabel(e) {
    var a = d(e.date), out = String(a.getDate());
    if (e.end) { var b = d(e.end); out += "–" + b.getDate() + (b.getMonth() !== a.getMonth() ? " " + M[b.getMonth()] : ""); }
    return out;
  }
  function daysLeft(e) { return Math.round((d(e.date) - day0()) / 864e5); }
  window.EGEvents = {
    upcoming: function () {
      var t = day0();
      return EG_EVENTS.filter(function (e) { return d(e.end || e.date) >= t; })
        .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    },
    past: function () {
      var t = day0();
      return EG_EVENTS.filter(function (e) { return d(e.end || e.date) < t; })
        .sort(function (a, b) { return a.date > b.date ? -1 : 1; });
    },
    dayLabel: dayLabel, month: function (e) { return M[d(e.date).getMonth()]; },
    year: function (e) { return d(e.date).getFullYear(); },
    countdown: function (e) {
      var n = daysLeft(e);
      if (n <= 0) return "Today";
      if (n === 1) return "Tomorrow";
      return "In " + n + " days";
    }
  };
})();
