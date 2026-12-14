/* =========================================
   DZ ENGLISH - Firebase Auth & Admin Panel
   ========================================= */

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

const ADMIN_EMAIL = "echrili.app.contact@gmail.com";

const firebaseConfig = {
  apiKey: "AIzaSyD9yb9Jni3gRyZSRKu8Lzyxxz5-7fJ-r_E",
  authDomain: "dz-english-4f729.firebaseapp.com",
  projectId: "dz-english-4f729",
  storageBucket: "dz-english-4f729.firebasestorage.app",
  messagingSenderId: "637642202994",
  appId: "1:637642202994:web:483fb244bb1eea372b47eb",
  measurementId: "G-6LDGBQ1KB3"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

let currentUser = null;
let isCurrentUserAdmin = false;
let unsubscribeUserDoc = null;
let allUsersCache = [];
let activeAdminFilter = "all";

const els = {
  gate: document.getElementById("auth-gate"),
  loading: document.getElementById("auth-loading"),
  authBox: document.getElementById("auth-box"),
  bannedBox: document.getElementById("banned-box"),
  tabLogin: document.getElementById("auth-tab-login"),
  tabRegister: document.getElementById("auth-tab-register"),
  loginForm: document.getElementById("login-form"),
  registerForm: document.getElementById("register-form"),
  loginEmail: document.getElementById("login-email"),
  loginPwd: document.getElementById("login-password"),
  loginError: document.getElementById("login-error"),
  loginSubmitBtn: document.getElementById("login-submit-btn"),
  forgotBtn: document.getElementById("forgot-password-btn"),
  regName: document.getElementById("reg-name"),
  regLevel: document.getElementById("reg-level"),
  regEmail: document.getElementById("reg-email"),
  regPwd: document.getElementById("reg-password"),
  regConfirm: document.getElementById("reg-confirm"),
  regError: document.getElementById("reg-error"),
  regSubmitBtn: document.getElementById("reg-submit-btn"),
  strengthFill: document.getElementById("pwd-strength-fill"),
  strengthLabel: document.getElementById("pwd-strength-label"),
  reqLength: document.getElementById("req-length"),
  reqUpper: document.getElementById("req-upper"),
  reqLower: document.getElementById("req-lower"),
  reqNumber: document.getElementById("req-number"),
  reqSpecial: document.getElementById("req-special"),
  googleBtn: document.getElementById("google-signin-btn"),
  bannedLogoutBtn: document.getElementById("banned-logout-btn"),
  adminNavBtn: document.getElementById("admin-nav-btn"),
  userMenuPill: document.getElementById("user-menu-pill"),
  userAvatarLetter: document.getElementById("user-avatar-letter"),
  userShortName: document.getElementById("user-short-name"),
  logoutBtn: document.getElementById("logout-btn"),
  adminBackBtn: document.getElementById("admin-back-btn"),
  adminRefreshBtn: document.getElementById("admin-refresh-btn"),
  adminSearchInput: document.getElementById("admin-search-input"),
  adminFilterChips: document.querySelectorAll("[data-admin-filter]"),
  adminUsersList: document.getElementById("admin-users-list"),
  statTotal: document.getElementById("admin-stat-total"),
  statActive: document.getElementById("admin-stat-active"),
  statBanned: document.getElementById("admin-stat-banned"),
  statStars: document.getElementById("admin-stat-stars"),
  editModal: document.getElementById("admin-edit-modal"),
  editClose: document.getElementById("admin-edit-close"),
  editCancel: document.getElementById("admin-edit-cancel"),
  editSave: document.getElementById("admin-edit-save"),
  editUid: document.getElementById("admin-edit-uid"),
  editUserLabel: document.getElementById("admin-edit-user-label"),
  editStars: document.getElementById("admin-edit-stars"),
  editLevel: document.getElementById("admin-edit-level"),
  resetProgressBtn: document.getElementById("admin-reset-progress-btn")
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showFormError(el, msg) {
  el.textContent = msg;
  el.classList.remove("hidden");
}

function clearFormError(el) {
  el.textContent = "";
  el.classList.add("hidden");
}

function translateFirebaseError(err) {
  const code = err?.code || "";
  if (code === "auth/email-already-in-use") return "هذا البريد الإلكتروني مسجل مسبقًا. جرّب تسجيل الدخول.";
  if (code === "auth/invalid-email") return "صيغة البريد الإلكتروني غير صحيحة.";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "البريد الإلكتروني أو كلمة السر غير صحيحة.";
  }
  if (code === "auth/weak-password") return "كلمة السر ضعيفة جدًا. استخدم كلمة سر أقوى.";
  if (code === "auth/too-many-requests") return "محاولات كثيرة متتالية. انتظر قليلاً ثم أعد المحاولة.";
  if (code === "auth/popup-closed-by-user") return "تم إغلاق نافذة Google قبل إكمال تسجيل الدخول.";
  if (code === "auth/popup-blocked") return "المتصفح منع النافذة المنبثقة. اسمح بالنوافذ المنبثقة وأعد المحاولة.";
  if (code === "auth/unauthorized-domain") return "نطاق الموقع غير مضاف في Authorized domains داخل إعدادات Firebase.";
  if (code === "permission-denied") return "صلاحيات Firestore Rules تمنع العملية. تأكد من نشر القواعد الصحيحة.";
  return err?.message || "حدث خطأ غير متوقع. حاول مجددًا.";
}

/* ---------- Strong Password Evaluation ---------- */
function evaluatePassword(pwd) {
  const checks = {
    length: pwd.length >= 8,
    upper: /[A-Z]/.test(pwd),
    lower: /[a-z]/.test(pwd),
    number: /[0-9]/.test(pwd),
    special: /[^A-Za-z0-9]/.test(pwd)
  };
  const score = Object.values(checks).filter(Boolean).length;
  return { checks, score, isValid: score === 5 };
}

function updatePasswordMeter() {
  const pwd = els.regPwd.value;
  const { checks, score } = evaluatePassword(pwd);

  els.reqLength.classList.toggle("met", checks.length);
  els.reqUpper.classList.toggle("met", checks.upper);
  els.reqLower.classList.toggle("met", checks.lower);
  els.reqNumber.classList.toggle("met", checks.number);
  els.reqSpecial.classList.toggle("met", checks.special);

  const pct = (score / 5) * 100;
  els.strengthFill.style.width = `${pct}%`;

  if (!pwd) {
    els.strengthFill.style.backgroundColor = "transparent";
    els.strengthLabel.textContent = "قوة كلمة السر: بانتظار الإدخال";
  } else if (score <= 2) {
    els.strengthFill.style.backgroundColor = "#EF4444";
    els.strengthLabel.textContent = "قوة كلمة السر: ضعيفة";
  } else if (score <= 4) {
    els.strengthFill.style.backgroundColor = "#F59E0B";
    els.strengthLabel.textContent = "قوة كلمة السر: متوسطة (أكمل الشروط المتبقية)";
  } else {
    els.strengthFill.style.backgroundColor = "#10B981";
    els.strengthLabel.textContent = "قوة كلمة السر: قوية وممتازة ✓";
  }
}

els.regPwd.addEventListener("input", updatePasswordMeter);

/* ---------- Toggle Password Visibility ---------- */
document.querySelectorAll("[data-toggle-pwd]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.togglePwd);
    if (!input) return;
    const isHidden = input.type === "password";
    input.type = isHidden ? "text" : "password";
    btn.textContent = isHidden ? "إخفاء" : "إظهار";
  });
});

/* ---------- Switch Auth Tabs ---------- */
function switchAuthTab(mode) {
  const isLogin = mode === "login";
  els.tabLogin.classList.toggle("active", isLogin);
  els.tabRegister.classList.toggle("active", !isLogin);
  els.loginForm.classList.toggle("hidden", !isLogin);
  els.registerForm.classList.toggle("hidden", isLogin);
  clearFormError(els.loginError);
  clearFormError(els.regError);
}

els.tabLogin.addEventListener("click", () => switchAuthTab("login"));
els.tabRegister.addEventListener("click", () => switchAuthTab("register"));

/* ---------- Firestore User Document Management ---------- */
async function ensureUserDocument(user, extraProfile = {}) {
  const isAdmin = (user.email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase();
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    const provider = user.providerData?.[0]?.providerId === "google.com" ? "google" : "email";
    const displayName = extraProfile.displayName || user.displayName || (user.email ? user.email.split("@")[0] : "Student");
    const newDoc = {
      uid: user.uid,
      email: (user.email || "").toLowerCase(),
      displayName,
      level: extraProfile.level || "1am",
      role: isAdmin ? "admin" : "student",
      status: "active",
      provider,
      stars: 0,
      completedLessons: [],
      completedQuizzes: [],
      rewardedQuestions: [],
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp()
    };
    await setDoc(ref, newDoc);
    return newDoc;
  }

  const existing = snap.data();
  if (existing.status === "active" || isAdmin) {
    try {
      await updateDoc(ref, { lastLoginAt: serverTimestamp() });
    } catch (_) {}
  }
  return existing;
}

/* ---------- Auth Actions ---------- */
els.loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearFormError(els.loginError);
  els.loginSubmitBtn.disabled = true;
  els.loginSubmitBtn.textContent = "جاري الدخول...";
  try {
    await signInWithEmailAndPassword(auth, els.loginEmail.value.trim(), els.loginPwd.value);
  } catch (err) {
    showFormError(els.loginError, translateFirebaseError(err));
  } finally {
    els.loginSubmitBtn.disabled = false;
    els.loginSubmitBtn.textContent = "دخول إلى المنصة";
  }
});

els.registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearFormError(els.regError);

  const name = els.regName.value.trim();
  const level = els.regLevel.value;
  const email = els.regEmail.value.trim();
  const pwd = els.regPwd.value;
  const confirmPwd = els.regConfirm.value;

  if (name.length < 2) {
    showFormError(els.regError, "يرجى كتابة الاسم الكامل بشكل صحيح.");
    return;
  }
  const pwdCheck = evaluatePassword(pwd);
  if (!pwdCheck.isValid) {
    showFormError(els.regError, "يجب أن تستوفي كلمة السر جميع شروط القوة الخمسة (8 أحرف، كبير، صغير، رقم، ورمز).");
    return;
  }
  if (pwd !== confirmPwd) {
    showFormError(els.regError, "كلمتا السر غير متطابقتين.");
    return;
  }

  els.regSubmitBtn.disabled = true;
  els.regSubmitBtn.textContent = "جاري إنشاء الحساب...";
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pwd);
    await updateProfile(cred.user, { displayName: name });
    await ensureUserDocument(cred.user, { displayName: name, level });
    window.DZApp?.showToast("تم إنشاء حسابك بنجاح! أهلاً بك في DZ ENGLISH");
  } catch (err) {
    showFormError(els.regError, translateFirebaseError(err));
  } finally {
    els.regSubmitBtn.disabled = false;
    els.regSubmitBtn.textContent = "إنشاء الحساب والدخول";
  }
});

els.googleBtn.addEventListener("click", async () => {
  clearFormError(els.loginError);
  clearFormError(els.regError);
  els.googleBtn.disabled = true;
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserDocument(cred.user);
  } catch (err) {
    const msg = translateFirebaseError(err);
    showFormError(els.loginError, msg);
    showFormError(els.regError, msg);
  } finally {
    els.googleBtn.disabled = false;
  }
});

els.forgotBtn.addEventListener("click", async () => {
  const email = els.loginEmail.value.trim();
  clearFormError(els.loginError);
  if (!email) {
    showFormError(els.loginError, "اكتب بريدك الإلكتروني في الخانة أعلاه أولاً ثم اضغط على نسيت كلمة السر.");
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    window.DZApp?.showToast("تم إرسال رابط إعادة تعيين كلمة السر إلى بريدك الإلكتروني.");
  } catch (err) {
    showFormError(els.loginError, translateFirebaseError(err));
  }
});

async function handleLogout() {
  if (unsubscribeUserDoc) {
    unsubscribeUserDoc();
    unsubscribeUserDoc = null;
  }
  await signOut(auth);
  window.DZApp?.showToast("تم تسجيل الخروج بنجاح.");
}

els.logoutBtn.addEventListener("click", handleLogout);
els.bannedLogoutBtn.addEventListener("click", handleLogout);

/* ---------- Auth State Listener ---------- */
onAuthStateChanged(auth, async (user) => {
  if (unsubscribeUserDoc) {
    unsubscribeUserDoc();
    unsubscribeUserDoc = null;
  }

  currentUser = user;
  if (!user) {
    isCurrentUserAdmin = false;
    els.adminNavBtn.classList.add("hidden");
    els.userMenuPill.classList.add("hidden");
    els.loading.classList.add("hidden");
    els.bannedBox.classList.add("hidden");
    els.authBox.classList.remove("hidden");
    els.gate.classList.remove("hidden");
    window.DZApp?.resetLocalSessionState();
    return;
  }

  isCurrentUserAdmin = (user.email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase();

  try {
    await ensureUserDocument(user);
  } catch (err) {
    els.loading.classList.add("hidden");
    els.authBox.classList.remove("hidden");
    showFormError(els.loginError, translateFirebaseError(err));
    return;
  }

  const userRef = doc(db, "users", user.uid);
  unsubscribeUserDoc = onSnapshot(userRef, (snap) => {
    if (!snap.exists()) {
      if (!isCurrentUserAdmin) {
        els.loading.classList.add("hidden");
        els.authBox.classList.add("hidden");
        els.bannedBox.classList.remove("hidden");
        els.gate.classList.remove("hidden");
      }
      return;
    }

    const data = snap.data();

    if (data.status === "banned" && !isCurrentUserAdmin) {
      els.loading.classList.add("hidden");
      els.authBox.classList.add("hidden");
      els.bannedBox.classList.remove("hidden");
      els.gate.classList.remove("hidden");
      els.userMenuPill.classList.add("hidden");
      els.adminNavBtn.classList.add("hidden");
      return;
    }

    // Active User
    els.loading.classList.add("hidden");
    els.bannedBox.classList.add("hidden");
    els.authBox.classList.add("hidden");
    els.gate.classList.add("hidden");

    const displayName = data.displayName || user.displayName || "Student";
    els.userAvatarLetter.textContent = displayName.trim().charAt(0).toUpperCase() || "U";
    els.userShortName.textContent = displayName;
    els.userMenuPill.classList.remove("hidden");
    els.adminNavBtn.classList.toggle("hidden", !isCurrentUserAdmin);

    window.DZApp?.loadCloudProgress(data);

    if (isCurrentUserAdmin && window.location.hash === "#admin") {
      openAdminDashboard();
    }
  });
});

/* ---------- Cloud Progress Sync ---------- */
async function syncProgress(progress) {
  if (!currentUser) return;
  try {
    await updateDoc(doc(db, "users", currentUser.uid), {
      stars: Number(progress.stars) || 0,
      completedLessons: progress.completedLessons || [],
      completedQuizzes: progress.completedQuizzes || [],
      rewardedQuestions: progress.rewardedQuestions || [],
      lastActiveAt: serverTimestamp()
    });
  } catch (_) {}
}

/* =========================================
   ADMIN DASHBOARD LOGIC
   ========================================= */
function formatDate(ts) {
  if (!ts) return "—";
  try {
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString("ar-DZ", { year: "numeric", month: "short", day: "numeric" });
  } catch (_) {
    return "—";
  }
}

async function fetchAllUsers() {
  if (!isCurrentUserAdmin) return;
  els.adminUsersList.innerHTML = `<div class="content-card" style="text-align:center;">جاري تحميل الحسابات...</div>`;
  try {
    const snapshot = await getDocs(collection(db, "users"));
    allUsersCache = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    allUsersCache.sort((a, b) => {
      const ta = a.createdAt?.seconds || 0;
      const tb = b.createdAt?.seconds || 0;
      return tb - ta;
    });
    updateAdminKPIs();
    renderAdminUsers();
  } catch (err) {
    els.adminUsersList.innerHTML = `<div class="auth-error">${escapeHtml(translateFirebaseError(err))}</div>`;
  }
}

function updateAdminKPIs() {
  const total = allUsersCache.length;
  const active = allUsersCache.filter((u) => u.status !== "banned").length;
  const banned = allUsersCache.filter((u) => u.status === "banned").length;
  const totalStars = allUsersCache.reduce((sum, u) => sum + (Number(u.stars) || 0), 0);

  els.statTotal.textContent = String(total);
  els.statActive.textContent = String(active);
  els.statBanned.textContent = String(banned);
  els.statStars.textContent = String(totalStars);
}

function renderAdminUsers() {
  const q = els.adminSearchInput.value.trim().toLowerCase();
  const filtered = allUsersCache.filter((u) => {
    const matchSearch =
      !q ||
      (u.displayName || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q);
    if (!matchSearch) return false;
    if (activeAdminFilter === "1am") return u.level === "1am";
    if (activeAdminFilter === "2am") return u.level === "2am";
    if (activeAdminFilter === "active") return u.status !== "banned";
    if (activeAdminFilter === "banned") return u.status === "banned";
    return true;
  });

  if (filtered.length === 0) {
    els.adminUsersList.innerHTML = `<div class="content-card muted-text" style="text-align:center;">لا توجد حسابات مطابقة للبحث.</div>`;
    return;
  }

  els.adminUsersList.innerHTML = filtered
    .map((u) => {
      const isSelfAdmin = (u.email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase();
      const isBanned = u.status === "banned";
      const lessonsCount = Array.isArray(u.completedLessons) ? u.completedLessons.length : 0;
      const quizzesCount = Array.isArray(u.completedQuizzes) ? u.completedQuizzes.length : 0;

      return `
        <div class="admin-user-card ${isBanned ? "is-banned" : ""}">
          <div class="admin-user-top">
            <div>
              <div style="font-weight:800; font-size:1rem;">${escapeHtml(u.displayName || "بدون اسم")}</div>
              <div style="font-size:0.84rem; color:var(--text-muted); direction:ltr; text-align:right;">${escapeHtml(u.email || "")}</div>
              <div style="font-size:0.76rem; color:var(--text-muted); margin-top:3px;">
                التسجيل: ${formatDate(u.createdAt)} &bull; آخر دخول: ${formatDate(u.lastLoginAt)} &bull; عبر: ${u.provider === "google" ? "Google" : "Email"}
              </div>
            </div>
            <div class="admin-user-meta">
              ${isSelfAdmin ? `<span class="meta-pill role-admin">أدمن</span>` : `<span class="meta-pill">${(u.level || "1am").toUpperCase()}</span>`}
              <span class="meta-pill ${isBanned ? "status-banned" : "status-active"}">${isBanned ? "محظور" : "نشط"}</span>
              <span class="meta-pill">⭐ ${Number(u.stars) || 0}</span>
              <span class="meta-pill">دروس: ${lessonsCount}</span>
              <span class="meta-pill">اختبارات: ${quizzesCount}</span>
            </div>
          </div>

          <div class="admin-user-actions">
            <button type="button" class="btn-secondary btn-sm" data-admin-edit="${escapeHtml(u.id)}">تعديل النجوم والمستوى</button>
            ${
              !isSelfAdmin
                ? `
                  <button type="button" class="${isBanned ? "btn-success" : "btn-danger"} btn-sm" data-admin-ban="${escapeHtml(u.id)}" data-next-status="${isBanned ? "active" : "banned"}">
                    ${isBanned ? "فك الحظر" : "حظر الحساب"}
                  </button>
                  <button type="button" class="btn-outline-danger btn-sm" data-admin-delete="${escapeHtml(u.id)}">حذف السجل</button>
                `
                : `<span class="muted-text" style="font-size:0.8rem; align-self:center;">حساب المشرف الرئيسي</span>`
            }
          </div>
        </div>
      `;
    })
    .join("");
}

function openAdminDashboard() {
  if (!isCurrentUserAdmin) {
    window.DZApp?.showToast("هذا القسم مخصص للأدمن فقط.");
    return;
  }
  window.DZApp?.showView("admin");
  fetchAllUsers();
}

els.adminNavBtn.addEventListener("click", openAdminDashboard);
els.adminBackBtn.addEventListener("click", () => {
  if (window.location.hash === "#admin") history.replaceState(null, "", window.location.pathname);
  window.DZApp?.showView("home");
});
els.adminRefreshBtn.addEventListener("click", fetchAllUsers);
els.adminSearchInput.addEventListener("input", renderAdminUsers);

els.adminFilterChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    els.adminFilterChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    activeAdminFilter = chip.dataset.adminFilter;
    renderAdminUsers();
  });
});

// Admin Card Actions
els.adminUsersList.addEventListener("click", async (e) => {
  const banBtn = e.target.closest("[data-admin-ban]");
  if (banBtn) {
    const uid = banBtn.dataset.adminBan;
    const nextStatus = banBtn.dataset.nextStatus;
    banBtn.disabled = true;
    try {
      await updateDoc(doc(db, "users", uid), { status: nextStatus });
      window.DZApp?.showToast(nextStatus === "banned" ? "تم حظر الحساب ومنع دخوله فورًا." : "تم فك الحظر عن الحساب.");
      await fetchAllUsers();
    } catch (err) {
      window.DZApp?.showToast(translateFirebaseError(err));
      banBtn.disabled = false;
    }
    return;
  }

  const delBtn = e.target.closest("[data-admin-delete]");
  if (delBtn) {
    const uid = delBtn.dataset.adminDelete;
    if (!window.confirm("هل أنت متأكد من حذف سجل هذا الحساب من قاعدة البيانات؟ (لحظره نهائيًا يُفضل زر حظر الحساب).")) return;
    delBtn.disabled = true;
    try {
      await deleteDoc(doc(db, "users", uid));
      window.DZApp?.showToast("تم حذف سجل الحساب بنجاح.");
      await fetchAllUsers();
    } catch (err) {
      window.DZApp?.showToast(translateFirebaseError(err));
      delBtn.disabled = false;
    }
    return;
  }

  const editBtn = e.target.closest("[data-admin-edit]");
  if (editBtn) {
    const uid = editBtn.dataset.adminEdit;
    const userObj = allUsersCache.find((u) => u.id === uid);
    if (!userObj) return;
    els.editUid.value = uid;
    els.editUserLabel.textContent = `${userObj.displayName || "تلميذ"} (${userObj.email || ""})`;
    els.editStars.value = String(Number(userObj.stars) || 0);
    els.editLevel.value = userObj.level === "2am" ? "2am" : "1am";
    els.editModal.classList.remove("hidden");
  }
});

// Edit Modal Handlers
function closeEditModal() {
  els.editModal.classList.add("hidden");
}
els.editClose.addEventListener("click", closeEditModal);
els.editCancel.addEventListener("click", closeEditModal);
els.editModal.addEventListener("click", (e) => {
  if (e.target === els.editModal) closeEditModal();
});

els.editSave.addEventListener("click", async () => {
  const uid = els.editUid.value;
  if (!uid) return;
  const stars = Math.max(0, Number(els.editStars.value) || 0);
  const level = els.editLevel.value;
  els.editSave.disabled = true;
  try {
    await updateDoc(doc(db, "users", uid), { stars, level });
    closeEditModal();
    window.DZApp?.showToast("تم تحديث بيانات التلميذ بنجاح.");
    await fetchAllUsers();
  } catch (err) {
    window.DZApp?.showToast(translateFirebaseError(err));
  } finally {
    els.editSave.disabled = false;
  }
});

els.resetProgressBtn.addEventListener("click", async () => {
  const uid = els.editUid.value;
  if (!uid) return;
  if (!window.confirm("تصفير جميع الدروس المكتملة والاختبارات والنجوم لهذا التلميذ؟")) return;
  try {
    await updateDoc(doc(db, "users", uid), {
      stars: 0,
      completedLessons: [],
      completedQuizzes: [],
      rewardedQuestions: []
    });
    closeEditModal();
    window.DZApp?.showToast("تم تصفير تقدم الحساب بنجاح.");
    await fetchAllUsers();
  } catch (err) {
    window.DZApp?.showToast(translateFirebaseError(err));
  }
});

window.addEventListener("hashchange", () => {
  if (window.location.hash === "#admin" && isCurrentUserAdmin) {
    openAdminDashboard();
  }
});

window.DZAuth = { syncProgress, openAdminDashboard };
