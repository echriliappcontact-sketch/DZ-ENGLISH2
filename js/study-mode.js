/* =========================================
   DZ ENGLISH - Study Focus Mode Engine
   ========================================= */

(function () {
  const state = {
    active: false,
    selectedMinutes: 25,
    remainingSeconds: 25 * 60,
    pin: '',
    violations: 0,
    timerId: null,
    suppressFullscreenAlert: false
  };

  const els = {
    modal: document.getElementById('study-modal'),
    openModalBtn: document.getElementById('open-study-modal-btn'),
    promoBtn: document.getElementById('promo-study-btn'),
    closeModalBtn: document.getElementById('close-study-modal-btn'),
    cancelBtn: document.getElementById('cancel-study-btn'),
    startBtn: document.getElementById('start-study-btn'),
    durationBtns: document.querySelectorAll('.duration-btn'),
    pinInput: document.getElementById('parent-pin-input'),
    activeBar: document.getElementById('study-active-bar'),
    timerDisplay: document.getElementById('study-timer-display'),
    violationsCount: document.getElementById('violations-count'),
    exitBtn: document.getElementById('exit-study-btn'),
    warningOverlay: document.getElementById('focus-warning-overlay'),
    overlayViolationsNum: document.getElementById('overlay-violations-num'),
    resumeBtn: document.getElementById('resume-study-btn')
  };

  function playAlertBeep() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(360, ctx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (_) {}
  }

  function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function enterFullscreen() {
    const el = document.documentElement;
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    }
  }

  function exitFullscreen() {
    state.suppressFullscreenAlert = true;
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    }
    setTimeout(() => {
      state.suppressFullscreenAlert = false;
    }, 500);
  }

  function openModal() {
    if (state.active) {
      window.DZApp?.showToast('وضع التركيز مُفعّل حاليًا بالفعل!');
      return;
    }
    els.pinInput.value = '';
    els.modal.classList.remove('hidden');
  }

  function closeModal() {
    els.modal.classList.add('hidden');
  }

  function startSession() {
    const rawPin = els.pinInput.value.trim();
    if (rawPin && !/^\d{4}$/.test(rawPin)) {
      window.DZApp?.showToast('الرجاء إدخال 4 أرقام للرمز السري أو تركه فارغًا');
      return;
    }

    state.active = true;
    state.pin = rawPin;
    state.violations = 0;
    state.remainingSeconds = state.selectedMinutes * 60;

    els.violationsCount.textContent = '0';
    els.timerDisplay.textContent = formatTime(state.remainingSeconds);
    els.activeBar.classList.remove('hidden');
    closeModal();
    enterFullscreen();

    window.DZApp?.showToast(`بدأت جلسة التركيز لمدة ${state.selectedMinutes} دقيقة. بالتوفيق!`);

    clearInterval(state.timerId);
    state.timerId = setInterval(() => {
      state.remainingSeconds -= 1;
      els.timerDisplay.textContent = formatTime(Math.max(0, state.remainingSeconds));
      if (state.remainingSeconds <= 0) {
        completeSession();
      }
    }, 1000);
  }

  function completeSession() {
    const hadNoDistractions = state.violations === 0;
    stopSessionCleanup();
    if (hadNoDistractions) {
      window.DZApp?.addStars(5);
      window.DZApp?.showToast('أحسنت! أنهيت جلسة التركيز بدون تشتت (+5 نجوم)');
    } else {
      window.DZApp?.addStars(2);
      window.DZApp?.showToast('انتهت جلسة الدراسة! (+2 نجوم)');
    }
  }

  function stopSessionCleanup() {
    state.active = false;
    state.pin = '';
    clearInterval(state.timerId);
    state.timerId = null;
    els.activeBar.classList.add('hidden');
    els.warningOverlay.classList.add('hidden');
    exitFullscreen();
  }

  function requestExit() {
    if (!state.active) return;
    if (state.pin) {
      const entered = window.prompt('أدخل الرمز السري (4 أرقام) لإنهاء وضع التركيز:');
      if (entered === null) return;
      if (entered.trim() !== state.pin) {
        window.DZApp?.showToast('الرمز السري غير صحيح! استمر في الدراسة.');
        playAlertBeep();
        return;
      }
    }
    stopSessionCleanup();
    window.DZApp?.showToast('تم إنهاء وضع التركيز.');
  }

  function triggerDistractionWarning() {
    if (!state.active) return;
    state.violations += 1;
    els.violationsCount.textContent = String(state.violations);
    els.overlayViolationsNum.textContent = String(state.violations);
    els.warningOverlay.classList.remove('hidden');
    playAlertBeep();
  }

  // Event Listeners
  els.openModalBtn?.addEventListener('click', openModal);
  els.promoBtn?.addEventListener('click', openModal);
  els.closeModalBtn?.addEventListener('click', closeModal);
  els.cancelBtn?.addEventListener('click', closeModal);
  els.startBtn?.addEventListener('click', startSession);
  els.exitBtn?.addEventListener('click', requestExit);

  els.resumeBtn?.addEventListener('click', () => {
    els.warningOverlay.classList.add('hidden');
    enterFullscreen();
  });

  els.modal?.addEventListener('click', (e) => {
    if (e.target === els.modal) closeModal();
  });

  els.durationBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      els.durationBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.selectedMinutes = Number(btn.dataset.mins) || 25;
    });
  });

  // Detect tab switch / leaving app
  document.addEventListener('visibilitychange', () => {
    if (state.active && document.hidden) {
      triggerDistractionWarning();
    }
  });

  // Detect exiting fullscreen prematurely
  document.addEventListener('fullscreenchange', () => {
    if (state.active && !document.fullscreenElement && !state.suppressFullscreenAlert) {
      triggerDistractionWarning();
    }
  });

  // Warn before closing tab during active session
  window.addEventListener('beforeunload', (e) => {
    if (state.active) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  window.StudyMode = { openModal, requestExit };
})();
