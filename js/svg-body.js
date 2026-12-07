/* ==========================================================================
   TENSOR — Interactive Anatomical Male SVG Body Map (Front & Back Views)
   ========================================================================== */

window.TENSOR = window.TENSOR || {};

window.TENSOR.BodyMapSVG = (function () {

  function render(capacityMap, selectedMuscleId = null) {
    const fill = (id) => (capacityMap[id] ? capacityMap[id].color : '#1a202c');
    const cls = (id) => `muscle-region ${selectedMuscleId === id ? 'active-muscle' : ''}`;

    const frontSVG = `
      <svg class="body-svg" viewBox="0 0 220 440" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mapa muscular frontal">
        <!-- Base Silhouette (Head, Neck, Hands, Knees, Feet) -->
        <g fill="#141923" stroke="#252e3f" stroke-width="1.2">
          <!-- Head & Neck -->
          <ellipse cx="110" cy="33" rx="16.5" ry="21"/>
          <path d="M99 52 L96 72 L124 72 L121 52 Z"/>
          <!-- Pelvis / Briefs base -->
          <path d="M81 206 L139 206 L145 224 L110 240 L75 224 Z"/>
          <!-- Hands -->
          <path d="M44 226 L36 244 C35 250 40 254 45 252 L53 240 L55 226 Z"/>
          <path d="M176 226 L184 244 C185 250 180 254 175 252 L167 240 L165 226 Z"/>
          <!-- Knees -->
          <ellipse cx="89" cy="328" rx="12" ry="9"/>
          <ellipse cx="131" cy="328" rx="12" ry="9"/>
          <!-- Feet -->
          <path d="M77 412 L71 428 C71 432 82 434 95 432 L98 412 Z"/>
          <path d="M143 412 L149 428 C149 432 138 434 125 432 L122 412 Z"/>
        </g>

        <!-- Upper Traps hint (front collar) -->
        <g class="${cls('traps_upper_back')}" data-muscle="traps_upper_back" fill="${fill('traps_upper_back')}">
          <path d="M96 66 L76 76 L95 79 Z"/>
          <path d="M124 66 L144 76 L125 79 Z"/>
        </g>

        <!-- Shoulders (Front / Lateral Delts) -->
        <g class="${cls('shoulders_front')}" data-muscle="shoulders_front" fill="${fill('shoulders_front')}">
          <path d="M76 76 C62 79 53 90 54 109 C61 112 70 109 75 101 C77 92 78 83 76 76 Z"/>
          <path d="M144 76 C158 79 167 90 166 109 C159 112 150 109 145 101 C143 92 142 83 144 76 Z"/>
        </g>

        <!-- Chest (Pectorals) -->
        <g class="${cls('chest')}" data-muscle="chest" fill="${fill('chest')}">
          <path d="M77 80 L108 82 L108 124 C95 127 81 122 76 111 C74 100 75 88 77 80 Z"/>
          <path d="M143 80 L112 82 L112 124 C125 127 139 122 144 111 C146 100 145 88 143 80 Z"/>
        </g>

        <!-- Lats visible slightly under pecs -->
        <g class="${cls('lats')}" data-muscle="lats" fill="${fill('lats')}">
          <path d="M76 116 L82 125 L82 155 L74 136 Z"/>
          <path d="M144 116 L138 125 L138 155 L146 136 Z"/>
        </g>

        <!-- Biceps -->
        <g class="${cls('biceps')}" data-muscle="biceps" fill="${fill('biceps')}">
          <path d="M55 111 C50 128 50 148 53 163 L69 162 C72 147 73 128 73 107 C66 111 60 112 55 111 Z"/>
          <path d="M165 111 C170 128 170 148 167 163 L151 162 C148 147 147 128 147 107 C154 111 160 112 165 111 Z"/>
        </g>

        <!-- Forearms -->
        <g class="${cls('forearms')}" data-muscle="forearms" fill="${fill('forearms')}">
          <path d="M53 165 C46 184 44 205 44 225 L56 225 C61 205 66 184 68 164 Z"/>
          <path d="M167 165 C174 184 176 205 176 225 L164 225 C159 205 154 184 152 164 Z"/>
        </g>

        <!-- Core & Obliques -->
        <g class="${cls('core')}" data-muscle="core" fill="${fill('core')}">
          <!-- Obliques -->
          <path d="M83 128 L93 130 L92 198 L81 204 C79 180 80 152 83 128 Z"/>
          <path d="M137 128 L127 130 L128 198 L139 204 C141 180 140 152 137 128 Z"/>
          <!-- Rectus Abdominis (6-pack blocks) -->
          <rect x="95" y="128" width="13.5" height="20" rx="3.5"/>
          <rect x="111.5" y="128" width="13.5" height="20" rx="3.5"/>
          <rect x="95.5" y="151" width="13" height="20" rx="3.5"/>
          <rect x="111.5" y="151" width="13" height="20" rx="3.5"/>
          <path d="M96 174 L108.5 174 L108.5 204 L98 199 Z"/>
          <path d="M124 174 L111.5 174 L111.5 204 L122 199 Z"/>
        </g>

        <!-- Quadriceps -->
        <g class="${cls('quads')}" data-muscle="quads" fill="${fill('quads')}">
          <path d="M76 226 C70 258 72 292 78 320 L101 320 C106 292 108 264 107 240 L76 226 Z"/>
          <path d="M144 226 C150 258 148 292 142 320 L119 320 C114 292 112 264 113 240 L144 226 Z"/>
        </g>

        <!-- Calves / Lower legs (front sweep) -->
        <g class="${cls('calves')}" data-muscle="calves" fill="${fill('calves')}">
          <path d="M77 338 C71 358 73 386 78 411 L97 411 C102 388 104 360 99 338 Z"/>
          <path d="M143 338 C149 358 147 386 142 411 L123 411 C118 388 116 360 121 338 Z"/>
        </g>
      </svg>
    `;

    const backSVG = `
      <svg class="body-svg" viewBox="0 0 220 440" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mapa muscular trasero">
        <!-- Base Silhouette -->
        <g fill="#141923" stroke="#252e3f" stroke-width="1.2">
          <!-- Head & Neck -->
          <ellipse cx="110" cy="33" rx="16.5" ry="21"/>
          <path d="M99 52 L96 68 L124 68 L121 52 Z"/>
          <!-- Hands -->
          <path d="M44 226 L36 244 C35 250 40 254 45 252 L53 240 L55 226 Z"/>
          <path d="M176 226 L184 244 C185 250 180 254 175 252 L167 240 L165 226 Z"/>
          <!-- Back of knees -->
          <rect x="78" y="324" width="23" height="14" rx="5"/>
          <rect x="119" y="324" width="23" height="14" rx="5"/>
          <!-- Feet / Heels -->
          <path d="M78 412 L74 429 C74 433 86 434 97 431 L97 412 Z"/>
          <path d="M142 412 L146 429 C146 433 134 434 123 431 L123 412 Z"/>
        </g>

        <!-- Traps & Upper Back (Rhomboids) -->
        <g class="${cls('traps_upper_back')}" data-muscle="traps_upper_back" fill="${fill('traps_upper_back')}">
          <path d="M96 62 L124 62 L143 76 L134 114 L110 132 L86 114 L77 76 Z"/>
        </g>

        <!-- Rear Delts -->
        <g class="${cls('rear_delts')}" data-muscle="rear_delts" fill="${fill('rear_delts')}">
          <path d="M77 76 C62 80 54 91 55 109 C62 112 72 109 79 102 L83 84 Z"/>
          <path d="M143 76 C158 80 166 91 165 109 C158 112 148 109 141 102 L137 84 Z"/>
        </g>

        <!-- Lats (Latissimus Dorsi) -->
        <g class="${cls('lats')}" data-muscle="lats" fill="${fill('lats')}">
          <path d="M79 106 L86 116 L108 134 L108 168 L90 176 L79 162 C74 142 74 122 79 106 Z"/>
          <path d="M141 106 L134 116 L112 134 L112 168 L130 176 L141 162 C146 142 146 122 141 106 Z"/>
        </g>

        <!-- Triceps -->
        <g class="${cls('triceps')}" data-muscle="triceps" fill="${fill('triceps')}">
          <path d="M55 111 C50 128 50 148 53 163 L69 162 C73 145 74 126 75 107 C67 111 60 112 55 111 Z"/>
          <path d="M165 111 C170 128 170 148 167 163 L151 162 C147 145 146 126 145 107 C153 111 160 112 165 111 Z"/>
        </g>

        <!-- Forearms -->
        <g class="${cls('forearms')}" data-muscle="forearms" fill="${fill('forearms')}">
          <path d="M53 165 C46 184 44 205 44 225 L56 225 C61 205 66 184 68 164 Z"/>
          <path d="M167 165 C174 184 176 205 176 225 L164 225 C159 205 154 184 152 164 Z"/>
        </g>

        <!-- Lower Back / Spinal Erectors -->
        <g class="${cls('lower_back')}" data-muscle="lower_back" fill="${fill('lower_back')}">
          <path d="M84 168 L108 169 L108 206 L82 204 Z"/>
          <path d="M136 168 L112 169 L112 206 L138 204 Z"/>
        </g>

        <!-- Glutes -->
        <g class="${cls('glutes')}" data-muscle="glutes" fill="${fill('glutes')}">
          <path d="M81 205 L108.5 207 L108.5 256 C93 261 77 254 74 238 C73 224 76 213 81 205 Z"/>
          <path d="M139 205 L111.5 207 L111.5 256 C127 261 143 254 146 238 C147 224 144 213 139 205 Z"/>
        </g>

        <!-- Hamstrings -->
        <g class="${cls('hamstrings')}" data-muscle="hamstrings" fill="${fill('hamstrings')}">
          <path d="M75 252 C72 278 73 302 78 324 L101 324 C106 300 107 278 107 258 C95 262 82 259 75 252 Z"/>
          <path d="M145 252 C148 278 147 302 142 324 L119 324 C114 300 113 278 113 258 C125 262 138 259 145 252 Z"/>
        </g>

        <!-- Calves (Gastrocnemius & Soleus) -->
        <g class="${cls('calves')}" data-muscle="calves" fill="${fill('calves')}">
          <path d="M78 338 C70 356 72 378 80 411 L96 411 C103 382 106 356 100 338 C94 344 85 344 78 338 Z"/>
          <path d="M142 338 C150 356 148 378 140 411 L124 411 C117 382 114 356 120 338 C126 344 135 344 142 338 Z"/>
        </g>
      </svg>
    `;

    return `
      <div class="body-map-wrapper">
        <div class="body-view-col">
          <span class="body-view-label">Vista Frontal</span>
          ${frontSVG}
        </div>
        <div class="body-view-col">
          <span class="body-view-label">Vista Trasera</span>
          ${backSVG}
        </div>
      </div>
    `;
  }

  return { render };
})();
