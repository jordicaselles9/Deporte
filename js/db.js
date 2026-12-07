/* ==========================================================================
   TENSOR — Local Persistence (IndexedDB + OneDrive JSON Sync + Backup/CSV + EventBus)
   ========================================================================== */

window.TENSOR = window.TENSOR || {};

window.TENSOR.DB = (function () {
  const DB_NAME = 'tensor_local_v1';
  const DB_VERSION = 1;
  const STORE_STATE = 'kv_state';
  const STORE_HANDLES = 'file_handles';
  const LS_FALLBACK_KEY = 'tensor_state_backup_v1';
  const LS_GIST_CFG_KEY = 'tensor_gist_cfg_v1';
  const GIST_FILENAME = 'tensor-datos.json';
  const GIST_DEBOUNCE_MS = 2500;

  let idb = null;
  let linkedFileHandle = null;
  let linkedFileName = null;
  let lastSyncTime = null;
  let syncState = 'unlinked'; // 'unlinked' | 'needs_permission' | 'synced' | 'error'

  // GitHub Gist Cloud Sync runtime state (credentials live ONLY in localStorage LS_GIST_CFG_KEY)
  let gistState = 'unlinked'; // 'unlinked' | 'synced' | 'syncing' | 'pending' | 'offline' | 'error'
  let gistLastSyncTime = null;
  let gistLastError = '';
  let gistDebounceTimer = null;
  let gistPendingState = null;
  let gistInFlight = false;
  const gistListeners = new Set();

  function notifyGistListeners() {
    const snap = getGistStatus();
    gistListeners.forEach(fn => {
      try { fn(snap); } catch { /* ignore */ }
    });
  }

  function onGistStatusChange(fn) {
    if (typeof fn === 'function') gistListeners.add(fn);
    return () => gistListeners.delete(fn);
  }

  function extractGistId(rawInput) {
    const s = String(rawInput || '').trim();
    if (!s) return '';
    // Strip hash / query params if pasted as full URL
    const cleaned = s.split('#')[0].split('?')[0].replace(/\/+$/, '');
    const parts = cleaned.split('/').filter(Boolean);
    const candidate = parts[parts.length - 1] || cleaned;
    return /^[a-f0-9]{16,64}$/i.test(candidate) ? candidate : '';
  }

  function getGistConfig() {
    try {
      const raw = localStorage.getItem(LS_GIST_CFG_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.gistId || !parsed.token) return null;
      return {
        gistId: String(parsed.gistId),
        token: String(parsed.token),
        filename: parsed.filename || GIST_FILENAME,
        lastSyncedRemoteUpdatedAt: parsed.lastSyncedRemoteUpdatedAt || null,
        localDirty: Boolean(parsed.localDirty)
      };
    } catch {
      return null;
    }
  }

  function saveGistConfig(cfg) {
    try {
      if (!cfg) {
        localStorage.removeItem(LS_GIST_CFG_KEY);
      } else {
        localStorage.setItem(LS_GIST_CFG_KEY, JSON.stringify({
          gistId: cfg.gistId,
          token: cfg.token,
          filename: cfg.filename || GIST_FILENAME,
          lastSyncedRemoteUpdatedAt: cfg.lastSyncedRemoteUpdatedAt || null,
          localDirty: Boolean(cfg.localDirty)
        }));
      }
    } catch { /* ignore */ }
  }

  function clearGistConfig() {
    if (gistDebounceTimer) {
      clearTimeout(gistDebounceTimer);
      gistDebounceTimer = null;
    }
    gistPendingState = null;
    saveGistConfig(null);
    gistState = 'unlinked';
    gistLastSyncTime = null;
    gistLastError = '';
    notifyGistListeners();
  }

  function getGistStatus() {
    const cfg = getGistConfig();
    return {
      configured: Boolean(cfg),
      gistId: cfg?.gistId || '',
      state: cfg ? gistState : 'unlinked',
      lastSyncTime: gistLastSyncTime,
      lastError: gistLastError,
      localDirty: Boolean(cfg?.localDirty),
      online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true
    };
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function computeDefaultHiddenExerciseIds(exercises = [], sessions = []) {
    const defaultVisible = new Set(window.TENSOR.DEFAULT_VISIBLE_EXERCISE_IDS || []);
    const loggedExIds = new Set();
    for (const s of (sessions || [])) {
      for (const e of (s.strengthEntries || [])) {
        if (e.exerciseId) loggedExIds.add(e.exerciseId);
      }
    }
    const hidden = [];
    for (const ex of (exercises || [])) {
      // Keep visible: all Goalkeeper (18), 5 Calisthenics basics, 5 Gym basics, any custom exercise, and any exercise already logged
      const isVisibleByDefault =
        ex.discipline === 'goalkeeper' ||
        defaultVisible.has(ex.id) ||
        loggedExIds.has(ex.id) ||
        String(ex.id).startsWith('ex_');
      if (!isVisibleByDefault) hidden.push(ex.id);
    }
    return hidden;
  }

  function defaultState() {
    const today = window.TENSOR.Science.todayISO();
    const baseExercises = JSON.parse(JSON.stringify(window.TENSOR.DEFAULT_EXERCISES));
    return {
      version: 1,
      updatedAt: null,
      sessions: [],
      deletedSessionIds: [],
      exercises: baseExercises,
      hiddenExerciseIds: computeDefaultHiddenExerciseIds(baseExercises, []),
      templates: JSON.parse(JSON.stringify(window.TENSOR.DEFAULT_TEMPLATES)),
      skillProgress: {},
      activeSkillIds: ['handstand', 'front_lever', 'muscle_up'],
      bodyweightLog: [{ id: uid('bw'), date: today, weight: 75 }],
      profile: {
        sex: 'male',
        age: null,
        restingHR: null,
        maxHR: null,
        bodyweightCustomized: false
      },
      events: [],
      settings: {
        athleteName: 'Atleta',
        weeklySessionGoal: 4,
        webhookEnabled: false,
        webhookUrl: 'http://localhost:8787/tensor/events',
        isDemoLoaded: false,
        enabledSports: ['running'],
        visibilityInitialized: true,
        cleanedLegacyTemplatesV1: true
      }
    };
  }

  function openIDB() {
    return new Promise((resolve) => {
      if (!window.indexedDB) { resolve(null); return; }
      try {
        const req = window.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(STORE_STATE)) {
            db.createObjectStore(STORE_STATE);
          }
          if (!db.objectStoreNames.contains(STORE_HANDLES)) {
            db.createObjectStore(STORE_HANDLES);
          }
        };
        req.onsuccess = (ev) => {
          idb = ev.target.result;
          resolve(idb);
        };
        req.onerror = () => resolve(null);
      } catch (err) {
        resolve(null);
      }
    });
  }

  function idbGet(storeName, key) {
    return new Promise((resolve) => {
      if (!idb) { resolve(null); return; }
      try {
        const tx = idb.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  function idbSet(storeName, key, val) {
    return new Promise((resolve) => {
      if (!idb) { resolve(false); return; }
      try {
        const tx = idb.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(val, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  function mergeWithDefaults(raw) {
    const base = defaultState();
    if (!raw || typeof raw !== 'object') return base;
    const merged = {
      ...base,
      ...raw,
      profile: { ...base.profile, ...(raw.profile || {}) },
      settings: { ...base.settings, ...(raw.settings || {}) }
    };
    // Ensure default exercises exist & carry latest biomechanical metadata/aliases even on older backups
    merged.exercises = Array.isArray(merged.exercises) ? merged.exercises : [];
    const existingExById = Object.fromEntries(merged.exercises.map(e => [e.id, e]));
    const newlyAddedDefaultIds = [];
    for (const defEx of base.exercises) {
      if (!existingExById[defEx.id]) {
        merged.exercises.push(defEx);
        newlyAddedDefaultIds.push(defEx.id);
      } else {
        // Backwards-compatible catalog refresh (replaces built-in aliases cleanly so split exercises never collide)
        const cur = existingExById[defEx.id];
        cur.name = defEx.name;
        cur.pattern = defEx.pattern;
        cur.primaryMuscles = defEx.primaryMuscles;
        cur.secondaryMuscles = defEx.secondaryMuscles;
        cur.standards = defEx.standards;
        cur.aliases = [...(defEx.aliases || [])];
        if (defEx.gkBlock) cur.gkBlock = defEx.gkBlock;
        if (defEx.plyoContactsPerRep) cur.plyoContactsPerRep = defEx.plyoContactsPerRep;
        if (defEx.countsForHypertrophy !== undefined) cur.countsForHypertrophy = defEx.countsForHypertrophy;
        if (defEx.allowAssistance !== undefined) cur.allowAssistance = defEx.allowAssistance;
        else delete cur.allowAssistance;
        if (defEx.lowerIsBetter) cur.lowerIsBetter = defEx.lowerIsBetter;
        if (defEx.techNote) cur.techNote = defEx.techNote;
        if (defEx.source) cur.source = defEx.source;
      }
    }
    // Clean one-time removal of old generic Gym/Calisthenics templates (never touches user-created routines or Goalkeeper)
    merged.templates = Array.isArray(merged.templates) ? merged.templates : [];
    const legacySet = new Set(window.TENSOR.LEGACY_GENERIC_TEMPLATE_IDS || []);
    if (!raw.settings?.cleanedLegacyTemplatesV1) {
      merged.templates = merged.templates.filter(t => !legacySet.has(t.id));
      merged.settings.cleanedLegacyTemplatesV1 = true;
    }
    // Ensure the 4 Goalkeeper templates are present
    const existingTplIds = new Set(merged.templates.map(t => t.id));
    for (const defTpl of base.templates) {
      if (!existingTplIds.has(defTpl.id) && defTpl.discipline === 'goalkeeper') {
        merged.templates.push(defTpl);
      }
    }

    // Initialize visibility cleanly on first upgrade (keeps 5 Cal + 5 Gym + 18 Goalkeeper + any logged exercises visible)
    if (!raw.settings?.visibilityInitialized || !Array.isArray(raw.hiddenExerciseIds)) {
      merged.hiddenExerciseIds = computeDefaultHiddenExerciseIds(merged.exercises, merged.sessions);
      merged.settings.visibilityInitialized = true;
    } else {
      const hidSet = new Set(raw.hiddenExerciseIds);
      // For newly split exercises like peck_deck on an already-initialized DB, respect user's existing visibility
      for (const newId of newlyAddedDefaultIds) {
        if (newId === 'peck_deck') {
          if (hidSet.has('chest_fly_cable')) hidSet.add('peck_deck');
        } else {
          const exObj = base.exercises.find(e => e.id === newId);
          const defVis = new Set(window.TENSOR.DEFAULT_VISIBLE_EXERCISE_IDS || []);
          if (exObj && exObj.discipline !== 'goalkeeper' && !defVis.has(newId)) {
            hidSet.add(newId);
          }
        }
      }
      merged.hiddenExerciseIds = Array.from(hidSet);
    }

    if (!Array.isArray(merged.bodyweightLog) || merged.bodyweightLog.length === 0) {
      merged.bodyweightLog = base.bodyweightLog;
    } else if (!merged.profile.bodyweightCustomized) {
      // If user already logged real bodyweight history (>1 entry or non-default seed), mark customized so it's never overwritten
      if (merged.bodyweightLog.length > 1 || Number(merged.bodyweightLog[0]?.weight) !== 75) {
        merged.profile.bodyweightCustomized = true;
      }
    }
    if (!Array.isArray(merged.activeSkillIds) || merged.activeSkillIds.length === 0) {
      merged.activeSkillIds = base.activeSkillIds;
    }
    if (!Array.isArray(merged.deletedSessionIds)) {
      merged.deletedSessionIds = [];
    }
    return merged;
  }

  async function init() {
    await openIDB();
    let stored = await idbGet(STORE_STATE, 'app_state');
    if (!stored) {
      try {
        const ls = localStorage.getItem(LS_FALLBACK_KEY);
        if (ls) stored = JSON.parse(ls);
      } catch { /* ignore */ }
    }

    // Check if we previously persisted a FileSystemFileHandle AND verify actual write permission (fixes silent green dot bug!)
    const savedHandle = await idbGet(STORE_HANDLES, 'onedrive_json');
    if (savedHandle) {
      linkedFileHandle = savedHandle;
      linkedFileName = savedHandle.name || 'tensor-datos.json';
      const hasPerm = await verifyPermission(savedHandle, false);
      syncState = hasPerm ? 'synced' : 'needs_permission';
    } else {
      syncState = 'unlinked';
    }

    // Initialize Gist status indicator without mutating state
    const gCfg = getGistConfig();
    if (gCfg) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        gistState = gCfg.localDirty ? 'pending' : 'offline';
      } else {
        gistState = gCfg.localDirty ? 'pending' : 'synced';
      }
    } else {
      gistState = 'unlinked';
    }

    return mergeWithDefaults(stored);
  }

  async function saveState(state, { skipFileSync = false, skipGistSync = false, preserveUpdatedAt = false } = {}) {
    const clean = JSON.parse(JSON.stringify(state));
    if (!preserveUpdatedAt || !clean.updatedAt) {
      clean.updatedAt = new Date().toISOString();
    }
    // Reflect updatedAt back onto live state object so conflict checks stay exact
    state.updatedAt = clean.updatedAt;

    await idbSet(STORE_STATE, 'app_state', clean);
    try {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(clean));
    } catch { /* quota fallback ignored */ }

    let syncResult = { ok: true, skipped: true };
    if (!skipFileSync && linkedFileHandle) {
      syncResult = await writeLinkedJson(clean, false);
    }

    if (!skipGistSync) {
      const gCfg = getGistConfig();
      if (gCfg) {
        gCfg.localDirty = true;
        saveGistConfig(gCfg);
        scheduleGistPush(clean);
      }
    }
    return syncResult;
  }

  /* ---------- Non-Destructive Two-Device State Merger (by ID + deletedSessionIds) ---------- */
  function mergeStatesNonDestructive(localRaw, remoteRaw) {
    const local = mergeWithDefaults(localRaw);
    const remote = mergeWithDefaults(remoteRaw);
    const localTs = local.updatedAt || '';
    const remoteTs = remote.updatedAt || '';
    const remoteIsNewer = remoteTs > localTs;

    // 1. Merge deletedSessionIds tombstones (keep latest deletedAt per ID, cap at 300)
    const delMap = new Map();
    for (const item of [...(local.deletedSessionIds || []), ...(remote.deletedSessionIds || [])]) {
      if (!item || !item.id) continue;
      const prev = delMap.get(item.id);
      if (!prev || String(item.deletedAt || '') > String(prev.deletedAt || '')) {
        delMap.set(item.id, { id: item.id, deletedAt: item.deletedAt || '' });
      }
    }
    const mergedDeleted = Array.from(delMap.values())
      .sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)))
      .slice(0, 300);

    // 2. Merge sessions by ID (union; respects tombstones; newer updatedAt wins on same ID)
    const sesMap = new Map();
    const putSession = (s, ownerTs) => {
      if (!s || !s.id) return;
      const sTs = s.updatedAt || ownerTs || s.date || '';
      const del = delMap.get(s.id);
      if (del && del.deletedAt && del.deletedAt >= sTs) return;
      const existing = sesMap.get(s.id);
      if (!existing || sTs >= existing._mergeTs) {
        sesMap.set(s.id, { ...s, _mergeTs: sTs });
      }
    };
    (local.sessions || []).forEach(s => putSession(s, localTs));
    (remote.sessions || []).forEach(s => putSession(s, remoteTs));
    const mergedSessions = Array.from(sesMap.values())
      .map(({ _mergeTs, ...clean }) => clean)
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    // 3. Merge templates by ID (union; newer state wins on conflict)
    const tplMap = new Map();
    const firstTpls = remoteIsNewer ? (local.templates || []) : (remote.templates || []);
    const secondTpls = remoteIsNewer ? (remote.templates || []) : (local.templates || []);
    firstTpls.forEach(t => { if (t?.id) tplMap.set(t.id, t); });
    secondTpls.forEach(t => { if (t?.id) tplMap.set(t.id, t); });

    // 4. Merge custom exercises (preserve custom ex_* from both sides)
    const exMap = new Map();
    (local.exercises || []).forEach(e => { if (e?.id) exMap.set(e.id, e); });
    (remote.exercises || []).forEach(e => {
      if (!e?.id) return;
      if (!exMap.has(e.id) || remoteIsNewer) exMap.set(e.id, e);
    });

    // 5. Merge bodyweightLog by date (union; newer state wins on same date)
    const bwMap = new Map();
    const firstBw = remoteIsNewer ? (local.bodyweightLog || []) : (remote.bodyweightLog || []);
    const secondBw = remoteIsNewer ? (remote.bodyweightLog || []) : (local.bodyweightLog || []);
    firstBw.forEach(b => { if (b?.date) bwMap.set(b.date, b); });
    secondBw.forEach(b => { if (b?.date) bwMap.set(b.date, b); });
    const mergedBw = Array.from(bwMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    // 6. Merge skillProgress (never lose a mastered node from either device)
    const mergedSkills = { ...(local.skillProgress || {}) };
    for (const [nodeId, rProg] of Object.entries(remote.skillProgress || {})) {
      const lProg = mergedSkills[nodeId];
      if (!lProg) {
        mergedSkills[nodeId] = rProg;
      } else if (rProg?.status === 'mastered' && lProg?.status !== 'mastered') {
        mergedSkills[nodeId] = rProg;
      } else if (lProg?.status === 'mastered' && rProg?.status !== 'mastered') {
        mergedSkills[nodeId] = lProg;
      } else if (remoteIsNewer) {
        mergedSkills[nodeId] = { ...lProg, ...rProg };
      }
    }

    const newer = remoteIsNewer ? remote : local;
    const merged = mergeWithDefaults({
      ...newer,
      updatedAt: new Date().toISOString(),
      sessions: mergedSessions,
      deletedSessionIds: mergedDeleted,
      templates: Array.from(tplMap.values()),
      exercises: Array.from(exMap.values()),
      bodyweightLog: mergedBw,
      skillProgress: mergedSkills
    });

    return merged;
  }

  /* ---------- GitHub Gist Cloud Sync (Zero-Backend, PAT in localStorage only) ---------- */
  async function gistFetchRemote(cfg) {
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(cfg.gistId)}`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: 'application/vnd.github+json'
      }
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) throw new Error('Token sin permisos válidos (requiere scope gist).');
      if (res.status === 404) throw new Error('Gist no encontrado. Verifica el enlace o ID.');
      throw new Error(`Error GitHub API (${res.status})`);
    }
    const data = await res.json();
    const files = data.files || {};
    let file = files[cfg.filename || GIST_FILENAME] || files[GIST_FILENAME];
    if (!file) {
      // Fallback: find any .json file containing TENSOR sessions
      for (const f of Object.values(files)) {
        if (f && (String(f.filename).endsWith('.json') || String(f.content || '').includes('"sessions"'))) {
          file = f;
          break;
        }
      }
    }
    if (!file) return { empty: true, state: null, gistUpdatedAt: data.updated_at || null };

    let content = file.content || '';
    if (file.truncated && file.raw_url) {
      const rawRes = await fetch(file.raw_url, { cache: 'no-store' });
      if (!rawRes.ok) throw new Error('No se pudo descargar el contenido completo del Gist.');
      content = await rawRes.text();
    }
    const trimmed = String(content).trim();
    if (!trimmed || trimmed === '{}' || trimmed === '""') {
      return { empty: true, state: null, gistUpdatedAt: data.updated_at || null };
    }
    let parsed = null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { empty: true, state: null, gistUpdatedAt: data.updated_at || null };
    }
    if (!parsed || !Array.isArray(parsed.sessions)) {
      return { empty: true, state: null, gistUpdatedAt: data.updated_at || null };
    }
    return {
      empty: false,
      state: mergeWithDefaults(parsed),
      remoteUpdatedAt: parsed.updatedAt || data.updated_at || null
    };
  }

  async function gistPushState(cfg, stateObj) {
    const clean = JSON.parse(JSON.stringify(stateObj));
    if (!clean.updatedAt) clean.updatedAt = new Date().toISOString();
    // Minified JSON saves ~45% bandwidth & stays comfortably below GitHub Gist 1 MB inline limit
    const payload = {
      files: {
        [cfg.filename || GIST_FILENAME]: {
          content: JSON.stringify(clean)
        }
      }
    };
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(cfg.gistId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) throw new Error('Token rechazado al escribir (verifica permiso gist).');
      throw new Error(`Error al subir al Gist (${res.status})`);
    }
    return { ok: true, pushedUpdatedAt: clean.updatedAt };
  }

  async function syncGistNow(localState, { mode = 'auto' } = {}) {
    const cfg = getGistConfig();
    if (!cfg) {
      gistState = 'unlinked';
      notifyGistListeners();
      return { ok: false, action: 'unlinked' };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      gistState = cfg.localDirty ? 'pending' : 'offline';
      gistLastError = 'Sin conexión (se sincronizará automáticamente al volver la red).';
      notifyGistListeners();
      return { ok: false, action: 'offline' };
    }
    if (gistInFlight) {
      return { ok: true, action: 'busy' };
    }

    gistInFlight = true;
    gistState = 'syncing';
    gistLastError = '';
    notifyGistListeners();

    try {
      const remote = await gistFetchRemote(cfg);
      const localHasData = (localState?.sessions?.length || 0) > 0 || Boolean(localState?.updatedAt);
      const isFreshDevice = !localState?.updatedAt && (localState?.sessions?.length || 0) === 0;

      // Case 1: Remote Gist is empty (freshly created dummy Gist) -> push local to initialize it
      if (remote.empty) {
        if (!localState.updatedAt) localState.updatedAt = new Date().toISOString();
        const pushRes = await gistPushState(cfg, localState);
        cfg.lastSyncedRemoteUpdatedAt = pushRes.pushedUpdatedAt;
        cfg.localDirty = false;
        saveGistConfig(cfg);
        await saveState(localState, { skipFileSync: true, skipGistSync: true, preserveUpdatedAt: true });
        gistLastSyncTime = new Date();
        gistState = 'synced';
        return { ok: true, action: 'initialized', state: localState };
      }

      const remoteTs = remote.remoteUpdatedAt || '';
      const localTs = localState?.updatedAt || '';

      // Case 2: First link from an empty phone/device -> ALWAYS pull remote, NEVER overwrite Gist!
      if ((mode === 'first_link' || isFreshDevice) && isFreshDevice) {
        const pulled = remote.state;
        pulled.updatedAt = remoteTs || new Date().toISOString();
        cfg.lastSyncedRemoteUpdatedAt = pulled.updatedAt;
        cfg.localDirty = false;
        saveGistConfig(cfg);
        await saveState(pulled, { skipFileSync: false, skipGistSync: true, preserveUpdatedAt: true });
        gistLastSyncTime = new Date();
        gistState = 'synced';
        return { ok: true, action: 'pulled', state: pulled };
      }

      // Case 3: First link when BOTH local and remote already have data -> safe non-destructive merge by ID
      if (mode === 'first_link' && localHasData && !remote.empty) {
        const merged = mergeStatesNonDestructive(localState, remote.state);
        const pushRes = await gistPushState(cfg, merged);
        cfg.lastSyncedRemoteUpdatedAt = pushRes.pushedUpdatedAt;
        cfg.localDirty = false;
        saveGistConfig(cfg);
        await saveState(merged, { skipFileSync: false, skipGistSync: true, preserveUpdatedAt: true });
        gistLastSyncTime = new Date();
        gistState = 'synced';
        return { ok: true, action: 'merged', state: merged };
      }

      // Case 4: No local unsynced edits -> pull if remote is newer
      if (!cfg.localDirty) {
        if (remoteTs && (!localTs || remoteTs > localTs)) {
          const pulled = remote.state;
          pulled.updatedAt = remoteTs;
          cfg.lastSyncedRemoteUpdatedAt = remoteTs;
          cfg.localDirty = false;
          saveGistConfig(cfg);
          await saveState(pulled, { skipFileSync: false, skipGistSync: true, preserveUpdatedAt: true });
          gistLastSyncTime = new Date();
          gistState = 'synced';
          return { ok: true, action: 'pulled', state: pulled };
        }
        cfg.lastSyncedRemoteUpdatedAt = remoteTs || cfg.lastSyncedRemoteUpdatedAt;
        saveGistConfig(cfg);
        gistLastSyncTime = new Date();
        gistState = 'synced';
        return { ok: true, action: 'noop', state: localState };
      }

      // Case 5: Local has pending edits AND remote did NOT diverge since our last sync -> safe push
      const remoteUnchanged = !remoteTs
        || (cfg.lastSyncedRemoteUpdatedAt && remoteTs === cfg.lastSyncedRemoteUpdatedAt)
        || (localTs && remoteTs <= (cfg.lastSyncedRemoteUpdatedAt || ''));

      if (remoteUnchanged) {
        const pushRes = await gistPushState(cfg, localState);
        cfg.lastSyncedRemoteUpdatedAt = pushRes.pushedUpdatedAt;
        cfg.localDirty = false;
        saveGistConfig(cfg);
        gistLastSyncTime = new Date();
        gistState = 'synced';
        return { ok: true, action: 'pushed', state: localState };
      }

      // Case 6: TRUE two-device offline divergence -> Non-destructive merge by session ID + deletedIds!
      const merged = mergeStatesNonDestructive(localState, remote.state);
      const pushRes = await gistPushState(cfg, merged);
      cfg.lastSyncedRemoteUpdatedAt = pushRes.pushedUpdatedAt;
      cfg.localDirty = false;
      saveGistConfig(cfg);
      await saveState(merged, { skipFileSync: false, skipGistSync: true, preserveUpdatedAt: true });
      gistLastSyncTime = new Date();
      gistState = 'synced';
      return { ok: true, action: 'merged', state: merged };
    } catch (err) {
      const isOff = typeof navigator !== 'undefined' && navigator.onLine === false;
      gistState = isOff ? (cfg.localDirty ? 'pending' : 'offline') : 'error';
      gistLastError = err.message || 'Error de sincronización';
      return { ok: false, action: isOff ? 'offline' : 'error', reason: gistLastError };
    } finally {
      gistInFlight = false;
      notifyGistListeners();
    }
  }

  function scheduleGistPush(stateObj) {
    const cfg = getGistConfig();
    if (!cfg) return;
    gistPendingState = stateObj;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      gistState = 'pending';
      notifyGistListeners();
      return;
    }
    gistState = 'pending';
    notifyGistListeners();
    if (gistDebounceTimer) clearTimeout(gistDebounceTimer);
    gistDebounceTimer = setTimeout(() => {
      gistDebounceTimer = null;
      const toSend = gistPendingState;
      gistPendingState = null;
      if (toSend) {
        syncGistNow(toSend, { mode: 'auto' });
      }
    }, GIST_DEBOUNCE_MS);
  }

  function flushPendingGistPush(fallbackState = null) {
    const cfg = getGistConfig();
    if (!cfg || !cfg.localDirty) return;
    if (gistDebounceTimer) {
      clearTimeout(gistDebounceTimer);
      gistDebounceTimer = null;
    }
    const target = gistPendingState || fallbackState;
    gistPendingState = null;
    if (target && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      syncGistNow(target, { mode: 'auto' });
    }
  }

  /* ---------- File System Access API (OneDrive local JSON auto-sync) ---------- */
  function supportsFileSystemAccess() {
    return typeof window.showSaveFilePicker === 'function';
  }

  async function verifyPermission(handle, requestWrite = true) {
    if (!handle || !handle.queryPermission) return false;
    const opts = { mode: 'readwrite' };
    try {
      if ((await handle.queryPermission(opts)) === 'granted') return true;
      if (requestWrite && (await handle.requestPermission(opts)) === 'granted') return true;
    } catch { /* user gesture required or denied */ }
    return false;
  }

  async function writeLinkedJson(state, askPermission = false) {
    if (!linkedFileHandle) {
      syncState = 'unlinked';
      return { ok: false, reason: 'no_handle' };
    }
    const granted = await verifyPermission(linkedFileHandle, askPermission);
    if (!granted) {
      syncState = 'needs_permission';
      return { ok: false, reason: 'permission_needed' };
    }
    try {
      const writable = await linkedFileHandle.createWritable();
      await writable.write(JSON.stringify(state, null, 2));
      await writable.close();
      lastSyncTime = new Date();
      syncState = 'synced';
      return { ok: true, fileName: linkedFileName };
    } catch (err) {
      syncState = 'error';
      return { ok: false, reason: err.message };
    }
  }

  async function linkNewJsonFile(currentState) {
    if (!supportsFileSystemAccess()) {
      return { ok: false, reason: 'Tu navegador no soporta vinculación directa (usa Chrome o Edge, o usa Exportar JSON).' };
    }
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: 'tensor-datos.json',
        types: [{ description: 'Respaldo JSON de TENSOR', accept: { 'application/json': ['.json'] } }]
      });
      linkedFileHandle = handle;
      linkedFileName = handle.name;
      await idbSet(STORE_HANDLES, 'onedrive_json', handle);
      const res = await writeLinkedJson(currentState, true);
      return res;
    } catch (err) {
      if (err.name === 'AbortError') return { ok: false, cancelled: true };
      return { ok: false, reason: err.message };
    }
  }

  async function linkAndLoadExistingJson() {
    if (!supportsFileSystemAccess()) {
      return { ok: false, reason: 'Tu navegador no soporta apertura directa (usa Importar JSON).' };
    }
    try {
      const [handle] = await window.showOpenFilePicker({
        multiple: false,
        types: [{ description: 'Respaldo JSON de TENSOR', accept: { 'application/json': ['.json'] } }]
      });
      const file = await handle.getFile();
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sessions)) {
        return { ok: false, reason: 'El archivo seleccionado no tiene un formato válido de TENSOR.' };
      }
      linkedFileHandle = handle;
      linkedFileName = handle.name;
      await idbSet(STORE_HANDLES, 'onedrive_json', handle);
      const granted = await verifyPermission(handle, true);
      syncState = granted ? 'synced' : 'needs_permission';
      lastSyncTime = new Date();
      return { ok: true, state: mergeWithDefaults(parsed), fileName: handle.name };
    } catch (err) {
      if (err.name === 'AbortError') return { ok: false, cancelled: true };
      return { ok: false, reason: err.message };
    }
  }

  function getSyncStatus() {
    return {
      linked: Boolean(linkedFileHandle),
      state: syncState,
      fileName: linkedFileName,
      lastSyncTime,
      supported: supportsFileSystemAccess()
    };
  }

  /* ---------- EventBus & Future Webhook Dispatcher ---------- */
  async function emitEvent(state, type, payload) {
    const evt = {
      id: uid('evt'),
      type,
      timestamp: new Date().toISOString(),
      source: 'tensor-local',
      payload,
      dispatched: false
    };
    state.events = state.events || [];
    state.events.unshift(evt);
    if (state.events.length > 150) state.events = state.events.slice(0, 150);

    if (state.settings?.webhookEnabled && state.settings?.webhookUrl) {
      try {
        const res = await fetch(state.settings.webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(evt)
        });
        if (res.ok) evt.dispatched = true;
      } catch {
        // Offline or local endpoint not running — silently keep queued in outbox
        evt.dispatched = false;
      }
    }
    return evt;
  }

  /* ---------- JSON & CSV Downloads ---------- */
  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportJSON(state) {
    const dateTag = window.TENSOR.Science.todayISO();
    const payload = JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);
    downloadFile(`tensor-backup-${dateTag}.json`, payload, 'application/json;charset=utf-8');
  }

  function csvCell(v) {
    const s = String(v ?? '');
    if (s.includes(';') || s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function exportStrengthCSV(state) {
    const exMap = Object.fromEntries(state.exercises.map(e => [e.id, e]));
    const header = ['Fecha', 'Sesion', 'Disciplina', 'Bloque_Portero', 'Ejercicio', 'Tipo', 'Serie', 'Es_Calentamiento', 'Peso_Lastre_kg', 'Reps', 'Tiempo_o_Isometria_s', 'Contactos_Plio', 'RPE', '1RM_Est_kg', 'PesoCorporal_kg'];
    const rows = [header.join(';')];

    const defaultBw = window.TENSOR.Science.getLatestBodyweight
      ? window.TENSOR.Science.getLatestBodyweight(state.bodyweightLog, 75)
      : 75;
    for (const s of [...state.sessions].sort((a, b) => a.date.localeCompare(b.date))) {
      const bw = window.TENSOR.Science.getBodyweightAtDate(state.bodyweightLog, s.date, defaultBw);
      for (const entry of (s.strengthEntries || [])) {
        const ex = exMap[entry.exerciseId];
        (entry.sets || []).forEach((st, idx) => {
          const isWarmup = window.TENSOR.Science.isWarmupSet(st, ex);
          const est = (ex?.discipline === 'goalkeeper' || isWarmup)
            ? { total1RM: '' }
            : window.TENSOR.Science.estimateSet1RM(st.weight, st.reps, bw, ex?.type || 'weighted');
          const contacts = ex?.plyoContactsPerRep ? (Number(st.reps) || 0) * ex.plyoContactsPerRep : '';
          rows.push([
            s.date, s.title, ex?.discipline || entry.discipline || '', ex?.gkBlock || '', ex?.name || entry.exerciseId,
            ex?.type || '', idx + 1, isWarmup ? 'SI' : 'NO', st.weight || 0, st.reps || 0, st.seconds || 0, contacts, st.rpe ?? '', est.total1RM || '', bw
          ].map(csvCell).join(';'));
        });
      }
    }
    downloadFile(`tensor-fuerza-${window.TENSOR.Science.todayISO()}.csv`, '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
  }

  function exportCardioCSV(state) {
    const header = ['Fecha', 'Sesion', 'Deporte', 'Etiqueta', 'Usar_Prediccion', 'Distancia_km', 'Duracion_seg', 'Duracion_fmt', 'Ritmo_min_km', 'FC_Media', 'RPE', 'VDOT_Est', 'Notas'];
    const rows = [header.join(';')];
    for (const s of [...state.sessions].sort((a, b) => a.date.localeCompare(b.date))) {
      for (const r of (s.enduranceEntries || [])) {
        const pace = r.distanceKm > 0 ? window.TENSOR.Science.formatPace(r.durationSec / r.distanceKm) : '';
        const vdot = r.sport === 'running' ? window.TENSOR.Science.computeVDOT(r.distanceKm, r.durationSec) : '';
        rows.push([
          s.date, s.title, r.sport || 'running', r.sessionTag || '', r.useForPrediction ? 'SI' : 'NO',
          r.distanceKm || 0, r.durationSec || 0, window.TENSOR.Science.formatTime(r.durationSec),
          pace, r.avgHR || '', r.rpe || '', vdot, r.notes || s.notes || ''
        ].map(csvCell).join(';'));
      }
    }
    downloadFile(`tensor-cardio-${window.TENSOR.Science.todayISO()}.csv`, '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
  }

  function exportOtherCSV(state) {
    const subtypes = window.TENSOR.OTHER_SUBTYPES || {};
    const header = ['Fecha', 'Sesion', 'Subtipo', 'Actividad', 'Duracion_min', 'RPE', 'Carga_AU', 'Distancia_km', 'Resultado', 'Stats_Partido', 'Notas'];
    const rows = [header.join(';')];
    for (const s of [...state.sessions].sort((a, b) => a.date.localeCompare(b.date))) {
      for (const o of (s.otherEntries || [])) {
        const mins = Math.max(0, Number(o.durationMin) || 0);
        const rpe = Math.min(10, Math.max(1, Number(o.rpe) || 6));
        const au = Math.round(mins * rpe);
        const subLbl = subtypes[o.subtype]?.label || o.subtype || 'Deporte libre';
        rows.push([
          s.date, s.title, subLbl, o.customLabel || '', mins, rpe, au,
          o.distanceKm || '', o.matchResult || '', o.matchStats || '', o.notes || s.notes || ''
        ].map(csvCell).join(';'));
      }
    }
    downloadFile(`tensor-otros-${window.TENSOR.Science.todayISO()}.csv`, '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
  }

  function exportSkillsCSV(state) {
    const header = ['Arbol', 'Nivel', 'Nodo', 'Estado', 'Mejor_Marca', 'Fecha_Dominio', 'Criterio_Dominio'];
    const rows = [header.join(';')];
    for (const tree of window.TENSOR.SKILL_TREES) {
      for (const n of tree.nodes) {
        const p = state.skillProgress[n.id] || {};
        rows.push([
          tree.name, n.level, n.name, p.status || 'locked', p.bestValue || '', p.masteredDate || '', n.masteryCriteria
        ].map(csvCell).join(';'));
      }
    }
    downloadFile(`tensor-habilidades-${window.TENSOR.Science.todayISO()}.csv`, '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
  }

  return {
    uid,
    computeDefaultHiddenExerciseIds,
    defaultState,
    mergeWithDefaults,
    init,
    saveState,
    emitEvent,
    supportsFileSystemAccess,
    linkNewJsonFile,
    linkAndLoadExistingJson,
    writeLinkedJson,
    getSyncStatus,
    extractGistId,
    getGistConfig,
    saveGistConfig,
    clearGistConfig,
    getGistStatus,
    onGistStatusChange,
    mergeStatesNonDestructive,
    syncGistNow,
    flushPendingGistPush,
    exportJSON,
    exportStrengthCSV,
    exportCardioCSV,
    exportOtherCSV,
    exportSkillsCSV
  };
})();
