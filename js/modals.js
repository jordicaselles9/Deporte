/* ==========================================================================
   TENSOR — Modals: Quick-Log (<20s), Ctrl+K Command Palette, Exercise Inspector, Template Editor
   ========================================================================== */

window.TENSOR = window.TENSOR || {};

window.TENSOR.Modals = (function () {
  const S = window.TENSOR.Science;
  const C = window.TENSOR.Charts;
  const esc = C.escapeHTML;

  let activeTimerInterval = null;

  function stopGkTimer() {
    if (activeTimerInterval) {
      clearInterval(activeTimerInterval);
      activeTimerInterval = null;
    }
  }

  function playSoftBeep() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
      setTimeout(() => ctx.close?.(), 400);
    } catch { /* silent fallback */ }
  }

  function closeModal() {
    stopGkTimer();
    const root = document.getElementById('modal-root');
    root.classList.add('hidden');
    document.getElementById('modal-panel').innerHTML = '';
    document.getElementById('modal-panel').classList.remove('modal-wide');
  }

  function closeSearch() {
    document.getElementById('search-root').classList.add('hidden');
    document.getElementById('search-panel').innerHTML = '';
  }

  /* ---------- Helper: Find last session performance for Ghost Benchmark ---------- */
  function getLastExerciseLog(state, exerciseId) {
    const sorted = [...state.sessions].sort((a, b) => b.date.localeCompare(a.date));
    for (const s of sorted) {
      const found = (s.strengthEntries || []).find(e => e.exerciseId === exerciseId);
      if (found && found.sets && found.sets.length) {
        return { date: s.date, sets: found.sets };
      }
    }
    return null;
  }

  function formatGhostHint(lastLog, ex) {
    if (!lastLog) return 'Primer registro';
    const rawSets = lastLog.sets || [];
    const effSets = rawSets.filter(st => !S.isWarmupSet(st, ex));
    if (!effSets.length) {
      return rawSets.length ? `Última (${S.formatDateES(lastLog.date, true)}): solo calent. (${rawSets.length} ser.)` : 'Primer registro';
    }
    const sets = effSets;
    if (ex.type === 'timed_speed') {
      const valid = sets.map(x => Number(x.seconds) || 0).filter(v => v > 0);
      const best = valid.length ? Math.min(...valid) : 0;
      return best ? `Última (${S.formatDateES(lastLog.date, true)}): mejor ${best}s` : 'Primer registro';
    }
    if (ex.type === 'isometric') {
      const maxS = Math.max(...sets.map(x => Number(x.seconds) || 0));
      const maxW = Math.max(...sets.map(x => Number(x.weight) || 0));
      const wSuffix = maxW < 0 ? ` · Banda ${maxW} kg` : (maxW > 0 ? ` · +${maxW} kg` : '');
      return `Última (${S.formatDateES(lastLog.date, true)}): ${sets.length}×${maxS}s${wSuffix}`;
    }
    const maxW = Math.max(...sets.map(x => Number(x.weight) || 0));
    const maxR = Math.max(...sets.map(x => Number(x.reps) || 0));
    const wTxt = (ex.type === 'bodyweight_weighted' || ex.type === 'bodyweight')
      ? (ex.plyoContactsPerRep ? `${sets.reduce((a, b) => a + (Number(b.reps) || 0), 0)} cont.` : S.formatLoadTag(maxW, ex))
      : `${maxW} kg`;
    return `Última (${S.formatDateES(lastLog.date, true)}): ${sets.length}×${maxR} · ${wTxt}`;
  }

  /* ==========================================================================
     1. QUICK-LOG MODAL (+ / N) — Under 20 Seconds
     ========================================================================== */
  function openQuickLog(options = {}) {
    const app = window.TENSOR.App;
    const state = app.getState();
    const exMap = Object.fromEntries(state.exercises.map(e => [e.id, e]));

    const editingSession = options.sessionId
      ? state.sessions.find(s => s.id === options.sessionId)
      : null;

    // Draft working model inside modal
    const draft = editingSession
      ? JSON.parse(JSON.stringify(editingSession))
      : {
          id: null,
          date: options.date || S.todayISO(),
          title: '',
          disciplines: [options.discipline || 'calisthenics'],
          strengthEntries: [],
          enduranceEntries: [],
          otherEntries: [],
          notes: ''
        };
    draft.strengthEntries = Array.isArray(draft.strengthEntries) ? draft.strengthEntries : [];
    draft.enduranceEntries = Array.isArray(draft.enduranceEntries) ? draft.enduranceEntries : [];
    draft.otherEntries = Array.isArray(draft.otherEntries) ? draft.otherEntries : [];

    let activeTab = options.discipline
      || (draft.otherEntries.length && !draft.strengthEntries.length && !draft.enduranceEntries.length
          ? 'other'
          : (draft.enduranceEntries.length && !draft.strengthEntries.length ? 'running' : (draft.disciplines[0] || 'calisthenics')));
    let showQuickPaste = false;
    let showHiddenInPicker = false;
    let templateDiscipline = null;
    let disciplinesManual = Boolean(editingSession?.disciplinesManual);
    const hiddenSet = new Set(state.hiddenExerciseIds || []);
    const gkTimer = { preset: 45, remaining: 45, running: false, sound: true };

    if (editingSession && !disciplinesManual) {
      const initAuto = S.detectSessionDisciplines(draft, exMap).active;
      const savedKey = [...(editingSession.disciplines || [])].sort().join(',');
      const autoKey = [...initAuto].sort().join(',');
      if (savedKey && savedKey !== autoKey) {
        // Preserve saved tags when opening a legacy session for edit; user can click "↻ Auto" anytime
        disciplinesManual = true;
      }
    }

    function syncDraftDisciplines() {
      const auto = S.detectSessionDisciplines(draft, exMap, { templateDiscipline });
      if (!disciplinesManual) {
        draft.disciplines = [...auto.active];
      }
      return auto;
    }

    function computeDraftPlyoContacts() {
      let total = 0;
      for (const entry of draft.strengthEntries) {
        const ex = exMap[entry.exerciseId];
        if (!ex?.plyoContactsPerRep) continue;
        for (const st of (entry.sets || [])) {
          total += (Number(st.reps) || 0) * ex.plyoContactsPerRep;
        }
      }
      return Math.round(total);
    }

    // Preload template if requested
    if (!editingSession && options.templateId) {
      const tpl = state.templates.find(t => t.id === options.templateId);
      if (tpl) applyTemplateToDraft(tpl);
    }

    // Preload single exercise if requested
    if (!editingSession && options.exerciseId && exMap[options.exerciseId]) {
      const ex = exMap[options.exerciseId];
      activeTab = ex.discipline;
      draft.disciplines = [ex.discipline];
      draft.title = ex.name;
      addExerciseBlockToDraft(ex.id);
    }

    // If starting fresh on running/other tab, ensure 1 entry exists
    if (!editingSession && activeTab === 'running' && draft.enduranceEntries.length === 0) {
      draft.enduranceEntries.push(defaultRunEntry());
    }
    if (!editingSession && activeTab === 'other' && draft.otherEntries.length === 0) {
      draft.otherEntries.push(defaultOtherEntry());
    }

    function defaultRunEntry() {
      return {
        sport: 'running',
        sessionTag: 'z2',
        useForPrediction: false, // STRICT Z2 DEFAULT EXCLUSION
        distanceKm: '',
        durationSec: 0,
        avgHR: '',
        rpe: 5,
        notes: ''
      };
    }

    function defaultOtherEntry(subtypeId = 'football_match') {
      const sub = window.TENSOR.OTHER_SUBTYPES?.[subtypeId] || { defaultMin: 60, defaultRpe: 8 };
      return {
        subtype: subtypeId,
        customLabel: '',
        durationMin: sub.defaultMin || 60,
        rpe: sub.defaultRpe || 8,
        distanceKm: '',
        matchResult: '',
        matchStats: '',
        notes: ''
      };
    }

    function addExerciseBlockToDraft(exerciseId, presetSets = null) {
      const ex = exMap[exerciseId];
      if (!ex) return;
      if (presetSets) {
        draft.strengthEntries.push({ exerciseId, discipline: ex.discipline, sets: presetSets });
        return;
      }
      const last = getLastExerciseLog(state, exerciseId);
      const effLast = last ? (last.sets || []).filter(st => !S.isWarmupSet(st, ex)) : [];
      const refSet = effLast[0] || null;
      const defRpe = ex.gkBlock === 'mobility' ? 3 : 8;
      const baseSet = refSet
        ? { weight: refSet.weight || 0, reps: refSet.reps || 0, seconds: refSet.seconds || 0, rpe: refSet.rpe || defRpe }
        : (ex.type === 'timed_speed'
            ? { weight: 0, reps: 1, seconds: ex.standards?.intermediate || 4.6, rpe: 8.5 }
            : (ex.type === 'isometric'
                ? { weight: 0, reps: 0, seconds: ex.gkBlock === 'mobility' ? 45 : 15, rpe: defRpe }
                : { weight: ex.type === 'weighted' ? 60 : 0, reps: ex.plyoContactsPerRep ? 6 : 8, seconds: 0, rpe: defRpe }));
      draft.strengthEntries.push({
        exerciseId,
        discipline: ex.discipline,
        sets: [ { ...baseSet }, { ...baseSet }, { ...baseSet } ]
      });
    }

    function applyTemplateToDraft(tpl) {
      draft.title = tpl.name;
      draft.templateId = tpl.id;
      templateDiscipline = tpl.discipline;
      disciplinesManual = false;
      activeTab = tpl.discipline;
      draft.strengthEntries = [];
      for (const item of (tpl.items || [])) {
        const ex = exMap[item.exerciseId];
        if (!ex) continue;
        const last = getLastExerciseLog(state, item.exerciseId);
        const effLast = last ? (last.sets || []).filter(st => !S.isWarmupSet(st, ex)) : [];
        const sets = [];
        const nSets = item.targetSets || 3;
        const defRpe = ex.gkBlock === 'mobility' ? 3 : 8;
        for (let i = 0; i < nSets; i++) {
          const prevSet = effLast[i] ? effLast[i] : (effLast[0] ? effLast[0] : null);
          if (ex.type === 'timed_speed') {
            sets.push({ weight: 0, reps: 1, seconds: prevSet ? prevSet.seconds : (item.targetReps || 4.6), rpe: 8.5 });
          } else if (ex.type === 'isometric') {
            sets.push({ weight: 0, reps: 0, seconds: prevSet ? prevSet.seconds : (item.targetReps || 45), rpe: defRpe });
          } else {
            sets.push({
              weight: prevSet ? prevSet.weight : (item.targetWeight || 0),
              reps: prevSet ? prevSet.reps : (item.targetReps || 8),
              seconds: 0,
              rpe: defRpe
            });
          }
        }
        draft.strengthEntries.push({ exerciseId: ex.id, discipline: ex.discipline, sets });
      }
    }

    function syncDraftInputsFromDOM() {
      const panel = document.getElementById('modal-panel');
      if (!panel) return;
      const dateEl = panel.querySelector('#ql-date');
      const titleEl = panel.querySelector('#ql-title');
      const notesEl = panel.querySelector('#ql-notes');
      if (dateEl) draft.date = dateEl.value;
      if (titleEl) draft.title = titleEl.value;
      if (notesEl) draft.notes = notesEl.value;

      panel.querySelectorAll('[data-entry-idx]').forEach(block => {
        const eIdx = Number(block.dataset.entryIdx);
        const entry = draft.strengthEntries[eIdx];
        if (!entry) return;
        block.querySelectorAll('[data-set-idx]').forEach(row => {
          const sIdx = Number(row.dataset.setIdx);
          const st = entry.sets[sIdx];
          if (!st) return;
          const wIn = row.querySelector('.in-weight');
          const rIn = row.querySelector('.in-reps');
          const secIn = row.querySelector('.in-sec');
          const rpeIn = row.querySelector('.in-rpe');
          if (wIn) {
            const rawVal = parseFloat(wIn.value) || 0;
            const sign = Number(wIn.dataset.rowSign);
            st.weight = sign === -1 ? (rawVal === 0 ? 0 : -Math.abs(rawVal)) : rawVal;
          }
          if (rIn) st.reps = parseInt(rIn.value, 10) || 0;
          if (secIn) st.seconds = parseFloat(secIn.value) || 0;
          if (rpeIn) st.rpe = rpeIn.value.trim() === '' ? null : parseFloat(rpeIn.value);
        });
      });

      panel.querySelectorAll('[data-run-idx]').forEach(block => {
        const rIdx = Number(block.dataset.runIdx);
        const run = draft.enduranceEntries[rIdx];
        if (!run) return;
        const distEl = block.querySelector('.in-run-dist');
        const timeEl = block.querySelector('.in-run-time');
        const hrEl = block.querySelector('.in-run-hr');
        const rpeEl = block.querySelector('.in-run-rpe');
        const predEl = block.querySelector('.in-run-pred');
        const noteEl = block.querySelector('.in-run-notes');
        if (distEl) run.distanceKm = parseFloat(distEl.value) || 0;
        if (timeEl) run.durationSec = S.parseTimeToSeconds(timeEl.value);
        if (hrEl) run.avgHR = hrEl.value ? parseInt(hrEl.value, 10) : '';
        if (rpeEl) run.rpe = parseFloat(rpeEl.value) || 5;
        if (predEl) run.useForPrediction = Boolean(predEl.checked);
        if (noteEl) run.notes = noteEl.value;
      });

      panel.querySelectorAll('[data-other-idx]').forEach(block => {
        const oIdx = Number(block.dataset.otherIdx);
        const oth = draft.otherEntries[oIdx];
        if (!oth) return;
        const lblEl = block.querySelector('.in-other-label');
        const minEl = block.querySelector('.in-other-min');
        const rpeEl = block.querySelector('.in-other-rpe');
        const distEl = block.querySelector('.in-other-dist');
        const resEl = block.querySelector('.in-other-result');
        const statEl = block.querySelector('.in-other-stats');
        const noteEl = block.querySelector('.in-other-notes');
        if (lblEl) oth.customLabel = lblEl.value;
        if (minEl) oth.durationMin = parseFloat(minEl.value) || 0;
        if (rpeEl) oth.rpe = parseFloat(rpeEl.value) || 6;
        if (distEl) oth.distanceKm = distEl.value.trim() === '' ? '' : (parseFloat(distEl.value) || 0);
        if (resEl) oth.matchResult = resEl.value;
        if (statEl) oth.matchStats = statEl.value;
        if (noteEl) oth.notes = noteEl.value;
      });
    }

    function renderModal() {
      const root = document.getElementById('modal-root');
      const panel = document.getElementById('modal-panel');
      panel.classList.add('modal-wide');
      root.classList.remove('hidden');

      const allForTab = state.exercises.filter(e => activeTab === 'running' ? true : e.discipline === activeTab);
      const allOther = state.exercises.filter(e => e.discipline !== activeTab);
      const hiddenCountInTab = allForTab.filter(e => hiddenSet.has(e.id)).length;
      const totalHiddenCount = state.exercises.filter(e => hiddenSet.has(e.id)).length;
      const filteredEx = showHiddenInPicker ? allForTab : allForTab.filter(e => !hiddenSet.has(e.id));
      const otherEx = showHiddenInPicker ? allOther : allOther.filter(e => !hiddenSet.has(e.id));
      const runTags = window.TENSOR.SPORT_REGISTRY.running.sessionTags;
      const otherSubtypes = window.TENSOR.OTHER_SUBTYPES || {};
      const hrZones = S.computeHeartRateZones(state.profile);
      const defaultBw = S.getLatestBodyweight(state.bodyweightLog, 75);
      const activeDiscLabel = window.TENSOR.DISCIPLINES[activeTab]?.label || 'Entrenamiento';
      const matchingTemplates = state.templates.filter(t => t.discipline === activeTab);
      const otherTemplates = state.templates.filter(t => t.discipline !== activeTab);
      const templatesToShow = matchingTemplates.length ? [...matchingTemplates, ...otherTemplates] : state.templates;
      const livePlyoContacts = computeDraftPlyoContacts();
      const livePlyoStatus = S.classifyPlyoContacts(livePlyoContacts, true);
      const autoDet = syncDraftDisciplines();
      const activeDiscs = draft.disciplines || [];
      const liveXP = S.calculateSessionXPBreakdown(draft, exMap, state.sessions, state.bodyweightLog);

      function buildDiscTagsBarInnerHTML(det) {
        const curActive = new Set(draft.disciplines || []);
        const order = ['calisthenics', 'gym', 'goalkeeper', 'running', 'other'];
        const pillsHTML = order.map(d => {
          const info = window.TENSOR.DISCIPLINES[d];
          const isActive = curActive.has(d);
          const abs = !isActive ? det.absorbed[d] : null;
          const stInfo = det.byDiscipline[d];
          let tip = '';
          if (isActive) {
            tip = `Etiqueta "${info.label}" activa para calendario, filtros y XP. Clic para desactivar manualmente.`;
          } else if (abs) {
            const absBy = window.TENSOR.DISCIPLINES[abs.absorbedBy]?.label || abs.absorbedBy;
            tip = `Trabajo accesorio absorbido por ${absBy} (${abs.exercisesCount} ej., ${abs.effectiveSets} ser. ef. — umbral: ≥3 ej. o ≥8 ser. ef.). Clic para activar manualmente.`;
          } else {
            tip = `Sin bloque activo de ${info.label}. Clic para activar esta etiqueta manualmente.`;
          }
          const meta = abs
            ? `<span class="disc-pill-meta">${abs.exercisesCount}ej·${abs.effectiveSets}s</span>`
            : (isActive && d === 'other' && stInfo?.minutes > 0
                ? `<span class="disc-pill-meta">${stInfo.minutes}m</span>`
                : (isActive && d !== 'running' && d !== 'other' && stInfo?.effectiveSets > 0
                    ? `<span class="disc-pill-meta">${stInfo.effectiveSets}s</span>`
                    : ''));
          return `
            <button type="button" class="disc-pill-btn ${isActive ? 'active' : (abs ? 'is-absorbed' : '')}" data-disc-pill="${d}" title="${esc(tip)}">
              <span class="dot dot-${d}"></span>
              <span>${esc(info.label)}</span>
              ${meta}
            </button>
          `;
        }).join('');

        const absorbedCount = Object.keys(det.absorbed || {}).filter(d => !curActive.has(d)).length;
        const modeHTML = disciplinesManual
          ? `<span class="disc-mode-chip is-manual">Manual</span>
             <button type="button" class="btn-ghost btn-sm" id="btn-disc-auto" title="Restaurar detección automática (absorbe accesorios <3 ej. y <8 ser. ef.)">↻ Auto</button>`
          : `<span class="disc-mode-chip" title="Absorbe disciplinas de fuerza con menos de 3 ejercicios y menos de 8 series efectivas">${absorbedCount > 0 ? `Auto · ${absorbedCount} absorbida${absorbedCount > 1 ? 's' : ''}` : 'Auto · umbral 3 ej. / 8 ser.'}</span>`;

        return `
          <div class="row wrap" style="gap:6px">
            <span style="font-size:11.5px;font-weight:600;color:var(--text-secondary);margin-right:2px">Etiquetas de sesión:</span>
            ${pillsHTML}
          </div>
          <div class="row" style="gap:6px">${modeHTML}</div>
        `;
      }

      function buildFooterTagsHTML() {
        const cur = draft.disciplines || [];
        if (!cur.length) return `<span style="color:var(--text-muted)">Sin bloques aún</span>`;
        return cur.map(d => {
          const info = window.TENSOR.DISCIPLINES[d];
          return info ? `<span class="badge ${info.badgeClass}">${esc(info.label)}</span>` : '';
        }).join('');
      }

      panel.innerHTML = `
        <div class="modal-header">
          <div class="row">
            <h2 style="margin:0;font-size:16px">${editingSession ? 'Editar sesión' : 'Registro rápido de entrenamiento'}</h2>
            <span class="kbd-chip">Ctrl+Enter para guardar</span>
          </div>
          <button class="icon-btn" id="ql-close" title="Cerrar (Esc)">✕</button>
        </div>

        <div class="modal-body stack-md">
          <!-- Top Bar: Discipline Switcher + Date + Title -->
          <div class="row-between wrap" style="gap:12px">
            <div class="tabs">
              <button type="button" class="tab-btn ${activeTab === 'calisthenics' ? 'active' : ''}" data-ql-tab="calisthenics">
                <span class="dot dot-calisthenics"></span> Calistenia
              </button>
              <button type="button" class="tab-btn ${activeTab === 'gym' ? 'active' : ''}" data-ql-tab="gym">
                <span class="dot dot-gym"></span> Gimnasio
              </button>
              <button type="button" class="tab-btn ${activeTab === 'running' ? 'active' : ''}" data-ql-tab="running">
                <span class="dot dot-running"></span> Carrera
              </button>
              <button type="button" class="tab-btn ${activeTab === 'goalkeeper' ? 'active' : ''}" data-ql-tab="goalkeeper">
                <span class="dot dot-goalkeeper"></span> Portero
              </button>
              <button type="button" class="tab-btn ${activeTab === 'other' ? 'active' : ''}" data-ql-tab="other">
                <span class="dot dot-other"></span> Otros
              </button>
            </div>

            <div class="row wrap" style="gap:10px;flex:1;justify-content:flex-end">
              <div class="ql-date-wrap">
                <input type="date" id="ql-date" value="${esc(draft.date)}"/>
              </div>
              <div class="ql-title-wrap">
                <input type="text" id="ql-title" placeholder="Título (auto si se deja vacío)" value="${esc(draft.title)}"/>
              </div>
            </div>
          </div>

          <!-- Editable Session Discipline Tags Bar (Auto threshold + 1-click Manual override) -->
          <div class="disc-tags-bar" id="ql-disc-tags-bar">
            ${buildDiscTagsBarInnerHTML(autoDet)}
          </div>

          ${activeTab !== 'running' && activeTab !== 'other' ? `
            <!-- Templates 1-click Bar + Quick-Paste Toggle -->
            <div class="row-between wrap" style="background:var(--bg-input);padding:10px 12px;border-radius:var(--radius-md);border:1px solid var(--border);gap:8px">
              <div class="row wrap" style="gap:6px">
                <span style="font-size:11.5px;color:var(--text-muted);margin-right:4px">Plantillas 1-clic:</span>
                ${templatesToShow.length === 0 ? `<span style="font-size:12px;color:var(--text-muted)">Crea tus plantillas en Calendario → Plantillas</span>` : templatesToShow.map(t => `
                  <button type="button" class="btn-secondary btn-sm" data-apply-tpl="${t.id}" style="${t.discipline === activeTab ? 'border-color:var(--border-focus)' : 'opacity:0.75'}">
                    <span class="dot dot-${t.discipline}"></span> ${esc(t.name)}
                  </button>
                `).join('')}
              </div>
              <div class="row" style="gap:6px">
                ${activeTab === 'goalkeeper' ? `
                  <button type="button" class="btn-secondary btn-sm" id="btn-gk-quick-mobility" style="border-color:var(--goalkeeper-border);color:#93c5fd" title="Carga y guarda tu bloque de 15 min de movilidad en 1 clic">
                    ✓ Completar Movilidad 15m
                  </button>
                ` : ''}
                <button type="button" class="btn-ghost btn-sm" id="btn-toggle-paste">
                  ${showQuickPaste ? 'Ocultar volcado rápido' : '⚡ Pegar notas del móvil'}
                </button>
              </div>
            </div>

            ${activeTab === 'goalkeeper' ? `
              <!-- Goalkeeper Micro-Timer (0 deps, Web Audio API) -->
              <div class="gk-timer-box">
                <div class="row" style="gap:10px">
                  <span style="font-size:12px;font-weight:600;color:#93c5fd">⏱ Temporizador Portero</span>
                  <span id="gk-timer-readout" class="gk-timer-display mono ${gkTimer.running ? 'running' : (gkTimer.remaining === 0 ? 'done' : '')}">${S.formatTime(gkTimer.remaining)}</span>
                </div>
                <div class="row wrap" style="gap:6px">
                  ${[30, 45, 60, 90].map(sec => `
                    <button type="button" class="btn-ghost btn-sm mono" data-gk-preset="${sec}" style="${gkTimer.preset === sec ? 'background:var(--bg-hover);color:var(--text-primary)' : ''}">${sec}s</button>
                  `).join('')}
                  <button type="button" class="btn-primary btn-sm" id="gk-timer-toggle">${gkTimer.running ? 'Pausar' : 'Iniciar'}</button>
                  <button type="button" class="btn-secondary btn-sm" id="gk-timer-reset">Reiniciar</button>
                  <button type="button" class="btn-ghost btn-sm" id="gk-timer-sound" title="Aviso sonoro al terminar">${gkTimer.sound ? '🔔' : '🔕'}</button>
                </div>
              </div>
            ` : ''}

            ${(activeTab === 'goalkeeper' || livePlyoContacts > 0) ? `
              <!-- Live NSCA Plyometric Contact Meter -->
              <div class="gk-plyo-banner" id="gk-plyo-live-bar">
                <div class="row" style="gap:8px">
                  <span class="dot dot-goalkeeper"></span>
                  <strong>Contactos pliométricos en esta sesión:</strong>
                  <span class="mono" style="font-size:14px;font-weight:700;color:${livePlyoStatus.color}" id="gk-plyo-count">${livePlyoContacts}</span>
                </div>
                <span class="badge ${livePlyoStatus.badge}" id="gk-plyo-badge">${esc(livePlyoStatus.label)}</span>
              </div>
            ` : ''}

            ${showQuickPaste ? `
              <div class="exercise-log-block" style="border-color:rgba(56,189,248,0.35)">
                <div class="row-between">
                  <strong style="font-size:12.5px;color:#7dd3fc">Volcado instantáneo desde notas (100 % local)</strong>
                  <span style="font-size:11.5px;color:var(--text-muted)">Formato: Ejercicio SeriesxReps [Peso] [@RPE o cal]</span>
                </div>
                <textarea id="ql-paste-box" rows="4" placeholder="Ejemplos:&#10;Dominadas pronas 3x8 banda 15kg&#10;Fondos pecho 3x10 -25kg&#10;Press banca 2x8 40kg @4 · Press banca 4x6 80kg&#10;Dominadas supinas 3x8 asistencia 25"></textarea>
                <div class="row-between">
                  <span style="font-size:11.5px;color:var(--text-muted)">Soporta asistencia (<code>-15kg</code>, <code>banda 15kg</code>, <code>asistencia 25</code>) y calentamiento (<code>@4</code>, <code>cal</code>).</span>
                  <button type="button" class="btn-primary btn-sm" id="btn-parse-paste">Convertir a series</button>
                </div>
              </div>
            ` : ''}

            <!-- Exercise Selector Bar (Visible-only by default + Mostrar ocultos toggle) -->
            <div class="row wrap" style="gap:8px">
              <select id="ql-add-ex-select" style="flex:1;min-width:260px">
                <option value="">+ Añadir ejercicio (${activeDiscLabel}${showHiddenInPicker ? ' · incluyendo ocultos' : ' · activos'})…</option>
                <optgroup label="${activeDiscLabel} (${filteredEx.length})">
                  ${filteredEx.map(e => `<option value="${e.id}">${esc(e.name)}${hiddenSet.has(e.id) ? ' [Oculto]' : ''}${e.gkBlock ? ` · ${window.TENSOR.GK_BLOCKS[e.gkBlock]?.short || ''}` : ` (${e.pattern})`}</option>`).join('')}
                </optgroup>
                ${otherEx.length ? `
                  <optgroup label="Otras disciplinas (híbrido)">
                    ${otherEx.map(e => `<option value="${e.id}">${esc(e.name)}${hiddenSet.has(e.id) ? ' [Oculto]' : ''} · ${window.TENSOR.DISCIPLINES[e.discipline]?.label || e.discipline}</option>`).join('')}
                  </optgroup>
                ` : ''}
              </select>
              <button type="button" class="btn-secondary" id="btn-add-ex-block">Añadir</button>
              ${totalHiddenCount > 0 ? `
                <button type="button" class="btn-ghost btn-sm" id="btn-ql-toggle-hidden" title="Mostrar puntualmente ejercicios ocultos de tu biblioteca">
                  ${showHiddenInPicker ? 'Ocultar inactivos' : `👁 Mostrar ocultos (${hiddenCountInTab || totalHiddenCount})`}
                </button>
              ` : ''}
            </div>

            <!-- Strength / Calisthenics / Goalkeeper Logged Blocks -->
            <div class="stack-sm">
              ${draft.strengthEntries.length === 0 ? `
                <div class="empty-state" style="padding:24px">
                  Elige una <strong>plantilla en 1 clic</strong>, usa <strong>Pegar notas</strong> o añade un ejercicio arriba.
                </div>
              ` : draft.strengthEntries.map((entry, eIdx) => {
                const ex = exMap[entry.exerciseId];
                if (!ex) return '';
                const isIso = ex.type === 'isometric';
                const isTimed = ex.type === 'timed_speed';
                const isGkNoWeight = ex.discipline === 'goalkeeper' && ex.type === 'bodyweight' && ex.gkBlock !== 'prevention';
                const supportsWarmup = ex.discipline === 'gym' || ex.discipline === 'calisthenics';
                const canAssist = Boolean(ex.allowAssistance);
                const hasNegSets = (entry.sets || []).some(s => (Number(s.weight) || 0) < 0);
                if (canAssist && entry._assistMode === undefined) {
                  entry._assistMode = hasNegSets;
                }
                const isAssistMode = canAssist && Boolean(entry._assistMode);
                const showIsoAssistInput = isIso && canAssist && (isAssistMode || hasNegSets);
                const sessionBw = S.getBodyweightAtDate(state.bodyweightLog, draft.date || S.todayISO(), defaultBw);
                const weightLabel = isAssistMode
                  ? 'Banda (−kg)'
                  : (ex.type === 'bodyweight_weighted' ? 'Lastre (±kg)' : (ex.type === 'weighted' ? 'Peso (kg)' : 'Carga (±kg)'));
                const lastLog = getLastExerciseLog(state, ex.id);
                const ghostText = formatGhostHint(lastLog, ex);
                const gkBadge = ex.gkBlock ? `<span class="badge badge-goalkeeper" style="font-size:10.5px">${esc(window.TENSOR.GK_BLOCKS[ex.gkBlock]?.short || ex.gkBlock)}</span>` : '';
                let effCounter = 0;
                return `
                  <div class="exercise-log-block" data-entry-idx="${eIdx}">
                    <div class="row-between wrap" style="gap:6px">
                      <div class="row wrap" style="gap:6px">
                        <span class="dot dot-${ex.discipline}"></span>
                        <strong style="font-size:13.5px">${esc(ex.name)}</strong>
                        ${gkBadge}
                        <span class="ghost-hint mono">${esc(ghostText)}</span>
                        ${(canAssist || ex.type === 'bodyweight_weighted') ? `<span class="mono" style="font-size:10.5px;color:var(--text-muted)" title="Peso corporal de referencia usado para calcular carga efectiva (PC ± carga)">PC ref. ${sessionBw} kg</span>` : ''}
                      </div>
                      <div class="row wrap" style="gap:6px">
                        ${canAssist ? `
                          <div class="assist-mode-switch" title="Alterna entre Lastre adicional (+) y Asistencia con banda elástica (−)">
                            <button type="button" class="assist-mode-btn ${!isAssistMode ? 'active' : ''}" data-assist-mode="${eIdx}:weight">Lastre (+)</button>
                            <button type="button" class="assist-mode-btn ${isAssistMode ? 'active is-assist' : ''}" data-assist-mode="${eIdx}:assist">Asistencia (−)</button>
                          </div>
                        ` : ''}
                        ${supportsWarmup ? `<button type="button" class="btn-ghost btn-sm" data-add-warmup="${eIdx}" title="Añade una serie de aproximación (RPE 4 · excluida de 1RM, PRs y XP)">+ Calent.</button>` : ''}
                        <button type="button" class="btn-secondary btn-sm" data-add-set="${eIdx}">+ Serie</button>
                        <button type="button" class="btn-ghost btn-sm" data-remove-entry="${eIdx}" title="Quitar ejercicio">✕</button>
                      </div>
                    </div>
                    ${ex.techNote ? `<div style="font-size:11.5px;color:var(--text-muted)">${esc(ex.techNote)}</div>` : ''}

                    ${isAssistMode ? `
                      <div class="assist-pill-bar">
                        <span style="font-size:11px;font-weight:600;color:#7dd3fc">Banda rápida:</span>
                        ${[-15, -25, -30, -35].map(bandKg => {
                          const isUsed = entry.sets.some(s => Number(s.weight) === bandKg);
                          return `<button type="button" class="assist-pill-btn ${isUsed ? 'active' : ''}" data-assist-pill="${eIdx}:${bandKg}" title="Aplica ${bandKg} kg de asistencia a las series efectivas del bloque">${bandKg} kg</button>`;
                        }).join('')}
                        <span style="font-size:11px;color:var(--text-muted);margin-left:auto">Editable por fila · 0 = Corporal libre</span>
                      </div>
                    ` : ''}

                    <div class="set-grid set-grid-header">
                      <span>${supportsWarmup ? 'Tipo' : '#'}</span>
                      <span>${isTimed ? 'Modo' : (showIsoAssistInput ? 'Banda (−kg)' : (isIso ? 'Modo' : (isGkNoWeight ? 'Tipo' : weightLabel)))}</span>
                      <span>${isTimed ? 'Tiempo (seg · menor = PR)' : (isIso ? 'Tiempo / Hold (seg)' : (ex.plyoContactsPerRep ? 'Reps (contactos)' : 'Repeticiones'))}</span>
                      <span>${supportsWarmup ? 'RPE (>5 ef.)' : 'RPE'}</span>
                      <span></span>
                    </div>

                    ${entry.sets.map((st, sIdx) => {
                      const isWarm = S.isWarmupSet(st, ex);
                      const tagLabel = isWarm ? 'CAL' : `S${++effCounter}`;
                      const rpeVal = (st.rpe === null || st.rpe === undefined) ? '' : st.rpe;
                      const wNum = Number(st.weight) || 0;
                      const rowIsAssist = canAssist && (wNum < 0 || (isAssistMode && wNum === 0));
                      const displayMag = canAssist ? Math.abs(wNum) : (st.weight ?? 0);
                      const mobLoadLabel = isTimed ? 'Modo' : (showIsoAssistInput ? 'Banda (−kg)' : (isIso ? 'Modo' : (isGkNoWeight ? 'Tipo' : weightLabel)));
                      const mobRepsLabel = isTimed ? 'Tiempo (seg)' : (isIso ? 'Hold (seg)' : (ex.plyoContactsPerRep ? 'Reps (plio)' : 'Reps'));
                      return `
                      <div class="set-grid ${isWarm ? 'set-row-warmup' : ''}" data-set-idx="${sIdx}">
                        <div class="set-cell set-cell-tag">
                          <span class="set-mobile-label">Serie</span>
                          ${supportsWarmup
                            ? `<button type="button" class="set-tag-btn ${isWarm ? 'is-warmup' : ''}" data-toggle-warmup="${eIdx}:${sIdx}" title="Clic para alternar entre Calentamiento (RPE 4) y Serie efectiva (RPE 8)">${tagLabel}</button>`
                            : `<span class="mono" style="color:var(--text-muted);font-size:12px">S${sIdx + 1}</span>`
                          }
                        </div>
                        <div class="set-cell set-cell-load">
                          <span class="set-mobile-label">${mobLoadLabel}</span>
                          ${isTimed
                            ? `<span class="badge badge-goalkeeper" style="justify-content:center">Crono</span>`
                            : (showIsoAssistInput
                                ? `<div class="load-input-group">
                                     <button type="button" class="load-sign-btn ${rowIsAssist ? 'is-assist' : ''}" data-toggle-sign="${eIdx}:${sIdx}" title="Alternar Banda (−) / Libre (+) en esta fila">${rowIsAssist ? '−' : '+'}</button>
                                     <input type="number" inputmode="decimal" step="0.5" class="in-weight mono ${rowIsAssist ? 'is-assist' : ''}" data-row-sign="${rowIsAssist ? '-1' : '1'}" value="${displayMag}" placeholder="0"/>
                                   </div>`
                                : (isIso
                                    ? `<span class="badge ${ex.discipline === 'goalkeeper' ? 'badge-goalkeeper' : 'badge-calisthenics'}" style="justify-content:center">${ex.gkBlock === 'mobility' ? 'Movilidad' : 'Hold'}</span>`
                                    : (isGkNoWeight
                                        ? `<span class="badge badge-goalkeeper" style="justify-content:center">${ex.plyoContactsPerRep ? 'Plio' : (ex.gkBlock === 'mobility' ? 'Mov.' : 'COD')}</span>`
                                        : (canAssist
                                            ? `<div class="load-input-group">
                                                 <button type="button" class="load-sign-btn ${rowIsAssist ? 'is-assist' : ''}" data-toggle-sign="${eIdx}:${sIdx}" title="Clic para alternar Lastre (+) / Banda (−) en esta fila">${rowIsAssist ? '−' : '+'}</button>
                                                 <input type="number" inputmode="decimal" step="0.5" class="in-weight mono ${rowIsAssist ? 'is-assist' : ''}" data-row-sign="${rowIsAssist ? '-1' : '1'}" value="${displayMag}" placeholder="0"/>
                                               </div>`
                                            : `<input type="number" inputmode="decimal" step="0.5" class="in-weight mono" value="${st.weight ?? 0}" placeholder="0"/>`))))
                          }
                        </div>
                        <div class="set-cell set-cell-reps">
                          <span class="set-mobile-label">${mobRepsLabel}</span>
                          ${isTimed
                            ? `<input type="number" inputmode="decimal" step="0.01" min="0" class="in-sec mono" value="${st.seconds ?? 0}" placeholder="4.55"/>`
                            : (isIso
                                ? `<input type="number" inputmode="numeric" step="1" class="in-sec mono" value="${st.seconds ?? 0}" placeholder="seg"/>`
                                : `<input type="number" inputmode="numeric" step="1" class="in-reps mono" value="${st.reps ?? 0}" placeholder="reps"/>`)
                          }
                        </div>
                        <div class="set-cell set-cell-rpe">
                          <span class="set-mobile-label">${supportsWarmup ? 'RPE (>5 ef.)' : 'RPE'}</span>
                          <input type="number" inputmode="decimal" step="0.5" min="1" max="10" class="in-rpe mono" value="${rpeVal}" placeholder="${ex.gkBlock === 'mobility' ? '3' : '8'}"/>
                        </div>
                        <div class="set-cell set-cell-del">
                          <span class="set-mobile-label">&nbsp;</span>
                          <button type="button" class="icon-btn" data-del-set="${eIdx}:${sIdx}" title="Borrar serie">−</button>
                        </div>
                      </div>
                    `;
                    }).join('')}
                  </div>
                `;
              }).join('')}
            </div>
          ` : (activeTab === 'running' ? `
            <!-- RUNNING / ENDURANCE LOGGING -->
            <div class="stack-md">
              ${draft.enduranceEntries.length === 0 ? `
                <div class="empty-state">
                  <button type="button" class="btn-primary" id="btn-add-run-entry">+ Añadir sesión de carrera</button>
                </div>
              ` : draft.enduranceEntries.map((run, rIdx) => {
                const livePace = run.distanceKm > 0 && run.durationSec > 0 ? S.formatPace(run.durationSec / run.distanceKm) : '—';
                const liveVdot = run.distanceKm >= 1.5 && run.durationSec > 0 ? S.computeVDOT(run.distanceKm, run.durationSec) : 0;
                const liveHRZ = run.avgHR ? S.classifyHeartRateZone(run.avgHR, hrZones) : null;
                const tagInfo = runTags[run.sessionTag] || runTags.z2;
                const hrPlaceholder = hrZones.valid ? `Z2: ${hrZones.zones[1].minBpm}–${hrZones.zones[1].maxBpm}` : '145';
                return `
                  <div class="exercise-log-block" data-run-idx="${rIdx}">
                    <div class="row-between wrap" style="gap:6px">
                      <div class="row wrap" style="gap:8px">
                        <span class="badge badge-running">Carrera (Strava manual)</span>
                        <span class="mono" id="live-pace-${rIdx}" style="font-size:12.5px;color:#c4b5fd">Ritmo: ${livePace}${liveVdot ? ` · VDOT eq. ${liveVdot}` : ''}</span>
                        <span id="live-hrz-${rIdx}">${liveHRZ ? `<span class="badge mono" style="padding:1px 7px;font-size:10.5px;border-color:${liveHRZ.color};color:${liveHRZ.color}">${liveHRZ.code} · ${esc(liveHRZ.name)}</span>` : ''}</span>
                      </div>
                      ${draft.enduranceEntries.length > 1 ? `<button type="button" class="btn-ghost btn-sm" data-del-run="${rIdx}">Quitar</button>` : ''}
                    </div>

                    <div>
                      <label class="field-label">Tipo de sesión (Modelo Polarizado Stephen Seiler)</label>
                      <div class="row wrap" style="gap:6px">
                        ${Object.values(runTags).map(t => `
                          <button type="button" class="${run.sessionTag === t.id ? 'btn-primary' : 'btn-secondary'} btn-sm"
                                  data-run-tag="${rIdx}:${t.id}">
                            ${esc(t.label)}
                          </button>
                        `).join('')}
                      </div>
                      <div style="font-size:11.5px;color:var(--text-muted);margin-top:5px">${esc(tagInfo.desc)}</div>
                    </div>

                    <div class="grid-4" style="gap:10px">
                      <div>
                        <label class="field-label">Distancia (km)</label>
                        <input type="number" inputmode="decimal" step="0.01" min="0" class="in-run-dist mono" value="${run.distanceKm || ''}" placeholder="5.00"/>
                      </div>
                      <div>
                        <label class="field-label">Tiempo (mm:ss o h:mm:ss)</label>
                        <input type="text" inputmode="numeric" class="in-run-time mono" value="${run.durationSec ? S.formatTime(run.durationSec) : ''}" placeholder="21:30"/>
                      </div>
                      <div>
                        <label class="field-label">FC Media (bpm · opc.)</label>
                        <input type="number" inputmode="numeric" class="in-run-hr mono" value="${run.avgHR || ''}" placeholder="${hrPlaceholder}"/>
                      </div>
                      <div>
                        <label class="field-label">RPE (1–10)</label>
                        <input type="number" inputmode="decimal" step="0.5" min="1" max="10" class="in-run-rpe mono" value="${run.rpe || 5}"/>
                      </div>
                    </div>

                    <!-- CRITICAL PREDICTION FILTER CHECKBOX -->
                    <label class="check-card" style="border-color:${run.useForPrediction ? 'var(--running-border)' : 'var(--border)'}">
                      <input type="checkbox" class="in-run-pred" ${run.useForPrediction ? 'checked' : ''}/>
                      <div>
                        <div style="font-weight:600;font-size:13px;color:var(--text-primary)">
                          Usar para predicciones de marca (5K / 10K · Riegel & VDOT)
                        </div>
                        <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px">
                          ${run.sessionTag === 'z2'
                            ? 'Desactivado automáticamente en Zona 2 para sumar volumen aeróbico sin contaminar tu predictor de ritmo real.'
                            : 'Activado automáticamente para sesiones de calidad (Tempo, Series o Test). Desmárcalo si corriste con desnivel extremo o fatiga.'}
                        </div>
                      </div>
                    </label>

                    <div>
                      <label class="field-label">Notas de la carrera (Strava / sensaciones)</label>
                      <input type="text" class="in-run-notes" value="${esc(run.notes || '')}" placeholder="Ej. Zapatillas, viento, terreno llano…"/>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <!-- OTROS (FREE SPORT / MATCHES / HIKING / CYCLING — Isolated from Running & Hypertrophy) -->
            <div class="stack-md">
              ${draft.otherEntries.length === 0 ? `
                <div class="empty-state">
                  <button type="button" class="btn-primary" id="btn-add-other-entry">+ Añadir actividad (Partido, Ruta, Bici…)</button>
                </div>
              ` : draft.otherEntries.map((oth, oIdx) => {
                const sub = otherSubtypes[oth.subtype] || otherSubtypes.free_sport || { label: 'Deporte libre', icon: '⚡', placeholder: 'Nombre de la actividad…', hasMatchMeta: false };
                const mins = Math.max(0, Number(oth.durationMin) || 0);
                const rpe = Math.min(10, Math.max(1, Number(oth.rpe) || 6));
                const liveAU = Math.round(mins * rpe);
                const liveVarXP = liveAU > 0 ? Math.min(110, Math.round(liveAU * 0.10)) : 0;
                return `
                  <div class="exercise-log-block" data-other-idx="${oIdx}" style="border-color:var(--other-border)">
                    <div class="row-between wrap">
                      <div class="row wrap" style="gap:8px">
                        <span class="badge badge-other">${sub.icon} ${esc(sub.label)}</span>
                        <span class="mono" id="live-other-au-${oIdx}" style="font-size:12.5px;color:#f472b6">
                          Carga interna: ${liveAU} AU · +${liveVarXP} XP var.${liveAU > 0 && liveAU < 120 ? ' (base suave +25)' : ''}
                        </span>
                      </div>
                      <button type="button" class="btn-ghost btn-sm" data-del-other="${oIdx}">Quitar</button>
                    </div>

                    <div>
                      <label class="field-label">Subtipo de actividad (aislado de VDOT, 1RM y pliometría)</label>
                      <div class="row wrap" style="gap:6px">
                        ${Object.values(otherSubtypes).map(st => `
                          <button type="button" class="${oth.subtype === st.id ? 'btn-primary' : 'btn-secondary'} btn-sm"
                                  data-other-sub="${oIdx}:${st.id}">
                            ${st.icon} ${esc(st.label)}
                          </button>
                        `).join('')}
                      </div>
                    </div>

                    <div class="grid-4" style="gap:10px">
                      <div style="grid-column:span 2">
                        <label class="field-label">Nombre concreto (opcional)</label>
                        <input type="text" class="in-other-label" value="${esc(oth.customLabel || '')}" placeholder="${esc(sub.placeholder)}"/>
                      </div>
                      <div>
                        <label class="field-label">Duración (min)</label>
                        <input type="number" inputmode="numeric" step="5" min="1" max="600" class="in-other-min mono" value="${oth.durationMin || ''}" placeholder="60"/>
                      </div>
                      <div>
                        <label class="field-label">Esfuerzo RPE (1–10)</label>
                        <input type="number" inputmode="decimal" step="0.5" min="1" max="10" class="in-other-rpe mono" value="${oth.rpe || 7}" placeholder="8"/>
                      </div>
                    </div>

                    <div class="grid-3" style="gap:10px">
                      <div>
                        <label class="field-label">Distancia (km · opc., no altera Carrera)</label>
                        <input type="number" inputmode="decimal" step="0.1" min="0" class="in-other-dist mono" value="${oth.distanceKm === '' || oth.distanceKm === undefined ? '' : oth.distanceKm}" placeholder="${oth.subtype === 'hiking' ? '14.5' : (oth.subtype === 'cycling' ? '35.0' : 'Opcional')}"/>
                      </div>
                      ${sub.hasMatchMeta ? `
                        <div>
                          <label class="field-label">Resultado (opcional)</label>
                          <input type="text" class="in-other-result mono" value="${esc(oth.matchResult || '')}" placeholder="Ej. 3-2 (Victoria)"/>
                        </div>
                        <div>
                          <label class="field-label">Paradas / goles / stats (opc.)</label>
                          <input type="text" class="in-other-stats" value="${esc(oth.matchStats || '')}" placeholder="Ej. 6 paradas · 1 mano a mano"/>
                        </div>
                      ` : `
                        <div style="grid-column:span 2">
                          <label class="field-label">Sensaciones físicas / notas de la actividad</label>
                          <input type="text" class="in-other-notes" value="${esc(oth.notes || '')}" placeholder="Ej. Cómo respondió la rodilla, desnivel, ritmo, fatiga…"/>
                        </div>
                      `}
                    </div>

                    ${sub.hasMatchMeta ? `
                      <div>
                        <label class="field-label">Sensaciones físicas / notas del partido</label>
                        <input type="text" class="in-other-notes" value="${esc(oth.notes || '')}" placeholder="Ej. Cómo respondió la rodilla, explosividad en estiradas, fatiga…"/>
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}

              ${draft.otherEntries.length > 0 ? `
                <div>
                  <button type="button" class="btn-ghost btn-sm" id="btn-add-other-entry">+ Añadir otra actividad Otros</button>
                </div>
              ` : ''}
            </div>
          `)}

          <!-- Session General Notes + Multi-discipline summary -->
          <div>
            <label class="field-label">Notas generales de la sesión</label>
            <input type="text" id="ql-notes" value="${esc(draft.notes || '')}" placeholder="Energía, sueño, sensaciones clave…"/>
          </div>
        </div>

        <div class="modal-footer">
          <div class="row wrap" style="gap:6px;font-size:12px;color:var(--text-secondary)">
            <span>Etiquetas:</span>
            <span id="ql-footer-tags" class="row wrap" style="gap:6px">${buildFooterTagsHTML()}</span>
            <span id="ql-xp-preview" class="xp-live-pill mono" title="${esc(liveXP.summaryText)}">
              ${liveXP.total === 0 && liveXP.warmupSetsCount > 0
                ? `⚡ 0 XP · Solo calent.`
                : `⚡ +${liveXP.total} XP${liveXP.prs.length ? ` · ${liveXP.prs.length} PR` : ''}${liveXP.warmupSetsCount ? ` · ${liveXP.warmupSetsCount} cal.` : ''}`}
            </span>
          </div>
          <div class="row">
            <button type="button" class="btn-ghost" id="ql-cancel">Cancelar</button>
            <button type="button" class="btn-primary" id="ql-save">${editingSession ? 'Guardar cambios' : 'Guardar entrenamiento'}</button>
          </div>
        </div>
      `;

      // Wire modal interactions
      panel.querySelector('#ql-close').onclick = closeModal;
      panel.querySelector('#ql-cancel').onclick = closeModal;

      panel.querySelectorAll('[data-ql-tab]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          activeTab = btn.dataset.qlTab;
          if (activeTab === 'running' && draft.enduranceEntries.length === 0) {
            draft.enduranceEntries.push(defaultRunEntry());
          }
          if (activeTab === 'other' && draft.otherEntries.length === 0) {
            draft.otherEntries.push(defaultOtherEntry());
          }
          renderModal();
        };
      });

      panel.querySelectorAll('[data-apply-tpl]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          const tpl = state.templates.find(t => t.id === btn.dataset.applyTpl);
          if (tpl) {
            applyTemplateToDraft(tpl);
            app.toast(`Plantilla "${tpl.name}" cargada con tus últimas marcas.`);
            renderModal();
          }
        };
      });

      // Goalkeeper 1-Click Complete Mobility Routine
      const quickMobBtn = panel.querySelector('#btn-gk-quick-mobility');
      if (quickMobBtn) {
        quickMobBtn.onclick = async () => {
          syncDraftInputsFromDOM();
          const mobTpl = state.templates.find(t => t.id === 'tpl_gk_mobility')
            || state.templates.find(t => t.discipline === 'goalkeeper' && t.gkBlock === 'mobility');
          if (mobTpl) {
            applyTemplateToDraft(mobTpl);
            await saveSession();
          }
        };
      }

      // Goalkeeper Micro-Timer wiring (Web Audio API, 0 dependencies)
      function updateTimerDOM() {
        const rd = panel.querySelector('#gk-timer-readout');
        const tog = panel.querySelector('#gk-timer-toggle');
        if (rd) {
          rd.textContent = S.formatTime(gkTimer.remaining);
          rd.className = `gk-timer-display mono ${gkTimer.running ? 'running' : (gkTimer.remaining === 0 ? 'done' : '')}`;
        }
        if (tog) tog.textContent = gkTimer.running ? 'Pausar' : 'Iniciar';
      }

      panel.querySelectorAll('[data-gk-preset]').forEach(btn => {
        btn.onclick = () => {
          stopGkTimer();
          gkTimer.preset = Number(btn.dataset.gkPreset);
          gkTimer.remaining = gkTimer.preset;
          gkTimer.running = false;
          updateTimerDOM();
        };
      });

      const timerTog = panel.querySelector('#gk-timer-toggle');
      if (timerTog) {
        timerTog.onclick = () => {
          if (gkTimer.running) {
            stopGkTimer();
            gkTimer.running = false;
            updateTimerDOM();
          } else {
            if (gkTimer.remaining <= 0) gkTimer.remaining = gkTimer.preset;
            gkTimer.running = true;
            updateTimerDOM();
            stopGkTimer();
            activeTimerInterval = setInterval(() => {
              gkTimer.remaining = Math.max(0, gkTimer.remaining - 1);
              if (gkTimer.remaining === 0) {
                stopGkTimer();
                gkTimer.running = false;
                if (gkTimer.sound) playSoftBeep();
                app.toast(`⏱ Temporizador completado (${gkTimer.preset}s).`);
              }
              updateTimerDOM();
            }, 1000);
          }
        };
      }

      const timerReset = panel.querySelector('#gk-timer-reset');
      if (timerReset) {
        timerReset.onclick = () => {
          stopGkTimer();
          gkTimer.remaining = gkTimer.preset;
          gkTimer.running = false;
          updateTimerDOM();
        };
      }

      const timerSound = panel.querySelector('#gk-timer-sound');
      if (timerSound) {
        timerSound.onclick = () => {
          gkTimer.sound = !gkTimer.sound;
          timerSound.textContent = gkTimer.sound ? '🔔' : '🔕';
        };
      }

      // Live recalculation of XP Preview (including live PR detection!), Warm-up Row Badges & NSCA Plyometric Contacts
      function refreshWarmupRowStyles() {
        panel.querySelectorAll('[data-entry-idx]').forEach(block => {
          const eIdx = Number(block.dataset.entryIdx);
          const entry = draft.strengthEntries[eIdx];
          const ex = entry ? exMap[entry.exerciseId] : null;
          if (!ex || (ex.discipline !== 'gym' && ex.discipline !== 'calisthenics')) return;
          let effNum = 0;
          block.querySelectorAll('[data-set-idx]').forEach(row => {
            const sIdx = Number(row.dataset.setIdx);
            const st = entry.sets[sIdx];
            if (!st) return;
            const isW = S.isWarmupSet(st, ex);
            row.classList.toggle('set-row-warmup', isW);
            const tagBtn = row.querySelector('.set-tag-btn');
            if (tagBtn) {
              tagBtn.classList.toggle('is-warmup', isW);
              tagBtn.textContent = isW ? 'CAL' : `S${++effNum}`;
            }
          });
        });
      }

      function bindDiscTagsBarEvents() {
        const bar = panel.querySelector('#ql-disc-tags-bar');
        if (!bar) return;
        bar.querySelectorAll('[data-disc-pill]').forEach(btn => {
          btn.onclick = () => {
            syncDraftInputsFromDOM();
            const d = btn.dataset.discPill;
            const cur = new Set(draft.disciplines || []);
            if (cur.has(d)) {
              if (cur.size <= 1) {
                app.toast('La sesión debe mantener al menos 1 etiqueta de disciplina activa.', 'warn');
                return;
              }
              cur.delete(d);
            } else {
              cur.add(d);
            }
            const order = ['calisthenics', 'gym', 'goalkeeper', 'running', 'other'];
            draft.disciplines = order.filter(k => cur.has(k));
            disciplinesManual = true;
            refreshLiveXP();
          };
        });
        const autoBtn = bar.querySelector('#btn-disc-auto');
        if (autoBtn) {
          autoBtn.onclick = () => {
            syncDraftInputsFromDOM();
            disciplinesManual = false;
            refreshLiveXP();
          };
        }
      }

      bindDiscTagsBarEvents();

      function refreshLiveXP() {
        syncDraftInputsFromDOM();
        refreshWarmupRowStyles();
        const det = syncDraftDisciplines();
        const bar = panel.querySelector('#ql-disc-tags-bar');
        if (bar) {
          bar.innerHTML = buildDiscTagsBarInnerHTML(det);
          bindDiscTagsBarEvents();
        }
        const footerTags = panel.querySelector('#ql-footer-tags');
        if (footerTags) footerTags.innerHTML = buildFooterTagsHTML();
        const xpEl = panel.querySelector('#ql-xp-preview');
        if (xpEl) {
          const bd = S.calculateSessionXPBreakdown(draft, exMap, state.sessions, state.bodyweightLog);
          xpEl.textContent = bd.total === 0 && bd.warmupSetsCount > 0
            ? '⚡ 0 XP · Solo calent.'
            : `⚡ +${bd.total} XP${bd.prs.length ? ` · ${bd.prs.length} PR` : ''}${bd.warmupSetsCount ? ` · ${bd.warmupSetsCount} cal.` : ''}`;
          xpEl.title = bd.summaryText;
        }
        const countEl = panel.querySelector('#gk-plyo-count');
        const badgeEl = panel.querySelector('#gk-plyo-badge');
        if (countEl && badgeEl) {
          const cnt = computeDraftPlyoContacts();
          const st = S.classifyPlyoContacts(cnt, true);
          countEl.textContent = String(cnt);
          countEl.style.color = st.color;
          badgeEl.className = `badge ${st.badge}`;
          badgeEl.textContent = st.label;
        }
      }

      panel.querySelectorAll('.in-reps, .in-weight, .in-sec, .in-rpe').forEach(inp => {
        inp.addEventListener('input', refreshLiveXP);
      });

      const toggleHiddenBtn = panel.querySelector('#btn-ql-toggle-hidden');
      if (toggleHiddenBtn) {
        toggleHiddenBtn.onclick = () => {
          syncDraftInputsFromDOM();
          showHiddenInPicker = !showHiddenInPicker;
          renderModal();
        };
      }

      const pasteBtn = panel.querySelector('#btn-toggle-paste');
      if (pasteBtn) {
        pasteBtn.onclick = () => {
          syncDraftInputsFromDOM();
          showQuickPaste = !showQuickPaste;
          renderModal();
          if (showQuickPaste) panel.querySelector('#ql-paste-box')?.focus();
        };
      }

      const parseBtn = panel.querySelector('#btn-parse-paste');
      if (parseBtn) {
        parseBtn.onclick = () => {
          syncDraftInputsFromDOM();
          const txt = panel.querySelector('#ql-paste-box').value;
          const items = S.parseQuickNotes(txt, state.exercises, hiddenSet);
          if (!items.length) {
            app.toast('No se detectaron líneas válidas. Usa formato "Dominadas supinas 4x8 +12kg".', 'warn');
            return;
          }
          let hiddenImported = 0;
          for (const it of items) {
            if (it.isHidden) hiddenImported++;
            addExerciseBlockToDraft(it.exerciseId, it.sets);
          }
          showQuickPaste = false;
          const extraMsg = hiddenImported > 0
            ? ` (${hiddenImported} oculto${hiddenImported > 1 ? 's' : ''} incluido${hiddenImported > 1 ? 's' : ''} solo en esta sesión)`
            : '';
          app.toast(`${items.length} ejercicio(s) añadidos desde tus notas${extraMsg}.`);
          renderModal();
        };
      }

      const addExBtn = panel.querySelector('#btn-add-ex-block');
      const addExSel = panel.querySelector('#ql-add-ex-select');
      if (addExBtn && addExSel) {
        const doAdd = () => {
          const exId = addExSel.value;
          if (!exId) return;
          syncDraftInputsFromDOM();
          addExerciseBlockToDraft(exId);
          renderModal();
        };
        addExBtn.onclick = doAdd;
        addExSel.onchange = doAdd;
      }

      // Calisthenics Assistance Mode Switch, Preset Band Pills & Per-Row Sign Toggle
      panel.querySelectorAll('[data-assist-mode]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          const [eIdxStr, mode] = btn.dataset.assistMode.split(':');
          const entry = draft.strengthEntries[Number(eIdxStr)];
          if (!entry) return;
          if (mode === 'assist') {
            entry._assistMode = true;
          } else {
            entry._assistMode = false;
            // Safely reset assisted negative sets to 0 (Corporal) instead of flipping to heavy positive lastre
            for (const st of (entry.sets || [])) {
              if ((Number(st.weight) || 0) < 0) st.weight = 0;
            }
          }
          renderModal();
        };
      });

      panel.querySelectorAll('[data-assist-pill]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          const [eIdxStr, valStr] = btn.dataset.assistPill.split(':');
          const entry = draft.strengthEntries[Number(eIdxStr)];
          const ex = entry ? exMap[entry.exerciseId] : null;
          const bandKg = Number(valStr);
          if (!entry || !ex || !Number.isFinite(bandKg)) return;
          entry._assistMode = true;
          for (const st of (entry.sets || [])) {
            if (!S.isWarmupSet(st, ex)) {
              st.weight = bandKg;
            } else if ((Number(st.weight) || 0) >= 0) {
              st.weight = Math.max(-35, bandKg - 10);
            }
          }
          renderModal();
        };
      });

      panel.querySelectorAll('[data-toggle-sign]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          const [eIdx, sIdx] = btn.dataset.toggleSign.split(':').map(Number);
          const entry = draft.strengthEntries[eIdx];
          const st = entry?.sets?.[sIdx];
          if (!st) return;
          const curW = Number(st.weight) || 0;
          if (curW < 0) {
            st.weight = 0; // Switch assisted row cleanly to 0 (Corporal)
          } else if (curW > 0) {
            st.weight = -curW;
            entry._assistMode = true;
          } else {
            // If 0, flip row sign between corporal (+) and default band (-15)
            const curIsAssist = btn.classList.contains('is-assist');
            if (curIsAssist) {
              st.weight = 0;
              entry._assistMode = false;
            } else {
              st.weight = -15;
              entry._assistMode = true;
            }
          }
          renderModal();
        };
      });

      panel.querySelectorAll('[data-add-warmup]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          const eIdx = Number(btn.dataset.addWarmup);
          const entry = draft.strengthEntries[eIdx];
          const ex = entry ? exMap[entry.exerciseId] : null;
          if (!entry || !ex) return;
          const effSets = entry.sets.filter(st => !S.isWarmupSet(st, ex));
          const ref = effSets[0] || entry.sets[entry.sets.length - 1] || { weight: 40, reps: 8, seconds: 15 };
          let warmWeight = 0;
          if (ex.type === 'weighted') {
            const baseW = Number(ref.weight) || 0;
            warmWeight = baseW > 0 ? Math.max(2.5, Math.round((baseW * 0.5) / 2.5) * 2.5) : 20;
          } else if (ex.allowAssistance) {
            const baseW = Number(ref.weight) || 0;
            if (baseW < 0) {
              // Suggest equal or stronger band assistance so warm-up is easier than working sets
              warmWeight = Math.max(-35, baseW - 10);
            }
          }
          const newWarm = {
            weight: warmWeight,
            reps: ex.type === 'isometric' ? 0 : (Number(ref.reps) || 8),
            seconds: ex.type === 'isometric' ? Math.max(5, Math.round((Number(ref.seconds) || 15) * 0.5)) : 0,
            rpe: 4
          };
          const firstEffIdx = entry.sets.findIndex(st => !S.isWarmupSet(st, ex));
          if (firstEffIdx >= 0) entry.sets.splice(firstEffIdx, 0, newWarm);
          else entry.sets.push(newWarm);
          renderModal();
        };
      });

      panel.querySelectorAll('[data-toggle-warmup]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          const [eIdx, sIdx] = btn.dataset.toggleWarmup.split(':').map(Number);
          const entry = draft.strengthEntries[eIdx];
          const ex = entry ? exMap[entry.exerciseId] : null;
          const st = entry?.sets?.[sIdx];
          if (!st || !ex) return;
          st.rpe = S.isWarmupSet(st, ex) ? 8 : 4;
          renderModal();
        };
      });

      panel.querySelectorAll('[data-add-set]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          const eIdx = Number(btn.dataset.addSet);
          const entry = draft.strengthEntries[eIdx];
          const ex = entry ? exMap[entry.exerciseId] : null;
          const effSets = ex ? entry.sets.filter(st => !S.isWarmupSet(st, ex)) : entry.sets;
          const prev = effSets[effSets.length - 1] || entry.sets[entry.sets.length - 1] || { weight: 0, reps: 8, seconds: 15, rpe: 8 };
          const cloned = { ...prev };
          if (ex && S.isWarmupSet(cloned, ex)) {
            cloned.rpe = ex.gkBlock === 'mobility' ? 3 : 8;
          }
          entry.sets.push(cloned);
          renderModal();
        };
      });

      panel.querySelectorAll('[data-del-set]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          const [eIdx, sIdx] = btn.dataset.delSet.split(':').map(Number);
          draft.strengthEntries[eIdx].sets.splice(sIdx, 1);
          if (draft.strengthEntries[eIdx].sets.length === 0) {
            draft.strengthEntries.splice(eIdx, 1);
          }
          renderModal();
        };
      });

      panel.querySelectorAll('[data-remove-entry]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          draft.strengthEntries.splice(Number(btn.dataset.removeEntry), 1);
          renderModal();
        };
      });

      // Running Tag Buttons (enforces Z2 auto-exclude!)
      panel.querySelectorAll('[data-run-tag]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          const [rIdxStr, tagId] = btn.dataset.runTag.split(':');
          const run = draft.enduranceEntries[Number(rIdxStr)];
          if (!run) return;
          run.sessionTag = tagId;
          run.useForPrediction = Boolean(runTags[tagId]?.defaultUseForPrediction);
          renderModal();
        };
      });

      // Live pace, VDOT & Heart Rate Zone preview on typing distance/time/HR
      panel.querySelectorAll('[data-run-idx]').forEach(block => {
        const rIdx = Number(block.dataset.runIdx);
        const updateLive = () => {
          const dist = parseFloat(block.querySelector('.in-run-dist')?.value) || 0;
          const sec = S.parseTimeToSeconds(block.querySelector('.in-run-time')?.value);
          const hr = parseInt(block.querySelector('.in-run-hr')?.value, 10) || 0;
          const el = block.querySelector(`#live-pace-${rIdx}`);
          if (el) {
            const p = dist > 0 && sec > 0 ? S.formatPace(sec / dist) : '—';
            const vd = dist >= 1.5 && sec > 0 ? S.computeVDOT(dist, sec) : 0;
            el.textContent = `Ritmo: ${p}${vd ? ` · VDOT eq. ${vd}` : ''}`;
          }
          const hrzEl = block.querySelector(`#live-hrz-${rIdx}`);
          if (hrzEl) {
            const z = hr > 0 ? S.classifyHeartRateZone(hr, hrZones) : null;
            hrzEl.innerHTML = z
              ? `<span class="badge mono" style="padding:1px 7px;font-size:10.5px;border-color:${z.color};color:${z.color}">${z.code} · ${esc(z.name)}</span>`
              : '';
          }
          refreshLiveXP();
        };
        block.querySelector('.in-run-dist')?.addEventListener('input', updateLive);
        block.querySelector('.in-run-time')?.addEventListener('input', updateLive);
        block.querySelector('.in-run-hr')?.addEventListener('input', updateLive);
      });

      const addRunBtn = panel.querySelector('#btn-add-run-entry');
      if (addRunBtn) {
        addRunBtn.onclick = () => {
          syncDraftInputsFromDOM();
          draft.enduranceEntries.push(defaultRunEntry());
          renderModal();
        };
      }

      panel.querySelectorAll('[data-del-run]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          draft.enduranceEntries.splice(Number(btn.dataset.delRun), 1);
          renderModal();
        };
      });

      // Otros (Free Sport / Matches / Hiking / Cycling) Wiring
      panel.querySelectorAll('[data-other-sub]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          const [oIdxStr, subId] = btn.dataset.otherSub.split(':');
          const oth = draft.otherEntries[Number(oIdxStr)];
          if (!oth) return;
          oth.subtype = subId;
          const subDef = otherSubtypes[subId];
          if (subDef && !oth.durationMin) oth.durationMin = subDef.defaultMin;
          renderModal();
        };
      });

      panel.querySelectorAll('[data-other-idx]').forEach(block => {
        const oIdx = Number(block.dataset.otherIdx);
        const updateOtherLive = () => {
          const mins = Math.max(0, parseFloat(block.querySelector('.in-other-min')?.value) || 0);
          const rpe = Math.min(10, Math.max(1, parseFloat(block.querySelector('.in-other-rpe')?.value) || 6));
          const au = Math.round(mins * rpe);
          const xpVar = au > 0 ? Math.min(110, Math.round(au * 0.10)) : 0;
          const el = block.querySelector(`#live-other-au-${oIdx}`);
          if (el) {
            el.textContent = `Carga interna: ${au} AU · +${xpVar} XP var.${au > 0 && au < 120 ? ' (base suave +25)' : ''}`;
          }
          refreshLiveXP();
        };
        block.querySelector('.in-other-min')?.addEventListener('input', updateOtherLive);
        block.querySelector('.in-other-rpe')?.addEventListener('input', updateOtherLive);
        block.querySelector('.in-other-dist')?.addEventListener('input', refreshLiveXP);
      });

      const addOtherBtn = panel.querySelector('#btn-add-other-entry');
      if (addOtherBtn) {
        addOtherBtn.onclick = () => {
          syncDraftInputsFromDOM();
          draft.otherEntries.push(defaultOtherEntry());
          renderModal();
        };
      }

      panel.querySelectorAll('[data-del-other]').forEach(btn => {
        btn.onclick = () => {
          syncDraftInputsFromDOM();
          draft.otherEntries.splice(Number(btn.dataset.delOther), 1);
          renderModal();
        };
      });

      async function saveSession() {
        syncDraftInputsFromDOM();
        // Clean out empty entries & ephemeral UI flags across all modalities
        draft.enduranceEntries = draft.enduranceEntries.filter(r => (Number(r.distanceKm) || 0) > 0 && (Number(r.durationSec) || 0) > 0);
        draft.strengthEntries = draft.strengthEntries.filter(e => e.sets && e.sets.length > 0).map(e => {
          const { _assistMode, ...cleanEntry } = e;
          return cleanEntry;
        });
        draft.otherEntries = (draft.otherEntries || []).filter(o => (Number(o.durationMin) || 0) > 0);

        if (!draft.strengthEntries.length && !draft.enduranceEntries.length && !draft.otherEntries.length) {
          app.toast('Añade al menos un ejercicio, una carrera o una actividad en Otros antes de guardar.', 'warn');
          return;
        }

        const finalAuto = syncDraftDisciplines();
        if (!draft.disciplines || draft.disciplines.length === 0) {
          draft.disciplines = finalAuto.active.length ? [...finalAuto.active] : [activeTab];
        }
        draft.disciplinesManual = Boolean(disciplinesManual);

        if (!draft.title.trim()) {
          if (draft.disciplines.length > 1) {
            draft.title = 'Sesión Híbrida · ' + draft.disciplines.map(d => window.TENSOR.DISCIPLINES[d]?.label).join(' + ');
          } else if (draft.disciplines[0] === 'running' && draft.enduranceEntries[0]) {
            const r = draft.enduranceEntries[0];
            draft.title = `Carrera ${r.distanceKm} km · ${runTags[r.sessionTag]?.label || 'Rodaje'}`;
          } else if (draft.disciplines[0] === 'other' && draft.otherEntries[0]) {
            const o = draft.otherEntries[0];
            const subLbl = otherSubtypes[o.subtype]?.label || 'Deporte libre';
            draft.title = o.customLabel?.trim()
              ? `${o.customLabel.trim()} · ${o.durationMin} min`
              : `${subLbl} · ${o.durationMin} min`;
          } else {
            const firstEx = exMap[draft.strengthEntries[0]?.exerciseId];
            draft.title = `${window.TENSOR.DISCIPLINES[draft.disciplines[0]]?.label} · ${firstEx?.name || 'Entrenamiento'}`;
          }
        }

        const xpBreakdown = S.calculateSessionXPBreakdown(draft, exMap, state.sessions, state.bodyweightLog);
        draft.xpEarned = xpBreakdown.total;
        await app.upsertSession(draft, Boolean(editingSession), xpBreakdown.prs);
        closeModal();
      }

      panel.querySelector('#ql-save').onclick = saveSession;

      // Ctrl+Enter shortcut inside modal
      panel.onkeydown = (ev) => {
        if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
          ev.preventDefault();
          saveSession();
        }
      };
    }

    renderModal();
  }

  /* ==========================================================================
     2. EXERCISE DETAIL INSPECTOR MODAL (PRs + Evolution Chart + Full History)
     ========================================================================== */
  function openExerciseDetail(exerciseId) {
    const app = window.TENSOR.App;
    const state = app.getState();
    const ex = state.exercises.find(e => e.id === exerciseId);
    if (!ex) return;

    let activeMetric = ex.type === 'timed_speed'
      ? 'bestTimeSec'
      : (ex.type === 'isometric'
          ? 'maxHold'
          : (ex.plyoContactsPerRep ? 'plyoContacts' : (ex.type === 'bodyweight' ? 'maxReps' : 'best1RM')));

    // Collect chronological history
    const logs = [];
    const defaultBw = S.getLatestBodyweight(state.bodyweightLog, 75);
    for (const s of [...state.sessions].sort((a, b) => a.date.localeCompare(b.date))) {
      const entry = (s.strengthEntries || []).find(e => e.exerciseId === ex.id);
      if (!entry) continue;
      const bw = S.getBodyweightAtDate(state.bodyweightLog, s.date, defaultBw);
      const m = S.computeExerciseEntryMetrics(entry, ex, bw);
      logs.push({ session: s, entry, metrics: m, bw });
    }

    const effLogs = logs.filter(l => l.metrics.effectiveSetsCount > 0);
    const pr1RM = effLogs.length ? Math.max(...effLogs.map(l => l.metrics.best1RM)) : 0;
    const prWeight = effLogs.length ? Math.max(...effLogs.map(l => l.metrics.maxWeight)) : null;
    const prUnassistedReps = effLogs.length ? Math.max(...effLogs.map(l => l.metrics.unassistedMaxReps || 0)) : 0;
    const prReps = prUnassistedReps > 0 ? prUnassistedReps : (effLogs.length ? Math.max(...effLogs.map(l => l.metrics.maxReps)) : 0);
    const prUnassistedHold = effLogs.length ? Math.max(...effLogs.map(l => l.metrics.unassistedMaxHold || 0)) : 0;
    const prHold = prUnassistedHold > 0 ? prUnassistedHold : (effLogs.length ? Math.max(...effLogs.map(l => l.metrics.maxHold)) : 0);
    const prVolume = effLogs.length ? Math.max(...effLogs.map(l => l.metrics.totalVolume)) : 0;
    const prPlyo = effLogs.length ? Math.max(...effLogs.map(l => l.metrics.plyoContacts || 0)) : 0;
    const validTimes = effLogs.map(l => l.metrics.bestTimeSec).filter(v => v > 0);
    const prBestTime = validTimes.length ? Math.min(...validTimes) : 0;
    const avgBestTime = validTimes.length ? Math.round((validTimes.reduce((a, b) => a + b, 0) / validTimes.length) * 100) / 100 : 0;
    const refBwNow = S.getLatestBodyweight(state.bodyweightLog, 75);

    function render() {
      const root = document.getElementById('modal-root');
      const panel = document.getElementById('modal-panel');
      panel.classList.add('modal-wide');
      root.classList.remove('hidden');

      const metricConfigs = ex.type === 'timed_speed'
        ? [
            { id: 'bestTimeSec', label: 'Mejor tiempo (s · menor = mejor)', unit: 's' },
            { id: 'avgTimeSec', label: 'Tiempo medio sesión (s)', unit: 's' }
          ]
        : (ex.type === 'isometric'
            ? [
                { id: 'maxHold', label: ex.gkBlock === 'mobility' ? 'Duración máx. (s)' : 'Isometría máx. (s)', unit: 's' },
                { id: 'totalHold', label: 'Tiempo total (s)', unit: 's' }
              ]
            : (ex.discipline === 'goalkeeper'
                ? [
                    ...(ex.plyoContactsPerRep ? [{ id: 'plyoContacts', label: 'Contactos plio / sesión', unit: ' cont.' }] : []),
                    { id: 'maxReps', label: 'Reps máx. / serie', unit: ' reps' },
                    { id: 'totalReps', label: 'Reps totales sesión', unit: ' reps' }
                  ]
                : [
                    ...(ex.type !== 'bodyweight' ? [{ id: 'best1RM', label: '1RM Estimado (kg)', unit: ' kg' }] : []),
                    { id: 'totalVolume', label: 'Volumen total', unit: ex.type === 'bodyweight' ? ' kg eq.' : ' kg' },
                    ...((ex.type !== 'bodyweight' || ex.allowAssistance) ? [{ id: 'maxWeight', label: ex.type === 'weighted' ? 'Peso máx. (kg)' : 'Carga / Lastre (±kg)', unit: ' kg' }] : []),
                    { id: 'maxReps', label: 'Reps máx.', unit: ' reps' }
                  ]));

      const cfg = metricConfigs.find(c => c.id === activeMetric) || metricConfigs[0];
      const isSignedLoadChart = cfg.id === 'maxWeight' && ex.type !== 'weighted';
      const chartPts = logs.filter(l => l.metrics.effectiveSetsCount > 0).map(l => {
        const val = l.metrics[cfg.id];
        const formatted = isSignedLoadChart ? S.formatLoadTag(val, ex) : `${val}${cfg.unit}`;
        return {
          date: l.session.date,
          value: val,
          label: `${cfg.label}: ${formatted} (${l.metrics.effectiveSetsCount} ser. ef.)`
        };
      }).filter(p => isSignedLoadChart ? true : p.value > 0);

      const disc = window.TENSOR.DISCIPLINES[ex.discipline] || window.TENSOR.DISCIPLINES.gym;
      const proj = (cfg.id === 'best1RM' || (cfg.id === 'maxHold' && ex.gkBlock !== 'mobility')) ? S.computeLinearProjection(chartPts) : null;

      panel.innerHTML = `
        <div class="modal-header">
          <div class="row wrap">
            <span class="badge ${disc.badgeClass}">${disc.label}</span>
            ${ex.gkBlock ? `<span class="badge badge-muted">${esc(window.TENSOR.GK_BLOCKS[ex.gkBlock]?.label || ex.gkBlock)}</span>` : ''}
            <h2 style="margin:0;font-size:17px">${esc(ex.name)}</h2>
            <span class="card-subtitle">${esc(ex.pattern)}</span>
          </div>
          <div class="row">
            <button type="button" class="btn-primary btn-sm" id="ex-log-now">+ Registrar</button>
            <button class="icon-btn" id="ex-close">✕</button>
          </div>
        </div>

        <div class="modal-body stack-md">
          ${(ex.techNote || ex.source) ? `
            <div class="source-box" style="margin-top:0;border-left-color:${disc.color}">
              ${ex.techNote ? `<div style="margin-bottom:${ex.source ? '5px' : '0'};color:var(--text-primary)"><strong>Clave técnica:</strong> ${esc(ex.techNote)}</div>` : ''}
              ${ex.source ? `<div><strong>Base técnica / Fuente:</strong> ${esc(ex.source)}</div>` : ''}
            </div>
          ` : ''}

          <!-- PR Strip -->
          <div class="grid-4">
            ${ex.type === 'timed_speed' ? `
              <div class="kpi-card"><span class="kpi-label">PR Mejor Tiempo</span><span class="kpi-value mono" style="color:#60a5fa">${prBestTime ? prBestTime + 's' : '—'}</span></div>
              <div class="kpi-card"><span class="kpi-label">Media mejores cronos</span><span class="kpi-value mono">${avgBestTime ? avgBestTime + 's' : '—'}</span></div>
              <div class="kpi-card"><span class="kpi-label">Sesiones registradas</span><span class="kpi-value mono">${logs.length}</span></div>
              <div class="kpi-card"><span class="kpi-label">Criterio de mejora</span><span class="kpi-value" style="font-size:15px;color:#34d399">Menor tiempo ↓</span></div>
            ` : (ex.type === 'isometric' ? `
              <div class="kpi-card"><span class="kpi-label">${ex.gkBlock === 'mobility' ? 'Duración máx.' : 'PR Isometría máx.'}</span><span class="kpi-value mono">${prHold}s</span></div>
              <div class="kpi-card"><span class="kpi-label">Tiempo máx. sesión</span><span class="kpi-value mono">${prVolume}s</span></div>
              <div class="kpi-card"><span class="kpi-label">Sesiones registradas</span><span class="kpi-value mono">${logs.length}</span></div>
              <div class="kpi-card"><span class="kpi-label">Tipo de estímulo</span><span class="kpi-value" style="font-size:14px">${ex.gkBlock === 'mobility' ? 'Movilidad' : 'Isométrico'}</span></div>
            ` : (ex.discipline === 'goalkeeper' ? `
              <div class="kpi-card"><span class="kpi-label">PR Reps máx. / serie</span><span class="kpi-value mono">${prReps || '—'}</span></div>
              <div class="kpi-card"><span class="kpi-label">${ex.plyoContactsPerRep ? 'PR Contactos / sesión' : 'Reps totales máx.'}</span><span class="kpi-value mono">${ex.plyoContactsPerRep ? (prPlyo + ' cont.') : (logs.length ? Math.max(...logs.map(l => l.metrics.totalReps)) : '—')}</span></div>
              <div class="kpi-card"><span class="kpi-label">Sesiones registradas</span><span class="kpi-value mono">${logs.length}</span></div>
              <div class="kpi-card"><span class="kpi-label">Bloque Portero</span><span class="kpi-value" style="font-size:14px;color:#60a5fa">${esc(window.TENSOR.GK_BLOCKS[ex.gkBlock]?.short || 'Portero')}</span></div>
            ` : `
              <div class="kpi-card"><span class="kpi-label">PR 1RM Est. (Total)</span><span class="kpi-value mono">${pr1RM ? pr1RM + ' kg' : '—'}</span></div>
              <div class="kpi-card"><span class="kpi-label">${ex.type === 'weighted' ? 'PR Peso máx.' : 'PR Carga / Lastre'}</span><span class="kpi-value mono">${prWeight !== null ? S.formatLoadTag(prWeight, ex) : '—'}</span></div>
              <div class="kpi-card"><span class="kpi-label">${prUnassistedReps > 0 ? 'PR Reps libres' : 'PR Reps máx.'}</span><span class="kpi-value mono">${prReps || '—'}</span></div>
              <div class="kpi-card"><span class="kpi-label">PR Volumen sesión</span><span class="kpi-value mono">${prVolume ? prVolume.toLocaleString('es-ES') + ' kg' : '—'}</span></div>
            `))}
          </div>

          <!-- Muscle mapping -->
          <div class="row wrap" style="font-size:12px">
            <span style="color:var(--text-muted)">${ex.gkBlock === 'mobility' ? 'Zonas movilizadas (no inflan fuerza):' : 'Músculos primarios:'}</span>
            ${(ex.primaryMuscles || []).map(m => `<span class="badge ${ex.discipline === 'goalkeeper' ? 'badge-goalkeeper' : 'badge-calisthenics'}">${esc(window.TENSOR.MUSCLE_GROUPS[m]?.label || m)}</span>`).join('')}
            ${(ex.secondaryMuscles || []).length ? `
              <span style="color:var(--text-muted);margin-left:8px">${ex.gkBlock === 'mobility' ? 'Secundarios:' : 'Sinergistas:'}</span>
              ${ex.secondaryMuscles.map(m => `<span class="badge badge-muted">${esc(window.TENSOR.MUSCLE_GROUPS[m]?.label || m)}</span>`).join('')}
            ` : ''}
          </div>

          <!-- Evolution Chart -->
          <div class="card" style="padding:14px 16px">
            <div class="row-between wrap" style="margin-bottom:12px">
              <div class="row wrap" style="gap:8px">
                <strong style="font-size:13.5px">Evolución histórica${proj && proj.valid ? ' + Proyección OLS' : ''}</strong>
                ${(ex.type === 'bodyweight_weighted' || ex.allowAssistance) ? `<span class="mono" style="font-size:11px;color:var(--text-muted)">PC ref. ${refBwNow} kg</span>` : ''}
              </div>
              <div class="tabs">
                ${metricConfigs.map(mc => `
                  <button type="button" class="tab-btn ${mc.id === cfg.id ? 'active' : ''}" data-ex-metric="${mc.id}">${mc.label}</button>
                `).join('')}
              </div>
            </div>
            ${C.renderLineChart({
              points: chartPts,
              projection: proj,
              color: disc.color,
              unit: cfg.unit,
              height: 215,
              allowNegative: isSignedLoadChart,
              zeroReferenceLabel: isSignedLoadChart ? '0 kg (Corporal)' : null,
              emptyMessage: 'Aún no hay registros de este ejercicio.'
            })}
          </div>

          <!-- Chronological Table -->
          <div>
            <h3 style="margin:0 0 8px;font-size:13.5px">Historial completo (${logs.length} sesiones)</h3>
            ${logs.length === 0 ? `<div class="empty-state">Sin sesiones registradas todavía.</div>` : `
              <div class="table-scroll-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Series registradas</th>
                    <th>${ex.type === 'timed_speed' ? 'Mejor crono' : (ex.type === 'isometric' ? 'Máx. tiempo' : ((ex.discipline === 'goalkeeper' || ex.type === 'bodyweight') ? 'Reps máx.' : '1RM Est.'))}</th>
                    <th>${ex.type === 'timed_speed' ? 'Media' : (ex.plyoContactsPerRep ? 'Contactos Plio' : 'Volumen')}</th>
                  </tr>
                </thead>
                <tbody>
                  ${[...logs].reverse().map(l => {
                    const isWarmupOnly = (ex.discipline === 'gym' || ex.discipline === 'calisthenics') && l.metrics.effectiveSetsCount === 0;
                    const setChips = l.entry.sets.map(st => {
                      const valStr = S.formatSetBadgeText(st, ex);
                      if (S.isWarmupSet(st, ex)) {
                        return `<span class="badge badge-warmup">CAL ${valStr} @${st.rpe}</span>`;
                      }
                      if ((Number(st.weight) || 0) < 0) {
                        return `<span class="badge badge-assist">${valStr}${st.rpe ? ` @${st.rpe}` : ''}</span>`;
                      }
                      return `<span>${valStr}${st.rpe ? ` @${st.rpe}` : ''}</span>`;
                    }).join(' <span style="opacity:0.45">·</span> ');

                    const metricMain = isWarmupOnly
                      ? `<span style="color:var(--text-muted);font-weight:500">— (calent.)</span>`
                      : `<strong>${ex.type === 'timed_speed' ? (l.metrics.bestTimeSec + 's') : (ex.type === 'isometric' ? (l.metrics.maxHold + 's') : ((ex.discipline === 'goalkeeper' || ex.type === 'bodyweight') ? (l.metrics.maxReps + ' reps') : (l.metrics.best1RM + ' kg')))}</strong>`;

                    const volText = isWarmupOnly
                      ? `<span style="color:var(--text-muted)">0 (calent.)</span>`
                      : `${ex.type === 'timed_speed' ? (l.metrics.avgTimeSec + 's') : (ex.plyoContactsPerRep ? (l.metrics.plyoContacts + ' cont.') : (l.metrics.totalVolume.toLocaleString('es-ES') + (ex.type === 'isometric' ? 's' : (ex.discipline === 'goalkeeper' ? ' reps' : ' kg'))))}${l.metrics.warmupSetsCount > 0 ? `<div style="font-size:10.5px;color:var(--text-muted)">${l.metrics.effectiveSetsCount} ef. + ${l.metrics.warmupSetsCount} cal.</div>` : ''}`;

                    return `
                    <tr>
                      <td class="mono">${S.formatDateES(l.session.date, true)}</td>
                      <td class="mono" style="font-size:12px;color:var(--text-secondary)">${setChips}</td>
                      <td class="mono">${metricMain}</td>
                      <td class="mono">${volText}</td>
                    </tr>
                  `;
                  }).join('')}
                </tbody>
              </table>
              </div>
            `}
          </div>
        </div>
      `;

      panel.querySelector('#ex-close').onclick = closeModal;
      panel.querySelector('#ex-log-now').onclick = () => {
        closeModal();
        openQuickLog({ exerciseId: ex.id });
      };
      panel.querySelectorAll('[data-ex-metric]').forEach(b => {
        b.onclick = () => { activeMetric = b.dataset.exMetric; render(); };
      });
      app.bindChartTooltips(panel);
    }

    render();
  }

  /* ==========================================================================
     3. TEMPLATE EDITOR & CUSTOM EXERCISE MODAL
     ========================================================================== */
  function openTemplateEditor(templateId = null) {
    const app = window.TENSOR.App;
    const state = app.getState();
    const existing = templateId ? state.templates.find(t => t.id === templateId) : null;
    const draft = existing
      ? JSON.parse(JSON.stringify(existing))
      : { id: null, name: '', discipline: 'calisthenics', notes: '', items: [] };

    const exMap = Object.fromEntries(state.exercises.map(e => [e.id, e]));
    const hiddenSet = new Set(state.hiddenExerciseIds || []);
    let showHiddenInTpl = false;

    function sync() {
      const panel = document.getElementById('modal-panel');
      draft.name = panel.querySelector('#tpl-name')?.value || '';
      draft.discipline = panel.querySelector('#tpl-disc')?.value || 'calisthenics';
      draft.notes = panel.querySelector('#tpl-notes')?.value || '';
      panel.querySelectorAll('[data-tpl-row]').forEach(r => {
        const idx = Number(r.dataset.tplRow);
        if (!draft.items[idx]) return;
        draft.items[idx].targetSets = parseInt(r.querySelector('.t-sets').value, 10) || 3;
        draft.items[idx].targetReps = parseFloat(r.querySelector('.t-reps').value) || 8;
        draft.items[idx].targetWeight = parseFloat(r.querySelector('.t-wt').value) || 0;
      });
    }

    function render() {
      const root = document.getElementById('modal-root');
      const panel = document.getElementById('modal-panel');
      root.classList.remove('hidden');

      panel.innerHTML = `
        <div class="modal-header">
          <h2 style="margin:0;font-size:16px">${existing ? 'Editar plantilla de rutina' : 'Nueva plantilla de rutina'}</h2>
          <button class="icon-btn" id="tpl-close">✕</button>
        </div>
        <div class="modal-body stack-md">
          <div class="grid-2" style="gap:12px">
            <div>
              <label class="field-label">Nombre de la plantilla</label>
              <input type="text" id="tpl-name" value="${esc(draft.name)}" placeholder="Ej. Calistenia Tirón + Front Lever"/>
            </div>
            <div>
              <label class="field-label">Disciplina principal</label>
              <select id="tpl-disc">
                <option value="calisthenics" ${draft.discipline === 'calisthenics' ? 'selected' : ''}>Calistenia</option>
                <option value="gym" ${draft.discipline === 'gym' ? 'selected' : ''}>Gimnasio</option>
                <option value="goalkeeper" ${draft.discipline === 'goalkeeper' ? 'selected' : ''}>Fútbol · Portero</option>
              </select>
            </div>
          </div>

          <div>
            <label class="field-label">Notas / Enfoque</label>
            <input type="text" id="tpl-notes" value="${esc(draft.notes)}" placeholder="Descansos, orden de skills…"/>
          </div>

          <div class="row wrap" style="gap:8px">
            <select id="tpl-add-ex" style="flex:1;min-width:240px">
              <option value="">+ Añadir ejercicio a la plantilla (${showHiddenInTpl ? 'todos' : 'solo activos'})…</option>
              ${(showHiddenInTpl ? state.exercises : state.exercises.filter(e => !hiddenSet.has(e.id))).map(e => `<option value="${e.id}">${esc(e.name)}${hiddenSet.has(e.id) ? ' [Oculto]' : ''} (${window.TENSOR.DISCIPLINES[e.discipline]?.label || e.discipline})</option>`).join('')}
            </select>
            <button type="button" class="btn-secondary" id="tpl-btn-add">Añadir</button>
            ${hiddenSet.size > 0 ? `
              <button type="button" class="btn-ghost btn-sm" id="tpl-toggle-hidden">
                ${showHiddenInTpl ? 'Ocultar inactivos' : `👁 Mostrar ocultos (${hiddenSet.size})`}
              </button>
            ` : ''}
          </div>

          <div class="stack-sm">
            ${draft.items.length === 0 ? `<div class="empty-state" style="padding:18px">Añade los ejercicios habituales de esta rutina.</div>` : draft.items.map((it, idx) => {
              const ex = exMap[it.exerciseId];
              return `
                <div class="set-grid" data-tpl-row="${idx}" style="grid-template-columns: 2fr 80px 90px 95px 34px;background:var(--bg-elevated);padding:8px 10px;border-radius:8px;border:1px solid var(--border)">
                  <strong style="font-size:13px">${esc(ex?.name || it.exerciseId)}</strong>
                  <input type="number" inputmode="numeric" class="t-sets mono" value="${it.targetSets || 3}" title="Series"/>
                  <input type="number" inputmode="numeric" class="t-reps mono" value="${it.targetReps || 8}" title="${ex?.type === 'isometric' ? 'Segundos' : 'Reps'}"/>
                  <input type="number" inputmode="decimal" step="0.5" class="t-wt mono" value="${it.targetWeight || 0}" title="Peso/Lastre kg"/>
                  <button type="button" class="icon-btn" data-tpl-del="${idx}">✕</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
        <div class="modal-footer">
          <div>${existing ? `<button type="button" class="btn-danger btn-sm" id="tpl-delete">Eliminar plantilla</button>` : ''}</div>
          <div class="row">
            <button type="button" class="btn-ghost" id="tpl-cancel">Cancelar</button>
            <button type="button" class="btn-primary" id="tpl-save">Guardar plantilla</button>
          </div>
        </div>
      `;

      panel.querySelector('#tpl-close').onclick = closeModal;
      panel.querySelector('#tpl-cancel').onclick = closeModal;

      const addFn = () => {
        const exId = panel.querySelector('#tpl-add-ex').value;
        if (!exId) return;
        sync();
        draft.items.push({ exerciseId: exId, targetSets: 3, targetReps: 8, targetWeight: 0 });
        render();
      };
      panel.querySelector('#tpl-btn-add').onclick = addFn;
      panel.querySelector('#tpl-add-ex').onchange = addFn;
      const tplHidBtn = panel.querySelector('#tpl-toggle-hidden');
      if (tplHidBtn) {
        tplHidBtn.onclick = () => { sync(); showHiddenInTpl = !showHiddenInTpl; render(); };
      }

      panel.querySelectorAll('[data-tpl-del]').forEach(b => {
        b.onclick = () => { sync(); draft.items.splice(Number(b.dataset.tplDel), 1); render(); };
      });

      const delBtn = panel.querySelector('#tpl-delete');
      if (delBtn) {
        delBtn.onclick = async () => {
          await app.deleteTemplate(existing.id);
          closeModal();
        };
      }

      panel.querySelector('#tpl-save').onclick = async () => {
        sync();
        if (!draft.name.trim()) { app.toast('Pon un nombre a la plantilla.', 'warn'); return; }
        await app.upsertTemplate(draft);
        closeModal();
      };
    }

    render();
  }

  function openNewExerciseModal() {
    const app = window.TENSOR.App;
    const root = document.getElementById('modal-root');
    const panel = document.getElementById('modal-panel');
    root.classList.remove('hidden');

    const muscles = Object.values(window.TENSOR.MUSCLE_GROUPS);

    panel.innerHTML = `
      <div class="modal-header">
        <h2 style="margin:0;font-size:16px">Crear ejercicio personalizado</h2>
        <button class="icon-btn" id="nex-close">✕</button>
      </div>
      <div class="modal-body stack-md">
        <div class="grid-2" style="gap:12px">
          <div>
            <label class="field-label">Nombre del ejercicio</label>
            <input type="text" id="nex-name" placeholder="Ej. Remo con mancuerna / Planche Lean"/>
          </div>
          <div>
            <label class="field-label">Disciplina</label>
            <select id="nex-disc">
              <option value="calisthenics">Calistenia</option>
              <option value="gym">Gimnasio</option>
              <option value="goalkeeper">Fútbol · Portero</option>
            </select>
          </div>
        </div>
        <div class="grid-2" style="gap:12px">
          <div>
            <label class="field-label">Tipo de registro</label>
            <select id="nex-type">
              <option value="weighted">Carga externa (kg)</option>
              <option value="bodyweight_weighted">Peso corporal + lastre (+kg)</option>
              <option value="bodyweight">Peso corporal / Pliometría (reps)</option>
              <option value="isometric">Isométrico / Movilidad (segundos)</option>
              <option value="timed_speed">Velocidad / Agilidad COD (segundos, menor = PR)</option>
            </select>
          </div>
          <div>
            <label class="field-label">Bloque Portero (si aplica)</label>
            <select id="nex-gk-block">
              <option value="">No aplica</option>
              <option value="agility">Agilidad / COD</option>
              <option value="plyometrics">Pliometría / Potencia</option>
              <option value="mobility">Movilidad / Estiramientos (no infla fuerza)</option>
            </select>
          </div>
        </div>
        <div>
          <label class="field-label">Patrón de movimiento</label>
          <input type="text" id="nex-pattern" placeholder="Tirón horizontal / Empuje / Pliometría lateral / Movilidad cadera…"/>
        </div>
        <div>
          <label class="field-label">Músculo primario</label>
          <select id="nex-primary">
            ${muscles.map(m => `<option value="${m.id}">${esc(m.label)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="field-label">Músculo sinergista (opcional)</label>
          <select id="nex-secondary">
            <option value="">Ninguno</option>
            ${muscles.map(m => `<option value="${m.id}">${esc(m.label)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="modal-footer">
        <span></span>
        <div class="row">
          <button type="button" class="btn-ghost" id="nex-cancel">Cancelar</button>
          <button type="button" class="btn-primary" id="nex-save">Crear ejercicio</button>
        </div>
      </div>
    `;

    panel.querySelector('#nex-close').onclick = closeModal;
    panel.querySelector('#nex-cancel').onclick = closeModal;
    panel.querySelector('#nex-save').onclick = async () => {
      const name = panel.querySelector('#nex-name').value.trim();
      if (!name) { app.toast('Introduce un nombre.', 'warn'); return; }
      const type = panel.querySelector('#nex-type').value;
      const prim = panel.querySelector('#nex-primary').value;
      const sec = panel.querySelector('#nex-secondary').value;
      const disc = panel.querySelector('#nex-disc').value;
      const gkBlock = disc === 'goalkeeper' ? (panel.querySelector('#nex-gk-block')?.value || 'agility') : undefined;
      const ex = {
        id: window.TENSOR.DB.uid('ex'),
        name,
        discipline: disc,
        ...(gkBlock ? { gkBlock, countsForHypertrophy: gkBlock === 'mobility' ? false : false } : {}),
        ...(type === 'timed_speed' ? { lowerIsBetter: true } : {}),
        type,
        pattern: panel.querySelector('#nex-pattern').value.trim() || 'Personalizado',
        aliases: [name.toLowerCase()],
        primaryMuscles: [prim],
        secondaryMuscles: sec && sec !== prim ? [sec] : [],
        standards: type === 'timed_speed'
          ? { metric: 'time_low', beginner: 5.5, novice: 5.0, intermediate: 4.6, advanced: 4.3, elite: 4.0 }
          : (type === 'isometric'
              ? { metric: 'hold', beginner: 10, novice: 20, intermediate: 35, advanced: 50, elite: 70 }
              : (type === 'bodyweight'
                  ? { metric: 'reps', beginner: 5, novice: 10, intermediate: 18, advanced: 28, elite: 40 }
                  : { metric: 'ratio1RM', beginner: 0.5, novice: 0.8, intermediate: 1.15, advanced: 1.5, elite: 1.85 }))
      };
      await app.addCustomExercise(ex);
      closeModal();
    };
  }

  /* ==========================================================================
     4. GLOBAL COMMAND PALETTE / SEARCH (Ctrl+K)
     ========================================================================== */
  function openGlobalSearch() {
    const app = window.TENSOR.App;
    const state = app.getState();
    const root = document.getElementById('search-root');
    const panel = document.getElementById('search-panel');
    root.classList.remove('hidden');

    let query = '';
    let selectedIdx = 0;

    function buildResults(q) {
      const norm = S.normalizeText(q);
      const items = [];

      // Quick actions
      const actions = [
        { group: 'Acciones rápidas', title: 'Registrar nuevo entrenamiento', meta: 'Tecla N', run: () => openQuickLog() },
        { group: 'Acciones rápidas', title: 'Registrar preparación física de Portero', meta: 'Agilidad · Pliometría · Movilidad', run: () => openQuickLog({ discipline: 'goalkeeper' }) },
        { group: 'Acciones rápidas', title: 'Registrar carrera (Strava manual)', meta: 'Zona 2 / Tempo / Series', run: () => openQuickLog({ discipline: 'running' }) },
        { group: 'Acciones rápidas', title: 'Ver Reglas de XP y Tabla de Niveles', meta: 'Transparencia de gamificación', run: () => openXPRulesModal() },
        { group: 'Acciones rápidas', title: 'Ir a Habilidades y Mapa Corporal', meta: 'Tecla 3', run: () => app.navigate('skills') },
        { group: 'Acciones rápidas', title: 'Exportar copia de seguridad JSON', meta: 'Backup completo', run: () => window.TENSOR.DB.exportJSON(state) }
      ];
      for (const a of actions) {
        if (!norm || S.normalizeText(a.title + ' ' + a.meta).includes(norm)) items.push(a);
      }

      // Exercises
      for (const ex of state.exercises) {
        const hay = S.normalizeText([ex.name, ex.pattern, ...(ex.aliases || [])].join(' '));
        if (!norm || hay.includes(norm)) {
          items.push({
            group: 'Fichas de ejercicios',
            title: ex.name,
            meta: `${window.TENSOR.DISCIPLINES[ex.discipline]?.label || ex.discipline} · ${ex.pattern}`,
            run: () => openExerciseDetail(ex.id)
          });
        }
      }

      // Skill Nodes
      for (const tree of window.TENSOR.SKILL_TREES) {
        for (const node of tree.nodes) {
          if (!norm || S.normalizeText(tree.name + ' ' + node.name + ' ' + node.subtitle).includes(norm)) {
            items.push({
              group: 'Árboles de habilidades',
              title: `${tree.shortName} · ${node.name}`,
              meta: `Nivel ${node.level}`,
              run: () => app.navigate('skills', { treeId: tree.id, nodeId: node.id })
            });
          }
        }
      }

      // Templates
      for (const tpl of state.templates) {
        if (!norm || S.normalizeText(tpl.name).includes(norm)) {
          items.push({
            group: 'Plantillas de rutinas',
            title: tpl.name,
            meta: 'Cargar en Registro Rápido',
            run: () => openQuickLog({ templateId: tpl.id })
          });
        }
      }

      // Recent Sessions
      for (const s of state.sessions.slice(0, 20)) {
        if (!norm || S.normalizeText(s.title + ' ' + s.date + ' ' + (s.notes || '')).includes(norm)) {
          items.push({
            group: 'Sesiones registradas',
            title: s.title,
            meta: S.formatDateES(s.date, true),
            run: () => app.openDayDrawer(s.date)
          });
        }
      }

      return items.slice(0, 18);
    }

    function renderResults() {
      const results = buildResults(query);
      if (selectedIdx >= results.length) selectedIdx = 0;

      const listEl = panel.querySelector('#search-results');
      if (!results.length) {
        listEl.innerHTML = `<div class="empty-state" style="margin:8px;padding:20px">Sin resultados para "${esc(query)}".</div>`;
        return;
      }

      let html = '';
      let lastGroup = '';
      results.forEach((it, idx) => {
        if (it.group !== lastGroup) {
          html += `<div class="search-group-label">${esc(it.group)}</div>`;
          lastGroup = it.group;
        }
        html += `
          <div class="search-item ${idx === selectedIdx ? 'selected' : ''}" data-sr-idx="${idx}">
            <span>${esc(it.title)}</span>
            <span style="font-size:12px;color:var(--text-muted)">${esc(it.meta)}</span>
          </div>
        `;
      });
      listEl.innerHTML = html;

      listEl.querySelectorAll('[data-sr-idx]').forEach(el => {
        el.onclick = () => {
          const item = results[Number(el.dataset.srIdx)];
          closeSearch();
          if (item) item.run();
        };
      });
    }

    panel.innerHTML = `
      <div class="search-input-wrap">
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" style="color:var(--text-muted)">
          <circle cx="9" cy="9" r="5.5"/><path d="M13.5 13.5L17 17"/>
        </svg>
        <input type="text" id="global-search-input" placeholder="Buscar ejercicio, habilidad, plantilla, sesión o acción…" autocomplete="off"/>
        <span class="kbd-chip">Esc</span>
      </div>
      <div id="search-results" class="search-results"></div>
    `;

    const input = panel.querySelector('#global-search-input');
    input.focus();
    renderResults();

    input.oninput = () => {
      query = input.value;
      selectedIdx = 0;
      renderResults();
    };

    input.onkeydown = (ev) => {
      const results = buildResults(query);
      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        selectedIdx = (selectedIdx + 1) % Math.max(1, results.length);
        renderResults();
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        selectedIdx = (selectedIdx - 1 + Math.max(1, results.length)) % Math.max(1, results.length);
        renderResults();
      } else if (ev.key === 'Enter' && results[selectedIdx]) {
        ev.preventDefault();
        const item = results[selectedIdx];
        closeSearch();
        item.run();
      }
    };
  }

  /* ==========================================================================
     5. TRANSPARENT XP RULES & LEVEL TABLE MODAL (ATLAS-style)
     ========================================================================== */
  function openXPRulesModal() {
    const app = window.TENSOR.App;
    const state = app.getState();
    const exMap = Object.fromEntries(state.exercises.map(e => [e.id, e]));
    const xpProf = S.computeXPProfile(state.sessions, state.skillProgress, exMap);
    const g = xpProf.global;
    const maxLv = Math.max(30, g.level + 5);
    const levelRows = S.buildLevelTable(maxLv);

    const root = document.getElementById('modal-root');
    const panel = document.getElementById('modal-panel');
    panel.classList.add('modal-wide');
    root.classList.remove('hidden');

    panel.innerHTML = `
      <div class="modal-header">
        <div class="row wrap">
          <h2 style="margin:0;font-size:17px">Reglas de XP, Niveles y Rangos Atléticos</h2>
          <span class="badge badge-calisthenics mono">Nivel ${g.level} · ${esc(g.rank.label)}</span>
        </div>
        <button class="icon-btn" id="xpr-close" title="Cerrar (Esc)">✕</button>
      </div>

      <div class="modal-body stack-lg">
        <!-- Current Status Banner -->
        <div class="prediction-hero stack-sm">
          <div class="row-between wrap">
            <div>
              <span style="font-size:11.5px;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted)">Tu posición actual</span>
              <div style="font-size:20px;font-weight:700;margin-top:2px">
                Nivel <span class="mono">${g.level}</span> · <span style="color:${g.rank.color}">${esc(g.rank.label)}</span>
              </div>
            </div>
            <div style="text-align:right" class="mono">
              <div style="font-size:15px;font-weight:700;color:var(--accent)">${g.totalXp.toLocaleString('es-ES')} XP totales</div>
              <div style="font-size:12px;color:var(--text-secondary)">Te faltan <strong>${g.remainingToNext} XP</strong> para Nivel ${g.level + 1}</div>
            </div>
          </div>
          <div class="progress-track" style="height:10px">
            <div class="progress-fill" style="width:${g.pct}%"></div>
          </div>
          <div class="row wrap" style="gap:8px;margin-top:2px">
            ${['calisthenics', 'gym', 'running', 'goalkeeper'].map(d => {
              const info = window.TENSOR.DISCIPLINES[d];
              const lv = xpProf.disciplines[d];
              return `<span class="badge ${info.badgeClass}">${info.label} Nv.${lv.level} (${esc(lv.rank.label)}) · ${lv.totalXp} XP</span>`;
            }).join('')}
            ${xpProf.otherSummary?.sessionsCount > 0 ? `
              <span class="badge badge-other">Otros · ${xpProf.otherSummary.sessionsCount} ses. (${xpProf.otherSummary.totalHours} h · ${xpProf.otherSummary.totalXP} XP al Global)</span>
            ` : ''}
          </div>
        </div>

        <!-- Scoring Rules Breakdown -->
        <div class="stack-sm">
          <h3 style="margin:0;font-size:14.5px">1. Baremo exacto de puntuación (XP por acción)</h3>
          <div class="table-scroll-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Acción / Disciplina</th>
                <th>Puntos (XP)</th>
                <th>Tope y criterio técnico</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Sesión completada (Base)</strong></td>
                <td class="mono" style="color:#34d399"><strong>+50 XP</strong></td>
                <td style="color:var(--text-secondary)">Calistenia, Gimnasio, Carrera, Portero (Agilidad/Pliometría/Preventivos) u Otros con carga real (<code>AU ≥ 120</code>).</td>
              </tr>
              <tr>
                <td><strong>Sesión exclusiva de Movilidad Portero</strong></td>
                <td class="mono" style="color:#60a5fa"><strong>+25 XP</strong> base + <strong>+2 XP/serie</strong></td>
                <td style="color:var(--text-secondary)">Tope total <strong>55 XP</strong> (premia constancia sin inflar nivel frente a sesiones intensas).</td>
              </tr>
              <tr>
                <td><strong>Gimnasio y Calistenia (Volumen)</strong></td>
                <td class="mono" style="color:#fbbf24"><strong>+4 XP</strong> / serie efectiva</td>
                <td style="color:var(--text-secondary)">Solo cuentan series con <strong>RPE &gt; 5</strong> (o sin RPE). Tope <strong>+90 XP</strong>/sesión (~22 series efectivas; evita volumen basura).</td>
              </tr>
              <tr>
                <td><strong>Carrera (Distancia × Intensidad)</strong></td>
                <td class="mono" style="color:#c4b5fd"><strong>+8</strong> (Z2) · <strong>+11</strong> (Tempo/Series) · <strong>+14 XP/km</strong> (Test)</td>
                <td style="color:var(--text-secondary)">Tope <strong>+140 XP</strong> por sesión. Zona 2 suma base aeróbica sin contaminar el predictor VDOT.</td>
              </tr>
              <tr>
                <td><strong>Portero (Agilidad / Pliometría / Preventivos)</strong></td>
                <td class="mono" style="color:#60a5fa"><strong>+4 XP/serie</strong> + <strong>+6 XP/bloque plio</strong></td>
                <td style="color:var(--text-secondary)">Tope bonus pliométrico <strong>+25 XP</strong> (alineado con 40–60 contactos NSCA).</td>
              </tr>
              <tr>
                <td><strong>Otros / Deporte libre (Session-RPE)</strong></td>
                <td class="mono" style="color:#f472b6"><strong>+0.10 XP</strong> / AU <span style="color:var(--text-muted)">(min × RPE)</span></td>
                <td style="color:var(--text-secondary)">Tope variable <strong>+110 XP</strong> (+50 base si <code>AU ≥ 120</code>; +25 base suave si <code>AU &lt; 120</code>). Ej.: partido 60m @RPE 8 = <strong>98 XP</strong>. Suma directamente al <strong>Nivel Global</strong> (sin alterar los 4 sub-niveles atléticos ni contaminar VDOT/1RM).</td>
              </tr>
              <tr>
                <td><strong>Sesión Híbrida (≥2 etiquetas activas)</strong></td>
                <td class="mono" style="color:#38bdf8"><strong>+20 XP</strong> <span style="color:var(--text-muted)">(+10 si 2ª es movilidad)</span></td>
                <td style="color:var(--text-secondary)">Se evalúa sobre las <strong>etiquetas finales activas</strong>. En modo automático, una disciplina de fuerza secundaria con <strong>&lt;3 ejercicios y &lt;8 series efectivas</strong> se absorbe como trabajo accesorio (su XP y PRs suman a la disciplina dominante activa). Puedes anularlo en 1 clic desde el modal <kbd class="kbd-chip">N</kbd>.</td>
              </tr>
              <tr>
                <td><strong>Batir una Marca Personal (PR)</strong></td>
                <td class="mono" style="color:#34d399"><strong>+25 XP</strong> / PR batido</td>
                <td style="color:var(--text-secondary)">Tope <strong>+75 XP</strong>/sesión. Solo aplica si el ejercicio ya tenía ≥1 registro previo (1RM, hold, reps o menor tiempo COD).</td>
              </tr>
              <tr>
                <td><strong>Desbloquear Nodo de Habilidad</strong></td>
                <td class="mono" style="color:#34d399"><strong>+120 XP</strong></td>
                <td style="color:var(--text-secondary)">Al cumplir el criterio objetivo de dominio en los árboles de Calistenia.</td>
              </tr>
            </tbody>
          </table>
          </div>

          <div class="source-box" style="margin-top:4px">
            <strong>Qué NO suma XP extra:</strong> series de calentamiento en Gimnasio o Calistenia (<code>RPE ≤ 5</code>; se guardan en tu historial, pero no suman XP ni alteran 1RM/PRs/Mapa Corporal — una sesión 100 % de calentamiento suma <strong>0 XP</strong>), editar sesiones pasadas sin superar un PR (solo recalcula su XP, nunca duplica), registrar peso corporal, crear/editar plantillas o activar/ocultar ejercicios del catálogo.
          </div>
        </div>

        <!-- Complete Levels & Ranks Table -->
        <div class="stack-sm">
          <div class="row-between wrap">
            <h3 style="margin:0;font-size:14.5px">2. Tabla completa de Niveles y Rangos (Niveles 1–${maxLv})</h3>
            <span class="mono" style="font-size:12px;color:var(--text-muted)">Fórmula abierta: XP(L → L+1) = 220 + (L − 1) × 85</span>
          </div>
          <div class="table-scroll-wrap" style="max-height:290px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--radius-md)">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Nivel</th>
                  <th>Rango Atlético</th>
                  <th>XP Acumulado</th>
                  <th>XP para subir</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                ${levelRows.map(r => {
                  const isCurr = r.level === g.level;
                  const isDone = r.level < g.level;
                  return `
                    <tr class="${isCurr ? 'rank-row-current' : ''}">
                      <td class="mono"><strong>Nv. ${r.level}</strong></td>
                      <td><span class="badge" style="border-color:${r.rank.color};color:${r.rank.color}">${esc(r.rank.label)}</span></td>
                      <td class="mono">${r.cumulativeXP.toLocaleString('es-ES')} XP</td>
                      <td class="mono">+${r.neededForNext.toLocaleString('es-ES')} XP</td>
                      <td style="font-size:12px">
                        ${isCurr
                          ? `<span style="color:#38bdf8;font-weight:700">← Tu nivel actual (${g.pct}%)</span>`
                          : (isDone ? `<span style="color:#34d399">Superado ✓</span>` : `<span class="mono" style="color:var(--text-muted)">Faltan ${(r.cumulativeXP - g.totalXp).toLocaleString('es-ES')} XP</span>`)}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="modal-footer">
        <span style="font-size:12px;color:var(--text-muted)">Aplica de forma idéntica al Nivel Global y a los 4 sub-niveles por disciplina.</span>
        <button type="button" class="btn-primary btn-sm" id="xpr-ok">Entendido</button>
      </div>
    `;

    panel.querySelector('#xpr-close').onclick = closeModal;
    panel.querySelector('#xpr-ok').onclick = closeModal;
    // Scroll current level smoothly into view inside the table
    const curRow = panel.querySelector('.rank-row-current');
    if (curRow) setTimeout(() => curRow.scrollIntoView({ block: 'center', behavior: 'instant' }), 20);
  }

  return {
    closeModal,
    closeSearch,
    openQuickLog,
    openExerciseDetail,
    openTemplateEditor,
    openNewExerciseModal,
    openGlobalSearch,
    openXPRulesModal
  };
})();
