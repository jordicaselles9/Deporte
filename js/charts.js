/* ==========================================================================
   TENSOR — 0-Dependency Interactive SVG Chart & Skill Graph Renderer
   ========================================================================== */

window.TENSOR = window.TENSOR || {};

window.TENSOR.Charts = (function () {
  const S = window.TENSOR.Science;

  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- Interactive Line Chart (with optional OLS projection + band & negative axis) ---------- */
  function renderLineChart({
    points = [],
    projection = null,
    color = '#10b981',
    unit = '',
    height = 220,
    allowNegative = false,
    zeroReferenceLabel = null,
    emptyMessage = 'Registra sesiones para ver la evolución gráfica.'
  }) {
    if (!points || points.length === 0) {
      return `<div class="empty-state">${escapeHTML(emptyMessage)}</div>`;
    }

    const W = 680;
    const H = height;
    const pad = { top: 20, right: 26, bottom: 32, left: 48 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    // Build combined timeline (historical + optional 1m/3m projection points)
    const hist = [...points].sort((a, b) => a.date.localeCompare(b.date));
    const allDates = hist.map(p => p.date);
    const allVals = hist.map(p => p.value);

    const hasProj = Boolean(projection && projection.valid);
    if (hasProj) {
      allDates.push(projection.proj1mDate, projection.proj3mDate);
      allVals.push(projection.proj1mRange[0], projection.proj1mRange[1], projection.proj3mRange[0], projection.proj3mRange[1]);
    }

    const minDate = allDates[0];
    const maxDate = allDates[allDates.length - 1];
    const totalDays = Math.max(1, S.daysBetween(minDate, maxDate));

    let minVal = Math.min(...allVals);
    let maxVal = Math.max(...allVals);
    if (allowNegative && minVal < 0 && maxVal < 0) {
      // Include 0 kg baseline at top so user visually sees progress toward bodyweight (0 kg)
      maxVal = 0;
    }
    if (minVal === maxVal) {
      if (allowNegative) {
        const padSpan = Math.max(5, Math.abs(minVal) * 0.25);
        minVal = minVal - padSpan;
        maxVal = maxVal + padSpan;
      } else {
        minVal = Math.max(0, minVal * 0.9);
        maxVal = maxVal * 1.1 || 10;
      }
    } else {
      const margin = (maxVal - minVal) * 0.14;
      minVal = allowNegative ? (minVal - margin) : Math.max(0, minVal - margin);
      maxVal = maxVal + margin;
    }

    const xOfDate = (iso) => {
      if (hist.length === 1 && !hasProj) return pad.left + plotW / 2;
      return pad.left + (S.daysBetween(minDate, iso) / totalDays) * plotW;
    };
    const yOfVal = (v) => pad.top + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;

    // Gridlines (4 horizontal steps)
    const gridLines = [];
    for (let i = 0; i <= 4; i++) {
      const val = minVal + ((maxVal - minVal) * i) / 4;
      const rounded = Math.round(val * 10) / 10;
      const tickLabel = allowNegative && rounded > 0 ? `+${rounded}` : `${rounded}`;
      const y = yOfVal(val);
      gridLines.push(`
        <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" stroke="#1e2532" stroke-width="1"/>
        <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#647187" font-size="11" class="mono">${tickLabel}</text>
      `);
    }

    // Optional 0 kg (Corporal) dashed reference line when crossing or approaching zero
    let zeroLineMarkup = '';
    if (zeroReferenceLabel && minVal <= 0 && maxVal >= 0) {
      const yZero = yOfVal(0);
      zeroLineMarkup = `
        <line x1="${pad.left}" y1="${yZero.toFixed(1)}" x2="${W - pad.right}" y2="${yZero.toFixed(1)}"
              stroke="#94a3b8" stroke-width="1.3" stroke-dasharray="5 4" opacity="0.65"/>
        <text x="${(W - pad.right - 2).toFixed(1)}" y="${(yZero - 5).toFixed(1)}" text-anchor="end"
              fill="#94a3b8" font-size="10.5" font-weight="600" class="mono">${escapeHTML(zeroReferenceLabel)}</text>
      `;
    }

    // Historical path & area
    const coords = hist.map(p => ({ ...p, x: xOfDate(p.date), y: yOfVal(p.value) }));
    const lineD = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaBaseY = (allowNegative && minVal <= 0 && maxVal >= 0) ? yOfVal(0) : (pad.top + plotH);
    const areaD = coords.length > 1
      ? `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${areaBaseY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${areaBaseY.toFixed(1)} Z`
      : '';

    const gradId = `grad_${Math.random().toString(36).slice(2, 8)}`;

    // Projection path & confidence polygon
    let projMarkup = '';
    if (hasProj) {
      const last = coords[coords.length - 1];
      const x1m = xOfDate(projection.proj1mDate);
      const y1m = yOfVal(projection.proj1m);
      const x3m = xOfDate(projection.proj3mDate);
      const y3m = yOfVal(projection.proj3m);

      const bandPoly = [
        `${last.x.toFixed(1)},${last.y.toFixed(1)}`,
        `${x1m.toFixed(1)},${yOfVal(projection.proj1mRange[1]).toFixed(1)}`,
        `${x3m.toFixed(1)},${yOfVal(projection.proj3mRange[1]).toFixed(1)}`,
        `${x3m.toFixed(1)},${yOfVal(projection.proj3mRange[0]).toFixed(1)}`,
        `${x1m.toFixed(1)},${yOfVal(projection.proj1mRange[0]).toFixed(1)}`
      ].join(' ');

      projMarkup = `
        <polygon points="${bandPoly}" fill="${color}" opacity="0.12"/>
        <path d="M ${last.x.toFixed(1)} ${last.y.toFixed(1)} L ${x1m.toFixed(1)} ${y1m.toFixed(1)} L ${x3m.toFixed(1)} ${y3m.toFixed(1)}"
              fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="5 4" opacity="0.88"/>
        <circle cx="${x1m.toFixed(1)}" cy="${y1m.toFixed(1)}" r="4.5" fill="#0d1017" stroke="${color}" stroke-width="2"
                class="chart-pt" data-tip-title="Proyección +1 mes (${S.formatDateES(projection.proj1mDate, true)})"
                data-tip-body="${projection.proj1m}${unit} (horquilla ${projection.proj1mRange[0]}–${projection.proj1mRange[1]}${unit})"/>
        <circle cx="${x3m.toFixed(1)}" cy="${y3m.toFixed(1)}" r="4.5" fill="#0d1017" stroke="${color}" stroke-width="2"
                class="chart-pt" data-tip-title="Proyección +3 meses (${S.formatDateES(projection.proj3mDate, true)})"
                data-tip-body="${projection.proj3m}${unit} (horquilla ${projection.proj3mRange[0]}–${projection.proj3mRange[1]}${unit})"/>
        <text x="${x1m.toFixed(1)}" y="${(y1m - 10).toFixed(1)}" text-anchor="middle" fill="${color}" font-size="10.5" font-weight="600" class="mono">+1M: ${projection.proj1m}${unit}</text>
        <text x="${(x3m - 4).toFixed(1)}" y="${(y3m - 10).toFixed(1)}" text-anchor="end" fill="${color}" font-size="10.5" font-weight="600" class="mono">+3M: ${projection.proj3m}${unit}</text>
      `;
    }

    // X-axis date ticks (start, mid, latest, and +3M if projected)
    const xTicks = [];
    const tickDates = hasProj
      ? [minDate, hist[hist.length - 1].date, projection.proj1mDate, projection.proj3mDate]
      : (hist.length > 2 ? [minDate, hist[Math.floor(hist.length / 2)].date, maxDate] : [minDate, maxDate]);
    const uniqueTickDates = Array.from(new Set(tickDates));
    for (const td of uniqueTickDates) {
      const tx = xOfDate(td);
      xTicks.push(`<text x="${tx.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#647187" font-size="11">${S.formatDateES(td, true)}</text>`);
    }

    // Interactive Data Points
    const dots = coords.map(c => `
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="${color}" stroke="#0b0e14" stroke-width="2"
              class="chart-pt" style="cursor:pointer"
              data-tip-title="${escapeHTML(S.formatDateES(c.date, true))}"
              data-tip-body="${escapeHTML(c.label || `${c.value}${unit}`)}"/>
    `).join('');

    return `
      <div class="chart-box">
        <svg class="chart-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${color}" stop-opacity="0.28"/>
              <stop offset="100%" stop-color="${color}" stop-opacity="0.01"/>
            </linearGradient>
          </defs>
          ${gridLines.join('')}
          ${zeroLineMarkup}
          ${areaD ? `<path d="${areaD}" fill="url(#${gradId})"/>` : ''}
          ${coords.length > 1 ? `<path d="${lineD}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
          ${projMarkup}
          ${dots}
          ${xTicks.join('')}
        </svg>
      </div>
    `;
  }

  /* ---------- Interactive Skill Tree Node Progression Graph ---------- */
  function getNodeEffectiveStatus(tree, nodeIndex, skillProgress) {
    const node = tree.nodes[nodeIndex];
    const saved = skillProgress[node.id]?.status;
    if (saved === 'mastered') return 'mastered';
    if (nodeIndex === 0) return 'in_progress';
    const prevNode = tree.nodes[nodeIndex - 1];
    if (skillProgress[prevNode.id]?.status === 'mastered') return 'in_progress';
    if (saved === 'in_progress') return 'in_progress';
    return 'locked';
  }

  function renderSkillTreeGraph(tree, skillProgress, selectedNodeId) {
    const nodes = tree.nodes;
    const rowH = 74;
    const W = 540;
    const H = nodes.length * rowH + 24;
    const cx = 42;

    const lines = [];
    const items = [];

    nodes.forEach((node, idx) => {
      const y = 38 + idx * rowH;
      const status = getNodeEffectiveStatus(tree, idx, skillProgress);
      const isSelected = selectedNodeId === node.id;
      const best = skillProgress[node.id]?.bestValue;

      if (idx < nodes.length - 1) {
        const nextY = 38 + (idx + 1) * rowH;
        const lineColor = status === 'mastered' ? tree.color : '#263042';
        lines.push(`<line x1="${cx}" y1="${y + 16}" x2="${cx}" y2="${nextY - 16}" stroke="${lineColor}" stroke-width="${status === 'mastered' ? 2.8 : 2}" stroke-dasharray="${status === 'mastered' ? '' : '4 4'}"/>`);
      }

      let circleFill = '#131822';
      let circleStroke = '#313d52';
      let iconText = String(node.level);
      let iconColor = '#647187';
      let statusLabel = 'Bloqueado';
      let statusBadgeColor = '#647187';

      if (status === 'mastered') {
        circleFill = tree.color;
        circleStroke = tree.color;
        iconText = '✓';
        iconColor = '#04120c';
        statusLabel = 'Dominado';
        statusBadgeColor = tree.color;
      } else if (status === 'in_progress') {
        circleFill = '#111a24';
        circleStroke = tree.color;
        iconText = String(node.level);
        iconColor = tree.color;
        statusLabel = 'Hito activo';
        statusBadgeColor = '#38bdf8';
      }

      const cardBg = isSelected ? '#1a2333' : '#121721';
      const cardBorder = isSelected ? tree.color : (status === 'in_progress' ? 'rgba(56,189,248,0.4)' : '#212938');

      items.push(`
        <g class="skill-node-card" data-skill-node="${node.id}" style="cursor:pointer">
          ${status === 'in_progress' ? `<circle cx="${cx}" cy="${y}" r="20" fill="none" stroke="${tree.color}" stroke-width="1.4" opacity="0.35"/>` : ''}
          <circle cx="${cx}" cy="${y}" r="15" fill="${circleFill}" stroke="${circleStroke}" stroke-width="2.2"/>
          <text x="${cx}" y="${y + 4.5}" text-anchor="middle" fill="${iconColor}" font-size="12.5" font-weight="700" class="mono">${iconText}</text>

          <rect x="76" y="${y - 26}" width="${W - 88}" height="52" rx="10" fill="${cardBg}" stroke="${cardBorder}" stroke-width="${isSelected ? 1.8 : 1.1}"/>
          <text x="92" y="${y - 6}" fill="${status === 'locked' ? '#94a3b8' : '#eef2f7'}" font-size="13.5" font-weight="600">${escapeHTML(node.name)}</text>
          <text x="92" y="${y + 13}" fill="#7c8aa1" font-size="11.5">${escapeHTML(node.subtitle)}</text>

          <text x="${W - 24}" y="${y - 6}" text-anchor="end" fill="${statusBadgeColor}" font-size="11" font-weight="700">${statusLabel}</text>
          <text x="${W - 24}" y="${y + 13}" text-anchor="end" fill="#94a3b8" font-size="11" class="mono">${escapeHTML(best || (node.isometric ? `${node.targetSets}×${node.targetValue}s` : `${node.targetSets}×${node.targetValue} reps`))}</text>
        </g>
      `);
    });

    return `
      <div class="skill-tree-canvas">
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" xmlns="http://www.w3.org/2000/svg">
          ${lines.join('')}
          ${items.join('')}
        </svg>
      </div>
    `;
  }

  /* ---------- Seiler 80/20 Polarized Bar ---------- */
  function renderPolarizedBar(seiler) {
    if (!seiler || seiler.empty) {
      return `<div class="card-subtitle">Sin sesiones de carrera en los últimos 28 días.</div>`;
    }
    return `
      <div class="stack-sm">
        <div class="polar-bar" title="Distribución de intensidad (últimos 28 días)">
          <div style="width:${seiler.lowPct}%;background:#8b5cf6" title="Zona 2 / Suave: ${seiler.lowPct}%"></div>
          <div style="width:${seiler.modPct}%;background:#f59e0b" title="Tempo / Umbral: ${seiler.modPct}%"></div>
          <div style="width:${seiler.highPct}%;background:#10b981" title="Alta Intensidad (Series/Test): ${seiler.highPct}%"></div>
        </div>
        <div class="row-between wrap" style="font-size:12px">
          <div class="row wrap" style="gap:14px">
            <span class="legend-item"><span class="legend-swatch" style="background:#8b5cf6"></span>Zona 2: <strong class="mono">${seiler.lowPct}%</strong> (${seiler.lowCount})</span>
            <span class="legend-item"><span class="legend-swatch" style="background:#f59e0b"></span>Tempo: <strong class="mono">${seiler.modPct}%</strong> (${seiler.modCount})</span>
            <span class="legend-item"><span class="legend-swatch" style="background:#10b981"></span>Alta Int.: <strong class="mono">${seiler.highPct}%</strong> (${seiler.highCount})</span>
          </div>
          <span class="mono" style="color:var(--text-secondary)">${seiler.totalKm} km / 28d</span>
        </div>
        <div style="font-size:12px;color:${seiler.tone === 'warn' ? '#fcd34d' : 'var(--text-secondary)'}">${escapeHTML(seiler.status)}</div>
      </div>
    `;
  }

  /* ---------- Schoenfeld / Helms Weekly Effective Volume Bars ---------- */
  function renderVolumeBars(volumeMap) {
    const items = Object.values(volumeMap).sort((a, b) => b.sets - a.sets);
    const maxScale = 24;
    return `
      <div class="stack-sm">
        ${items.map(m => {
          const pct = Math.min(100, (m.sets / maxScale) * 100);
          const mavStart = (m.mavMin / maxScale) * 100;
          const mavWidth = ((m.mavMax - m.mavMin) / maxScale) * 100;
          let fillCol = '#475569';
          if (m.status === 'optimal') fillCol = '#10b981';
          else if (m.status === 'below_mev') fillCol = '#38bdf8';
          else if (m.status === 'high') fillCol = '#f59e0b';
          else if (m.status === 'excess') fillCol = '#ef4444';

          return `
            <div class="volume-row">
              <span style="color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${escapeHTML(m.label)}">${escapeHTML(m.label)}</span>
              <div class="volume-bar-track" title="Series efectivas (7d): ${m.sets} · Rango óptimo MAV: ${m.mavMin}–${m.mavMax}">
                <div class="volume-mav-band" style="left:${mavStart}%;width:${mavWidth}%"></div>
                <div class="volume-bar-fill" style="width:${pct}%;background:${fillCol}"></div>
              </div>
              <span class="mono" style="text-align:right;font-size:12px;color:${m.sets > 0 ? 'var(--text-primary)' : 'var(--text-muted)'}">
                ${m.sets} <span style="color:var(--text-muted);font-size:10.5px">/ ${m.mavMin}–${m.mavMax}</span>
              </span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  return {
    escapeHTML,
    renderLineChart,
    getNodeEffectiveStatus,
    renderSkillTreeGraph,
    renderPolarizedBar,
    renderVolumeBars
  };
})();
