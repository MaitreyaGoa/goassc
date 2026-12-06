/* posts.js — Excel Goa "Which posts can I apply for?" data.
   Every rule here is taken from the official GSSC advertisements of 2026
   (gssc.goa.gov.in). Always tell students to confirm on the official ad.

   OPEN_RECRUITMENTS: add a row when a new advertisement opens; remove it
   after the last date. Each row lists post keys from POST_RULES.
   POST_RULES: one row per post. edu = minimum level:
     1 = SSC (Class 10) · 2 = HSSC (Class 12) or Diploma · 3 = Graduate · 4 = Post-graduate
   maxAge = upper age limit for General category. pwd = PwD candidates may apply.
   needs = extra requirements the student must check themselves. */

var OPEN_RECRUITMENTS = [
  // Example: { body: "GSSC", advt: "Advertisement No. 5 of 2026", lastDate: "2027-01-31",
  //            posts: ["ldc", "junior_asst"], link: "https://gssc.goa.gov.in" }
];
var OPEN_CHECKED_ON = "2026-12-06";   // date the open list above was last checked

var POST_RULES = {
  pc:          { name: "Police Constable (Male / Female)", body: "GSSC", level: "Pay Level 2", edu: 1, maxAge: 28, pwd: false,
                 needs: ["Physical standards and Physical Endurance Test (PET)"], last: "Advt. No. 2 of 2026" },
  pc_armed:    { name: "Police Constable (Armed Police)", body: "GSSC", level: "Pay Level 2", edu: 1, maxAge: 28, pwd: false,
                 needs: ["Physical standards and PET"], last: "Advt. No. 2 of 2026" },
  pc_driver:   { name: "Police Constable Driver (Grade III)", body: "GSSC", level: "Pay Level 2", edu: 1, maxAge: 25, pwd: false,
                 needs: ["Valid driving licence with driving experience", "Physical standards and PET"], last: "Advt. No. 2 of 2026" },
  constable_iti:{ name: "Constable (Greaser / Electrician)", body: "GSSC", level: "Pay Level 2", edu: 1, maxAge: 30, pwd: false,
                 needs: ["ITI certificate in the trade"], last: "Advt. No. 2 of 2026" },
  ldc:         { name: "Lower Division Clerk / Recovery Clerk", body: "GSSC", level: "Pay Level 2", edu: 2, maxAge: 45, pwd: true,
                 needs: ["Computer knowledge", "Typing speed 30 words per minute"], last: "Advt. No. 3 of 2026" },
  junior_asst: { name: "Junior Assistant", body: "GSSC", level: "Pay Level 2", edu: 2, maxAge: 45, pwd: true,
                 needs: ["Computer knowledge", "Typing speed 30 words per minute"], last: "Advt. No. 3 of 2026" },
  deo:         { name: "Data Entry Operator", body: "GSSC", level: "Pay Level 2", edu: 2, maxAge: 45, pwd: true,
                 needs: ["Computer / data-entry skills"], last: "Advt. No. 3 of 2026" }
};

// Age relaxation (years) on top of maxAge — GSSC rules.
var AGE_RELAX = { general: 0, ews: 0, obc: 3, sc: 5, st: 5 };
var PWD_RELAX = { general: 10, ews: 10, obc: 13, sc: 15, st: 15 };
var GOVT_SERVANT_RELAX = 5;
var MIN_AGE = 18;

// Profile education text → level
function egEduLevel(ed) {
  ed = String(ed || "");
  if (/^SSC/.test(ed)) return 1;
  if (/^HSSC|^Diploma/.test(ed)) return 2;
  if (/^Graduate/.test(ed)) return 3;
  if (/^Post-graduate/.test(ed)) return 4;
  return 0;
}
