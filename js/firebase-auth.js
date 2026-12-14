/* =========================================
   DZ ENGLISH - Firebase Auth, Profile, Reset & Admin
   ========================================= */

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  EmailAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  updatePassword,
  verifyBeforeUpdateEmail,
  linkWithCredential,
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
auth.languageCode = "ar";
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

let currentUser = null;
let currentProfileData = null;
let isCurrentUserAdmin = false;
let unsubscribeUserDoc = null;
let allUsersCache = [];
let activeAdminFilter = "all";
let pendingPhotoData = undefined;
let forgotCooldownTimer = null;
let forgotCooldownSeconds = 0;

const els = {
  landingPage: document.getElementById("landing-page"),
  landingThemeBtn: document.getElementById("landing-theme-btn"),
  backToLandingBtn: document.getElementById("back-to-landing-btn"),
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
  regFirstName: document.getElementById("reg-first-name"),
  regLastName: document.getElementById("reg-last-name"),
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
  openProfileBtn: document.getElementById("open-profile-btn"),
  userAvatarBox: document.getElementById("user-avatar-box"),
  userShortName: document.getElementById("user-short-name"),
  logoutBtn: document.getElementById("logout-btn"),

  // Forgot Password Modal
  forgotModal: document.getElementById("forgot-modal"),
  forgotModalClose: document.getElementById("forgot-modal-close"),
  forgotModalCancel: document.getElementById("forgot-modal-cancel"),
  forgotForm: document.getElementById("forgot-form"),
  forgotEmailInput: document.getElementById("forgot-email-input"),
  forgotMsg: document.getElementById("forgot-msg"),
  forgotSendBtn: document.getElementById("forgot-send-btn"),
  forgotTips: document.getElementById("forgot-tips"),
  profileForgotCurPwdBtn: document.getElementById("profile-forgot-cur-pwd-btn"),

  // Profile Modal
  profileModal: document.getElementById("profile-modal"),
  profileModalClose: document.getElementById("profile-modal-close"),
  profileTabInfo: document.getElementById("profile-tab-info"),
  profileTabSecurity: document.getElementById("profile-tab-security"),
  profilePanelInfo: document.getElementById("profile-panel-info"),
  profilePanelSecurity: document.getElementById("profile-panel-security"),
  profileInfoMsg: document.getElementById("profile-info-msg"),
  profileSecMsg: document.getElementById("profile-sec-msg"),
  profileAvatarPreview: document.getElementById("profile-avatar-preview"),
  profilePhotoInput: document.getElementById("profile-photo-input"),
  profilePickPhotoBtn: document.getElementById("profile-pick-photo-btn"),
  profileRemovePhotoBtn: document.getElementById("profile-remove-photo-btn"),
  profileFirstName: document.getElementById("profile-first-name"),
  profileLastName: document.getElementById("profile-last-name"),
  profileLevel: document.getElementById("profile-level"),
  profileSaveInfoBtn: document.getElementById("profile-save-info-btn"),
  profileCurrentEmail: document.getElementById("profile-current-email"),
  profileNewEmail: document.getElementById("profile-new-email"),
  profileEmailCurPwdGroup: document.getElementById("profile-email-cur-pwd-group"),
  profileEmailCurPwd: document.getElementById("profile-email-cur-pwd"),
  profileUpdateEmailBtn: document.getElementById("profile-update-email-btn"),
  profilePwdCurGroup: document.getElementById("profile-pwd-cur-group"),
  profilePwdCurrent: document.getElementById("profile-pwd-current"),
  profilePwdNew: document.getElementById("profile-pwd-new"),
  profilePwdConfirm: document.getElementById("profile-pwd-confirm"),
  profilePwdStrengthFill: document.getElementById("profile-pwd-strength-fill"),
  profilePwdStrengthLabel: document.getElementById("profile-pwd-strength-label"),
  profileUpdatePwdBtn: document.getElementById("profile-update-pwd-btn"),

  // Admin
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

function isSafePhotoUrl(url) {
  return typeof url === "string" && (url.startsWith("data:image/") || url.startsWith("https://"));
}

function renderAvatarHtml(photoUrl, fallbackName) {
  if (isSafePhotoUrl(photoUrl)) {
    return `<img src="${escapeHtml(photoUrl)}" alt="Avatar" />`;
  }
  const letter = (fallbackName || "U").trim().charAt(0).toUpperCase() || "U";
  return escapeHtml(letter);
}

function splitFullName(fullName) {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

function hasPasswordProvider(user) {
  return Boolean(user?.providerData?.some((p) => p.providerId === "password"));
}

function showMsg(el, msg, isSuccess = false) {
  if (!el) return;
  el.textContent = msg;
  el.className = isSuccess ? "auth-success" : "auth-error";
}

function clearMsg(el) {
  if (!el) return;
  el.textContent = "";
  el.className = "hidden";
}

function translateFirebaseError(err) {
  const code = err?.code || "";
  if (code === "auth/email-already-in-use") return "هذا البريد الإلكتروني مستخدم بالفعل في حساب آخر.";
  if (code === "auth/invalid-email") return "صيغة البريد الإلكتروني غير صحيحة.";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
  }
  if (code === "auth/weak-password") return "كلمة المرور ضعيفة جدًا. استخدم كلمة مرور أقوى.";
  if (code === "auth/requires-recent-login") return "لأسباب أمنية، يرجى تسجيل الخروج ثم الدخول مجددًا والمحاولة.";
  if (code === "auth/too-many-requests") return "محاولات كثيرة متتالية. انتظر قليلاً ثم أعد المحاولة.";
  if (code === "auth/popup-closed-by-user") return "تم إغلاق نافذة Google قبل إكمال العملية.";
  if (code === "auth/popup-blocked") return "المتصفح منع النافذة المنبثقة. اسمح بالنوافذ المنبثقة وأعد المحاولة.";
  if (code === "auth/unauthorized-domain") return "نطاق الموقع غير مضاف في Authorized domains داخل Firebase.";
  if (code === "permission-denied") return "صلاحيات Firestore Rules تمنع هذه العملية.";
  return err?.message || "حدث خطأ غير متوقع. حاول مجددًا.";
}

/* ---------- Image Compression for Free Avatar Storage ---------- */
function compressAvatarFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("يرجى اختيار ملف صورة صالح (JPG / PNG / WebP)."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("تعذر قراءة الصورة."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("ملف الصورة غير مدعوم."));
      img.onload = () => {
        const size = 180;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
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

  els.strengthFill.style.width = `${(score / 5) * 100}%`;
  if (!pwd) {
    els.strengthFill.style.backgroundColor = "transparent";
    els.strengthLabel.textContent = "قوة كلمة المرور: بانتظار الإدخال";
  } else if (score <= 2) {
    els.strengthFill.style.backgroundColor = "#EF4444";
    els.strengthLabel.textContent = "قوة كلمة المرور: ضعيفة";
  } else if (score <= 4) {
    els.strengthFill.style.backgroundColor = "#F59E0B";
    els.strengthLabel.textContent = "قوة كلمة المرور: متوسطة (أكمل الشروط المتبقية)";
  } else {
    els.strengthFill.style.backgroundColor = "#10B981";
    els.strengthLabel.textContent = "قوة كلمة المرور: قوية وممتازة ✓";
  }
}

function updateProfilePasswordMeter() {
  const pwd = els.profilePwdNew.value;
  const { score } = evaluatePassword(pwd);
  els.profilePwdStrengthFill.style.width = `${(score / 5) * 100}%`;
  if (!pwd) {
    els.profilePwdStrengthFill.style.backgroundColor = "transparent";
    els.profilePwdStrengthLabel.textContent = "قوة كلمة المرور الجديدة: بانتظار الإدخال";
  } else if (score <= 2) {
    els.profilePwdStrengthFill.style.backgroundColor = "#EF4444";
    els.profilePwdStrengthLabel.textContent = "ضعيفة (يجب 8 أحرف + كبير + صغير + رقم + رمز)";
  } else if (score <= 4) {
    els.profilePwdStrengthFill.style.backgroundColor = "#F59E0B";
    els.profilePwdStrengthLabel.textContent = "متوسطة (أكمل الشروط: كبير، صغير، رقم، رمز، 8 أحرف)";
  } else {
    els.profilePwdStrengthFill.style.backgroundColor = "#10B981";
    els.profilePwdStrengthLabel.textContent = "كلمة مرور قوية وممتازة ✓";
  }
}

els.regPwd.addEventListener("input", updatePasswordMeter);
els.profilePwdNew.addEventListener("input", updateProfilePasswordMeter);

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
  clearMsg(els.loginError);
  clearMsg(els.regError);
}

els.tabLogin.addEventListener("click", () => switchAuthTab("login"));
els.tabRegister.addEventListener("click", () => switchAuthTab("register"));

/* =========================================
   FORGOT PASSWORD MODAL & RESET LINK ENGINE
   ========================================= */
function startForgotCooldown(seconds = 60) {
  clearInterval(forgotCooldownTimer);
  forgotCooldownSeconds = seconds;
  els.forgotSendBtn.disabled = true;
  els.forgotSendBtn.textContent = `إعادة الإرسال بعد ${forgotCooldownSeconds} ثانية`;

  forgotCooldownTimer = setInterval(() => {
    forgotCooldownSeconds -= 1;
    if (forgotCooldownSeconds <= 0) {
      clearInterval(forgotCooldownTimer);
      forgotCooldownTimer = null;
      els.forgotSendBtn.disabled = false;
      els.forgotSendBtn.textContent = "إعادة إرسال رابط تغيير كلمة المرور";
    } else {
      els.forgotSendBtn.textContent = `إعادة الإرسال بعد ${forgotCooldownSeconds} ثانية`;
    }
  }, 1000);
}

function openForgotModal(prefillEmail = "") {
  if (!els.forgotModal) return;
  clearMsg(els.forgotMsg);
  els.forgotTips.classList.add("hidden");
  els.forgotEmailInput.value = prefillEmail || els.loginEmail.value.trim() || currentUser?.email || "";
  if (!forgotCooldownTimer) {
    els.forgotSendBtn.disabled = false;
    els.forgotSendBtn.textContent = "إرسال رابط تغيير كلمة المرور";
  }
  els.forgotModal.classList.remove("hidden");
  setTimeout(() => els.forgotEmailInput.focus(), 50);
}

function closeForgotModal() {
  els.forgotModal?.classList.add("hidden");
}

els.forgotBtn?.addEventListener("click", () => openForgotModal(els.loginEmail.value.trim()));
els.profileForgotCurPwdBtn?.addEventListener("click", () => openForgotModal(currentUser?.email || ""));
els.forgotModalClose?.addEventListener("click", closeForgotModal);
els.forgotModalCancel?.addEventListener("click", closeForgotModal);
els.forgotModal?.addEventListener("click", (e) => {
  if (e.target === els.forgotModal) closeForgotModal();
});

els.forgotForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMsg(els.forgotMsg);

  const email = els.forgotEmailInput.value.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showMsg(els.forgotMsg, "يرجى إدخال بريد إلكتروني صحيح.");
    return;
  }

  els.forgotSendBtn.disabled = true;
  els.forgotSendBtn.textContent = "جاري إرسال الرابط...";
  try {
    const actionCodeSettings = {
      url: window.location.origin + window.location.pathname,
      handleCodeInApp: false
    };
    try {
      await sendPasswordResetEmail(auth, email, actionCodeSettings);
    } catch (innerErr) {
      if (
        innerErr?.code === "auth/unauthorized-continue-uri" ||
        innerErr?.code === "auth/invalid-continue-uri"
      ) {
        await sendPasswordResetEmail(auth, email);
      } else {
        throw innerErr;
      }
    }

    showMsg(
      els.forgotMsg,
      `تم إرسال رابط تغيير كلمة المرور إلى (${email}). إذا كان البريد مسجلاً لدينا ستصلك الرسالة خلال لحظات.`,
      true
    );
    els.forgotTips.classList.remove("hidden");
    window.DZApp?.showToast("تم إرسال رابط تغيير كلمة المرور إلى بريدك.");
    startForgotCooldown(60);
  } catch (err) {
    showMsg(els.forgotMsg, translateFirebaseError(err));
    els.forgotSendBtn.disabled = false;
    els.forgotSendBtn.textContent = "إرسال رابط تغيير كلمة المرور";
  }
});

/* ---------- Firestore User Document Management ---------- */
async function ensureUserDocument(user, extraProfile = {}) {
  const isAdmin = (user.email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase();
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    const provider = user.providerData?.[0]?.providerId === "google.com" ? "google" : "email";
    const split = splitFullName(user.displayName || (user.email ? user.email.split("@")[0] : "Student"));
    const firstName = extraProfile.firstName ?? split.firstName;
    const lastName = extraProfile.lastName ?? split.lastName;
    const displayName = `${firstName} ${lastName}`.trim() || "Student";

    const newDoc = {
      uid: user.uid,
      email: (user.email || "").toLowerCase(),
      firstName,
      lastName,
      displayName,
      photoData: user.photoURL || "",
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
    const patch = { lastLoginAt: serverTimestamp() };
    const authEmail = (user.email || "").toLowerCase();
    if (authEmail && existing.email !== authEmail) {
      patch.email = authEmail;
    }
    try {
      await updateDoc(ref, patch);
    } catch (_) {
      try {
        await updateDoc(ref, { lastLoginAt: serverTimestamp() });
      } catch (__) {}
    }
  }
  return existing;
}

/* ---------- Auth Actions ---------- */
els.loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMsg(els.loginError);
  els.loginSubmitBtn.disabled = true;
  els.loginSubmitBtn.textContent = "جاري الدخول...";
  try {
    await signInWithEmailAndPassword(auth, els.loginEmail.value.trim(), els.loginPwd.value);
  } catch (err) {
    showMsg(els.loginError, translateFirebaseError(err));
  } finally {
    els.loginSubmitBtn.disabled = false;
    els.loginSubmitBtn.textContent = "دخول إلى المنصة";
  }
});

els.registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMsg(els.regError);

  const firstName = els.regFirstName.value.trim();
  const lastName = els.regLastName.value.trim();
  const fullName = `${firstName} ${lastName}`.trim();
  const level = els.regLevel.value;
  const email = els.regEmail.value.trim();
  const pwd = els.regPwd.value;
  const confirmPwd = els.regConfirm.value;

  if (firstName.length < 2 || lastName.length < 2) {
    showMsg(els.regError, "يرجى إدخال الاسم واللقب بشكل صحيح.");
    return;
  }
  if (!evaluatePassword(pwd).isValid) {
    showMsg(els.regError, "يجب أن تستوفي كلمة المرور جميع شروط القوة الخمسة.");
    return;
  }
  if (pwd !== confirmPwd) {
    showMsg(els.regError, "كلمتا المرور غير متطابقتين.");
    return;
  }

  els.regSubmitBtn.disabled = true;
  els.regSubmitBtn.textContent = "جاري إنشاء الحساب...";
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pwd);
    await updateProfile(cred.user, { displayName: fullName });
    await ensureUserDocument(cred.user, { firstName, lastName, level });
    window.DZApp?.showToast("تم إنشاء حسابك بنجاح! أهلاً بك في DZ ENGLISH");
  } catch (err) {
    showMsg(els.regError, translateFirebaseError(err));
  } finally {
    els.regSubmitBtn.disabled = false;
    els.regSubmitBtn.textContent = "إنشاء الحساب والدخول";
  }
});

els.googleBtn.addEventListener("click", async () => {
  clearMsg(els.loginError);
  clearMsg(els.regError);
  els.googleBtn.disabled = true;
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserDocument(cred.user);
  } catch (err) {
    const msg = translateFirebaseError(err);
    showMsg(els.loginError, msg);
    showMsg(els.regError, msg);
  } finally {
    els.googleBtn.disabled = false;
  }
});

async function handleLogout() {
  closeProfileModal();
  closeForgotModal();
  if (unsubscribeUserDoc) {
    unsubscribeUserDoc();
    unsubscribeUserDoc = null;
  }
  await signOut(auth);
  window.DZApp?.showToast("تم تسجيل الخروج بنجاح.");
}

els.logoutBtn.addEventListener("click", handleLogout);
els.bannedLogoutBtn.addEventListener("click", handleLogout);

/* =========================================
   PROFILE / ACCOUNT SETTINGS LOGIC
   ========================================= */
function switchProfileTab(tab) {
  const isInfo = tab === "info";
  els.profileTabInfo.classList.toggle("active", isInfo);
  els.profileTabSecurity.classList.toggle("active", !isInfo);
  els.profilePanelInfo.classList.toggle("hidden", !isInfo);
  els.profilePanelSecurity.classList.toggle("hidden", isInfo);
  clearMsg(els.profileInfoMsg);
  clearMsg(els.profileSecMsg);
}

els.profileTabInfo.addEventListener("click", () => switchProfileTab("info"));
els.profileTabSecurity.addEventListener("click", () => switchProfileTab("security"));

function openProfileModal() {
  if (!currentUser) return;
  pendingPhotoData = undefined;
  clearMsg(els.profileInfoMsg);
  clearMsg(els.profileSecMsg);

  const data = currentProfileData || {};
  const split = splitFullName(data.displayName || currentUser.displayName || "");
  const firstName = data.firstName || split.firstName;
  const lastName = data.lastName || split.lastName;
  const photo = data.photoData || currentUser.photoURL || "";

  els.profileFirstName.value = firstName;
  els.profileLastName.value = lastName;
  els.profileLevel.value = data.level === "2am" ? "2am" : "1am";
  els.profileAvatarPreview.innerHTML = renderAvatarHtml(photo, `${firstName} ${lastName}`);
  els.profilePhotoInput.value = "";

  els.profileCurrentEmail.textContent = currentUser.email || "";
  els.profileNewEmail.value = "";
  els.profileEmailCurPwd.value = "";
  els.profilePwdCurrent.value = "";
  els.profilePwdNew.value = "";
  els.profilePwdConfirm.value = "";
  updateProfilePasswordMeter();

  const hasPwd = hasPasswordProvider(currentUser);
  els.profileEmailCurPwdGroup.classList.toggle("hidden", !hasPwd);
  els.profilePwdCurGroup.classList.toggle("hidden", !hasPwd);
  els.profileUpdatePwdBtn.textContent = hasPwd ? "تحديث كلمة المرور" : "إضافة كلمة مرور للحساب";

  switchProfileTab("info");
  els.profileModal.classList.remove("hidden");
}

function closeProfileModal() {
  els.profileModal.classList.add("hidden");
}

els.openProfileBtn.addEventListener("click", openProfileModal);
els.profileModalClose.addEventListener("click", closeProfileModal);
els.profileModal.addEventListener("click", (e) => {
  if (e.target === els.profileModal) closeProfileModal();
});

els.profilePickPhotoBtn.addEventListener("click", () => els.profilePhotoInput.click());

els.profilePhotoInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  clearMsg(els.profileInfoMsg);
  try {
    const compressed = await compressAvatarFile(file);
    pendingPhotoData = compressed;
    els.profileAvatarPreview.innerHTML = renderAvatarHtml(compressed, els.profileFirstName.value);
    showMsg(els.profileInfoMsg, "تم تجهيز الصورة بنجاح. اضغط «حفظ الاسم والصورة» لتأكيدها.", true);
  } catch (err) {
    showMsg(els.profileInfoMsg, err.message || "تعذر تحميل الصورة.");
  }
});

els.profileRemovePhotoBtn.addEventListener("click", () => {
  pendingPhotoData = "";
  els.profilePhotoInput.value = "";
  const full = `${els.profileFirstName.value} ${els.profileLastName.value}`.trim();
  els.profileAvatarPreview.innerHTML = renderAvatarHtml("", full);
  showMsg(els.profileInfoMsg, "سيتم حذف الصورة عند الضغط على «حفظ الاسم والصورة».", true);
});

els.profileSaveInfoBtn.addEventListener("click", async () => {
  if (!currentUser) return;
  clearMsg(els.profileInfoMsg);

  const firstName = els.profileFirstName.value.trim();
  const lastName = els.profileLastName.value.trim();
  const displayName = `${firstName} ${lastName}`.trim();
  const level = els.profileLevel.value;

  if (firstName.length < 2 || lastName.length < 2) {
    showMsg(els.profileInfoMsg, "يرجى إدخال الاسم واللقب (حرفان على الأقل لكل خانة).");
    return;
  }

  els.profileSaveInfoBtn.disabled = true;
  els.profileSaveInfoBtn.textContent = "جاري الحفظ...";
  try {
    const payload = { firstName, lastName, displayName, level };
    if (pendingPhotoData !== undefined) {
      payload.photoData = pendingPhotoData;
    }

    await updateDoc(doc(db, "users", currentUser.uid), payload);
    await updateProfile(currentUser, { displayName });
    pendingPhotoData = undefined;
    showMsg(els.profileInfoMsg, "تم حفظ التعديلات بنجاح ✓", true);
    window.DZApp?.showToast("تم تحديث بيانات حسابك بنجاح.");
  } catch (err) {
    showMsg(els.profileInfoMsg, translateFirebaseError(err));
  } finally {
    els.profileSaveInfoBtn.disabled = false;
    els.profileSaveInfoBtn.textContent = "حفظ الاسم والصورة";
  }
});

async function reauthenticateActiveUser(passwordInput) {
  if (hasPasswordProvider(currentUser)) {
    if (!passwordInput) {
      throw new Error("يرجى إدخال كلمة المرور الحالية للتأكيد.");
    }
    const cred = EmailAuthProvider.credential(currentUser.email, passwordInput);
    await reauthenticateWithCredential(currentUser, cred);
  } else {
    await reauthenticateWithPopup(currentUser, googleProvider);
  }
}

els.profileUpdateEmailBtn.addEventListener("click", async () => {
  if (!currentUser) return;
  clearMsg(els.profileSecMsg);

  const newEmail = els.profileNewEmail.value.trim().toLowerCase();
  const curPwd = els.profileEmailCurPwd.value;

  if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    showMsg(els.profileSecMsg, "يرجى إدخال بريد إلكتروني جديد صحيح.");
    return;
  }
  if (newEmail === (currentUser.email || "").toLowerCase()) {
    showMsg(els.profileSecMsg, "البريد الجديد مطابق لبريدك الحالي.");
    return;
  }

  els.profileUpdateEmailBtn.disabled = true;
  els.profileUpdateEmailBtn.textContent = "جاري الإرسال...";
  try {
    await reauthenticateActiveUser(curPwd);
    await verifyBeforeUpdateEmail(currentUser, newEmail);
    els.profileNewEmail.value = "";
    els.profileEmailCurPwd.value = "";
    showMsg(
      els.profileSecMsg,
      `تم إرسال رابط تأكيد إلى (${newEmail}). افتح بريدك الجديد واضغط على الرابط ليتم اعتماد الإيميل الجديد فورًا.`,
      true
    );
    window.DZApp?.showToast("تم إرسال رابط تأكيد البريد الجديد.");
  } catch (err) {
    showMsg(els.profileSecMsg, translateFirebaseError(err));
  } finally {
    els.profileUpdateEmailBtn.disabled = false;
    els.profileUpdateEmailBtn.textContent = "إرسال رابط تأكيد وتحديث الإيميل";
  }
});

els.profileUpdatePwdBtn.addEventListener("click", async () => {
  if (!currentUser) return;
  clearMsg(els.profileSecMsg);

  const curPwd = els.profilePwdCurrent.value;
  const newPwd = els.profilePwdNew.value;
  const confirmPwd = els.profilePwdConfirm.value;
  const hasPwd = hasPasswordProvider(currentUser);

  if (!evaluatePassword(newPwd).isValid) {
    showMsg(els.profileSecMsg, "كلمة المرور الجديدة يجب أن تحتوي على 8 أحرف، حرف كبير، حرف صغير، رقم، ورمز خاص.");
    return;
  }
  if (newPwd !== confirmPwd) {
    showMsg(els.profileSecMsg, "كلمتا المرور الجديدتان غير متطابقتين.");
    return;
  }

  els.profileUpdatePwdBtn.disabled = true;
  els.profileUpdatePwdBtn.textContent = "جاري التحديث...";
  try {
    await reauthenticateActiveUser(curPwd);
    if (hasPwd) {
      await updatePassword(currentUser, newPwd);
    } else {
      const emailCred = EmailAuthProvider.credential(currentUser.email, newPwd);
      await linkWithCredential(currentUser, emailCred);
    }
    els.profilePwdCurrent.value = "";
    els.profilePwdNew.value = "";
    els.profilePwdConfirm.value = "";
    updateProfilePasswordMeter();
    showMsg(els.profileSecMsg, "تم تحديث كلمة المرور بنجاح ✓", true);
    window.DZApp?.showToast("تم تحديث كلمة المرور بنجاح.");
  } catch (err) {
    showMsg(els.profileSecMsg, translateFirebaseError(err));
  } finally {
    els.profileUpdatePwdBtn.disabled = false;
    els.profileUpdatePwdBtn.textContent = hasPasswordProvider(currentUser) ? "تحديث كلمة المرور" : "إضافة كلمة مرور للحساب";
  }
});

/* ---------- Auth State Listener ---------- */
onAuthStateChanged(auth, async (user) => {
  if (unsubscribeUserDoc) {
    unsubscribeUserDoc();
    unsubscribeUserDoc = null;
  }

  currentUser = user;
  if (!user) {
    currentProfileData = null;
    isCurrentUserAdmin = false;
    document.body.classList.add("is-guest");
    els.adminNavBtn.classList.add("hidden");
    els.userMenuPill.classList.add("hidden");
    els.loading.classList.add("hidden");
    els.bannedBox.classList.add("hidden");
    els.authBox.classList.add("hidden");
    els.gate.classList.add("hidden");
    els.landingPage?.classList.remove("hidden");
    window.DZApp?.resetLocalSessionState();
    return;
  }

  isCurrentUserAdmin = (user.email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase();

  try {
    await ensureUserDocument(user);
  } catch (err) {
    els.loading.classList.add("hidden");
    els.authBox.classList.remove("hidden");
    showMsg(els.loginError, translateFirebaseError(err));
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
    currentProfileData = data;

    if (data.status === "banned" && !isCurrentUserAdmin) {
      document.body.classList.add("is-guest");
      els.landingPage?.classList.add("hidden");
      els.loading.classList.add("hidden");
      els.authBox.classList.add("hidden");
      els.bannedBox.classList.remove("hidden");
      els.gate.classList.remove("hidden");
      els.userMenuPill.classList.add("hidden");
      els.adminNavBtn.classList.add("hidden");
      return;
    }

    document.body.classList.remove("is-guest");
    els.landingPage?.classList.add("hidden");
    els.loading.classList.add("hidden");
    els.bannedBox.classList.add("hidden");
    els.authBox.classList.add("hidden");
    els.gate.classList.add("hidden");

    const displayName = data.displayName || user.displayName || "Student";
    const photo = data.photoData || user.photoURL || "";
    els.userAvatarBox.innerHTML = renderAvatarHtml(photo, displayName);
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
    allUsersCache.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    updateAdminKPIs();
    renderAdminUsers();
  } catch (err) {
    els.adminUsersList.innerHTML = `<div class="auth-error">${escapeHtml(translateFirebaseError(err))}</div>`;
  }
}

function updateAdminKPIs() {
  els.statTotal.textContent = String(allUsersCache.length);
  els.statActive.textContent = String(allUsersCache.filter((u) => u.status !== "banned").length);
  els.statBanned.textContent = String(allUsersCache.filter((u) => u.status === "banned").length);
  els.statStars.textContent = String(allUsersCache.reduce((sum, u) => sum + (Number(u.stars) || 0), 0));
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
            <div class="admin-user-identity">
              <div class="admin-user-avatar">${renderAvatarHtml(u.photoData, u.displayName)}</div>
              <div>
                <div style="font-weight:800; font-size:1rem;">${escapeHtml(u.displayName || "بدون اسم")}</div>
                <div style="font-size:0.84rem; color:var(--text-muted); direction:ltr; text-align:right;">${escapeHtml(u.email || "")}</div>
                <div style="font-size:0.76rem; color:var(--text-muted); margin-top:3px;">
                  التسجيل: ${formatDate(u.createdAt)} &bull; آخر دخول: ${formatDate(u.lastLoginAt)} &bull; عبر: ${u.provider === "google" ? "Google" : "Email"}
                </div>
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
    if (!window.confirm("هل أنت متأكد من حذف سجل هذا الحساب من قاعدة البيانات؟")) return;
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


/* ---------- Landing Page Navigation & Demo ---------- */
function openAuthGate(mode = "login") {
  switchAuthTab(mode);
  els.loading.classList.add("hidden");
  els.bannedBox.classList.add("hidden");
  els.authBox.classList.remove("hidden");
  els.gate.classList.remove("hidden");
}

function backToLanding() {
  if (currentUser) return;
  els.gate.classList.add("hidden");
  els.landingPage?.classList.remove("hidden");
}

document.querySelectorAll("[data-open-auth]").forEach((btn) => {
  btn.addEventListener("click", () => openAuthGate(btn.dataset.openAuth || "login"));
});

els.backToLandingBtn?.addEventListener("click", backToLanding);

els.landingThemeBtn?.addEventListener("click", () => {
  document.getElementById("theme-toggle-btn")?.click();
});

document.querySelectorAll("[data-landing-speak]").forEach((btn) => {
  btn.addEventListener("click", () => {
    window.DZApp?.speakText(btn.dataset.landingSpeak, btn);
  });
});

window.DZAuth = { syncProgress, openAdminDashboard, openProfileModal, openForgotModal, openAuthGate };
