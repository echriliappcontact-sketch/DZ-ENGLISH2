/* =========================================
   DZ ENGLISH - Main Interactive Engine
   ========================================= */

(function () {
  window.DZ_DATA = window.DZ_DATA || {};

  const STORAGE_KEY = 'dz_english_prefs_v2';

  const defaultState = {
    stars: 0,
    completedLessons: [],
    completedQuizzes: [],
    rewardedQuestions: [],
    theme: 'light',
    showArabic: true,
    accent: 'en-GB',
    speed: 0.95
  };

  let appState = loadPrefs();
  let isApplyingCloud = false;
  let currentYearId = null;
  let currentSeqId = null;
  let currentTab = 'lessons';
  let quizRuntime = null;
  let toastTimer = null;
  let activeSpeakBtn = null;
  let availableVoices = [];

  const els = {
    views: {
      home: document.getElementById('view-home'),
      sequences: document.getElementById('view-sequences'),
      detail: document.getElementById('view-detail'),
      admin: document.getElementById('view-admin')
    },
    brandHomeBtn: document.getElementById('brand-home-btn'),
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeIconMoon: document.getElementById('theme-icon-moon'),
    themeIconSun: document.getElementById('theme-icon-sun'),
    totalStars: document.getElementById('total-stars'),
    statLessonsDone: document.getElementById('stat-lessons-done'),
    statQuizzesDone: document.getElementById('stat-quizzes-done'),
    statStarsHome: document.getElementById('stat-stars-home'),
    meta1amSeq: document.getElementById('meta-1am-seq'),
    meta2amSeq: document.getElementById('meta-2am-seq'),
    levelCards: document.querySelectorAll('.level-card'),
    backToHomeBtn: document.getElementById('back-to-home-btn'),
    yearViewTitle: document.getElementById('year-view-title'),
    yearProgressPercent: document.getElementById('year-progress-percent'),
    yearProgressFill: document.getElementById('year-progress-fill'),
    sequencesList: document.getElementById('sequences-list'),
    backToSequencesBtn: document.getElementById('back-to-sequences-btn'),
    backYearLabel: document.getElementById('back-year-label'),
    detailSeqTag: document.getElementById('detail-seq-tag'),
    detailSeqTitle: document.getElementById('detail-seq-title'),
    detailSeqAr: document.getElementById('detail-seq-ar'),
    tabBtns: document.querySelectorAll('.tab-btn'),
    accentSelect: document.getElementById('accent-select'),
    speedSelect: document.getElementById('speed-select'),
    toggleArBtn: document.getElementById('toggle-ar-btn'),
    tabContent: document.getElementById('tab-content'),
    toast: document.getElementById('toast')
  };

  function loadPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        ...defaultState,
        theme: saved.theme || 'light',
        showArabic: typeof saved.showArabic === 'boolean' ? saved.showArabic : true,
        accent: saved.accent || 'en-GB',
        speed: saved.speed || 0.95
      };
    } catch (_) {
      return { ...defaultState };
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        theme: appState.theme,
        showArabic: appState.showArabic,
        accent: appState.accent,
        speed: appState.speed
      }));
    } catch (_) {}
  }

  function getProgressSnapshot() {
    return {
      stars: Number(appState.stars) || 0,
      completedLessons: [...appState.completedLessons],
      completedQuizzes: [...appState.completedQuizzes],
      rewardedQuestions: [...appState.rewardedQuestions]
    };
  }

  function saveProgress() {
    savePrefs();
    if (!isApplyingCloud && window.DZAuth?.syncProgress) {
      window.DZAuth.syncProgress(getProgressSnapshot());
    }
  }

  function loadCloudProgress(cloudData) {
    isApplyingCloud = true;
    appState.stars = Number(cloudData?.stars) || 0;
    appState.completedLessons = Array.isArray(cloudData?.completedLessons) ? [...cloudData.completedLessons] : [];
    appState.completedQuizzes = Array.isArray(cloudData?.completedQuizzes) ? [...cloudData.completedQuizzes] : [];
    appState.rewardedQuestions = Array.isArray(cloudData?.rewardedQuestions) ? [...cloudData.rewardedQuestions] : [];
    updateGlobalStats();
    if (!els.views.detail.classList.contains('hidden') && currentTab === 'lessons') {
      renderCurrentTab();
    }
    isApplyingCloud = false;
  }

  function resetLocalSessionState() {
    isApplyingCloud = true;
    appState.stars = 0;
    appState.completedLessons = [];
    appState.completedQuizzes = [];
    appState.rewardedQuestions = [];
    updateGlobalStats();
    showView('home');
    isApplyingCloud = false;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add('hidden');
    }, 3200);
  }

  function addStars(amount) {
    if (!amount || amount <= 0) return;
    appState.stars += amount;
    updateGlobalStats();
    saveProgress();
  }

  function applyTheme() {
    const isDark = appState.theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    els.themeIconMoon.classList.toggle('hidden', isDark);
    els.themeIconSun.classList.toggle('hidden', !isDark);
  }

  function applyArabicVisibility() {
    document.body.classList.toggle('hide-ar', !appState.showArabic);
    els.toggleArBtn.classList.toggle('active', appState.showArabic);
    els.toggleArBtn.innerHTML = `<span class="ar-inline">الترجمة العربية: ${appState.showArabic ? 'مفعّلة' : 'مخفية'}</span>`;
  }

  function updateGlobalStats() {
    els.totalStars.textContent = String(appState.stars);
    els.statStarsHome.textContent = String(appState.stars);
    els.statLessonsDone.textContent = String(appState.completedLessons.length);
    els.statQuizzesDone.textContent = String(appState.completedQuizzes.length);

    const count1 = window.DZ_DATA['1am']?.sequences?.length;
    const count2 = window.DZ_DATA['2am']?.sequences?.length;
    if (count1) els.meta1amSeq.textContent = `${count1} Sequences`;
    if (count2) els.meta2amSeq.textContent = `${count2} Sequences`;
  }

  /* ---------- Speech Engine ---------- */
  function loadVoices() {
    if (!('speechSynthesis' in window)) return;
    availableVoices = window.speechSynthesis.getVoices() || [];
  }

  if ('speechSynthesis' in window) {
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }

  function stopSpeaking() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (activeSpeakBtn) {
      activeSpeakBtn.classList.remove('speaking');
      activeSpeakBtn = null;
    }
  }

  function speakText(text, btnEl) {
    if (!('speechSynthesis' in window)) {
      showToast('متصفحك لا يدعم ميزة النطق الصوتي تلقائيًا.');
      return;
    }
    const wasSameBtn = activeSpeakBtn && activeSpeakBtn === btnEl;
    stopSpeaking();
    if (wasSameBtn) return;

    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = appState.accent || 'en-GB';
    utterance.lang = targetLang;
    utterance.rate = Number(appState.speed) || 0.95;

    const exactVoice = availableVoices.find((v) => v.lang === targetLang);
    const fallbackVoice = availableVoices.find((v) => v.lang.startsWith('en'));
    if (exactVoice || fallbackVoice) {
      utterance.voice = exactVoice || fallbackVoice;
    }

    if (btnEl) {
      activeSpeakBtn = btnEl;
      btnEl.classList.add('speaking');
    }
    utterance.onend = () => {
      if (btnEl) btnEl.classList.remove('speaking');
      if (activeSpeakBtn === btnEl) activeSpeakBtn = null;
    };
    utterance.onerror = () => {
      if (btnEl) btnEl.classList.remove('speaking');
      if (activeSpeakBtn === btnEl) activeSpeakBtn = null;
    };
    window.speechSynthesis.speak(utterance);
  }

  /* ---------- Navigation ---------- */
  function showView(viewKey) {
    stopSpeaking();
    Object.entries(els.views).forEach(([key, section]) => {
      if (!section) return;
      section.classList.toggle('hidden', key !== viewKey);
      section.classList.toggle('active', key === viewKey);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function getYearTotalLessons(yearData) {
    if (!yearData?.sequences) return { total: 0, done: 0 };
    let total = 0;
    let done = 0;
    yearData.sequences.forEach((seq) => {
      (seq.sections || []).forEach((sec) => {
        (sec.lessons || []).forEach((lesson) => {
          total += 1;
          if (appState.completedLessons.includes(lesson.id)) done += 1;
        });
      });
    });
    return { total, done };
  }

  function openYear(yearId) {
    currentYearId = yearId;
    const yearData = window.DZ_DATA[yearId];
    els.yearViewTitle.textContent = yearData?.title || (yearId === '1am' ? '1st Year (1AM)' : '2nd Year (2AM)');

    if (!yearData || !Array.isArray(yearData.sequences) || yearData.sequences.length === 0) {
      els.yearProgressPercent.textContent = '0%';
      els.yearProgressFill.style.width = '0%';
      els.sequencesList.innerHTML = `<div class="content-card ar-text" style="text-align:center;">لا توجد محاور مضافة بعد.</div>`;
      showView('sequences');
      return;
    }

    const stats = getYearTotalLessons(yearData);
    const percent = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;
    els.yearProgressPercent.textContent = `${percent}%`;
    els.yearProgressFill.style.width = `${percent}%`;

    els.sequencesList.innerHTML = yearData.sequences
      .map((seq, idx) => {
        const colorClass = seq.colorClass || `seq-color-${(idx % 3) + 1}`;
        const quizKey = `${yearId}-${seq.id}`;
        const quizDone = appState.completedQuizzes.includes(quizKey);
        return `
          <button class="sequence-card ${escapeHtml(colorClass)}" data-seq-id="${escapeHtml(seq.id)}">
            <div class="seq-num-circle">${escapeHtml(seq.number ?? idx + 1)}</div>
            <div class="seq-card-body">
              <div class="seq-card-kicker">Sequence ${escapeHtml(seq.number ?? idx + 1)} ${quizDone ? '&bull; &#10003; Quiz Done' : ''}</div>
              <div class="seq-card-title">${escapeHtml(seq.title)}</div>
              <div class="seq-card-ar ar-text">${escapeHtml(seq.titleAr || '')}</div>
            </div>
            <div class="level-arrow">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </div>
          </button>
        `;
      })
      .join('');

    showView('sequences');
  }

  function getCurrentSequence() {
    const yearData = window.DZ_DATA[currentYearId];
    return yearData?.sequences?.find((s) => s.id === currentSeqId) || null;
  }

  function openSequence(seqId) {
    currentSeqId = seqId;
    const yearData = window.DZ_DATA[currentYearId];
    const seq = getCurrentSequence();
    if (!seq) return;

    els.backYearLabel.textContent = yearData?.title || currentYearId.toUpperCase();
    els.detailSeqTag.textContent = `Sequence ${seq.number}`;
    els.detailSeqTitle.textContent = seq.title;
    els.detailSeqAr.textContent = seq.titleAr || '';

    setActiveTab('lessons');
    showView('detail');
  }

  function setActiveTab(tabName) {
    stopSpeaking();
    currentTab = tabName;
    els.tabBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tabName));
    renderCurrentTab();
  }

  function speakerIconSvg() {
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
  }

  function renderCurrentTab() {
    const seq = getCurrentSequence();
    if (!seq) return;
    if (currentTab === 'lessons') renderLessonsTab(seq);
    else if (currentTab === 'words') renderWordsTab(seq);
    else if (currentTab === 'grammar') renderGrammarTab(seq);
    else if (currentTab === 'read') renderReadTab(seq);
    else if (currentTab === 'quiz') initQuizTab(seq);
  }

  function renderLessonsTab(seq) {
    const aboutHtml = `
      <div class="content-card">
        <div class="content-card-title">
          <span>What is it about?</span>
          <button class="btn-listen" data-speak="${escapeHtml(seq.aboutEn)}">${speakerIconSvg()} Listen</button>
        </div>
        <p>${escapeHtml(seq.aboutEn)}</p>
        ${seq.aboutAr ? `<div class="ar-box ar-text ar-toggleable">${escapeHtml(seq.aboutAr)}</div>` : ''}
      </div>
    `;

    const sectionsHtml = (seq.sections || [])
      .map((sec) => {
        const rows = (sec.lessons || [])
          .map((lesson) => {
            const done = appState.completedLessons.includes(lesson.id);
            return `
              <div class="lesson-row">
                <div class="lesson-main">
                  <h4>${escapeHtml(lesson.title)}</h4>
                  <p>${escapeHtml(lesson.descEn)}</p>
                  ${lesson.descAr ? `<p class="ar-text ar-toggleable" style="color:var(--primary); font-weight:600; margin-top:3px;">${escapeHtml(lesson.descAr)}</p>` : ''}
                </div>
                <div class="lesson-right">
                  ${lesson.page ? `<span class="page-badge">${escapeHtml(lesson.page)}</span>` : ''}
                  <button class="done-check-btn ${done ? 'completed' : ''}" data-lesson-toggle="${escapeHtml(lesson.id)}" title="تحديد كمكتمل">&#10003;</button>
                </div>
              </div>
            `;
          })
          .join('');
        return `
          <div class="lesson-section-title">
            ${escapeHtml(sec.title)}
            ${sec.titleAr ? `<span class="ar-inline ar-toggleable muted-text" style="font-weight:600; margin-left:6px;">(${escapeHtml(sec.titleAr)})</span>` : ''}
          </div>
          ${rows}
        `;
      })
      .join('');

    els.tabContent.innerHTML = `
      ${aboutHtml}
      <div class="content-card">
        <div class="content-card-title">
          <span>Lessons in Your Book</span>
          <span class="ar-inline muted-text" style="font-size:0.8rem;">اضغط على &#10003; عند إتمام الدرس</span>
        </div>
        ${sectionsHtml}
      </div>
    `;
  }

  function renderWordsTab(seq) {
    const groupsHtml = (seq.vocabGroups || [])
      .map((group) => {
        const items = (group.words || [])
          .map((item) => `
            <div class="vocab-item">
              <div>
                <div class="vocab-word">${escapeHtml(item.word)}</div>
                ${item.defEn ? `<div class="vocab-en-def">${escapeHtml(item.defEn)}</div>` : ''}
                ${item.ar ? `<div class="vocab-ar ar-toggleable">${escapeHtml(item.ar)}</div>` : ''}
                ${item.example ? `<div class="vocab-example">Example: ${escapeHtml(item.example)}</div>` : ''}
              </div>
              <button class="btn-listen" data-speak="${escapeHtml(item.word)}">${speakerIconSvg()} Listen</button>
            </div>
          `)
          .join('');
        return `
          <div class="content-card">
            <div class="content-card-title">
              <span>${escapeHtml(group.title)}</span>
              ${group.titleAr ? `<span class="ar-inline ar-toggleable muted-text" style="font-size:0.86rem;">${escapeHtml(group.titleAr)}</span>` : ''}
            </div>
            ${items}
          </div>
        `;
      })
      .join('');
    els.tabContent.innerHTML = groupsHtml || `<div class="content-card ar-text">لا توجد مفردات مضافة بعد.</div>`;
  }

  function renderGrammarTab(seq) {
    const cardsHtml = (seq.grammar || [])
      .map((rule) => {
        const examplesHtml = (rule.examples || [])
          .map((ex) => `
            <div class="example-line">
              <div>
                <strong>${escapeHtml(ex.en)}</strong>
                ${ex.ar ? `<div class="ar-text ar-toggleable muted-text" style="font-size:0.84rem;">${escapeHtml(ex.ar)}</div>` : ''}
              </div>
              <button class="btn-listen" style="padding:5px 11px; font-size:0.78rem;" data-speak="${escapeHtml(ex.en)}">${speakerIconSvg()} Listen</button>
            </div>
          `)
          .join('');
        return `
          <div class="content-card">
            <div class="content-card-title">
              <span>${escapeHtml(rule.title)}</span>
              ${rule.titleAr ? `<span class="ar-inline ar-toggleable" style="color:var(--primary); font-size:0.9rem;">${escapeHtml(rule.titleAr)}</span>` : ''}
            </div>
            ${rule.explanationAr ? `<div class="ar-box ar-text ar-toggleable">${escapeHtml(rule.explanationAr)}</div>` : ''}
            ${rule.formula ? `<div class="grammar-formula">${escapeHtml(rule.formula)}</div>` : ''}
            ${examplesHtml}
            ${rule.tipAr ? `<div class="grammar-tip ar-text ar-toggleable"><strong>ملاحظة مهمة:</strong> ${escapeHtml(rule.tipAr)}</div>` : ''}
          </div>
        `;
      })
      .join('');
    els.tabContent.innerHTML = cardsHtml || `<div class="content-card ar-text">لا توجد قواعد مضافة بعد.</div>`;
  }

  function renderReadTab(seq) {
    const read = seq.reading;
    if (!read) {
      els.tabContent.innerHTML = `<div class="content-card ar-text">لا يوجد نص قرائي بعد.</div>`;
      return;
    }
    const questionsHtml = (read.questions || [])
      .map((item, qIdx) => {
        const opts = item.options
          .map((opt, optIdx) => `<button class="quiz-option" data-read-q="${qIdx}" data-read-opt="${optIdx}">${escapeHtml(opt)}</button>`)
          .join('');
        return `
          <div class="content-card" id="read-q-card-${qIdx}">
            <div class="quiz-question-text">${qIdx + 1}. ${escapeHtml(item.q)}</div>
            <div class="quiz-options">${opts}</div>
            <div id="read-feedback-${qIdx}" class="hidden"></div>
          </div>
        `;
      })
      .join('');

    els.tabContent.innerHTML = `
      <div class="content-card">
        <div class="content-card-title">
          <span>${escapeHtml(read.title || 'Reading Text')}</span>
          <span class="ar-inline muted-text" style="font-size:0.84rem;">اقرأ واستمع للنص</span>
        </div>
        <p class="reading-text">${escapeHtml(read.textEn)}</p>
        <div class="reading-controls">
          <button class="btn-listen" data-speak="${escapeHtml(read.textEn)}">${speakerIconSvg()} Listen to the text</button>
          <button class="btn-secondary" data-stop-speech="true">Stop Audio</button>
        </div>
        ${read.textAr ? `<div class="ar-box ar-text ar-toggleable" style="margin-top:14px;"><strong>الترجمة:</strong> ${escapeHtml(read.textAr)}</div>` : ''}
      </div>
      ${questionsHtml}
    `;
  }

  function initQuizTab(seq) {
    const questions = seq.quiz || [];
    if (questions.length === 0) {
      els.tabContent.innerHTML = `<div class="content-card ar-text">لا توجد أسئلة اختبار بعد.</div>`;
      return;
    }
    quizRuntime = { seqId: seq.id, questions, index: 0, score: 0, answered: false, mistakes: [] };
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    const qr = quizRuntime;
    const qObj = qr.questions[qr.index];
    const progressPct = Math.round((qr.index / qr.questions.length) * 100);
    const optionsHtml = qObj.options
      .map((opt, idx) => `<button class="quiz-option" data-quiz-opt="${idx}">${escapeHtml(opt)}</button>`)
      .join('');

    els.tabContent.innerHTML = `
      <div class="content-card">
        <div class="quiz-progress-header">
          <span>Question ${qr.index + 1} of ${qr.questions.length}</span>
          <span>Score: <strong>${qr.score}</strong></span>
        </div>
        <div class="progress-track" style="margin-bottom:18px;">
          <div class="progress-fill" style="width:${progressPct}%"></div>
        </div>
        <div class="quiz-question-text">${escapeHtml(qObj.q)}</div>
        <div class="quiz-options">${optionsHtml}</div>
        <div id="quiz-feedback" class="hidden"></div>
        <div id="quiz-next-wrap" class="quiz-next-wrap hidden">
          <button id="quiz-next-btn" class="btn-primary">
            ${qr.index + 1 === qr.questions.length ? 'Show Results &rsaquo;' : 'Next Question &rsaquo;'}
          </button>
        </div>
      </div>
    `;
  }

  function handleQuizAnswer(selectedIdx) {
    const qr = quizRuntime;
    if (!qr || qr.answered) return;
    qr.answered = true;

    const qObj = qr.questions[qr.index];
    const isCorrect = selectedIdx === qObj.correctIndex;
    const optionBtns = els.tabContent.querySelectorAll('[data-quiz-opt]');

    optionBtns.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === qObj.correctIndex) btn.classList.add('correct');
      else if (idx === selectedIdx && !isCorrect) btn.classList.add('wrong');
    });

    const uniqueQKey = `quiz-${currentYearId}-${currentSeqId}-${qr.index}`;
    if (isCorrect) {
      qr.score += 1;
      if (!appState.rewardedQuestions.includes(uniqueQKey)) {
        appState.rewardedQuestions.push(uniqueQKey);
        addStars(1);
      }
    } else {
      qr.mistakes.push({
        q: qObj.q,
        userAnswer: qObj.options[selectedIdx],
        correctAnswer: qObj.options[qObj.correctIndex],
        explanationAr: qObj.explanationAr
      });
    }

    const fb = document.getElementById('quiz-feedback');
    fb.className = `feedback-box ${isCorrect ? 'is-correct' : 'is-wrong'}`;
    fb.innerHTML = `
      <div class="feedback-title">
        ${isCorrect ? '&#10003; Correct! Well done.' : `&#10007; Not quite! The correct answer is: "${escapeHtml(qObj.options[qObj.correctIndex])}"`}
      </div>
      <div class="feedback-explain ar-text">
        <strong>${isCorrect ? 'التوضيح:' : 'لماذا كانت إجابتك خاطئة؟'}</strong>
        ${escapeHtml(qObj.explanationAr || 'تأكد من مراجعة القاعدة في تبويب Grammar.')}
      </div>
    `;
    document.getElementById('quiz-next-wrap').classList.remove('hidden');
  }

  function renderQuizSummary() {
    const qr = quizRuntime;
    const total = qr.questions.length;
    const percent = Math.round((qr.score / total) * 100);
    const quizKey = `${currentYearId}-${currentSeqId}`;

    if (!appState.completedQuizzes.includes(quizKey)) {
      appState.completedQuizzes.push(quizKey);
      updateGlobalStats();
      saveProgress();
    }

    let messageAr = 'عمل رائع! أتقنت هذا المحور بامتياز.';
    if (percent < 50) messageAr = 'بداية جيدة! راجع القواعد والمفردات ثم أعد الاختبار لتحسين نتيجتك.';
    else if (percent < 80) messageAr = 'جيد جدًا! راجع الأخطاء أدناه للوصول إلى العلامة الكاملة.';

    const mistakesHtml = qr.mistakes.length
      ? `
        <div class="content-card ar-text">
          <h3 style="margin-bottom:12px; color:var(--danger);">مراجعة أخطائك للتعلم منها (${qr.mistakes.length})</h3>
          ${qr.mistakes.map((m) => `
            <div style="padding:12px 0; border-bottom:1px dashed var(--border);">
              <div style="direction:ltr; text-align:left; font-weight:800; margin-bottom:4px;">${escapeHtml(m.q)}</div>
              <div style="font-size:0.88rem; color:var(--danger);">إجابتك: <strong dir="ltr">${escapeHtml(m.userAnswer)}</strong></div>
              <div style="font-size:0.88rem; color:var(--success);">الإجابة الصحيحة: <strong dir="ltr">${escapeHtml(m.correctAnswer)}</strong></div>
              <div class="ar-box" style="margin-top:6px;">${escapeHtml(m.explanationAr)}</div>
            </div>
          `).join('')}
        </div>
      `
      : '';

    els.tabContent.innerHTML = `
      <div class="content-card quiz-summary">
        <div class="score-circle">${percent}%</div>
        <h2 style="margin-bottom:6px;">You scored ${qr.score} / ${total}</h2>
        <p class="ar-text muted-text" style="text-align:center; margin-bottom:18px;">${messageAr}</p>
        <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
          <button id="retry-quiz-btn" class="btn-primary ar-inline">إعادة الاختبار</button>
          <button id="goto-grammar-btn" class="btn-secondary ar-inline">مراجعة القواعد</button>
        </div>
      </div>
      ${mistakesHtml}
    `;
  }

  /* ---------- Listeners ---------- */
  els.brandHomeBtn.addEventListener('click', () => showView('home'));
  els.backToHomeBtn.addEventListener('click', () => showView('home'));
  els.backToSequencesBtn.addEventListener('click', () => openYear(currentYearId));

  els.levelCards.forEach((card) => card.addEventListener('click', () => openYear(card.dataset.year)));
  els.sequencesList.addEventListener('click', (e) => {
    const card = e.target.closest('.sequence-card');
    if (card) openSequence(card.dataset.seqId);
  });
  els.tabBtns.forEach((btn) => btn.addEventListener('click', () => setActiveTab(btn.dataset.tab)));

  els.themeToggleBtn.addEventListener('click', () => {
    appState.theme = appState.theme === 'dark' ? 'light' : 'dark';
    savePrefs();
    applyTheme();
  });

  els.toggleArBtn.addEventListener('click', () => {
    appState.showArabic = !appState.showArabic;
    savePrefs();
    applyArabicVisibility();
  });

  els.accentSelect.value = appState.accent;
  els.speedSelect.value = String(appState.speed);
  els.accentSelect.addEventListener('change', (e) => { appState.accent = e.target.value; savePrefs(); });
  els.speedSelect.addEventListener('change', (e) => { appState.speed = Number(e.target.value); savePrefs(); });

  els.tabContent.addEventListener('click', (e) => {
    const speakBtn = e.target.closest('[data-speak]');
    if (speakBtn) { speakText(speakBtn.dataset.speak, speakBtn); return; }
    if (e.target.closest('[data-stop-speech]')) { stopSpeaking(); return; }

    const lessonBtn = e.target.closest('[data-lesson-toggle]');
    if (lessonBtn) {
      const id = lessonBtn.dataset.lessonToggle;
      const idx = appState.completedLessons.indexOf(id);
      if (idx === -1) {
        appState.completedLessons.push(id);
        lessonBtn.classList.add('completed');
        addStars(1);
        showToast('أحسنت! تم إكمال الدرس (+1 نجمة)');
      } else {
        appState.completedLessons.splice(idx, 1);
        lessonBtn.classList.remove('completed');
        updateGlobalStats();
        saveProgress();
      }
      return;
    }

    const readOptBtn = e.target.closest('[data-read-opt]');
    if (readOptBtn) {
      const qIdx = Number(readOptBtn.dataset.readQ);
      const optIdx = Number(readOptBtn.dataset.readOpt);
      const seq = getCurrentSequence();
      const qObj = seq?.reading?.questions?.[qIdx];
      if (!qObj) return;

      const card = document.getElementById(`read-q-card-${qIdx}`);
      const allBtns = card.querySelectorAll('[data-read-opt]');
      const isCorrect = optIdx === qObj.correctIndex;

      allBtns.forEach((b, i) => {
        b.disabled = true;
        if (i === qObj.correctIndex) b.classList.add('correct');
        else if (i === optIdx && !isCorrect) b.classList.add('wrong');
      });

      const uniqueReadKey = `read-${currentYearId}-${currentSeqId}-${qIdx}`;
      if (isCorrect && !appState.rewardedQuestions.includes(uniqueReadKey)) {
        appState.rewardedQuestions.push(uniqueReadKey);
        addStars(1);
      }

      const fb = document.getElementById(`read-feedback-${qIdx}`);
      fb.className = `feedback-box ${isCorrect ? 'is-correct' : 'is-wrong'}`;
      fb.innerHTML = `
        <div class="feedback-title">${isCorrect ? '&#10003; Correct!' : `&#10007; Incorrect — Correct answer: "${escapeHtml(qObj.options[qObj.correctIndex])}"`}</div>
        <div class="feedback-explain ar-text">${escapeHtml(qObj.explanationAr || '')}</div>
      `;
      return;
    }

    const quizOptBtn = e.target.closest('[data-quiz-opt]');
    if (quizOptBtn) { handleQuizAnswer(Number(quizOptBtn.dataset.quizOpt)); return; }

    if (e.target.closest('#quiz-next-btn')) {
      quizRuntime.index += 1;
      quizRuntime.answered = false;
      if (quizRuntime.index < quizRuntime.questions.length) renderQuizQuestion();
      else renderQuizSummary();
      return;
    }
    if (e.target.closest('#retry-quiz-btn')) { initQuizTab(getCurrentSequence()); return; }
    if (e.target.closest('#goto-grammar-btn')) { setActiveTab('grammar'); }
  });

  applyTheme();
  applyArabicVisibility();
  updateGlobalStats();

  window.DZApp = {
    addStars,
    showToast,
    speakText,
    showView,
    loadCloudProgress,
    resetLocalSessionState,
    getProgressSnapshot
  };
})();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
