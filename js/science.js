/* ==========================================================================
   TENSOR — Scientific Calculation Engine
   Overcoming Gravity / Prilepin · Epley/Brzycki · OLS Regression ·
   Schoenfeld/Helms Volume · Jack Daniels VDOT · Pete Riegel · Seiler 80/20
   ========================================================================== */

window.TENSOR = window.TENSOR || {};

window.TENSOR.Science = (function () {
  const { MUSCLE_GROUPS, SPORT_REGISTRY, SKILL_TREES } = window.TENSOR;

  /* ---------- Date & Formatting Helpers ---------- */
  function toISODate(d) {
    const dt = d instanceof Date ? d : new Date(d);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function parseISODate(str) {
    if (!str) return new Date();
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
  }

  function daysBetween(isoA, isoB) {
    const a = parseISODate(isoA);
    const b = parseISODate(isoB);
    return Math.round((b - a) / 86400000);
  }

  function startOfWeekMonday(dateObj) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 12, 0, 0);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
  }

  function getWeekKey(isoStr) {
    return toISODate(startOfWeekMonday(parseISODate(isoStr)));
  }

  function formatTime(totalSeconds) {
    if (!isFinite(totalSeconds) || totalSeconds <= 0) return '—';
    const sec = Math.round(totalSeconds);
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function parseTimeToSeconds(str) {
    if (typeof str === 'number') return str;
    if (!str) return 0;
    const clean = String(str).trim();
    if (clean.includes(':')) {
      const parts = clean.split(':').map(p => Number(p.trim()));
      if (parts.some(isNaN)) return 0;
      if (parts.length === 2) return parts[0] * 60 + parts[1];
      if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    const mins = parseFloat(clean.replace(',', '.'));
    return isNaN(mins) ? 0 : Math.round(mins * 60);
  }

  function formatPace(secPerKm) {
    if (!isFinite(secPerKm) || secPerKm <= 0) return '—';
    const sec = Math.round(secPerKm);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')} /km`;
  }

  function formatDateES(isoStr, short = false) {
    const d = parseISODate(isoStr);
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    if (short) return `${d.getDate()} ${months[d.getMonth()]}`;
    return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  /* ---------- Strength 1RM: Epley & Brzycki ---------- */
  function epley1RM(load, reps) {
    if (load <= 0 || reps <= 0) return 0;
    if (reps === 1) return load;
    return load * (1 + reps / 30);
  }

  function brzycki1RM(load, reps) {
    if (load <= 0 || reps <= 0) return 0;
    if (reps === 1) return load;
    const r = Math.min(reps, 35);
    return load * (36 / (37 - r));
  }

  function estimateSet1RM(weight, reps, bodyweight = 75, exerciseType = 'weighted') {
    const r = Number(reps) || 0;
    if (r <= 0 || exerciseType === 'isometric' || exerciseType === 'timed_speed') {
      return { total1RM: 0, external1RM: 0, epley: 0, brzycki: 0, reliability: 'none' };
    }
    const w = Number(weight) || 0;
    const bw = Number(bodyweight) || 75;
    let totalLoad = w;
    if (exerciseType === 'bodyweight_weighted' || exerciseType === 'bodyweight') {
      totalLoad = Math.max(1, bw + w);
    }
    if (totalLoad <= 0) {
      return { total1RM: 0, external1RM: 0, epley: 0, brzycki: 0, reliability: 'none' };
    }

    const ep = epley1RM(totalLoad, r);
    const br = brzycki1RM(totalLoad, r);
    let est = ep;
    let reliability = 'high';
    if (r <= 10) {
      est = (ep + br) / 2; // Validated hybrid mean for 1-10 reps
      reliability = 'high';
    } else if (r <= 15) {
      est = ep;
      reliability = 'medium';
    } else {
      est = ep;
      reliability = 'low';
    }

    // Band-assistance safeguard: smooth asymptotic cap strictly below bodyweight (< BW)
    // Preserves monotonic progression across bands (-35 -> -30 -> -25 -> -15 & reps) without ever beating free bodyweight reps
    const isAssisted = (exerciseType === 'bodyweight_weighted' || exerciseType === 'bodyweight') && w < 0;
    if (isAssisted) {
      const knee = bw * 0.90;
      const ceiling = Math.max(1, bw - 0.5);
      if (est > knee) {
        const excess = est - knee;
        est = knee + (ceiling - knee) * (1 - Math.exp(-excess / (bw * 0.35)));
      }
      if (reliability === 'high') reliability = 'medium';
    }

    const external1RM = exerciseType === 'bodyweight_weighted' ? Math.max(0, est - bw) : est;
    return {
      total1RM: Math.round(est * 10) / 10,
      external1RM: Math.round(external1RM * 10) / 10,
      epley: Math.round(ep * 10) / 10,
      brzycki: Math.round(br * 10) / 10,
      reliability,
      isAssisted
    };
  }

  function formatLoadTag(weight, exercise) {
    const w = Number(weight) || 0;
    const type = exercise ? exercise.type : 'weighted';
    if (type === 'weighted') return `${w} kg`;
    if (w < 0) return `Banda ${w} kg`;
    if (w > 0) return `+${w} kg`;
    return 'Corporal';
  }

  function formatSetBadgeText(st, exercise) {
    const type = exercise ? exercise.type : 'weighted';
    const w = Number(st?.weight) || 0;
    if (type === 'timed_speed') return `${st.seconds}s`;
    if (type === 'isometric') {
      if (w < 0) return `${st.seconds}s · Banda ${w} kg`;
      if (w > 0) return `${st.seconds}s · +${w} kg`;
      return `${st.seconds}s`;
    }
    if (exercise?.discipline === 'goalkeeper') {
      return `${st.reps} reps${w > 0 ? ` · +${w} kg` : ''}`;
    }
    if (type === 'bodyweight' || type === 'bodyweight_weighted') {
      return `${st.reps} reps · ${formatLoadTag(w, exercise)}`;
    }
    return `${st.reps}×${w}kg`;
  }

  function getLatestBodyweight(bodyweightLog, fallback = 75) {
    if (!bodyweightLog || !bodyweightLog.length) return fallback;
    const sorted = [...bodyweightLog].sort((a, b) => a.date.localeCompare(b.date));
    return Number(sorted[sorted.length - 1].weight) || fallback;
  }

  function getBodyweightAtDate(bodyweightLog, isoDate, fallback = 75) {
    if (!bodyweightLog || !bodyweightLog.length) return fallback;
    const sorted = [...bodyweightLog].sort((a, b) => a.date.localeCompare(b.date));
    let found = sorted[0].weight;
    for (const item of sorted) {
      if (item.date <= isoDate) found = item.weight;
      else break;
    }
    return Number(found) || fallback;
  }

  /* ---------- Heart Rate Zones Engine (Tanaka 2001 + Karvonen HRR / %FCmax) ---------- */
  function computeHeartRateZones(profile) {
    const rawAge = profile?.age !== null && profile?.age !== undefined && profile?.age !== '' ? Number(profile.age) : null;
    const rawRest = profile?.restingHR !== null && profile?.restingHR !== undefined && profile?.restingHR !== '' ? Number(profile.restingHR) : null;
    const rawMax = profile?.maxHR !== null && profile?.maxHR !== undefined && profile?.maxHR !== '' ? Number(profile.maxHR) : null;

    const validAge = rawAge !== null && Number.isFinite(rawAge) && rawAge >= 14 && rawAge <= 95 ? Math.round(rawAge) : null;
    const validManualMax = rawMax !== null && Number.isFinite(rawMax) && rawMax >= 120 && rawMax <= 230 ? Math.round(rawMax) : null;
    const validRest = rawRest !== null && Number.isFinite(rawRest) && rawRest >= 30 && rawRest <= 110 ? Math.round(rawRest) : null;

    let maxHR = null;
    let maxHRSource = 'none';
    let maxHRSourceLabel = '';
    if (validManualMax !== null) {
      maxHR = validManualMax;
      maxHRSource = 'manual';
      maxHRSourceLabel = 'Medida';
    } else if (validAge !== null) {
      maxHR = Math.round(208 - 0.7 * validAge);
      maxHRSource = 'tanaka';
      maxHRSourceLabel = 'Tanaka (est.)';
    } else {
      return {
        valid: false,
        reason: 'Añade tu edad o tu FC máxima medida en el Perfil Atlético para calcular tus zonas Z1–Z5.'
      };
    }

    const useKarvonen = validRest !== null && validRest < maxHR - 30;
    const hrr = useKarvonen ? (maxHR - validRest) : null;
    const method = useKarvonen ? 'karvonen' : 'pct_max';
    const methodLabel = useKarvonen ? 'Karvonen (HRR)' : '% FCmáx';

    const specs = useKarvonen
      ? [
          { id: 'z1', code: 'Z1', name: 'Recuperación',    danielsLink: 'Calent. / recup.', lo: 0.50, hi: 0.60, color: '#94a3b8' },
          { id: 'z2', code: 'Z2', name: 'Base aeróbica',   danielsLink: 'Rodaje Z2 / Easy', lo: 0.60, hi: 0.70, color: '#10b981' },
          { id: 'z3', code: 'Z3', name: 'Tempo aeróbico',  danielsLink: 'Ritmo Maratón',    lo: 0.70, hi: 0.80, color: '#38bdf8' },
          { id: 'z4', code: 'Z4', name: 'Umbral lactato',  danielsLink: 'Tempo / Umbral',   lo: 0.80, hi: 0.90, color: '#f59e0b' },
          { id: 'z5', code: 'Z5', name: 'VO2máx / Series', danielsLink: 'Intervalos / Test', lo: 0.90, hi: 1.00, color: '#ec4899' }
        ]
      : [
          { id: 'z1', code: 'Z1', name: 'Recuperación',    danielsLink: 'Calent. / recup.', lo: 0.55, hi: 0.65, color: '#94a3b8' },
          { id: 'z2', code: 'Z2', name: 'Base aeróbica',   danielsLink: 'Rodaje Z2 / Easy', lo: 0.65, hi: 0.75, color: '#10b981' },
          { id: 'z3', code: 'Z3', name: 'Tempo aeróbico',  danielsLink: 'Ritmo Maratón',    lo: 0.75, hi: 0.82, color: '#38bdf8' },
          { id: 'z4', code: 'Z4', name: 'Umbral lactato',  danielsLink: 'Tempo / Umbral',   lo: 0.82, hi: 0.89, color: '#f59e0b' },
          { id: 'z5', code: 'Z5', name: 'VO2máx / Series', danielsLink: 'Intervalos / Test', lo: 0.89, hi: 1.00, color: '#ec4899' }
        ];

    const zones = specs.map(z => {
      const minBpm = useKarvonen ? Math.round(validRest + z.lo * hrr) : Math.round(maxHR * z.lo);
      const maxBpm = useKarvonen ? Math.round(validRest + z.hi * hrr) : Math.round(maxHR * z.hi);
      return {
        ...z,
        minBpm,
        maxBpm,
        pctLabel: `${Math.round(z.lo * 100)}–${Math.round(z.hi * 100)} %`
      };
    });

    return {
      valid: true,
      maxHR,
      maxHRSource,
      maxHRSourceLabel,
      restingHR: useKarvonen ? validRest : null,
      age: validAge,
      method,
      methodLabel,
      zones
    };
  }

  function classifyHeartRateZone(bpm, hrZones) {
    const hr = Number(bpm) || 0;
    if (!hrZones || !hrZones.valid || hr <= 0) return null;
    const zones = hrZones.zones;
    if (hr < zones[0].minBpm) {
      return { code: '<Z1', name: 'Muy suave', color: '#647187', methodLabel: hrZones.methodLabel };
    }
    for (let i = zones.length - 1; i >= 0; i--) {
      if (hr >= zones[i].minBpm) {
        return { code: zones[i].code, name: zones[i].name, color: zones[i].color, methodLabel: hrZones.methodLabel };
      }
    }
    return { code: zones[0].code, name: zones[0].name, color: zones[0].color, methodLabel: hrZones.methodLabel };
  }

  /* ---------- Warm-up Set Filter (RPE <= 5 in Gym & Calisthenics) ---------- */
  function isWarmupSet(set, exercise) {
    if (!set || !exercise) return false;
    if (exercise.discipline !== 'gym' && exercise.discipline !== 'calisthenics') return false;
    if (set.rpe === null || set.rpe === undefined || set.rpe === '') return false;
    const rpe = Number(set.rpe);
    return Number.isFinite(rpe) && rpe > 0 && rpe <= 5;
  }

  function computeExerciseEntryMetrics(entry, exercise, bodyweight) {
    const sets = entry.sets || [];
    const type = exercise ? exercise.type : 'weighted';
    const plyoFactor = Number(exercise?.plyoContactsPerRep) || 0;
    let best1RM = 0;
    let bestExternal1RM = 0;
    let maxWeight = -Infinity;
    let hasEffectiveWeight = false;
    let maxReps = 0;
    let unassistedMaxReps = 0;
    let maxHold = 0;
    let unassistedMaxHold = 0;
    let bestTimeSec = 0;
    let sumTimeSec = 0;
    let validTimeCount = 0;
    let totalVolume = 0;
    let totalHold = 0;
    let totalReps = 0;
    let plyoContacts = 0;
    let bestReliability = 'none';
    let effectiveSetsCount = 0;
    let warmupSetsCount = 0;
    let hasAssistedSets = false;
    let hasUnassistedSets = false;

    for (const s of sets) {
      if (isWarmupSet(s, exercise)) {
        warmupSetsCount++;
        continue;
      }
      effectiveSetsCount++;

      const w = Number(s.weight) || 0;
      const r = Number(s.reps) || 0;
      const h = Number(s.seconds) || 0;
      if (w < 0) hasAssistedSets = true;
      else hasUnassistedSets = true;

      if (type === 'timed_speed') {
        const t = h || r;
        if (t > 0) {
          if (bestTimeSec === 0 || t < bestTimeSec) bestTimeSec = t;
          sumTimeSec += t;
          validTimeCount++;
        }
        totalReps += 1;
      } else if (type === 'isometric') {
        const hold = h || r;
        if (w > maxWeight) { maxWeight = w; hasEffectiveWeight = true; }
        if (hold > maxHold) maxHold = hold;
        if (w >= 0 && hold > unassistedMaxHold) unassistedMaxHold = hold;
        totalHold += hold;
        totalVolume += hold;
      } else {
        if (w > maxWeight) { maxWeight = w; hasEffectiveWeight = true; }
        if (r > maxReps) maxReps = r;
        if (w >= 0 && r > unassistedMaxReps) unassistedMaxReps = r;
        totalReps += r;
        if (plyoFactor > 0) plyoContacts += r * plyoFactor;
        const effectiveLoad = (type === 'bodyweight_weighted' || type === 'bodyweight')
          ? Math.max(1, bodyweight + w)
          : w;
        if (exercise?.discipline !== 'goalkeeper' || exercise?.countsForHypertrophy) {
          totalVolume += effectiveLoad * r;
        }
        if (exercise?.discipline !== 'goalkeeper') {
          const est = estimateSet1RM(w, r, bodyweight, type);
          if (est.total1RM > best1RM) {
            best1RM = est.total1RM;
            bestExternal1RM = est.external1RM;
            bestReliability = est.reliability;
          }
        }
      }
    }

    const finalMaxWeight = hasEffectiveWeight ? Math.round(maxWeight * 10) / 10 : 0;

    return {
      setsCount: effectiveSetsCount,
      effectiveSetsCount,
      warmupSetsCount,
      rawSetsCount: sets.length,
      best1RM: Math.round(best1RM * 10) / 10,
      bestExternal1RM: Math.round(bestExternal1RM * 10) / 10,
      maxWeight: finalMaxWeight,
      hasEffectiveWeight,
      maxReps,
      unassistedMaxReps,
      maxHold,
      unassistedMaxHold,
      hasAssistedSets,
      hasUnassistedSets,
      bestTimeSec: bestTimeSec ? Math.round(bestTimeSec * 100) / 100 : 0,
      avgTimeSec: validTimeCount ? Math.round((sumTimeSec / validTimeCount) * 100) / 100 : 0,
      totalReps,
      totalHold,
      plyoContacts: Math.round(plyoContacts),
      totalVolume: Math.round(totalVolume),
      reliability: bestReliability
    };
  }

  /* ---------- OLS Linear Regression (4–6 week strength projection) ---------- */
  function computeLinearProjection(points, windowDays = 45) {
    // points: [{ date: 'YYYY-MM-DD', value: number }]
    if (!points || points.length === 0) {
      return { valid: false, reason: 'Sin registros suficientes para proyectar.', points: [] };
    }
    const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
    const latestDate = sorted[sorted.length - 1].date;
    let recent = sorted.filter(p => daysBetween(p.date, latestDate) <= windowDays);
    if (recent.length < 3) {
      recent = sorted.slice(-Math.min(6, sorted.length));
    }

    if (recent.length < 3) {
      return {
        valid: false,
        reason: `Se necesitan al menos 3 sesiones registradas para una regresión lineal fiable (actuales: ${recent.length}).`,
        current: sorted[sorted.length - 1].value,
        points: sorted
      };
    }

    const baseDate = recent[0].date;
    const xs = recent.map(p => daysBetween(baseDate, p.date) / 7); // weeks from window start
    const ys = recent.map(p => p.value);
    const n = xs.length;
    const spanWeeks = xs[n - 1] - xs[0];

    if (spanWeeks < 0.4) {
      return {
        valid: false,
        reason: 'Las sesiones están concentradas en menos de 3 días; registra más semanas para proyectar tendencia.',
        current: ys[n - 1],
        points: sorted
      };
    }

    const meanX = xs.reduce((a, b) => a + b, 0) / n;
    const meanY = ys.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      num += (xs[i] - meanX) * (ys[i] - meanY);
      den += (xs[i] - meanX) ** 2;
    }
    const slopePerWeek = den === 0 ? 0 : num / den;
    const intercept = meanY - slopePerWeek * meanX;

    // Coefficient of determination R^2 + residual std error
    let ssRes = 0;
    let ssTot = 0;
    for (let i = 0; i < n; i++) {
      const pred = intercept + slopePerWeek * xs[i];
      ssRes += (ys[i] - pred) ** 2;
      ssTot += (ys[i] - meanY) ** 2;
    }
    const r2 = ssTot === 0 ? 1 : Math.max(0, 1 - ssRes / ssTot);
    const stdErr = n > 2 ? Math.sqrt(ssRes / (n - 2)) : 0;

    // Biological sanity cap on weekly slope (prevents wild spikes from 1 outlier)
    const current = ys[n - 1];
    const lastX = xs[n - 1];
    const fitCurrent = intercept + slopePerWeek * lastX;
    const cappedSlope = Math.max(-current * 0.025, Math.min(current * 0.035, slopePerWeek));

    // 1-month (+4.33w) and 3-month (+13w with 0.85 realistic diminishing returns damping)
    const proj1m = Math.max(0, fitCurrent + cappedSlope * 4.33);
    const proj3m = Math.max(0, fitCurrent + cappedSlope * 4.33 + cappedSlope * 8.67 * 0.85);
    const band1m = Math.max(current * 0.015, stdErr * 1.15);
    const band3m = Math.max(current * 0.03, stdErr * 1.85);

    const d1m = parseISODate(latestDate);
    d1m.setDate(d1m.getDate() + 30);
    const d3m = parseISODate(latestDate);
    d3m.setDate(d3m.getDate() + 90);

    return {
      valid: true,
      sampleSize: n,
      spanWeeks: Math.round(spanWeeks * 10) / 10,
      current: Math.round(current * 10) / 10,
      slopePerWeek: Math.round(slopePerWeek * 100) / 100,
      r2: Math.round(r2 * 100) / 100,
      proj1m: Math.round(proj1m * 10) / 10,
      proj1mRange: [Math.round((proj1m - band1m) * 10) / 10, Math.round((proj1m + band1m) * 10) / 10],
      proj3m: Math.round(proj3m * 10) / 10,
      proj3mRange: [Math.round((proj3m - band3m) * 10) / 10, Math.round((proj3m + band3m) * 10) / 10],
      proj1mDate: toISODate(d1m),
      proj3mDate: toISODate(d3m),
      recentPoints: recent,
      allPoints: sorted
    };
  }

  /* ---------- Prilepin Table Adapted for Isometrics (Steven Low, Overcoming Gravity) ---------- */
  function calcIsometricPrilepin(maxHoldSec) {
    const max = Math.max(2, Math.round(Number(maxHoldSec) || 0));
    // Steven Low's Isometric Prilepin Table (~70% max hold per set)
    const targetHold = Math.max(2, Math.round(max * 0.70));
    let setsRange, minTotal, maxTotal, restMin, phaseNote;
    if (max <= 4) {
      setsRange = [8, 12]; minTotal = 20; maxTotal = 35; restMin = '3 min';
      phaseNote = 'Fuerza máxima / neural. Evita el fallo técnico; descansa completo.';
    } else if (max <= 8) {
      setsRange = [6, 10]; minTotal = 30; maxTotal = 50; restMin = '2.5–3 min';
      phaseNote = 'Desarrollo de fuerza isométrica pura (alta intensidad).';
    } else if (max <= 15) {
      setsRange = [4, 7]; minTotal = 45; maxTotal = 65; restMin = '2–3 min';
      phaseNote = 'Zona óptima fuerza + hipertrofia tendinosa (Prilepin 70 %).';
    } else if (max <= 25) {
      setsRange = [3, 5]; minTotal = 55; maxTotal = 75; restMin = '2 min';
      phaseNote = 'Consolidación sólida. Cerca de pasar a la siguiente progresión.';
    } else {
      setsRange = [2, 4]; minTotal = 60; maxTotal = 90; restMin = '90s–2 min';
      phaseNote = 'Resistencia isométrica dominada. Valora desbloquear el siguiente nodo.';
    }
    const recommendedSets = Math.max(setsRange[0], Math.min(setsRange[1], Math.round(((minTotal + maxTotal) / 2) / targetHold)));
    return {
      maxHold: max,
      targetHold,
      recommendedSets,
      setsRange,
      totalVolumeSec: recommendedSets * targetHold,
      volumeRange: [minTotal, maxTotal],
      restMin,
      phaseNote
    };
  }

  /* ---------- Jack Daniels VDOT & Pete Riegel Running Engine ---------- */
  function computeVDOT(distanceKm, durationSec) {
    const distM = Number(distanceKm) * 1000;
    const tMin = Number(durationSec) / 60;
    if (distM < 400 || tMin <= 1) return 0;
    const v = distM / tMin; // meters per minute
    const vo2 = -4.60 + 0.182258 * v + 0.000104 * v * v;
    const pct = 0.8 + 0.1894393 * Math.exp(-0.012778 * tMin) + 0.2989558 * Math.exp(-0.1932605 * tMin);
    if (pct <= 0) return 0;
    const vdot = vo2 / pct;
    return Math.round(vdot * 10) / 10;
  }

  function predictTimeFromVDOT(targetVdot, targetDistKm) {
    if (!targetVdot || targetVdot < 20) return 0;
    // Binary search for durationSec matching targetVdot
    let low = targetDistKm * 140; // ~2:20/km
    let high = targetDistKm * 720; // ~12:00/km
    for (let i = 0; i < 42; i++) {
      const mid = (low + high) / 2;
      const v = computeVDOT(targetDistKm, mid);
      if (v > targetVdot) low = mid;
      else high = mid;
    }
    return Math.round((low + high) / 2);
  }

  function predictTimeRiegel(distKm, durationSec, targetDistKm, exponent = 1.06) {
    if (distKm <= 0 || durationSec <= 0) return 0;
    return Math.round(durationSec * Math.pow(targetDistKm / distKm, exponent));
  }

  function velocityForVO2(targetVo2) {
    // Solve 0.000104 v^2 + 0.182258 v - (4.60 + targetVo2) = 0
    const a = 0.000104;
    const b = 0.182258;
    const c = -(4.60 + targetVo2);
    const disc = b * b - 4 * a * c;
    if (disc <= 0) return 150;
    return (-b + Math.sqrt(disc)) / (2 * a); // m/min
  }

  function getDanielsTrainingPaces(vdot) {
    if (!vdot || vdot < 25) return null;
    const paceFromPct = (pct) => {
      const v = velocityForVO2(vdot * pct); // m/min
      return Math.round((1000 / v) * 60); // sec per km
    };
    return {
      easy:      { label: 'Zona 2 / Suave (E)',     minSec: paceFromPct(0.74), maxSec: paceFromPct(0.65), pct: '65–74 % VO2max' },
      marathon:  { label: 'Maratón (M)',            minSec: paceFromPct(0.84), maxSec: paceFromPct(0.80), pct: '80–84 % VO2max' },
      threshold: { label: 'Tempo / Umbral (T)',     minSec: paceFromPct(0.88), maxSec: paceFromPct(0.86), pct: '86–88 % VO2max' },
      interval:  { label: 'Series / VO2max (I)',    minSec: paceFromPct(1.00), maxSec: paceFromPct(0.95), pct: '95–100 % VO2max' },
      rep:       { label: 'Repeticiones (R)',       minSec: paceFromPct(1.10), maxSec: paceFromPct(1.05), pct: '105–110 % VO2max' }
    };
  }

  function computeRunningPredictions(sessions) {
    const today = todayISO();
    const allRuns = [];
    for (const s of sessions) {
      for (const e of (s.enduranceEntries || [])) {
        if ((e.sport || 'running') === 'running' && e.distanceKm > 0 && e.durationSec > 0) {
          allRuns.push({
            sessionId: s.id,
            date: s.date,
            title: s.title,
            ...e,
            vdot: computeVDOT(e.distanceKm, e.durationSec)
          });
        }
      }
    }

    const eligibleRuns = allRuns
      .filter(r => r.useForPrediction === true && r.distanceKm >= 1.5)
      .sort((a, b) => a.date.localeCompare(b.date));

    const excludedZ2Count = allRuns.filter(r => r.sessionTag === 'z2' && !r.useForPrediction).length;

    if (eligibleRuns.length === 0) {
      return {
        valid: false,
        allRunsCount: allRuns.length,
        eligibleCount: 0,
        excludedZ2Count,
        reason: 'Sin sesiones de calidad (Tempo, Series o Test) marcadas para predicción. Los rodajes en Zona 2 están excluidos por defecto para proteger tu ritmo real.',
        history: []
      };
    }

    // Prioritize recent runs (last 75 days) or take top 3 most recent eligible
    let recentEligible = eligibleRuns.filter(r => daysBetween(r.date, today) <= 75);
    if (recentEligible.length === 0) {
      recentEligible = eligibleRuns.slice(-3);
    }

    // Weighted VDOT: race_test (1.0) > tempo (0.85) > intervals (0.8), plus recency decay
    const tagWeights = { race_test: 1.0, tempo: 0.85, intervals: 0.78, z2: 0.5 };
    let weightedSum = 0;
    let weightTotal = 0;
    let anchorRun = recentEligible[recentEligible.length - 1];
    let bestAnchorScore = -1;

    for (const r of recentEligible) {
      const ageDays = Math.max(0, daysBetween(r.date, today));
      const recencyW = Math.exp(-ageDays / 45);
      const tagW = tagWeights[r.sessionTag] || 0.75;
      // Slightly favor efforts closer to 3–10km for 5K/10K prediction
      const distW = r.distanceKm >= 3 && r.distanceKm <= 12 ? 1.0 : 0.82;
      const w = recencyW * tagW * distW;
      weightedSum += r.vdot * w;
      weightTotal += w;

      const anchorScore = r.vdot * 0.4 + w * 40;
      if (anchorScore > bestAnchorScore) {
        bestAnchorScore = anchorScore;
        anchorRun = r;
      }
    }

    // Blend weighted average with best recent anchor (prevents a single tempo from dragging down a race PR)
    const peakVdot = Math.max(...recentEligible.map(r => r.vdot));
    const avgVdot = weightedSum / weightTotal;
    const currentVdot = Math.round((avgVdot * 0.65 + peakVdot * 0.35) * 10) / 10;

    // Synthesize VDOT prediction + Riegel (k = 1.05..1.07) from anchorRun for honest range
    const vdot5k = predictTimeFromVDOT(currentVdot, 5);
    const vdot10k = predictTimeFromVDOT(currentVdot, 10);

    const riegel5kFast = predictTimeRiegel(anchorRun.distanceKm, anchorRun.durationSec, 5, 1.05);
    const riegel5kSlow = predictTimeRiegel(anchorRun.distanceKm, anchorRun.durationSec, 5, 1.07);
    const riegel10kFast = predictTimeRiegel(anchorRun.distanceKm, anchorRun.durationSec, 10, 1.05);
    const riegel10kSlow = predictTimeRiegel(anchorRun.distanceKm, anchorRun.durationSec, 10, 1.07);

    const min5k = Math.round(Math.min(vdot5k, riegel5kFast) * 0.995);
    const max5k = Math.round(Math.max(vdot5k, riegel5kSlow) * 1.012);
    const min10k = Math.round(Math.min(vdot10k, riegel10kFast) * 0.995);
    const max10k = Math.round(Math.max(vdot10k, riegel10kSlow) * 1.015);

    const lastEligibleAge = daysBetween(eligibleRuns[eligibleRuns.length - 1].date, today);

    return {
      valid: true,
      currentVdot,
      allRunsCount: allRuns.length,
      eligibleCount: eligibleRuns.length,
      excludedZ2Count,
      staleWarning: lastEligibleAge > 35 ? `Última marca de calidad hace ${lastEligibleAge} días.` : null,
      anchorRun,
      pred5k: { minSec: min5k, maxSec: max5k, vdotSec: vdot5k, paceMin: min5k / 5, paceMax: max5k / 5 },
      pred10k: { minSec: min10k, maxSec: max10k, vdotSec: vdot10k, paceMin: min10k / 10, paceMax: max10k / 10 },
      paces: getDanielsTrainingPaces(currentVdot),
      history: eligibleRuns.map(r => ({
        date: r.date,
        value: r.vdot,
        label: `${r.distanceKm} km · ${formatTime(r.durationSec)} (${SPORT_REGISTRY.running.sessionTags[r.sessionTag]?.label || r.sessionTag})`
      }))
    };
  }

  /* ---------- Stephen Seiler Polarized Distribution (Last 28 Days) ---------- */
  function computeSeilerPolarization(sessions, days = 28) {
    const today = todayISO();
    let lowSec = 0, modSec = 0, highSec = 0;
    let lowCount = 0, modCount = 0, highCount = 0;
    let totalKm = 0;

    for (const s of sessions) {
      if (daysBetween(s.date, today) > days || daysBetween(s.date, today) < 0) continue;
      for (const e of (s.enduranceEntries || [])) {
        if ((e.sport || 'running') !== 'running') continue;
        const tagMeta = SPORT_REGISTRY.running.sessionTags[e.sessionTag] || SPORT_REGISTRY.running.sessionTags.z2;
        const sec = Number(e.durationSec) || 0;
        totalKm += Number(e.distanceKm) || 0;
        if (tagMeta.seilerZone === 'low') { lowSec += sec; lowCount++; }
        else if (tagMeta.seilerZone === 'moderate') { modSec += sec; modCount++; }
        else { highSec += sec; highCount++; }
      }
    }

    const totalSec = lowSec + modSec + highSec;
    const totalSessions = lowCount + modCount + highCount;
    if (totalSec === 0) {
      return { empty: true, lowPct: 0, modPct: 0, highPct: 0, totalKm: 0, totalSessions: 0, status: 'Sin rodajes en los últimos 28 días.' };
    }

    const lowPct = Math.round((lowSec / totalSec) * 100);
    const modPct = Math.round((modSec / totalSec) * 100);
    const highPct = Math.max(0, 100 - lowPct - modPct);

    let status = 'Distribución polarizada óptima (cercana al 80/20 de Seiler).';
    let tone = 'optimal';
    if (lowPct < 65 && modPct >= 25) {
      status = 'Alerta de "zona gris": exceso de tiempo en intensidad moderada (Tempo). Añade más Zona 2 suave.';
      tone = 'warn';
    } else if (lowPct < 60 && highPct >= 30) {
      status = 'Carga de alta intensidad elevada (>30 %). Protege recuperación aumentando base aeróbica en Zona 2.';
      tone = 'warn';
    } else if (lowPct >= 92 && totalSessions >= 4) {
      status = 'Base muy aeróbica (>90 % Z2). Introduce 1 sesión semanal de calidad (Tempo/Series) para estimular VDOT.';
      tone = 'info';
    }

    return {
      empty: false,
      lowPct, modPct, highPct,
      lowCount, modCount, highCount,
      totalSessions,
      totalKm: Math.round(totalKm * 10) / 10,
      status,
      tone
    };
  }

  /* ---------- Schoenfeld / Helms Weekly Effective Volume per Muscle ---------- */
  function computeWeeklyMuscleVolume(sessions, exercisesMap, days = 7) {
    const today = todayISO();
    const setsByMuscle = {};
    Object.keys(MUSCLE_GROUPS).forEach(m => { setsByMuscle[m] = 0; });

    for (const s of sessions) {
      const diff = daysBetween(s.date, today);
      if (diff < 0 || diff >= days) continue;
      for (const entry of (s.strengthEntries || [])) {
        const ex = exercisesMap[entry.exerciseId];
        if (!ex) continue;
        // Strictly exclude mobility/stretches, non-hypertrophy plyo/agility, and warm-up sets (RPE <= 5)
        if (ex.countsForHypertrophy === false || ex.gkBlock === 'mobility') continue;
        const count = (entry.sets || []).filter(st => !isWarmupSet(st, ex)).length;
        if (!count) continue;
        for (const m of (ex.primaryMuscles || [])) {
          if (setsByMuscle[m] !== undefined) setsByMuscle[m] += count;
        }
        for (const m of (ex.secondaryMuscles || [])) {
          if (setsByMuscle[m] !== undefined) setsByMuscle[m] += count * 0.5;
        }
      }
    }

    const result = {};
    for (const [mId, meta] of Object.entries(MUSCLE_GROUPS)) {
      const sets = Math.round(setsByMuscle[mId] * 10) / 10;
      let status = 'below_mev';
      let statusLabel = 'Bajo MEV';
      if (sets === 0) { status = 'none'; statusLabel = 'Sin estímulo'; }
      else if (sets < meta.mev) { status = 'below_mev'; statusLabel = 'Mantenimiento'; }
      else if (sets <= meta.mavMax) { status = 'optimal'; statusLabel = 'Zona MAV óptima'; }
      else if (sets <= meta.mrv) { status = 'high'; statusLabel = 'Alto (cerca MRV)'; }
      else { status = 'excess'; statusLabel = 'Sobre MRV'; }
      result[mId] = { ...meta, sets, status, statusLabel };
    }
    return result;
  }

  /* ---------- Goalkeeper Plyometric Contacts (NSCA) & Mobility Analytics ---------- */
  function classifyPlyoContacts(contacts, isSession = true) {
    const c = Math.round(Number(contacts) || 0);
    if (c === 0) return { level: 'none', label: 'Sin contactos plio', color: '#647187', badge: 'badge-muted' };
    if (isSession) {
      if (c < 35) return { level: 'light', label: 'Carga suave / activación (<35)', color: '#38bdf8', badge: 'badge-goalkeeper' };
      if (c <= 65) return { level: 'optimal', label: 'Zona óptima NSCA (40–60)', color: '#10b981', badge: 'badge-calisthenics' };
      if (c <= 85) return { level: 'high', label: 'Carga alta (65–85) · Vigila frescura', color: '#f59e0b', badge: 'badge-warn' };
      return { level: 'excess', label: 'Alerta sobrecarga tendinosa (>85)', color: '#ef4444', badge: 'badge-danger' };
    }
    // Weekly threshold (1-2 plyometric sessions/week for hybrid goalkeeper)
    if (c < 40) return { level: 'light', label: 'Mantenimiento (<40/sem)', color: '#38bdf8', badge: 'badge-goalkeeper' };
    if (c <= 115) return { level: 'optimal', label: 'Zona óptima semanal NSCA (40–115)', color: '#10b981', badge: 'badge-calisthenics' };
    if (c <= 150) return { level: 'high', label: 'Volumen pliométrico alto', color: '#f59e0b', badge: 'badge-warn' };
    return { level: 'excess', label: 'Exceso semanal (>150) · Descarga', color: '#ef4444', badge: 'badge-danger' };
  }

  function computeGoalkeeperStats(sessions, exercisesMap, days = 7) {
    const today = todayISO();
    let plyoContacts = 0;
    let agilitySessions = 0;
    let plyoSessions = 0;
    let mobilitySessions = 0;
    let mobilityTotalSets = 0;
    const mobilityByMuscle = {};
    Object.keys(MUSCLE_GROUPS).forEach(m => { mobilityByMuscle[m] = { sets: 0, names: new Set() }; });

    for (const s of sessions) {
      const diff = daysBetween(s.date, today);
      if (diff < 0 || diff >= days) continue;
      let hasAg = false, hasPlyo = false, hasMob = false;
      for (const entry of (s.strengthEntries || [])) {
        const ex = exercisesMap[entry.exerciseId];
        if (!ex || ex.discipline !== 'goalkeeper') continue;
        const m = computeExerciseEntryMetrics(entry, ex, 75);
        if (ex.gkBlock === 'agility') hasAg = true;
        if (ex.gkBlock === 'plyometrics') {
          hasPlyo = true;
          plyoContacts += m.plyoContacts;
        }
        if (ex.gkBlock === 'mobility') {
          hasMob = true;
          const cnt = m.setsCount;
          mobilityTotalSets += cnt;
          for (const mus of [...(ex.primaryMuscles || []), ...(ex.secondaryMuscles || [])]) {
            if (mobilityByMuscle[mus]) {
              mobilityByMuscle[mus].sets += cnt;
              mobilityByMuscle[mus].names.add(ex.name.split('(')[0].trim());
            }
          }
        }
      }
      if (hasAg) agilitySessions++;
      if (hasPlyo) plyoSessions++;
      if (hasMob) mobilitySessions++;
    }

    const mobilityMap = {};
    for (const [k, v] of Object.entries(mobilityByMuscle)) {
      mobilityMap[k] = { sets: v.sets, names: Array.from(v.names) };
    }

    return {
      plyoContacts,
      plyoStatus: classifyPlyoContacts(plyoContacts, false),
      agilitySessions,
      plyoSessions,
      mobilitySessions,
      mobilityTotalSets,
      mobilityMap
    };
  }

  /* ---------- Body Map Real Strength & Capacity Calibration ---------- */
  const CAPACITY_TIERS = [
    { id: 'none',         min: 0,  label: 'Sin datos',    color: '#1a202c' },
    { id: 'beginner',     min: 1,  label: 'Principiante', color: '#2b4c6f' },
    { id: 'novice',       min: 28, label: 'Novato',       color: '#0d9488' },
    { id: 'intermediate', min: 52, label: 'Intermedio',   color: '#10b981' },
    { id: 'advanced',     min: 74, label: 'Avanzado',     color: '#f59e0b' },
    { id: 'elite',        min: 90, label: 'Élite',        color: '#ec4899' }
  ];

  function scoreAgainstStandards(value, std) {
    if (!std || value <= 0) return 0;
    if (std.metric === 'time_low') {
      // Lower time in seconds = higher athletic performance
      const pts = [
        { v: std.beginner * 1.25, s: 10 },
        { v: std.beginner, s: 22 },
        { v: std.novice, s: 44 },
        { v: std.intermediate, s: 65 },
        { v: std.advanced, s: 84 },
        { v: std.elite, s: 98 }
      ];
      if (value <= std.elite) return 99;
      if (value >= pts[0].v) return 10;
      for (let i = 1; i < pts.length; i++) {
        if (value >= pts[i].v) {
          const span = pts[i - 1].v - pts[i].v;
          const frac = span > 0 ? (pts[i - 1].v - value) / span : 0;
          return pts[i - 1].s + frac * (pts[i].s - pts[i - 1].s);
        }
      }
      return 60;
    }
    const pts = [
      { v: 0, s: 5 },
      { v: std.beginner, s: 22 },
      { v: std.novice, s: 44 },
      { v: std.intermediate, s: 65 },
      { v: std.advanced, s: 84 },
      { v: std.elite, s: 98 }
    ];
    if (value >= std.elite) return Math.min(100, 98 + ((value - std.elite) / std.elite) * 10);
    for (let i = 1; i < pts.length; i++) {
      if (value <= pts[i].v) {
        const span = pts[i].v - pts[i - 1].v;
        const frac = span > 0 ? (value - pts[i - 1].v) / span : 0;
        return pts[i - 1].s + frac * (pts[i].s - pts[i - 1].s);
      }
    }
    return 95;
  }

  function tierForScore(score) {
    if (score <= 0) return CAPACITY_TIERS[0];
    let chosen = CAPACITY_TIERS[1];
    for (const t of CAPACITY_TIERS) {
      if (score >= t.min) chosen = t;
    }
    return chosen;
  }

  function getEffectiveStandardsForSex(exercise, sex = 'male') {
    const std = exercise?.standards;
    if (!std || sex !== 'female') return std;

    const lowerMuscles = new Set(['quads', 'glutes', 'hamstrings', 'calves', 'lower_back']);
    const upperLeverMuscles = new Set(['lats', 'shoulders_front', 'triceps', 'chest', 'biceps', 'traps_upper_back']);
    const prims = exercise.primaryMuscles || [];
    const isLowerPrimary = prims.length > 0 && prims.every(m => lowerMuscles.has(m));
    const isUpperPrimary = prims.some(m => upperLeverMuscles.has(m));

    if (std.metric === 'time_low') {
      const f = 1.08;
      return {
        ...std,
        beginner: Math.round(std.beginner * f * 100) / 100,
        novice: Math.round(std.novice * f * 100) / 100,
        intermediate: Math.round(std.intermediate * f * 100) / 100,
        advanced: Math.round(std.advanced * f * 100) / 100,
        elite: Math.round(std.elite * f * 100) / 100
      };
    }

    if (exercise.type === 'bodyweight_weighted' && std.metric === 'ratio1RM') {
      // Anchored at 1.00xBW so assisted/bodyweight/weighted tiers stay biomechanically valid
      const scaleAboveBW = (v) => Math.round((1.0 + Math.max(0, v - 1.0) * 0.60) * 100) / 100;
      return {
        ...std,
        beginner: 0.88,
        novice: scaleAboveBW(std.novice),
        intermediate: scaleAboveBW(std.intermediate),
        advanced: scaleAboveBW(std.advanced),
        elite: scaleAboveBW(std.elite)
      };
    }

    if (std.metric === 'ratio1RM') {
      const f = isLowerPrimary ? 0.80 : 0.68;
      return {
        ...std,
        beginner: Math.round(std.beginner * f * 100) / 100,
        novice: Math.round(std.novice * f * 100) / 100,
        intermediate: Math.round(std.intermediate * f * 100) / 100,
        advanced: Math.round(std.advanced * f * 100) / 100,
        elite: Math.round(std.elite * f * 100) / 100
      };
    }

    if (std.metric === 'hold') {
      const f = isUpperPrimary ? 0.78 : 0.95;
      return {
        ...std,
        beginner: Math.max(2, Math.round(std.beginner * f)),
        novice: Math.max(4, Math.round(std.novice * f)),
        intermediate: Math.max(6, Math.round(std.intermediate * f)),
        advanced: Math.max(10, Math.round(std.advanced * f)),
        elite: Math.max(15, Math.round(std.elite * f))
      };
    }

    // Rep-based bodyweight exercises
    const f = isUpperPrimary ? 0.65 : 0.85;
    return {
      ...std,
      beginner: Math.max(1, Math.round(std.beginner * f)),
      novice: Math.max(2, Math.round(std.novice * f)),
      intermediate: Math.max(4, Math.round(std.intermediate * f)),
      advanced: Math.max(6, Math.round(std.advanced * f)),
      elite: Math.max(10, Math.round(std.elite * f))
    };
  }

  function computeBodyMapCapacity(sessions, exercisesMap, bodyweightLog, skillProgress, runningPred, profile = null) {
    const sex = profile?.sex === 'female' ? 'female' : 'male';
    const defaultBw = getLatestBodyweight(bodyweightLog, 75);
    const weeklyVol = computeWeeklyMuscleVolume(sessions, exercisesMap, 7);
    const gkStats7d = computeGoalkeeperStats(sessions, exercisesMap, 7);

    // 1. Gather best performance per exercise across history (STRICTLY EXCLUDING mobility stretches from force score!)
    const bestByExercise = {};
    for (const s of sessions) {
      const bw = getBodyweightAtDate(bodyweightLog, s.date, defaultBw);
      for (const entry of (s.strengthEntries || [])) {
        const ex = exercisesMap[entry.exerciseId];
        if (!ex) continue;
        // Mobility exercises track recovery/mobility separately and NEVER inflate muscle strength level
        if (ex.gkBlock === 'mobility') continue;

        const m = computeExerciseEntryMetrics(entry, ex, bw);
        let metricVal = 0;
        let displayStr = '';
        let isBetter = false;

        if (ex.type === 'timed_speed') {
          metricVal = m.bestTimeSec;
          displayStr = `Mejor crono ${m.bestTimeSec}s`;
          isBetter = metricVal > 0 && (!bestByExercise[ex.id] || metricVal < bestByExercise[ex.id].value);
        } else if (ex.type === 'isometric') {
          if (m.unassistedMaxHold > 0) {
            metricVal = m.unassistedMaxHold;
            displayStr = `Máx. hold ${m.unassistedMaxHold}s`;
          } else if (m.maxHold > 0 && m.hasAssistedSets) {
            metricVal = Math.round(m.maxHold * 0.45 * 10) / 10;
            displayStr = `Máx. hold ${m.maxHold}s (Banda ${m.maxWeight} kg)`;
          }
          isBetter = metricVal > 0 && (!bestByExercise[ex.id] || metricVal > bestByExercise[ex.id].value);
        } else if (ex.type === 'bodyweight') {
          if (m.unassistedMaxReps > 0) {
            metricVal = m.unassistedMaxReps;
            displayStr = ex.plyoContactsPerRep ? `Máx. ${m.unassistedMaxReps} reps (${m.plyoContacts} cont.)` : `Máx. ${m.unassistedMaxReps} reps`;
          } else if (m.maxReps > 0 && m.hasAssistedSets) {
            metricVal = Math.round(m.maxReps * 0.4 * 10) / 10;
            displayStr = `Máx. ${m.maxReps} reps (Banda ${m.maxWeight} kg)`;
          }
          isBetter = metricVal > 0 && (!bestByExercise[ex.id] || metricVal > bestByExercise[ex.id].value);
        } else {
          metricVal = bw > 0 ? m.best1RM / bw : 0;
          let extra = `1RM est. ${m.best1RM} kg (${metricVal.toFixed(2)}×PC)`;
          if (ex.type === 'bodyweight_weighted') {
            if (m.best1RM < bw && m.hasAssistedSets) {
              extra = `1RM est. ${m.best1RM} kg (Banda ${m.maxWeight} kg · ${metricVal.toFixed(2)}×PC)`;
            } else if (m.bestExternal1RM > 0) {
              extra = `1RM total ${m.best1RM} kg (+${m.bestExternal1RM} kg lastre · ${metricVal.toFixed(2)}×PC)`;
            } else {
              extra = `1RM total ${m.best1RM} kg (Corporal · ${metricVal.toFixed(2)}×PC)`;
            }
          }
          displayStr = extra;
          isBetter = metricVal > 0 && (!bestByExercise[ex.id] || metricVal > bestByExercise[ex.id].value);
        }

        if (isBetter) {
          bestByExercise[ex.id] = {
            exercise: ex,
            value: metricVal,
            displayStr,
            date: s.date,
            score: scoreAgainstStandards(metricVal, getEffectiveStandardsForSex(ex, sex))
          };
        }
      }
    }

    // 2. Map evidence to each muscle group
    const muscleScores = {};
    for (const mId of Object.keys(MUSCLE_GROUPS)) {
      muscleScores[mId] = { items: [], maxScore: 0 };
    }

    for (const rec of Object.values(bestByExercise)) {
      if (rec.score <= 0) continue;
      const isGk = rec.exercise.discipline === 'goalkeeper';
      const primRole = isGk
        ? (rec.exercise.gkBlock === 'agility' ? 'Agilidad' : (rec.exercise.countsForHypertrophy ? 'Prevención' : 'Pliometría'))
        : 'Primario';
      const primWeight = isGk ? (rec.exercise.countsForHypertrophy ? 0.9 : 0.72) : 1.0;

      for (const mId of (rec.exercise.primaryMuscles || [])) {
        if (muscleScores[mId]) {
          muscleScores[mId].items.push({
            label: rec.exercise.name,
            detail: rec.displayStr,
            role: primRole,
            score: isGk && !rec.exercise.countsForHypertrophy ? rec.score * 0.88 : rec.score,
            weight: primWeight
          });
        }
      }
      for (const mId of (rec.exercise.secondaryMuscles || [])) {
        if (muscleScores[mId]) {
          muscleScores[mId].items.push({
            label: rec.exercise.name,
            detail: rec.displayStr,
            role: isGk ? primRole : 'Sinergista',
            score: rec.score * 0.78,
            weight: isGk ? 0.35 : 0.45
          });
        }
      }
    }

    // 3. Skill tree mastered nodes contribute transparent evidence
    for (const tree of SKILL_TREES) {
      const mastered = tree.nodes.filter(n => skillProgress[n.id]?.status === 'mastered');
      if (mastered.length > 0) {
        const topNode = mastered[mastered.length - 1];
        const skillScore = Math.min(95, 25 + (topNode.level / tree.nodes.length) * 68);
        for (const mId of (tree.muscleImpact || [])) {
          if (muscleScores[mId]) {
            muscleScores[mId].items.push({
              label: `Habilidad · ${tree.shortName}`,
              detail: `Dominado: ${topNode.name} (Nv. ${topNode.level}/${tree.nodes.length})`,
              role: 'Skill',
              score: skillScore,
              weight: 0.85
            });
          }
        }
      }
    }

    // 4. Running VDOT contributes complementary endurance capacity to lower body
    if (runningPred && runningPred.valid && runningPred.currentVdot > 0) {
      const adjVdot = sex === 'female' ? runningPred.currentVdot + 5 : runningPred.currentVdot;
      const runScore = Math.min(88, Math.max(20, (adjVdot - 25) * 2.15));
      for (const mId of ['quads', 'hamstrings', 'calves', 'glutes']) {
        muscleScores[mId].items.push({
          label: 'Carrera · Resistencia',
          detail: `VDOT ${runningPred.currentVdot} (5K est. ${formatTime(runningPred.pred5k.vdotSec)})`,
          role: 'Aeróbico',
          score: runScore * 0.78,
          weight: 0.35
        });
      }
    }

    // 5. Finalize score per muscle (top evidence leads + weighted depth)
    const out = {};
    for (const [mId, meta] of Object.entries(MUSCLE_GROUPS)) {
      const list = muscleScores[mId].items.sort((a, b) => b.score - a.score);
      let finalScore = 0;
      if (list.length > 0) {
        const top = list[0].score;
        const wSum = list.slice(0, 3).reduce((acc, it) => acc + it.score * it.weight, 0);
        const wDen = list.slice(0, 3).reduce((acc, it) => acc + it.weight, 0);
        const avg = wDen > 0 ? wSum / wDen : top;
        finalScore = Math.round(top * 0.65 + avg * 0.35);
      }
      const tier = tierForScore(finalScore);
      out[mId] = {
        ...meta,
        score: finalScore,
        tier: tier.id,
        tierLabel: tier.label,
        color: tier.color,
        evidence: list.slice(0, 5),
        weeklySets: weeklyVol[mId].sets,
        volumeStatus: weeklyVol[mId].status,
        volumeStatusLabel: weeklyVol[mId].statusLabel,
        mobilitySets7d: gkStats7d.mobilityMap[mId]?.sets || 0,
        mobilityNames7d: gkStats7d.mobilityMap[mId]?.names || []
      };
    }

    return out;
  }

  /* ---------- Streaks, Weekly Summary & XP System ---------- */
  function computeStreaks(sessions, weeklyGoal = 3) {
    const today = todayISO();
    const activeDates = Array.from(new Set(sessions.map(s => s.date))).sort();
    if (!activeDates.length) {
      return { dayStreak: 0, weekStreak: 0, totalSessions: 0, thisWeekCount: 0, weeklyGoal };
    }

    // Active training streak allowing 1 rest day between sessions (smart recovery-aware streak)
    let dayStreak = 0;
    const latest = activeDates[activeDates.length - 1];
    if (daysBetween(latest, today) <= 2) {
      dayStreak = 1;
      for (let i = activeDates.length - 2; i >= 0; i--) {
        const gap = daysBetween(activeDates[i], activeDates[i + 1]);
        if (gap <= 2) dayStreak++;
        else break;
      }
    }

    // Consecutive ISO weeks meeting weeklyGoal
    const countsByWeek = {};
    for (const s of sessions) {
      const wk = getWeekKey(s.date);
      countsByWeek[wk] = (countsByWeek[wk] || 0) + 1;
    }

    const thisWeekKey = getWeekKey(today);
    const thisWeekCount = countsByWeek[thisWeekKey] || 0;
    let weekStreak = thisWeekCount >= weeklyGoal ? 1 : 0;
    let cursor = startOfWeekMonday(parseISODate(today));
    cursor.setDate(cursor.getDate() - 7);
    for (let i = 0; i < 104; i++) {
      const key = toISODate(cursor);
      if ((countsByWeek[key] || 0) >= weeklyGoal) {
        weekStreak++;
        cursor.setDate(cursor.getDate() - 7);
      } else {
        break;
      }
    }

    return {
      dayStreak,
      weekStreak,
      totalSessions: sessions.length,
      thisWeekCount,
      weeklyGoal
    };
  }

  function computeWeeklySummary(sessions, exercisesMap, bodyweightLog) {
    const today = todayISO();
    const thisWeekStart = toISODate(startOfWeekMonday(parseISODate(today)));
    const prevDate = startOfWeekMonday(parseISODate(today));
    prevDate.setDate(prevDate.getDate() - 7);
    const prevWeekStart = toISODate(prevDate);

    function aggregate(startISO, endISO) {
      const out = {
        sessionsCount: 0,
        byDiscipline: { calisthenics: 0, gym: 0, running: 0, goalkeeper: 0, other: 0 },
        tonnageKg: 0,
        effectiveSets: 0,
        runningKm: 0,
        runningZ2Km: 0,
        otherMinutes: 0,
        otherAU: 0,
        otherKm: 0,
        plyoContacts: 0,
        gkMobilitySessions: 0,
        xp: 0
      };
      for (const s of sessions) {
        if (s.date < startISO || s.date >= endISO) continue;
        out.sessionsCount++;
        out.xp += Number(s.xpEarned) || 0;
        const seenDisc = new Set(s.disciplines || []);
        seenDisc.forEach(d => {
          if (out.byDiscipline[d] !== undefined) out.byDiscipline[d]++;
        });
        const defaultBw = getLatestBodyweight(bodyweightLog, 75);
        const bw = getBodyweightAtDate(bodyweightLog, s.date, defaultBw);
        let sessionHasMob = false;
        for (const e of (s.strengthEntries || [])) {
          const ex = exercisesMap[e.exerciseId];
          const m = computeExerciseEntryMetrics(e, ex, bw);
          if (ex?.gkBlock === 'mobility') {
            sessionHasMob = true;
            continue;
          }
          if (ex?.plyoContactsPerRep) out.plyoContacts += m.plyoContacts;
          if (!ex || ex.countsForHypertrophy !== false) {
            out.effectiveSets += m.setsCount;
          }
          if (!ex || (ex.type !== 'isometric' && ex.type !== 'timed_speed' && ex.discipline !== 'goalkeeper')) {
            out.tonnageKg += m.totalVolume;
          }
        }
        if (sessionHasMob) out.gkMobilitySessions++;
        for (const r of (s.enduranceEntries || [])) {
          out.runningKm += Number(r.distanceKm) || 0;
          if (r.sessionTag === 'z2') out.runningZ2Km += Number(r.distanceKm) || 0;
        }
        for (const o of (s.otherEntries || [])) {
          const mins = Math.max(0, Number(o.durationMin) || 0);
          if (!mins) continue;
          const rpe = Math.min(10, Math.max(1, Number(o.rpe) || 6));
          out.otherMinutes += mins;
          out.otherAU += Math.round(mins * rpe);
          out.otherKm += Number(o.distanceKm) || 0;
        }
      }
      out.runningKm = Math.round(out.runningKm * 10) / 10;
      out.runningZ2Km = Math.round(out.runningZ2Km * 10) / 10;
      out.otherMinutes = Math.round(out.otherMinutes);
      out.otherKm = Math.round(out.otherKm * 10) / 10;
      out.tonnageKg = Math.round(out.tonnageKg);
      return out;
    }

    const nextWeekDate = startOfWeekMonday(parseISODate(today));
    nextWeekDate.setDate(nextWeekDate.getDate() + 7);
    const current = aggregate(thisWeekStart, toISODate(nextWeekDate));
    const previous = aggregate(prevWeekStart, thisWeekStart);
    return { current, previous, thisWeekStart };
  }

  /* ---------- PR Detection & Transparent XP / Level Engine ---------- */
  function detectSessionPRs(session, allSessions = [], exercisesMap = null, bodyweightLog = []) {
    const exMap = exercisesMap || Object.fromEntries((window.TENSOR.DEFAULT_EXERCISES || []).map(e => [e.id, e]));
    const entries = session?.strengthEntries || [];
    if (!entries.length || !Array.isArray(allSessions) || !allSessions.length) return [];

    // Compute prior bests across all OTHER sessions (excluding current session ID if editing)
    const defaultBw = getLatestBodyweight(bodyweightLog, 75);
    const priorByEx = {};
    for (const s of allSessions) {
      if (session.id && s.id === session.id) continue;
      // Only compare against sessions on or before this session's date (or all other sessions if undated)
      if (session.date && s.date > session.date) continue;
      const bw = getBodyweightAtDate(bodyweightLog, s.date, defaultBw);
      for (const e of (s.strengthEntries || [])) {
        const ex = exMap[e.exerciseId];
        if (!ex || ex.gkBlock === 'mobility') continue;
        const m = computeExerciseEntryMetrics(e, ex, bw);
        if (m.effectiveSetsCount === 0) continue; // Warm-up only entries do not establish a PR baseline
        const cur = priorByEx[ex.id] || { count: 0, best1RM: 0, maxHold: 0, unassistedMaxHold: 0, maxReps: 0, unassistedMaxReps: 0, bestTimeSec: 0 };
        cur.count++;
        if (m.best1RM > cur.best1RM) cur.best1RM = m.best1RM;
        if (m.maxHold > cur.maxHold) cur.maxHold = m.maxHold;
        if (m.unassistedMaxHold > cur.unassistedMaxHold) cur.unassistedMaxHold = m.unassistedMaxHold;
        if (m.maxReps > cur.maxReps) cur.maxReps = m.maxReps;
        if (m.unassistedMaxReps > cur.unassistedMaxReps) cur.unassistedMaxReps = m.unassistedMaxReps;
        if (m.bestTimeSec > 0 && (cur.bestTimeSec === 0 || m.bestTimeSec < cur.bestTimeSec)) {
          cur.bestTimeSec = m.bestTimeSec;
        }
        priorByEx[ex.id] = cur;
      }
    }

    const sessionBw = getBodyweightAtDate(bodyweightLog, session.date || todayISO(), defaultBw);
    const prs = [];
    const seenEx = new Set();

    for (const e of entries) {
      const ex = exMap[e.exerciseId];
      if (!ex || ex.gkBlock === 'mobility' || seenEx.has(ex.id)) continue;
      seenEx.add(ex.id);
      const prior = priorByEx[ex.id];
      if (!prior || prior.count < 1) continue; // First-ever effective log establishes baseline, subsequent beats earn PR XP

      const m = computeExerciseEntryMetrics(e, ex, sessionBw);
      if (m.effectiveSetsCount === 0) continue; // Warm-up sets cannot trigger PRs
      if (ex.type === 'timed_speed') {
        if (m.bestTimeSec > 0 && prior.bestTimeSec > 0 && m.bestTimeSec < prior.bestTimeSec - 0.005) {
          prs.push({ exerciseId: ex.id, exerciseName: ex.name, discipline: ex.discipline, prevVal: prior.bestTimeSec, newVal: m.bestTimeSec, unit: 's' });
        }
      } else if (ex.type === 'isometric') {
        if (prior.unassistedMaxHold > 0) {
          if (m.unassistedMaxHold > prior.unassistedMaxHold) {
            prs.push({ exerciseId: ex.id, exerciseName: ex.name, discipline: ex.discipline, prevVal: prior.unassistedMaxHold, newVal: m.unassistedMaxHold, unit: 's' });
          }
        } else if (m.unassistedMaxHold > 0) {
          prs.push({ exerciseId: ex.id, exerciseName: ex.name, discipline: ex.discipline, prevVal: prior.maxHold, newVal: m.unassistedMaxHold, unit: 's libre' });
        } else if (m.maxHold > prior.maxHold) {
          prs.push({ exerciseId: ex.id, exerciseName: ex.name, discipline: ex.discipline, prevVal: prior.maxHold, newVal: m.maxHold, unit: 's' });
        }
      } else if (ex.type === 'bodyweight') {
        if (prior.unassistedMaxReps > 0) {
          // Assisted reps (weight < 0) can NEVER beat an unassisted bodyweight PR
          if (m.unassistedMaxReps > prior.unassistedMaxReps) {
            prs.push({ exerciseId: ex.id, exerciseName: ex.name, discipline: ex.discipline, prevVal: prior.unassistedMaxReps, newVal: m.unassistedMaxReps, unit: ' reps' });
          }
        } else if (m.unassistedMaxReps > 0) {
          prs.push({ exerciseId: ex.id, exerciseName: ex.name, discipline: ex.discipline, prevVal: prior.maxReps, newVal: m.unassistedMaxReps, unit: ' reps libres' });
        } else if (m.best1RM > prior.best1RM + 0.1) {
          prs.push({ exerciseId: ex.id, exerciseName: ex.name, discipline: ex.discipline, prevVal: prior.best1RM, newVal: m.best1RM, unit: ' kg eq.' });
        }
      } else {
        if (m.best1RM > prior.best1RM + 0.1) {
          prs.push({ exerciseId: ex.id, exerciseName: ex.name, discipline: ex.discipline, prevVal: prior.best1RM, newVal: m.best1RM, unit: ' kg' });
        }
      }
    }

    return prs;
  }

  /* ---------- Session Discipline Auto-Detection (Accessory Absorption) ---------- */
  const DISCIPLINE_ORDER = ['calisthenics', 'gym', 'goalkeeper', 'running', 'other'];
  const STRENGTH_DISCIPLINES = ['calisthenics', 'gym', 'goalkeeper'];
  const ACCESSORY_MIN_EXERCISES = 3;
  const ACCESSORY_MIN_EFFECTIVE_SETS = 8;

  function detectSessionDisciplines(session, exercisesMap = null, options = {}) {
    const exMap = exercisesMap || Object.fromEntries((window.TENSOR.DEFAULT_EXERCISES || []).map(e => [e.id, e]));
    const templateDisc = STRENGTH_DISCIPLINES.includes(options?.templateDiscipline) ? options.templateDiscipline : null;
    const entries = (session?.strengthEntries || []).filter(e => (e.sets || []).length > 0);
    const endurance = (session?.enduranceEntries || []).filter(r => (Number(r.distanceKm) || 0) > 0 || (Number(r.durationSec) || 0) > 0);
    const otherEntries = (session?.otherEntries || []).filter(o => (Number(o.durationMin) || 0) > 0);
    const hasRunning = endurance.length > 0;
    const hasOther = otherEntries.length > 0;

    const stats = {};
    for (const d of STRENGTH_DISCIPLINES) {
      stats[d] = {
        discipline: d,
        effectiveExIds: new Set(),
        rawExIds: new Set(),
        effectiveSets: 0,
        mobilitySets: 0,
        rawSets: 0,
        firstOrder: Infinity
      };
    }

    entries.forEach((e, idx) => {
      const ex = exMap[e.exerciseId];
      const disc = STRENGTH_DISCIPLINES.includes(ex?.discipline)
        ? ex.discipline
        : (STRENGTH_DISCIPLINES.includes(e.discipline) ? e.discipline : 'gym');
      const st = stats[disc];
      const sets = e.sets || [];
      if (!sets.length) return;

      st.rawExIds.add(e.exerciseId);
      st.rawSets += sets.length;
      if (idx < st.firstOrder) st.firstOrder = idx;

      if (ex?.gkBlock === 'mobility') {
        st.mobilitySets += sets.length;
        st.effectiveExIds.add(e.exerciseId);
      } else {
        let effCnt = 0;
        for (const s of sets) {
          if (!isWarmupSet(s, ex)) effCnt++;
        }
        if (effCnt > 0) {
          st.effectiveSets += effCnt;
          st.effectiveExIds.add(e.exerciseId);
        }
      }
    });

    const presentStrength = STRENGTH_DISCIPLINES.filter(d => stats[d].rawSets > 0);
    const anyEffective = presentStrength.some(d => stats[d].effectiveSets > 0);
    const anyMobility = presentStrength.some(d => stats[d].mobilitySets > 0);
    const useRawFallback = !anyEffective && !anyMobility; // 100% warm-up session

    let dominantStrength = null;
    const active = [];
    const absorbed = {};

    if (presentStrength.length === 1) {
      dominantStrength = presentStrength[0];
      active.push(dominantStrength);
    } else if (presentStrength.length >= 2) {
      const ranked = [...presentStrength].sort((a, b) => {
        const sa = stats[a];
        const sb = stats[b];
        if (!useRawFallback) {
          // Non-mobility effective sets lead dominance so light stretches never override heavy strength
          if (sb.effectiveSets !== sa.effectiveSets) return sb.effectiveSets - sa.effectiveSets;
          const tA = templateDisc === a ? 1 : 0;
          const tB = templateDisc === b ? 1 : 0;
          if (tB !== tA) return tB - tA;
          if (sb.effectiveExIds.size !== sa.effectiveExIds.size) return sb.effectiveExIds.size - sa.effectiveExIds.size;
          if (sb.mobilitySets !== sa.mobilitySets) return sb.mobilitySets - sa.mobilitySets;
        } else {
          if (sb.rawSets !== sa.rawSets) return sb.rawSets - sa.rawSets;
          const tA = templateDisc === a ? 1 : 0;
          const tB = templateDisc === b ? 1 : 0;
          if (tB !== tA) return tB - tA;
          if (sb.rawExIds.size !== sa.rawExIds.size) return sb.rawExIds.size - sa.rawExIds.size;
        }
        return sa.firstOrder - sb.firstOrder;
      });

      dominantStrength = ranked[0];
      active.push(dominantStrength);

      for (const d of ranked.slice(1)) {
        const st = stats[d];
        const exCount = useRawFallback ? st.rawExIds.size : st.effectiveExIds.size;
        const setCount = useRawFallback ? st.rawSets : (st.effectiveSets + st.mobilitySets);
        if (exCount >= ACCESSORY_MIN_EXERCISES || setCount >= ACCESSORY_MIN_EFFECTIVE_SETS) {
          active.push(d);
        } else {
          absorbed[d] = {
            exercisesCount: exCount,
            effectiveSets: setCount,
            rawExercisesCount: st.rawExIds.size,
            rawSets: st.rawSets,
            absorbedBy: dominantStrength
          };
        }
      }
    }

    if (hasRunning) active.push('running');
    if (hasOther) active.push('other');

    if (active.length === 0 && templateDisc) {
      active.push(templateDisc);
      dominantStrength = templateDisc;
    }

    // Build readable summary per discipline
    const byDiscipline = {};
    for (const d of STRENGTH_DISCIPLINES) {
      const st = stats[d];
      byDiscipline[d] = {
        exercisesCount: st.effectiveExIds.size,
        effectiveSets: st.effectiveSets + st.mobilitySets,
        nonMobEffectiveSets: st.effectiveSets,
        mobilitySets: st.mobilitySets,
        rawExercisesCount: st.rawExIds.size,
        rawSets: st.rawSets
      };
    }
    byDiscipline.running = { hasBlock: hasRunning, count: endurance.length };
    byDiscipline.other = {
      hasBlock: hasOther,
      count: otherEntries.length,
      minutes: Math.round(otherEntries.reduce((a, o) => a + (Number(o.durationMin) || 0), 0))
    };

    return {
      active,
      dominantStrength,
      absorbed,
      hasRunning,
      hasOther,
      byDiscipline,
      thresholds: { minExercises: ACCESSORY_MIN_EXERCISES, minEffectiveSets: ACCESSORY_MIN_EFFECTIVE_SETS }
    };
  }

  function calculateSessionXPBreakdown(session, exercisesMap = null, allSessions = null, bodyweightLog = []) {
    const exMap = exercisesMap || Object.fromEntries((window.TENSOR.DEFAULT_EXERCISES || []).map(e => [e.id, e]));
    const entries = (session?.strengthEntries || []).filter(e => (e.sets || []).length > 0);
    const endurance = (session?.enduranceEntries || []).filter(r => (Number(r.distanceKm) || 0) > 0 && (Number(r.durationSec) || 0) > 0);
    const otherEntries = (session?.otherEntries || []).filter(o => (Number(o.durationMin) || 0) > 0);

    if (!entries.length && !endurance.length && !otherEntries.length) {
      return { total: 0, items: [], prs: [], warmupSetsCount: 0, activeDisciplines: [], shares: { calisthenics: 0, gym: 0, running: 0, goalkeeper: 0, other: 0 }, summaryText: 'Añade ejercicios, carrera o actividad Otros para calcular XP' };
    }

    const autoDet = detectSessionDisciplines(session, exMap);
    const providedDiscs = Array.isArray(session?.disciplines)
      ? Array.from(new Set(session.disciplines.filter(d => DISCIPLINE_ORDER.includes(d))))
      : [];
    const activeDisciplines = providedDiscs.length > 0 ? providedDiscs : autoDet.active;
    const activeSet = new Set(activeDisciplines);

    const items = [];
    const rawDiscWeights = { calisthenics: 0, gym: 0, running: 0, goalkeeper: 0, other: 0 };

    let highIntensitySets = 0;
    let warmupSetsCount = 0;
    let mobSets = 0;
    let gkNonMobSets = 0;
    let plyoBlocks = 0;

    for (const e of entries) {
      const ex = exMap[e.exerciseId];
      const disc = ex?.discipline || e.discipline || 'gym';
      const allSets = e.sets || [];
      if (!allSets.length) continue;

      if (ex?.gkBlock === 'mobility') {
        const cnt = allSets.length;
        mobSets += cnt;
        rawDiscWeights[disc] = (rawDiscWeights[disc] || 0) + cnt * 2;
      } else {
        let effCnt = 0;
        for (const st of allSets) {
          if (isWarmupSet(st, ex)) warmupSetsCount++;
          else effCnt++;
        }
        if (effCnt > 0) {
          highIntensitySets += effCnt;
          if (disc === 'goalkeeper') gkNonMobSets += effCnt;
          rawDiscWeights[disc] = (rawDiscWeights[disc] || 0) + effCnt * 4;
          if (ex?.plyoContactsPerRep) {
            plyoBlocks++;
            rawDiscWeights[disc] += 6;
          }
        }
      }
    }

    // Session-RPE internal load (Foster, 2001): AU = durationMin * RPE
    let otherMinutes = 0;
    let otherAU = 0;
    for (const o of otherEntries) {
      const mins = Math.max(0, Number(o.durationMin) || 0);
      const rpe = Math.min(10, Math.max(1, Number(o.rpe) || 6));
      otherMinutes += mins;
      otherAU += Math.round(mins * rpe);
    }
    const otherXp = otherAU > 0 ? Math.min(110, Math.round(otherAU * 0.10)) : 0;

    // 100% warm-up session (only RPE <= 5 sets in Gym/Calisthenics, no Running, Goalkeeper or Otros blocks) => 0 XP
    if (highIntensitySets === 0 && mobSets === 0 && endurance.length === 0 && otherEntries.length === 0) {
      return {
        total: 0,
        items: [],
        prs: [],
        warmupSetsCount,
        activeDisciplines,
        shares: { calisthenics: 0, gym: 0, running: 0, goalkeeper: 0, other: 0 },
        summaryText: `Solo calentamiento (${warmupSetsCount} ser. RPE ≤ 5) · 0 XP (se guarda en el historial sin afectar nivel ni 1RM)`
      };
    }

    // Pure mobility/stretching goalkeeper session (moderate recovery XP, max 55 XP)
    if (highIntensitySets === 0 && endurance.length === 0 && otherEntries.length === 0 && mobSets > 0) {
      const base = 25;
      const setsXp = Math.min(30, mobSets * 2);
      const total = base + setsXp;
      items.push({ label: 'Sesión de movilidad (base)', xp: base });
      if (setsXp > 0) items.push({ label: `${mobSets} series de movilidad (+2/ser., máx 30)`, xp: setsXp });
      const warmNote = warmupSetsCount > 0 ? ` · ${warmupSetsCount} ser. calent. RPE ≤ 5 excluidas` : '';
      const shares = { calisthenics: 0, gym: 0, running: 0, goalkeeper: 0, other: 0 };
      const targets = activeDisciplines.length ? activeDisciplines : ['goalkeeper'];
      targets.forEach(d => { if (shares[d] !== undefined) shares[d] = total / targets.length; });
      return {
        total,
        items,
        prs: [],
        warmupSetsCount,
        activeDisciplines: targets,
        shares,
        summaryText: items.map(i => `${i.label}: +${i.xp}`).join(' · ') + warmNote
      };
    }

    // Pure low-load Otros session (AU < 120, e.g. light 20m walk at RPE 3) => soft recovery base +25 XP
    if (highIntensitySets === 0 && mobSets === 0 && endurance.length === 0 && otherEntries.length > 0 && otherAU < 120) {
      const base = 25;
      const total = base + otherXp;
      items.push({ label: 'Actividad suave Otros (base · AU < 120)', xp: base });
      if (otherXp > 0) items.push({ label: `Otros (${Math.round(otherMinutes)} min · ${otherAU} AU × 0.10)`, xp: otherXp });
      const warmNote = warmupSetsCount > 0 ? ` · ${warmupSetsCount} ser. calent. RPE ≤ 5 excluidas` : '';
      const shares = { calisthenics: 0, gym: 0, running: 0, goalkeeper: 0, other: 0 };
      const targets = activeDisciplines.length ? activeDisciplines : ['other'];
      targets.forEach(d => { if (shares[d] !== undefined) shares[d] = total / targets.length; });
      return {
        total,
        items,
        prs: [],
        warmupSetsCount,
        activeDisciplines: targets,
        shares,
        summaryText: items.map(i => `${i.label}: +${i.xp}`).join(' · ') + warmNote
      };
    }

    const baseXp = 50;
    items.push({ label: 'Sesión completada (base)', xp: baseXp });

    const setsXp = Math.min(90, highIntensitySets * 4);
    if (setsXp > 0) items.push({ label: `${highIntensitySets} series efectivas (+4/ser., máx 90)`, xp: setsXp });

    const mobXp = Math.min(20, mobSets * 2);
    if (mobXp > 0) items.push({ label: `${mobSets} series movilidad (+2/ser., máx 20)`, xp: mobXp });

    const plyoXp = Math.min(25, plyoBlocks * 6);
    if (plyoXp > 0) items.push({ label: `Pliometría (${plyoBlocks} bloq., máx 25)`, xp: plyoXp });

    let runXp = 0;
    for (const r of endurance) {
      const km = Number(r.distanceKm) || 0;
      const mult = r.sessionTag === 'race_test' ? 14 : (r.sessionTag === 'intervals' || r.sessionTag === 'tempo' ? 11 : 8);
      const earned = Math.min(140, Math.round(km * mult));
      runXp += earned;
      rawDiscWeights.running += earned;
    }
    if (runXp > 0) items.push({ label: `Carrera (${endurance.reduce((a, r) => a + (Number(r.distanceKm) || 0), 0).toFixed(1)} km)`, xp: runXp });

    if (otherEntries.length > 0) {
      if (otherXp > 0) items.push({ label: `Otros (${Math.round(otherMinutes)} min · ${otherAU} AU, máx 110)`, xp: otherXp });
      rawDiscWeights.other += Math.max(1, otherXp);
    }

    // Hybrid bonus strictly based on active final discipline tags (>= 2 active labels)
    let hybridXp = 0;
    const isMobilitySecondOnly = activeDisciplines.length === 2
      && activeSet.has('goalkeeper')
      && gkNonMobSets === 0
      && mobSets > 0;
    if (activeDisciplines.length >= 2) {
      if (isMobilitySecondOnly) {
        hybridXp = 10;
        items.push({ label: 'Combinada + movilidad', xp: hybridXp });
      } else {
        hybridXp = 20;
        items.push({ label: 'Sesión híbrida (≥2 etiquetas activas)', xp: hybridXp });
      }
    }

    const prs = Array.isArray(allSessions) ? detectSessionPRs(session, allSessions, exMap, bodyweightLog) : [];
    const prXp = Math.min(75, prs.length * 25);
    if (prXp > 0) {
      items.push({ label: `${prs.length} PR(s) batido(s) (+25 c/u, máx 75)`, xp: prXp });
      for (const pr of prs) {
        if (rawDiscWeights[pr.discipline] !== undefined) rawDiscWeights[pr.discipline] += 25;
      }
    }

    const total = Math.round(baseXp + setsXp + mobXp + plyoXp + runXp + otherXp + hybridXp + prXp);

    // Distribute XP strictly across activeDisciplines (absorbed accessory XP + PR XP credit the dominant active discipline)
    const absorberDisc = (autoDet.dominantStrength && activeSet.has(autoDet.dominantStrength))
      ? autoDet.dominantStrength
      : (activeDisciplines.find(d => d !== 'running' && d !== 'other') || activeDisciplines[0] || 'gym');

    const activeWeights = { calisthenics: 0, gym: 0, running: 0, goalkeeper: 0, other: 0 };
    for (const d of DISCIPLINE_ORDER) {
      const w = rawDiscWeights[d] || 0;
      if (w <= 0) continue;
      if (activeSet.has(d)) activeWeights[d] += w;
      else if (activeWeights[absorberDisc] !== undefined) activeWeights[absorberDisc] += w;
    }

    // If user manually activated a discipline without its own blocks, give it a fair base weight so it isn't 0%
    const initialSum = activeDisciplines.reduce((acc, d) => acc + (activeWeights[d] || 0), 0);
    if (initialSum > 0) {
      const manualFloor = Math.max(10, Math.round(initialSum / activeDisciplines.length));
      for (const d of activeDisciplines) {
        if ((activeWeights[d] || 0) === 0) activeWeights[d] = manualFloor;
      }
    }

    const weightSum = activeDisciplines.reduce((acc, d) => acc + (activeWeights[d] || 0), 0);
    const shares = { calisthenics: 0, gym: 0, running: 0, goalkeeper: 0, other: 0 };
    if (weightSum > 0) {
      for (const d of activeDisciplines) {
        shares[d] = (activeWeights[d] / weightSum) * total;
      }
    } else {
      const targets = activeDisciplines.length ? activeDisciplines : ['gym'];
      const fallbackShare = total / targets.length;
      targets.forEach(d => { if (shares[d] !== undefined) shares[d] = fallbackShare; });
    }

    const warmNote = warmupSetsCount > 0 ? ` · (${warmupSetsCount} ser. calent. RPE ≤ 5 excluidas)` : '';
    return {
      total,
      items,
      prs,
      warmupSetsCount,
      otherAU,
      otherMinutes: Math.round(otherMinutes),
      activeDisciplines,
      shares,
      summaryText: items.map(i => `${i.label}: +${i.xp}`).join(' · ') + warmNote
    };
  }

  function calculateSessionXP(session, exercisesMap = null, allSessions = null, bodyweightLog = []) {
    return calculateSessionXPBreakdown(session, exercisesMap, allSessions, bodyweightLog).total;
  }

  function getRankForLevel(level) {
    const lv = Math.max(1, Number(level) || 1);
    const ranks = window.TENSOR.XP_RANKS || [];
    const romans = ['I', 'II', 'III', 'IV', 'V'];
    for (const r of ranks) {
      if (lv >= r.minLevel && lv <= r.maxLevel) {
        if (r.maxLevel >= 999) {
          return { label: `${r.tier} ${lv - r.minLevel + 1}`, tier: r.tier, color: r.color };
        }
        const subIdx = lv - r.minLevel;
        const suffix = romans[subIdx] || String(subIdx + 1);
        return { label: `${r.tier} ${suffix}`, tier: r.tier, color: r.color };
      }
    }
    return { label: `Nivel ${lv}`, tier: 'Apex', color: '#38bdf8' };
  }

  function buildLevelTable(maxLevel = 30) {
    const rows = [];
    let cumulative = 0;
    for (let lv = 1; lv <= maxLevel; lv++) {
      const neededForNext = 220 + (lv - 1) * 85;
      rows.push({
        level: lv,
        rank: getRankForLevel(lv),
        cumulativeXP: cumulative,
        neededForNext
      });
      cumulative += neededForNext;
    }
    return rows;
  }

  function levelFromXP(totalXp) {
    // Clean progressive curve: XP needed for level L -> L+1 = 220 + (L-1)*85
    let level = 1;
    let remaining = Math.max(0, Math.round(totalXp));
    while (true) {
      const needed = 220 + (level - 1) * 85;
      if (remaining >= needed) {
        remaining -= needed;
        level++;
      } else {
        return {
          level,
          rank: getRankForLevel(level),
          currentLevelXP: remaining,
          nextLevelXP: needed,
          remainingToNext: needed - remaining,
          pct: Math.round((remaining / needed) * 100),
          totalXp: Math.round(totalXp)
        };
      }
    }
  }

  function computeXPProfile(sessions, skillProgress, exercisesMap = null) {
    let total = 0;
    const byDisc = { calisthenics: 0, gym: 0, running: 0, goalkeeper: 0 };
    const otherSummary = { sessionsCount: 0, totalMinutes: 0, totalHours: 0, totalAU: 0, totalXP: 0 };

    for (const s of sessions) {
      const bd = calculateSessionXPBreakdown(s, exercisesMap);
      const xp = (s.xpEarned !== undefined && s.xpEarned !== null) ? Number(s.xpEarned) : bd.total;
      total += xp;
      const bdSum = Object.values(bd.shares).reduce((a, b) => a + b, 0);
      if (bdSum > 0) {
        for (const d of Object.keys(byDisc)) {
          byDisc[d] += (bd.shares[d] / bdSum) * xp;
        }
        otherSummary.totalXP += ((bd.shares.other || 0) / bdSum) * xp;
      } else {
        const discs = s.disciplines?.length ? s.disciplines : ['gym'];
        const share = xp / discs.length;
        for (const d of discs) {
          if (byDisc[d] !== undefined) byDisc[d] += share;
          else if (d === 'other') otherSummary.totalXP += share;
        }
      }

      const validOther = (s.otherEntries || []).filter(o => (Number(o.durationMin) || 0) > 0);
      if (validOther.length > 0 || (s.disciplines || []).includes('other')) {
        otherSummary.sessionsCount++;
        for (const o of validOther) {
          const mins = Math.max(0, Number(o.durationMin) || 0);
          const rpe = Math.min(10, Math.max(1, Number(o.rpe) || 6));
          otherSummary.totalMinutes += mins;
          otherSummary.totalAU += Math.round(mins * rpe);
        }
      }
    }

    otherSummary.totalMinutes = Math.round(otherSummary.totalMinutes);
    otherSummary.totalHours = Math.round((otherSummary.totalMinutes / 60) * 10) / 10;
    otherSummary.totalXP = Math.round(otherSummary.totalXP);

    // Mastered skills XP bonus
    let skillXP = 0;
    for (const prog of Object.values(skillProgress || {})) {
      if (prog.status === 'mastered') skillXP += 120;
    }
    total += skillXP;
    byDisc.calisthenics += skillXP;

    return {
      global: levelFromXP(total),
      disciplines: {
        calisthenics: levelFromXP(byDisc.calisthenics),
        gym: levelFromXP(byDisc.gym),
        running: levelFromXP(byDisc.running),
        goalkeeper: levelFromXP(byDisc.goalkeeper)
      },
      otherSummary,
      skillXP
    };
  }

  /* ---------- Quick-Paste Mobile Notes Parser (Deterministic, 0 AI) ---------- */
  function parseQuickNotes(rawText, exercisesList, hiddenSet = null) {
    const lines = String(rawText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const parsed = [];

    for (const line of lines) {
      // Optional trailing RPE or warm-up marker: @4, @4.5, rpe 4, cal, calent, calentamiento
      let cleanLine = line;
      let parsedRpe = null;
      const rpeTagMatch = cleanLine.match(/(?:\s*@\s*|\s+rpe\s*:?\s*)(\d+(?:[.,]\d+)?)\s*$/i);
      if (rpeTagMatch) {
        const val = parseFloat(rpeTagMatch[1].replace(',', '.'));
        if (Number.isFinite(val) && val >= 1 && val <= 10) {
          parsedRpe = Math.round(val * 2) / 2;
          cleanLine = cleanLine.slice(0, rpeTagMatch.index).trim();
        }
      } else {
        const calTagMatch = cleanLine.match(/\s+(?:cal|calent|calentamiento|warmup|warm-up)\s*$/i);
        if (calTagMatch) {
          parsedRpe = 4;
          cleanLine = cleanLine.slice(0, calTagMatch.index).trim();
        }
      }

      // Optional trailing band-assistance marker: "banda 15kg", "banda -15", "asistencia 25", "goma 20kg"
      let assistWeight = null;
      const assistMatch = cleanLine.match(/\s+(?:banda|goma|asist(?:encia)?)\s*([+-]?\d+(?:[.,]\d+)?)\s*(?:kg)?\s*$/i);
      if (assistMatch) {
        const aVal = Math.abs(parseFloat(assistMatch[1].replace(',', '.')));
        if (Number.isFinite(aVal) && aVal > 0) {
          assistWeight = -aVal;
          cleanLine = cleanLine.slice(0, assistMatch.index).trim();
        }
      }

      // Pattern supports integers & decimal times: "<Exercise> <sets>x<reps|sec>[s] [+/-<weight>kg]"
      const match = cleanLine.match(/^(.+?)\s+(\d+)\s*[x×*]\s*(\d+(?:[.,]\d+)?)(s|seg)?(?:\s*([+-]?\d+(?:[.,]\d+)?)\s*(?:kg)?)?/i);
      if (!match) continue;

      const rawName = match[1].replace(/[-:•]+$/, '').trim();
      const numSets = Math.min(12, Math.max(1, parseInt(match[2], 10)));
      const numVal = parseFloat(match[3].replace(',', '.'));
      const isSec = Boolean(match[4]);
      const rawWeight = assistWeight !== null ? assistWeight : (match[5] ? parseFloat(match[5].replace(',', '.')) : 0);

      // Specificity-first fuzzy matching across FULL catalog (hidden exercises still match accurately, with slight tie-break for visible)
      const cleanForMatch = (s) => normalizeText(s).replace(/[^a-z0-9]+/g, ' ').trim();
      const norm = cleanForMatch(rawName);
      const normTokens = norm.split(' ').filter(Boolean);
      let bestEx = null;
      let bestScore = 0;

      for (const ex of exercisesList) {
        const isHidden = Boolean(hiddenSet && hiddenSet.has(ex.id));
        const visTieBreak = isHidden ? 0 : 2;
        const candidates = [ex.name, ...(ex.aliases || [])].map(cleanForMatch).filter(Boolean);
        for (const cand of candidates) {
          if (cand === norm) {
            const exactScore = 1000 + visTieBreak;
            if (exactScore > bestScore) {
              bestEx = ex;
              bestScore = exactScore;
            }
            break;
          }
          let sc = 0;
          const paddedNorm = ` ${norm} `;
          const paddedCand = ` ${cand} `;
          if (paddedNorm.includes(paddedCand)) {
            sc = 600 + cand.length * 4;
          } else if (paddedCand.includes(paddedNorm)) {
            sc = 420 + norm.length * 4 - Math.min(90, cand.length - norm.length);
          } else if (normTokens.length >= 2) {
            const candTokens = cand.split(' ').filter(Boolean);
            const matched = normTokens.filter(t => candTokens.some(ct => ct === t || (t.length >= 4 && ct.startsWith(t)))).length;
            if (matched === normTokens.length) {
              sc = 260 + matched * 45 - Math.max(0, candTokens.length - matched) * 4;
            }
          } else if (cand.includes(norm) || norm.includes(cand)) {
            sc = 120 + Math.min(cand.length, norm.length);
          }
          if (sc > 0 && sc + visTieBreak > bestScore) {
            bestScore = sc + visTieBreak;
            bestEx = ex;
          }
        }
      }

      if (!bestEx) continue;

      const finalWeight = (bestEx.type === 'weighted' && rawWeight < 0)
        ? Math.abs(rawWeight)
        : (rawWeight || 0);

      const sets = [];
      for (let i = 0; i < numSets; i++) {
        if (bestEx.type === 'timed_speed') {
          sets.push({ weight: 0, reps: 1, seconds: numVal, rpe: parsedRpe ?? 8.5 });
        } else if (bestEx.type === 'isometric' || isSec) {
          const isoWeight = (bestEx.allowAssistance && finalWeight < 0) ? finalWeight : 0;
          sets.push({ weight: isoWeight, reps: 0, seconds: Math.round(numVal), rpe: parsedRpe ?? 8 });
        } else {
          sets.push({ weight: finalWeight, reps: Math.round(numVal), seconds: 0, rpe: parsedRpe ?? 8 });
        }
      }
      parsed.push({
        exerciseId: bestEx.id,
        exerciseName: bestEx.name,
        discipline: bestEx.discipline,
        isHidden: Boolean(hiddenSet && hiddenSet.has(bestEx.id)),
        sets
      });
    }

    return parsed;
  }

  return {
    toISODate,
    todayISO,
    parseISODate,
    daysBetween,
    startOfWeekMonday,
    getWeekKey,
    formatTime,
    parseTimeToSeconds,
    formatPace,
    formatDateES,
    normalizeText,
    epley1RM,
    brzycki1RM,
    estimateSet1RM,
    formatLoadTag,
    formatSetBadgeText,
    getLatestBodyweight,
    getBodyweightAtDate,
    computeHeartRateZones,
    classifyHeartRateZone,
    isWarmupSet,
    computeExerciseEntryMetrics,
    computeLinearProjection,
    calcIsometricPrilepin,
    computeVDOT,
    predictTimeFromVDOT,
    predictTimeRiegel,
    getDanielsTrainingPaces,
    computeRunningPredictions,
    computeSeilerPolarization,
    computeWeeklyMuscleVolume,
    classifyPlyoContacts,
    computeGoalkeeperStats,
    CAPACITY_TIERS,
    getEffectiveStandardsForSex,
    computeBodyMapCapacity,
    computeStreaks,
    computeWeeklySummary,
    detectSessionPRs,
    detectSessionDisciplines,
    calculateSessionXPBreakdown,
    calculateSessionXP,
    getRankForLevel,
    buildLevelTable,
    levelFromXP,
    computeXPProfile,
    parseQuickNotes
  };
})();
