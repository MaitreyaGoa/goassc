/* ═══════════════════════════════════════════════════════════════
   auth.js — Google sign-in + student profile & history for Excel Goa (goassc.com)
   Uses the existing Firebase project (shetye-blackboard):
     · Firebase Auth  → Google sign-in
     · Cloud Firestore → users/{uid} profile + users/{uid}/attempts/*
   Load AFTER the three Firebase compat SDKs and AFTER config.js.

   SWITCH: tests require Google sign-in by default. To turn it off
   (e.g. if sign-in has a problem on exam day) add this line to config.js:
       var REQUIRE_GOOGLE_LOGIN = false;
   If Firebase itself fails to load, tests stay open with name entry,
   so a network problem never locks students out of a test.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  var FIREBASE_CONFIG = {
    apiKey:            "AIzaSyDm8gQdtj_H89SftMO62ndVN-P5c6PU6F8",
    authDomain:        "shetye-blackboard.firebaseapp.com",
    databaseURL:       "https://shetye-blackboard-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId:         "shetye-blackboard",
    storageBucket:     "shetye-blackboard.firebasestorage.app",
    messagingSenderId: "153698821134",
    appId:             "1:153698821134:web:9c7a00492b09385edb885f"
  };

  if (typeof window.REQUIRE_GOOGLE_LOGIN === "undefined") window.REQUIRE_GOOGLE_LOGIN = true;

  var A = window.ExcelAuth = {
    user: null, profile: null,
    guest: false,      // student chose "continue without sign-in" (needs test password)
    ready: false,      // first auth check finished
    ok: false,         // Firebase loaded and working
    _cbs: []
  };
  var auth = null, db = null;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  A.esc = esc;

  // ── Excel Goa student profile ──────────────────────────
  A.CONSTITUENCIES = [
    { d: "North Goa", list: ["Mandrem","Pernem","Bicholim","Tivim","Mapusa","Siolim","Saligao","Calangute","Porvorim","Aldona","Panaji","Taleigao","St. Cruz","St. Andre","Cumbarjua","Maem","Sanquelim","Poriem","Valpoi"] },
    { d: "South Goa", list: ["Priol","Ponda","Siroda","Marcaim","Mormugao","Vasco-da-Gama","Dabolim","Cortalim","Nuvem","Curtorim","Fatorda","Margao","Benaulim","Navelim","Cuncolim","Velim","Quepem","Curchorem","Sanvordem","Sanguem","Canacona"] }
  ];
  A.EDUCATION = ["SSC (Class 10)","HSSC (Class 12)","Diploma / ITI","Graduate (BA / BSc / BCom / BE …)","Post-graduate","Other"];
  A.profileComplete = function () {
    var p = A.profile || {};
    return !!(p.name && p.education && p.constituency);
  };
  function setFlag() {
    try {
      if (A.user && A.profileComplete()) localStorage.setItem("eg_signed", A.user.uid);
      else localStorage.removeItem("eg_signed");
    } catch (e) {}
  }

  // Instagram / Facebook / other in-app browsers: Google blocks sign-in there.
  A.inAppBrowser = function () {
    var ua = navigator.userAgent || "";
    return /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|; wv\)/i.test(ua);
  };

  A.onChange = function (cb) {
    A._cbs.push(cb);
    if (A.ready) { try { cb(A.user, A.profile); } catch (e) { console.error(e); } }
  };
  function emit() {
    if (A.ok && A.ready) { setFlag(); if (A.user && !A.profileComplete()) A.openProfile(true); }
    A._cbs.forEach(function (cb) { try { cb(A.user, A.profile); } catch (e) { console.error(e); } });
  }

  A.name = function () {
    if (A.profile && A.profile.name) return A.profile.name;
    return A.user ? (A.user.displayName || (A.user.email || "").split("@")[0]) : "";
  };

  // Tests may start when: signed in with Google (no password needed), or as a guest
  // (name + test password). Guests and Firebase failures fall back to the password.
  A.canStart = function () {
    if (window.REQUIRE_GOOGLE_LOGIN === false) return true;
    if (!A.ok) return true;
    return !!A.user;
  };
  // Password rule: signed in with Google = no password. Everyone else = password.
  A.needsPassword = function () { return !A.user; };
  A.setGuest = function () {};

  // ── init ───────────────────────────────────────────────
  function init() {
    if (typeof firebase === "undefined" || !firebase.auth || !firebase.firestore) {
      console.warn("auth.js: Firebase SDK not loaded — sign-in disabled, tests open by name.");
      A.ready = true; A.ok = false; emit(); return;
    }
    try {
      if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      auth = firebase.auth();
      db = firebase.firestore();
      A.ok = true;
    } catch (e) {
      console.error("auth.js: Firebase init failed", e);
      A.ready = true; A.ok = false; emit(); return;
    }
    auth.getRedirectResult().catch(function (e) { A.lastError = friendlyError(e); emit(); });
    auth.onAuthStateChanged(function (u) {
      A.user = u;
      if (!u) { A.profile = null; A.ready = true; emit(); return; }
      var ref = db.collection("users").doc(u.uid);
      ref.get().then(function (snap) {
        var now = firebase.firestore.FieldValue.serverTimestamp();
        if (snap.exists) {
          A.profile = snap.data();
          ref.set({ lastLoginAt: now, photo: u.photoURL || "", email: u.email || "" }, { merge: true }).catch(function () {});
        } else {
          A.profile = { name: u.displayName || "", email: u.email || "", photo: u.photoURL || "", attemptCount: 0 };
          ref.set({ name: A.profile.name, email: A.profile.email, photo: A.profile.photo,
                    attemptCount: 0, createdAt: now, lastLoginAt: now }).catch(function (e) { console.error(e); });
        }
      }).catch(function (e) {
        console.error("auth.js: profile read failed", e);
        A.profile = { name: u.displayName || "", email: u.email || "", photo: u.photoURL || "" };
      }).then(function () { A.ready = true; emit(); });
    });
  }

  function friendlyError(e) {
    var c = (e && e.code) || "";
    if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return "";
    if (c === "auth/unauthorized-domain") return "Sign-in is not enabled for this website yet. Please inform the coordinator (7358425108).";
    if (c === "auth/operation-not-allowed") return "Google sign-in is not switched on yet. Please inform the coordinator (7358425108).";
    if (c === "auth/network-request-failed") return "No internet connection. Please check your network and try again.";
    return "Sign-in failed (" + (c || "unknown error") + "). Please try again.";
  }

  A.signIn = function () {
    if (!A.ok) return Promise.reject(new Error("Sign-in unavailable"));
    var provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    A.lastError = "";
    return auth.signInWithPopup(provider).catch(function (e) {
      if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) {
        return auth.signInWithRedirect(provider);
      }
      A.lastError = friendlyError(e); emit();
      throw e;
    });
  };
  A.signOut = function () { try { localStorage.removeItem("eg_signed"); } catch (e) {} return auth ? auth.signOut() : Promise.resolve(); };

  A.updateName = function (name) {
    name = String(name || "").trim().slice(0, 60);
    if (!A.user || !name) return Promise.reject(new Error("Not signed in"));
    return db.collection("users").doc(A.user.uid).set({ name: name }, { merge: true }).then(function () {
      A.profile = A.profile || {}; A.profile.name = name; emit();
    });
  };

  A.saveProfile = function (p) {
    if (!A.user) return Promise.reject(new Error("Not signed in"));
    var d = { name: String(p.name || "").trim().slice(0, 60), education: p.education, constituency: p.constituency,
              district: p.district || "", site: "excelgoa", profileUpdatedAt: firebase.firestore.FieldValue.serverTimestamp() };
    return db.collection("users").doc(A.user.uid).set(d, { merge: true }).then(function () {
      A.profile = A.profile || {};
      A.profile.name = d.name; A.profile.education = d.education; A.profile.constituency = d.constituency; A.profile.district = d.district;
      emit();
    });
  };

  // Profile form (first sign-in, and "Edit profile")
  A.openProfile = function (required) {
    if (!A.user || document.getElementById("egProfile")) return;
    injectCss();
    var p = A.profile || {};
    var opts = A.CONSTITUENCIES.map(function (g) {
      return '<optgroup label="' + g.d + '">' + g.list.map(function (c) {
        return '<option' + (p.constituency === c ? " selected" : "") + ">" + esc(c) + "</option>";
      }).join("") + "</optgroup>";
    }).join("");
    var eds = A.EDUCATION.map(function (e) { return "<option" + (p.education === e ? " selected" : "") + ">" + esc(e) + "</option>"; }).join("");
    var w = document.createElement("div");
    w.id = "egProfile"; w.className = "eg-modal";
    w.innerHTML = '<form class="eg-card" novalidate>' +
      '<img src="/images/excelgoa-mark.svg" alt="" width="48" height="48"/>' +
      "<h2>" + (required ? "Create your Excel Goa account" : "Edit your profile") + "</h2>" +
      '<p class="eg-sub">' + (required ? "Just three details and every test and study page opens up." : "Update your details any time.") + "</p>" +
      '<label for="egName">Full name</label><input id="egName" maxlength="60" autocomplete="name" value="' + esc(p.name || A.user.displayName || "") + '" required/>' +
      '<label for="egEdu">Education</label><select id="egEdu" required><option value="">Select your education</option>' + eds + "</select>" +
      '<label for="egCon">Assembly constituency</label><select id="egCon" required><option value="">Select your constituency</option>' + opts + "</select>" +
      '<div class="eg-err" id="egErr" role="alert"></div>' +
      '<button type="submit" class="eg-save">' + (required ? "Create account" : "Save") + "</button>" +
      (required ? '<button type="button" class="xa-link" id="egOut">Use a different Google account</button>' : '<button type="button" class="xa-link" id="egCancel">Cancel</button>') +
      "</form>";
    document.body.appendChild(w);
    var f = w.querySelector("form");
    var out = document.getElementById("egOut"); if (out) out.onclick = function () { w.remove(); A.signOut(); };
    var cn = document.getElementById("egCancel"); if (cn) cn.onclick = function () { w.remove(); };
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var name = document.getElementById("egName").value.trim(), ed = document.getElementById("egEdu").value,
          sel = document.getElementById("egCon"), con = sel.value, err = document.getElementById("egErr");
      if (!name || !ed || !con) { err.textContent = "Please fill in all three details."; return; }
      var grp = sel.options[sel.selectedIndex].parentNode.label || "";
      var b = f.querySelector(".eg-save"); b.disabled = true; b.textContent = "Saving…";
      A.saveProfile({ name: name, education: ed, constituency: con, district: grp }).then(function () {
        w.remove();
      }).catch(function (e) {
        console.error(e); err.textContent = "Could not save. Please check your internet and try again.";
        b.disabled = false; b.textContent = required ? "Create account" : "Save";
      });
    };
  };

  // rec: { testId, testTitle, engine, score, outOf, sections:[{name,score,max}],
  //        correct, wrong, skipped, totalQ, timeUsedSec, answers:{} }
  A.saveAttempt = function (rec) {
    if (!A.ok || !A.user) return Promise.resolve(null);
    var uid = A.user.uid, FV = firebase.firestore.FieldValue;
    var doc = {};
    Object.keys(rec).forEach(function (k) { if (rec[k] !== undefined) doc[k] = rec[k]; });
    doc.pct = rec.outOf ? Math.round((rec.score / rec.outOf) * 1000) / 10 : 0;
    doc.name = A.name();
    doc.site = "excelgoa";
    if (A.profile) { doc.constituency = A.profile.constituency || ""; doc.education = A.profile.education || ""; }
    doc.createdAt = FV.serverTimestamp();
    doc.clientTime = Date.now();
    var userRef = db.collection("users").doc(uid);
    var gt = (window.GRAND_TESTS || []).filter(function (g) { return g.id === rec.testId; })[0];
    var now = Date.now();
    if (gt && (!gt.opensAt || now >= Date.parse(gt.opensAt)) && (!gt.closesAt || now <= Date.parse(gt.closesAt))) {
      // First attempt in the window is ranked; the rules refuse a second write.
      db.collection("grand").doc(gt.id).collection("scores").doc(uid).set({
        name: A.name(), constituency: (A.profile && A.profile.constituency) || "", district: (A.profile && A.profile.district) || "",
        score: Number(rec.score) || 0, outOf: Number(rec.outOf) || 0, timeUsedSec: Number(rec.timeUsedSec) || 0,
        at: FV.serverTimestamp()
      }).catch(function () {});
    }
    return userRef.collection("attempts").add(doc).then(function (r) {
      userRef.set({ attemptCount: FV.increment(1), lastAttemptAt: FV.serverTimestamp() }, { merge: true }).catch(function () {});
      return r.id;
    }).catch(function (e) { console.error("auth.js: saveAttempt failed", e); return null; });
  };

  A.listAttempts = function (max) {
    if (!A.ok || !A.user) return Promise.resolve([]);
    return db.collection("users").doc(A.user.uid).collection("attempts")
      .orderBy("clientTime", "desc").limit(max || 200).get()
      .then(function (qs) { var out = []; qs.forEach(function (d) { var x = d.data(); x.id = d.id; out.push(x); }); return out; });
  };

  // ── shared styles ──────────────────────────────────────
  function injectCss() {
    if (document.getElementById("excelAuthCss")) return;
    var st = document.createElement("style");
    st.id = "excelAuthCss";
    st.textContent =
      ".xa-gbtn{min-height:48px;display:inline-flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:11px 16px;background:#fff;color:#1f2937;border:1.5px solid #d1d5db;border-radius:8px;font:600 15px/1.2 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;cursor:pointer;box-shadow:0 1px 2px rgba(0,0,0,.06)}" +
      ".xa-gbtn:hover{background:#f9fafb;border-color:#9ca3af}.xa-gbtn:disabled{opacity:.6;cursor:wait}" +
      ".xa-gbtn svg{flex-shrink:0}" +
      ".xa-gate{margin:0 0 16px;padding:14px;border:1.5px solid #bbf7d0;background:#f0fdf4;border-radius:10px;font:14px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#14532d;text-align:left}" +
      ".xa-gate.xa-out{border-color:#fde68a;background:#fffbeb;color:#78350f}" +
      ".xa-gate b{font-weight:700}.xa-gate p{margin:0 0 10px}" +
      ".xa-who{display:flex;align-items:center;gap:10px}" +
      ".xa-who img,.xa-ph{width:38px;height:38px;border-radius:50%;flex-shrink:0;object-fit:cover;background:#166534;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700}" +
      ".xa-who .xa-meta{flex:1;min-width:0}.xa-who .xa-mail{font-size:12px;color:#4b5563;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      ".xa-link{background:none;border:none;color:#166534;font-weight:700;font-size:14px;cursor:pointer;padding:10px 4px;min-height:40px;text-decoration:underline}" +
      ".xa-err{margin-top:8px;color:#b91c1c;font-size:13px;font-weight:600}" +
      ".xa-hdr{display:inline-flex;align-items:center;gap:7px;padding:4px 12px 4px 4px;border-radius:999px;background:#fff;border:1px solid rgba(0,0,0,.14);color:#1d1d1f;text-decoration:none;font:600 12px/1 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;cursor:pointer;white-space:nowrap}" +
      ".xa-hdr:hover{background:#f0fdf4;border-color:#86efac}" +
      ".xa-hdr img,.xa-hdr .xa-ph{width:26px;height:26px;font-size:12px}" +
      ".xa-hdr.xa-in-btn{padding:6px 12px}" +
      ".eg-modal{position:fixed;inset:0;z-index:9999;background:rgba(14,26,74,.55);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}" +
      ".eg-card{background:#fff;border-radius:20px;max-width:420px;width:100%;padding:26px 22px;box-shadow:0 30px 80px -20px rgba(0,0,0,.45);font:15px/1.45 Inter,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#101828;display:flex;flex-direction:column}" +
      ".eg-card h2{margin:12px 0 4px;font:800 22px/1.2 'Plus Jakarta Sans',Inter,system-ui,sans-serif;color:#1B2A6B}.eg-sub{margin:0 0 14px;color:#475467;font-size:14px}" +
      ".eg-card label{font-weight:700;font-size:13px;margin:10px 0 5px;color:#344054}" +
      ".eg-card input,.eg-card select{min-height:46px;border:1.5px solid #d0d5dd;border-radius:10px;padding:10px 12px;font:15px Inter,system-ui,sans-serif;background:#fff;color:#101828;width:100%;box-sizing:border-box}" +
      ".eg-card input:focus,.eg-card select:focus{outline:2px solid #2EC4D6;border-color:#1B2A6B}" +
      ".eg-save{margin-top:16px;min-height:48px;border:0;border-radius:10px;background:#1B2A6B;color:#fff;font:700 16px Inter,system-ui,sans-serif;cursor:pointer}.eg-save:disabled{opacity:.6}" +
      ".eg-err{color:#b42318;font-size:13px;font-weight:600;min-height:18px;margin-top:8px}" +
      "@media(max-width:420px){.xa-hdr.xa-acc span:not(.xa-ph){display:none}.xa-hdr.xa-acc{padding:3px}}";
    document.head.appendChild(st);
  }

  var G_ICON = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
  A.G_ICON = G_ICON;

  function avatar(u, name) {
    if (u && u.photoURL) return '<img src="' + esc(u.photoURL) + '" alt="" referrerpolicy="no-referrer"/>';
    return '<span class="xa-ph">' + esc((name || "?").charAt(0).toUpperCase()) + "</span>";
  }
  A.avatar = avatar;

  A.googleButton = function (label) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "xa-gbtn";
    b.innerHTML = G_ICON + "<span>" + esc(label || "Sign in with Google") + "</span>";
    b.onclick = function () {
      if (A.inAppBrowser()) {
        alert("Google sign-in does not work inside the Instagram / Facebook app browser.\n\nTap ⋮ (top-right) → \"Open in Chrome\" (or copy the link into Chrome), then sign in.");
        return;
      }
      b.disabled = true;
      A.signIn().catch(function () {}).then(function () { b.disabled = false; });
    };
    return b;
  };

  // ── header widget (index.html) ─────────────────────────
  A.mountHeader = function (el) {
    if (!el) return;
    injectCss();
    A.onChange(function (u) {
      if (!A.ok) { el.innerHTML = ""; return; }
      if (u) {
        el.innerHTML = '<a class="xa-hdr xa-acc" href="progress.html" title="My Account">' + avatar(u, A.name()) + "<span>My Account</span></a>";
      } else {
        el.innerHTML = '<button type="button" class="xa-hdr xa-in-btn">' + G_ICON + "<span>Sign in</span></button>";
        el.firstChild.onclick = function () { if (A.inAppBrowser()) { alert("Please open this site in Chrome to sign in."); return; } A.signIn().catch(function () {}); };
      }
    });
  };

  // ── test-page gate ─────────────────────────────────────
  // opts: { mount: element to insert the box before, nameInput: <input>,
  //         hide: [elements to hide while signed out] }
  A.gate = function (opts) {
    injectCss();
    var box = document.createElement("div");
    box.className = "xa-gate";
    box.innerHTML = "Checking sign-in…";
    opts.mount.parentNode.insertBefore(box, opts.mount);
    var hide = opts.hide || [];
    function setHidden(h) { hide.forEach(function (e) { if (e) e.style.display = h ? "none" : ""; }); }
    setHidden(true);

    A.onChange(function (u) {
      var required = window.REQUIRE_GOOGLE_LOGIN !== false && A.ok;
      if (!required) {
        box.style.display = "none";
        if (opts.nameInput) opts.nameInput.readOnly = false;
        setHidden(false);
        if (opts.onMode) { try { opts.onMode(); } catch (e) { console.error(e); } }
        return;
      }
      box.style.display = "";
      if (u) {
        var nm = A.name();
        box.className = "xa-gate";
        box.innerHTML = '<div class="xa-who">' + avatar(u, nm) +
          '<div class="xa-meta"><div>Signed in as <b>' + esc(nm) + '</b></div><div class="xa-mail">' + esc(u.email || "") + "</div></div></div>" +
          '<div style="margin-top:6px;font-size:12px;color:#166534">Your result will be saved to <a href="progress.html" style="color:#166534;font-weight:700">My Progress</a>. ' +
          '<button type="button" class="xa-link" id="xaSwitch">Switch account</button></div>';
        document.getElementById("xaSwitch").onclick = function () { A.signOut(); };
        if (opts.nameInput) { opts.nameInput.value = nm; opts.nameInput.readOnly = true; opts.nameInput.title = "Change your name from My Account"; }
        setHidden(false);
      } else if (A.guest) {
        box.className = "xa-gate xa-out";
        box.innerHTML = "<p><b>Guest mode.</b> Enter your name and the test password. Guest scores are not saved to an account.</p>";
        var back = document.createElement("button"); back.type = "button"; back.className = "xa-link";
        back.textContent = "Sign in with Google instead (no password)";
        back.onclick = function () { A.setGuest(false); };
        box.appendChild(back);
        if (opts.nameInput) opts.nameInput.readOnly = false;
        setHidden(false);
      } else {
        box.className = "xa-gate xa-out";
        box.innerHTML = "<p><b>Sign in with Google to start.</b><br>No password needed. Your scores and progress are saved to My Account.</p>";
        box.appendChild(A.googleButton("Continue with Google"));
        if (A.inAppBrowser()) {
          var w = document.createElement("div"); w.className = "xa-err";
          w.textContent = "You are inside the Instagram/Facebook app. Tap ⋮ → \"Open in Chrome\" first, then sign in.";
          box.appendChild(w);
        }
        if (A.lastError) { var er = document.createElement("div"); er.className = "xa-err"; er.textContent = A.lastError; box.appendChild(er); }
        if (opts.nameInput) { opts.nameInput.value = ""; }
        setHidden(true);
      }
      if (opts.onMode) { try { opts.onMode(); } catch (e) { console.error(e); } }
    });
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
