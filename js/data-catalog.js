/* ==========================================================================
   TENSOR — Static Domain Catalog (Sports, Muscles, Exercises, Skill Trees)
   ========================================================================== */

window.TENSOR = window.TENSOR || {};

window.TENSOR.DISCIPLINES = {
  calisthenics: { id: 'calisthenics', label: 'Calistenia', color: '#10b981', badgeClass: 'badge-calisthenics', dotClass: 'dot-calisthenics' },
  gym:          { id: 'gym',          label: 'Gimnasio',   color: '#f59e0b', badgeClass: 'badge-gym',          dotClass: 'dot-gym' },
  running:      { id: 'running',      label: 'Carrera',    color: '#8b5cf6', badgeClass: 'badge-running',      dotClass: 'dot-running' },
  goalkeeper:   { id: 'goalkeeper',   label: 'Portero',    color: '#3b82f6', badgeClass: 'badge-goalkeeper',   dotClass: 'dot-goalkeeper' },
  other:        { id: 'other',        label: 'Otros',      color: '#ec4899', badgeClass: 'badge-other',        dotClass: 'dot-other' }
};

/* Free Sport / Matches / Routes Subtypes (Isolated from Running VDOT & Hypertrophy engines) */
window.TENSOR.OTHER_SUBTYPES = {
  football_match: { id: 'football_match', label: 'Partido de fútbol', icon: '⚽', defaultMin: 60, defaultRpe: 8,   placeholder: 'Ej. Partido Liga F7 · Portero', hasMatchMeta: true },
  hiking:         { id: 'hiking',         label: 'Ruta / Senderismo', icon: '🥾', defaultMin: 120, defaultRpe: 6,  placeholder: 'Ej. Ruta sierra · +600 m desnivel', hasMatchMeta: false },
  cycling:        { id: 'cycling',        label: 'Bici',              icon: '🚴', defaultMin: 60, defaultRpe: 6.5, placeholder: 'Ej. Rodaje MTB / Carretera', hasMatchMeta: false },
  free_sport:     { id: 'free_sport',     label: 'Deporte libre',     icon: '⚡', defaultMin: 60, defaultRpe: 7,   placeholder: 'Ej. Pádel, natación, baloncesto…', hasMatchMeta: false }
};

/* Goalkeeper Conditioning Blocks & Hybrid Weekly Microcycle Blueprint (0 ball) */
window.TENSOR.GK_BLOCKS = {
  agility:     { id: 'agility',     label: 'Agilidad / COD',        short: 'Agilidad',    color: '#3b82f6', highIntensity: true,  desc: 'Trabajo de pies, frenadas, cambios de dirección y aceleración corta aláctica (sin balón).' },
  plyometrics: { id: 'plyometrics', label: 'Pliometría / Potencia', short: 'Pliometría',  color: '#38bdf8', highIntensity: true,  desc: 'Saltos laterales y verticales (SSC rápido/lento), empuje de estirada y blindaje excéntrico.' },
  prevention:  { id: 'prevention',  label: 'Preventivos / Blindaje', short: 'Preventivos', color: '#34d399', highIntensity: true,  desc: 'Estabilidad de cadera, aductores, isquios y fuerza isométrica de rodilla para proteger al portero.' },
  mobility:    { id: 'mobility',    label: 'Movilidad / Estiramientos', short: 'Movilidad', color: '#60a5fa', highIntensity: false, desc: 'Cadera 90/90, aductores, isquios, tobillo y cintura escapular. Baja fatiga, no infla volumen de hipertrofia.' }
};

window.TENSOR.GK_WEEKLY_GUIDE = {
  rule: 'Respeta ≥48 h de recuperación neural/tendinosa entre Pliometría intensa (40–60 contactos) y sesiones de Pierna pesada o Carrera rápida (Tempo/Series). La Movilidad (15 min) puede combinarse cualquier día.',
  source: 'NSCA Essentials of Strength Training & Conditioning · Periodización concurrente y fatiga del SNC en porteros.',
  days: [
    { day: 'Lun', focus: 'Calistenia + Movilidad Portero', disciplines: ['calisthenics', 'goalkeeper'], note: 'Skills frescas + tirón lastrado. Cierre 15 min Movilidad de cadera/hombro.', isGk: true },
    { day: 'Mar', focus: 'Portero · Pliometría + Gym Torso', disciplines: ['goalkeeper', 'gym'], note: 'Pliometría SIEMPRE al inicio fresco (~50 contactos NSCA) → luego Torso fuerza.', isGk: true },
    { day: 'Mié', focus: 'Carrera · Rodaje Zona 2', disciplines: ['running'], note: 'Base aeróbica suave (descarga neural de tren inferior entre bloques explosivos).', isGk: false },
    { day: 'Jue', focus: 'Pierna Gym + Blindaje Portero', disciplines: ['gym', 'goalkeeper'], note: '48 h después de pliometría. Sentadilla/RDL + Copenhagen Adductor y Nordic.', isGk: true },
    { day: 'Vie', focus: 'Portero · Agilidad/COD + Calistenia', disciplines: ['goalkeeper', 'calisthenics'], note: 'Agilidad y velocidad corta aláctica (15–25 min fresco) + empuje calistenia.', isGk: true },
    { day: 'Sáb', focus: 'Carrera Calidad (Tempo / Series)', disciplines: ['running'], note: '48 h después de pierna pesada. Sesión válida para VDOT/Riegel.', isGk: false },
    { day: 'Dom', focus: 'Descanso / Movilidad + Z2 opcional', disciplines: ['goalkeeper', 'running'], note: 'Recuperación activa: 15 min estiramientos de portero o tirada larga Z2.', isGk: true }
  ]
};

/* Modular Endurance Sport Registry: adding cycling/swimming/rowing needs ZERO DB schema changes */
window.TENSOR.SPORT_REGISTRY = {
  running: {
    id: 'running',
    discipline: 'running',
    label: 'Carrera',
    enabled: true,
    color: '#8b5cf6',
    distanceUnit: 'km',
    paceUnit: 'min/km',
    predictors: ['riegel', 'vdot'],
    sessionTags: {
      z2:        { id: 'z2',        label: 'Zona 2 / Rodaje suave', seilerZone: 'low',      defaultUseForPrediction: false, desc: 'Suma base aeróbica y consistencia. Excluido por defecto del predictor para no contaminar VDOT/Riegel.' },
      tempo:     { id: 'tempo',     label: 'Tempo / Umbral',        seilerZone: 'moderate', defaultUseForPrediction: true,  desc: 'Ritmo sostenido cerca del umbral de lactato (T-pace).' },
      intervals: { id: 'intervals', label: 'Series / VO2max',       seilerZone: 'high',     defaultUseForPrediction: true,  desc: 'Repeticiones de alta intensidad orientadas a potencia aeróbica (I-pace).' },
      race_test: { id: 'race_test', label: 'Test / Competición',    seilerZone: 'high',     defaultUseForPrediction: true,  desc: 'Esfuerzo máximo medido (3K, 5K, 10K…). Máxima fiabilidad predictiva.' }
    }
  },
  cycling: {
    id: 'cycling',
    discipline: 'running',
    label: 'Ciclismo (Módulo listo)',
    enabled: false,
    color: '#3b82f6',
    distanceUnit: 'km',
    paceUnit: 'km/h',
    predictors: ['ftp'],
    extraMetrics: ['avgPowerW', 'elevationGainM'],
    sessionTags: {
      z2:        { id: 'z2',        label: 'Zona 2 / Fondo',        seilerZone: 'low',      defaultUseForPrediction: false, desc: 'Rodaje aeróbico de base.' },
      tempo:     { id: 'tempo',     label: 'Sweet Spot / Tempo',    seilerZone: 'moderate', defaultUseForPrediction: true,  desc: 'Bloques sostenidos 84–94 % FTP.' },
      intervals: { id: 'intervals', label: 'Intervalos VO2max',     seilerZone: 'high',     defaultUseForPrediction: true,  desc: 'Series >105 % FTP.' },
      race_test: { id: 'race_test', label: 'Test FTP 20m / Puerto', seilerZone: 'high',     defaultUseForPrediction: true,  desc: 'Test de potencia funcional.' }
    }
  }
};

/* 14 Anatomical Muscle Groups + Schoenfeld/Helms Weekly Effective Set Benchmarks */
window.TENSOR.MUSCLE_GROUPS = {
  shoulders_front:  { id: 'shoulders_front',  label: 'Hombros (Ant./Lat.)',   view: 'front', mev: 6,  mavMin: 10, mavMax: 18, mrv: 22 },
  chest:            { id: 'chest',            label: 'Pectorales',            view: 'front', mev: 8,  mavMin: 10, mavMax: 20, mrv: 22 },
  biceps:           { id: 'biceps',           label: 'Bíceps',                view: 'front', mev: 6,  mavMin: 10, mavMax: 18, mrv: 22 },
  forearms:         { id: 'forearms',         label: 'Antebrazos y Agarre',   view: 'front', mev: 4,  mavMin: 6,  mavMax: 14, mrv: 18 },
  core:             { id: 'core',             label: 'Core y Abdomen',        view: 'front', mev: 4,  mavMin: 8,  mavMax: 16, mrv: 20 },
  quads:            { id: 'quads',            label: 'Cuádriceps',            view: 'front', mev: 8,  mavMin: 10, mavMax: 18, mrv: 20 },
  calves:           { id: 'calves',           label: 'Gemelos',               view: 'both',  mev: 6,  mavMin: 8,  mavMax: 16, mrv: 20 },
  traps_upper_back: { id: 'traps_upper_back', label: 'Trapecio / Espalda Alta', view: 'back', mev: 6, mavMin: 10, mavMax: 18, mrv: 22 },
  lats:             { id: 'lats',             label: 'Dorsales',              view: 'back',  mev: 8,  mavMin: 12, mavMax: 20, mrv: 24 },
  rear_delts:       { id: 'rear_delts',       label: 'Deltoides Posterior',   view: 'back',  mev: 6,  mavMin: 8,  mavMax: 16, mrv: 20 },
  triceps:          { id: 'triceps',          label: 'Tríceps',               view: 'back',  mev: 6,  mavMin: 10, mavMax: 16, mrv: 20 },
  lower_back:       { id: 'lower_back',       label: 'Lumbares / Erectores',  view: 'back',  mev: 4,  mavMin: 6,  mavMax: 12, mrv: 16 },
  glutes:           { id: 'glutes',           label: 'Glúteos',               view: 'back',  mev: 4,  mavMin: 8,  mavMax: 16, mrv: 20 },
  hamstrings:       { id: 'hamstrings',       label: 'Isquiotibiales',        view: 'back',  mev: 6,  mavMin: 10, mavMax: 16, mrv: 20 }
};

/* Exercise Library:
   type:
     - 'bodyweight_weighted': total load = bodyweight + addedWeight (e.g., weighted pull-ups, dips)
     - 'weighted': external load only (e.g., bench press, squat, deadlift)
     - 'bodyweight': rep-based bodyweight
     - 'isometric': hold duration in seconds
   standards: relative ratio (total 1RM / BW) for weighted/bw_weighted, or reps/seconds for bw/isometric
*/
window.TENSOR.DEFAULT_EXERCISES = [
  // =========================================================================
  // CALISTENIA (Separación biomecánica por agarre, ángulo y énfasis muscular)
  // =========================================================================
  {
    id: 'pullup_pronated', name: 'Dominadas Pronas (Pull-ups · Agarre Ancho)', discipline: 'calisthenics',
    type: 'bodyweight_weighted', allowAssistance: true, pattern: 'Tirón vertical · Prono',
    aliases: ['dominadas pronas', 'pronas', 'pull ups pronas', 'dominadas anchas', 'wide pullup'],
    primaryMuscles: ['lats'], secondaryMuscles: ['traps_upper_back', 'biceps', 'core', 'forearms', 'rear_delts'],
    techNote: 'Agarre prono algo más ancho que hombros. Prioriza aducción humeral (codos hacia costillas) activando principalmente dorsal ancho.',
    standards: { metric: 'ratio1RM', beginner: 1.05, novice: 1.22, intermediate: 1.42, advanced: 1.68, elite: 1.95 }
  },
  {
    id: 'chinup_supinated', name: 'Dominadas Supinas (Chin-ups · Ancho Hombros)', discipline: 'calisthenics',
    type: 'bodyweight_weighted', allowAssistance: true, pattern: 'Tirón vertical · Supino',
    aliases: ['dominadas supinas', 'supinas', 'chin ups', 'chin-ups', 'chinup', 'chinups'],
    primaryMuscles: ['lats', 'biceps'], secondaryMuscles: ['traps_upper_back', 'core', 'forearms'],
    techNote: 'Agarre supino al ancho de hombros. Combina extensión de hombro con fuerte flexión de codo: máximo estímulo compartido en dorsales y bíceps.',
    standards: { metric: 'ratio1RM', beginner: 1.08, novice: 1.26, intermediate: 1.48, advanced: 1.74, elite: 2.02 }
  },
  {
    id: 'pullup_neutral', name: 'Dominadas Neutras (Agarre Paralelo)', discipline: 'calisthenics',
    type: 'bodyweight_weighted', allowAssistance: true, pattern: 'Tirón vertical · Neutro',
    aliases: ['dominadas neutras', 'neutras', 'neutral pullup', 'agarre neutro dominadas'],
    primaryMuscles: ['lats'], secondaryMuscles: ['biceps', 'forearms', 'traps_upper_back', 'core'],
    techNote: 'Agarre paralelo amable con hombros y codos; gran palanca de dorsal, braquial y braquiorradial.',
    standards: { metric: 'ratio1RM', beginner: 1.08, novice: 1.26, intermediate: 1.46, advanced: 1.72, elite: 2.00 }
  },
  {
    id: 'scapular_pullup', name: 'Dominadas Escapulares (Control y Depresión)', discipline: 'calisthenics',
    type: 'bodyweight', pattern: 'Control escapular',
    aliases: ['dominadas escapulares', 'scapular pullup', 'pulls escapulares', 'escapulares'],
    primaryMuscles: ['traps_upper_back'], secondaryMuscles: ['lats', 'forearms', 'core'],
    techNote: 'Codos 100 % extendidos; deprime las escápulas alejando los hombros de las orejas con pausa de 1–2s arriba.',
    standards: { metric: 'reps', beginner: 6, novice: 12, intermediate: 18, advanced: 25, elite: 35 }
  },
  {
    id: 'pullup_weighted', name: 'Dominadas (Variante general / Lastradas)', discipline: 'calisthenics',
    type: 'bodyweight_weighted', allowAssistance: true, pattern: 'Tirón vertical',
    aliases: ['dominadas', 'pull up', 'pullup', 'pull-ups', 'dominadas lastradas'],
    primaryMuscles: ['lats'], secondaryMuscles: ['biceps', 'forearms', 'traps_upper_back', 'rear_delts'],
    standards: { metric: 'ratio1RM', beginner: 1.05, novice: 1.22, intermediate: 1.42, advanced: 1.68, elite: 1.95 }
  },
  {
    id: 'dip_chest', name: 'Fondos en Paralelas · Énfasis Pecho (Inclinado)', discipline: 'calisthenics',
    type: 'bodyweight_weighted', allowAssistance: true, pattern: 'Empuje · Énfasis Pectoral',
    aliases: ['fondos pecho', 'dips pecho', 'fondos inclinados', 'chest dips'],
    primaryMuscles: ['chest'], secondaryMuscles: ['shoulders_front', 'triceps'],
    techNote: 'Inclina el torso ~25–30° hacia delante con codos ligeramente abiertos para maximizar estiramiento y aducción del pectoral inferior/medio.',
    standards: { metric: 'ratio1RM', beginner: 1.05, novice: 1.26, intermediate: 1.50, advanced: 1.78, elite: 2.05 }
  },
  {
    id: 'dip_triceps', name: 'Fondos en Paralelas · Énfasis Tríceps (Vertical)', discipline: 'calisthenics',
    type: 'bodyweight_weighted', allowAssistance: true, pattern: 'Empuje · Énfasis Tríceps',
    aliases: ['fondos triceps', 'fondos tríceps', 'dips triceps', 'fondos verticales', 'tricep dips'],
    primaryMuscles: ['triceps'], secondaryMuscles: ['shoulders_front', 'chest'],
    techNote: 'Torso lo más vertical posible y codos pegados al costado apuntando atrás, enfocando la extensión pura de codo.',
    standards: { metric: 'ratio1RM', beginner: 1.05, novice: 1.25, intermediate: 1.48, advanced: 1.75, elite: 2.02 }
  },
  {
    id: 'dip_weighted', name: 'Fondos en Paralelas (Variante general / Lastrados)', discipline: 'calisthenics',
    type: 'bodyweight_weighted', allowAssistance: true, pattern: 'Empuje vertical',
    aliases: ['fondos', 'dips', 'fondos paralelas', 'fondos lastrados'],
    primaryMuscles: ['chest', 'triceps'], secondaryMuscles: ['shoulders_front'],
    standards: { metric: 'ratio1RM', beginner: 1.05, novice: 1.25, intermediate: 1.50, advanced: 1.78, elite: 2.05 }
  },
  {
    id: 'muscleup_bar', name: 'Muscle-Up en Barra', discipline: 'calisthenics',
    type: 'bodyweight', allowAssistance: true, pattern: 'Tirón + Transición',
    aliases: ['muscle up', 'muscle-up', 'muscleup'],
    primaryMuscles: ['lats', 'triceps', 'chest'], secondaryMuscles: ['forearms', 'shoulders_front', 'core'],
    standards: { metric: 'reps', beginner: 1, novice: 3, intermediate: 6, advanced: 10, elite: 15 }
  },
  {
    id: 'high_pullup', name: 'Dominadas Explosivas al Pecho', discipline: 'calisthenics',
    type: 'bodyweight', allowAssistance: true, pattern: 'Tirón explosivo',
    aliases: ['dominadas explosivas', 'high pull up', 'dominadas al pecho'],
    primaryMuscles: ['lats', 'traps_upper_back'], secondaryMuscles: ['biceps', 'forearms'],
    standards: { metric: 'reps', beginner: 3, novice: 6, intermediate: 10, advanced: 14, elite: 18 }
  },
  {
    id: 'straight_bar_dip', name: 'Fondos en Barra Recta', discipline: 'calisthenics',
    type: 'bodyweight', allowAssistance: true, pattern: 'Empuje barra',
    aliases: ['fondos barra recta', 'straight bar dip'],
    primaryMuscles: ['chest', 'triceps'], secondaryMuscles: ['shoulders_front', 'core'],
    standards: { metric: 'reps', beginner: 5, novice: 10, intermediate: 15, advanced: 22, elite: 30 }
  },
  {
    id: 'pushup_strict', name: 'Flexiones Estándar (Estrictas)', discipline: 'calisthenics',
    type: 'bodyweight', allowAssistance: true, pattern: 'Empuje horizontal',
    aliases: ['flexiones', 'flexiones estandar', 'flexiones estándar', 'pushup', 'push ups'],
    primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'shoulders_front', 'core'],
    standards: { metric: 'reps', beginner: 12, novice: 22, intermediate: 35, advanced: 50, elite: 65 }
  },
  {
    id: 'pushup_deficit', name: 'Flexiones en Déficit (Mayor Estiramiento)', discipline: 'calisthenics',
    type: 'bodyweight', allowAssistance: true, pattern: 'Empuje horizontal · Déficit',
    aliases: ['flexiones deficit', 'flexiones en deficit', 'flexiones déficit', 'deficit pushups', 'flexiones profundas'],
    primaryMuscles: ['chest'], secondaryMuscles: ['shoulders_front', 'triceps', 'core'],
    techNote: 'Manos elevadas sobre paralelas bajas, bloques o discos para bajar el pecho por debajo de la línea de las manos y maximizar tensión en estiramiento.',
    standards: { metric: 'reps', beginner: 8, novice: 16, intermediate: 26, advanced: 38, elite: 52 }
  },
  {
    id: 'pushup_diamond', name: 'Flexiones Diamante (Énfasis Tríceps)', discipline: 'calisthenics',
    type: 'bodyweight', allowAssistance: true, pattern: 'Empuje cerrado · Tríceps',
    aliases: ['flexiones diamante', 'diamante', 'diamond pushups', 'diamond pushup'],
    primaryMuscles: ['triceps'], secondaryMuscles: ['chest', 'shoulders_front', 'core'],
    techNote: 'Manos juntas bajo el esternón formando un triángulo/diamante con codos cerrados; altísima demanda de extensión de codo.',
    standards: { metric: 'reps', beginner: 6, novice: 14, intermediate: 24, advanced: 36, elite: 50 }
  },
  {
    id: 'pike_pushup', name: 'Pike Push-ups / Flexiones en Pica', discipline: 'calisthenics',
    type: 'bodyweight', allowAssistance: true, pattern: 'Empuje vertical · Hombro',
    aliases: ['pike push ups', 'pike pushups', 'pike pushup', 'flexiones pica', 'flexiones en pica'],
    primaryMuscles: ['shoulders_front'], secondaryMuscles: ['triceps', 'traps_upper_back', 'core'],
    techNote: 'Cadera alta en V invertida llevando la coronilla hacia delante de las manos (triángulo de apoyo) para replicar la trayectoria de un press vertical.',
    standards: { metric: 'reps', beginner: 5, novice: 10, intermediate: 15, advanced: 22, elite: 30 }
  },
  {
    id: 'hspu_wall', name: 'Flexiones haciendo el Pino (Pared)', discipline: 'calisthenics',
    type: 'bodyweight', allowAssistance: true, pattern: 'Empuje vertical',
    aliases: ['hspu', 'flexiones pino', 'handstand pushup'],
    primaryMuscles: ['shoulders_front', 'triceps'], secondaryMuscles: ['traps_upper_back', 'core'],
    standards: { metric: 'reps', beginner: 2, novice: 5, intermediate: 10, advanced: 15, elite: 22 }
  },
  {
    id: 'australian_row', name: 'Remo Invertido / Australiano · Prono Ancho', discipline: 'calisthenics',
    type: 'bodyweight', pattern: 'Tirón horizontal · Espalda alta',
    aliases: ['remo australiano', 'remo invertido ancho', 'australian prono', 'ring row', 'remo anillas'],
    primaryMuscles: ['traps_upper_back', 'rear_delts'], secondaryMuscles: ['lats', 'biceps', 'forearms'],
    techNote: 'Agarre prono ancho llevando el pecho alto a la barra con codos a ~60–75°: máximo trabajo de romboides, trapecio medio y deltoides posterior.',
    standards: { metric: 'reps', beginner: 8, novice: 14, intermediate: 20, advanced: 28, elite: 36 }
  },
  {
    id: 'australian_row_close', name: 'Remo Invertido / Australiano · Supino / Neutro', discipline: 'calisthenics',
    type: 'bodyweight', pattern: 'Tirón horizontal · Dorsal',
    aliases: ['remo invertido supino', 'remo invertido neutro', 'australian supino', 'australian cerrado', 'remo australiano supino'],
    primaryMuscles: ['lats'], secondaryMuscles: ['biceps', 'traps_upper_back', 'forearms', 'core'],
    techNote: 'Agarre supino o neutro al ancho de hombros tirando hacia la parte baja del esternón con codos pegados al tronco: mayor protagonismo de dorsal y bíceps.',
    standards: { metric: 'reps', beginner: 8, novice: 15, intermediate: 22, advanced: 30, elite: 40 }
  },
  {
    id: 'handstand_wall', name: 'Pino en Pared (Pecho a Pared)', discipline: 'calisthenics',
    type: 'isometric', pattern: 'Habilidad · Equilibrio',
    aliases: ['pino pared', 'wall handstand', 'chest to wall'],
    primaryMuscles: ['shoulders_front', 'core'], secondaryMuscles: ['triceps', 'forearms', 'traps_upper_back'],
    standards: { metric: 'hold', beginner: 15, novice: 30, intermediate: 50, advanced: 75, elite: 100 }
  },
  {
    id: 'handstand_free', name: 'Pino Libre (Freestanding)', discipline: 'calisthenics',
    type: 'isometric', pattern: 'Habilidad · Equilibrio',
    aliases: ['pino libre', 'handstand', 'pino'],
    primaryMuscles: ['shoulders_front', 'core', 'forearms'], secondaryMuscles: ['triceps', 'traps_upper_back'],
    standards: { metric: 'hold', beginner: 5, novice: 15, intermediate: 30, advanced: 55, elite: 90 }
  },
  {
    id: 'front_lever_tuck', name: 'Front Lever (Tuck / Adv. Tuck)', discipline: 'calisthenics',
    type: 'isometric', allowAssistance: true, pattern: 'Habilidad · Tirón isométrico',
    aliases: ['front lever tuck', 'tuck front lever', 'fl tuck', 'adv tuck fl'],
    primaryMuscles: ['lats', 'core'], secondaryMuscles: ['rear_delts', 'forearms', 'traps_upper_back', 'lower_back'],
    standards: { metric: 'hold', beginner: 6, novice: 12, intermediate: 20, advanced: 30, elite: 45 }
  },
  {
    id: 'front_lever_full', name: 'Front Lever (Straddle / Full)', discipline: 'calisthenics',
    type: 'isometric', allowAssistance: true, pattern: 'Habilidad · Tirón isométrico',
    aliases: ['front lever', 'straddle front lever', 'full front lever'],
    primaryMuscles: ['lats', 'core', 'rear_delts'], secondaryMuscles: ['traps_upper_back', 'forearms', 'lower_back'],
    standards: { metric: 'hold', beginner: 3, novice: 6, intermediate: 10, advanced: 16, elite: 25 }
  },
  {
    id: 'lsit_hold', name: 'L-Sit (Suelo / Paralelas)', discipline: 'calisthenics',
    type: 'isometric', pattern: 'Habilidad · Core y Compresión',
    aliases: ['l-sit', 'lsit', 'l sit'],
    primaryMuscles: ['core'], secondaryMuscles: ['quads', 'triceps', 'shoulders_front', 'forearms'],
    standards: { metric: 'hold', beginner: 8, novice: 15, intermediate: 25, advanced: 40, elite: 60 }
  },
  {
    id: 'hanging_leg_raise', name: 'Elevaciones de Piernas Colgado (Hanging Leg Raises)', discipline: 'calisthenics',
    type: 'bodyweight', pattern: 'Core dinámico · Flexión lumbar',
    aliases: ['hanging leg raises', 'elevaciones de piernas', 'elevaciones piernas', 'toes to bar', 'leg raises', 'hlr'],
    primaryMuscles: ['core'], secondaryMuscles: ['forearms', 'lats'],
    standards: { metric: 'reps', beginner: 5, novice: 10, intermediate: 15, advanced: 22, elite: 30 }
  },
  {
    id: 'hollow_body_hold', name: 'Plancha Hollow Body (Hollow Hold)', discipline: 'calisthenics',
    type: 'isometric', pattern: 'Core · Anti-extensión',
    aliases: ['hollow', 'hollow body', 'hollow hold', 'plancha hollow'],
    primaryMuscles: ['core'], secondaryMuscles: ['quads', 'shoulders_front'],
    techNote: 'Zona lumbar pegada al suelo en retroversión pélvica, piernas extendidas y brazos estirados detrás de la cabeza. Base de línea en pino y skills.',
    standards: { metric: 'hold', beginner: 20, novice: 35, intermediate: 55, advanced: 75, elite: 100 }
  },
  {
    id: 'ab_wheel_rollout', name: 'Rueda Abdominal (Ab Wheel Rollout)', discipline: 'calisthenics',
    type: 'bodyweight', pattern: 'Core · Anti-extensión dinámica',
    aliases: ['rueda abdominal', 'ab wheel', 'rollout'],
    primaryMuscles: ['core'], secondaryMuscles: ['lats', 'shoulders_front', 'triceps'],
    techNote: 'Mantén retroversión pélvica durante toda la extensión evitando hundir la lumbar.',
    standards: { metric: 'reps', beginner: 5, novice: 10, intermediate: 16, advanced: 24, elite: 35 }
  },
  {
    id: 'pistol_squat', name: 'Pistol Squat (Sentadilla a 1 Pierna)', discipline: 'calisthenics',
    type: 'bodyweight', allowAssistance: true, pattern: 'Pierna unilateral',
    aliases: ['pistol squat', 'pistols', 'sentadilla una pierna'],
    primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings', 'core', 'calves'],
    standards: { metric: 'reps', beginner: 3, novice: 6, intermediate: 12, advanced: 18, elite: 25 }
  },
  {
    id: 'cal_bulgarian_split_squat', name: 'Sentadilla Búlgara (Bulgarian Split Squat)', discipline: 'calisthenics',
    type: 'bodyweight', pattern: 'Pierna unilateral · Peso corporal / Lastre',
    aliases: ['sentadilla bulgara', 'sentadilla búlgara', 'bulgara', 'búlgara', 'bulgarian split squat', 'bulgara calistenia'],
    primaryMuscles: ['quads'], secondaryMuscles: ['glutes', 'hamstrings'],
    techNote: 'Pie trasero elevado sobre banco o cajón; baja controlado manteniendo rodilla delantera alineada con la punta del pie. Registra repeticiones por pierna (con lastre opcional).',
    standards: { metric: 'reps', beginner: 8, novice: 12, intermediate: 18, advanced: 25, elite: 32 }
  },
  {
    id: 'cal_wall_sit', name: 'Sentadilla Isométrica en Pared (Wall Sit)', discipline: 'calisthenics',
    type: 'isometric', pattern: 'Pierna · Isometría de cuádriceps',
    aliases: ['wall sit', 'wallsit', 'sentadilla isometrica', 'sentadilla isométrica', 'sentadilla pared', 'isometrica pared'],
    primaryMuscles: ['quads'], secondaryMuscles: ['glutes'],
    techNote: 'Espalda y zona lumbar apoyadas en pared, rodillas y caderas a 90° sin apoyar las manos en los muslos. Registra tiempo total en segundos.',
    standards: { metric: 'hold', beginner: 30, novice: 55, intermediate: 90, advanced: 135, elite: 180 }
  },
  {
    id: 'cal_single_leg_glute_bridge', name: 'Puente de Glúteo a una Pierna (Single-leg Glute Bridge)', discipline: 'calisthenics',
    type: 'bodyweight', pattern: 'Cadena posterior unilateral',
    aliases: ['puente de gluteo', 'puente de glúteo', 'puente gluteo', 'puente gluteo una pierna', 'single leg glute bridge', 'glute bridge'],
    primaryMuscles: ['glutes', 'hamstrings'], secondaryMuscles: ['core'],
    techNote: 'Empuja desde el talón manteniendo la pelvis nivelada (sin rotar la cadera) y aprieta 1s en extensión completa sin hiperextender la lumbar.',
    standards: { metric: 'reps', beginner: 8, novice: 14, intermediate: 20, advanced: 28, elite: 36 }
  },
  {
    id: 'cal_single_leg_calf_raise', name: 'Elevación de Talones a una Pierna (Calf Raises)', discipline: 'calisthenics',
    type: 'bodyweight', pattern: 'Flexión plantar unilateral',
    aliases: ['elevacion de talones', 'elevación de talones', 'elevacion talones', 'gemelos', 'gemelos una pierna', 'calf raises', 'single leg calf raise', 'talones'],
    primaryMuscles: ['calves'], secondaryMuscles: [],
    techNote: 'Apoya el metatarso en un escalón para recorrer el rango completo: baja lento 2–3s hasta estirar el gemelo y sube con pausa de 1s arriba.',
    standards: { metric: 'reps', beginner: 10, novice: 16, intermediate: 24, advanced: 32, elite: 42 }
  },

  // =========================================================================
  // GIMNASIO (Separación por agarre, plano y perfil de resistencia)
  // Convención mancuernas bilaterales: peso total del par (ej. 2×20kg = 40kg)
  // =========================================================================

  // --- Pecho y Hombro ---
  {
    id: 'bench_press', name: 'Press Banca Plano con Barra', discipline: 'gym',
    type: 'weighted', pattern: 'Empuje horizontal · Barra',
    aliases: ['press banca', 'press banca barra', 'banca plano', 'banca', 'bench press', 'bench'],
    primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'shoulders_front'],
    standards: { metric: 'ratio1RM', beginner: 0.70, novice: 0.95, intermediate: 1.25, advanced: 1.55, elite: 1.85 }
  },
  {
    id: 'db_bench_press', name: 'Press Banca Plano con Mancuernas', discipline: 'gym',
    type: 'weighted', pattern: 'Empuje horizontal · Mancuernas',
    aliases: ['press banca mancuernas', 'banca mancuernas', 'press plano mancuernas', 'db bench', 'dumbbell bench'],
    primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'shoulders_front'],
    techNote: 'Registra el peso total del par (ej. 2×25 kg = 50 kg). Mayor rango de estiramiento pectoral y convergencia natural que con barra.',
    standards: { metric: 'ratio1RM', beginner: 0.58, novice: 0.80, intermediate: 1.08, advanced: 1.35, elite: 1.62 }
  },
  {
    id: 'incline_barbell_press', name: 'Press Banca Inclinado con Barra', discipline: 'gym',
    type: 'weighted', pattern: 'Empuje inclinado · Barra',
    aliases: ['press inclinado barra', 'banca inclinada barra', 'incline bench', 'incline barbell'],
    primaryMuscles: ['chest', 'shoulders_front'], secondaryMuscles: ['triceps'],
    techNote: 'Banco a 25–35°: mayor activación del haz clavicular (pectoral superior) y deltoides anterior.',
    standards: { metric: 'ratio1RM', beginner: 0.58, novice: 0.80, intermediate: 1.05, advanced: 1.32, elite: 1.58 }
  },
  {
    id: 'incline_db_press', name: 'Press Inclinado con Mancuernas', discipline: 'gym',
    type: 'weighted', pattern: 'Empuje inclinado · Mancuernas',
    aliases: ['press inclinado mancuernas', 'inclinado mancuernas', 'press inclinado', 'incline press', 'incline db'],
    primaryMuscles: ['chest', 'shoulders_front'], secondaryMuscles: ['triceps'],
    techNote: 'Registra el peso total del par. Banco a 30° con recorrido profundo para haz clavicular.',
    standards: { metric: 'ratio1RM', beginner: 0.52, novice: 0.74, intermediate: 0.98, advanced: 1.24, elite: 1.50 }
  },
  {
    id: 'machine_chest_press', name: 'Chest Press en Máquina (Convergente / Sentado)', discipline: 'gym',
    type: 'weighted', pattern: 'Empuje horizontal · Máquina',
    aliases: ['chest press', 'chest press maquina', 'chest press máquina', 'press pecho maquina', 'press maquina', 'maquina pecho'],
    primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'shoulders_front'],
    techNote: 'Máxima estabilidad para acercarse al fallo con seguridad y alta tensión mecánica en pectoral medio.',
    standards: { metric: 'ratio1RM', beginner: 0.75, novice: 1.02, intermediate: 1.35, advanced: 1.68, elite: 2.00 }
  },
  {
    id: 'peck_deck', name: 'Peck-Deck (Máquina Contractora)', discipline: 'gym',
    type: 'weighted', pattern: 'Aducción horizontal · Máquina',
    aliases: ['peck deck', 'pec deck', 'peck-deck', 'pec-deck', 'contractora', 'maquina contractora', 'máquina contractora', 'aperturas maquina', 'aperturas máquina'],
    primaryMuscles: ['chest'], secondaryMuscles: ['shoulders_front'],
    techNote: 'Carga total guiada en pila de placas. Aducción horizontal estable del pectoral con máxima tensión en acortamiento y estiramiento controlado.',
    standards: { metric: 'ratio1RM', beginner: 0.48, novice: 0.68, intermediate: 0.92, advanced: 1.18, elite: 1.45 }
  },
  {
    id: 'chest_fly_cable', name: 'Cruces en Polea (Cable Crossover)', discipline: 'gym',
    type: 'weighted', pattern: 'Aducción horizontal · Polea',
    aliases: ['cruces', 'cruces polea', 'cruces en polea', 'aperturas polea', 'aperturas en polea', 'cable crossover', 'cable fly', 'aperturas'],
    primaryMuscles: ['chest'], secondaryMuscles: ['shoulders_front'],
    techNote: 'Registra la carga por torre/brazo. Perfil de resistencia constante en todo el rango de aducción horizontal con codos semiflexionados.',
    standards: { metric: 'ratio1RM', beginner: 0.14, novice: 0.21, intermediate: 0.30, advanced: 0.40, elite: 0.52 }
  },
  {
    id: 'ohp_barbell', name: 'Press Militar con Barra (De Pie)', discipline: 'gym',
    type: 'weighted', pattern: 'Empuje vertical · Barra',
    aliases: ['press militar', 'press militar barra', 'ohp', 'militar', 'overhead press'],
    primaryMuscles: ['shoulders_front'], secondaryMuscles: ['triceps', 'traps_upper_back', 'core'],
    standards: { metric: 'ratio1RM', beginner: 0.45, novice: 0.62, intermediate: 0.82, advanced: 1.05, elite: 1.25 }
  },
  {
    id: 'ohp_dumbbell', name: 'Press Militar con Mancuernas', discipline: 'gym',
    type: 'weighted', pattern: 'Empuje vertical · Mancuernas',
    aliases: ['press militar mancuernas', 'press hombro mancuernas', 'militar mancuernas', 'db ohp'],
    primaryMuscles: ['shoulders_front'], secondaryMuscles: ['triceps', 'traps_upper_back'],
    techNote: 'Registra el peso total del par. Plano escapular (~30° adelante) para proteger el espacio subacromial.',
    standards: { metric: 'ratio1RM', beginner: 0.38, novice: 0.54, intermediate: 0.72, advanced: 0.92, elite: 1.12 }
  },
  {
    id: 'lateral_raise', name: 'Elevaciones Laterales con Mancuernas', discipline: 'gym',
    type: 'weighted', pattern: 'Aislamiento deltoides lateral · Manc.',
    aliases: ['elevaciones laterales', 'laterales mancuernas', 'laterales', 'lateral raise'],
    primaryMuscles: ['shoulders_front'], secondaryMuscles: ['traps_upper_back'],
    techNote: 'Registra el peso total del par. Eleva en el plano escapular con mínimo balanceo.',
    standards: { metric: 'ratio1RM', beginner: 0.14, novice: 0.22, intermediate: 0.30, advanced: 0.40, elite: 0.50 }
  },
  {
    id: 'cable_lateral_raise', name: 'Elevaciones Laterales en Polea (Unilateral)', discipline: 'gym',
    type: 'weighted', pattern: 'Aislamiento deltoides lateral · Polea',
    aliases: ['laterales polea', 'elevaciones laterales polea', 'cable lateral raise', 'lateral polea'],
    primaryMuscles: ['shoulders_front'], secondaryMuscles: ['traps_upper_back'],
    techNote: 'Polea a altura de muñeca/cadera: tensión mecánica constante desde el estiramiento inicial (a diferencia de la mancuerna). Registra peso de la polea.',
    standards: { metric: 'ratio1RM', beginner: 0.08, novice: 0.13, intermediate: 0.18, advanced: 0.25, elite: 0.32 }
  },
  {
    id: 'face_pull', name: 'Face Pull en Polea', discipline: 'gym',
    type: 'weighted', pattern: 'Salud escapular / Deltoides post.',
    aliases: ['face pull', 'facepull', 'tiron cara'],
    primaryMuscles: ['rear_delts', 'traps_upper_back'], secondaryMuscles: ['biceps'],
    standards: { metric: 'ratio1RM', beginner: 0.25, novice: 0.40, intermediate: 0.55, advanced: 0.72, elite: 0.90 }
  },
  {
    id: 'rear_delt_fly', name: 'Pájaros / Reverse Fly (Mancuernas o Máquina)', discipline: 'gym',
    type: 'weighted', pattern: 'Abducción horizontal · Deltoides post.',
    aliases: ['pajaros', 'pájaros', 'reverse fly', 'deltoides posterior', 'reverse peck deck'],
    primaryMuscles: ['rear_delts'], secondaryMuscles: ['traps_upper_back'],
    techNote: 'Abre los brazos hacia los lados evitando juntar en exceso las escápulas al principio para aislar deltoides posterior.',
    standards: { metric: 'ratio1RM', beginner: 0.18, novice: 0.28, intermediate: 0.38, advanced: 0.50, elite: 0.64 }
  },

  // --- Espalda (Separación explícita por agarre y plano) ---
  {
    id: 'cable_row_close', name: 'Remo en Polea Baja · Agarre Cerrado / Neutro', discipline: 'gym',
    type: 'weighted', pattern: 'Tirón horizontal · Dorsal (Ext. hombro)',
    aliases: ['remo cerrado', 'remo polea cerrado', 'remo gironda', 'remo neutro', 'cable row close'],
    primaryMuscles: ['lats'], secondaryMuscles: ['traps_upper_back', 'biceps', 'forearms'],
    techNote: 'Codos pegados a los costados tirando hacia el ombligo/cadera (extensión de hombro pura): enfoque directo en el dorsal ancho.',
    standards: { metric: 'ratio1RM', beginner: 0.62, novice: 0.84, intermediate: 1.10, advanced: 1.38, elite: 1.68 }
  },
  {
    id: 'cable_row_wide', name: 'Remo en Polea Baja · Agarre Abierto / Prono', discipline: 'gym',
    type: 'weighted', pattern: 'Tirón horizontal · Espalda alta',
    aliases: ['remo abierto', 'remo polea abierto', 'remo prono polea', 'wide cable row'],
    primaryMuscles: ['traps_upper_back', 'rear_delts'], secondaryMuscles: ['lats', 'biceps', 'forearms'],
    techNote: 'Agarre prono ancho tirando hacia el pecho alto con codos a ~60–75° (abducción horizontal): prioriza trapecio medio, romboides y deltoides posterior.',
    standards: { metric: 'ratio1RM', beginner: 0.52, novice: 0.72, intermediate: 0.95, advanced: 1.20, elite: 1.46 }
  },
  {
    id: 'lat_pulldown', name: 'Jalón al Pecho · Agarre Abierto Prono', discipline: 'gym',
    type: 'weighted', pattern: 'Tirón vertical · Prono ancho',
    aliases: ['jalon abierto', 'jalón abierto', 'jalon prono', 'jalon', 'jalón', 'lat pulldown'],
    primaryMuscles: ['lats'], secondaryMuscles: ['traps_upper_back', 'biceps', 'rear_delts'],
    techNote: 'Aducción en plano frontal con agarre prono ancho: gran enfoque en fibras superiores/laterales del dorsal y redondo mayor.',
    standards: { metric: 'ratio1RM', beginner: 0.65, novice: 0.85, intermediate: 1.10, advanced: 1.35, elite: 1.60 }
  },
  {
    id: 'lat_pulldown_close', name: 'Jalón al Pecho · Agarre Estrecho / Supino', discipline: 'gym',
    type: 'weighted', pattern: 'Tirón vertical · Estrecho/Supino',
    aliases: ['jalon cerrado', 'jalón cerrado', 'jalon estrecho', 'jalon supino', 'jalon neutro', 'close grip pulldown'],
    primaryMuscles: ['lats', 'biceps'], secondaryMuscles: ['traps_upper_back', 'forearms'],
    techNote: 'Extensión de hombro en plano sagital con mayor estiramiento inferior del dorsal y fuerte asistencia del bíceps.',
    standards: { metric: 'ratio1RM', beginner: 0.68, novice: 0.90, intermediate: 1.15, advanced: 1.42, elite: 1.68 }
  },
  {
    id: 'db_row_single', name: 'Remo con Mancuerna a Una Mano', discipline: 'gym',
    type: 'weighted', pattern: 'Tirón unilateral · Dorsal',
    aliases: ['remo mancuerna', 'remo a una mano', 'remo serrucho', 'db row', 'one arm row'],
    primaryMuscles: ['lats'], secondaryMuscles: ['traps_upper_back', 'rear_delts', 'biceps', 'forearms'],
    techNote: 'Registra el peso de la mancuerna unilateral. Lleva la mancuerna en arco hacia la cadera para enfatizar dorsal.',
    standards: { metric: 'ratio1RM', beginner: 0.30, novice: 0.42, intermediate: 0.55, advanced: 0.72, elite: 0.90 }
  },
  {
    id: 'chest_supported_row', name: 'Remo con Pecho Apoyado (Máquina / Banco Incl.)', discipline: 'gym',
    type: 'weighted', pattern: 'Tirón horizontal · Sin fatiga lumbar',
    aliases: ['remo pecho apoyado', 'chest supported row', 'remo maquina', 'remo t apoyado'],
    primaryMuscles: ['traps_upper_back', 'lats'], secondaryMuscles: ['rear_delts', 'biceps'],
    techNote: 'Elimina fatiga lumbar y balanceo: ideal para acumular volumen de calidad en espalda media y dorsal.',
    standards: { metric: 'ratio1RM', beginner: 0.60, novice: 0.80, intermediate: 1.05, advanced: 1.32, elite: 1.60 }
  },
  {
    id: 'barbell_row', name: 'Remo con Barra (Pendlay / Yates)', discipline: 'gym',
    type: 'weighted', pattern: 'Tirón horizontal · Barra',
    aliases: ['remo barra', 'remo con barra', 'barbell row', 'pendlay'],
    primaryMuscles: ['lats', 'traps_upper_back'], secondaryMuscles: ['rear_delts', 'biceps', 'lower_back', 'forearms'],
    standards: { metric: 'ratio1RM', beginner: 0.65, novice: 0.88, intermediate: 1.12, advanced: 1.38, elite: 1.65 }
  },
  {
    id: 'cable_pullover', name: 'Pullover en Polea Alta (Brazos Rectos)', discipline: 'gym',
    type: 'weighted', pattern: 'Extensión de hombro aislada · Dorsal',
    aliases: ['pullover polea', 'pullover', 'straight arm pulldown'],
    primaryMuscles: ['lats'], secondaryMuscles: ['core', 'triceps', 'rear_delts'],
    techNote: 'Aísla la extensión de hombro sin limitar por bíceps; excelente transferencia de fuerza al Front Lever.',
    standards: { metric: 'ratio1RM', beginner: 0.28, novice: 0.38, intermediate: 0.50, advanced: 0.65, elite: 0.82 }
  },

  // --- Brazos (Diferenciados por brazo de momento y estiramiento) ---
  {
    id: 'bicep_curl', name: 'Curl de Bíceps con Barra (Recta / Z)', discipline: 'gym',
    type: 'weighted', pattern: 'Flexión codo · Bilateral',
    aliases: ['curl barra', 'curl barra z', 'curl biceps', 'curl bíceps', 'curl'],
    primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'],
    standards: { metric: 'ratio1RM', beginner: 0.32, novice: 0.46, intermediate: 0.62, advanced: 0.78, elite: 0.95 }
  },
  {
    id: 'incline_db_curl', name: 'Curl Inclinado con Mancuernas (Cabeza Larga)', discipline: 'gym',
    type: 'weighted', pattern: 'Flexión codo · Hombro extendido',
    aliases: ['curl inclinado', 'curl banco inclinado', 'incline curl', 'incline db curl'],
    primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'],
    techNote: 'Registra el peso total del par. Banco a 45° dejando los codos detrás del torso para estirar la cabeza larga del bíceps.',
    standards: { metric: 'ratio1RM', beginner: 0.22, novice: 0.31, intermediate: 0.42, advanced: 0.55, elite: 0.68 }
  },
  {
    id: 'face_away_cable_curl', name: 'Face-Away Cable Curl (Curl de Espaldas a Polea)', discipline: 'gym',
    type: 'weighted', pattern: 'Flexión codo · Máximo estiramiento',
    aliases: ['face away cable curl', 'face away curl', 'curl espaldas polea', 'curl polea atras', 'bayesian curl', 'curl bayesiano'],
    primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'],
    techNote: 'Unilateral de espaldas a polea baja con hombro extendido atrás: tensión máxima justo en estiramiento del bíceps. Registra peso de la polea.',
    standards: { metric: 'ratio1RM', beginner: 0.12, novice: 0.18, intermediate: 0.24, advanced: 0.33, elite: 0.42 }
  },
  {
    id: 'hammer_curl', name: 'Curl Martillo (Braquial y Braquiorradial)', discipline: 'gym',
    type: 'weighted', pattern: 'Flexión codo · Agarre neutro',
    aliases: ['curl martillo', 'martillo', 'hammer curl'],
    primaryMuscles: ['biceps', 'forearms'], secondaryMuscles: [],
    techNote: 'Registra el peso total del par. Agarre neutro que desplaza gran carga al braquial y braquiorradial (grosor de brazo y fuerza de agarre).',
    standards: { metric: 'ratio1RM', beginner: 0.26, novice: 0.38, intermediate: 0.50, advanced: 0.65, elite: 0.80 }
  },
  {
    id: 'tricep_extension', name: 'Extensión de Tríceps en Polea (Cuerda / Barra)', discipline: 'gym',
    type: 'weighted', pattern: 'Extensión codo · Cabeza lateral/medial',
    aliases: ['extension triceps polea', 'triceps polea', 'triceps cuerda', 'pushdown', 'extension triceps', 'triceps', 'tríceps'],
    primaryMuscles: ['triceps'], secondaryMuscles: [],
    techNote: 'Hombros fijos junto al torso: enfoque óptimo en cabezas lateral y medial del tríceps.',
    standards: { metric: 'ratio1RM', beginner: 0.32, novice: 0.46, intermediate: 0.62, advanced: 0.80, elite: 0.98 }
  },
  {
    id: 'skullcrusher', name: 'Press Francés (Barra Z / Mancuernas)', discipline: 'gym',
    type: 'weighted', pattern: 'Extensión codo · Estiramiento',
    aliases: ['press frances', 'press francés', 'skullcrusher', 'rompecraneos'],
    primaryMuscles: ['triceps'], secondaryMuscles: [],
    techNote: 'Lleva la barra ligeramente detrás de la cabeza manteniendo ligera flexión de hombro para cargar la cabeza larga en estiramiento.',
    standards: { metric: 'ratio1RM', beginner: 0.30, novice: 0.43, intermediate: 0.58, advanced: 0.74, elite: 0.92 }
  },
  {
    id: 'overhead_tricep_ext', name: 'Extensión de Tríceps sobre Cabeza (Polea / Manc.)', discipline: 'gym',
    type: 'weighted', pattern: 'Extensión codo · Cabeza larga',
    aliases: ['triceps trasnuca', 'triceps sobre cabeza', 'katana', 'overhead tricep', 'extension trasnuca'],
    primaryMuscles: ['triceps'], secondaryMuscles: ['core'],
    techNote: 'Hombro en flexión elevada: máxima hipertrofia documentada en la cabeza larga del tríceps por estiramiento (Maeo et al., 2023).',
    standards: { metric: 'ratio1RM', beginner: 0.28, novice: 0.40, intermediate: 0.55, advanced: 0.72, elite: 0.90 }
  },

  // --- Tren Inferior ---
  {
    id: 'barbell_squat', name: 'Sentadilla Trasera con Barra', discipline: 'gym',
    type: 'weighted', pattern: 'Dominante de rodilla · Barra',
    aliases: ['sentadilla trasera', 'sentadilla barra', 'sentadilla', 'squat', 'back squat'],
    primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings', 'lower_back', 'core'],
    standards: { metric: 'ratio1RM', beginner: 0.95, novice: 1.30, intermediate: 1.65, advanced: 2.05, elite: 2.45 }
  },
  {
    id: 'leg_press', name: 'Prensa Inclinada (45°)', discipline: 'gym',
    type: 'weighted', pattern: 'Dominante de rodilla · Máquina',
    aliases: ['prensa', 'prensa inclinada', 'prensa piernas', 'leg press'],
    primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings'],
    techNote: 'Permite alta carga mecánica en cuádriceps sin fatiga axial lumbar (ideal si combinas con carrera).',
    standards: { metric: 'ratio1RM', beginner: 1.70, novice: 2.35, intermediate: 3.10, advanced: 3.90, elite: 4.70 }
  },
  {
    id: 'deadlift', name: 'Peso Muerto Convencional', discipline: 'gym',
    type: 'weighted', pattern: 'Bisagra de cadera · Total',
    aliases: ['peso muerto', 'deadlift', 'pm'],
    primaryMuscles: ['hamstrings', 'glutes', 'lower_back'], secondaryMuscles: ['traps_upper_back', 'forearms', 'quads', 'lats'],
    standards: { metric: 'ratio1RM', beginner: 1.15, novice: 1.55, intermediate: 1.95, advanced: 2.40, elite: 2.85 }
  },
  {
    id: 'rdl_barbell', name: 'Peso Muerto Rumano (RDL)', discipline: 'gym',
    type: 'weighted', pattern: 'Bisagra de cadera · Isquios/Glúteo',
    aliases: ['rdl', 'peso muerto rumano', 'rumano'],
    primaryMuscles: ['hamstrings', 'glutes'], secondaryMuscles: ['lower_back', 'forearms'],
    standards: { metric: 'ratio1RM', beginner: 0.85, novice: 1.18, intermediate: 1.52, advanced: 1.88, elite: 2.20 }
  },
  {
    id: 'leg_curl', name: 'Curl Femoral (Sentado / Tumbado)', discipline: 'gym',
    type: 'weighted', pattern: 'Flexión de rodilla · Isquiotibiales',
    aliases: ['curl femoral', 'femoral sentado', 'femoral tumbado', 'leg curl', 'femoral'],
    primaryMuscles: ['hamstrings'], secondaryMuscles: ['calves'],
    techNote: 'Complementa la bisagra de cadera (RDL) entrenando la función de flexión de rodilla (la variante sentado maximiza estiramiento proximal).',
    standards: { metric: 'ratio1RM', beginner: 0.50, novice: 0.72, intermediate: 0.95, advanced: 1.22, elite: 1.48 }
  },
  {
    id: 'leg_extension', name: 'Extensión de Cuádriceps en Máquina', discipline: 'gym',
    type: 'weighted', pattern: 'Extensión de rodilla · Recto femoral',
    aliases: ['extension cuadriceps', 'extensión cuádriceps', 'cuadriceps maquina', 'leg extension', 'extensiones cuadriceps'],
    primaryMuscles: ['quads'], secondaryMuscles: [],
    techNote: 'Único patrón que entrena el recto femoral sin acortamiento simultáneo de cadera; gran complemento de sentadilla/prensa.',
    standards: { metric: 'ratio1RM', beginner: 0.60, novice: 0.82, intermediate: 1.10, advanced: 1.40, elite: 1.72 }
  },
  {
    id: 'bulgarian_split_squat', name: 'Zancadas Búlgaras (Sentadilla Búlgara · Gym)', discipline: 'gym',
    type: 'weighted', pattern: 'Pierna unilateral',
    aliases: ['zancadas bulgaras', 'zancadas búlgaras', 'bulgaras', 'búlgaras', 'bulgarian', 'bulgara gym'],
    primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings', 'core'],
    standards: { metric: 'ratio1RM', beginner: 0.35, novice: 0.55, intermediate: 0.80, advanced: 1.05, elite: 1.30 }
  },
  {
    id: 'hip_thrust', name: 'Hip Thrust (Barra / Máquina)', discipline: 'gym',
    type: 'weighted', pattern: 'Extensión de cadera · Glúteo pico',
    aliases: ['hip thrust', 'empuje cadera'],
    primaryMuscles: ['glutes'], secondaryMuscles: ['hamstrings', 'quads', 'core'],
    techNote: 'Máxima activación de glúteo mayor en acortamiento final; gran transferencia a potencia de sprint y salto.',
    standards: { metric: 'ratio1RM', beginner: 1.05, novice: 1.50, intermediate: 2.05, advanced: 2.60, elite: 3.15 }
  },
  {
    id: 'calf_raise', name: 'Elevación de Gemelos (De Pie / Sentado · Máquina)', discipline: 'gym',
    type: 'weighted', pattern: 'Flexión plantar',
    aliases: ['elevacion gemelos', 'elevación de gemelos', 'gemelos maquina', 'calf raise'],
    primaryMuscles: ['calves'], secondaryMuscles: [],
    standards: { metric: 'ratio1RM', beginner: 0.80, novice: 1.15, intermediate: 1.55, advanced: 2.00, elite: 2.45 }
  },
  {
    id: 'farmers_walk', name: 'Paseo del Granjero / Dead Hang', discipline: 'gym',
    type: 'isometric', pattern: 'Agarre y estabilidad',
    aliases: ['dead hang', 'colgado', 'farmers walk', 'agarre'],
    primaryMuscles: ['forearms'], secondaryMuscles: ['traps_upper_back', 'core'],
    standards: { metric: 'hold', beginner: 30, novice: 55, intermediate: 85, advanced: 120, elite: 160 }
  },

  // =========================================================================
  // FÚTBOL — PREPARACIÓN FÍSICA DE PORTERO (18 ejercicios · 0 balón)
  // =========================================================================

  // Bloque 1 · Agilidad, Reactividad y Velocidad Corta (COD)
  {
    id: 'gk_lateral_shuffle_stick', name: 'Desplazamiento Lateral + Frenada (Shuffle to Stick)', discipline: 'goalkeeper',
    gkBlock: 'agility', type: 'bodyweight', pattern: 'Agilidad · Frenada frontal',
    countsForHypertrophy: false,
    aliases: ['shuffle', 'desplazamiento lateral', 'frenada lateral', 'lateral shuffle'],
    primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['calves', 'core'],
    techNote: 'Desplazamiento rápido en 3–5 m sin cruzar pies, frenando sobre el pie exterior con cadera baja y rodilla alineada (sin valgo). Descanso: 60–90s.',
    source: 'Dos\'Santos et al. (2018) · Mecánica de desaceleración en plano frontal (>70 % de desplazamientos del portero son <5 m).',
    standards: { metric: 'reps', beginner: 4, novice: 6, intermediate: 8, advanced: 10, elite: 14 }
  },
  {
    id: 'gk_short_sprint_10m', name: 'Sprint Corto Explosivo 10 m (Salida Base)', discipline: 'goalkeeper',
    gkBlock: 'agility', type: 'timed_speed', lowerIsBetter: true, pattern: 'Velocidad corta · Aceleración',
    countsForHypertrophy: false,
    aliases: ['sprint 10m', 'sprint corto', 'salida explosiva', 'aceleracion 10m'],
    primaryMuscles: ['quads', 'glutes', 'hamstrings'], secondaryMuscles: ['calves', 'core'],
    techNote: 'Salida desde posición atlética baja de portero hacia delante o diagonal 45°. Registra tu mejor tiempo en segundos (ej. 1.88s). Descanso completo 90–120s (aláctico).',
    source: 'NSCA · Desarrollo de aceleración aláctica (sistema ATP-PCr): descansos largos para preservar velocidad máxima.',
    standards: { metric: 'time_low', beginner: 2.30, novice: 2.10, intermediate: 1.92, advanced: 1.78, elite: 1.66 }
  },
  {
    id: 'gk_pro_agility_5105', name: 'Pro-Agility 5-10-5 / Cambio de Dirección 180°', discipline: 'goalkeeper',
    gkBlock: 'agility', type: 'timed_speed', lowerIsBetter: true, pattern: 'COD 180° · Cronometrado',
    countsForHypertrophy: false,
    aliases: ['pro agility', '5-10-5', '505', 'cambio de direccion', 'cod'],
    primaryMuscles: ['quads', 'glutes', 'hamstrings'], secondaryMuscles: ['calves', 'core'],
    techNote: 'Sprint 5 m a un lado, giro 180° plantando pie exterior, 10 m al lado opuesto, giro 180° y 5 m al centro. Registra tu mejor tiempo en segundos (ej. 4.55s). Descanso 90–120s.',
    source: 'Nimphius et al. (2018) · Eficiencia de cambio de dirección (COD) y simetría bilateral de frenada.',
    standards: { metric: 'time_low', beginner: 5.30, novice: 4.95, intermediate: 4.65, advanced: 4.38, elite: 4.15 }
  },
  {
    id: 'gk_reactive_split_step', name: 'Split-Step Reactivo + Arranque Direccional', discipline: 'goalkeeper',
    gkBlock: 'agility', type: 'bodyweight', pattern: 'Agilidad reactiva · Estímulo',
    countsForHypertrophy: false,
    aliases: ['split step', 'split-step', 'reaccion', 'arranque reactivo'],
    primaryMuscles: ['calves', 'quads'], secondaryMuscles: ['glutes', 'core'],
    techNote: 'Micro-salto preparatorio (pies activos en metatarso) seguido de arranque explosivo de 2–3 pasos ante estímulo sonoro/visual (izq./der./delante). Descanso 60–75s.',
    source: 'Sheppard & Young (2006) · Diferenciación entre COD preplanificado y agilidad reactiva perceptivo-motora.',
    standards: { metric: 'reps', beginner: 4, novice: 6, intermediate: 8, advanced: 10, elite: 14 }
  },
  {
    id: 'gk_fast_feet_line', name: 'Fast Feet / Trabajo de Pies sobre Línea', discipline: 'goalkeeper',
    gkBlock: 'agility', type: 'isometric', pattern: 'Frecuencia de apoyo · SSC rápido',
    countsForHypertrophy: false,
    aliases: ['fast feet', 'escalera', 'pies rapidos', 'ickey shuffle', 'trabajo de pies'],
    primaryMuscles: ['calves'], secondaryMuscles: ['quads', 'core'],
    techNote: 'Apoyos veloces cruzando una línea del suelo con contacto mínimo (<200 ms) y tobillo rígido. Mantén torso estable y brazos activos. Descanso 45–60s.',
    source: 'NSCA · Ciclo estiramiento-acortamiento (SSC) rápido (<250 ms) y recolocación de pies previa a la estirada.',
    standards: { metric: 'hold', beginner: 10, novice: 15, intermediate: 20, advanced: 28, elite: 35 }
  },

  // Bloque 2 · Potencia Explosiva, Pliometría y Blindaje Específico
  {
    id: 'gk_skater_jumps', name: 'Skater Jumps con Estabilización (Saltos Laterales)', discipline: 'goalkeeper',
    gkBlock: 'plyometrics', type: 'bodyweight', pattern: 'Pliometría lateral · Empuje estirada',
    plyoContactsPerRep: 1, countsForHypertrophy: false,
    aliases: ['skater jumps', 'skaters', 'saltos patinador', 'lateral bounds', 'skater jumps con estabilizacion'],
    primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['calves', 'hamstrings', 'core'],
    techNote: 'Impulso lateral máximo a una pierna replicando el vector de estirada. Fase 1: aterriza en silencio y mantén 2s (stick). Fase 2: encadena rebotes reactivos. Descanso 90s.',
    source: 'NSCA Lateral Force Vector · Desarrollo de potencia en plano frontal y absorción excéntrica unilateral.',
    standards: { metric: 'reps', beginner: 4, novice: 6, intermediate: 8, advanced: 12, elite: 16 }
  },
  {
    id: 'gk_lateral_hops', name: 'Saltos Laterales Continuos sobre Línea / Valla', discipline: 'goalkeeper',
    gkBlock: 'plyometrics', type: 'bodyweight', pattern: 'Pliometría reactiva · SSC rápido',
    plyoContactsPerRep: 1, countsForHypertrophy: false,
    aliases: ['saltos laterales', 'lateral hops', 'vallas laterales', 'rebotes laterales'],
    primaryMuscles: ['calves', 'quads'], secondaryMuscles: ['glutes', 'core'],
    techNote: 'Rebotes laterales continuos imaginando que el suelo quema (mínimo tiempo de contacto). Rodillas semi-rígidas y tobillo reactivo. Descanso 90s.',
    source: 'NSCA · Índice de fuerza reactiva (RSI) y SSC rápido (<250 ms) para recuperaciones tras parada.',
    standards: { metric: 'reps', beginner: 6, novice: 8, intermediate: 10, advanced: 14, elite: 18 }
  },
  {
    id: 'gk_cmj_box_jump', name: 'Salto Vertical Contramovimiento (CMJ / Box Jump)', discipline: 'goalkeeper',
    gkBlock: 'plyometrics', type: 'bodyweight', pattern: 'Pliometría vertical · Balón aéreo',
    plyoContactsPerRep: 1, countsForHypertrophy: false,
    aliases: ['cmj', 'box jump', 'salto vertical', 'salto cajon'],
    primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['calves', 'hamstrings'],
    techNote: 'Bajada rápida a cuarto de sentadilla y extensión explosiva máxima hacia arriba (triple extensión). Aterrizaje amortiguado silencioso. Descanso 90–120s.',
    source: 'NSCA · SSC lento (>250 ms) y potencia concéntrica vertical para salidas a centros/balones aéreos.',
    standards: { metric: 'reps', beginner: 4, novice: 5, intermediate: 6, advanced: 8, elite: 10 }
  },
  {
    id: 'gk_pogo_jumps', name: 'Pogo Jumps (Rebotes Reactivos de Tobillo)', discipline: 'goalkeeper',
    gkBlock: 'plyometrics', type: 'bodyweight', pattern: 'Reactividad de tobillo · Aquiles',
    plyoContactsPerRep: 1, countsForHypertrophy: false,
    aliases: ['pogo', 'pogo jumps', 'rebotes tobillo'],
    primaryMuscles: ['calves'], secondaryMuscles: ['quads'],
    techNote: 'Saltos verticales con piernas casi rectas y puntas elevadas en el aire (dorsiflexión). Rebote seco desde el metatarso sin hundir talones. Descanso 60–90s.',
    source: 'NSCA · Rigidez tendinosa de Aquiles y SSC rápido (<200 ms) para explosividad del primer paso.',
    standards: { metric: 'reps', beginner: 8, novice: 10, intermediate: 14, advanced: 18, elite: 24 }
  },
  {
    id: 'gk_dive_drive_push', name: 'Empuje Lateral desde Posición Baja (Dive-Drive)', discipline: 'goalkeeper',
    gkBlock: 'plyometrics', type: 'bodyweight', pattern: 'Potencia concéntrica · RFD bajo',
    plyoContactsPerRep: 1, countsForHypertrophy: false,
    aliases: ['dive drive', 'empuje lateral', 'empuje bajo'],
    primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings', 'calves', 'core'],
    techNote: 'Partiendo desde sentadilla profunda lateral o posición semiarrodillada (sin balón ni colchoneta), explota lateralmente en un paso-salto potente frenando firme. Descanso 90s.',
    source: 'Especificidad de RFD (Rate of Force Development) desde centro de gravedad bajo para estiradas rasas.',
    standards: { metric: 'reps', beginner: 4, novice: 6, intermediate: 8, advanced: 10, elite: 12 }
  },
  {
    id: 'gk_copenhagen_adductor', name: 'Plancha Aductora de Copenhague (Copenhagen)', discipline: 'goalkeeper',
    gkBlock: 'plyometrics', type: 'isometric', pattern: 'Blindaje · Aductores e Ingle',
    countsForHypertrophy: true,
    aliases: ['copenhagen', 'copenhague', 'aductores', 'plancha aductora'],
    primaryMuscles: ['quads', 'core'], secondaryMuscles: ['glutes'],
    techNote: 'Plancha lateral con la pierna superior apoyada en banco/silla (rodilla = nivel 1; tobillo = nivel 2). Eleva cadera manteniendo cuerpo alineado. Registra segundos por lado.',
    source: 'Harøy et al. (2019, BJSM) · Programa progresivo de Copenhague: −41 % de incidencia de lesiones de ingle/aductores en fútbol.',
    standards: { metric: 'hold', beginner: 12, novice: 20, intermediate: 30, advanced: 42, elite: 55 }
  },
  {
    id: 'gk_nordic_hamstring', name: 'Curl Nórdico Excéntrico (Nordic Hamstring)', discipline: 'goalkeeper',
    gkBlock: 'plyometrics', type: 'bodyweight', pattern: 'Blindaje · Isquiotibiales excéntrico',
    countsForHypertrophy: true,
    aliases: ['nordic', 'nordico', 'curl nordico', 'nordic hamstring'],
    primaryMuscles: ['hamstrings'], secondaryMuscles: ['glutes', 'lower_back'],
    techNote: 'De rodillas con tobillos fijados (espaldera/sofá/banco), baja el torso recto frenando la caída 3–4 segundos con los isquios; empuja con las manos para volver.',
    source: 'FIFA 11+ & Al Attar et al. (2017) · Elongación fascicular excéntrica del bíceps femoral ante frenadas explosivas.',
    standards: { metric: 'reps', beginner: 3, novice: 5, intermediate: 8, advanced: 11, elite: 15 }
  },
  {
    id: 'gk_side_lying_hip_abduction', name: 'Abducción de Cadera Tumbado Lateral (Side-lying Hip Abduction)', discipline: 'goalkeeper',
    gkBlock: 'prevention', type: 'bodyweight', pattern: 'Preventivos · Glúteo medio y Estabilidad',
    countsForHypertrophy: true,
    aliases: ['abduccion de cadera', 'abducción de cadera', 'abduccion lateral', 'side lying hip abduction', 'hip abduction', 'gluteo medio'],
    primaryMuscles: ['glutes'], secondaryMuscles: ['core'],
    techNote: 'Tumbado de lado con cadera neutra (sin rotar pelvis hacia atrás), eleva la pierna superior extendida ligeramente hacia atrás con la punta neutra/hacia abajo. Admite tobillera o banda (lastre opcional).',
    source: 'Prevención de valgo dinámico de rodilla y estabilidad pélvica unilateral en aterrizajes y frenadas laterales.',
    standards: { metric: 'reps', beginner: 10, novice: 15, intermediate: 20, advanced: 28, elite: 36 }
  },
  {
    id: 'gk_isometric_split_squat', name: 'Isométrico en Split Squat (Aguante abajo)', discipline: 'goalkeeper',
    gkBlock: 'prevention', type: 'isometric', pattern: 'Preventivos · Isometría de rodilla y cadera',
    countsForHypertrophy: true,
    aliases: ['split squat isometrico', 'split squat isométrico', 'isometrico en split squat', 'isométrico en split squat', 'isometrico split squat', 'aguante split squat'],
    primaryMuscles: ['quads'], secondaryMuscles: ['glutes', 'hamstrings'],
    techNote: 'En posición de zancada estática con rodilla trasera a 2–3 cm del suelo y torso firme, mantén tensión activa empujando el suelo con el pie delantero. Registra segundos por lado.',
    source: 'Isometría en rango largo para tolerancia del tendón rotuliano y control de frenada baja en porteros.',
    standards: { metric: 'hold', beginner: 20, novice: 35, intermediate: 50, advanced: 70, elite: 90 }
  },

  // Bloque 3 · Movilidad, Flexibilidad y Estiramientos de Portero (NO infla fuerza/hipertrofia)
  {
    id: 'gk_hip_9090', name: 'Transiciones de Cadera 90/90', discipline: 'goalkeeper',
    gkBlock: 'mobility', type: 'isometric', pattern: 'Movilidad · Rotación de cadera',
    countsForHypertrophy: false,
    aliases: ['90/90', 'cadera 90 90', 'movilidad cadera'],
    primaryMuscles: ['glutes', 'quads'], secondaryMuscles: ['lower_back'],
    techNote: 'Sentado con ambas rodillas a 90°, rota lentamente las caderas de un lado a otro intentando no apoyar manos y manteniendo el pecho alto.',
    source: 'Prevención de pinzamiento femoroacetabular y sobrecarga pubiana en bloqueos bajos y estiradas.',
    standards: { metric: 'hold', beginner: 30, novice: 45, intermediate: 60, advanced: 90, elite: 120 }
  },
  {
    id: 'gk_cossack_squat', name: 'Sentadilla Cosaca Profunda (Cossack Squat)', discipline: 'goalkeeper',
    gkBlock: 'mobility', type: 'bodyweight', pattern: 'Movilidad activa · Aductores',
    countsForHypertrophy: false,
    aliases: ['cosaca', 'cossack', 'sentadilla cosaca'],
    primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings', 'calves'],
    techNote: 'Piernas muy abiertas, baja controlado hacia un lado manteniendo el talón apoyado y la otra pierna extendida con punta hacia arriba. Pausa 2s abajo.',
    source: 'Control motor en rango final (end-range mobility) para desplazamientos amplios en plano frontal.',
    standards: { metric: 'reps', beginner: 6, novice: 8, intermediate: 12, advanced: 16, elite: 20 }
  },
  {
    id: 'gk_frog_stretch', name: 'Estiramiento Rana con Balanceo (Frog Rocks)', discipline: 'goalkeeper',
    gkBlock: 'mobility', type: 'isometric', pattern: 'Flexibilidad · Ingle y Aductores',
    countsForHypertrophy: false,
    aliases: ['rana', 'frog', 'frog stretch', 'estiramiento aductores'],
    primaryMuscles: ['glutes', 'quads'], secondaryMuscles: ['lower_back'],
    techNote: 'En cuadrupedia con rodillas separadas y tobillos alineados, balancea la cadera suave hacia atrás exhalando sin arquear la lumbar.',
    source: 'Amplitud de abducción de cadera para posiciones bajas y bloqueos en cruz (split save).',
    standards: { metric: 'hold', beginner: 30, novice: 45, intermediate: 60, advanced: 90, elite: 120 }
  },
  {
    id: 'gk_worlds_greatest_stretch', name: 'World\'s Greatest Stretch (Cadera + Torácica)', discipline: 'goalkeeper',
    gkBlock: 'mobility', type: 'isometric', pattern: 'Movilidad global · Cadena posterior',
    countsForHypertrophy: false,
    aliases: ['worlds greatest', 'zancada rotacion', 'wgs', 'movilidad global'],
    primaryMuscles: ['hamstrings', 'glutes', 'core'], secondaryMuscles: ['shoulders_front', 'traps_upper_back'],
    techNote: 'Zancada amplia, codo interior al suelo, rotación torácica abriendo brazo al techo y extensión de rodilla delantera para elongar isquios. 45s por lado.',
    source: 'Protocolo multipolar EXOS / NSCA de calentamiento dinámico y movilidad toraco-lumbo-pélvica.',
    standards: { metric: 'hold', beginner: 30, novice: 45, intermediate: 60, advanced: 90, elite: 120 }
  },
  {
    id: 'gk_shoulder_wall_slides', name: 'Movilidad de Hombro y Escápula (Wall Slides + Banda)', discipline: 'goalkeeper',
    gkBlock: 'mobility', type: 'bodyweight', pattern: 'Movilidad · Cintura escapular',
    countsForHypertrophy: false,
    aliases: ['wall slides', 'movilidad hombro', 'dislocaciones', 'escapulas'],
    primaryMuscles: ['shoulders_front', 'rear_delts'], secondaryMuscles: ['traps_upper_back'],
    techNote: 'Espalda y antebrazos pegados a la pared deslizando hacia arriba sin despegar la zona lumbar; combinar con dislocaciones suaves con banda o pica.',
    source: 'Salud del manguito rotador y control escapular ante caídas laterales y lanzamientos largos.',
    standards: { metric: 'reps', beginner: 8, novice: 10, intermediate: 14, advanced: 18, elite: 24 }
  },
  {
    id: 'gk_ankle_hamstring_mob', name: 'Dorsiflexión Tobillo (Knee-to-Wall) + Isquios Activo', discipline: 'goalkeeper',
    gkBlock: 'mobility', type: 'isometric', pattern: 'Movilidad · Tobillo e Isquios',
    countsForHypertrophy: false,
    aliases: ['tobillo', 'dorsiflexion', 'knee to wall', 'isquios activo'],
    primaryMuscles: ['calves', 'hamstrings'], secondaryMuscles: [],
    techNote: 'Lleva la rodilla hacia la pared sin levantar el talón (10–12 cm) + elevaciones activas de pierna recta tumbado con toalla/banda. 45s por lado.',
    source: 'La dorsiflexión óptima reduce estrés en tendón de Aquiles/rodilla durante frenadas y posturas bajas.',
    standards: { metric: 'hold', beginner: 30, novice: 45, intermediate: 60, advanced: 90, elite: 120 }
  }
];

/* 4 Calisthenics Skill Trees (Steven Low — Overcoming Gravity 2nd Ed. + Prilepin Isometric Tables) */
window.TENSOR.SKILL_TREES = [
  {
    id: 'handstand',
    name: 'Pino Libre (Handstand)',
    shortName: 'Pino libre',
    category: 'Equilibrio y Empuje Vertical',
    color: '#10b981',
    defaultActive: true,
    muscleImpact: ['shoulders_front', 'core', 'forearms', 'triceps'],
    source: 'Steven Low — Overcoming Gravity (2ª ed.), progresión de equilibrio en línea recta y tabla de Prilepin adaptada a holds.',
    nodes: [
      {
        id: 'hs_1', level: 1, name: 'Wall Plank (Plancha en pared 45°)',
        subtitle: 'Alineación escapular y tolerancia de muñecas',
        isometric: true, metricType: 'isometric', targetSets: 3, targetValue: 45, linkedExerciseId: 'handstand_wall',
        description: 'Pies apoyados en la pared a altura de cadera, manos firmes en el suelo empujando activamente (elevación escapular) con el cuerpo totalmente recto.',
        cues: ['Empuja el suelo alejando las orejas de los hombros (elevación escapular).', 'Retroversión pélvica activa (glúteos y abdomen apretados).', 'Codos bloqueados y dedos ligeramente abiertos agarrando el suelo.'],
        errors: ['Arqueo lumbar ("banana") por falta de activación abdominal.', 'Hundir los hombros hacia las orejas.', 'Mirar hacia delante extendiendo demasiado el cuello.'],
        masteryCriteria: '3 series × 45s con línea recta limpia y sin fatiga excesiva en muñecas.',
        source: 'Overcoming Gravity (Nivel 1–2) · Prilepin Isométrico: trabaja al ~70 % de tu máximo hold por serie.'
      },
      {
        id: 'hs_2', level: 2, name: 'Pino Pecho a Pared (Chest-to-Wall)',
        subtitle: 'Línea vertical real y resistencia de hombros',
        isometric: true, metricType: 'isometric', targetSets: 3, targetValue: 45, linkedExerciseId: 'handstand_wall',
        description: 'Camina con los pies por la pared hasta quedar con el pecho mirando a la pared, manos a ~10–15 cm del zócalo y solo la punta de los pies tocando.',
        cues: ['Empuje vertical máximo desde los hombros ("crecer hacia el techo").', 'Pies juntos y puntas extendidas tocando suavemente la pared.', 'Mirada fija entre las manos.'],
        errors: ['Apoyar el abdomen o muslos contra la pared.', 'Manos demasiado separadas (> ancho de hombros).', 'Doblar codos al cansarse.'],
        masteryCriteria: '3 series × 45s de pino pecho a pared con línea completamente vertical y respiración controlada.',
        source: 'Overcoming Gravity (Nivel 3) · Requisito de resistencia estructural antes de priorizar equilibrio libre.'
      },
      {
        id: 'hs_3', level: 3, name: 'Heel & Toe Pulls (Control de dedos)',
        subtitle: 'Reflejo de equilibrio con yemas y talón de mano',
        isometric: false, metricType: 'reps', targetSets: 3, targetValue: 8, linkedExerciseId: 'handstand_wall',
        description: 'Desde pecho a pared (toe pulls) y espalda a pared (heel pulls), despega los pies suavemente usando únicamente presión de dedos y muñecas para encontrar el punto de flotación.',
        cues: ['Presiona las yemas de los dedos contra el suelo si caes hacia la espalda (overbalance).', 'Desplaza levemente el peso hacia el talón de la mano si caes hacia el pecho (underbalance).', 'Mantén la línea bloqueada: el ajuste nace en las manos, no doblando rodillas.'],
        errors: ['Patear la pared para despegar en lugar de transferir peso con los dedos.', 'Abrir y cerrar el ángulo de hombros para corregir.'],
        masteryCriteria: '3 series × 8 despegues controlados sosteniendo 3–5s de flotación por repetición.',
        source: 'Overcoming Gravity · Aprendizaje motor: el equilibrio de pino es 80 % control fino de flexores de dedos.'
      },
      {
        id: 'hs_4', level: 4, name: 'Pino Libre 10s (Kick-up consistente)',
        subtitle: 'Entrada limpia sin pared y control inicial',
        isometric: true, metricType: 'isometric', targetSets: 5, targetValue: 10, linkedExerciseId: 'handstand_free',
        description: 'Subida en tijera controlada al pino libre sin asistencia de pared, logrando frenar el impulso con presión de dedos y mantener la línea.',
        cues: ['Inicia con hombros ya sobre las manos antes de patear.', 'Sube con pierna guía recta y junta la segunda arriba sin golpear.', 'Aprende a salir en "pirouette bail" (giro lateral seguro) antes de practicar en espacio abierto.'],
        errors: ['Lanzarse con demasiado impulso buscando "suerte".', 'Dejar la cabeza colgando o hiperextendida.'],
        masteryCriteria: '5 intentos × 10s sólidos de pino libre en una misma sesión (≥70 % de tasa de acierto).',
        source: 'Overcoming Gravity (Nivel 4–5) · Practicar fresco al inicio de sesión (baja fatiga del SNC).'
      },
      {
        id: 'hs_5', level: 5, name: 'Pino Libre 30s Sólido',
        subtitle: 'Dominio estable de línea recta',
        isometric: true, metricType: 'isometric', targetSets: 3, targetValue: 30, linkedExerciseId: 'handstand_free',
        description: 'Pino libre completamente estable en línea vertical durante 30 segundos seguidos, con respiración fluida y micro-ajustes casi imperceptibles.',
        cues: ['Bloquea costillas hacia abajo y mantén glúteos firmes.', 'Micro-pulsaciones constantes con las yemas de los dedos.', 'Respiración diafragmática corta sin perder presión intraabdominal.'],
        errors: ['Caminar con las manos para salvar el equilibrio.', 'Aguantar la respiración hasta quedarse sin aire a los 15s.'],
        masteryCriteria: '3 series × 30s de pino libre con manos quietas (sin pasos) y línea recta.',
        source: 'Overcoming Gravity (Nivel 6) · Base oficial para avanzar a Press to Handstand y HSPU libre.'
      },
      {
        id: 'hs_6', level: 6, name: 'Pino 60s / Transición a Straddle Press',
        subtitle: 'Maestría de equilibrio y fuerza específica',
        isometric: true, metricType: 'isometric', targetSets: 2, targetValue: 60, linkedExerciseId: 'handstand_free',
        description: 'Capacidad de sostener el pino un minuto completo e introducir variaciones de piernas (straddle, tuck) manteniendo caderas apiladas sobre manos.',
        cues: ['Abre a straddle despacio compensando con mínima inclinación de hombros.', 'Mantén codos totalmente bloqueados durante los cambios de forma.'],
        errors: ['Perder tensión en escápulas al abrir piernas.'],
        masteryCriteria: '2 × 60s de pino libre limpio o 3 negativos controlados de Straddle Press.',
        source: 'Overcoming Gravity (Nivel 7+) · Tabla de Prilepin para resistencia isométrica avanzada.'
      }
    ]
  },
  {
    id: 'front_lever',
    name: 'Front Lever',
    shortName: 'Front Lever',
    category: 'Tirón Isométrico de Brazo Recto',
    color: '#06b6d4',
    defaultActive: true,
    muscleImpact: ['lats', 'core', 'rear_delts', 'traps_upper_back', 'lower_back'],
    source: 'Steven Low — Overcoming Gravity (2ª ed.), progresión de palanca horizontal y dosificación Prilepin Isométrica.',
    nodes: [
      {
        id: 'fl_1', level: 1, name: 'Colgado Activo y Pulls Escapulares',
        subtitle: 'Depresión escapular y tensión de dorsales con codos rectos',
        isometric: false, metricType: 'reps', targetSets: 4, targetValue: 10, linkedExerciseId: 'pullup_weighted',
        description: 'Colgado de la barra con codos totalmente extendidos, deprime y retrae ligeramente las escápulas inclinando el torso hacia atrás activando el dorsal ancho.',
        cues: ['Codos 100 % bloqueados en todo momento.', 'Empuja la barra "hacia abajo hacia tus caderas" activando los dorsales.', 'Mantén 1–2 segundos arriba en cada repetición.'],
        errors: ['Flexionar los bíceps para subir.', 'Encoger los hombros hacia las orejas.'],
        masteryCriteria: '4 series × 10 repeticiones controladas con pausa de 2s + 10 dominadas estrictas.',
        source: 'Overcoming Gravity · Preparación tendinosa del bíceps distal y control escapular.'
      },
      {
        id: 'fl_2', level: 2, name: 'Tuck Front Lever',
        subtitle: 'Primera palanca horizontal completa',
        isometric: true, metricType: 'isometric', targetSets: 4, targetValue: 18, linkedExerciseId: 'front_lever_tuck',
        description: 'Rodillas pegadas al pecho, espalda totalmente paralela al suelo y brazos rectos tirando activamente hacia la cadera.',
        cues: ['Espalda completamente horizontal (ni caderas muy altas ni colgando).', 'Escápulas retraídas/neutras y fuertemente deprimidas.', 'Agarre firme (pulgar rodeando la barra) y codos bloqueados.'],
        errors: ['Doblar los codos ligeramente (alivia el dorsal y frena la transferencia).', 'Redondear excesivamente la espalda alta dejando caer la cadera.'],
        masteryCriteria: '4 series × 18s (o 3×20s) con espalda horizontal y brazos estrictamente rectos.',
        source: 'Overcoming Gravity (Nivel 4) · Prilepin Isométrico: ~60s de volumen total efectivo por sesión.'
      },
      {
        id: 'fl_3', level: 3, name: 'Advanced Tuck Front Lever',
        subtitle: 'Apertura de cadera a 90° y espalda plana',
        isometric: true, metricType: 'isometric', targetSets: 4, targetValue: 15, linkedExerciseId: 'front_lever_tuck',
        description: 'Desde el tuck, aleja las rodillas del pecho hasta que los muslos queden perpendiculares al suelo (ángulo cadera 90°) y la zona lumbar quede completamente plana.',
        cues: ['Aplana la zona lumbar activando glúteos y abdomen.', 'Tira de la barra hacia tus muslos manteniendo los hombros atrás.', 'Grábate de perfil para verificar que las caderas no caen.'],
        errors: ['Dejar las rodillas cerca del pecho pensando que estás en Advanced Tuck.', 'Protracción escapular extrema que hunde el pecho.'],
        masteryCriteria: '4 series × 15s con espalda plana y ángulo fémur-torso ≥ 90°.',
        source: 'Overcoming Gravity (Nivel 5) · Gran salto de palanca: combina holds con Tuck FL Rows.'
      },
      {
        id: 'fl_4', level: 4, name: 'Single-Leg Front Lever',
        subtitle: 'Palanca asimétrica (una pierna extendida)',
        isometric: true, metricType: 'isometric', targetSets: 4, targetValue: 12, linkedExerciseId: 'front_lever_tuck',
        description: 'Una pierna completamente extendida en línea con el torso y la otra flexionada con el pie cerca de la rodilla contraria. Alterna piernas entre series.',
        cues: ['Alinea hombro, cadera y tobillo de la pierna extendida en una misma horizontal.', 'Aprieta el glúteo de la pierna estirada.', 'Alterna pierna izquierda/derecha para simetría.'],
        errors: ['Dejar caer la cadera del lado extendido (rotación pélvica).', 'Bajar la pierna estirada por debajo de la horizontal.'],
        masteryCriteria: '4 series × 12s (2 por cada pierna) completamente horizontal.',
        source: 'Overcoming Gravity (Nivel 6) · Puente crítico hacia Straddle.'
      },
      {
        id: 'fl_5', level: 5, name: 'Straddle Front Lever',
        subtitle: 'Ambas piernas extendidas en apertura lateral',
        isometric: true, metricType: 'isometric', targetSets: 4, targetValue: 10, linkedExerciseId: 'front_lever_full',
        description: 'Cuerpo totalmente horizontal con ambas piernas completamente estiradas y abiertas en V (straddle), reduciendo ligeramente el brazo de palanca respecto al Full.',
        cues: ['Rodillas bloqueadas y puntas de los pies en extensión.', 'Empuja la barra con dorsales manteniendo la pelvis en retroversión.', 'Baja desde inverted hang con control para entrar en línea.'],
        errors: ['Flexionar rodillas ("falso straddle").', 'Picar caderas hacia abajo al pasar los 3 segundos.'],
        masteryCriteria: '4 series × 10s limpios en horizontal sin flexión de codos ni rodillas.',
        source: 'Overcoming Gravity (Nivel 7) · Apoyar con dominadas lastradas (>1.5×PC) y Half-Lay raises.'
      },
      {
        id: 'fl_6', level: 6, name: 'Full Front Lever',
        subtitle: 'Palanca horizontal completa con piernas juntas',
        isometric: true, metricType: 'isometric', targetSets: 3, targetValue: 10, linkedExerciseId: 'front_lever_full',
        description: 'Cuerpo completamente recto, horizontal y paralelo al suelo con piernas juntas y brazos extendidos.',
        cues: ['Tensión corporal total desde el agarre hasta las puntas de los pies.', 'Mantén la cabeza neutra alineada con la columna.'],
        errors: ['Pérdida de línea en cadera o flexión mínima de codos.'],
        masteryCriteria: '3 series × 10s (o 1 máximo de ≥12–15s) verificados de perfil en horizontal exacta.',
        source: 'Overcoming Gravity (Nivel 8) · Referencia clásica de fuerza relativa de tirón.'
      }
    ]
  },
  {
    id: 'muscle_up',
    name: 'Muscle-Up en Barra',
    shortName: 'Muscle-Up',
    category: 'Tirón Explosivo y Transición',
    color: '#f59e0b',
    defaultActive: true,
    muscleImpact: ['lats', 'triceps', 'chest', 'forearms'],
    source: 'Steven Low — Overcoming Gravity (2ª ed.), progresión de tirón alto explosivo, agarre falso y transición.',
    nodes: [
      {
        id: 'mu_1', level: 1, name: 'Base de Dominadas y Fondos Estrictos',
        subtitle: 'Fuerza estructural mínima de tirón y empuje',
        isometric: false, metricType: 'reps', targetSets: 3, targetValue: 10, linkedExerciseId: 'pullup_weighted',
        description: 'Construir una base sólida de dominadas estrictas (pecho a barra) y fondos limpios para proteger codos y hombros en la transición.',
        cues: ['Rango completo desde brazos totalmente extendidos hasta barbilla/clavícula sobre la barra.', 'Sin balanceo de piernas (hollow body).'],
        errors: ['Intentar muscle-ups con <8 dominadas estrictas (alto riesgo de epitrocleítis).'],
        masteryCriteria: '3 × 10 dominadas estrictas + 3 × 12 fondos en paralelas (o 1RM dominada ≥ 1.30×PC).',
        source: 'Overcoming Gravity · Prerrequisito articular y de fuerza absoluta.'
      },
      {
        id: 'mu_2', level: 2, name: 'Dominadas Explosivas al Pecho / Esternón',
        subtitle: 'Potencia de tirón (tasa de desarrollo de fuerza)',
        isometric: false, metricType: 'reps', targetSets: 5, targetValue: 5, linkedExerciseId: 'high_pullup',
        description: 'Tirar con máxima aceleración desde el inicio llevando la barra por debajo del pecho (esternón / boca del estómago), describiendo una ligera "C" alrededor de la barra.',
        cues: ['Piensa en empujar la barra hacia abajo hacia tus caderas, no solo subir en vertical.', 'Descansa 2–3 min entre series: la explosividad requiere frescura neural.'],
        errors: ['Hacer muchas repeticiones lentas cuando pierdes altura.', 'Tirar pegado a la barra chocando el pecho contra ella.'],
        masteryCriteria: '5 series × 5 repeticiones llevando el esternón claramente a la altura de la barra.',
        source: 'Overcoming Gravity · Entrenamiento de potencia (bajas reps, máxima velocidad concéntrica).'
      },
      {
        id: 'mu_3', level: 3, name: 'Fondos en Barra Recta',
        subtitle: 'Fuerza en la fase final de empuje',
        isometric: false, metricType: 'reps', targetSets: 4, targetValue: 10, linkedExerciseId: 'straight_bar_dip',
        description: 'Fondos por encima de una barra fija bajando el pecho hasta tocarla e inclinando el torso ligeramente hacia delante para mantener el centro de masas sobre la barra.',
        cues: ['Inclina los hombros ligeramente por delante de la barra al bajar.', 'Empuja hasta bloquear completamente codos arriba.'],
        errors: ['Quedarse a medio recorrido sin bajar el pecho hacia la barra.'],
        masteryCriteria: '4 series × 10 fondos profundos y limpios en barra recta.',
        source: 'Overcoming Gravity · Garantiza rematar la transición sin estancarse abajo.'
      },
      {
        id: 'mu_4', level: 4, name: 'Transiciones Negativas y en Barra Baja',
        subtitle: 'Mecánica de giro de muñecas y rotación de codos',
        isometric: false, metricType: 'reps', targetSets: 4, targetValue: 5, linkedExerciseId: 'muscleup_bar',
        description: 'Practica la fase exacta de transición mediante negativos lentos (bajando desde arriba de la barra controlando el paso de codos) y muscle-ups asistidos en barra baja con ligero salto.',
        cues: ['Rota las muñecas por encima de la barra (o usa agarre semi-falso).', 'Mantén los codos cerrados apuntando hacia atrás, nunca abiertos hacia fuera.', 'Mete cabeza y hombros rápidamente por encima de la barra.'],
        errors: ['Subir un brazo antes que el otro ("chicken wing", muy lesivo para el hombro).'],
        masteryCriteria: '4 series × 5 negativos ultra lentos (≥4s atravesando la transición) simétricos con ambos brazos.',
        source: 'Overcoming Gravity · La transición simétrica elimina el "chicken wing".'
      },
      {
        id: 'mu_5', level: 5, name: 'Primer Muscle-Up Limpio en Barra',
        subtitle: 'Repeticiones individuales limpias sin chicken-wing',
        isometric: false, metricType: 'reps', targetSets: 5, targetValue: 1, linkedExerciseId: 'muscleup_bar',
        description: 'Muscle-up completo con ambos brazos pasando a la vez, con mínimo o nulo balanceo de rodillas.',
        cues: ['Inicia un ligero hollow swing controlado, tira explosivo en el punto muerto frontal.', 'Acelera el pecho hacia delante justo al llegar a la altura del esternón.'],
        errors: ['Encoger rodillas bruscamente al pecho (kipping excesivo).', 'Asimetría de codos.'],
        masteryCriteria: '5 singles (5 × 1) limpias y simétricas en una sesión con 2–3 min de descanso.',
        source: 'Overcoming Gravity (Nivel 5–6) · Consolidación técnica antes de acumular volumen.'
      },
      {
        id: 'mu_6', level: 6, name: 'Muscle-Up Estricto (3 × 3+ sin kipping)',
        subtitle: 'Dominio estricto con agarre falso / control total',
        isometric: false, metricType: 'reps', targetSets: 3, targetValue: 3, linkedExerciseId: 'muscleup_bar',
        description: 'Series de muscle-ups estrictos con piernas rectas y juntas, sin impulso de piernas, demostrando fuerza y técnica puras.',
        cues: ['Piernas extendidas y juntas en ligero hollow.', 'Ritmo controlado tanto en la subida como en la bajada.'],
        errors: ['Perder control en el descenso dejando caer los hombros de golpe.'],
        masteryCriteria: '3 series × 3 repeticiones estrictas consecutivas con piernas rectas.',
        source: 'Overcoming Gravity (Nivel 7) · Referente de dominio real de Muscle-Up.'
      }
    ]
  },
  {
    id: 'l_sit',
    name: 'L-Sit y Compresión',
    shortName: 'L-Sit',
    category: 'Core, Compresión y Depresión Escapular',
    color: '#38bdf8',
    defaultActive: false,
    muscleImpact: ['core', 'quads', 'triceps', 'shoulders_front'],
    source: 'Steven Low — Overcoming Gravity (2ª ed.), progresión de L-Sit en suelo y desarrollo de compresión de cadera.',
    nodes: [
      {
        id: 'ls_1', level: 1, name: 'L-Sit con Apoyo de Pies (Foot-Supported)',
        subtitle: 'Depresión escapular firme y bloqueo de brazos',
        isometric: true, metricType: 'isometric', targetSets: 3, targetValue: 45, linkedExerciseId: 'lsit_hold',
        description: 'Sentado en el suelo con piernas rectas, manos a los lados de los muslos empujando el suelo para elevar la cadera mientras los talones permanecen apoyados.',
        cues: ['Empuja con fuerza los hombros hacia abajo (depresión escapular total).', 'Codos 100 % bloqueados.', 'Saca el pecho ligeramente evitando hundir el cuello.'],
        errors: ['Hombros subidos hacia las orejas.', 'Doblar codos para empujar.'],
        masteryCriteria: '3 series × 45s con depresión escapular firme y sin dolor de muñecas.',
        source: 'Overcoming Gravity (Nivel 1) · Base de fuerza escapular inferior.'
      },
      {
        id: 'ls_2', level: 2, name: 'L-Sit a Una Pierna (One-Leg)',
        subtitle: 'Activación de flexores de cadera y cuádriceps',
        isometric: true, metricType: 'isometric', targetSets: 4, targetValue: 20, linkedExerciseId: 'lsit_hold',
        description: 'Igual que el paso anterior pero elevando una pierna totalmente recta en el aire mientras el otro talón mantiene un apoyo ligero. Alterna piernas.',
        cues: ['Bloquea la rodilla de la pierna elevada (contracción fuerte de cuádriceps).', 'Mantén la cadera elevada y empujada ligeramente hacia delante.'],
        errors: ['Echar el torso muy hacia atrás para compensar falta de compresión.'],
        masteryCriteria: '4 series × 20s (2 por cada pierna) con rodilla bloqueada.',
        source: 'Overcoming Gravity (Nivel 2) · Complementar con Seated Pike Compression drills.'
      },
      {
        id: 'ls_3', level: 3, name: 'Tuck L-Sit (Suelo)',
        subtitle: 'Suspensión total del cuerpo',
        isometric: true, metricType: 'isometric', targetSets: 4, targetValue: 20, linkedExerciseId: 'lsit_hold',
        description: 'Todo el peso soportado por las manos en el suelo con las rodillas recogidas hacia el pecho y los pies completamente separados del suelo.',
        cues: ['Empuja la cadera ligeramente hacia delante respecto a las manos.', 'Mantén la depresión escapular constante durante todo el hold.'],
        errors: ['Dejar los pies colgando hacia atrás detrás de las manos (tuck trasero).'],
        masteryCriteria: '4 series × 20s de Tuck L-Sit en suelo plano (sin paralelas) con cadera adelantada.',
        source: 'Overcoming Gravity (Nivel 3) · Prilepin Isométrico: acumula ~60s efectivos.'
      },
      {
        id: 'ls_4', level: 4, name: 'Full L-Sit en Suelo',
        subtitle: 'Piernas extendidas paralelas al suelo',
        isometric: true, metricType: 'isometric', targetSets: 3, targetValue: 20, linkedExerciseId: 'lsit_hold',
        description: 'Suspensión completa sobre manos en suelo plano con ambas piernas juntas, rodillas bloqueadas y muslos paralelos al suelo formando 90° exactos.',
        cues: ['Puntas extendidas, rodillas 100 % bloqueadas.', 'Aprieta cuádriceps y abdomen bajo para evitar que caigan los talones.', 'Manos ligeramente rotadas hacia fuera si ayuda a las muñecas.'],
        errors: ['Micro-flexión de rodillas por rigidez de isquiotibiales.', 'Hombros colapsados.'],
        masteryCriteria: '3 series × 20s (o 1 hold máximo ≥ 30s) en suelo plano con piernas rectas a ≥90°.',
        source: 'Overcoming Gravity (Nivel 4–5) · Estándar sólido de compresión y core en calistenia.'
      },
      {
        id: 'ls_5', level: 5, name: 'V-Sit (Progresión > 110°)',
        subtitle: 'Compresión avanzada y fuerza de tríceps en extensión',
        isometric: true, metricType: 'isometric', targetSets: 4, targetValue: 10, linkedExerciseId: 'lsit_hold',
        description: 'Eleva las piernas por encima de la horizontal empujando la cadera hacia delante y ligeramente hacia arriba con los hombros extendidos hacia atrás.',
        cues: ['Empuja caderas hacia delante mientras elevas piernas con máxima compresión.', 'Dedos apuntando hacia atrás o lateralmente para facilitar la extensión de hombro.'],
        errors: ['Flexionar codos para intentar levantar las piernas más alto.'],
        masteryCriteria: '4 series × 10s manteniendo piernas claramente por encima de 110° con codos bloqueados.',
        source: 'Overcoming Gravity (Nivel 6–7) · Transición hacia Manna y compresión de élite.'
      }
    ]
  }
];

/* Legacy generic Gym/Calisthenics templates removed cleanly on first upgrade (never touches user-created routines) */
window.TENSOR.LEGACY_GENERIC_TEMPLATE_IDS = [
  'tpl_cal_skills_pull',
  'tpl_gym_upper',
  'tpl_gym_lower',
  'tpl_cal_mu_push',
  'tpl_gym_pull_variants',
  'tpl_cal_upper_variants'
];

/* Default Visible Starter Exercises (Clean selectors: Calisthenics basics + Gym basics + all Goalkeeper) */
window.TENSOR.DEFAULT_VISIBLE_EXERCISE_IDS = [
  // Calistenia (fundamentales + tren inferior/isometría activos por defecto)
  'pullup_pronated',
  'chinup_supinated',
  'dip_chest',
  'pushup_strict',
  'hanging_leg_raise',
  'cal_bulgarian_split_squat',
  'cal_wall_sit',
  'cal_single_leg_glute_bridge',
  'cal_single_leg_calf_raise',
  // Gimnasio (5 fundamentales)
  'bench_press',
  'ohp_barbell',
  'cable_row_close',
  'barbell_squat',
  'rdl_barbell'
  // + todos los ejercicios de Portero (se añaden automáticamente por disciplina)
];

/* Athletic Rank Tiers for Transparent XP & Levels System */
window.TENSOR.XP_RANKS = [
  { minLevel: 1,  maxLevel: 3,  tier: 'Base',      color: '#94a3b8' },
  { minLevel: 4,  maxLevel: 6,  tier: 'Constante', color: '#38bdf8' },
  { minLevel: 7,  maxLevel: 9,  tier: 'Atlético',  color: '#10b981' },
  { minLevel: 10, maxLevel: 12, tier: 'Híbrido',   color: '#8b5cf6' },
  { minLevel: 13, maxLevel: 16, tier: 'Avanzado',  color: '#3b82f6' },
  { minLevel: 17, maxLevel: 20, tier: 'Élite',     color: '#f59e0b' },
  { minLevel: 21, maxLevel: 25, tier: 'Maestro',   color: '#ec4899' },
  { minLevel: 26, maxLevel: 999, tier: 'Apex',     color: '#f43f5e' }
];

/* Default Routine Templates (Only the 4 structured Goalkeeper routines; Gym & Calisthenics stay 100% custom) */
window.TENSOR.DEFAULT_TEMPLATES = [
  // 4 Rutinas Predefinidas de Preparación Física de Portero (0 balón)
  {
    id: 'tpl_gk_agility',
    name: 'Portero · Agilidad, COD y Velocidad Corta',
    discipline: 'goalkeeper',
    gkBlock: 'agility',
    notes: '20–25 min fresco (parque, pista o gimnasio). Descansos completos (60–120s) para máxima calidad neural.',
    source: 'NSCA · Dos\'Santos et al. (2018) · Sheppard & Young (2006) — COD en plano frontal y agilidad reactiva aláctica.',
    progressionPhases: {
      phase1: 'Fase 1 (Control y frenada): Prioriza técnica limpia de plantado del pie exterior, centro de gravedad bajo y pausa de 1–2s en cada frenada sin valgo de rodilla.',
      phase2: 'Fase 2 (Reactividad y velocidad máxima): Introduce estímulo aleatorio en el Split-Step, elimina pausas y busca mejorar tu crono en Pro-Agility 5-10-5 y Sprint 10 m.',
      advanceCriteria: 'Pasa a Fase 2 cuando completes 2–3 semanas con frenadas simétricas (izq./der.), rodilla alineada y tiempos estables sin perder técnica.'
    },
    items: [
      { exerciseId: 'gk_fast_feet_line', targetSets: 4, targetReps: 15, targetWeight: 0, note: '15–20s contacto mínimo' },
      { exerciseId: 'gk_reactive_split_step', targetSets: 4, targetReps: 5, targetWeight: 0, note: 'Estímulo visual/sonoro' },
      { exerciseId: 'gk_lateral_shuffle_stick', targetSets: 4, targetReps: 6, targetWeight: 0, note: '3 por lado, frenada firme' },
      { exerciseId: 'gk_pro_agility_5105', targetSets: 4, targetReps: 4.7, targetWeight: 0, note: 'Registra mejor tiempo (s)' },
      { exerciseId: 'gk_short_sprint_10m', targetSets: 4, targetReps: 1.95, targetWeight: 0, note: 'Descanso 90–120s completo' }
    ]
  },
  {
    id: 'tpl_gk_plyo',
    name: 'Portero · Potencia Explosiva y Pliometría',
    discipline: 'goalkeeper',
    gkBlock: 'plyometrics',
    notes: '~30 min · ~56 contactos pliométricos (zona óptima NSCA 40–60). Ejecutar SIEMPRE fresco al inicio, con ≥48h respecto a Pierna pesada.',
    source: 'NSCA Plyometric Guidelines · SSC rápido (<250 ms) y vector de fuerza lateral para estiradas.',
    progressionPhases: {
      phase1: 'Fase 1 (Estabilización con pausa "Stick"): Aterrizaje silencioso manteniendo 2s inmóvil en Skater Jumps y CMJ para enseñar absorción excéntrica y proteger tendones.',
      phase2: 'Fase 2 (Reactividad continua · GCT mínimo): Encadena saltos laterales y pogos con rebote inmediato ("suelo ardiendo") buscando máxima altura/distancia con mínima pausa.',
      advanceCriteria: 'Pasa a Fase 2 cuando domines 4×6 Skater Jumps con 2s de estabilización limpia en cada pierna sin desequilibrio ni molestias en tobillo/rodilla.'
    },
    items: [
      { exerciseId: 'gk_pogo_jumps', targetSets: 2, targetReps: 10, targetWeight: 0, note: '20 contactos · Tobillo reactivo' },
      { exerciseId: 'gk_skater_jumps', targetSets: 3, targetReps: 6, targetWeight: 0, note: '18 contactos · Stick 2s' },
      { exerciseId: 'gk_lateral_hops', targetSets: 2, targetReps: 6, targetWeight: 0, note: '12 contactos · Continuos' },
      { exerciseId: 'gk_cmj_box_jump', targetSets: 2, targetReps: 4, targetWeight: 0, note: '8 contactos · Máxima altura' },
      { exerciseId: 'gk_dive_drive_push', targetSets: 2, targetReps: 4, targetWeight: 0, note: 'Empuje desde cadera baja' }
    ]
  },
  {
    id: 'tpl_gk_prevention',
    name: 'Portero · Blindaje Preventivo (Ingle, Isquios y Hombro)',
    discipline: 'goalkeeper',
    gkBlock: 'plyometrics',
    notes: '18–20 min (casa o gimnasio). Protege las 3 zonas de mayor lesión en porteros: aductores, isquiotibiales y manguito rotador.',
    source: 'Harøy et al. (2019, BJSM) Copenhagen Adductor (−41 % lesiones ingle) · FIFA 11+ Nordic Hamstring.',
    items: [
      { exerciseId: 'gk_copenhagen_adductor', targetSets: 3, targetReps: 25, targetWeight: 0, note: '25s por lado (rodilla → tobillo)' },
      { exerciseId: 'gk_nordic_hamstring', targetSets: 3, targetReps: 6, targetWeight: 0, note: 'Excéntrica lenta 3–4s' },
      { exerciseId: 'gk_cossack_squat', targetSets: 3, targetReps: 8, targetWeight: 0, note: '4 por lado, pausa 2s abajo' },
      { exerciseId: 'gk_shoulder_wall_slides', targetSets: 3, targetReps: 12, targetWeight: 0, note: 'Control escapular sin arquear' }
    ]
  },
  {
    id: 'tpl_gk_mobility',
    name: 'Portero · Movilidad y Estiramientos Completos (15 min)',
    discipline: 'goalkeeper',
    gkBlock: 'mobility',
    notes: '15 min en casa (día de descanso o cierre de sesión). Baja fatiga: no infla carga de fuerza ni hipertrofia.',
    source: 'NSCA / EXOS · Movilidad de cadera en plano frontal, cadena posterior, dorsiflexión de tobillo y cintura escapular.',
    items: [
      { exerciseId: 'gk_hip_9090', targetSets: 2, targetReps: 60, targetWeight: 0, note: '60s transiciones continuas' },
      { exerciseId: 'gk_frog_stretch', targetSets: 2, targetReps: 45, targetWeight: 0, note: 'Balanceo suave exhalando' },
      { exerciseId: 'gk_worlds_greatest_stretch', targetSets: 2, targetReps: 45, targetWeight: 0, note: '45s por lado' },
      { exerciseId: 'gk_ankle_hamstring_mob', targetSets: 2, targetReps: 45, targetWeight: 0, note: '45s por lado' },
      { exerciseId: 'gk_shoulder_wall_slides', targetSets: 2, targetReps: 10, targetWeight: 0, note: 'Escápulas y hombro' }
    ]
  }
];
