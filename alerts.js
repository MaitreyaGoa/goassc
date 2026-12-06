/* alerts.js — Excel Goa job & exam alerts feed (newest first).
   Add a row at the TOP when GSSC / GPSC / any Goa department publishes something.
   kind: "Recruitment" | "Exam" | "Result" | "Notice".  link: official page or PDF. */
var EG_ALERTS = [
  { date: "2026-12-04", kind: "Recruitment", body: "GSPCB",
    title: "Goa State Pollution Control Board — Advertisement No. 01/2026 and 02/2026",
    link: "https://www.goa.gov.in/" },
  { date: "2026-12-02", kind: "Exam", body: "GSSC",
    title: "CBT-II on 20 Dec 2026 — Round Forester and Forest Guard",
    link: "https://gssc.goa.gov.in/" },
  { date: "2026-12-02", kind: "Result", body: "GSSC",
    title: "Selection list — Junior Engineer (Civil), with department-wise allocation",
    link: "https://gssc.goa.gov.in/" },
  { date: "2026-12-01", kind: "Exam", body: "GSSC",
    title: "CBT-II on 20 Dec 2026 for various posts — Advertisement No. 2 of 2026",
    link: "https://gssc.goa.gov.in/" },
  { date: "2026-12-01", kind: "Result", body: "GSSC",
    title: "CBT-II eligibility lists — Platoon Commander (Male) and Police Constable (Armed Police)",
    link: "https://gssc.goa.gov.in/" }
];
var EG_WHATSAPP = "https://whatsapp.com/channel/0029VbCxs1P9RZAT256BYG1P";
