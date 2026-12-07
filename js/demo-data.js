/* ==========================================================================
   TENSOR — 6-Week Realistic Demo Dataset Generator (1-click load / 1-click clear)
   ========================================================================== */

window.TENSOR = window.TENSOR || {};

window.TENSOR.DemoData = (function () {
  function daysAgoISO(n) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - n);
    return window.TENSOR.Science.toISODate(d);
  }

  function buildDemoState(baseState) {
    const uid = window.TENSOR.DB.uid;
    const calcXP = window.TENSOR.Science.calculateSessionXP;

    const bodyweightLog = [
      { id: uid('bw'), date: daysAgoISO(42), weight: 76.4 },
      { id: uid('bw'), date: daysAgoISO(28), weight: 75.8 },
      { id: uid('bw'), date: daysAgoISO(14), weight: 75.3 },
      { id: uid('bw'), date: daysAgoISO(2),  weight: 74.9 }
    ];

    const sessions = [];

    // Helper to push a session
    function addSession(daysAgo, title, disciplines, strengthEntries = [], enduranceEntries = [], notes = '') {
      const s = {
        id: uid('ses'),
        date: daysAgoISO(daysAgo),
        title,
        disciplines,
        strengthEntries,
        enduranceEntries,
        notes,
        xpEarned: 0
      };
      s.xpEarned = calcXP(s);
      sessions.push(s);
    }

    // 6 weeks of progressive Calisthenics, Gym, and Polarized Running (with some multi-discipline days!)
    const weeks = [5, 4, 3, 2, 1, 0];
    weeks.forEach((wIdx, progStep) => {
      const baseDay = wIdx * 7; // 35, 28, 21, 14, 7, 0

      // 1) Calisthenics Skills + Weighted Pull (progressive overload each week)
      const pullAdd = 10 + progStep * 2; // +10kg -> +20kg
      const flHold = 11 + progStep * 1;  // 11s -> 16s
      const hsHold = 12 + progStep * 2;  // 12s -> 22s
      const lsHold = 15 + progStep * 2;  // 15s -> 25s
      if (baseDay + 5 >= 0) {
        addSession(
          baseDay + 5,
          'Calistenia · Skills + Tirón Lastrado',
          ['calisthenics'],
          [
            { exerciseId: 'handstand_free', discipline: 'calisthenics', sets: [
              { weight: 0, reps: 0, seconds: hsHold - 2, rpe: 7.5 },
              { weight: 0, reps: 0, seconds: hsHold, rpe: 8 },
              { weight: 0, reps: 0, seconds: hsHold - 1, rpe: 8 },
              { weight: 0, reps: 0, seconds: hsHold - 3, rpe: 8.5 }
            ]},
            { exerciseId: 'front_lever_tuck', discipline: 'calisthenics', sets: [
              { weight: 0, reps: 0, seconds: flHold, rpe: 8 },
              { weight: 0, reps: 0, seconds: flHold, rpe: 8.5 },
              { weight: 0, reps: 0, seconds: flHold - 1, rpe: 8.5 },
              { weight: 0, reps: 0, seconds: flHold - 2, rpe: 9 }
            ]},
            { exerciseId: 'pullup_weighted', discipline: 'calisthenics', sets: [
              { weight: pullAdd, reps: 6, seconds: 0, rpe: 8 },
              { weight: pullAdd, reps: 6, seconds: 0, rpe: 8.5 },
              { weight: pullAdd, reps: 5 + (progStep % 2), seconds: 0, rpe: 9 },
              { weight: pullAdd, reps: 5, seconds: 0, rpe: 9 }
            ]},
            { exerciseId: 'lsit_hold', discipline: 'calisthenics', sets: [
              { weight: 0, reps: 0, seconds: lsHold, rpe: 8 },
              { weight: 0, reps: 0, seconds: lsHold - 2, rpe: 8.5 },
              { weight: 0, reps: 0, seconds: lsHold - 3, rpe: 9 }
            ]}
          ],
          [],
          'Buenas sensaciones escapulares en Front Lever y línea cada vez más firme en pino libre.'
        );
      }

      // 2) Combined day: Gym Upper + Easy Z2 Run (demonstrates dual-color calendar & Z2 excluded from predictions)
      const benchW = 72.5 + progStep * 2.5; // 72.5 -> 85kg
      const rowW = 67.5 + progStep * 2.5;
      const ohpW = 45 + progStep * 1.5;
      const dipAdd = 15 + progStep * 2.5;
      if (baseDay + 4 >= 0) {
        addSession(
          baseDay + 4,
          'Gimnasio Torso + Rodaje Zona 2',
          ['gym', 'running'],
          [
            { exerciseId: 'bench_press', discipline: 'gym', sets: [
              { weight: benchW, reps: 6, seconds: 0, rpe: 8 },
              { weight: benchW, reps: 6, seconds: 0, rpe: 8.5 },
              { weight: benchW, reps: 6, seconds: 0, rpe: 8.5 },
              { weight: benchW, reps: 5, seconds: 0, rpe: 9 }
            ]},
            { exerciseId: 'barbell_row', discipline: 'gym', sets: [
              { weight: rowW, reps: 8, seconds: 0, rpe: 8 },
              { weight: rowW, reps: 8, seconds: 0, rpe: 8 },
              { weight: rowW, reps: 8, seconds: 0, rpe: 8.5 }
            ]},
            { exerciseId: 'ohp_barbell', discipline: 'gym', sets: [
              { weight: ohpW, reps: 8, seconds: 0, rpe: 8 },
              { weight: ohpW, reps: 8, seconds: 0, rpe: 8.5 },
              { weight: ohpW, reps: 7, seconds: 0, rpe: 9 }
            ]},
            { exerciseId: 'dip_weighted', discipline: 'calisthenics', sets: [
              { weight: dipAdd, reps: 8, seconds: 0, rpe: 8 },
              { weight: dipAdd, reps: 8, seconds: 0, rpe: 8.5 },
              { weight: dipAdd, reps: 8, seconds: 0, rpe: 9 }
            ]},
            { exerciseId: 'face_pull', discipline: 'gym', sets: [
              { weight: 22.5, reps: 15, seconds: 0, rpe: 7.5 },
              { weight: 22.5, reps: 15, seconds: 0, rpe: 8 },
              { weight: 22.5, reps: 15, seconds: 0, rpe: 8 }
            ]},
            { exerciseId: 'bicep_curl', discipline: 'gym', sets: [
              { weight: 32.5, reps: 10, seconds: 0, rpe: 8 },
              { weight: 32.5, reps: 10, seconds: 0, rpe: 8.5 }
            ]}
          ],
          [
            {
              sport: 'running',
              sessionTag: 'z2',
              useForPrediction: false, // Strictly excluded by default!
              distanceKm: 7.5 + (progStep % 2) * 0.5,
              durationSec: Math.round((7.5 + (progStep % 2) * 0.5) * 342), // ~5:42/km smooth Z2
              avgHR: 141,
              rpe: 4,
              notes: 'Volcado desde Strava · Respiración nasal cómoda en Zona 2.'
            }
          ],
          'Día combinado: fuerza de empuje por la mañana y rodaje regenerativo suave por la tarde.'
        );
      }

      // 3) Quality Run (alternates Tempo / Intervals / 5K Test — INCLUDED in VDOT/Riegel predictions)
      if (baseDay + 2 >= 0) {
        let tag = 'tempo';
        let dist = 6.0;
        let dur = 1605 - progStep * 14; // improving tempo pace
        let titleRun = 'Carrera · Tempo Umbral';
        let noteRun = 'Bloque continuo a ritmo de umbral (T-pace).';
        if (progStep === 2) {
          tag = 'intervals'; dist = 5.0; dur = 1285; titleRun = 'Carrera · Series 5×1000m';
          noteRun = 'Series de 1000m en pista (tiempo efectivo de trabajo).';
        } else if (progStep === 4) {
          tag = 'race_test'; dist = 5.0; dur = 1242; titleRun = 'Carrera · Test 5K Máximo';
          noteRun = 'Test oficial de 5K en llano (20:42 · 4:08/km).';
        } else if (progStep === 5) {
          tag = 'tempo'; dist = 7.0; dur = 1825; titleRun = 'Carrera · Tempo 7K Sostenido';
          noteRun = 'Ritmo firme controlado a 4:21/km, gran eficiencia.';
        }

        addSession(
          baseDay + 2,
          titleRun,
          ['running'],
          [],
          [
            {
              sport: 'running',
              sessionTag: tag,
              useForPrediction: true,
              distanceKm: dist,
              durationSec: dur,
              avgHR: tag === 'race_test' ? 178 : 168,
              rpe: tag === 'race_test' ? 9.5 : 8,
              notes: noteRun
            }
          ],
          noteRun
        );
      }

      // 4) Gym Lower + Muscle-Up + Goalkeeper Preventive Blindaje (Copenhagen + Nordic)
      const squatW = 97.5 + progStep * 2.5; // 97.5 -> 110kg
      const rdlW = 87.5 + progStep * 2.5;
      if (baseDay + 1 >= 0) {
        addSession(
          baseDay + 1,
          'Pierna Gimnasio + Blindaje Portero',
          ['gym', 'calisthenics', 'goalkeeper'],
          [
            { exerciseId: 'high_pullup', discipline: 'calisthenics', sets: [
              { weight: 0, reps: 5, seconds: 0, rpe: 8 },
              { weight: 0, reps: 5, seconds: 0, rpe: 8 },
              { weight: 0, reps: 5, seconds: 0, rpe: 8.5 },
              { weight: 0, reps: 5, seconds: 0, rpe: 8.5 }
            ]},
            { exerciseId: 'barbell_squat', discipline: 'gym', sets: [
              { weight: squatW, reps: 6, seconds: 0, rpe: 8 },
              { weight: squatW, reps: 6, seconds: 0, rpe: 8.5 },
              { weight: squatW, reps: 6, seconds: 0, rpe: 8.5 },
              { weight: squatW, reps: 6, seconds: 0, rpe: 9 }
            ]},
            { exerciseId: 'rdl_barbell', discipline: 'gym', sets: [
              { weight: rdlW, reps: 8, seconds: 0, rpe: 8 },
              { weight: rdlW, reps: 8, seconds: 0, rpe: 8 },
              { weight: rdlW, reps: 8, seconds: 0, rpe: 8.5 }
            ]},
            { exerciseId: 'gk_copenhagen_adductor', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 0, seconds: 22 + progStep * 2, rpe: 7.5 },
              { weight: 0, reps: 0, seconds: 22 + progStep * 2, rpe: 8 },
              { weight: 0, reps: 0, seconds: 22 + progStep * 2, rpe: 8 }
            ]},
            { exerciseId: 'gk_nordic_hamstring', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 5 + Math.floor(progStep / 2), seconds: 0, rpe: 8 },
              { weight: 0, reps: 5 + Math.floor(progStep / 2), seconds: 0, rpe: 8.5 },
              { weight: 0, reps: 5, seconds: 0, rpe: 8.5 }
            ]},
            { exerciseId: 'calf_raise', discipline: 'gym', sets: [
              { weight: 65, reps: 14, seconds: 0, rpe: 8 },
              { weight: 65, reps: 14, seconds: 0, rpe: 8.5 },
              { weight: 65, reps: 14, seconds: 0, rpe: 8.5 }
            ]},
            { exerciseId: 'hanging_leg_raise', discipline: 'calisthenics', sets: [
              { weight: 0, reps: 12, seconds: 0, rpe: 8 },
              { weight: 0, reps: 12, seconds: 0, rpe: 8.5 },
              { weight: 0, reps: 11, seconds: 0, rpe: 9 }
            ]}
          ],
          [],
          'Dominadas explosivas frescas, sentadilla sólida y blindaje preventivo de aductores/isquios.'
        );
      }

      // 4b) Goalkeeper Explosive Plyometrics & COD Agility (48h+ away from heavy legs!)
      if (baseDay + 3 >= 0) {
        const proAgTime = Math.round((4.78 - progStep * 0.06) * 100) / 100; // 4.78s -> 4.48s
        const sprintTime = Math.round((1.99 - progStep * 0.03) * 100) / 100; // 1.99s -> 1.84s
        addSession(
          baseDay + 3,
          'Portero · Pliometría Lateral y Agilidad COD',
          ['goalkeeper'],
          [
            { exerciseId: 'gk_pogo_jumps', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 10, seconds: 0, rpe: 7 },
              { weight: 0, reps: 10, seconds: 0, rpe: 7.5 }
            ]},
            { exerciseId: 'gk_skater_jumps', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 6, seconds: 0, rpe: 8 },
              { weight: 0, reps: 6, seconds: 0, rpe: 8 },
              { weight: 0, reps: 6, seconds: 0, rpe: 8.5 }
            ]},
            { exerciseId: 'gk_lateral_hops', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 8, seconds: 0, rpe: 8 },
              { weight: 0, reps: 8, seconds: 0, rpe: 8 }
            ]},
            { exerciseId: 'gk_pro_agility_5105', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 1, seconds: Math.round((proAgTime + 0.08) * 100) / 100, rpe: 8 },
              { weight: 0, reps: 1, seconds: proAgTime, rpe: 8.5 },
              { weight: 0, reps: 1, seconds: Math.round((proAgTime + 0.04) * 100) / 100, rpe: 8.5 }
            ]},
            { exerciseId: 'gk_short_sprint_10m', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 1, seconds: Math.round((sprintTime + 0.03) * 100) / 100, rpe: 8 },
              { weight: 0, reps: 1, seconds: sprintTime, rpe: 8.5 },
              { weight: 0, reps: 1, seconds: Math.round((sprintTime + 0.02) * 100) / 100, rpe: 8.5 }
            ]}
          ],
          [],
          '54 contactos pliométricos (zona óptima NSCA) + cronos COD con 90s de descanso completo.'
        );
      }

      // 5) Weekend Long Easy Z2 Run + Goalkeeper Mobility (15 min)
      if (baseDay >= 0 && progStep < 5) {
        const longDist = 11 + (progStep % 3);
        addSession(
          baseDay,
          'Carrera Z2 + Movilidad Portero (15 min)',
          ['running', 'goalkeeper'],
          [
            { exerciseId: 'gk_hip_9090', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 0, seconds: 60, rpe: 3 },
              { weight: 0, reps: 0, seconds: 60, rpe: 3 }
            ]},
            { exerciseId: 'gk_frog_stretch', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 0, seconds: 45, rpe: 3 },
              { weight: 0, reps: 0, seconds: 45, rpe: 3 }
            ]},
            { exerciseId: 'gk_worlds_greatest_stretch', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 0, seconds: 45, rpe: 3 },
              { weight: 0, reps: 0, seconds: 45, rpe: 3 }
            ]},
            { exerciseId: 'gk_shoulder_wall_slides', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 10, seconds: 0, rpe: 3 },
              { weight: 0, reps: 10, seconds: 0, rpe: 3 }
            ]}
          ],
          [
            {
              sport: 'running',
              sessionTag: 'z2',
              useForPrediction: false, // Excluded by default!
              distanceKm: longDist,
              durationSec: Math.round(longDist * 348), // ~5:48/km
              avgHR: 143,
              rpe: 5,
              notes: 'Base aeróbica polarizada (Seiler 80/20). Excluida del predictor de marcas.'
            }
          ],
          'Tirada larga aeróbica + 15 min de movilidad de cadera, aductores y hombros.'
        );
      } else if (baseDay === 0) {
        // Current week mobility recovery session so today's week shows active mobility!
        addSession(
          0,
          'Portero · Movilidad y Estiramientos (15 min)',
          ['goalkeeper'],
          [
            { exerciseId: 'gk_hip_9090', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 0, seconds: 60, rpe: 3 },
              { weight: 0, reps: 0, seconds: 60, rpe: 3 }
            ]},
            { exerciseId: 'gk_frog_stretch', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 0, seconds: 45, rpe: 3 },
              { weight: 0, reps: 0, seconds: 45, rpe: 3 }
            ]},
            { exerciseId: 'gk_ankle_hamstring_mob', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 0, seconds: 45, rpe: 3 },
              { weight: 0, reps: 0, seconds: 45, rpe: 3 }
            ]},
            { exerciseId: 'gk_shoulder_wall_slides', discipline: 'goalkeeper', sets: [
              { weight: 0, reps: 12, seconds: 0, rpe: 3 },
              { weight: 0, reps: 12, seconds: 0, rpe: 3 }
            ]}
          ],
          [],
          'Bloque guiado de movilidad articular y prevención en casa.'
        );
      }
    });

    // Realistic Skill Progress across all 4 trees
    const skillProgress = {
      // Handstand: nodes 1-4 mastered, working on 30s freestanding (hs_5)
      hs_1: { status: 'mastered', masteredDate: daysAgoISO(90), bestValue: '3×50s' },
      hs_2: { status: 'mastered', masteredDate: daysAgoISO(65), bestValue: '3×48s' },
      hs_3: { status: 'mastered', masteredDate: daysAgoISO(45), bestValue: '3×8 limpio' },
      hs_4: { status: 'mastered', masteredDate: daysAgoISO(16), bestValue: '5×12s' },
      hs_5: { status: 'in_progress', bestValue: '22s máx.' },

      // Front Lever: nodes 1-2 mastered, working on Adv. Tuck (fl_3)
      fl_1: { status: 'mastered', masteredDate: daysAgoISO(80), bestValue: '4×10 + 14 dom.' },
      fl_2: { status: 'mastered', masteredDate: daysAgoISO(24), bestValue: '4×18s' },
      fl_3: { status: 'in_progress', bestValue: '4×14s' },

      // Muscle-Up: nodes 1-3 mastered, working on negative/low-bar transitions (mu_4)
      mu_1: { status: 'mastered', masteredDate: daysAgoISO(70), bestValue: '3×11 + 1.42×PC' },
      mu_2: { status: 'mastered', masteredDate: daysAgoISO(30), bestValue: '5×5 esternón' },
      mu_3: { status: 'mastered', masteredDate: daysAgoISO(19), bestValue: '4×12 barra' },
      mu_4: { status: 'in_progress', bestValue: '4×4 negativos 4s' },

      // L-Sit: nodes 1-3 mastered, working on Full Floor L-Sit (ls_4)
      ls_1: { status: 'mastered', masteredDate: daysAgoISO(85), bestValue: '3×50s' },
      ls_2: { status: 'mastered', masteredDate: daysAgoISO(55), bestValue: '4×22s' },
      ls_3: { status: 'mastered', masteredDate: daysAgoISO(22), bestValue: '4×22s' },
      ls_4: { status: 'in_progress', bestValue: '25s máx. (falta 3×20s)' }
    };

    const nextState = {
      ...baseState,
      sessions: sessions.sort((a, b) => b.date.localeCompare(a.date)),
      hiddenExerciseIds: window.TENSOR.DB.computeDefaultHiddenExerciseIds(baseState.exercises, sessions),
      bodyweightLog,
      skillProgress,
      activeSkillIds: ['handstand', 'front_lever', 'muscle_up'],
      events: [
        {
          id: uid('evt'),
          type: 'workout.completed',
          timestamp: new Date().toISOString(),
          source: 'tensor-demo',
          payload: { summary: 'Datos de demostración cargados (6 semanas de progreso real)' },
          dispatched: false
        }
      ],
      settings: {
        ...baseState.settings,
        isDemoLoaded: true
      }
    };

    return nextState;
  }

  return { buildDemoState };
})();
