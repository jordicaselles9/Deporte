/* ==========================================================================
   TENSOR — 4 Main Desktop Screens + Day Detail Slide-Over Drawer
   ========================================================================== */

window.TENSOR = window.TENSOR || {};

window.TENSOR.Views = (function () {
  const S = window.TENSOR.Science;
  const C = window.TENSOR.Charts;
  const esc = C.escapeHTML;

  function disciplineBadges(discs) {
    return (discs || []).map(d => {
      const info = window.TENSOR.DISCIPLINES[d];
      return info ? `<span class="badge ${info.badgeClass}">${info.label}</span>` : '';
    }).join('');
  }

  function deltaBadge(curr, prev, unit = '') {
    if (prev === 0 && curr === 0) return `<span class="delta-flat">Sin cambios vs. sem. ant.</span>`;
    if (prev === 0) return `<span class="delta-up">+${curr}${unit} vs. sem. ant.</span>`;
    const diff = Math.round((curr - prev) * 10) / 10;
    if (diff > 0) return `<span class="delta-up">▲ +${diff}${unit} vs. sem. ant.</span>`;
    if (diff < 0) return `<span class="delta-down">▼ ${diff}${unit} vs. sem. ant.</span>`;
    return `<span class="delta-flat">= Igual que sem. ant.</span>`;
  }

  function getExerciseSeries(state, exerciseId) {
    const ex = state.exercises.find(e => e.id === exerciseId);
    if (!ex) return [];
    const pts = [];
    for (const s of [...state.sessions].sort((a, b) => a.date.localeCompare(b.date))) {
      const entry = (s.strengthEntries || []).find(e => e.exerciseId === exerciseId);
      if (!entry) continue;
      const bw = S.getBodyweightAtDate(state.bodyweightLog, s.date, 75);
      const m = S.computeExerciseEntryMetrics(entry, ex, bw);
      const val = ex.type === 'timed_speed'
        ? m.bestTimeSec
        : (ex.type === 'isometric' ? m.maxHold : (ex.type === 'bodyweight' ? m.maxReps : m.best1RM));
      if (val > 0) {
        pts.push({
          date: s.date,
          value: val,
          label: ex.type === 'timed_speed'
            ? `Mejor crono ${val}s`
            : (ex.type === 'isometric'
                ? `Hold máx. ${val}s`
                : (ex.type === 'bodyweight' ? `Máx. ${val} reps` : `1RM est. ${val} kg (PC ${bw}kg)`))
        });
      }
    }
    return pts;
  }

  /* ==========================================================================
     SCREEN 1: DASHBOARD (INICIO)
     ========================================================================== */
  function renderDashboard(container, state) {
    const app = window.TENSOR.App;
    const exMap = Object.fromEntries(state.exercises.map(e => [e.id, e]));
    const streaks = S.computeStreaks(state.sessions, state.settings.weeklySessionGoal || 4);
    const weekly = S.computeWeeklySummary(state.sessions, exMap, state.bodyweightLog);
    const runPred = S.computeRunningPredictions(state.sessions);
    const seiler = S.computeSeilerPolarization(state.sessions, 28);
    const xpProf = S.computeXPProfile(state.sessions, state.skillProgress, exMap);

    // Pick 2-3 active skill trees
    const activeTrees = window.TENSOR.SKILL_TREES.filter(t => (state.activeSkillIds || []).includes(t.id)).slice(0, 3);
    const treesToShow = activeTrees.length ? activeTrees : window.TENSOR.SKILL_TREES.slice(0, 3);

    // Top strength projections (pick up to 3 exercises that have >=3 logged sessions)
    const candidateIds = ['pullup_weighted', 'bench_press', 'barbell_squat', 'dip_weighted', 'deadlift', 'ohp_barbell'];
    const strengthForecasts = [];
    for (const exId of candidateIds) {
      const ex = exMap[exId];
      if (!ex) continue;
      const pts = getExerciseSeries(state, exId);
      if (pts.length >= 2) {
        const proj = S.computeLinearProjection(pts);
        strengthForecasts.push({ ex, pts, proj });
      }
      if (strengthForecasts.length >= 3) break;
    }

    const recentSessions = [...state.sessions]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Panel de Control</h1>
          <p class="page-subtitle">${S.formatDateES(S.todayISO())} · Semana del ${S.formatDateES(weekly.thisWeekStart, true)}</p>
        </div>
        <div class="header-actions">
          ${state.sessions.length === 0 ? `
            <button class="btn-secondary" id="dash-load-demo">⚡ Cargar datos de demostración (6 sem.)</button>
          ` : (state.settings.isDemoLoaded ? `
            <span class="badge badge-warn">Modo demostración activo</span>
            <button class="btn-ghost btn-sm" id="dash-clear-demo">Borrar demo y empezar de cero</button>
          ` : '')}
          <button class="btn-primary" id="dash-quick-log">+ Registrar sesión</button>
        </div>
      </div>

      <!-- Weekly KPIs -->
      <div class="grid-4" style="margin-bottom:20px">
        <div class="kpi-card">
          <div class="kpi-label">
            <span>Racha de entrenamiento</span>
            <span class="badge badge-calisthenics">Obj. ${streaks.weeklyGoal}/sem</span>
          </div>
          <div class="kpi-value mono">${streaks.dayStreak} <span style="font-size:14px;font-weight:500;color:var(--text-secondary)">sesiones seguidas</span></div>
          <div class="kpi-meta">
            <span><strong>${streaks.weekStreak}</strong> sem. cumpliendo objetivo · Esta semana: <strong class="mono">${streaks.thisWeekCount}/${streaks.weeklyGoal}</strong></span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">
            <span>Sesiones esta semana</span>
            <span class="mono" style="color:var(--accent)">+${weekly.current.xp} XP</span>
          </div>
          <div class="kpi-value mono">${weekly.current.sessionsCount}</div>
          <div class="kpi-meta">
            <span class="badge badge-calisthenics">Cal ${weekly.current.byDiscipline.calisthenics}</span>
            <span class="badge badge-gym">Gym ${weekly.current.byDiscipline.gym}</span>
            <span class="badge badge-running">Run ${weekly.current.byDiscipline.running}</span>
            <span class="badge badge-goalkeeper">Por ${weekly.current.byDiscipline.goalkeeper || 0}</span>
            ${(weekly.current.byDiscipline.other > 0 || weekly.current.otherMinutes > 0) ? `
              <span class="badge badge-other">Otros ${weekly.current.byDiscipline.other || 0}${weekly.current.otherMinutes ? ` · ${weekly.current.otherMinutes}m` : ''}</span>
            ` : ''}
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">
            <span>Volumen de fuerza (sem.)</span>
            <span class="mono">${weekly.current.effectiveSets} series</span>
          </div>
          <div class="kpi-value mono">${weekly.current.tonnageKg.toLocaleString('es-ES')} <span style="font-size:14px;font-weight:500;color:var(--text-secondary)">kg</span></div>
          <div class="kpi-meta">
            ${deltaBadge(weekly.current.tonnageKg, weekly.previous.tonnageKg, ' kg')}
            ${(weekly.current.plyoContacts > 0 || weekly.current.gkMobilitySessions > 0) ? `
              <span class="badge badge-goalkeeper mono" style="font-size:10.5px">Plio ${weekly.current.plyoContacts} cont. · Mov. ${weekly.current.gkMobilitySessions}</span>
            ` : ''}
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">
            <span>Carrera semanal</span>
            <span class="badge badge-running">Z2: ${weekly.current.runningZ2Km} km</span>
          </div>
          <div class="kpi-value mono">${weekly.current.runningKm} <span style="font-size:14px;font-weight:500;color:var(--text-secondary)">km</span></div>
          <div class="kpi-meta">
            ${seiler.empty
              ? `<span class="delta-flat">Sin datos Seiler 28d</span>`
              : `<span>Seiler 28d: <strong class="mono">${seiler.lowPct}%</strong> Z2 · <strong class="mono">${seiler.modPct + seiler.highPct}%</strong> Int.</span>`
            }
          </div>
        </div>
      </div>

      <!-- Active Calisthenics Skills -->
      <div class="card" style="margin-bottom:20px">
        <div class="card-header">
          <div>
            <h2 class="card-title"><span class="dot dot-calisthenics"></span> Habilidades de calistenia activas</h2>
            <span class="card-subtitle">Siguiente hito objetivo basado en criterios de dominio (Overcoming Gravity)</span>
          </div>
          <button class="btn-ghost btn-sm" id="dash-go-skills">Abrir árboles y mapa corporal →</button>
        </div>

        <div class="grid-3">
          ${treesToShow.map(tree => {
            const masteredCount = tree.nodes.filter(n => state.skillProgress[n.id]?.status === 'mastered').length;
            const nextNode = tree.nodes.find(n => state.skillProgress[n.id]?.status !== 'mastered') || tree.nodes[tree.nodes.length - 1];
            const pct = Math.round((masteredCount / tree.nodes.length) * 100);
            const prog = state.skillProgress[nextNode.id] || {};
            return `
              <div class="active-skill-card">
                <div class="row-between">
                  <strong style="font-size:14.5px;color:${tree.color}">${esc(tree.name)}</strong>
                  <span class="mono" style="font-size:12px;color:var(--text-secondary)">${masteredCount}/${tree.nodes.length} hitos</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${pct}%;background:${tree.color}"></div>
                </div>
                <div>
                  <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted)">Siguiente hito a desbloquear</div>
                  <div style="font-weight:600;font-size:13.5px;margin-top:2px">Nv.${nextNode.level} · ${esc(nextNode.name)}</div>
                  <div style="font-size:12px;color:var(--text-secondary);margin-top:4px">${esc(nextNode.masteryCriteria)}</div>
                </div>
                <div class="row-between" style="margin-top:auto;padding-top:6px;border-top:1px solid var(--border)">
                  <span class="mono" style="font-size:11.5px;color:var(--text-muted)">Marca: <strong style="color:var(--text-primary)">${esc(prog.bestValue || 'Sin registro')}</strong></span>
                  <div class="row" style="gap:6px">
                    <button class="btn-ghost btn-sm" data-open-skill="${tree.id}:${nextNode.id}">Detalle</button>
                    <button class="btn-secondary btn-sm" data-log-ex="${nextNode.linkedExerciseId}">+ Intentar</button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Predictions Summary + Recent Activity -->
      <div class="grid-asymmetric">
        <div class="card stack-md">
          <div class="card-header" style="margin-bottom:0">
            <div>
              <h2 class="card-title">Resumen de predicciones actuales</h2>
              <span class="card-subtitle">Modelos Riegel / VDOT (carrera) y Epley-Brzycki + regresión lineal (fuerza)</span>
            </div>
            <button class="btn-ghost btn-sm" id="dash-go-progress">Ver análisis completo →</button>
          </div>

          <!-- Running Prediction Mini-Hero -->
          <div class="prediction-hero">
            <div class="row-between wrap" style="margin-bottom:10px">
              <span class="badge badge-running">Carrera · VDOT & Riegel</span>
              ${runPred.valid
                ? `<span class="mono" style="font-size:12px;color:#c4b5fd">VDOT ${runPred.currentVdot} · ${runPred.excludedZ2Count} rodajes Z2 excluidos</span>`
                : `<span class="card-subtitle">${runPred.excludedZ2Count} rodajes Z2 excluidos</span>`
              }
            </div>
            ${runPred.valid ? `
              <div class="grid-2" style="gap:12px">
                <div>
                  <div style="font-size:11.5px;color:var(--text-muted)">Horquilla estimada 5K</div>
                  <div class="prediction-range mono" style="color:#c4b5fd">${S.formatTime(runPred.pred5k.minSec)} – ${S.formatTime(runPred.pred5k.maxSec)}</div>
                  <div class="mono" style="font-size:11.5px;color:var(--text-secondary)">${S.formatPace(runPred.pred5k.paceMin)} a ${S.formatPace(runPred.pred5k.paceMax)}</div>
                </div>
                <div>
                  <div style="font-size:11.5px;color:var(--text-muted)">Horquilla estimada 10K</div>
                  <div class="prediction-range mono" style="color:#a78bfa">${S.formatTime(runPred.pred10k.minSec)} – ${S.formatTime(runPred.pred10k.maxSec)}</div>
                  <div class="mono" style="font-size:11.5px;color:var(--text-secondary)">${S.formatPace(runPred.pred10k.paceMin)} a ${S.formatPace(runPred.pred10k.paceMax)}</div>
                </div>
              </div>
            ` : `
              <div style="font-size:12.5px;color:var(--text-secondary)">${esc(runPred.reason)}</div>
            `}
          </div>

          <!-- Strength Projection Mini-List -->
          <div class="stack-sm">
            <div class="row-between">
              <span style="font-size:12.5px;font-weight:600;color:var(--text-secondary)">Proyección de fuerza (1RM estimado → +1M / +3M)</span>
              <span class="badge badge-gym">Tendencia 4–6 sem.</span>
            </div>
            ${strengthForecasts.length === 0 ? `
              <div class="empty-state" style="padding:18px">Registra al menos 3 sesiones de un ejercicio para proyectar su 1RM.</div>
            ` : strengthForecasts.map(f => `
              <div class="session-row-card" data-open-ex="${f.ex.id}" style="padding:10px 12px">
                <div>
                  <div style="font-weight:600;font-size:13px">${esc(f.ex.name)}</div>
                  <div class="mono" style="font-size:11.5px;color:var(--text-muted)">
                    Actual: <strong style="color:var(--text-primary)">${f.pts[f.pts.length - 1].value} kg</strong>
                    ${f.proj.valid ? ` · Pendiente: <span class="${f.proj.slopePerWeek >= 0 ? 'delta-up' : 'delta-down'}">${f.proj.slopePerWeek >= 0 ? '+' : ''}${f.proj.slopePerWeek} kg/sem</span>` : ''}
                  </div>
                </div>
                <div style="text-align:right" class="mono">
                  ${f.proj.valid ? `
                    <div style="font-size:12.5px;color:#fbbf24">+1M: <strong>${f.proj.proj1m} kg</strong></div>
                    <div style="font-size:11.5px;color:var(--text-secondary)">+3M: ${f.proj.proj3m} kg</div>
                  ` : `<span style="font-size:11.5px;color:var(--text-muted)">Faltan datos</span>`}
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Recent Sessions + XP Breakdown -->
        <div class="card stack-md">
          <div class="card-header" style="margin-bottom:0">
            <div>
              <h2 class="card-title">Actividad reciente</h2>
              <span class="card-subtitle">Haz clic en una sesión para abrir el desglose del día</span>
            </div>
            <button class="btn-ghost btn-sm" id="dash-go-cal">Calendario →</button>
          </div>

          <div class="stack-sm">
            ${recentSessions.length === 0 ? `
              <div class="empty-state">
                Aún no has registrado entrenamientos.<br/>
                Pulsa <kbd class="kbd-chip">N</kbd> para registrar en menos de 20 segundos o carga los datos de ejemplo arriba.
              </div>
            ` : recentSessions.map(s => `
              <div class="session-row-card" data-open-day="${s.date}">
                <div style="min-width:0">
                  <div class="row" style="gap:6px;margin-bottom:3px">
                    ${disciplineBadges(s.disciplines)}
                    <span class="mono" style="font-size:11.5px;color:var(--text-muted)">${S.formatDateES(s.date, true)}</span>
                  </div>
                  <div style="font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.title)}</div>
                </div>
                <div style="text-align:right;flex-shrink:0">
                  <div class="mono" style="font-size:12px;color:${(s.xpEarned || 0) > 0 ? 'var(--calisthenics)' : 'var(--text-muted)'}">${(s.xpEarned || 0) > 0 ? `+${s.xpEarned} XP` : '0 XP'}</div>
                  <div style="font-size:11px;color:var(--text-muted)">
                    ${[
                      s.strengthEntries?.length ? `${s.strengthEntries.length} ej.` : '',
                      s.enduranceEntries?.length ? `${Math.round(s.enduranceEntries.reduce((a, r) => a + (Number(r.distanceKm) || 0), 0) * 10) / 10} km` : '',
                      s.otherEntries?.length ? `${Math.round(s.otherEntries.reduce((a, o) => a + (Number(o.durationMin) || 0), 0))} min` : ''
                    ].filter(Boolean).join(' · ')}
                  </div>
                </div>
              </div>
            `).join('')}
          </div>

          <div style="margin-top:auto;padding-top:12px;border-top:1px solid var(--border)">
            <div class="row-between" style="font-size:12px;margin-bottom:6px">
              <span style="color:var(--text-secondary)">Perfil Atlético · Nivel <strong>${xpProf.global.level}</strong> <span style="color:${xpProf.global.rank.color}">(${esc(xpProf.global.rank.label)})</span></span>
              <span class="mono" style="color:var(--text-muted)">${xpProf.global.totalXp.toLocaleString('es-ES')} XP totales</span>
            </div>
            <div class="row wrap" style="gap:8px;font-size:11.5px">
              <span class="badge badge-calisthenics">Calistenia Nv.${xpProf.disciplines.calisthenics.level}</span>
              <span class="badge badge-gym">Gimnasio Nv.${xpProf.disciplines.gym.level}</span>
              <span class="badge badge-running">Carrera Nv.${xpProf.disciplines.running.level}</span>
              <span class="badge badge-goalkeeper">Portero Nv.${xpProf.disciplines.goalkeeper?.level || 1}</span>
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#dash-quick-log')?.addEventListener('click', () => window.TENSOR.Modals.openQuickLog());
    container.querySelector('#dash-load-demo')?.addEventListener('click', () => app.loadDemoData());
    container.querySelector('#dash-clear-demo')?.addEventListener('click', () => app.clearAllData());
    container.querySelector('#dash-go-skills')?.addEventListener('click', () => app.navigate('skills'));
    container.querySelector('#dash-go-progress')?.addEventListener('click', () => app.navigate('progress'));
    container.querySelector('#dash-go-cal')?.addEventListener('click', () => app.navigate('calendar'));

    container.querySelectorAll('[data-open-skill]').forEach(b => {
      b.onclick = () => {
        const [treeId, nodeId] = b.dataset.openSkill.split(':');
        app.navigate('skills', { treeId, nodeId });
      };
    });
    container.querySelectorAll('[data-log-ex]').forEach(b => {
      b.onclick = () => window.TENSOR.Modals.openQuickLog({ exerciseId: b.dataset.logEx });
    });
    container.querySelectorAll('[data-open-ex]').forEach(el => {
      el.onclick = () => window.TENSOR.Modals.openExerciseDetail(el.dataset.openEx);
    });
    container.querySelectorAll('[data-open-day]').forEach(el => {
      el.onclick = () => app.openDayDrawer(el.dataset.openDay);
    });
  }

  /* ==========================================================================
     SCREEN 2: CALENDAR, ROUTINES & EXERCISE LIBRARY
     ========================================================================== */
  function renderCalendarView(container, state, uiState) {
    const app = window.TENSOR.App;
    const subTab = uiState.calSubTab || 'calendar';
    const calMode = uiState.calMode || 'month';
    const cursorDate = uiState.calCursor ? S.parseISODate(uiState.calCursor) : new Date();
    const today = S.todayISO();

    // Group sessions by ISO date
    const byDate = {};
    for (const s of state.sessions) {
      byDate[s.date] = byDate[s.date] || [];
      byDate[s.date].push(s);
    }

    function buildCalendarGridHTML() {
      const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
      const dows = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
      const cells = [];

      let periodTitle = '';
      if (calMode === 'month') {
        const y = cursorDate.getFullYear();
        const m = cursorDate.getMonth();
        periodTitle = `${monthNames[m]} ${y}`;
        const firstDay = new Date(y, m, 1, 12, 0, 0);
        const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
        const startDate = new Date(y, m, 1 - startOffset, 12, 0, 0);
        for (let i = 0; i < 42; i++) {
          const d = new Date(startDate);
          d.setDate(startDate.getDate() + i);
          cells.push({ date: d, iso: S.toISODate(d), otherMonth: d.getMonth() !== m });
        }
      } else {
        const mon = S.startOfWeekMonday(cursorDate);
        const sun = new Date(mon);
        sun.setDate(mon.getDate() + 6);
        periodTitle = `Semana del ${S.formatDateES(S.toISODate(mon), true)} al ${S.formatDateES(S.toISODate(sun), true)}`;
        for (let i = 0; i < 7; i++) {
          const d = new Date(mon);
          d.setDate(mon.getDate() + i);
          cells.push({ date: d, iso: S.toISODate(d), otherMonth: false });
        }
      }

      return `
        <div class="card stack-md">
          <div class="row-between wrap">
            <div class="row">
              <button class="btn-secondary btn-sm" id="cal-prev">←</button>
              <strong style="font-size:15px;min-width:190px;text-align:center">${periodTitle}</strong>
              <button class="btn-secondary btn-sm" id="cal-next">→</button>
              <button class="btn-ghost btn-sm" id="cal-today">Hoy</button>
            </div>

            <div class="row wrap" style="gap:14px">
              <div class="legend-ramp">
                <span class="legend-item"><span class="dot dot-calisthenics"></span> Calistenia</span>
                <span class="legend-item"><span class="dot dot-gym"></span> Gimnasio</span>
                <span class="legend-item"><span class="dot dot-running"></span> Carrera</span>
                <span class="legend-item"><span class="dot dot-goalkeeper"></span> Portero</span>
                <span class="legend-item"><span class="dot dot-other"></span> Otros</span>
              </div>
              <div class="tabs">
                <button class="tab-btn ${calMode === 'month' ? 'active' : ''}" data-cal-mode="month">Mensual</button>
                <button class="tab-btn ${calMode === 'week' ? 'active' : ''}" data-cal-mode="week">Semanal</button>
              </div>
            </div>
          </div>

          <div class="calendar-grid">
            ${dows.map(d => `<div class="calendar-dow">${d}</div>`).join('')}
            ${cells.map(c => {
              const daySessions = byDate[c.iso] || [];
              // Gather unique disciplines across all sessions of that day -> shows BOTH colors when combined!
              const dayDiscs = Array.from(new Set(daySessions.flatMap(s => s.disciplines || [])));
              const stripe = dayDiscs.length
                ? `<div class="cal-top-stripe">${dayDiscs.map(d => `<span style="background:${window.TENSOR.DISCIPLINES[d]?.color || '#64748b'}"></span>`).join('')}</div>`
                : '';

              return `
                <div class="cal-cell ${c.otherMonth ? 'other-month' : ''} ${c.iso === today ? 'today' : ''} ${calMode === 'week' ? 'week-cell' : ''}"
                     data-cal-day="${c.iso}">
                  ${stripe}
                  <div class="cal-day-num">
                    <span class="mono">${c.date.getDate()}</span>
                    ${dayDiscs.length > 1 ? `<span class="row" style="gap:3px">${dayDiscs.map(d => `<span class="dot dot-${d}"></span>`).join('')}</span>` : ''}
                  </div>
                  <div class="stack-sm" style="gap:4px">
                    ${daySessions.map(s => {
                      const cls = (s.disciplines || []).length > 1 ? 'multi' : (s.disciplines[0] || 'gym');
                      return `
                        <div class="cal-session-pill ${cls}" title="${esc(s.title)}">
                          ${(s.disciplines || []).map(d => `<span class="dot dot-${d}" style="flex-shrink:0"></span>`).join('')}
                          <span style="overflow:hidden;text-overflow:ellipsis">${esc(s.title)}</span>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    function buildTemplatesHTML() {
      const exMap = Object.fromEntries(state.exercises.map(e => [e.id, e]));
      const tplFilter = uiState.tplFilterDisc || 'all';
      const filteredTpls = state.templates.filter(t => tplFilter === 'all' || t.discipline === tplFilter);
      const gkGuide = window.TENSOR.GK_WEEKLY_GUIDE;
      const showGkGuide = tplFilter === 'all' || tplFilter === 'goalkeeper';

      return `
        <div class="stack-md">
          <div class="row-between wrap">
            <div class="tabs">
              <button class="tab-btn ${tplFilter === 'all' ? 'active' : ''}" data-tpl-filter="all">Todas (${state.templates.length})</button>
              <button class="tab-btn ${tplFilter === 'calisthenics' ? 'active' : ''}" data-tpl-filter="calisthenics">Calistenia</button>
              <button class="tab-btn ${tplFilter === 'gym' ? 'active' : ''}" data-tpl-filter="gym">Gimnasio</button>
              <button class="tab-btn ${tplFilter === 'goalkeeper' ? 'active' : ''}" data-tpl-filter="goalkeeper"><span class="dot dot-goalkeeper"></span> Portero</button>
            </div>
            <button class="btn-primary btn-sm" id="btn-new-template">+ Nueva plantilla</button>
          </div>

          ${showGkGuide && gkGuide ? `
            <!-- Compact Hybrid Weekly Microcycle Guide for Goalkeeper -->
            <div class="card stack-sm" style="border-color:var(--goalkeeper-border)">
              <div class="row-between wrap">
                <div>
                  <h3 class="card-title" style="font-size:14px"><span class="dot dot-goalkeeper"></span> Guía de Encaje Semanal · Portero + Híbrido (≥48 h descanso neural)</h3>
                  <span class="card-subtitle">${esc(gkGuide.rule)}</span>
                </div>
                <span class="badge badge-goalkeeper">0 balón · Gym / Casa / Pista</span>
              </div>
              <div class="gk-week-grid">
                ${gkGuide.days.map(d => `
                  <div class="gk-week-day ${d.isGk ? 'gk-focus' : ''}">
                    <div class="row-between">
                      <strong class="mono" style="font-size:12px">${d.day}</strong>
                      <span class="row" style="gap:3px">${d.disciplines.map(disc => `<span class="dot dot-${disc}"></span>`).join('')}</span>
                    </div>
                    <strong style="color:var(--text-primary);line-height:1.25">${esc(d.focus)}</strong>
                    <span style="color:var(--text-muted);line-height:1.35">${esc(d.note)}</span>
                  </div>
                `).join('')}
              </div>
              <div style="font-size:11px;color:var(--text-muted)"><strong>Fuente:</strong> ${esc(gkGuide.source)}</div>
            </div>
          ` : ''}

          ${filteredTpls.length === 0 ? `
            <div class="empty-state stack-sm" style="align-items:center">
              <div>Aún no has creado plantillas personalizadas${tplFilter !== 'all' ? ` de <strong>${window.TENSOR.DISCIPLINES[tplFilter]?.label || tplFilter}</strong>` : ''}.</div>
              <div style="font-size:12px;color:var(--text-muted)">Este apartado queda limpio para que construyas tus rutinas exactas desde cero.</div>
              <button class="btn-primary btn-sm" id="btn-empty-new-tpl" style="margin-top:6px">+ Crear mi primera plantilla</button>
            </div>
          ` : `
          <div class="grid-2">
            ${filteredTpls.map(tpl => {
              const disc = window.TENSOR.DISCIPLINES[tpl.discipline] || window.TENSOR.DISCIPLINES.calisthenics;
              const estPlyo = (tpl.items || []).reduce((acc, it) => {
                const ex = exMap[it.exerciseId];
                return acc + (ex?.plyoContactsPerRep ? (it.targetSets || 1) * (it.targetReps || 0) * ex.plyoContactsPerRep : 0);
              }, 0);
              return `
                <div class="card stack-sm">
                  <div class="row-between wrap">
                    <div class="row wrap" style="gap:6px">
                      <span class="badge ${disc.badgeClass}">${disc.label}</span>
                      ${tpl.gkBlock ? `<span class="badge badge-muted">${esc(window.TENSOR.GK_BLOCKS[tpl.gkBlock]?.short || tpl.gkBlock)}</span>` : ''}
                      ${estPlyo > 0 ? `<span class="badge badge-calisthenics mono">~${estPlyo} cont. plio</span>` : ''}
                      <strong style="font-size:15px">${esc(tpl.name)}</strong>
                    </div>
                    <button class="btn-ghost btn-sm" data-edit-tpl="${tpl.id}">Editar</button>
                  </div>
                  ${tpl.notes ? `<div style="font-size:12.5px;color:var(--text-secondary)">${esc(tpl.notes)}</div>` : ''}

                  ${tpl.progressionPhases ? `
                    <div class="gk-phase-box stack-sm" style="gap:5px">
                      <div><strong style="color:#93c5fd">Fase 1:</strong> ${esc(tpl.progressionPhases.phase1)}</div>
                      <div><strong style="color:#34d399">Fase 2:</strong> ${esc(tpl.progressionPhases.phase2)}</div>
                      <div style="color:#fcd34d"><strong>Cuándo pasar de fase:</strong> ${esc(tpl.progressionPhases.advanceCriteria)}</div>
                    </div>
                  ` : ''}

                  <div class="stack-sm" style="margin-top:4px">
                    ${(tpl.items || []).map(it => {
                      const ex = exMap[it.exerciseId];
                      const unitSuffix = ex?.type === 'isometric' || ex?.type === 'timed_speed' ? 's' : '';
                      return `
                        <div class="row-between" style="font-size:12.5px;padding:6px 9px;background:var(--bg-elevated);border-radius:6px;border:1px solid var(--border)">
                          <span>${esc(ex?.name || it.exerciseId)}</span>
                          <span class="mono" style="color:var(--text-secondary)">
                            ${it.targetSets}×${it.targetReps}${unitSuffix}
                            ${it.targetWeight ? (ex?.type === 'bodyweight_weighted' ? ` +${it.targetWeight}kg` : ` ${it.targetWeight}kg`) : ''}
                          </span>
                        </div>
                      `;
                    }).join('')}
                  </div>
                  ${tpl.source ? `<div style="font-size:11px;color:var(--text-muted);margin-top:2px"><strong>Base técnica:</strong> ${esc(tpl.source)}</div>` : ''}
                  <div style="margin-top:auto;padding-top:8px">
                    <button class="btn-primary btn-sm" data-run-tpl="${tpl.id}" style="width:100%">⚡ Registrar con esta plantilla</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
          `}
        </div>
      `;
    }

    function buildExercisesHTML() {
      const filterDisc = uiState.exFilterDisc || 'all';
      const filterMuscle = uiState.exFilterMuscle || 'all';
      const filterVis = uiState.exFilterVis || 'all'; // 'active' | 'hidden' | 'all'
      const searchQ = S.normalizeText(uiState.exSearch || '');
      const musclesList = Object.values(window.TENSOR.MUSCLE_GROUPS);
      const hiddenSet = new Set(state.hiddenExerciseIds || []);

      // Compute stats per exercise
      const statsMap = {};
      const defaultBw = S.getLatestBodyweight(state.bodyweightLog, 75);
      for (const s of state.sessions) {
        const bw = S.getBodyweightAtDate(state.bodyweightLog, s.date, defaultBw);
        for (const e of (s.strengthEntries || [])) {
          const ex = state.exercises.find(x => x.id === e.exerciseId);
          if (!ex) continue;
          const m = S.computeExerciseEntryMetrics(e, ex, bw);
          const cur = statsMap[ex.id] || { count: 0, lastDate: '', pr1RM: 0, prHold: 0, prUnassistedHold: 0, prReps: 0, prUnassistedReps: 0, prWeight: -Infinity, hasWeight: false, prBestTime: 0, prPlyo: 0 };
          cur.count++;
          if (s.date > cur.lastDate) cur.lastDate = s.date;
          if (m.best1RM > cur.pr1RM) cur.pr1RM = m.best1RM;
          if (m.maxHold > cur.prHold) cur.prHold = m.maxHold;
          if ((m.unassistedMaxHold || 0) > cur.prUnassistedHold) cur.prUnassistedHold = m.unassistedMaxHold;
          if (m.maxReps > cur.prReps) cur.prReps = m.maxReps;
          if ((m.unassistedMaxReps || 0) > cur.prUnassistedReps) cur.prUnassistedReps = m.unassistedMaxReps;
          if (m.hasEffectiveWeight && m.maxWeight > cur.prWeight) {
            cur.prWeight = m.maxWeight;
            cur.hasWeight = true;
          }
          if (m.plyoContacts > cur.prPlyo) cur.prPlyo = m.plyoContacts;
          if (m.bestTimeSec > 0 && (cur.prBestTime === 0 || m.bestTimeSec < cur.prBestTime)) cur.prBestTime = m.bestTimeSec;
          statsMap[ex.id] = cur;
        }
      }

      const discScope = state.exercises.filter(ex => filterDisc === 'all' || ex.discipline === filterDisc);
      const activeInScope = discScope.filter(ex => !hiddenSet.has(ex.id)).length;
      const hiddenInScope = discScope.length - activeInScope;

      const filtered = discScope.filter(ex => {
        const isHid = hiddenSet.has(ex.id);
        if (filterVis === 'active' && isHid) return false;
        if (filterVis === 'hidden' && !isHid) return false;
        if (filterMuscle !== 'all') {
          const targets = [...(ex.primaryMuscles || []), ...(ex.secondaryMuscles || [])];
          if (!targets.includes(filterMuscle)) return false;
        }
        if (searchQ && !S.normalizeText(ex.name + ' ' + ex.pattern + ' ' + (ex.gkBlock || '') + ' ' + (ex.aliases || []).join(' ')).includes(searchQ)) return false;
        return true;
      }).sort((a, b) => {
        // Show Visible exercises first, then primary muscle, then most trained
        const aHid = hiddenSet.has(a.id) ? 1 : 0;
        const bHid = hiddenSet.has(b.id) ? 1 : 0;
        if (aHid !== bHid) return aHid - bHid;
        if (filterMuscle !== 'all') {
          const aPrim = (a.primaryMuscles || []).includes(filterMuscle) ? 1 : 0;
          const bPrim = (b.primaryMuscles || []).includes(filterMuscle) ? 1 : 0;
          if (aPrim !== bPrim) return bPrim - aPrim;
        }
        return (statsMap[b.id]?.count || 0) - (statsMap[a.id]?.count || 0);
      });

      const scopeLabel = filterDisc === 'all' ? 'catálogo completo' : (window.TENSOR.DISCIPLINES[filterDisc]?.label || filterDisc);

      return `
        <div class="card stack-md">
          <div class="row-between wrap" style="gap:10px">
            <div class="row wrap" style="flex:1;min-width:260px;gap:8px">
              <input type="text" id="ex-lib-search" value="${esc(uiState.exSearch || '')}" placeholder="Filtrar ejercicio, agarre o patrón…" style="max-width:230px"/>
              <div class="tabs">
                <button class="tab-btn ${filterDisc === 'all' ? 'active' : ''}" data-ex-filter="all">Todos (${state.exercises.length})</button>
                <button class="tab-btn ${filterDisc === 'calisthenics' ? 'active' : ''}" data-ex-filter="calisthenics">Calistenia</button>
                <button class="tab-btn ${filterDisc === 'gym' ? 'active' : ''}" data-ex-filter="gym">Gimnasio</button>
                <button class="tab-btn ${filterDisc === 'goalkeeper' ? 'active' : ''}" data-ex-filter="goalkeeper"><span class="dot dot-goalkeeper"></span> Portero</button>
              </div>
              <select id="ex-muscle-filter" style="width:200px">
                <option value="all" ${filterMuscle === 'all' ? 'selected' : ''}>Todos los músculos</option>
                ${musclesList.map(m => `<option value="${m.id}" ${filterMuscle === m.id ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
              </select>
            </div>
            <button class="btn-secondary btn-sm" id="btn-new-exercise">+ Nuevo ejercicio</button>
          </div>

          <!-- Visibility Filter + Quick Bulk Controls -->
          <div class="row-between wrap" style="background:var(--bg-input);padding:9px 12px;border-radius:var(--radius-md);border:1px solid var(--border);gap:8px">
            <div class="row wrap" style="gap:10px">
              <div class="tabs">
                <button class="tab-btn ${filterVis === 'active' ? 'active' : ''}" data-ex-vis="active">Activos (${activeInScope})</button>
                <button class="tab-btn ${filterVis === 'hidden' ? 'active' : ''}" data-ex-vis="hidden">Ocultos (${hiddenInScope})</button>
                <button class="tab-btn ${filterVis === 'all' ? 'active' : ''}" data-ex-vis="all">Todos (${discScope.length})</button>
              </div>
              <span style="font-size:12px;color:var(--text-muted)">
                Solo los <strong>Activos</strong> aparecen en el Registro Rápido (<kbd class="kbd-chip">N</kbd>) y en Plantillas.
              </span>
            </div>
            <div class="row wrap" style="gap:6px">
              <button class="btn-ghost btn-sm" id="btn-vis-hide-all" title="Ocultar todos los ejercicios de ${esc(scopeLabel)}">Ocultar todos</button>
              <button class="btn-ghost btn-sm" id="btn-vis-show-all" title="Activar todos los ejercicios de ${esc(scopeLabel)}">Mostrar todos</button>
              <button class="btn-secondary btn-sm" id="btn-vis-restore" title="Restaurar los básicos por defecto (conserva visibles los que tengan historial)">Restaurar</button>
            </div>
          </div>

          ${filtered.length === 0 ? `
            <div class="empty-state">No hay ejercicios que coincidan con los filtros actuales.</div>
          ` : `
          <div class="table-scroll-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Visibilidad</th>
                <th>Ejercicio</th>
                <th>Disciplina</th>
                <th>Músculo primario / Patrón</th>
                <th>Marca Personal (PR)</th>
                <th>Sesiones</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(ex => {
                const isHid = hiddenSet.has(ex.id);
                const st = statsMap[ex.id];
                const disc = window.TENSOR.DISCIPLINES[ex.discipline] || window.TENSOR.DISCIPLINES.gym;
                const primLabels = (ex.primaryMuscles || []).map(m => window.TENSOR.MUSCLE_GROUPS[m]?.label || m).join(', ');
                let prTxt = '—';
                if (st) {
                  if (ex.type === 'timed_speed') prTxt = st.prBestTime ? `${st.prBestTime}s (mejor)` : '—';
                  else if (ex.type === 'isometric') {
                    const bestH = st.prUnassistedHold > 0 ? st.prUnassistedHold : st.prHold;
                    const bandSuffix = (st.prUnassistedHold === 0 && st.hasWeight && st.prWeight < 0) ? ` (Banda ${st.prWeight} kg)` : '';
                    prTxt = bestH ? `${bestH}s máx.${bandSuffix}` : '—';
                  } else if (ex.plyoContactsPerRep) prTxt = st.prReps ? `${st.prReps} reps (${st.prPlyo} cont.)` : '—';
                  else if (ex.type === 'bodyweight') {
                    const bestR = st.prUnassistedReps > 0 ? st.prUnassistedReps : st.prReps;
                    const bandSuffix = (st.prUnassistedReps === 0 && st.hasWeight && st.prWeight < 0) ? ` (Banda ${st.prWeight} kg)` : '';
                    prTxt = bestR ? `${bestR} reps${bandSuffix}` : '—';
                  } else {
                    const wtSuffix = (ex.type === 'bodyweight_weighted' && st.hasWeight && st.prWeight !== 0)
                      ? ` (${S.formatLoadTag(st.prWeight, ex)})`
                      : '';
                    prTxt = st.pr1RM ? `1RM ${st.pr1RM} kg${wtSuffix}` : '—';
                  }
                }
                return `
                  <tr class="${isHid ? 'ex-row-hidden' : ''}" style="cursor:pointer" data-open-ex="${ex.id}">
                    <td class="vis-cell">
                      <button type="button" class="vis-toggle-btn ${isHid ? 'is-hidden' : ''}" data-toggle-vis="${ex.id}" title="${isHid ? 'Activar para mostrarlo en Registro Rápido y Plantillas' : 'Ocultar de los selectores (conserva historial y Mapa Corporal)'}">
                        ${isHid ? '◌ Oculto' : '👁 Visible'}
                      </button>
                    </td>
                    <td><strong>${esc(ex.name)}</strong></td>
                    <td>
                      <span class="badge ${disc.badgeClass}">${disc.label}</span>
                      ${ex.gkBlock ? `<span class="badge badge-muted" style="margin-left:4px;font-size:10.5px">${esc(window.TENSOR.GK_BLOCKS[ex.gkBlock]?.short || ex.gkBlock)}</span>` : ''}
                    </td>
                    <td>
                      <div style="font-size:12.5px;color:var(--text-primary)">${esc(primLabels || '—')}</div>
                      <div style="font-size:11.5px;color:var(--text-muted)">${esc(ex.pattern)}</div>
                    </td>
                    <td class="mono"><strong>${prTxt}</strong></td>
                    <td class="mono">${st ? st.count : 0}</td>
                    <td style="text-align:right"><button class="btn-ghost btn-sm">Ficha →</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
          </div>
          `}
        </div>
      `;
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Calendario y Rutinas</h1>
          <p class="page-subtitle">Historial por disciplina (días combinados multicolor), plantillas rápidas y fichas técnicas con PR</p>
        </div>
        <div class="header-actions">
          <div class="tabs">
            <button class="tab-btn ${subTab === 'calendar' ? 'active' : ''}" data-cal-sub="calendar">Calendario</button>
            <button class="tab-btn ${subTab === 'templates' ? 'active' : ''}" data-cal-sub="templates">Plantillas (${state.templates.length})</button>
            <button class="tab-btn ${subTab === 'exercises' ? 'active' : ''}" data-cal-sub="exercises">Fichas por Ejercicio</button>
          </div>
          <button class="btn-primary" id="cal-quick-log">+ Registrar</button>
        </div>
      </div>

      ${subTab === 'calendar' ? buildCalendarGridHTML() : (subTab === 'templates' ? buildTemplatesHTML() : buildExercisesHTML())}
    `;

    // Wire events
    container.querySelector('#cal-quick-log').onclick = () => window.TENSOR.Modals.openQuickLog();
    container.querySelectorAll('[data-cal-sub]').forEach(b => {
      b.onclick = () => { uiState.calSubTab = b.dataset.calSub; app.render(); };
    });

    // Calendar navigation
    container.querySelector('#cal-prev')?.addEventListener('click', () => {
      const d = new Date(cursorDate);
      if (calMode === 'month') d.setMonth(d.getMonth() - 1);
      else d.setDate(d.getDate() - 7);
      uiState.calCursor = S.toISODate(d);
      app.render();
    });
    container.querySelector('#cal-next')?.addEventListener('click', () => {
      const d = new Date(cursorDate);
      if (calMode === 'month') d.setMonth(d.getMonth() + 1);
      else d.setDate(d.getDate() + 7);
      uiState.calCursor = S.toISODate(d);
      app.render();
    });
    container.querySelector('#cal-today')?.addEventListener('click', () => {
      uiState.calCursor = S.todayISO();
      app.render();
    });
    container.querySelectorAll('[data-cal-mode]').forEach(b => {
      b.onclick = () => { uiState.calMode = b.dataset.calMode; app.render(); };
    });
    container.querySelectorAll('[data-cal-day]').forEach(el => {
      el.onclick = () => app.openDayDrawer(el.dataset.calDay);
    });

    // Templates
    container.querySelectorAll('[data-tpl-filter]').forEach(b => {
      b.onclick = () => { uiState.tplFilterDisc = b.dataset.tplFilter; app.render(); };
    });
    container.querySelector('#btn-new-template')?.addEventListener('click', () => window.TENSOR.Modals.openTemplateEditor());
    container.querySelector('#btn-empty-new-tpl')?.addEventListener('click', () => window.TENSOR.Modals.openTemplateEditor());
    container.querySelectorAll('[data-edit-tpl]').forEach(b => {
      b.onclick = () => window.TENSOR.Modals.openTemplateEditor(b.dataset.editTpl);
    });
    container.querySelectorAll('[data-run-tpl]').forEach(b => {
      b.onclick = () => window.TENSOR.Modals.openQuickLog({ templateId: b.dataset.runTpl });
    });

    // Exercise Library
    const searchEl = container.querySelector('#ex-lib-search');
    if (searchEl) {
      searchEl.oninput = () => {
        uiState.exSearch = searchEl.value;
        app.render();
        const nextIn = document.getElementById('ex-lib-search');
        if (nextIn) { nextIn.focus(); nextIn.setSelectionRange(nextIn.value.length, nextIn.value.length); }
      };
    }
    container.querySelectorAll('[data-ex-filter]').forEach(b => {
      b.onclick = () => { uiState.exFilterDisc = b.dataset.exFilter; app.render(); };
    });
    container.querySelector('#ex-muscle-filter')?.addEventListener('change', (ev) => {
      uiState.exFilterMuscle = ev.target.value;
      app.render();
    });
    container.querySelectorAll('[data-ex-vis]').forEach(b => {
      b.onclick = () => { uiState.exFilterVis = b.dataset.exVis; app.render(); };
    });
    container.querySelectorAll('[data-toggle-vis]').forEach(btn => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        app.toggleExerciseVisibility(btn.dataset.toggleVis);
      };
    });
    container.querySelector('#btn-vis-hide-all')?.addEventListener('click', () => app.setBulkExerciseVisibility(uiState.exFilterDisc || 'all', true));
    container.querySelector('#btn-vis-show-all')?.addEventListener('click', () => app.setBulkExerciseVisibility(uiState.exFilterDisc || 'all', false));
    container.querySelector('#btn-vis-restore')?.addEventListener('click', () => app.restoreDefaultVisibility(uiState.exFilterDisc || 'all'));
    container.querySelector('#btn-new-exercise')?.addEventListener('click', () => window.TENSOR.Modals.openNewExerciseModal());
    container.querySelectorAll('[data-open-ex]').forEach(el => {
      el.onclick = () => window.TENSOR.Modals.openExerciseDetail(el.dataset.openEx);
    });
  }

  /* ==========================================================================
     SCREEN 3: CALISTHENICS SKILL TREES & INTERACTIVE MALE BODY MAP
     ========================================================================== */
  function renderSkillsView(container, state, uiState) {
    const app = window.TENSOR.App;
    const exMap = Object.fromEntries(state.exercises.map(e => [e.id, e]));
    const runPred = S.computeRunningPredictions(state.sessions);
    const bodyCap = S.computeBodyMapCapacity(state.sessions, exMap, state.bodyweightLog, state.skillProgress, runPred, state.profile);
    const bodyRefBw = S.getLatestBodyweight(state.bodyweightLog, 75);
    const bodySexLabel = state.profile?.sex === 'female' ? 'Femenino' : 'Masculino';

    const treeId = uiState.selectedTreeId || window.TENSOR.SKILL_TREES[0].id;
    const tree = window.TENSOR.SKILL_TREES.find(t => t.id === treeId) || window.TENSOR.SKILL_TREES[0];
    const defaultNode = tree.nodes.find(n => state.skillProgress[n.id]?.status !== 'mastered') || tree.nodes[tree.nodes.length - 1];
    const nodeId = (uiState.selectedNodeId && tree.nodes.some(n => n.id === uiState.selectedNodeId))
      ? uiState.selectedNodeId
      : defaultNode.id;
    const node = tree.nodes.find(n => n.id === nodeId) || tree.nodes[0];
    const nodeIdx = tree.nodes.findIndex(n => n.id === node.id);
    const nodeStatus = C.getNodeEffectiveStatus(tree, nodeIdx, state.skillProgress);
    const nodeProg = state.skillProgress[node.id] || {};
    const isPinnedActive = (state.activeSkillIds || []).includes(tree.id);

    const prilepinMax = uiState.prilepinMax || Math.max(8, Math.round((node.targetValue || 15) * 0.8));
    const prilepin = node.isometric ? S.calcIsometricPrilepin(prilepinMax) : null;

    const selectedMuscleId = uiState.selectedMuscleId || 'lats';
    const selMuscle = bodyCap[selectedMuscleId] || Object.values(bodyCap)[0];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Habilidades y Mapa Corporal</h1>
          <p class="page-subtitle">Progresiones de calistenia sin plazos arbitrarios (Overcoming Gravity) + capacidad muscular real calibrada</p>
        </div>
        <div class="header-actions">
          <div class="tabs">
            ${window.TENSOR.SKILL_TREES.map(t => `
              <button class="tab-btn ${t.id === tree.id ? 'active' : ''}" data-pick-tree="${t.id}">
                <span class="dot" style="background:${t.color}"></span> ${esc(t.shortName)}
              </button>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="grid-skills">
        <!-- LEFT: SKILL TREE + NODE TECHNICAL INSPECTOR -->
        <div class="stack-md">
          <div class="card stack-md">
            <div class="row-between wrap">
              <div>
                <h2 class="card-title" style="color:${tree.color}">${esc(tree.name)}</h2>
                <span class="card-subtitle">${esc(tree.category)} · Haz clic en un nodo para inspeccionarlo</span>
              </div>
              <button class="btn-secondary btn-sm" id="btn-toggle-pin-skill">
                ${isPinnedActive ? '★ Fijada en Inicio' : '☆ Fijar en Inicio'}
              </button>
            </div>

            ${C.renderSkillTreeGraph(tree, state.skillProgress, node.id)}

            <!-- Selected Node Inspector -->
            <div style="background:var(--bg-elevated);border:1px solid var(--border-strong);border-radius:var(--radius-md);padding:16px" class="stack-sm">
              <div class="row-between wrap">
                <div>
                  <span class="badge ${nodeStatus === 'mastered' ? 'badge-calisthenics' : (nodeStatus === 'in_progress' ? 'badge-running' : 'badge-muted')}">
                    Nivel ${node.level} · ${nodeStatus === 'mastered' ? 'Dominado ✓' : (nodeStatus === 'in_progress' ? 'Hito activo' : 'Pendiente de desbloqueo')}
                  </span>
                  <h3 style="margin:6px 0 2px;font-size:16px">${esc(node.name)}</h3>
                  <div style="font-size:12.5px;color:var(--text-secondary)">${esc(node.description)}</div>
                </div>
              </div>

              <div class="grid-2" style="gap:12px;margin-top:6px">
                <div style="background:var(--bg-input);padding:10px 12px;border-radius:8px;border:1px solid var(--border)">
                  <div style="font-size:11.5px;font-weight:700;color:#34d399;margin-bottom:6px">✓ CLAVES TÉCNICAS</div>
                  <ul style="margin:0;padding-left:16px;font-size:12.5px;color:var(--text-secondary)" class="stack-sm">
                    ${node.cues.map(c => `<li>${esc(c)}</li>`).join('')}
                  </ul>
                </div>
                <div style="background:var(--bg-input);padding:10px 12px;border-radius:8px;border:1px solid var(--border)">
                  <div style="font-size:11.5px;font-weight:700;color:#f87171;margin-bottom:6px">✕ ERRORES A EVITAR</div>
                  <ul style="margin:0;padding-left:16px;font-size:12.5px;color:var(--text-secondary)" class="stack-sm">
                    ${node.errors.map(e => `<li>${esc(e)}</li>`).join('')}
                  </ul>
                </div>
              </div>

              <!-- Mastery Criterion & Unlock Controls -->
              <div style="background:rgba(16,185,129,0.08);border:1px solid var(--calisthenics-border);border-radius:8px;padding:12px">
                <div style="font-size:11.5px;font-weight:700;color:#34d399;text-transform:uppercase;letter-spacing:0.05em">Criterio objetivo de dominio (sin plazos en días)</div>
                <div style="font-size:13.5px;font-weight:600;margin-top:3px">${esc(node.masteryCriteria)}</div>
                <div class="row wrap" style="margin-top:10px">
                  <input type="text" id="node-best-input" value="${esc(nodeProg.bestValue || '')}" placeholder="Tu mejor marca actual (ej. 4×14s)" style="max-width:230px"/>
                  <button class="btn-secondary btn-sm" id="btn-save-node-mark">Guardar marca</button>
                  <button class="${nodeStatus === 'mastered' ? 'btn-ghost' : 'btn-primary'} btn-sm" id="btn-toggle-mastery">
                    ${nodeStatus === 'mastered' ? 'Desmarcar dominio' : '✓ Cumplido · Desbloquear siguiente'}
                  </button>
                  <button class="btn-ghost btn-sm" id="btn-log-node-ex">+ Registrar sesión</button>
                </div>
              </div>

              ${node.isometric && prilepin ? `
                <!-- Prilepin Isometric Calculator (Overcoming Gravity) -->
                <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:8px;padding:12px" class="stack-sm">
                  <div class="row-between wrap">
                    <strong style="font-size:12.5px;color:#7dd3fc">Calculadora Prilepin Isométrica (Steven Low)</strong>
                    <div class="row" style="gap:6px">
                      <span style="font-size:12px;color:var(--text-secondary)">Tu máximo hold (seg):</span>
                      <input type="number" inputmode="numeric" id="prilepin-max-in" min="2" max="120" value="${prilepinMax}" class="mono" style="width:74px;padding:4px 8px"/>
                    </div>
                  </div>
                  <div class="grid-3" style="gap:8px;text-align:center">
                    <div style="background:var(--bg-elevated);padding:8px;border-radius:6px;border:1px solid var(--border)">
                      <div style="font-size:11px;color:var(--text-muted)">Dosificación hoy (~70 %)</div>
                      <div class="mono" style="font-size:15px;font-weight:700;color:#34d399">${prilepin.recommendedSets} × ${prilepin.targetHold}s</div>
                    </div>
                    <div style="background:var(--bg-elevated);padding:8px;border-radius:6px;border:1px solid var(--border)">
                      <div style="font-size:11px;color:var(--text-muted)">Volumen isométrico</div>
                      <div class="mono" style="font-size:15px;font-weight:700">${prilepin.totalVolumeSec}s <span style="font-size:11px;color:var(--text-muted)">(${prilepin.volumeRange[0]}–${prilepin.volumeRange[1]}s)</span></div>
                    </div>
                    <div style="background:var(--bg-elevated);padding:8px;border-radius:6px;border:1px solid var(--border)">
                      <div style="font-size:11px;color:var(--text-muted)">Descanso óptimo</div>
                      <div class="mono" style="font-size:15px;font-weight:700">${prilepin.restMin}</div>
                    </div>
                  </div>
                  <div style="font-size:11.5px;color:var(--text-secondary)">${esc(prilepin.phaseNote)}</div>
                </div>
              ` : ''}

              <div class="source-box" style="margin-top:4px">
                <strong>Base técnica / Fuente:</strong> ${esc(node.source)}
              </div>
            </div>
          </div>
        </div>

        <!-- RIGHT: INTERACTIVE BODY MAP + MUSCLE EVIDENCE PANEL -->
        <div class="card stack-md">
          <div class="row-between wrap" style="gap:8px">
            <div>
              <h2 class="card-title">Mapa Corporal Interactivo (Fuerza y Capacidad Real)</h2>
              <span class="card-subtitle">Pasa el ratón por cualquier grupo muscular o haz clic para fijar las marcas que respaldan ese nivel</span>
            </div>
            <span class="badge badge-muted mono" title="Calibrado según tu Perfil Atlético (sexo biológico y peso corporal histórico)">Baremo: ${bodySexLabel} · PC ${bodyRefBw} kg</span>
          </div>

          <!-- Capacity Tier Legend -->
          <div class="legend-ramp">
            ${S.CAPACITY_TIERS.map(t => `
              <span class="legend-item">
                <span class="legend-swatch" style="background:${t.color}"></span>
                <span>${t.label}</span>
              </span>
            `).join('')}
          </div>

          ${window.TENSOR.BodyMapSVG.render(bodyCap, selectedMuscleId)}

          <!-- Selected Muscle Detailed Evidence Card -->
          <div style="background:var(--bg-elevated);border:1px solid var(--border-strong);border-radius:var(--radius-md);padding:14px 16px" class="stack-sm">
            <div class="row-between wrap">
              <div class="row">
                <span class="legend-swatch" style="width:14px;height:14px;background:${selMuscle.color}"></span>
                <strong style="font-size:15px">${esc(selMuscle.label)}</strong>
              </div>
              <div class="row" style="gap:6px">
                <span class="badge" style="border-color:${selMuscle.color};color:var(--text-primary)">${esc(selMuscle.tierLabel)} (${selMuscle.score}/100)</span>
                <span class="badge badge-muted mono">${selMuscle.weeklySets} / ${selMuscle.mavMin}–${selMuscle.mavMax} ser. sem.</span>
              </div>
            </div>

            ${selMuscle.evidence.length === 0 ? `
              <div style="font-size:12.5px;color:var(--text-secondary)">Sin registros suficientes para este grupo muscular todavía. Registra ejercicios asociados para calibrarlo.</div>
            ` : `
              <div class="stack-sm" style="margin-top:4px">
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted)">Evidencia registrada que respalda este nivel</div>
                ${selMuscle.evidence.map(ev => `
                  <div class="row-between" style="font-size:12.5px;padding:6px 9px;background:var(--bg-input);border-radius:6px;border:1px solid var(--border)">
                    <div>
                      <strong>${esc(ev.label)}</strong>
                      <span class="badge badge-muted" style="margin-left:6px;font-size:10px">${ev.role}</span>
                    </div>
                    <span class="mono" style="color:var(--text-secondary);font-size:12px">${esc(ev.detail)}</span>
                  </div>
                `).join('')}
              </div>
            `}

            <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px">
              Volumen semanal fuerza/hipertrofia (Schoenfeld/Helms): <strong style="color:var(--text-primary)">${selMuscle.weeklySets} series efectivas</strong> · Estado: ${esc(selMuscle.volumeStatusLabel)}.
            </div>
            ${selMuscle.mobilitySets7d > 0 ? `
              <div class="row-between wrap" style="padding:7px 10px;background:rgba(59,130,246,0.1);border:1px solid var(--goalkeeper-border);border-radius:7px;font-size:12px">
                <span style="color:#93c5fd"><strong>Movilidad / Prevención (7d):</strong> ✓ ${selMuscle.mobilitySets7d} series</span>
                <span style="color:var(--text-secondary);font-size:11.5px">${esc((selMuscle.mobilityNames7d || []).slice(0, 3).join(' · '))}</span>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;

    // Wire Skill Tree Events
    container.querySelectorAll('[data-pick-tree]').forEach(b => {
      b.onclick = () => {
        uiState.selectedTreeId = b.dataset.pickTree;
        uiState.selectedNodeId = null;
        uiState.prilepinMax = null;
        app.render();
      };
    });

    container.querySelectorAll('[data-skill-node]').forEach(el => {
      el.onclick = () => {
        uiState.selectedNodeId = el.dataset.skillNode;
        uiState.prilepinMax = null;
        app.render();
      };
    });

    container.querySelector('#btn-toggle-pin-skill')?.addEventListener('click', () => app.toggleActiveSkill(tree.id));
    container.querySelector('#btn-save-node-mark')?.addEventListener('click', () => {
      const val = container.querySelector('#node-best-input').value.trim();
      app.updateSkillNode(node.id, { bestValue: val });
    });
    container.querySelector('#btn-toggle-mastery')?.addEventListener('click', () => {
      const val = container.querySelector('#node-best-input').value.trim();
      const nextStatus = nodeStatus === 'mastered' ? 'in_progress' : 'mastered';
      app.updateSkillNode(node.id, {
        status: nextStatus,
        bestValue: val || nodeProg.bestValue || '',
        masteredDate: nextStatus === 'mastered' ? S.todayISO() : null
      }, tree, node);
    });
    container.querySelector('#btn-log-node-ex')?.addEventListener('click', () => {
      window.TENSOR.Modals.openQuickLog({ exerciseId: node.linkedExerciseId });
    });

    const priIn = container.querySelector('#prilepin-max-in');
    if (priIn) {
      priIn.onchange = () => {
        uiState.prilepinMax = Math.max(2, parseInt(priIn.value, 10) || 10);
        app.render();
      };
    }

    // Wire Interactive Body Map hover + click
    const tooltip = document.getElementById('floating-tooltip');
    container.querySelectorAll('[data-muscle]').forEach(el => {
      const mId = el.dataset.muscle;
      el.addEventListener('mouseenter', (ev) => {
        const m = bodyCap[mId];
        if (!m) return;
        // Highlight paired muscle on both front/back
        container.querySelectorAll(`[data-muscle="${mId}"]`).forEach(p => p.classList.add('active-muscle'));
        tooltip.innerHTML = `
          <div class="row-between" style="margin-bottom:4px">
            <strong>${esc(m.label)}</strong>
            <span class="badge" style="border-color:${m.color};color:#fff;font-size:10.5px">${esc(m.tierLabel)}</span>
          </div>
          <div style="font-size:11.5px;color:var(--text-secondary);margin-bottom:6px">
            Capacidad: <strong class="mono">${m.score}/100</strong> · Fuerza 7d: <strong class="mono">${m.weeklySets} ser.</strong> (${esc(m.volumeStatusLabel)})
            ${m.mobilitySets7d > 0 ? `<br/><span style="color:#60a5fa">Movilidad 7d: ✓ ${m.mobilitySets7d} ser. (no infla fuerza)</span>` : ''}
          </div>
          ${m.evidence.length ? m.evidence.slice(0, 3).map(e => `
            <div style="font-size:11.5px;color:var(--text-primary);margin-top:3px">• ${esc(e.label)}: <span class="mono" style="color:#94a3b8">${esc(e.detail)}</span></div>
          `).join('') : '<div style="font-size:11.5px;color:var(--text-muted)">Sin marcas registradas todavía.</div>'}
        `;
        tooltip.classList.remove('hidden');
        positionTooltip(ev, tooltip);
      });
      el.addEventListener('mousemove', (ev) => positionTooltip(ev, tooltip));
      el.addEventListener('mouseleave', () => {
        container.querySelectorAll(`[data-muscle="${mId}"]`).forEach(p => {
          if (mId !== selectedMuscleId) p.classList.remove('active-muscle');
        });
        tooltip.classList.add('hidden');
      });
      el.addEventListener('click', () => {
        tooltip.classList.add('hidden');
        uiState.selectedMuscleId = mId;
        app.render();
      });
    });
  }

  function positionTooltip(ev, tooltip) {
    const pad = 14;
    let x = ev.clientX + pad;
    let y = ev.clientY + pad;
    const rect = tooltip.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 12) x = ev.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 12) y = ev.clientY - rect.height - pad;
    tooltip.style.left = `${Math.max(8, x)}px`;
    tooltip.style.top = `${Math.max(8, y)}px`;
  }

  /* ==========================================================================
     SCREEN 4: PROGRESS, SCIENTIFIC PREDICTIONS & ARCHIVE
     ========================================================================== */
  function renderProgressView(container, state, uiState) {
    const app = window.TENSOR.App;
    const exMap = Object.fromEntries(state.exercises.map(e => [e.id, e]));
    const subTab = uiState.progSubTab || 'running';

    const runPred = S.computeRunningPredictions(state.sessions);
    const seiler = S.computeSeilerPolarization(state.sessions, 28);
    const weeklyVol = S.computeWeeklyMuscleVolume(state.sessions, exMap, 7);
    const gkStats7d = S.computeGoalkeeperStats(state.sessions, exMap, 7);
    const xpProf = S.computeXPProfile(state.sessions, state.skillProgress, exMap);
    const syncStatus = window.TENSOR.DB.getSyncStatus();
    const profile = state.profile || { sex: 'male', age: null, restingHR: null, maxHR: null };
    const hrZones = S.computeHeartRateZones(profile);
    const defaultBw = S.getLatestBodyweight(state.bodyweightLog, 75);

    function buildHRZonesStripHTML(zonesData) {
      if (!zonesData || !zonesData.valid) {
        return `<div style="font-size:12px;color:var(--text-muted)">${esc(zonesData?.reason || 'Configura tu edad o FC máxima en el Perfil Atlético.')}</div>`;
      }
      return `
        <div class="hr-zones-strip">
          ${zonesData.zones.map(z => `
            <div class="hr-zone-chip" style="border-top-color:${z.color}" title="${esc(z.name)} (${z.pctLabel}) · ${esc(z.danielsLink)}">
              <div class="row-between">
                <span class="hr-zone-code" style="color:${z.color}">${z.code}</span>
                <span style="font-size:9.5px;color:var(--text-muted)" class="mono">${z.pctLabel}</span>
              </div>
              <div class="hr-zone-bpm">${z.minBpm}–${z.maxBpm}</div>
              <div class="hr-zone-meta">${esc(z.danielsLink)}</div>
            </div>
          `).join('')}
        </div>
      `;
    }

    // All running entries for audit/toggle table
    const allRuns = [];
    for (const s of [...state.sessions].sort((a, b) => b.date.localeCompare(a.date))) {
      (s.enduranceEntries || []).forEach((r, idx) => {
        if ((r.sport || 'running') === 'running') {
          allRuns.push({ session: s, run: r, runIdx: idx });
        }
      });
    }

    // Exercises that have logged history for 1RM / isometric strength projection selector (STRICTLY excludes mobility & timed speed drills)
    const loggedExIds = Array.from(new Set(state.sessions.flatMap(s => (s.strengthEntries || []).map(e => e.exerciseId))));
    const strengthOptions = loggedExIds
      .map(id => exMap[id])
      .filter(ex => ex && ex.discipline !== 'goalkeeper');
    const selectedExId = (uiState.progExId && exMap[uiState.progExId] && exMap[uiState.progExId].discipline !== 'goalkeeper')
      ? uiState.progExId
      : (strengthOptions[0]?.id || 'pullup_weighted');
    const selectedEx = exMap[selectedExId] || state.exercises[0];
    const exSeries = getExerciseSeries(state, selectedEx.id);
    const exProj = S.computeLinearProjection(exSeries);
    const exUnit = selectedEx.type === 'isometric' ? 's' : (selectedEx.type === 'bodyweight' ? ' reps' : ' kg');

    // Best timed PRs for Goalkeeper COD / Sprint drills
    function bestTimedFor(exId) {
      let best = 0;
      let latest = 0;
      let count = 0;
      for (const s of [...state.sessions].sort((a, b) => a.date.localeCompare(b.date))) {
        const entry = (s.strengthEntries || []).find(e => e.exerciseId === exId);
        if (!entry) continue;
        const m = S.computeExerciseEntryMetrics(entry, exMap[exId], 75);
        if (m.bestTimeSec > 0) {
          count++;
          latest = m.bestTimeSec;
          if (best === 0 || m.bestTimeSec < best) best = m.bestTimeSec;
        }
      }
      return { best, latest, count };
    }
    const proAgPR = bestTimedFor('gk_pro_agility_5105');
    const sprint10PR = bestTimedFor('gk_short_sprint_10m');

    function buildRunningTab() {
      const tags = window.TENSOR.SPORT_REGISTRY.running.sessionTags;
      return `
        <div class="stack-lg">
          <div class="grid-asymmetric">
            <!-- Predictions Hero -->
            <div class="card stack-md">
              <div class="row-between wrap">
                <div>
                  <h2 class="card-title"><span class="dot dot-running"></span> Predictor de Marcas 5K / 10K</h2>
                  <span class="card-subtitle">Solo usa sesiones marcadas con "Usar para predicciones" (Zona 2 excluida por defecto)</span>
                </div>
                ${runPred.valid ? `<span class="badge badge-running mono">VDOT ${runPred.currentVdot}</span>` : ''}
              </div>

              ${runPred.valid ? `
                <div class="grid-2" style="gap:14px">
                  <div class="prediction-hero">
                    <div style="font-size:12px;color:var(--text-muted)">Horquilla estimada 5K</div>
                    <div class="prediction-range mono" style="color:#c4b5fd;margin:4px 0">${S.formatTime(runPred.pred5k.minSec)} – ${S.formatTime(runPred.pred5k.maxSec)}</div>
                    <div class="mono" style="font-size:12px;color:var(--text-secondary)">Ritmo: ${S.formatPace(runPred.pred5k.paceMin)} – ${S.formatPace(runPred.pred5k.paceMax)}</div>
                    <div class="mono" style="font-size:11px;color:var(--text-muted);margin-top:4px">Equivalente exacto VDOT: ${S.formatTime(runPred.pred5k.vdotSec)}</div>
                  </div>
                  <div class="prediction-hero">
                    <div style="font-size:12px;color:var(--text-muted)">Horquilla estimada 10K</div>
                    <div class="prediction-range mono" style="color:#a78bfa;margin:4px 0">${S.formatTime(runPred.pred10k.minSec)} – ${S.formatTime(runPred.pred10k.maxSec)}</div>
                    <div class="mono" style="font-size:12px;color:var(--text-secondary)">Ritmo: ${S.formatPace(runPred.pred10k.paceMin)} – ${S.formatPace(runPred.pred10k.paceMax)}</div>
                    <div class="mono" style="font-size:11px;color:var(--text-muted);margin-top:4px">Equivalente exacto VDOT: ${S.formatTime(runPred.pred10k.vdotSec)}</div>
                  </div>
                </div>

                ${runPred.staleWarning ? `<div class="badge badge-warn">⚠ ${esc(runPred.staleWarning)}</div>` : ''}

                <!-- Daniels Training Paces -->
                ${runPred.paces ? `
                  <div>
                    <div style="font-size:12px;font-weight:600;color:var(--text-secondary);margin-bottom:8px">Zonas de ritmo recomendadas (Jack Daniels · VDOT ${runPred.currentVdot})</div>
                    <div class="grid-3" style="gap:8px">
                      ${Object.values(runPred.paces).map(z => `
                        <div style="background:var(--bg-elevated);padding:9px 11px;border-radius:8px;border:1px solid var(--border)">
                          <div style="font-size:11.5px;color:var(--text-secondary)">${esc(z.label)}</div>
                          <div class="mono" style="font-size:13.5px;font-weight:700;margin-top:2px">${S.formatPace(z.minSec).replace(' /km', '')}–${S.formatPace(z.maxSec)}</div>
                          <div style="font-size:10.5px;color:var(--text-muted)">${z.pct}</div>
                        </div>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}
              ` : `
                <div class="empty-state">${esc(runPred.reason)}</div>
              `}

              <!-- Compact Collapsible Heart Rate Zones Reference (Tanaka + Karvonen / %FCmax) -->
              <details class="accordion-card" style="background:var(--bg-elevated);border-radius:var(--radius-md)">
                <summary class="accordion-summary" style="padding:10px 14px">
                  <div class="row wrap" style="gap:8px">
                    <span class="accordion-chevron">▸</span>
                    <strong style="font-size:12.5px">Zonas Cardíacas (Z1–Z5 · bpm)</strong>
                    ${hrZones.valid ? `
                      <span class="badge badge-calisthenics mono" style="font-size:10.5px">Z2: ${hrZones.zones[1].minBpm}–${hrZones.zones[1].maxBpm} bpm</span>
                      <span class="mono" style="font-size:11px;color:var(--text-muted)">FCmáx ${hrZones.maxHR} (${hrZones.maxHRSourceLabel}) · ${hrZones.methodLabel}</span>
                    ` : `<span style="font-size:11.5px;color:var(--text-muted)">Sin configurar (añade edad o FCmáx)</span>`}
                  </div>
                  <button type="button" class="btn-ghost btn-sm" id="btn-run-edit-profile" onclick="event.preventDefault();event.stopPropagation()">⚙ Editar perfil</button>
                </summary>
                <div class="accordion-body stack-sm" style="padding:12px 14px">
                  ${buildHRZonesStripHTML(hrZones)}
                  ${hrZones.valid ? `
                    <div style="font-size:11px;color:var(--text-muted)">
                      ${hrZones.method === 'karvonen'
                        ? `Reserva cardíaca <strong>Karvonen</strong> (FC reposo ${hrZones.restingHR} bpm · FC máx ${hrZones.maxHR} bpm ${hrZones.maxHRSource === 'manual' ? 'medida' : `Tanaka edad ${hrZones.age}`}).`
                        : `Porcentaje directo sobre <strong>FC máx ${hrZones.maxHR} bpm</strong> (${hrZones.maxHRSource === 'manual' ? 'medida' : `Tanaka edad ${hrZones.age}`}). Añade tu FC en reposo en Perfil Atlético para activar Karvonen.`}
                    </div>
                  ` : ''}
                </div>
              </details>

              <div class="source-box">
                <strong>Base técnica / Fuente:</strong> Equivalencia fisiológica <strong>VDOT de Jack Daniels &amp; Jimmy Gilbert</strong> (ecuaciones de costo energético VO₂ y fracción sostenible) combinada con la <strong>fórmula de Pete Riegel</strong> (<em>T</em><sub>2</sub> = <em>T</em><sub>1</sub> · (<em>D</em><sub>2</sub>/<em>D</em><sub>1</sub>)<sup><em>k</em></sup>, banda <em>k</em> = 1.05–1.07). Sesiones Zona 2 filtradas automáticamente para preservar la señal real.
              </div>
            </div>

            <!-- Seiler Polarization + VDOT Evolution Chart -->
            <div class="stack-md">
              <div class="card stack-sm">
                <div class="row-between">
                  <h2 class="card-title">Distribución Polarizada (Últimos 28 días)</h2>
                  <span class="badge badge-running">Objetivo ~80/20</span>
                </div>
                ${C.renderPolarizedBar(seiler)}
                <div class="source-box">
                  <strong>Base técnica / Fuente:</strong> Modelo polarizado de <strong>Stephen Seiler</strong> (~80 % volumen aeróbico suave en Zona 2 + ~20 % trabajo de alta calidad, evitando el estancamiento de la "zona gris").
                </div>
              </div>

              <div class="card stack-sm">
                <h2 class="card-title">Evolución de VDOT (Sesiones de calidad)</h2>
                ${C.renderLineChart({ points: runPred.history, color: '#8b5cf6', unit: ' VDOT', height: 185, emptyMessage: 'Registra sesiones de Tempo, Series o Test para ver tu curva de VDOT.' })}
              </div>
            </div>
          </div>

          <!-- Running Audit Table (Inline Prediction Toggle) -->
          <div class="card stack-sm">
            <div class="row-between wrap">
              <div>
                <h2 class="card-title">Auditoría de sesiones de carrera (${allRuns.length})</h2>
                <span class="card-subtitle">Control total sobre qué sesiones alimentan el predictor (Zona 2 aparece desactivada por defecto)</span>
              </div>
              <button class="btn-secondary btn-sm" id="prog-log-run">+ Registrar carrera</button>
            </div>
            ${allRuns.length === 0 ? `<div class="empty-state">No hay carreras registradas aún.</div>` : `
              <div class="table-scroll-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Etiqueta</th>
                    <th>Distancia</th>
                    <th>Tiempo</th>
                    <th>Ritmo</th>
                    <th>FC Media</th>
                    <th>VDOT eq.</th>
                    <th>Usar en predictor</th>
                  </tr>
                </thead>
                <tbody>
                  ${allRuns.map(({ session, run, runIdx }) => {
                    const pace = run.distanceKm > 0 ? S.formatPace(run.durationSec / run.distanceKm) : '—';
                    const vdot = S.computeVDOT(run.distanceKm, run.durationSec);
                    const tag = tags[run.sessionTag] || tags.z2;
                    const hrZ = run.avgHR ? S.classifyHeartRateZone(run.avgHR, hrZones) : null;
                    return `
                      <tr>
                        <td class="mono">${S.formatDateES(session.date, true)}</td>
                        <td><span class="badge ${run.sessionTag === 'z2' ? 'badge-muted' : 'badge-running'}">${esc(tag.label)}</span></td>
                        <td class="mono">${run.distanceKm} km</td>
                        <td class="mono">${S.formatTime(run.durationSec)}</td>
                        <td class="mono">${pace}</td>
                        <td class="mono">
                          ${run.avgHR
                            ? `${run.avgHR}${hrZ ? ` <span class="badge" style="padding:1px 6px;font-size:10px;border-color:${hrZ.color};color:${hrZ.color}">${hrZ.code}</span>` : ' bpm'}`
                            : '<span style="color:var(--text-muted)">—</span>'}
                        </td>
                        <td class="mono">${vdot || '—'}</td>
                        <td>
                          <label class="row" style="gap:7px;cursor:pointer">
                            <input type="checkbox" data-toggle-run-pred="${session.id}:${runIdx}" ${run.useForPrediction ? 'checked' : ''} style="width:15px;height:15px;accent-color:var(--running)"/>
                            <span style="font-size:12px;color:${run.useForPrediction ? '#c4b5fd' : 'var(--text-muted)'}">${run.useForPrediction ? 'Incluida' : 'Excluida'}</span>
                          </label>
                        </td>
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
    }

    function buildStrengthTab() {
      const disc = window.TENSOR.DISCIPLINES[selectedEx.discipline] || window.TENSOR.DISCIPLINES.gym;
      return `
        <div class="grid-asymmetric">
          <!-- Strength Projection Card -->
          <div class="card stack-md">
            <div class="row-between wrap">
              <div>
                <h2 class="card-title"><span class="dot dot-gym"></span> Proyección de Fuerza (1RM &amp; Regresión Lineal)</h2>
                <span class="card-subtitle">Ventana reciente 4–6 semanas (OLS) · Epley &amp; Brzycki</span>
              </div>
              <select id="prog-ex-select" style="width:270px">
                ${(strengthOptions.length ? strengthOptions : state.exercises.slice(0, 10)).map(e => `
                  <option value="${e.id}" ${e.id === selectedEx.id ? 'selected' : ''}>${esc(e.name)}</option>
                `).join('')}
              </select>
            </div>

            ${exProj.valid ? `
              <div class="grid-4" style="gap:10px">
                <div class="kpi-card" style="padding:12px">
                  <span class="kpi-label">Actual</span>
                  <span class="kpi-value mono" style="font-size:20px">${exProj.current}${exUnit}</span>
                </div>
                <div class="kpi-card" style="padding:12px">
                  <span class="kpi-label">Tendencia / sem.</span>
                  <span class="kpi-value mono ${exProj.slopePerWeek >= 0 ? 'delta-up' : 'delta-down'}" style="font-size:20px">${exProj.slopePerWeek >= 0 ? '+' : ''}${exProj.slopePerWeek}${exUnit}</span>
                </div>
                <div class="kpi-card" style="padding:12px">
                  <span class="kpi-label">Proyección +1 mes</span>
                  <span class="kpi-value mono" style="font-size:20px;color:#fbbf24">${exProj.proj1m}${exUnit}</span>
                  <span class="mono" style="font-size:11px;color:var(--text-muted)">${exProj.proj1mRange[0]}–${exProj.proj1mRange[1]}${exUnit}</span>
                </div>
                <div class="kpi-card" style="padding:12px">
                  <span class="kpi-label">Proyección +3 meses</span>
                  <span class="kpi-value mono" style="font-size:20px;color:#34d399">${exProj.proj3m}${exUnit}</span>
                  <span class="mono" style="font-size:11px;color:var(--text-muted)">${exProj.proj3mRange[0]}–${exProj.proj3mRange[1]}${exUnit} · R² ${exProj.r2}</span>
                </div>
              </div>
            ` : `
              <div class="badge badge-warn">${esc(exProj.reason || 'Registra al menos 3 sesiones para activar la regresión lineal.')}</div>
            `}

            ${C.renderLineChart({ points: exSeries, projection: exProj, color: disc.color, unit: exUnit, height: 230 })}

            <div class="source-box">
              <strong>Base técnica / Fuente:</strong> Estimación de 1RM mediante media validada de <strong>Epley</strong> y <strong>Brzycki</strong> (en 1–10 reps; incluyendo peso corporal histórico en dominadas/fondos lastrados). Proyección por <strong>regresión lineal ordinaria (OLS)</strong> sobre tendencia reciente de 4–6 semanas con factor de amortiguación biológica a 3 meses.
            </div>
          </div>

          <!-- Schoenfeld / Helms Weekly Volume -->
          <div class="card stack-md">
            <div>
              <h2 class="card-title">Volumen Semanal por Músculo (Últimos 7 días)</h2>
              <span class="card-subtitle">Series efectivas (1.0 primario · 0.5 sinergista) frente a zona MAV óptima</span>
            </div>

            ${C.renderVolumeBars(weeklyVol)}

            <div class="source-box">
              <strong>Base técnica / Fuente:</strong> Criterios de volumen semanal y sobrecarga progresiva de <strong>Brad Schoenfeld</strong> y <strong>Eric Helms</strong> (<em>The Muscle &amp; Strength Pyramid</em>): banda sombreada = MAV orientativo (10–20 series efectivas semanales). Los estiramientos/movilidad de Portero quedan excluidos para no inflar falsamente el volumen de hipertrofia.
            </div>
          </div>
        </div>

        <!-- Goalkeeper Physical Conditioning Monitor (NSCA Plyometrics + COD Timers + Mobility) -->
        <div class="card stack-md" style="margin-top:18px;border-color:var(--goalkeeper-border)">
          <div class="row-between wrap">
            <div>
              <h2 class="card-title"><span class="dot dot-goalkeeper"></span> Monitor de Preparación Física de Portero (Últimos 7 días)</h2>
              <span class="card-subtitle">Control de contactos pliométricos (NSCA), marcas cronometradas COD y constancia de movilidad/prevención</span>
            </div>
            <button class="btn-secondary btn-sm" id="prog-log-gk">+ Registrar Portero</button>
          </div>

          <div class="grid-4" style="gap:12px">
            <div class="kpi-card" style="padding:13px">
              <span class="kpi-label">Contactos Pliométricos (7d)</span>
              <span class="kpi-value mono" style="font-size:22px;color:${gkStats7d.plyoStatus.color}">${gkStats7d.plyoContacts}</span>
              <span class="badge ${gkStats7d.plyoStatus.badge}" style="width:fit-content;font-size:10.5px">${esc(gkStats7d.plyoStatus.label)}</span>
            </div>

            <div class="kpi-card" style="padding:13px;cursor:pointer" data-prog-open-ex="gk_pro_agility_5105" title="Ver gráfica de evolución de cronos">
              <span class="kpi-label">PR Pro-Agility 5-10-5</span>
              <span class="kpi-value mono" style="font-size:22px;color:#60a5fa">${proAgPR.best ? proAgPR.best + 's' : '—'}</span>
              <span class="mono" style="font-size:11.5px;color:var(--text-muted)">${proAgPR.count ? `Último: ${proAgPR.latest}s (${proAgPR.count} ses.)` : 'Sin cronos aún'}</span>
            </div>

            <div class="kpi-card" style="padding:13px;cursor:pointer" data-prog-open-ex="gk_short_sprint_10m" title="Ver gráfica de evolución de cronos">
              <span class="kpi-label">PR Sprint Corto 10 m</span>
              <span class="kpi-value mono" style="font-size:22px;color:#38bdf8">${sprint10PR.best ? sprint10PR.best + 's' : '—'}</span>
              <span class="mono" style="font-size:11.5px;color:var(--text-muted)">${sprint10PR.count ? `Último: ${sprint10PR.latest}s (${sprint10PR.count} ses.)` : 'Sin cronos aún'}</span>
            </div>

            <div class="kpi-card" style="padding:13px">
              <span class="kpi-label">Movilidad &amp; Prevención (7d)</span>
              <span class="kpi-value mono" style="font-size:22px;color:#34d399">${gkStats7d.mobilitySessions} <span style="font-size:13px;color:var(--text-secondary)">ses.</span></span>
              <span class="mono" style="font-size:11.5px;color:var(--text-muted)">${gkStats7d.mobilityTotalSets} series mov. · ${gkStats7d.agilitySessions} agilidad</span>
            </div>
          </div>

          <div class="source-box" style="margin-top:0;border-left-color:var(--goalkeeper)">
            <strong>Base técnica / Fuente:</strong> <strong>NSCA</strong> (40–60 contactos/sesión o 40–115/semana en porteros híbridos, descanso neural ≥48 h respecto a pierna pesada/carrera rápida), <strong>Dos'Santos et al. (2018)</strong> en mecánica de frenada COD, <strong>Harøy et al. (2019, BJSM)</strong> en <em>Copenhagen Adductor</em> (−41 % lesiones inguinales) y <strong>FIFA 11+</strong> en <em>Nordic Hamstring</em>.
          </div>
        </div>
      `;
    }

    function buildXPWebhookTab() {
      const sports = Object.values(window.TENSOR.SPORT_REGISTRY);
      return `
        <div class="stack-lg">
          <div class="grid-2">
            <!-- XP & Discipline Sub-Levels -->
            <div class="card stack-md">
              <div class="row-between wrap">
                <div>
                  <h2 class="card-title">Sistema de Nivel y XP Deportivo</h2>
                  <span class="card-subtitle">Progresión transparente basada en volumen real, PRs y desbloqueo de habilidades</span>
                </div>
                <button class="btn-secondary btn-sm" id="btn-open-xp-rules">? Reglas de XP y Niveles</button>
              </div>

              <div class="prediction-hero">
                <div class="row-between wrap" style="margin-bottom:8px">
                  <div class="row" style="gap:8px">
                    <strong style="font-size:18px">Nivel Global ${xpProf.global.level}</strong>
                    <span class="badge" style="border-color:${xpProf.global.rank.color};color:${xpProf.global.rank.color}">${esc(xpProf.global.rank.label)}</span>
                  </div>
                  <span class="mono" style="color:var(--accent)">${xpProf.global.totalXp.toLocaleString('es-ES')} XP totales</span>
                </div>
                <div class="progress-track" style="height:10px">
                  <div class="progress-fill" style="width:${xpProf.global.pct}%"></div>
                </div>
                <div class="row-between" style="font-size:12px;color:var(--text-muted);margin-top:6px">
                  <span class="mono">${xpProf.global.currentLevelXP} / ${xpProf.global.nextLevelXP} XP (faltan ${xpProf.global.remainingToNext} XP)</span>
                  <span>Bonus habilidades: +${xpProf.skillXP} XP</span>
                </div>
              </div>

              <div class="stack-sm">
                ${['calisthenics', 'gym', 'running', 'goalkeeper'].map(d => {
                  const info = window.TENSOR.DISCIPLINES[d];
                  const lv = xpProf.disciplines[d] || { level: 1, rank: { label: 'Base I' }, currentLevelXP: 0, nextLevelXP: 220, pct: 0 };
                  return `
                    <div style="background:var(--bg-elevated);padding:10px 12px;border-radius:8px;border:1px solid var(--border)">
                      <div class="row-between" style="margin-bottom:6px">
                        <span class="badge ${info.badgeClass}">${info.label} · Nivel ${lv.level} (${esc(lv.rank?.label || '')})</span>
                        <span class="mono" style="font-size:12px;color:var(--text-secondary)">${lv.currentLevelXP}/${lv.nextLevelXP} XP</span>
                      </div>
                      <div class="progress-track"><div class="progress-fill" style="width:${lv.pct}%;background:${info.color}"></div></div>
                    </div>
                  `;
                }).join('')}

                <!-- Otros / Free Sport Summary (contributes directly to Global Level, no 5th sub-level bar) -->
                <div style="background:var(--bg-input);padding:10px 12px;border-radius:8px;border:1px solid var(--other-border)">
                  <div class="row-between wrap" style="gap:6px">
                    <div class="row" style="gap:6px">
                      <span class="badge badge-other">Otros · Deporte libre</span>
                      <span style="font-size:11.5px;color:var(--text-muted)">Suma al Nivel Global</span>
                    </div>
                    <span class="mono" style="font-size:12px;color:#f472b6"><strong>+${(xpProf.otherSummary?.totalXP || 0).toLocaleString('es-ES')} XP</strong></span>
                  </div>
                  <div class="row wrap mono" style="gap:14px;font-size:11.5px;color:var(--text-secondary);margin-top:6px">
                    <span><strong>${xpProf.otherSummary?.sessionsCount || 0}</strong> sesiones</span>
                    <span><strong>${xpProf.otherSummary?.totalHours || 0} h</strong> activas</span>
                    <span><strong>${(xpProf.otherSummary?.totalAU || 0).toLocaleString('es-ES')}</strong> AU acumuladas</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Modular Cardio Registry Showcase -->
            <div class="card stack-md">
              <div>
                <h2 class="card-title">Arquitectura Modular de Resistencia (<code>SPORT_REGISTRY</code>)</h2>
                <span class="card-subtitle">Preparada para ampliar deportes de resistencia sin migrar tu base de datos local</span>
              </div>
              <div class="stack-sm">
                ${sports.map(sp => `
                  <div class="row-between" style="padding:10px 12px;background:var(--bg-elevated);border-radius:8px;border:1px solid var(--border)">
                    <div>
                      <strong style="font-size:13.5px">${esc(sp.label)}</strong>
                      <div style="font-size:11.5px;color:var(--text-muted)">Unidad: ${sp.distanceUnit} · ${sp.paceUnit} · Predictores: ${sp.predictors.join(', ').toUpperCase()}</div>
                    </div>
                    <span class="badge ${sp.enabled ? 'badge-calisthenics' : 'badge-muted'}">${sp.enabled ? 'Activo' : 'Listo sin migrar BD'}</span>
                  </div>
                `).join('')}
              </div>
              <div class="source-box" style="margin-top:auto">
                <strong>Transparencia de XP:</strong> Pulsa <em>«? Reglas de XP y Niveles»</em> (o haz clic en tu barra de nivel lateral) para consultar en cualquier momento el baremo exacto por disciplina, los topes anti-trampa y la tabla completa de rangos.
              </div>
            </div>
          </div>

          <!-- Collapsible Accordion (Closed by default): Advanced Local Webhook -->
          <details class="accordion-card">
            <summary class="accordion-summary">
              <div class="row" style="gap:10px">
                <span class="accordion-chevron">▶</span>
                <div>
                  <strong style="font-size:14px">Configuración avanzada · Webhook local (EventBus)</strong>
                  <div style="font-size:12px;color:var(--text-muted)">Opcional · Integración futura HTTP POST para enviar eventos a otra app local</div>
                </div>
              </div>
              <span class="badge ${state.settings.webhookEnabled ? 'badge-calisthenics' : 'badge-muted'}">
                ${state.settings.webhookEnabled ? 'Activo' : 'Desactivado · 100 % offline'}
              </span>
            </summary>
            <div class="accordion-body stack-md">
              <label class="check-card">
                <input type="checkbox" id="wh-enabled" ${state.settings.webhookEnabled ? 'checked' : ''}/>
                <div>
                  <strong style="font-size:13px">Activar despacho de eventos HTTP POST</strong>
                  <div style="font-size:11.5px;color:var(--text-secondary)">Emite <code>workout.completed</code>, <code>pr.achieved</code>, <code>skill.unlocked</code> y <code>level.up</code> cuando registres actividad.</div>
                </div>
              </label>

              <div>
                <label class="field-label">URL del Webhook local</label>
                <div class="row">
                  <input type="url" id="wh-url" value="${esc(state.settings.webhookUrl || '')}" placeholder="http://localhost:8787/tensor/events"/>
                  <button class="btn-secondary" id="wh-save">Guardar</button>
                </div>
              </div>

              <div>
                <div class="row-between" style="margin-bottom:6px">
                  <strong style="font-size:12.5px;color:var(--text-secondary)">Cola local de eventos recientes (${(state.events || []).length})</strong>
                  <button class="btn-ghost btn-sm" id="wh-test">Emitir evento de prueba</button>
                </div>
                <div class="stack-sm" style="max-height:220px;overflow-y:auto">
                  ${(state.events || []).length === 0 ? `<div class="empty-state" style="padding:16px">Aún no se han emitido eventos.</div>` : state.events.slice(0, 8).map(ev => `
                    <div style="background:var(--bg-input);padding:8px 10px;border-radius:6px;border:1px solid var(--border);font-size:11.5px" class="mono">
                      <div class="row-between">
                        <span style="color:var(--accent)">${esc(ev.type)}</span>
                        <span style="color:var(--text-muted)">${ev.dispatched ? 'Enviado ✓' : 'Local'}</span>
                      </div>
                      <div style="color:var(--text-secondary);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(JSON.stringify(ev.payload))}</div>
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>
          </details>
        </div>
      `;
    }

    function buildArchiveTab() {
      const bwSorted = [...(state.bodyweightLog || [])].sort((a, b) => a.date.localeCompare(b.date));
      const latestBW = bwSorted.length ? bwSorted[bwSorted.length - 1].weight : 75;
      const bwPts = bwSorted.map(b => ({ date: b.date, value: b.weight, label: `${b.weight} kg` }));
      const gistCfg = window.TENSOR.DB.getGistConfig ? window.TENSOR.DB.getGistConfig() : null;
      const gistStatus = window.TENSOR.DB.getGistStatus ? window.TENSOR.DB.getGistStatus() : { state: 'unconfigured' };
      const gistBadgeMeta = (() => {
        if (!gistCfg) return { cls: 'is-idle', dot: '', txt: 'Sin vincular' };
        if (gistStatus.state === 'syncing') return { cls: 'is-syncing', dot: 'syncing', txt: 'Sincronizando…' };
        if (gistStatus.state === 'error') return { cls: 'is-error', dot: 'error', txt: 'Error' };
        if (gistStatus.state === 'offline' || gistStatus.state === 'pending') return { cls: 'is-pending', dot: 'warning', txt: gistStatus.state === 'offline' ? 'Offline · Pendiente' : 'Pendiente de subir' };
        return { cls: 'is-ok', dot: 'synced', txt: 'Sincronizado ✓' };
      })();

      return `
        <div class="grid-2">
          <!-- Cloud Sync (GitHub Gist) + OneDrive JSON + Backups + CSV -->
          <div class="card stack-md">
            <!-- GitHub Gist Cloud Sync (Zero Backend, Multi-Device PC <-> Mobile) -->
            <div style="background:var(--bg-elevated);padding:14px;border-radius:10px;border:1px solid ${gistCfg ? 'var(--calisthenics-border)' : 'var(--border-strong)'}" class="stack-sm">
              <div class="row-between wrap" style="gap:8px">
                <div>
                  <h2 class="card-title" style="font-size:15px">Sincronización en la nube (GitHub Gist)</h2>
                  <span class="card-subtitle">Sincroniza PC y móvil automáticamente con fusión sin conflictos · 100 % offline-first</span>
                </div>
                <span id="gist-status-badge" class="gist-status-pill ${gistBadgeMeta.cls}">
                  <span class="status-dot ${gistBadgeMeta.dot}"></span>
                  ${gistBadgeMeta.txt}
                </span>
              </div>

              ${gistStatus.lastSyncTime ? `
                <div class="mono" style="font-size:11px;color:var(--text-muted)">Última sincronización: ${gistStatus.lastSyncTime.toLocaleTimeString()} · Gist ID: ${esc(gistCfg?.gistId || '')}</div>
              ` : ''}
              ${gistStatus.state === 'error' && gistStatus.lastError ? `
                <div style="font-size:11.5px;color:#fca5a5;background:var(--danger-soft);padding:6px 9px;border-radius:6px;border:1px solid rgba(239,68,68,0.3)">
                  ${esc(gistStatus.lastError)}
                </div>
              ` : ''}

              <div class="grid-2" style="gap:8px">
                <div>
                  <label class="field-label">URL o ID del Gist privado</label>
                  <input type="text" id="gist-url-in" value="${esc(gistCfg?.gistId || '')}" placeholder="https://gist.github.com/usuario/abc123... o solo el ID" autocomplete="off" spellcheck="false"/>
                </div>
                <div>
                  <label class="field-label">GitHub Personal Access Token (permiso <code>gist</code>)</label>
                  <div class="row" style="gap:4px">
                    <input type="password" id="gist-token-in" value="${esc(gistCfg?.token || '')}" placeholder="ghp_... o github_pat_..." autocomplete="off" spellcheck="false"/>
                    <button type="button" class="icon-btn" id="btn-gist-toggle-token" title="Mostrar / ocultar token" aria-label="Mostrar u ocultar token">👁</button>
                  </div>
                </div>
              </div>

              <div class="row wrap" style="gap:6px;margin-top:2px">
                <button class="btn-primary btn-sm" id="btn-gist-save">${gistCfg ? '💾 Guardar y probar' : '⚡ Vincular y sincronizar'}</button>
                ${gistCfg ? `<button class="btn-secondary btn-sm" id="btn-gist-sync-now">↻ Sincronizar ahora</button>` : ''}
                ${gistCfg ? `<button class="btn-ghost btn-sm" id="btn-gist-disconnect" style="color:#f87171">Desvincular</button>` : ''}
              </div>

              <div style="font-size:11px;color:var(--text-muted);line-height:1.4">
                🔒 El token se guarda <strong>exclusivamente en <code>localStorage</code> de este dispositivo</strong> (nunca en el código, ni en backups JSON ni en el Gist). Al vincular un móvil vacío, TENSOR descarga primero tu historial remoto sin sobrescribirlo.
              </div>
            </div>

            <div style="padding-top:10px;border-top:1px solid var(--border)" class="stack-sm">
              <div>
                <h2 class="card-title" style="font-size:14.5px">Archivo físico OneDrive (.json) — PC escritorio</h2>
                <span class="card-subtitle">Guardado instantáneo en IndexedDB + sincronización opcional con tu archivo físico local</span>
              </div>

              <div style="background:var(--bg-elevated);padding:12px 14px;border-radius:10px;border:1px solid ${syncStatus.state === 'needs_permission' ? 'var(--gym-border)' : 'var(--border)'}" class="stack-sm">
                <div class="row-between wrap">
                  <div class="row">
                    <span class="status-dot ${syncStatus.state === 'synced' ? 'synced' : (syncStatus.state === 'needs_permission' ? 'warning' : '')}"></span>
                    <strong>
                      ${syncStatus.state === 'synced'
                        ? `Sincronizado: ${esc(syncStatus.fileName)}`
                        : (syncStatus.state === 'needs_permission'
                            ? `Permiso pendiente: ${esc(syncStatus.fileName)}`
                            : 'Sin archivo JSON vinculado')}
                    </strong>
                  </div>
                  ${syncStatus.lastSyncTime ? `<span class="mono" style="font-size:11.5px;color:var(--text-muted)">Último guardado: ${syncStatus.lastSyncTime.toLocaleTimeString()}</span>` : ''}
                </div>
                ${syncStatus.state === 'needs_permission' ? `
                  <div style="font-size:12px;color:#fcd34d">Tras reiniciar el navegador, Chrome/Edge requiere 1 clic para reactivar el permiso de escritura en tu archivo de OneDrive.</div>
                ` : ''}
                <div class="row wrap" style="margin-top:4px">
                  ${syncStatus.state === 'needs_permission'
                    ? `<button class="btn-primary btn-sm" id="btn-sync-now">⚡ Reconectar y sincronizar ahora</button>`
                    : `<button class="btn-secondary btn-sm" id="btn-link-new-json">Vincular / Crear .json en OneDrive</button>`}
                  <button class="btn-secondary btn-sm" id="btn-link-open-json">Abrir .json existente</button>
                  ${syncStatus.state === 'synced' ? `<button class="btn-ghost btn-sm" id="btn-sync-now">Forzar guardado ahora</button>` : ''}
                  ${syncStatus.state === 'needs_permission' ? `<button class="btn-ghost btn-sm" id="btn-link-new-json">Cambiar archivo .json</button>` : ''}
                </div>
              </div>
            </div>

            <div class="stack-sm">
              <strong style="font-size:13px">Exportación e Importación (100 % portable)</strong>
              <div class="row wrap">
                <button class="btn-secondary" id="btn-exp-json">⬇ Exportar Backup JSON</button>
                <label class="btn-secondary" style="cursor:pointer">
                  ⬆ Importar JSON
                  <input type="file" id="in-imp-json" accept=".json,application/json" style="display:none"/>
                </label>
              </div>
              <div class="row wrap" style="margin-top:4px">
                <button class="btn-ghost btn-sm" id="btn-exp-csv-str">CSV Fuerza / Calistenia</button>
                <button class="btn-ghost btn-sm" id="btn-exp-csv-run">CSV Carrera / Cardio</button>
                <button class="btn-ghost btn-sm" id="btn-exp-csv-other">CSV Otros / Deporte Libre</button>
                <button class="btn-ghost btn-sm" id="btn-exp-csv-sk">CSV Habilidades</button>
              </div>
            </div>

            <!-- Past Sessions Discipline Recalculation -->
            <div style="padding-top:12px;border-top:1px solid var(--border)" class="stack-sm">
              <strong style="font-size:13px">Etiquetas de sesiones pasadas</strong>
              <div style="font-size:11.5px;color:var(--text-muted)">
                Aplica la regla de absorción de accesorios (&lt;3 ejercicios y &lt;8 series efectivas) a tus sesiones anteriores no manuales para limpiar calendario y XP sin tocar PRs ni Mapa Corporal.
              </div>
              <div class="row wrap">
                <button class="btn-secondary btn-sm" id="btn-recalc-disciplines">↻ Recalcular etiquetas pasadas</button>
              </div>
            </div>

            <!-- Demo Data & Reset -->
            <div style="padding-top:12px;border-top:1px solid var(--border)" class="stack-sm">
              <strong style="font-size:13px">Datos de demostración y reinicio</strong>
              <div class="row wrap">
                <button class="btn-secondary btn-sm" id="arch-load-demo">⚡ Cargar datos de demostración (6 semanas)</button>
                <button class="btn-danger btn-sm" id="arch-clear-all">🗑 Borrar todo y empezar de cero</button>
              </div>
            </div>
          </div>

          <!-- Athletic Profile, HR Zones, Bodyweight History & Weekly Goal -->
          <div class="card stack-md">
            <div class="row-between wrap" style="gap:8px">
              <div>
                <h2 class="card-title">Perfil Atlético y Peso Corporal</h2>
                <span class="card-subtitle">Calibra carga efectiva en Calistenia, baremos del Mapa Corporal y zonas cardíacas de Carrera</span>
              </div>
              <span class="badge badge-muted mono">${profile.sex === 'female' ? 'Femenino' : 'Masculino'} · ${latestBW} kg</span>
            </div>

            <!-- Compact Biometric Profile Form -->
            <div style="background:var(--bg-elevated);padding:12px 14px;border-radius:var(--radius-md);border:1px solid var(--border)" class="stack-sm">
              <div class="grid-3" style="gap:10px">
                <div>
                  <label class="field-label">Peso actual (kg)</label>
                  <input type="number" inputmode="decimal" step="0.1" min="35" max="200" id="prof-weight" value="${latestBW}" class="mono"/>
                </div>
                <div>
                  <label class="field-label">Sexo biológico</label>
                  <select id="prof-sex">
                    <option value="male" ${profile.sex !== 'female' ? 'selected' : ''}>Masculino</option>
                    <option value="female" ${profile.sex === 'female' ? 'selected' : ''}>Femenino</option>
                  </select>
                </div>
                <div>
                  <label class="field-label">Edad (años)</label>
                  <input type="number" inputmode="numeric" step="1" min="14" max="95" id="prof-age" value="${profile.age ?? ''}" placeholder="Ej. 28" class="mono"/>
                </div>
              </div>

              <div class="grid-3" style="gap:10px;align-items:end">
                <div>
                  <label class="field-label">FC reposo (bpm · opc.)</label>
                  <input type="number" inputmode="numeric" step="1" min="30" max="110" id="prof-rhr" value="${profile.restingHR ?? ''}" placeholder="Ej. 52 (Karvonen)" class="mono"/>
                </div>
                <div>
                  <label class="field-label">FC máx. medida (bpm · opc.)</label>
                  <input type="number" inputmode="numeric" step="1" min="120" max="230" id="prof-mhr" value="${profile.maxHR ?? ''}" placeholder="${profile.age ? `Tanaka: ${Math.round(208 - 0.7 * profile.age)}` : 'Auto Tanaka'}" class="mono"/>
                </div>
                <div>
                  <button class="btn-primary" id="btn-save-profile" style="width:100%">Guardar perfil</button>
                </div>
              </div>

              <!-- Heart Rate Zones Cheat Sheet -->
              <div style="padding-top:8px;border-top:1px solid var(--border)" class="stack-sm">
                <div class="row-between wrap" style="font-size:11.5px;gap:6px">
                  <strong style="color:var(--text-secondary)">Zonas Cardíacas (Z1–Z5 · bpm)</strong>
                  ${hrZones.valid ? `
                    <span class="mono" style="color:var(--accent)">FCmáx ${hrZones.maxHR} bpm (${hrZones.maxHRSourceLabel}) · ${hrZones.methodLabel}</span>
                  ` : ''}
                </div>
                ${buildHRZonesStripHTML(hrZones)}
              </div>
            </div>

            <!-- Bodyweight Historical Log -->
            <div class="stack-sm">
              <strong style="font-size:13px">Historial de peso corporal (por fecha de sesión)</strong>
              <div class="row wrap" style="gap:10px">
                <div style="width:140px">
                  <label class="field-label">Fecha</label>
                  <input type="date" id="bw-date" value="${S.todayISO()}"/>
                </div>
                <div style="width:120px">
                  <label class="field-label">Peso (kg)</label>
                  <input type="number" inputmode="decimal" step="0.1" id="bw-val" value="${latestBW}" class="mono"/>
                </div>
                <div style="align-self:flex-end">
                  <button class="btn-secondary" id="btn-add-bw">Registrar en fecha</button>
                </div>
              </div>
              ${C.renderLineChart({ points: bwPts, color: '#38bdf8', unit: ' kg', height: 155, emptyMessage: 'Registra tu peso corporal.' })}
            </div>

            <div style="padding-top:12px;border-top:1px solid var(--border)" class="row-between wrap">
              <div>
                <strong style="font-size:13px">Objetivo de sesiones por semana (para racha semanal)</strong>
                <div style="font-size:11.5px;color:var(--text-muted)">Actual: ${state.settings.weeklySessionGoal || 4} sesiones/semana</div>
              </div>
              <div class="row">
                <input type="number" inputmode="numeric" id="set-weekly-goal" min="1" max="14" value="${state.settings.weeklySessionGoal || 4}" class="mono" style="width:72px"/>
                <button class="btn-secondary btn-sm" id="btn-save-goal">Guardar</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Progreso, Predicciones y Archivo</h1>
          <p class="page-subtitle">Motor analítico con rigor científico, nivel deportivo, sincronización OneDrive y copias de seguridad</p>
        </div>
        <div class="header-actions">
          <div class="tabs">
            <button class="tab-btn ${subTab === 'running' ? 'active' : ''}" data-prog-sub="running">Carrera (VDOT · Riegel · Seiler)</button>
            <button class="tab-btn ${subTab === 'strength' ? 'active' : ''}" data-prog-sub="strength">Fuerza e Hipertrofia</button>
            <button class="tab-btn ${subTab === 'xp' ? 'active' : ''}" data-prog-sub="xp">Nivel, XP y API</button>
            <button class="tab-btn ${subTab === 'archive' ? 'active' : ''}" data-prog-sub="archive">Archivo y Backups</button>
          </div>
        </div>
      </div>

      ${subTab === 'running' ? buildRunningTab() : (subTab === 'strength' ? buildStrengthTab() : (subTab === 'xp' ? buildXPWebhookTab() : buildArchiveTab()))}
    `;

    // Wire Sub-tabs
    container.querySelectorAll('[data-prog-sub]').forEach(b => {
      b.onclick = () => { uiState.progSubTab = b.dataset.progSub; app.render(); };
    });

    // Running Tab Events
    container.querySelector('#prog-log-run')?.addEventListener('click', () => window.TENSOR.Modals.openQuickLog({ discipline: 'running' }));
    container.querySelector('#btn-run-edit-profile')?.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      uiState.progSubTab = 'archive';
      app.render();
      setTimeout(() => document.getElementById('prof-weight')?.focus(), 40);
    });
    container.querySelectorAll('[data-toggle-run-pred]').forEach(chk => {
      chk.onchange = () => {
        const [sessionId, runIdx] = chk.dataset.toggleRunPred.split(':');
        app.toggleRunPredictionFlag(sessionId, Number(runIdx), chk.checked);
      };
    });

    // Strength Tab Events
    container.querySelector('#prog-ex-select')?.addEventListener('change', (ev) => {
      uiState.progExId = ev.target.value;
      app.render();
    });
    container.querySelector('#prog-log-gk')?.addEventListener('click', () => window.TENSOR.Modals.openQuickLog({ discipline: 'goalkeeper' }));
    container.querySelectorAll('[data-prog-open-ex]').forEach(el => {
      el.onclick = () => window.TENSOR.Modals.openExerciseDetail(el.dataset.progOpenEx);
    });

    // XP / Webhook Tab Events
    container.querySelector('#btn-open-xp-rules')?.addEventListener('click', () => window.TENSOR.Modals.openXPRulesModal());
    container.querySelector('#wh-save')?.addEventListener('click', () => {
      app.updateSettings({
        webhookEnabled: Boolean(container.querySelector('#wh-enabled').checked),
        webhookUrl: container.querySelector('#wh-url').value.trim()
      });
    });
    container.querySelector('#wh-test')?.addEventListener('click', () => app.emitTestWebhookEvent());

    // Archive Tab Events — GitHub Gist Cloud Sync
    container.querySelector('#btn-gist-toggle-token')?.addEventListener('click', () => {
      const inp = container.querySelector('#gist-token-in');
      if (inp) inp.type = inp.type === 'password' ? 'text' : 'password';
    });
    container.querySelector('#btn-gist-save')?.addEventListener('click', () => {
      const rawUrl = container.querySelector('#gist-url-in')?.value || '';
      const rawTok = container.querySelector('#gist-token-in')?.value || '';
      app.configureGistSync(rawUrl, rawTok);
    });
    container.querySelector('#btn-gist-sync-now')?.addEventListener('click', () => app.syncGistManual());
    container.querySelector('#btn-gist-disconnect')?.addEventListener('click', () => app.disconnectGistSync());

    // Archive Tab Events — OneDrive & Backups
    container.querySelector('#btn-link-new-json')?.addEventListener('click', () => app.linkNewOneDriveJson());
    container.querySelector('#btn-link-open-json')?.addEventListener('click', () => app.openOneDriveJson());
    container.querySelector('#btn-sync-now')?.addEventListener('click', () => app.forceSyncOneDrive());
    container.querySelector('#btn-exp-json')?.addEventListener('click', () => window.TENSOR.DB.exportJSON(state));
    container.querySelector('#btn-exp-csv-str')?.addEventListener('click', () => window.TENSOR.DB.exportStrengthCSV(state));
    container.querySelector('#btn-exp-csv-run')?.addEventListener('click', () => window.TENSOR.DB.exportCardioCSV(state));
    container.querySelector('#btn-exp-csv-other')?.addEventListener('click', () => window.TENSOR.DB.exportOtherCSV(state));
    container.querySelector('#btn-exp-csv-sk')?.addEventListener('click', () => window.TENSOR.DB.exportSkillsCSV(state));
    container.querySelector('#in-imp-json')?.addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (file) app.importJsonFile(file);
      ev.target.value = ''; // Allows re-importing same filename cleanly
    });
    container.querySelector('#btn-recalc-disciplines')?.addEventListener('click', () => app.recalculatePastSessionDisciplines());
    container.querySelector('#arch-load-demo')?.addEventListener('click', () => app.loadDemoData());
    container.querySelector('#arch-clear-all')?.addEventListener('click', () => app.clearAllData());

    container.querySelector('#btn-save-profile')?.addEventListener('click', () => {
      app.updateAthleteProfile({
        weightKg: container.querySelector('#prof-weight')?.value,
        sex: container.querySelector('#prof-sex')?.value,
        age: container.querySelector('#prof-age')?.value,
        restingHR: container.querySelector('#prof-rhr')?.value,
        maxHR: container.querySelector('#prof-mhr')?.value
      });
    });

    container.querySelector('#btn-add-bw')?.addEventListener('click', () => {
      const date = container.querySelector('#bw-date').value;
      const weight = parseFloat(container.querySelector('#bw-val').value);
      if (date && weight >= 35 && weight <= 200) app.addBodyweightEntry(date, weight);
      else app.toast('Introduce un peso válido (35–200 kg).', 'warn');
    });
    container.querySelector('#btn-save-goal')?.addEventListener('click', () => {
      const g = parseInt(container.querySelector('#set-weekly-goal').value, 10);
      if (g >= 1 && g <= 14) app.updateSettings({ weeklySessionGoal: g });
    });

    app.bindChartTooltips(container);
  }

  /* ==========================================================================
     DAY DETAIL SLIDE-OVER DRAWER (Opens on Calendar click / Recent click)
     ========================================================================== */
  function renderDayDrawer(isoDate, state) {
    const app = window.TENSOR.App;
    const exMap = Object.fromEntries(state.exercises.map(e => [e.id, e]));
    const defaultBw = S.getLatestBodyweight(state.bodyweightLog, 75);
    const bw = S.getBodyweightAtDate(state.bodyweightLog, isoDate, defaultBw);
    const hrZones = S.computeHeartRateZones(state.profile);
    const daySessions = state.sessions.filter(s => s.date === isoDate);
    const runTags = window.TENSOR.SPORT_REGISTRY.running.sessionTags;

    const drawerContent = document.getElementById('day-drawer-content');
    drawerContent.innerHTML = `
      <div class="row-between">
        <div>
          <h2 style="margin:0;font-size:17px">${S.formatDateES(isoDate)}</h2>
          <span class="card-subtitle">${daySessions.length} sesión(es) registrada(s) · PC ref. ${bw} kg</span>
        </div>
        <button class="icon-btn" id="drawer-close">✕</button>
      </div>

      <button class="btn-primary btn-sm" id="drawer-add-session">+ Añadir sesión en este día</button>

      ${daySessions.length === 0 ? `
        <div class="empty-state">Día de descanso o sin entrenamientos registrados.</div>
      ` : daySessions.map(s => `
        <div class="card stack-sm" style="background:var(--bg-elevated);padding:14px 16px">
          <div class="row-between wrap">
            <div class="row" style="gap:6px">${disciplineBadges(s.disciplines)}</div>
            <div class="row" style="gap:4px">
              <span class="mono" style="font-size:11.5px;color:${(s.xpEarned || 0) > 0 ? 'var(--calisthenics)' : 'var(--text-muted)'}">${(s.xpEarned || 0) > 0 ? `+${s.xpEarned} XP` : '0 XP'}</span>
              <button class="btn-ghost btn-sm" data-edit-ses="${s.id}">Editar</button>
              <button class="btn-ghost btn-sm" style="color:#f87171" data-del-ses="${s.id}">Borrar</button>
            </div>
          </div>

          <strong style="font-size:15px">${esc(s.title)}</strong>
          ${s.notes ? `<div style="font-size:12.5px;color:var(--text-secondary)">${esc(s.notes)}</div>` : ''}

          <!-- Strength / Calisthenics Blocks -->
          ${(s.strengthEntries || []).map(entry => {
            const ex = exMap[entry.exerciseId];
            if (!ex) return '';
            const m = S.computeExerciseEntryMetrics(entry, ex, bw);
            const isWarmupOnly = (ex.discipline === 'gym' || ex.discipline === 'calisthenics') && m.effectiveSetsCount === 0;
            const breakdownPrefix = m.warmupSetsCount > 0 && m.effectiveSetsCount > 0
              ? `${m.effectiveSetsCount} ef. + ${m.warmupSetsCount} cal. · `
              : '';
            const metricSummary = isWarmupOnly
              ? `Solo calentamiento (${m.warmupSetsCount} ser. RPE ≤ 5)`
              : breakdownPrefix + (ex.type === 'timed_speed'
                  ? `Mejor ${m.bestTimeSec}s · Media ${m.avgTimeSec}s`
                  : (ex.type === 'isometric'
                      ? `Máx. ${m.maxHold}s · Tot. ${m.totalHold}s`
                      : (ex.plyoContactsPerRep
                          ? `${m.plyoContacts} contactos plio`
                          : ((ex.discipline === 'goalkeeper' || ex.type === 'bodyweight') ? `Máx. ${m.maxReps} reps · Tot. ${m.totalReps}` : `1RM est. ${m.best1RM} kg`))));
            let effIdx = 0;
            return `
              <div style="background:var(--bg-input);padding:10px 12px;border-radius:8px;border:1px solid var(--border)">
                <div class="row-between wrap" style="margin-bottom:5px;gap:6px">
                  <strong style="font-size:13px;cursor:pointer;text-decoration:underline;text-decoration-color:var(--border-strong)" data-drawer-ex="${ex.id}">${esc(ex.name)}</strong>
                  <span class="mono" style="font-size:11.5px;color:var(--text-muted)">${metricSummary}</span>
                </div>
                <div class="mono" style="font-size:12px;color:var(--text-secondary);display:flex;flex-wrap:wrap;gap:6px">
                  ${entry.sets.map(st => {
                    const isW = S.isWarmupSet(st, ex);
                    const isAssist = !isW && (Number(st.weight) || 0) < 0;
                    const valStr = S.formatSetBadgeText(st, ex);
                    const label = isW ? 'CAL' : `S${++effIdx}`;
                    const badgeCls = isW ? 'badge-warmup' : (isAssist ? 'badge-assist' : 'badge-muted');
                    return `<span class="badge ${badgeCls}">${label}: ${valStr}${st.rpe ? ` @${st.rpe}` : ''}</span>`;
                  }).join('')}
                </div>
              </div>
            `;
          }).join('')}

          <!-- Endurance / Running Blocks -->
          ${(s.enduranceEntries || []).map(r => {
            const pace = r.distanceKm > 0 ? S.formatPace(r.durationSec / r.distanceKm) : '—';
            const vdot = S.computeVDOT(r.distanceKm, r.durationSec);
            const tag = runTags[r.sessionTag] || runTags.z2;
            return `
              <div style="background:var(--bg-input);padding:10px 12px;border-radius:8px;border:1px solid var(--running-border)">
                <div class="row-between wrap" style="margin-bottom:6px">
                  <span class="badge badge-running">${esc(tag.label)}</span>
                  <span class="badge ${r.useForPrediction ? 'badge-calisthenics' : 'badge-muted'}">
                    ${r.useForPrediction ? 'Usado en predictor' : 'Excluido del predictor'}
                  </span>
                </div>
                <div class="grid-3 mono" style="gap:8px;font-size:13px">
                  <div><span style="color:var(--text-muted);font-size:11px;display:block">Distancia</span><strong>${r.distanceKm} km</strong></div>
                  <div><span style="color:var(--text-muted);font-size:11px;display:block">Tiempo</span><strong>${S.formatTime(r.durationSec)}</strong></div>
                  <div><span style="color:var(--text-muted);font-size:11px;display:block">Ritmo</span><strong>${pace}</strong></div>
                </div>
                <div class="mono" style="font-size:11.5px;color:var(--text-muted);margin-top:6px">
                  ${r.avgHR ? (() => {
                    const hz = S.classifyHeartRateZone(r.avgHR, hrZones);
                    return `FC ${r.avgHR} bpm${hz ? ` (${hz.code})` : ''} · `;
                  })() : ''}${r.rpe ? `RPE ${r.rpe} · ` : ''}${vdot ? `VDOT eq. ${vdot}` : ''}
                </div>
                ${r.notes ? `<div style="font-size:12px;color:var(--text-secondary);margin-top:4px">${esc(r.notes)}</div>` : ''}
              </div>
            `;
          }).join('')}

          <!-- Otros (Free Sport / Matches / Hiking / Cycling) Blocks -->
          ${(s.otherEntries || []).map(o => {
            const sub = window.TENSOR.OTHER_SUBTYPES?.[o.subtype] || { label: 'Deporte libre', icon: '⚡' };
            const mins = Math.max(0, Number(o.durationMin) || 0);
            const rpe = Math.min(10, Math.max(1, Number(o.rpe) || 6));
            const au = Math.round(mins * rpe);
            return `
              <div style="background:var(--bg-input);padding:10px 12px;border-radius:8px;border:1px solid var(--other-border)">
                <div class="row-between wrap" style="margin-bottom:6px;gap:6px">
                  <div class="row wrap" style="gap:6px">
                    <span class="badge badge-other">${sub.icon} ${esc(sub.label)}</span>
                    ${o.customLabel ? `<strong style="font-size:13px">${esc(o.customLabel)}</strong>` : ''}
                  </div>
                  <span class="badge badge-muted mono">${au} AU</span>
                </div>
                <div class="grid-3 mono" style="gap:8px;font-size:13px">
                  <div><span style="color:var(--text-muted);font-size:11px;display:block">Duración</span><strong>${mins} min</strong></div>
                  <div><span style="color:var(--text-muted);font-size:11px;display:block">Esfuerzo</span><strong>RPE ${rpe}</strong></div>
                  <div><span style="color:var(--text-muted);font-size:11px;display:block">${o.distanceKm ? 'Distancia (libre)' : 'Carga interna'}</span><strong>${o.distanceKm ? `${o.distanceKm} km` : `${au} AU`}</strong></div>
                </div>
                ${(o.matchResult || o.matchStats) ? `
                  <div class="row wrap" style="gap:10px;font-size:12px;color:#f9a8d4;margin-top:6px">
                    ${o.matchResult ? `<span><strong>Resultado:</strong> ${esc(o.matchResult)}</span>` : ''}
                    ${o.matchStats ? `<span><strong>Stats:</strong> ${esc(o.matchStats)}</span>` : ''}
                  </div>
                ` : ''}
                ${o.notes ? `<div style="font-size:12px;color:var(--text-secondary);margin-top:5px">${esc(o.notes)}</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      `).join('')}
    `;

    drawerContent.querySelector('#drawer-close').onclick = () => app.closeDayDrawer();
    drawerContent.querySelector('#drawer-add-session').onclick = () => {
      app.closeDayDrawer();
      window.TENSOR.Modals.openQuickLog({ date: isoDate });
    };
    drawerContent.querySelectorAll('[data-edit-ses]').forEach(b => {
      b.onclick = () => {
        app.closeDayDrawer();
        window.TENSOR.Modals.openQuickLog({ sessionId: b.dataset.editSes });
      };
    });
    drawerContent.querySelectorAll('[data-del-ses]').forEach(b => {
      b.onclick = async () => {
        if (confirm('¿Eliminar esta sesión definitivamente?')) {
          await app.deleteSession(b.dataset.delSes);
          renderDayDrawer(isoDate, app.getState());
        }
      };
    });
    drawerContent.querySelectorAll('[data-drawer-ex]').forEach(el => {
      el.onclick = () => window.TENSOR.Modals.openExerciseDetail(el.dataset.drawerEx);
    });
  }

  return {
    renderDashboard,
    renderCalendarView,
    renderSkillsView,
    renderProgressView,
    renderDayDrawer
  };
})();
