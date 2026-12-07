/* ==========================================================================
   TENSOR — Application Controller, Keyboard Shortcuts & State Orchestration
   ========================================================================== */

window.TENSOR = window.TENSOR || {};

window.TENSOR.App = (function () {
  const S = window.TENSOR.Science;
  const DB = window.TENSOR.DB;
  const Views = window.TENSOR.Views;
  const Modals = window.TENSOR.Modals;

  let state = null;
  let currentView = 'dashboard';
  const uiState = {
    calSubTab: 'calendar',
    calMode: 'month',
    calCursor: S.todayISO(),
    tplFilterDisc: 'all',
    exFilterDisc: 'all',
    exFilterMuscle: 'all',
    exFilterVis: 'all',
    exSearch: '',
    selectedTreeId: 'handstand',
    selectedNodeId: null,
    selectedMuscleId: 'lats',
    prilepinMax: null,
    progSubTab: 'running',
    progExId: null
  };

  function getState() {
    return state;
  }

  /* ---------- Toasts ---------- */
  function toast(message, variant = 'ok') {
    const stack = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${variant === 'warn' ? 'toast-warn' : (variant === 'danger' ? 'toast-danger' : '')}`;
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  /* ---------- Sidebar XP & Sync Status ---------- */
  function updateSidebarMeta() {
    const exMap = Object.fromEntries(state.exercises.map(e => [e.id, e]));
    const xpProf = S.computeXPProfile(state.sessions, state.skillProgress, exMap);
    const xpCard = document.getElementById('sidebar-xp-card');
    if (xpCard) {
      xpCard.title = 'Clic para abrir Reglas de XP, Niveles y Rangos Atléticos';
      xpCard.innerHTML = `
        <div class="xp-head">
          <span class="xp-level-badge">Nv. ${xpProf.global.level} · <span style="color:${xpProf.global.rank.color}">${xpProf.global.rank.label}</span></span>
          <span class="xp-numbers mono">${xpProf.global.currentLevelXP}/${xpProf.global.nextLevelXP} XP</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${xpProf.global.pct}%"></div>
        </div>
      `;
    }

    const sync = DB.getSyncStatus();
    const gist = DB.getGistStatus();
    const dot = document.getElementById('sync-dot');
    const label = document.getElementById('sync-label');
    const btn = document.getElementById('btn-sync-status');

    // Compute unified status descriptor (Gist cloud sync takes priority in indicator if configured)
    let dotCls = 'status-dot';
    let txt = 'IndexedDB (vincular)';
    let tip = 'Configurar sincronización GitHub Gist u OneDrive';
    if (gist.configured) {
      if (gist.state === 'synced') {
        dotCls = 'status-dot synced';
        txt = 'Gist sincronizado';
        tip = `GitHub Gist sincronizado${gist.lastSyncTime ? ` (${gist.lastSyncTime.toLocaleTimeString()})` : ''} · Clic para sincronizar ahora`;
      } else if (gist.state === 'syncing') {
        dotCls = 'status-dot syncing';
        txt = 'Sincronizando…';
        tip = 'Sincronizando con GitHub Gist…';
      } else if (gist.state === 'pending' || gist.state === 'offline') {
        dotCls = 'status-dot warning';
        txt = gist.online ? 'Cambios pendientes' : 'Offline · Pendiente';
        tip = gist.lastError || 'Cambios guardados localmente; se subirán al Gist automáticamente';
      } else if (gist.state === 'error') {
        dotCls = 'status-dot error';
        txt = 'Error Gist';
        tip = gist.lastError || 'Error al sincronizar con GitHub Gist · Clic para revisar';
      }
    } else if (sync.state === 'synced') {
      dotCls = 'status-dot synced';
      txt = `OneDrive · ${sync.fileName}`;
      tip = `Sincronizado con ${sync.fileName} · Clic para ir a Archivo`;
    } else if (sync.state === 'needs_permission') {
      dotCls = 'status-dot warning';
      txt = 'Reconectar .json (1 clic)';
      tip = `Permiso de escritura pendiente para ${sync.fileName} · Haz clic para reconectar y guardar ahora`;
    }

    if (dot && label) {
      dot.className = dotCls;
      label.textContent = txt;
      if (btn) btn.title = tip;
    }

    // Mobile Top Bar sync indicator & XP level badge
    const mDot = document.getElementById('mobile-sync-dot');
    const mSyncBtn = document.getElementById('mobile-sync-btn');
    if (mDot) mDot.className = dotCls;
    if (mSyncBtn) mSyncBtn.title = tip;
    const mXp = document.getElementById('mobile-xp-pill');
    if (mXp) {
      mXp.textContent = `Nv.${xpProf.global.level}`;
      mXp.style.borderColor = xpProf.global.rank.color;
      mXp.style.color = xpProf.global.rank.color;
    }
  }

  /* ---------- Navigation & Rendering ---------- */
  function navigate(viewName, params = {}) {
    currentView = viewName;
    if (viewName === 'skills') {
      if (params.treeId) uiState.selectedTreeId = params.treeId;
      if (params.nodeId) uiState.selectedNodeId = params.nodeId;
    }
    if (viewName === 'progress' && params.subTab) {
      uiState.progSubTab = params.subTab;
    }

    document.querySelectorAll('.nav-item, .mobile-nav-item').forEach(btn => {
      if (btn.dataset.view) {
        btn.classList.toggle('active', btn.dataset.view === currentView);
      }
    });
    document.getElementById('main-content').scrollTop = 0;
    window.scrollTo(0, 0);
    render();
  }

  function render() {
    if (!state) return;
    updateSidebarMeta();
    const container = document.getElementById('view-container');
    if (currentView === 'dashboard') Views.renderDashboard(container, state, uiState);
    else if (currentView === 'calendar') Views.renderCalendarView(container, state, uiState);
    else if (currentView === 'skills') Views.renderSkillsView(container, state, uiState);
    else if (currentView === 'progress') Views.renderProgressView(container, state, uiState);
  }

  /* ---------- Day Detail Drawer ---------- */
  function openDayDrawer(isoDate) {
    Views.renderDayDrawer(isoDate, state);
    document.getElementById('drawer-backdrop').classList.remove('hidden');
    document.getElementById('day-drawer').classList.remove('hidden');
  }

  function closeDayDrawer() {
    document.getElementById('drawer-backdrop').classList.add('hidden');
    document.getElementById('day-drawer').classList.add('hidden');
  }

  /* ---------- Interactive SVG Chart Tooltips ---------- */
  function bindChartTooltips(rootEl) {
    const tooltip = document.getElementById('floating-tooltip');
    rootEl.querySelectorAll('.chart-pt').forEach(pt => {
      pt.addEventListener('mouseenter', (ev) => {
        tooltip.innerHTML = `
          <div style="font-weight:700;margin-bottom:2px">${pt.dataset.tipTitle || ''}</div>
          <div class="mono" style="color:var(--text-secondary)">${pt.dataset.tipBody || ''}</div>
        `;
        tooltip.classList.remove('hidden');
        const x = Math.min(window.innerWidth - 260, ev.clientX + 12);
        const y = Math.max(10, ev.clientY - 54);
        tooltip.style.left = `${x}px`;
        tooltip.style.top = `${y}px`;
      });
      pt.addEventListener('mouseleave', () => tooltip.classList.add('hidden'));
    });
  }

  /* ---------- State Persistence Helper ---------- */
  async function commit() {
    await DB.saveState(state);
    render();
  }

  /* ---------- CRUD & Domain Mutations ---------- */
  async function upsertSession(draft, isEdit, beatenPRs = []) {
    const exMap = Object.fromEntries(state.exercises.map(e => [e.id, e]));
    const prevLevel = S.computeXPProfile(state.sessions, state.skillProgress, exMap).global.level;
    draft.updatedAt = new Date().toISOString();
    if (isEdit && draft.id) {
      const idx = state.sessions.findIndex(s => s.id === draft.id);
      if (idx >= 0) state.sessions[idx] = draft;
    } else {
      draft.id = DB.uid('ses');
      state.sessions.unshift(draft);
    }
    // Remove tombstone if re-saving same ID
    if (Array.isArray(state.deletedSessionIds)) {
      state.deletedSessionIds = state.deletedSessionIds.filter(d => d.id !== draft.id);
    }
    state.sessions.sort((a, b) => b.date.localeCompare(a.date));

    const nextProf = S.computeXPProfile(state.sessions, state.skillProgress, exMap).global;
    await DB.emitEvent(state, 'workout.completed', {
      sessionId: draft.id,
      date: draft.date,
      title: draft.title,
      disciplines: draft.disciplines,
      xpEarned: draft.xpEarned,
      prsCount: beatenPRs.length
    });
    if (beatenPRs.length > 0) {
      await DB.emitEvent(state, 'pr.achieved', {
        sessionId: draft.id,
        date: draft.date,
        prs: beatenPRs
      });
    }
    const prMsg = beatenPRs.length > 0 ? ` · ¡${beatenPRs.length} nuevo(s) PR!` : '';
    if (nextProf.level > prevLevel) {
      await DB.emitEvent(state, 'level.up', { newLevel: nextProf.level, rank: nextProf.rank.label });
      toast(`¡Subida a Nivel ${nextProf.level} (${nextProf.rank.label})! +${draft.xpEarned} XP${prMsg}`);
    } else if (draft.xpEarned === 0) {
      toast(isEdit ? 'Sesión actualizada (0 XP · solo calentamiento).' : 'Entrenamiento guardado en tu historial (0 XP · solo calentamiento).');
    } else {
      toast(isEdit ? `Sesión actualizada (${draft.xpEarned} XP${prMsg}).` : `Entrenamiento guardado (+${draft.xpEarned} XP${prMsg}).`);
    }
    await commit();
  }

  async function deleteSession(sessionId) {
    state.sessions = state.sessions.filter(s => s.id !== sessionId);
    state.deletedSessionIds = Array.isArray(state.deletedSessionIds) ? state.deletedSessionIds : [];
    state.deletedSessionIds.unshift({ id: sessionId, deletedAt: new Date().toISOString() });
    if (state.deletedSessionIds.length > 300) state.deletedSessionIds = state.deletedSessionIds.slice(0, 300);
    toast('Sesión eliminada.');
    await commit();
  }

  async function upsertTemplate(draft) {
    if (draft.id) {
      const idx = state.templates.findIndex(t => t.id === draft.id);
      if (idx >= 0) state.templates[idx] = draft;
    } else {
      draft.id = DB.uid('tpl');
      state.templates.push(draft);
    }
    toast('Plantilla guardada.');
    await commit();
  }

  async function deleteTemplate(templateId) {
    state.templates = state.templates.filter(t => t.id !== templateId);
    toast('Plantilla eliminada.');
    await commit();
  }

  async function addCustomExercise(ex) {
    state.exercises.push(ex);
    toast(`Ejercicio "${ex.name}" añadido al catálogo (visible).`);
    await commit();
  }

  async function toggleExerciseVisibility(exerciseId) {
    state.hiddenExerciseIds = state.hiddenExerciseIds || [];
    const set = new Set(state.hiddenExerciseIds);
    const ex = state.exercises.find(e => e.id === exerciseId);
    if (set.has(exerciseId)) {
      set.delete(exerciseId);
      toast(`"${ex?.name || 'Ejercicio'}" ahora Visible en selectores.`);
    } else {
      set.add(exerciseId);
      toast(`"${ex?.name || 'Ejercicio'}" marcado como Oculto (historial y Mapa intactos).`);
    }
    state.hiddenExerciseIds = Array.from(set);
    await commit();
  }

  async function setBulkExerciseVisibility(disciplineScope, hideAll) {
    const set = new Set(state.hiddenExerciseIds || []);
    const targets = state.exercises.filter(e => disciplineScope === 'all' || e.discipline === disciplineScope);
    for (const ex of targets) {
      if (hideAll) set.add(ex.id);
      else set.delete(ex.id);
    }
    state.hiddenExerciseIds = Array.from(set);
    const lbl = disciplineScope === 'all' ? 'todo el catálogo' : (window.TENSOR.DISCIPLINES[disciplineScope]?.label || disciplineScope);
    toast(hideAll ? `Todos los ejercicios de ${lbl} marcados como Ocultos.` : `Todos los ejercicios de ${lbl} activados como Visibles.`);
    await commit();
  }

  async function restoreDefaultVisibility(disciplineScope = 'all') {
    const freshHidden = new Set(DB.computeDefaultHiddenExerciseIds(state.exercises, state.sessions));
    if (disciplineScope === 'all') {
      state.hiddenExerciseIds = Array.from(freshHidden);
    } else {
      const current = new Set(state.hiddenExerciseIds || []);
      for (const ex of state.exercises) {
        if (ex.discipline !== disciplineScope) continue;
        if (freshHidden.has(ex.id)) current.add(ex.id);
        else current.delete(ex.id);
      }
      state.hiddenExerciseIds = Array.from(current);
    }
    toast('Visibilidad restaurada a los básicos por defecto (+ ejercicios con historial).');
    await commit();
  }

  async function toggleActiveSkill(treeId) {
    state.activeSkillIds = state.activeSkillIds || [];
    if (state.activeSkillIds.includes(treeId)) {
      state.activeSkillIds = state.activeSkillIds.filter(id => id !== treeId);
      toast('Habilidad desfijada del Inicio.');
    } else {
      if (state.activeSkillIds.length >= 3) state.activeSkillIds.shift();
      state.activeSkillIds.push(treeId);
      toast('Habilidad fijada en tu pantalla de Inicio.');
    }
    await commit();
  }

  async function updateSkillNode(nodeId, patch, tree = null, node = null) {
    const prev = state.skillProgress[nodeId] || {};
    state.skillProgress[nodeId] = { ...prev, ...patch };
    if (patch.status === 'mastered' && prev.status !== 'mastered') {
      await DB.emitEvent(state, 'skill.unlocked', {
        tree: tree?.name || '',
        nodeId,
        nodeName: node?.name || nodeId,
        xpBonus: 120
      });
      toast(`¡Criterio cumplido! "${node?.name || 'Hito'}" dominado (+120 XP).`);
    } else {
      toast('Progreso de habilidad actualizado.');
    }
    await commit();
  }

  async function toggleRunPredictionFlag(sessionId, runIdx, checked) {
    const ses = state.sessions.find(s => s.id === sessionId);
    if (!ses || !ses.enduranceEntries?.[runIdx]) return;
    ses.enduranceEntries[runIdx].useForPrediction = Boolean(checked);
    toast(checked ? 'Sesión incluida en el predictor de marcas.' : 'Sesión excluida del predictor de marcas.');
    await commit();
  }

  async function addBodyweightEntry(date, weight) {
    state.profile = state.profile || { sex: 'male', age: null, restingHR: null, maxHR: null, bodyweightCustomized: false };
    const isInitialSeed = !state.profile.bodyweightCustomized
      && state.bodyweightLog.length === 1
      && Number(state.bodyweightLog[0]?.weight) === 75;
    if (isInitialSeed) {
      // Replace artificial 75 kg initial seed in-place so past sessions & chart stay clean
      state.bodyweightLog[0].weight = weight;
      if (date < state.bodyweightLog[0].date) state.bodyweightLog[0].date = date;
    } else {
      const existingIdx = state.bodyweightLog.findIndex(b => b.date === date);
      if (existingIdx >= 0) state.bodyweightLog[existingIdx].weight = weight;
      else state.bodyweightLog.push({ id: DB.uid('bw'), date, weight });
    }
    state.profile.bodyweightCustomized = true;
    state.bodyweightLog.sort((a, b) => a.date.localeCompare(b.date));
    toast(`Peso corporal actualizado: ${weight} kg.`);
    await commit();
  }

  async function updateAthleteProfile(patch) {
    state.profile = state.profile || { sex: 'male', age: null, restingHR: null, maxHR: null, bodyweightCustomized: false };
    const sex = patch.sex === 'female' ? 'female' : 'male';
    const weightKg = patch.weightKg !== undefined && patch.weightKg !== '' && patch.weightKg !== null ? Number(patch.weightKg) : null;
    const age = patch.age !== undefined && patch.age !== '' && patch.age !== null ? parseInt(patch.age, 10) : null;
    const restingHR = patch.restingHR !== undefined && patch.restingHR !== '' && patch.restingHR !== null ? parseInt(patch.restingHR, 10) : null;
    const maxHR = patch.maxHR !== undefined && patch.maxHR !== '' && patch.maxHR !== null ? parseInt(patch.maxHR, 10) : null;

    if (weightKg !== null && (!Number.isFinite(weightKg) || weightKg < 35 || weightKg > 200)) {
      toast('Introduce un peso corporal válido (35–200 kg).', 'warn');
      return false;
    }
    if (age !== null && (!Number.isFinite(age) || age < 14 || age > 95)) {
      toast('Introduce una edad fisiológica válida (14–95 años).', 'warn');
      return false;
    }
    if (restingHR !== null && (!Number.isFinite(restingHR) || restingHR < 30 || restingHR > 110)) {
      toast('Introduce una FC en reposo válida (30–110 bpm).', 'warn');
      return false;
    }
    if (maxHR !== null && (!Number.isFinite(maxHR) || maxHR < 120 || maxHR > 230)) {
      toast('Introduce una FC máxima válida (120–230 bpm).', 'warn');
      return false;
    }
    const effMax = maxHR !== null ? maxHR : (age !== null ? Math.round(208 - 0.7 * age) : null);
    if (restingHR !== null && effMax !== null && restingHR >= effMax - 30) {
      toast(`La FC reposo (${restingHR} bpm) debe ser al menos 30 bpm inferior a la FC máx (${effMax} bpm).`, 'warn');
      return false;
    }

    state.profile.sex = sex;
    state.profile.age = age;
    state.profile.restingHR = restingHR;
    state.profile.maxHR = maxHR;

    if (weightKg !== null) {
      const today = S.todayISO();
      const isInitialSeed = !state.profile.bodyweightCustomized
        && state.bodyweightLog.length === 1
        && Number(state.bodyweightLog[0]?.weight) === 75;
      if (isInitialSeed) {
        // Replace artificial 75 kg initial seed in-place (preserving earliest session date if earlier)
        state.bodyweightLog[0].weight = weightKg;
        const earliestSessionDate = state.sessions.length
          ? [...state.sessions].map(s => s.date).sort()[0]
          : today;
        if (earliestSessionDate && earliestSessionDate < state.bodyweightLog[0].date) {
          state.bodyweightLog[0].date = earliestSessionDate;
        }
      } else {
        const latest = S.getLatestBodyweight(state.bodyweightLog, 75);
        const todayIdx = state.bodyweightLog.findIndex(b => b.date === today);
        if (todayIdx >= 0) {
          state.bodyweightLog[todayIdx].weight = weightKg;
        } else if (Math.abs(latest - weightKg) > 0.01) {
          state.bodyweightLog.push({ id: DB.uid('bw'), date: today, weight: weightKg });
        }
      }
      state.profile.bodyweightCustomized = true;
      state.bodyweightLog.sort((a, b) => a.date.localeCompare(b.date));
    }

    toast('Perfil Atlético actualizado (peso, baremos y zonas cardíacas sincronizados).');
    await commit();
    return true;
  }

  async function updateSettings(patch) {
    state.settings = { ...state.settings, ...patch };
    toast('Configuración guardada.');
    await commit();
  }

  async function emitTestWebhookEvent() {
    const evt = await DB.emitEvent(state, 'tensor.ping', { message: 'Evento de prueba desde TENSOR local' });
    await commit();
    toast(evt.dispatched ? 'Evento enviado correctamente al webhook local.' : 'Evento registrado en la cola local (webhook desactivado o inaccesible).');
  }

  async function recalculatePastSessionDisciplines() {
    const exMap = Object.fromEntries(state.exercises.map(e => [e.id, e]));
    const tplMap = Object.fromEntries(state.templates.map(t => [t.id, t]));
    const changes = [];

    for (const s of state.sessions) {
      if (s.disciplinesManual) continue;
      const tplDisc = s.templateId ? tplMap[s.templateId]?.discipline : null;
      const det = S.detectSessionDisciplines(s, exMap, { templateDiscipline: tplDisc });
      if (!det.active.length) continue;
      const prevKey = [...(s.disciplines || [])].sort().join(',');
      const nextKey = [...det.active].sort().join(',');
      if (prevKey !== nextKey) {
        changes.push({ session: s, nextDisciplines: det.active });
      }
    }

    if (changes.length === 0) {
      toast('Todas tus sesiones pasadas (no manuales) ya cumplen la regla actual de etiquetas.');
      return;
    }

    if (!confirm(`Se actualizarán las etiquetas y el reparto de XP en ${changes.length} sesión(es) pasada(s) aplicando el umbral (<3 ej. y <8 ser. ef.).\n\nNo se modifican las sesiones manuales ni el historial de ejercicios, PRs o Mapa Corporal. ¿Continuar?`)) {
      return;
    }

    for (const ch of changes) {
      ch.session.disciplines = [...ch.nextDisciplines];
      const bd = S.calculateSessionXPBreakdown(ch.session, exMap, state.sessions, state.bodyweightLog);
      ch.session.xpEarned = bd.total;
    }

    toast(`Etiquetas y XP recalculados en ${changes.length} sesión(es) pasada(s).`);
    await commit();
  }

  /* ---------- Demo Data & Reset ---------- */
  async function loadDemoData() {
    if (state.sessions.length > 0 && !state.settings.isDemoLoaded) {
      if (!confirm('Ya tienes sesiones registradas. ¿Sustituirlas por los datos de demostración de 6 semanas? (Te recomendamos exportar un backup JSON antes).')) {
        return;
      }
    }
    state = window.TENSOR.DemoData.buildDemoState(state);
    toast('Datos de demostración cargados (6 semanas). Puedes borrarlos en 1 clic cuando quieras.');
    await commit();
  }

  async function clearAllData() {
    if (!confirm('¿Borrar todas las sesiones, marcas de habilidades y eventos para empezar de cero? (Se conservan tus plantillas y el catálogo de ejercicios).')) {
      return;
    }
    const fresh = DB.defaultState();
    fresh.templates = state.templates;
    fresh.exercises = state.exercises;
    fresh.hiddenExerciseIds = DB.computeDefaultHiddenExerciseIds(state.exercises, []);
    state = fresh;
    toast('Base de datos limpia. Lista para tus propios entrenamientos.');
    await commit();
  }

  /* ---------- OneDrive Local JSON Sync & Import ---------- */
  async function linkNewOneDriveJson() {
    const res = await DB.linkNewJsonFile(state);
    if (res.cancelled) return;
    if (res.ok) {
      toast(`Archivo vinculado y sincronizado: ${res.fileName}`);
      render();
    } else {
      toast(res.reason || 'No se pudo vincular el archivo.', 'warn');
    }
  }

  async function openOneDriveJson() {
    const res = await DB.linkAndLoadExistingJson();
    if (res.cancelled) return;
    if (res.ok) {
      state = res.state;
      await DB.saveState(state, { skipFileSync: true });
      toast(`Datos cargados y vinculados con ${res.fileName}`);
      render();
    } else {
      toast(res.reason || 'No se pudo abrir el archivo.', 'warn');
    }
  }

  async function forceSyncOneDrive() {
    const res = await DB.writeLinkedJson(state, true);
    if (res.ok) {
      toast(`Sincronizado en ${res.fileName}`);
      render();
    } else {
      toast('Necesitas volver a seleccionar el archivo para otorgar permiso de escritura.', 'warn');
    }
  }

  async function importJsonFile(file) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.sessions)) {
        toast('El JSON no corresponde a un backup válido de TENSOR.', 'danger');
        return;
      }
      if (!confirm(`Se importarán ${parsed.sessions.length} sesiones desde "${file.name}". ¿Reemplazar el estado actual?`)) return;
      state = DB.mergeWithDefaults(parsed);
      await commit();
      toast(`Backup restaurado (${state.sessions.length} sesiones).`);
    } catch (err) {
      toast(`Error al leer JSON: ${err.message}`, 'danger');
    }
  }

  /* ---------- GitHub Gist Cloud Sync Orchestration ---------- */
  async function runGistSync({ mode = 'auto', silent = false } = {}) {
    const res = await DB.syncGistNow(state, { mode });
    if (res.ok && res.state && (res.action === 'pulled' || res.action === 'merged')) {
      state = res.state;
      render();
    } else {
      updateSidebarMeta();
      if (currentView === 'progress' && uiState.progSubTab === 'archive') render();
    }

    if (!silent) {
      if (res.action === 'pulled') toast(`Datos actualizados desde GitHub Gist (${state.sessions.length} sesiones).`);
      else if (res.action === 'merged') toast(`Cambios offline fusionados sin pérdidas entre dispositivos (${state.sessions.length} sesiones).`);
      else if (res.action === 'pushed') toast('Cambios locales subidos a GitHub Gist.');
      else if (res.action === 'initialized') toast('GitHub Gist inicializado con tu historial local.');
      else if (res.action === 'noop') toast('GitHub Gist ya está al día.');
      else if (res.action === 'offline') toast('Sin conexión: cambios guardados en local (pendiente de subir).', 'warn');
      else if (!res.ok && res.reason) toast(res.reason, 'danger');
    } else if (res.action === 'merged') {
      toast(`Sincronización Gist: cambios offline fusionados sin pérdidas (${state.sessions.length} sesiones).`);
    } else if (res.action === 'pulled') {
      toast('Historial actualizado automáticamente desde GitHub Gist.');
    }
    return res;
  }

  async function configureGistSync({ gistUrlOrId, token }) {
    const gistId = DB.extractGistId(gistUrlOrId);
    const cleanToken = String(token || '').trim();
    if (!gistId) {
      toast('Introduce un enlace o ID de GitHub Gist válido.', 'warn');
      return false;
    }
    if (!cleanToken) {
      toast('Introduce tu GitHub Personal Access Token (con permiso gist).', 'warn');
      return false;
    }
    const existing = DB.getGistConfig();
    DB.saveGistConfig({
      gistId,
      token: cleanToken,
      filename: existing?.filename || 'tensor-datos.json',
      lastSyncedRemoteUpdatedAt: existing?.gistId === gistId ? existing.lastSyncedRemoteUpdatedAt : null,
      localDirty: existing?.gistId === gistId ? Boolean(existing.localDirty) : false
    });
    const res = await runGistSync({ mode: 'first_link', silent: false });
    if (!res.ok && res.action === 'error') {
      render();
      return false;
    }
    render();
    return true;
  }

  async function syncGistManual() {
    if (!DB.getGistStatus().configured) {
      toast('Configura primero tu enlace de Gist y token.', 'warn');
      return;
    }
    await runGistSync({ mode: 'auto', silent: false });
  }

  function disconnectGistSync() {
    if (!confirm('¿Desvincular GitHub Gist en este dispositivo? (Se borra el token de este navegador; tus datos locales y el Gist permanecen intactos).')) return;
    DB.clearGistConfig();
    toast('GitHub Gist desvinculado en este dispositivo.');
    render();
  }

  /* ---------- Global Event Wiring & Keyboard Shortcuts ---------- */
  function bindShellEvents() {
    document.querySelectorAll('.nav-item, .mobile-nav-item').forEach(btn => {
      if (btn.dataset.view) {
        btn.onclick = () => navigate(btn.dataset.view);
      }
    });

    document.getElementById('btn-toggle-sidebar')?.addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('collapsed');
    });

    document.getElementById('btn-quick-log')?.addEventListener('click', () => Modals.openQuickLog());
    document.getElementById('mobile-quick-log')?.addEventListener('click', () => Modals.openQuickLog());
    document.getElementById('btn-global-search')?.addEventListener('click', () => Modals.openGlobalSearch());
    document.getElementById('mobile-search-btn')?.addEventListener('click', () => Modals.openGlobalSearch());
    document.getElementById('sidebar-xp-card')?.addEventListener('click', () => Modals.openXPRulesModal());
    document.getElementById('mobile-xp-pill')?.addEventListener('click', () => Modals.openXPRulesModal());

    const handleSyncClick = () => {
      const g = DB.getGistStatus();
      if (g.configured) {
        if (g.state === 'error') navigate('progress', { subTab: 'archive' });
        else syncGistManual();
      } else if (DB.getSyncStatus().state === 'needs_permission') {
        forceSyncOneDrive();
      } else {
        navigate('progress', { subTab: 'archive' });
      }
    };
    document.getElementById('btn-sync-status')?.addEventListener('click', handleSyncClick);
    document.getElementById('mobile-sync-btn')?.addEventListener('click', handleSyncClick);

    // Cloud Sync lifecycle listeners (visibilitychange, online, pagehide)
    DB.onGistStatusChange(() => {
      updateSidebarMeta();
      const cardBadge = document.getElementById('gist-status-badge');
      if (cardBadge && currentView === 'progress' && uiState.progSubTab === 'archive') {
        const g = DB.getGistStatus();
        const meta = {
          synced:   { cls: 'is-ok',      dot: 'synced',  txt: 'Sincronizado ✓' },
          syncing:  { cls: 'is-syncing', dot: 'syncing', txt: 'Sincronizando…' },
          pending:  { cls: 'is-pending', dot: 'warning', txt: 'Pendiente de subir' },
          offline:  { cls: 'is-pending', dot: 'warning', txt: 'Offline · Pendiente' },
          error:    { cls: 'is-error',   dot: 'error',   txt: 'Error de sync' },
          unlinked: { cls: 'is-idle',    dot: '',        txt: 'Sin vincular' }
        }[g.state] || { cls: 'is-idle', dot: '', txt: g.state };
        cardBadge.className = `gist-status-pill ${meta.cls}`;
        cardBadge.innerHTML = `<span class="status-dot ${meta.dot}"></span> ${meta.txt}`;
      }
    });

    window.addEventListener('online', () => {
      if (DB.getGistStatus().configured) runGistSync({ mode: 'auto', silent: true });
    });
    document.addEventListener('visibilitychange', () => {
      if (!DB.getGistStatus().configured) return;
      if (document.visibilityState === 'hidden') {
        DB.flushPendingGistPush(state);
      } else if (document.visibilityState === 'visible') {
        runGistSync({ mode: 'auto', silent: true });
      }
    });
    window.addEventListener('pagehide', () => {
      if (DB.getGistStatus().configured) DB.flushPendingGistPush(state);
    });

    document.getElementById('drawer-backdrop').onclick = closeDayDrawer;
    document.getElementById('modal-root').onclick = (ev) => {
      if (ev.target.id === 'modal-root') Modals.closeModal();
    };
    document.getElementById('search-root').onclick = (ev) => {
      if (ev.target.id === 'search-root') Modals.closeSearch();
    };

    // Global Keyboard Shortcuts
    window.addEventListener('keydown', (ev) => {
      const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || ev.target?.isContentEditable;

      // Ctrl+K / Cmd+K -> Global Search
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        Modals.closeModal();
        Modals.openGlobalSearch();
        return;
      }

      // Esc -> close overlays
      if (ev.key === 'Escape') {
        Modals.closeSearch();
        Modals.closeModal();
        closeDayDrawer();
        return;
      }

      if (isTyping || ev.ctrlKey || ev.metaKey || ev.altKey) return;

      const modalOpen = !document.getElementById('modal-root').classList.contains('hidden');
      const searchOpen = !document.getElementById('search-root').classList.contains('hidden');
      if (modalOpen || searchOpen) return;

      const k = ev.key.toLowerCase();
      if (k === 'n') {
        ev.preventDefault();
        Modals.openQuickLog();
      } else if (k === '1') {
        navigate('dashboard');
      } else if (k === '2') {
        navigate('calendar');
      } else if (k === '3') {
        navigate('skills');
      } else if (k === '4') {
        navigate('progress');
      }
    });
  }

  async function boot() {
    state = await DB.init();
    bindShellEvents();
    render();
    if (DB.getGistStatus().configured) {
      runGistSync({ mode: 'auto', silent: true });
    }
  }

  document.addEventListener('DOMContentLoaded', boot);

  return {
    getState,
    toast,
    navigate,
    render,
    openDayDrawer,
    closeDayDrawer,
    bindChartTooltips,
    upsertSession,
    deleteSession,
    upsertTemplate,
    deleteTemplate,
    addCustomExercise,
    toggleExerciseVisibility,
    setBulkExerciseVisibility,
    restoreDefaultVisibility,
    toggleActiveSkill,
    updateSkillNode,
    toggleRunPredictionFlag,
    addBodyweightEntry,
    updateAthleteProfile,
    updateSettings,
    emitTestWebhookEvent,
    recalculatePastSessionDisciplines,
    loadDemoData,
    clearAllData,
    linkNewOneDriveJson,
    openOneDriveJson,
    forceSyncOneDrive,
    configureGistSync,
    syncGistManual,
    disconnectGistSync,
    importJsonFile
  };
})();
