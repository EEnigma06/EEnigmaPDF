/* ============================================================================
   EEnigmaPDF — MODO DIAGRAMA PRO (Mapas Mentales y Diagramas de Flujo)
   Nivel estudio profesional (estilo XMind Pro + Lucidchart + Miro) 100% local:
     · 14 formas vectoriales (Mapa Mental, ISO Flujo, Nube, Contenedor/Grupo)
     · Título + Subtítulo + Badges de estado/prioridad en nodos
     · 4 estilos de acabado (Sólido, Suave, Contorno, Degradado) + RGB libre
     · Guías inteligentes láser de alineación magnética al arrastrar (Figma-like)
     · Menú rápido flotante sobre el nodo seleccionado + 4 esquinas de escala
     · Conectores avanzados (Bézier, Ortogonal 90°, Recta, Escalonada), grosor,
       color propio, puntas (→, ↔, ●→, —), etiquetas e invertir dirección
     · 5 algoritmos de Auto-Ordenar (Radial, Vertical, Horizontal, Abanico, Grid)
     · 8 plantillas profesionales (Radial, Flujo ISO, Organigrama, Ishikawa,
       FODA/SWOT, Roadmap, Arquitectura Sistemas, Lienzo Limpio)
     · Generador rápido desde texto/esquema + Buscador de nodos + Minimapa vivo
     · Exportación directa a PDF HD (2400px), PNG HD, SVG Vector y Proyecto JSON
   ============================================================================ */
(function () {
    'use strict';

    var SVG_NS = 'http://www.w3.org/2000/svg';
    var STORAGE_KEY = 'eenigmapdf-diagram-pro-v2';

    var SHAPES = [
        { id: 'central',       label: 'Central',     cat: 'Mapa' },
        { id: 'rect',          label: 'Proceso',     cat: 'Flujo' },
        { id: 'pill',          label: 'Inicio/Fin',  cat: 'Flujo' },
        { id: 'diamond',       label: 'Decisión',    cat: 'Flujo' },
        { id: 'parallelogram', label: 'Entrada/Sal', cat: 'Flujo' },
        { id: 'cylinder',      label: 'Base Datos',  cat: 'Sistemas' },
        { id: 'document',      label: 'Documento',   cat: 'Flujo' },
        { id: 'subprocess',    label: 'Subproceso',  cat: 'Flujo' },
        { id: 'hexagon',       label: 'Preparación', cat: 'Flujo' },
        { id: 'cloud',         label: 'Nube / Idea', cat: 'Mapa' },
        { id: 'circle',        label: 'Nodo / Hito', cat: 'Mapa' },
        { id: 'star',          label: 'Destacado',   cat: 'Mapa' },
        { id: 'note',          label: 'Nota',        cat: 'Notas' },
        { id: 'group',         label: 'Contenedor',  cat: 'Grupo' }
    ];

    var BADGES = [
        { id: '',         label: 'Sin etiqueta', text: '',        bg: 'transparent', fg: '#fff' },
        { id: 'high',     label: 'Alta',         text: 'ALTA',    bg: '#DC2626',     fg: '#FFFFFF' },
        { id: 'progress', label: 'En curso',     text: 'EN CURSO',bg: '#2563EB',     fg: '#FFFFFF' },
        { id: 'done',     label: 'Listo',        text: 'LISTO',   bg: '#16A34A',     fg: '#FFFFFF' },
        { id: 'idea',     label: 'Idea',         text: 'IDEA',    bg: '#D97706',     fg: '#FFFFFF' },
        { id: 'warn',     label: 'Alerta',       text: 'ALERTA',  bg: '#EA580C',     fg: '#FFFFFF' },
        { id: 'p1',       label: 'Paso 1',       text: '01',      bg: '#0F172A',     fg: '#FDE047' },
        { id: 'p2',       label: 'Paso 2',       text: '02',      bg: '#0F172A',     fg: '#FDE047' },
        { id: 'p3',       label: 'Paso 3',       text: '03',      bg: '#0F172A',     fg: '#FDE047' },
        { id: 'p4',       label: 'Paso 4',       text: '04',      bg: '#0F172A',     fg: '#FDE047' }
    ];

    var PALETTE = [
        { id: 'gold',     name: 'Oro',       fill: '#FEF3C7', fill2: '#FDE68A', stroke: '#D97706', text: '#78350F', solid: '#F59E0B', solid2: '#D97706', solidText: '#0E1118' },
        { id: 'navy',     name: 'Ejecutivo', fill: '#DBEAFE', fill2: '#BFDBFE', stroke: '#1D4ED8', text: '#1E3A8A', solid: '#2563EB', solid2: '#1E3A8A', solidText: '#FFFFFF' },
        { id: 'emerald',  name: 'Esmeralda', fill: '#DCFCE7', fill2: '#BBF7D0', stroke: '#15803D', text: '#14532D', solid: '#16A34A', solid2: '#15803D', solidText: '#FFFFFF' },
        { id: 'crimson',  name: 'Carmesí',   fill: '#FEE2E2', fill2: '#FECACA', stroke: '#DC2626', text: '#7F1D1D', solid: '#DC2626', solid2: '#991B1B', solidText: '#FFFFFF' },
        { id: 'violet',   name: 'Púrpura',   fill: '#EDE9FE', fill2: '#DDD6FE', stroke: '#7C3AED', text: '#4C1D95', solid: '#7C3AED', solid2: '#5B21B6', solidText: '#FFFFFF' },
        { id: 'cyan',     name: 'Cian',      fill: '#CFFAFE', fill2: '#A5F3FC', stroke: '#0891B2', text: '#164E63', solid: '#06B6D4', solid2: '#0E7490', solidText: '#FFFFFF' },
        { id: 'amber',    name: 'Naranja',   fill: '#FFEDD5', fill2: '#FED7AA', stroke: '#EA580C', text: '#7C2D12', solid: '#F97316', solid2: '#C2410C', solidText: '#FFFFFF' },
        { id: 'rose',     name: 'Rosa',      fill: '#FCE7F3', fill2: '#FBCFE8', stroke: '#DB2777', text: '#831843', solid: '#EC4899', solid2: '#BE185D', solidText: '#FFFFFF' },
        { id: 'teal',     name: 'Turquesa',  fill: '#CCFBF1', fill2: '#99F6E4', stroke: '#0D9488', text: '#134E4A', solid: '#14B8A6', solid2: '#0F766E', solidText: '#FFFFFF' },
        { id: 'slate',    name: 'Grafito',   fill: '#E2E8F0', fill2: '#CBD5E1', stroke: '#475569', text: '#0F172A', solid: '#334155', solid2: '#1E293B', solidText: '#F8FAFC' },
        { id: 'obsidian', name: 'Obsidiana', fill: '#1E293B', fill2: '#0F172A', stroke: '#F59E0B', text: '#F8FAFC', solid: '#111827', solid2: '#030712', solidText: '#FDE047' },
        { id: 'white',    name: 'Blanco',    fill: '#FFFFFF', fill2: '#F8FAFC', stroke: '#475569', text: '#0F172A', solid: '#FFFFFF', solid2: '#F1F5F9', solidText: '#0F172A' }
    ];

    var SHEET_THEMES = {
        grid:     { label: 'Técnico',    bg: '#F8FAFC', grid: '#CBD5E1', dots: '#94A3B8', edge: '#334155', labelBg: '#FFFFFF', labelText: '#0F172A' },
        dots:     { label: 'Puntos',     bg: '#FFFFFF', grid: '#E2E8F0', dots: '#CBD5E1', edge: '#334155', labelBg: '#FFFFFF', labelText: '#0F172A' },
        white:    { label: 'Blanco',     bg: '#FFFFFF', grid: '#E2E8F0', dots: '#CBD5E1', edge: '#475569', labelBg: '#FFFFFF', labelText: '#0F172A' },
        cream:    { label: 'Editorial',  bg: '#FBF7EE', grid: '#E8DEC8', dots: '#D6C7A9', edge: '#57534E', labelBg: '#FBF7EE', labelText: '#292524' },
        obsidian: { label: 'Obsidiana',  bg: '#0C1018', grid: '#1B2335', dots: '#334155', edge: '#F59E0B', labelBg: '#161E2E', labelText: '#FDE047' },
        blueprint:{ label: 'Blueprint',  bg: '#0B2447', grid: '#19376D', dots: '#38BDF8', edge: '#7DD3FC', labelBg: '#0E2E5C', labelText: '#E0F2FE' }
    };

    var FONTS = {
        sans: 'system-ui, -apple-system, sans-serif',
        serif: 'Georgia, "Times New Roman", serif',
        mono: 'ui-monospace, Menlo, monospace'
    };

    // Referencias DOM
    var root, stageEl, svgEl, defsEl, vpGroup, groupsLayer, edgesGroup, nodesGroup, guidesGroup, handlesGroup, marqueeLayer;
    var gridRectEl, titleBtnEl, statusBadgeEl, zoomLabelEl, undoBtnEl, redoBtnEl, connectHintEl;
    var quickFloatEl, sizeBadgeEl, selectModeBtnEl, multiBarEl, multiInfoEl;
    var inspectorEl, inspectorTitleEl, inspectorBodyEl, inspTabsEl;
    var snapBtnEl, orientBtnEl, themeBtnEl, minimapWrapEl, minimapSvgEl, minimapBtnEl;

    // Estado del estudio
    var isOpen = false;
    var docTitle = 'Mapa Mental Pro';
    var nodes = [];
    var edges = [];
    var nextId = 1;

    var selectedNodeId = null;
    var selectedNodeIds = [];
    var selectedEdgeId = null;
    var connectSourceId = null;
    var multiSelectMode = false;
    var marqueeRect = null;
    var isInteracting = false;
    var snapToGrid = true;
    var sheetTheme = 'dots';        // 'dots' | 'grid' | 'white' | 'cream' | 'obsidian' | 'blueprint'
    var orientation = 'landscape';  // 'landscape' | 'portrait'
    var inspectorOpen = false;
    var inspectorTab = 'style';     // 'style' | 'content' | 'arrange'
    var minimapVisible = true;
    var activeGuides = [];          // [{type:'v'|'h', pos:number}]
    var activeHandleRefs = null;    // Referencias persistentes para actualizar esquinas in-place sin perder eventos táctiles
    var defaultEdgeOpts = { style: 'curve', lineStyle: 'solid', arrow: 'end', strokeW: 2.6, color: '' };

    // Caché de referencias SVG y buffers planos para Motor Dual (Rust + Blood WASM) a 60/120fps
    var edgeDomCache = {};          // edgeId -> { g, hitPath, visPath, dotEl, diamondEl, lblRect, lblText, style }
    var nodeDomCache = {};          // nodeId -> <g>
    var dgNodeIdxMap = {};          // nodeId -> index en `nodes`
    var dgNodesFlat5 = new Float32Array(256 * 5);
    var dgEdgesFlat3 = new Uint32Array(256 * 3);
    var cachedStageRect = null;
    var pinchRaf = 0;
    var suppressCulling = false;

    function hasRust() { return !!(window.EEnigmaTurbo && window.EEnigmaTurbo.isReady && window.EEnigmaTurbo.isReady()); }
    function hasBlood() { return !!(window.EEnigmaBlood && window.EEnigmaBlood.isReady && window.EEnigmaBlood.isReady()); }

    function shapeToCode(s) { return s === 'diamond' ? 1 : (s === 'circle' ? 2 : 0); }
    function edgeStyleToCode(st) {
        return st === 'ortho' ? 1 : (st === 'step' ? 2 : (st === 'straight' ? 3 : (st === 'arc' ? 4 : 0)));
    }
    function formatEdgePathFromBatch(style, buf, off) {
        var p1x = buf[off], p1y = buf[off + 1], p2x = buf[off + 2], p2y = buf[off + 3];
        var c1x = buf[off + 4], c1y = buf[off + 5], c2x = buf[off + 6], c2y = buf[off + 7];
        if (style === 'straight') {
            return 'M ' + p1x.toFixed(1) + ' ' + p1y.toFixed(1) + ' L ' + p2x.toFixed(1) + ' ' + p2y.toFixed(1);
        }
        if (style === 'step') {
            return 'M ' + p1x.toFixed(1) + ' ' + p1y.toFixed(1) + ' L ' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' L ' + p2x.toFixed(1) + ' ' + p2y.toFixed(1);
        }
        if (style === 'ortho') {
            return 'M ' + p1x.toFixed(1) + ' ' + p1y.toFixed(1) + ' L ' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' L ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' L ' + p2x.toFixed(1) + ' ' + p2y.toFixed(1);
        }
        if (style === 'arc') {
            return 'M ' + p1x.toFixed(1) + ' ' + p1y.toFixed(1) + ' Q ' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + p2x.toFixed(1) + ' ' + p2y.toFixed(1);
        }
        return 'M ' + p1x.toFixed(1) + ' ' + p1y.toFixed(1) + ' C ' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ', ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ', ' + p2x.toFixed(1) + ' ' + p2y.toFixed(1);
    }

    function applyViewportCulling() {
        if (suppressCulling || !stageEl || nodes.length < 24 || !hasBlood() || typeof window.EEnigmaBlood.diagramViewportCull !== 'function') return;
        var r = cachedStageRect || stageEl.getBoundingClientRect();
        if (!r || r.width < 10 || r.height < 10) return;
        var invS = 1 / Math.max(0.2, cam.scale);
        var vx0 = -cam.x * invS, vy0 = -cam.y * invS;
        var vx1 = (r.width - cam.x) * invS, vy1 = (r.height - cam.y) * invS;
        var cull = window.EEnigmaBlood.diagramViewportCull(nodes, vx0, vy0, vx1, vy1, 220 * invS);
        if (!cull || !cull.mask) return;
        var mask = cull.mask;
        for (var i = 0; i < nodes.length; i++) {
            var nd = nodes[i];
            var el = nodeDomCache[nd.id];
            if (!el) continue;
            var keepVis = mask[i] === 1 || isNodeSelected(nd.id);
            var want = keepVis ? '' : 'none';
            if (el.style.display !== want) el.style.display = want;
        }
    }

    var cam = { x: 0, y: 0, scale: 1 };
    var historyStack = [];
    var historyPos = -1;

    function api() { return window.__EENIGMA_APP_API__ || null; }
    function playFx(name) {
        try {
            var a = api();
            if (a && typeof a.playSound === 'function') a.playSound(name);
            else if (window.EEnigmaSound && typeof window.EEnigmaSound.play === 'function') window.EEnigmaSound.play(name);
        } catch (e) {}
    }
    function vib(ms) { try { var a = api(); if (a && a.vibrate) a.vibrate(ms); } catch (e) {} }
    function toast(msg, type) { var a = api(); if (a && a.toast) a.toast(msg, type || 'info'); }
    function esc(s) {
        return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function snap(v) { return snapToGrid ? Math.round(v / 16) * 16 : Math.round(v); }
    function snapFine(v) { return snapToGrid ? Math.round(v / 8) * 8 : Math.round(v); }

    /* ── Helpers de Selección Individual y Múltiple (Conjunto) ── */
    function isNodeSelected(id) { return selectedNodeIds.indexOf(id) >= 0; }
    function setSelection(ids) {
        var clean = [];
        (ids || []).forEach(function (id) {
            if (id && getNode(id) && clean.indexOf(id) < 0) clean.push(id);
        });
        selectedNodeIds = clean;
        selectedNodeId = clean.length ? clean[clean.length - 1] : null;
        if (clean.length) selectedEdgeId = null;
        updateMultiBarUI();
    }
    function toggleNodeSelection(id) {
        if (!id || !getNode(id)) return;
        var next = selectedNodeIds.slice();
        var idx = next.indexOf(id);
        if (idx >= 0) next.splice(idx, 1);
        else next.push(id);
        setSelection(next);
    }
    function getSelectedNodes() {
        var out = [];
        for (var i = 0; i < selectedNodeIds.length; i++) {
            var nd = getNode(selectedNodeIds[i]);
            if (nd) out.push(nd);
        }
        return out;
    }
    function getSelectionBounds(list) {
        if (!list || !list.length) return null;
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (var i = 0; i < list.length; i++) {
            var n = list[i];
            minX = Math.min(minX, n.x - n.w / 2);
            maxX = Math.max(maxX, n.x + n.w / 2);
            minY = Math.min(minY, n.y - n.h / 2);
            maxY = Math.max(maxY, n.y + n.h / 2);
        }
        return { minX: minX, minY: minY, maxX: maxX, maxY: maxY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY), cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
    }
    function getContainedNodes(groupNode) {
        if (!groupNode || groupNode.shape !== 'group') return [];
        var l = groupNode.x - groupNode.w / 2, r = groupNode.x + groupNode.w / 2;
        var t = groupNode.y - groupNode.h / 2, b = groupNode.y + groupNode.h / 2;
        var out = [];
        for (var i = 0; i < nodes.length; i++) {
            var n = nodes[i];
            if (n.id === groupNode.id || n.shape === 'group' || n.locked) continue;
            if (n.x >= l && n.x <= r && n.y >= t && n.y <= b) out.push(n);
        }
        return out;
    }
    function updateMultiBarUI() {
        if (selectModeBtnEl) selectModeBtnEl.classList.toggle('active-mode', multiSelectMode);
        if (!multiBarEl) return;
        var showBar = multiSelectMode || selectedNodeIds.length > 1;
        multiBarEl.style.display = showBar ? 'flex' : 'none';
        if (multiInfoEl) {
            if (selectedNodeIds.length > 1) {
                multiInfoEl.textContent = selectedNodeIds.length + ' objetos seleccionados · Arrastra para mover en conjunto';
            } else if (selectedNodeIds.length === 1) {
                multiInfoEl.textContent = '1 seleccionado · Toca más objetos o arrastra un marco';
            } else {
                multiInfoEl.textContent = 'Selección múltiple · Arrastra un marco o toca objetos';
            }
        }
        var alBtn = document.getElementById('dgAlignGroupBtn');
        if (alBtn) alBtn.style.display = selectedNodeIds.length > 1 ? 'inline-block' : 'none';
    }
    function setMultiSelectMode(on) {
        multiSelectMode = !!on;
        if (!multiSelectMode && selectedNodeIds.length > 1) {
            // Mantiene el conjunto si el usuario quiere seguir moviéndolo, o si pulsa "Listo"
        }
        updateMultiBarUI();
        renderHandles();
    }
    function selectAllNodes() {
        var ids = nodes.filter(function (n) { return !n.locked; }).map(function (n) { return n.id; });
        if (!ids.length) ids = nodes.map(function (n) { return n.id; });
        setSelection(ids);
        renderAll(); renderInspector(); playFx('select');
    }
    function getPal(id) {
        for (var i = 0; i < PALETTE.length; i++) if (PALETTE[i].id === id) return PALETTE[i];
        return PALETTE[0];
    }
    function getBadge(id) {
        for (var i = 0; i < BADGES.length; i++) if (BADGES[i].id === id) return BADGES[i];
        return BADGES[0];
    }
    function getNode(id) {
        for (var i = 0; i < nodes.length; i++) if (nodes[i].id === id) return nodes[i];
        return null;
    }
    function getEdge(id) {
        for (var i = 0; i < edges.length; i++) if (edges[i].id === id) return edges[i];
        return null;
    }
    function newId(p) { return p + '_' + (nextId++); }

    function cloneState() {
        return JSON.stringify({
            docTitle: docTitle,
            sheetTheme: sheetTheme,
            orientation: orientation,
            nextId: nextId,
            nodes: nodes,
            edges: edges
        });
    }

    function pushHistory() {
        var s = cloneState();
        if (historyPos >= 0 && historyStack[historyPos] === s) return;
        historyStack = historyStack.slice(0, historyPos + 1);
        historyStack.push(s);
        if (historyStack.length > 50) historyStack.shift();
        historyPos = historyStack.length - 1;
        updateHistoryButtons();
        persistDraft();
    }

    function restoreHistory(pos) {
        if (pos < 0 || pos >= historyStack.length) return;
        historyPos = pos;
        var d = JSON.parse(historyStack[pos]);
        docTitle = d.docTitle || 'Mapa Mental Pro';
        sheetTheme = d.sheetTheme || 'dots';
        orientation = d.orientation || 'landscape';
        nextId = d.nextId || 30;
        nodes = d.nodes || [];
        edges = d.edges || [];
        setSelection(selectedNodeIds.filter(function (id) { return !!getNode(id); }));
        if (selectedEdgeId && !getEdge(selectedEdgeId)) selectedEdgeId = null;
        connectSourceId = null;
        updateHistoryButtons();
        updateThemeUI();
        renderAll();
        renderInspector();
        persistDraft();
    }

    function updateHistoryButtons() {
        if (undoBtnEl) undoBtnEl.disabled = historyPos <= 0;
        if (redoBtnEl) redoBtnEl.disabled = historyPos >= historyStack.length - 1;
    }

    function persistDraft() {
        try { localStorage.setItem(STORAGE_KEY, cloneState()); } catch (e) {}
    }

    function loadDraftIfAny() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('eenigmapdf-diagram-draft-v1');
            if (!raw) return false;
            var d = JSON.parse(raw);
            if (!d || !Array.isArray(d.nodes) || !d.nodes.length) return false;
            docTitle = d.docTitle || 'Mapa Mental Pro';
            sheetTheme = SHEET_THEMES[d.sheetTheme] ? d.sheetTheme : 'dots';
            orientation = d.orientation || 'landscape';
            nextId = d.nextId || 30;
            nodes = d.nodes.map(normalizeNode);
            edges = (d.edges || []).map(normalizeEdge);
            return true;
        } catch (e) { return false; }
    }

    function safeHexColor(val) {
        var s = String(val || '').trim();
        return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s) ? s : '';
    }

    function safeEnum(val, allowed, fallback) {
        var s = String(val || '');
        return allowed.indexOf(s) !== -1 ? s : fallback;
    }

    function safeDiagramId(val, prefix) {
        var s = String(val || '').replace(/[^a-zA-Z0-9_-]/g, '');
        return s ? s.slice(0, 48) : newId(prefix);
    }

    var VALID_SHAPES = SHAPES.map(function (s) { return s.id; });
    var VALID_PALETTE_IDS = PALETTE.map(function (p) { return p.id; });
    var VALID_BADGE_IDS = BADGES.map(function (b) { return b.id; });
    var VALID_FINISHES = ['soft', 'solid', 'gradient', 'outline'];
    var VALID_BORDERS = ['solid', 'dashed', 'dotted'];
    var VALID_FONTS = ['sans', 'serif', 'mono'];
    var VALID_ALIGNS = ['left', 'center', 'right'];
    var VALID_EDGE_STYLES = ['curve', 'ortho', 'straight', 'step', 'arc'];
    var VALID_ARROWS = ['end', 'both', 'dot', 'none', 'diamond'];

    function normalizeNode(o) {
        o = (o && typeof o === 'object') ? o : {};
        var shape = safeEnum(o.shape, VALID_SHAPES, 'rect');
        var defW = shape === 'group' ? 340 : (shape === 'central' ? 220 : (shape === 'circle' ? 112 : (shape === 'diamond' ? 176 : 180)));
        var defH = shape === 'group' ? 220 : (shape === 'central' ? 78 : (shape === 'circle' ? 112 : (shape === 'diamond' ? 108 : (shape === 'cylinder' ? 90 : (o.subtitle ? 76 : 64)))));
        var finish = safeEnum(o.finish || (o.solid ? 'gradient' : 'soft'), VALID_FINISHES, 'soft');
        var defCol = (shape === 'central' ? 'obsidian' : (shape === 'group' ? 'slate' : 'gold'));
        var rawW = Number(o.w), rawH = Number(o.h);
        var rawStroke = Number(o.strokeW), rawOp = Number(o.opacity), rawFs = Number(o.fontSize);
        return {
            id: safeDiagramId(o.id, 'n'),
            text: o.text !== undefined ? String(o.text).slice(0, 600) : 'Nuevo nodo',
            subtitle: o.subtitle !== undefined ? String(o.subtitle).slice(0, 400) : '',
            shape: shape,
            x: snap(isFinite(Number(o.x)) ? Number(o.x) : 0),
            y: snap(isFinite(Number(o.y)) ? Number(o.y) : 0),
            w: (isFinite(rawW) && rawW >= 40 && rawW <= 2400) ? rawW : defW,
            h: (isFinite(rawH) && rawH >= 32 && rawH <= 2400) ? rawH : defH,
            color: safeEnum(o.color, VALID_PALETTE_IDS, defCol),
            customFill: safeHexColor(o.customFill),
            customStroke: safeHexColor(o.customStroke),
            finish: finish, // 'soft' | 'solid' | 'gradient' | 'outline'
            borderStyle: safeEnum(o.borderStyle, VALID_BORDERS, shape === 'group' ? 'dashed' : 'solid'),
            strokeW: (isFinite(rawStroke) && rawStroke >= 0.5 && rawStroke <= 12) ? rawStroke : (shape === 'central' ? 2.8 : 2.2),
            shadow: o.shadow !== undefined ? !!o.shadow : (shape !== 'group'),
            opacity: (isFinite(rawOp) && rawOp >= 0.1 && rawOp <= 1) ? rawOp : (shape === 'group' ? 0.55 : 1),
            fontFamily: safeEnum(o.fontFamily, VALID_FONTS, 'sans'),
            fontSize: (isFinite(rawFs) && rawFs >= 8 && rawFs <= 48) ? rawFs : (shape === 'central' ? 17 : 14),
            bold: o.bold !== undefined ? !!o.bold : (shape === 'central' || shape === 'pill' || shape === 'group'),
            italic: !!o.italic,
            align: safeEnum(o.align, VALID_ALIGNS, 'center'),
            badge: safeEnum(o.badge, VALID_BADGE_IDS, ''),
            locked: !!o.locked
        };
    }

    function normalizeEdge(o) {
        o = (o && typeof o === 'object') ? o : {};
        var rawStroke = Number(o.strokeW);
        return {
            id: safeDiagramId(o.id, 'e'),
            from: safeDiagramId(o.from, 'n'),
            to: safeDiagramId(o.to, 'n'),
            label: o.label ? String(o.label).slice(0, 160) : '',
            style: safeEnum(o.style, VALID_EDGE_STYLES, 'curve'),
            lineStyle: safeEnum(o.lineStyle || (o.dashed ? 'dashed' : 'solid'), VALID_BORDERS, 'solid'),
            strokeW: (isFinite(rawStroke) && rawStroke >= 1 && rawStroke <= 10) ? rawStroke : 2.5,
            color: safeHexColor(o.color),   // '' = automático del tema
            arrow: safeEnum(o.arrow, VALID_ARROWS, 'end')
        };
    }

    /* ── 8 Plantillas Profesionales de Estudio ── */
    function loadTemplate(tplId, silent) {
        nodes = [];
        edges = [];
        nextId = 1;
        setSelection([]);
        selectedEdgeId = null;
        connectSourceId = null;
        multiSelectMode = false;
        updateMultiBarUI();

        function N(o) { var n = normalizeNode(o); nodes.push(n); return n; }
        function E(o) { var e = normalizeEdge(o); edges.push(e); return e; }

        if (tplId === 'mindmap') {
            docTitle = 'Mapa Mental Estratégico';
            orientation = 'landscape';
            var c = N({ text: 'Proyecto Principal', subtitle: 'Visión general 2026', shape: 'central', x: 0, y: 0, color: 'obsidian', finish: 'gradient', w: 230, h: 82 });
            var r1 = N({ text: 'Objetivos', shape: 'pill', x: 304, y: -160, color: 'gold', finish: 'gradient', badge: 'p1' });
            var r1a = N({ text: 'Alcance clave', subtitle: 'Definir entregables', shape: 'rect', x: 560, y: -224, color: 'gold' });
            var r1b = N({ text: 'Métricas KPI', subtitle: 'Medición continua', shape: 'rect', x: 560, y: -112, color: 'gold' });
            var r2 = N({ text: 'Ejecución', shape: 'pill', x: 304, y: 128, color: 'emerald', finish: 'gradient', badge: 'p2' });
            var r2a = N({ text: 'Cronograma', subtitle: 'Hitos semanales', shape: 'rect', x: 560, y: 80, color: 'emerald' });
            var r2b = N({ text: 'Recursos', subtitle: 'Equipo y presupuesto', shape: 'rect', x: 560, y: 192, color: 'emerald' });
            var l1 = N({ text: 'Investigación', shape: 'pill', x: -304, y: -144, color: 'navy', finish: 'gradient', badge: 'idea' });
            var l1a = N({ text: 'Diagnóstico', subtitle: 'Necesidades reales', shape: 'rect', x: -560, y: -208, color: 'navy' });
            var l1b = N({ text: 'Referencias', subtitle: 'Casos de éxito', shape: 'rect', x: -560, y: -96, color: 'navy' });
            var l2 = N({ text: 'Resultados', shape: 'pill', x: -304, y: 128, color: 'violet', finish: 'gradient', badge: 'done' });
            var l2a = N({ text: 'Validación final', subtitle: 'Control de calidad', shape: 'rect', x: -560, y: 128, color: 'violet' });
            [
                [c, r1], [r1, r1a], [r1, r1b], [c, r2], [r2, r2a], [r2, r2b],
                [c, l1], [l1, l1a], [l1, l1b], [c, l2], [l2, l2a]
            ].forEach(function (pair) { E({ from: pair[0].id, to: pair[1].id, style: 'curve', arrow: 'dot' }); });
        } else if (tplId === 'flowchart') {
            docTitle = 'Flujo de Proceso ISO';
            orientation = 'portrait';
            var n1 = N({ text: 'Inicio', shape: 'pill', x: 0, y: -320, color: 'emerald', finish: 'gradient', w: 156, h: 56 });
            var n2 = N({ text: 'Recepción de datos', subtitle: 'Formulario / archivo', shape: 'parallelogram', x: 0, y: -208, color: 'cyan', w: 204, h: 68 });
            var n3 = N({ text: 'Verificación técnica', subtitle: 'Reglas de negocio', shape: 'subprocess', x: 0, y: -96, color: 'navy', w: 204, h: 68 });
            var n4 = N({ text: '¿Cumple normas?', shape: 'diamond', x: 0, y: 48, color: 'gold', w: 186, h: 112 });
            var n5 = N({ text: 'Corregir observaciones', subtitle: 'Notificar al responsable', shape: 'note', x: 288, y: 48, color: 'crimson', badge: 'warn', w: 196, h: 74 });
            var n6 = N({ text: 'Almacenar registro', subtitle: 'Respaldo cifrado', shape: 'cylinder', x: 0, y: 208, color: 'violet', w: 196, h: 88 });
            var n7 = N({ text: 'Emitir dictamen PDF', shape: 'document', x: 0, y: 336, color: 'amber', w: 196, h: 72 });
            var n8 = N({ text: 'Fin del proceso', shape: 'pill', x: 0, y: 448, color: 'obsidian', finish: 'gradient', w: 176, h: 56 });
            E({ from: n1.id, to: n2.id, style: 'ortho' });
            E({ from: n2.id, to: n3.id, style: 'ortho' });
            E({ from: n3.id, to: n4.id, style: 'ortho' });
            E({ from: n4.id, to: n5.id, style: 'ortho', label: 'No', color: '#DC2626' });
            E({ from: n5.id, to: n2.id, style: 'ortho', lineStyle: 'dashed', color: '#DC2626' });
            E({ from: n4.id, to: n6.id, style: 'ortho', label: 'Sí', color: '#16A34A' });
            E({ from: n6.id, to: n7.id, style: 'ortho' });
            E({ from: n7.id, to: n8.id, style: 'ortho' });
        } else if (tplId === 'orgchart') {
            docTitle = 'Organigrama Ejecutivo';
            orientation = 'landscape';
            var dir = N({ text: 'Dirección General', subtitle: 'Nivel Estratégico', shape: 'rect', x: 0, y: -208, color: 'obsidian', finish: 'gradient', w: 224, h: 74 });
            var g1 = N({ text: 'Operaciones', subtitle: 'Jefatura de Obra', shape: 'rect', x: -304, y: -32, color: 'navy', finish: 'gradient', w: 196, h: 70 });
            var g2 = N({ text: 'Administración', subtitle: 'Finanzas y RH', shape: 'rect', x: 0, y: -32, color: 'gold', finish: 'gradient', w: 196, h: 70 });
            var g3 = N({ text: 'Ingeniería', subtitle: 'Calidad y Sistemas', shape: 'rect', x: 304, y: -32, color: 'emerald', finish: 'gradient', w: 196, h: 70 });
            var e1 = N({ text: 'Supervisión', shape: 'rect', x: -400, y: 128, color: 'navy', w: 164, h: 60 });
            var e2 = N({ text: 'Logística', shape: 'rect', x: -208, y: 128, color: 'navy', w: 164, h: 60 });
            var e3 = N({ text: 'Contabilidad', shape: 'rect', x: 0, y: 128, color: 'gold', w: 176, h: 60 });
            var e4 = N({ text: 'Control Calidad', shape: 'rect', x: 208, y: 128, color: 'emerald', w: 168, h: 60 });
            var e5 = N({ text: 'Soporte TI', shape: 'rect', x: 400, y: 128, color: 'emerald', w: 164, h: 60 });
            [[dir, g1], [dir, g2], [dir, g3], [g1, e1], [g1, e2], [g2, e3], [g3, e4], [g3, e5]].forEach(function (p) {
                E({ from: p[0].id, to: p[1].id, style: 'ortho', arrow: 'end' });
            });
        } else if (tplId === 'swot') {
            docTitle = 'Análisis FODA / SWOT';
            orientation = 'landscape';
            N({ text: 'FORTALEZAS (Interno +)', shape: 'group', x: -240, y: -144, w: 384, h: 240, color: 'emerald' });
            N({ text: 'OPORTUNIDADES (Externo +)', shape: 'group', x: 240, y: -144, w: 384, h: 240, color: 'navy' });
            N({ text: 'DEBILIDADES (Interno −)', shape: 'group', x: -240, y: 144, w: 384, h: 240, color: 'amber' });
            N({ text: 'AMENAZAS (Externo −)', shape: 'group', x: 240, y: 144, w: 384, h: 240, color: 'crimson' });
            N({ text: 'Ventaja competitiva', subtitle: 'Tecnología propia', shape: 'rect', x: -240, y: -160, w: 288, h: 66, color: 'emerald', finish: 'soft' });
            N({ text: 'Calidad superior', subtitle: 'Cero costos ocultos', shape: 'rect', x: -240, y: -76, w: 288, h: 66, color: 'emerald', finish: 'soft' });
            N({ text: 'Nuevos nichos', subtitle: 'Estudiantes y PyMEs', shape: 'rect', x: 240, y: -160, w: 288, h: 66, color: 'navy', finish: 'soft' });
            N({ text: 'Crecimiento orgánico', subtitle: 'Redes sociales y tiendas', shape: 'rect', x: 240, y: -76, w: 288, h: 66, color: 'navy', finish: 'soft' });
            N({ text: 'Presupuesto inicial', subtitle: 'Equipo independiente', shape: 'rect', x: -240, y: 128, w: 288, h: 66, color: 'amber', finish: 'soft' });
            N({ text: 'Difusión en proceso', subtitle: 'Construir comunidad', shape: 'rect', x: -240, y: 212, w: 288, h: 66, color: 'amber', finish: 'soft' });
            N({ text: 'Competencia masiva', subtitle: 'Apps con publicidad', shape: 'rect', x: 240, y: 128, w: 288, h: 66, color: 'crimson', finish: 'soft' });
            N({ text: 'Cambios en tiendas', subtitle: 'Nuevas políticas', shape: 'rect', x: 240, y: 212, w: 288, h: 66, color: 'crimson', finish: 'soft' });
        } else if (tplId === 'roadmap') {
            docTitle = 'Hoja de Ruta / Timeline';
            orientation = 'landscape';
            var f1 = N({ text: 'Fase 1 · Diseño', subtitle: 'Investigación y prototipo', shape: 'pill', x: -384, y: 0, color: 'navy', finish: 'gradient', badge: 'done', w: 204, h: 74 });
            var f2 = N({ text: 'Fase 2 · Desarrollo', subtitle: 'Núcleo e interfaz Pro', shape: 'pill', x: -128, y: 0, color: 'gold', finish: 'gradient', badge: 'done', w: 204, h: 74 });
            var f3 = N({ text: 'Fase 3 · Lanzamiento', subtitle: 'Tiendas y campaña viral', shape: 'pill', x: 128, y: 0, color: 'emerald', finish: 'gradient', badge: 'progress', w: 204, h: 74 });
            var f4 = N({ text: 'Fase 4 · Escala', subtitle: 'Nuevos módulos y iOS', shape: 'star', x: 384, y: 0, color: 'violet', finish: 'gradient', badge: 'idea', w: 196, h: 96 });
            var d1 = N({ text: 'Definir requerimientos', shape: 'note', x: -384, y: -144, color: 'navy' });
            var d2 = N({ text: 'Pruebas en dispositivos', shape: 'note', x: -128, y: 144, color: 'gold' });
            var d3 = N({ text: 'Uptodown + GitHub', shape: 'note', x: 128, y: -144, color: 'emerald' });
            E({ from: f1.id, to: f2.id, style: 'straight', strokeW: 3.5 });
            E({ from: f2.id, to: f3.id, style: 'straight', strokeW: 3.5 });
            E({ from: f3.id, to: f4.id, style: 'straight', strokeW: 3.5 });
            E({ from: d1.id, to: f1.id, style: 'straight', lineStyle: 'dashed', arrow: 'dot' });
            E({ from: d2.id, to: f2.id, style: 'straight', lineStyle: 'dashed', arrow: 'dot' });
            E({ from: d3.id, to: f3.id, style: 'straight', lineStyle: 'dashed', arrow: 'dot' });
        } else if (tplId === 'system') {
            docTitle = 'Arquitectura de Sistemas';
            orientation = 'landscape';
            N({ text: 'CAPA CLIENTE', shape: 'group', x: -320, y: 0, w: 272, h: 320, color: 'cyan' });
            N({ text: 'MOTOR DE PROCESO', shape: 'group', x: 0, y: 0, w: 288, h: 320, color: 'gold' });
            N({ text: 'PERSISTENCIA Y SALIDA', shape: 'group', x: 320, y: 0, w: 272, h: 320, color: 'violet' });
            var ui = N({ text: 'App Móvil / UI', subtitle: 'Interfaz táctil 60fps', shape: 'rect', x: -320, y: -64, color: 'cyan', finish: 'gradient', w: 204, h: 72 });
            var camN = N({ text: 'Cámara / Archivos', subtitle: 'Entrada local segura', shape: 'parallelogram', x: -320, y: 80, color: 'cyan', w: 204, h: 68 });
            var core = N({ text: 'Núcleo Rust WASM', subtitle: 'Cálculo a velocidad nativa', shape: 'hexagon', x: 0, y: -64, color: 'gold', finish: 'gradient', w: 224, h: 76 });
            var ocr = N({ text: 'Motor OCR Offline', subtitle: 'Sin conexión a internet', shape: 'cloud', x: 0, y: 80, color: 'emerald', w: 212, h: 80 });
            var db = N({ text: 'Memoria Local', subtitle: 'IndexedDB / Archivos', shape: 'cylinder', x: 320, y: -64, color: 'violet', w: 196, h: 86 });
            var pdf = N({ text: 'Documento PDF', subtitle: 'Exportar / Imprimir Wi-Fi', shape: 'document', x: 320, y: 80, color: 'obsidian', finish: 'gradient', w: 204, h: 74 });
            E({ from: ui.id, to: core.id, style: 'ortho', label: 'Eventos' });
            E({ from: camN.id, to: ocr.id, style: 'ortho', label: 'Imagen' });
            E({ from: core.id, to: db.id, style: 'ortho', label: 'Estado' });
            E({ from: ocr.id, to: pdf.id, style: 'ortho', label: 'Texto' });
            E({ from: core.id, to: pdf.id, style: 'curve', lineStyle: 'dashed' });
        } else if (tplId === 'ishikawa') {
            docTitle = 'Espina de Pescado (Ishikawa)';
            orientation = 'landscape';
            var prob = N({ text: 'Problema Central', subtitle: 'Efecto a resolver', shape: 'hexagon', x: 384, y: 0, color: 'crimson', finish: 'gradient', w: 216, h: 84, badge: 'high' });
            var m1 = N({ text: 'Método', shape: 'pill', x: -256, y: -192, color: 'navy', finish: 'gradient' });
            var m2 = N({ text: 'Personal', shape: 'pill', x: 64, y: -192, color: 'emerald', finish: 'gradient' });
            var m3 = N({ text: 'Materiales', shape: 'pill', x: -256, y: 192, color: 'amber', finish: 'gradient' });
            var m4 = N({ text: 'Equipos', shape: 'pill', x: 64, y: 192, color: 'violet', finish: 'gradient' });
            var c1 = N({ text: 'Falta de estándar', shape: 'note', x: -352, y: -80, color: 'navy' });
            var c2 = N({ text: 'Capacitación', shape: 'note', x: -32, y: -80, color: 'emerald' });
            var c3 = N({ text: 'Insumos variables', shape: 'note', x: -352, y: 80, color: 'amber' });
            var c4 = N({ text: 'Mantenimiento', shape: 'note', x: -32, y: 80, color: 'violet' });
            [[m1, prob], [m2, prob], [m3, prob], [m4, prob], [c1, m1], [c2, m2], [c3, m3], [c4, m4]].forEach(function (p) {
                E({ from: p[0].id, to: p[1].id, style: 'straight', arrow: 'end' });
            });
        } else {
            docTitle = 'Diagrama Nuevo';
            orientation = 'landscape';
            var rn = N({ text: 'Tema Principal', subtitle: 'Doble toque para editar', shape: 'central', x: 0, y: 0, color: 'obsidian', finish: 'gradient' });
            setSelection([rn.id]);
        }

        pushHistory();
        updateThemeUI();
        renderAll();
        renderInspector();
        fitToView();
        if (!silent) {
            playFx('stamp');
            toast('Plantilla aplicada: ' + docTitle, 'success');
        }
    }

    /* ── 5 Algoritmos de Auto-Ordenar ── */
    function autoLayout(mode) {
        var movable = nodes.filter(function (n) { return n.shape !== 'group' && !n.locked; });
        if (!movable.length) { toast('No hay nodos desbloqueados para ordenar', 'info'); return; }

        if (mode === 'grid') {
            var cols = Math.max(2, Math.ceil(Math.sqrt(movable.length)));
            var gx = 240, gy = 136;
            var totalCols = Math.min(cols, movable.length);
            var totalRows = Math.ceil(movable.length / cols);
            movable.forEach(function (n, idx) {
                var c = idx % cols, r = Math.floor(idx / cols);
                n.x = snap((c - (totalCols - 1) / 2) * gx);
                n.y = snap((r - (totalRows - 1) / 2) * gy);
            });
            pushHistory(); renderAll(); fitToView(); playFx('xp');
            toast('Nodos alineados en cuadrícula limpia', 'success');
            return;
        }

        var adj = {}, inDeg = {};
        movable.forEach(function (n) { adj[n.id] = []; inDeg[n.id] = 0; });
        edges.forEach(function (e) {
            if (adj[e.from] && inDeg[e.to] !== undefined) {
                adj[e.from].push(e.to);
                inDeg[e.to]++;
            }
        });

        var rootNode = movable[0];
        for (var i = 0; i < movable.length; i++) {
            if (movable[i].shape === 'central') { rootNode = movable[i]; break; }
            if (inDeg[movable[i].id] < inDeg[rootNode.id]) rootNode = movable[i];
        }

        var visited = {}, children = {};
        movable.forEach(function (n) { children[n.id] = []; });
        var q = [rootNode.id];
        visited[rootNode.id] = true;
        while (q.length) {
            var cur = q.shift();
            (adj[cur] || []).forEach(function (nxt) {
                if (!visited[nxt]) { visited[nxt] = true; children[cur].push(nxt); q.push(nxt); }
            });
        }
        movable.forEach(function (n) {
            if (!visited[n.id]) { visited[n.id] = true; children[rootNode.id].push(n.id); }
        });

        function wt(id) {
            var ch = children[id];
            if (!ch || !ch.length) return 1;
            var s = 0;
            for (var j = 0; j < ch.length; j++) s += wt(ch[j]);
            return s;
        }

        if (mode === 'vertical') {
            var gapX = 240, gapY = 144;
            function pV(id, d, lx) {
                var n = getNode(id), w = wt(id);
                n.x = snap(lx + (w * gapX) / 2);
                n.y = snap(d * gapY);
                var cx = lx;
                children[id].forEach(function (cid) { pV(cid, d + 1, cx); cx += wt(cid) * gapX; });
            }
            pV(rootNode.id, 0, -(wt(rootNode.id) * gapX) / 2);
            edges.forEach(function (e) { e.style = 'ortho'; });
        } else if (mode === 'horizontal') {
            var hX = 272, hY = 112;
            function pH(id, d, ty) {
                var n = getNode(id), w = wt(id);
                n.x = snap(d * hX);
                n.y = snap(ty + (w * hY) / 2);
                var cy = ty;
                children[id].forEach(function (cid) { pH(cid, d + 1, cy); cy += wt(cid) * hY; });
            }
            pH(rootNode.id, 0, -(wt(rootNode.id) * hY) / 2);
            edges.forEach(function (e) { e.style = 'curve'; });
        } else if (mode === 'circle') {
            rootNode.x = 0; rootNode.y = 0;
            var ring1 = children[rootNode.id];
            var r1 = Math.max(250, ring1.length * 46);
            ring1.forEach(function (cid, i) {
                var ang = (i / Math.max(1, ring1.length)) * Math.PI * 2 - Math.PI / 2;
                var cn = getNode(cid);
                cn.x = snap(Math.cos(ang) * r1);
                cn.y = snap(Math.sin(ang) * r1);
                var sub = children[cid];
                sub.forEach(function (sid, j) {
                    var spread = Math.min(0.42, 1.4 / Math.max(1, ring1.length));
                    var a2 = ang + (j - (sub.length - 1) / 2) * spread;
                    var sn = getNode(sid);
                    sn.x = snap(Math.cos(a2) * (r1 + 225));
                    sn.y = snap(Math.sin(a2) * (r1 + 225));
                });
            });
            edges.forEach(function (e) { e.style = 'curve'; });
        } else if (mode === 'organic') {
            // Motor físico Force-Directed + anti-solapamiento acelerado en Blood WebAssembly
            var ordered = [rootNode];
            movable.forEach(function (n) { if (n.id !== rootNode.id) ordered.push(n); });
            var idxMap = {};
            ordered.forEach(function (n, idx) {
                idxMap[n.id] = idx;
                if (idx === 0) { n.x = 0; n.y = 0; }
                else {
                    var ang0 = (idx / Math.max(1, ordered.length - 1)) * Math.PI * 2;
                    var rad0 = 180 + (idx % 3) * 95;
                    n.x = Math.cos(ang0) * rad0;
                    n.y = Math.sin(ang0) * rad0;
                }
            });
            var edgePairs = [];
            edges.forEach(function (e) {
                if (idxMap[e.from] !== undefined && idxMap[e.to] !== undefined) {
                    edgePairs.push(idxMap[e.from], idxMap[e.to]);
                }
            });
            var usedBlood = false;
            if (window.EEnigmaBlood && window.EEnigmaBlood.isReady() &&
                window.EEnigmaBlood.relaxDiagram(ordered, edgePairs, 70, 82000, 260)) {
                usedBlood = true;
            } else {
                // Fallback JS suave si el módulo opcional Blood aún no cargó
                for (var it = 0; it < 36; it++) {
                    var t = 1 - (it / 36) * 0.7;
                    for (var a = 0; a < ordered.length; a++) {
                        for (var b = a + 1; b < ordered.length; b++) {
                            var dx = ordered[b].x - ordered[a].x, dy = ordered[b].y - ordered[a].y;
                            var d2 = dx * dx + dy * dy + 25, dist = Math.sqrt(d2);
                            var f = Math.min(36 * t, (72000 / d2) * t);
                            var fx = (dx / dist) * f, fy = (dy / dist) * f;
                            if (a === 0) { ordered[b].x += fx; ordered[b].y += fy; }
                            else { ordered[a].x -= fx * 0.5; ordered[a].y -= fy * 0.5; ordered[b].x += fx * 0.5; ordered[b].y += fy * 0.5; }
                        }
                    }
                    for (var ep = 0; ep < edgePairs.length; ep += 2) {
                        var u = ordered[edgePairs[ep]], v = ordered[edgePairs[ep + 1]];
                        var edx = v.x - u.x, edy = v.y - u.y, ed = Math.sqrt(edx * edx + edy * edy + 1);
                        var pull = Math.max(-32, Math.min(32, (ed - 260) * 0.09 * t));
                        var px = (edx / ed) * pull, py = (edy / ed) * pull;
                        if (edgePairs[ep] === 0) { v.x -= px; v.y -= py; }
                        else if (edgePairs[ep + 1] === 0) { u.x += px; u.y += py; }
                        else { u.x += px * 0.5; u.y += py * 0.5; v.x -= px * 0.5; v.y -= py * 0.5; }
                    }
                }
            }
            ordered.forEach(function (n) { n.x = snap(n.x); n.y = snap(n.y); });
            edges.forEach(function (e) { e.style = 'curve'; });
            pushHistory(); renderAll(); fitToView(); playFx('xp');
            toast(usedBlood ? 'Distribución orgánica aplicada (Blood WASM)' : 'Distribución orgánica aplicada', 'success');
            return;
        } else { // radial balanceado derecha/izquierda
            rootNode.x = 0; rootNode.y = 0;
            var mainCh = children[rootNode.id], rightS = [], leftS = [];
            for (var m = 0; m < mainCh.length; m++) (m % 2 === 0 ? rightS : leftS).push(mainCh[m]);
            var rX = 272, rY = 112;
            function pSide(list, dir) {
                var sumW = 0; list.forEach(function (cid) { sumW += wt(cid); });
                var curY = -(sumW * rY) / 2;
                function rec(id, depth, ys) {
                    var n = getNode(id), w = wt(id);
                    n.x = snap(dir * depth * rX);
                    n.y = snap(ys + (w * rY) / 2);
                    var cy = ys;
                    children[id].forEach(function (ch) { rec(ch, depth + 1, cy); cy += wt(ch) * rY; });
                }
                list.forEach(function (cid) { rec(cid, 1, curY); curY += wt(cid) * rY; });
            }
            pSide(rightS, 1); pSide(leftS, -1);
            edges.forEach(function (e) { e.style = 'curve'; });
        }

        // Pulido anti-solapamiento AABB en Blood WASM para todos los layouts densos
        if (movable.length >= 4 && window.EEnigmaBlood && window.EEnigmaBlood.isReady()) {
            var sepList = [rootNode];
            movable.forEach(function (n) { if (n.id !== rootNode.id) sepList.push(n); });
            var sepPad = (mode === 'vertical' || mode === 'horizontal') ? 18 : 24;
            var sepPasses = (mode === 'circle' || mode === 'radial') ? 10 : 5;
            if (window.EEnigmaBlood.separateDiagram(sepList, sepPad, sepPasses)) {
                sepList.forEach(function (n) { n.x = snap(n.x); n.y = snap(n.y); });
            }
        }

        pushHistory(); renderAll(); fitToView(); playFx('xp');
        var labels = { radial: 'Mapa Radial', vertical: 'Árbol Vertical', horizontal: 'Árbol Horizontal', circle: 'Órbita Circular', organic: 'Orgánico Físico' };
        toast('Distribución aplicada: ' + (labels[mode] || mode), 'success');
    }

    /* ── Generador desde Texto (soporta título | subtítulo, listas y -> [Etiqueta]) ── */
    function inferFlow(txt) {
        var low = txt.toLowerCase();
        if (/^(inicio|comienzo|start)\b/.test(low)) return { shape: 'pill', color: 'emerald', finish: 'gradient' };
        if (/^(fin|final|terminar|cierre|end)\b/.test(low)) return { shape: 'pill', color: 'obsidian', finish: 'gradient' };
        if (/[¿?]/.test(txt) || /^(validar|verificar|aprobar)/.test(low)) return { shape: 'diamond', color: 'gold', finish: 'soft' };
        if (/(base de datos|\bbd\b|guardar|almacenar|registro)/.test(low)) return { shape: 'cylinder', color: 'violet', finish: 'soft' };
        if (/(documento|reporte|pdf|acta|factura|imprimir)/.test(low)) return { shape: 'document', color: 'amber', finish: 'soft' };
        if (/(recibir|ingresar|entrada|capturar|escanear|enviar|salida)/.test(low)) return { shape: 'parallelogram', color: 'cyan', finish: 'soft' };
        if (/(nube|idea|ia|cloud|red)/.test(low)) return { shape: 'cloud', color: 'teal', finish: 'soft' };
        return { shape: 'rect', color: 'navy', finish: 'soft' };
    }

    function splitTitleSub(raw) {
        var p = raw.split('|');
        return { t: p[0].trim(), s: p.length > 1 ? p.slice(1).join('·').trim() : '' };
    }

    function generateFromText(rawText) {
        var lines = String(rawText || '').replace(/\r/g, '').split('\n').filter(function (l) { return l.trim().length > 0; });
        if (!lines.length) { toast('Escribe al menos un tema o paso', 'error'); return false; }

        var isFlow = lines.some(function (l) { return l.indexOf('->') >= 0 || l.indexOf('→') >= 0; });
        nodes = []; edges = []; nextId = 1;
        setSelection([]); selectedEdgeId = null; connectSourceId = null; multiSelectMode = false; updateMultiBarUI();

        if (isFlow) {
            docTitle = 'Flujo Generado';
            orientation = 'portrait';
            var map = {};
            function getOrMake(seg) {
                var sp = splitTitleSub(seg);
                var key = sp.t.toLowerCase();
                if (map[key]) return map[key];
                var inf = inferFlow(sp.t);
                var nd = normalizeNode({ text: sp.t, subtitle: sp.s, shape: inf.shape, color: inf.color, finish: inf.finish });
                nodes.push(nd);
                map[key] = nd;
                return nd;
            }
            lines.forEach(function (line) {
                var parts = line.split(/->|→/);
                var prev = null;
                for (var i = 0; i < parts.length; i++) {
                    var seg = parts[i].trim();
                    if (!seg) continue;
                    var lbl = '';
                    var m = seg.match(/^\[([^\]]+)\]\s*(.+)$/);
                    if (m) { lbl = m[1].trim(); seg = m[2].trim(); }
                    var cur = getOrMake(seg);
                    if (prev && prev.id !== cur.id && !edges.some(function (e) { return e.from === prev.id && e.to === cur.id; })) {
                        var col = /^no$/i.test(lbl) ? '#DC2626' : (/^s[ií]$/i.test(lbl) ? '#16A34A' : '');
                        edges.push(normalizeEdge({ from: prev.id, to: cur.id, label: lbl, style: 'ortho', arrow: 'end', color: col }));
                    }
                    prev = cur;
                }
            });
            autoLayout('vertical');
        } else {
            docTitle = 'Mapa Mental Generado';
            orientation = 'landscape';
            var bCols = ['gold', 'navy', 'emerald', 'violet', 'cyan', 'amber', 'crimson', 'rose', 'teal'];
            var stack = [], bIdx = 0;
            lines.forEach(function (raw, idx) {
                var spc = (raw.match(/^(\s*)/)[1] || '').replace(/\t/g, '  ').length;
                var trimmed = raw.trim();
                var hasBul = /^[-*•+]\s+/.test(trimmed);
                var clean = trimmed.replace(/^[-*•+]\s+/, '').trim();
                if (!clean) return;
                var level = idx === 0 ? 0 : Math.max(1, Math.floor(spc / 2) + (hasBul && spc === 0 ? 1 : 0));
                while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
                var par = stack.length ? stack[stack.length - 1] : null;
                var sp = splitTitleSub(clean);
                var col, shp, fin;
                if (!par) { col = 'obsidian'; shp = 'central'; fin = 'gradient'; }
                else if (par.level === 0) { col = bCols[(bIdx++) % bCols.length]; shp = 'pill'; fin = 'gradient'; }
                else { col = par.color; shp = 'rect'; fin = 'soft'; }
                var nd = normalizeNode({ text: sp.t, subtitle: sp.s, shape: shp, color: col, finish: fin });
                nodes.push(nd);
                if (par) edges.push(normalizeEdge({ from: par.node.id, to: nd.id, style: 'curve', arrow: 'dot' }));
                stack.push({ level: level, node: nd, color: col });
            });
            autoLayout('radial');
        }
        return true;
    }

    /* ── Modales Profesionales (Galería Formas, Layouts, Plantillas, Texto, Buscar, Exportar) ── */
    function openShapesGalleryModal() {
        var a = api(); if (!a || !a.openToolModal) return;
        var html = '<div class="dg-shape-grid">' + SHAPES.map(function (sh) {
            return '<button type="button" class="dg-shape-tile" data-add-shape="' + sh.id + '">' +
                '<span class="dg-shape-preview">' + getMiniShapeSvg(sh.id) + '</span>' +
                '<strong>' + sh.label + '</strong>' +
                '<small>' + sh.cat + '</small>' +
            '</button>';
        }).join('') + '</div>';
        a.openToolModal('Añadir forma profesional', html, [
            { label: 'Cerrar', class: 'btn-secondary', action: 'close', handler: a.closeToolModal }
        ]);
        setTimeout(function () {
            var tiles = document.querySelectorAll('.dg-shape-tile');
            for (var i = 0; i < tiles.length; i++) {
                tiles[i].addEventListener('click', function () {
                    var shId = this.getAttribute('data-add-shape');
                    a.closeToolModal();
                    addStandaloneNode(shId);
                });
            }
        }, 30);
    }

    function getMiniShapeSvg(id) {
        var s = 'stroke="currentColor" stroke-width="2" fill="rgba(245,158,11,0.16)"';
        if (id === 'central' || id === 'pill') return '<svg viewBox="0 0 48 30" width="44" height="28"><rect x="3" y="4" width="42" height="22" rx="11" ' + s + '/></svg>';
        if (id === 'diamond') return '<svg viewBox="0 0 48 30" width="44" height="28"><polygon points="24,2 45,15 24,28 3,15" ' + s + '/></svg>';
        if (id === 'parallelogram') return '<svg viewBox="0 0 48 30" width="44" height="28"><polygon points="10,4 45,4 38,26 3,26" ' + s + '/></svg>';
        if (id === 'cylinder') return '<svg viewBox="0 0 48 30" width="44" height="28"><path d="M8 8 L8 23 A16 5 0 0 0 40 23 L40 8 Z" ' + s + '/><ellipse cx="24" cy="8" rx="16" ry="5" ' + s + '/></svg>';
        if (id === 'document') return '<svg viewBox="0 0 48 30" width="44" height="28"><path d="M5 4 H43 V23 Q33 18 24 23 Q15 28 5 23 Z" ' + s + '/></svg>';
        if (id === 'subprocess') return '<svg viewBox="0 0 48 30" width="44" height="28"><rect x="3" y="4" width="42" height="22" rx="4" ' + s + '/><line x1="10" y1="4" x2="10" y2="26" stroke="currentColor" stroke-width="2"/><line x1="38" y1="4" x2="38" y2="26" stroke="currentColor" stroke-width="2"/></svg>';
        if (id === 'hexagon') return '<svg viewBox="0 0 48 30" width="44" height="28"><polygon points="12,3 36,3 45,15 36,27 12,27 3,15" ' + s + '/></svg>';
        if (id === 'cloud') return '<svg viewBox="0 0 48 30" width="44" height="28"><path d="M13 24 H37 A7 7 0 0 0 38 11 A9 9 0 0 0 21 7 A7 7 0 0 0 11 13 A6 6 0 0 0 13 24 Z" ' + s + '/></svg>';
        if (id === 'circle') return '<svg viewBox="0 0 48 30" width="44" height="28"><circle cx="24" cy="15" r="12" ' + s + '/></svg>';
        if (id === 'star') return '<svg viewBox="0 0 48 30" width="44" height="28"><polygon points="24,2 28,11 38,11 30,17 33,27 24,21 15,27 18,17 10,11 20,11" ' + s + '/></svg>';
        if (id === 'note') return '<svg viewBox="0 0 48 30" width="44" height="28"><path d="M6 3 H35 L42 10 V27 H6 Z" ' + s + '/><path d="M35 3 V10 H42" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
        if (id === 'group') return '<svg viewBox="0 0 48 30" width="44" height="28"><rect x="4" y="4" width="40" height="22" rx="5" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/><line x1="4" y1="11" x2="44" y2="11" stroke="currentColor" stroke-width="1.5"/></svg>';
        return '<svg viewBox="0 0 48 30" width="44" height="28"><rect x="4" y="4" width="40" height="22" rx="5" ' + s + '/></svg>';
    }

    function openLayoutModal() {
        var a = api(); if (!a || !a.openToolModal) return;
        var opts = [
            { id: 'radial',     name: 'Mapa Mental Radial',    desc: 'Equilibra automáticamente ramas a izquierda y derecha' },
            { id: 'vertical',   name: 'Árbol Vertical (ISO)',  desc: 'De arriba hacia abajo con conectores ortogonales 90°' },
            { id: 'horizontal', name: 'Árbol Horizontal',      desc: 'De izquierda a derecha con curvas suaves' },
            { id: 'circle',     name: 'Órbita Circular',       desc: 'Distribuye conceptos alrededor del tema central' },
            { id: 'organic',    name: 'Orgánico Físico (Blood WASM)', desc: 'Motor de fuerzas y anti-colisiones acelerado en paralelo' },
            { id: 'grid',       name: 'Cuadrícula Simétrica',  desc: 'Alinea todos los bloques en filas y columnas exactas' }
        ];
        var html = '<div class="dg-tpl-list">' + opts.map(function (o) {
            return '<button type="button" class="dg-tpl-card" data-layout="' + o.id + '">' +
                '<span class="dg-tpl-txt"><strong>' + o.name + '</strong><small>' + o.desc + '</small></span>' +
            '</button>';
        }).join('') + '</div>';
        a.openToolModal('Auto-ordenar diagrama', html, [
            { label: 'Cerrar', class: 'btn-secondary', action: 'close', handler: a.closeToolModal }
        ]);
        setTimeout(function () {
            document.querySelectorAll('[data-layout]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var m = this.getAttribute('data-layout');
                    a.closeToolModal();
                    autoLayout(m);
                });
            });
        }, 30);
    }

    function openTemplatesModal() {
        var a = api(); if (!a || !a.openToolModal) return;
        var items = [
            { id: 'mindmap',   tag: 'MAPA',      name: 'Mapa Mental Estratégico',    desc: 'Tema central, ramas con subtítulos y etiquetas' },
            { id: 'flowchart', tag: 'FLUJO',     name: 'Diagrama de Flujo ISO',      desc: 'Inicio, entrada, subproceso, decisión Sí/No y BD' },
            { id: 'orgchart',  tag: 'EMPRESA',   name: 'Organigrama Ejecutivo',      desc: 'Dirección, áreas gerenciales y equipos operativos' },
            { id: 'swot',      tag: 'ESTRATEGIA',name: 'Matriz FODA / SWOT',         desc: '4 contenedores agrupados para análisis completo' },
            { id: 'roadmap',   tag: 'TIEMPO',    name: 'Línea de Tiempo / Roadmap',  desc: 'Fases secuenciales con hitos y estado de avance' },
            { id: 'system',    tag: 'INGENIERÍA',name: 'Arquitectura de Sistemas',   desc: 'Capas cliente, motor de proceso y persistencia' },
            { id: 'ishikawa',  tag: 'CALIDAD',   name: 'Espina de Pescado (Ishikawa)',desc: 'Diagnóstico de causa raíz en 4 categorías' },
            { id: 'blank',     tag: 'LIMPIO',    name: 'Lienzo en Blanco',           desc: 'Empezar libremente desde un nodo central' }
        ];
        var html = '<div class="dg-tpl-list">' + items.map(function (it) {
            return '<button type="button" class="dg-tpl-card" data-tpl="' + it.id + '">' +
                '<span class="dg-tpl-tag">' + it.tag + '</span>' +
                '<span class="dg-tpl-txt"><strong>' + it.name + '</strong><small>' + it.desc + '</small></span>' +
            '</button>';
        }).join('') + '</div>';
        a.openToolModal('Galería de Plantillas Pro', html, [
            { label: 'Cerrar', class: 'btn-secondary', action: 'close', handler: a.closeToolModal }
        ]);
        setTimeout(function () {
            document.querySelectorAll('[data-tpl]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var tid = this.getAttribute('data-tpl');
                    a.closeToolModal();
                    loadTemplate(tid);
                });
            });
        }, 30);
    }

    function openTextGeneratorModal() {
        var a = api(); if (!a || !a.openToolModal) return;
        var exMind = 'EEnigmaPDF v3 | Suite 100% Local\n  - Privacidad | Sin nube ni anuncios\n    - Procesamiento offline\n    - Licencia GPL-3.0\n  - Escáner Lens | 4 esquinas\n    - Auto-bordes Rust\n    - OCR sin internet\n  - Editores Pro\n    - Modo Studio\n    - Modo Arquitecto\n    - Modo Diagrama\n  - Impresión Wi-Fi | Estilo Word';
        var exFlow = 'Inicio -> Escanear hoja | Cámara 4 esquinas -> ¿Texto legible?\n¿Texto legible? -> [Sí] Extraer OCR | Sin conexión -> Guardar PDF -> Fin\n¿Texto legible? -> [No] Ajustar esquinas -> Escanear hoja';

        var html =
            '<div class="dg-gen-chips">' +
                '<button type="button" class="dg-gen-chip" id="dgExMindBtn">Ejemplo Mapa Mental</button>' +
                '<button type="button" class="dg-gen-chip" id="dgExFlowBtn">Ejemplo Flujo (->)</button>' +
            '</div>' +
            '<p class="dg-gen-tip">Usa <strong>sangría y guiones</strong> para Mapas Mentales, <strong>-&gt;</strong> y <strong>[Sí]/[No]</strong> para Flujos, y <strong>|</strong> para añadir subtítulos dentro de cualquier nodo.</p>' +
            '<textarea id="dgGenTextarea" class="sr-text-box" rows="9">' + esc(exMind) + '</textarea>';

        a.openToolModal('Generar Diagrama desde Texto', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: a.closeToolModal },
            {
                label: 'Generar ahora',
                class: 'btn-primary',
                action: 'gen',
                handler: function () {
                    var ta = document.getElementById('dgGenTextarea');
                    var val = ta ? ta.value : '';
                    a.closeToolModal();
                    generateFromText(val);
                }
            }
        ]);
        setTimeout(function () {
            var b1 = document.getElementById('dgExMindBtn'), b2 = document.getElementById('dgExFlowBtn'), ta = document.getElementById('dgGenTextarea');
            if (b1 && ta) b1.addEventListener('click', function () { playFx('tap'); ta.value = exMind; });
            if (b2 && ta) b2.addEventListener('click', function () { playFx('tap'); ta.value = exFlow; });
        }, 30);
    }

    function openSearchNodeModal() {
        var a = api(); if (!a || !a.openToolModal) return;
        var html =
            '<input type="text" id="dgSearchInput" class="dg-text-input" placeholder="Buscar nodo por título o subtítulo..." />' +
            '<div id="dgSearchResults" class="dg-tpl-list" style="margin-top:10px;max-height:240px;overflow-y:auto;"></div>';
        a.openToolModal('Buscar en el diagrama', html, [
            { label: 'Cerrar', class: 'btn-secondary', action: 'close', handler: a.closeToolModal }
        ]);
        setTimeout(function () {
            var inp = document.getElementById('dgSearchInput');
            var res = document.getElementById('dgSearchResults');
            function renderRes(q) {
                var low = (q || '').trim().toLowerCase();
                var matches = nodes.filter(function (n) {
                    return !low || n.text.toLowerCase().indexOf(low) >= 0 || (n.subtitle || '').toLowerCase().indexOf(low) >= 0;
                });
                if (!matches.length) { res.innerHTML = '<p class="dg-gen-tip">Sin coincidencias.</p>'; return; }
                res.innerHTML = matches.map(function (n) {
                    return '<button type="button" class="dg-tpl-card" data-focus-id="' + n.id + '">' +
                        '<span class="dg-tpl-txt"><strong>' + esc(n.text) + '</strong><small>' + esc(n.subtitle || n.shape) + '</small></span>' +
                    '</button>';
                }).join('');
                res.querySelectorAll('[data-focus-id]').forEach(function (b) {
                    b.addEventListener('click', function () {
                        var id = this.getAttribute('data-focus-id');
                        a.closeToolModal();
                        focusNode(id);
                    });
                });
            }
            if (inp) {
                inp.addEventListener('input', function () { renderRes(inp.value); });
                inp.focus();
            }
            renderRes('');
        }, 40);
    }

    function focusNode(nodeId) {
        var n = getNode(nodeId);
        if (!n || !stageEl) return;
        var r = stageEl.getBoundingClientRect();
        cam.scale = Math.max(cam.scale, 1.05);
        cam.x = r.width / 2 - n.x * cam.scale;
        cam.y = r.height / 2 - n.y * cam.scale;
        setSelection([n.id]);
        selectedEdgeId = null;
        renderAll();
        renderInspector();
        setInspectorOpen(true);
        playFx('select');
    }

    function openEditTitleModal() {
        var a = api(); if (!a || !a.openToolModal) return;
        var html = '<label class="dg-field-lbl" for="dgDocTitleInp">Nombre del proyecto / diagrama</label>' +
            '<input type="text" id="dgDocTitleInp" class="dg-text-input" maxlength="60" value="' + esc(docTitle) + '" />';
        a.openToolModal('Nombre del diagrama', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: a.closeToolModal },
            {
                label: 'Guardar', class: 'btn-primary', action: 'save',
                handler: function () {
                    var inp = document.getElementById('dgDocTitleInp');
                    if (inp && inp.value.trim()) {
                        docTitle = inp.value.trim();
                        updateHeaderTitle();
                        pushHistory();
                    }
                    a.closeToolModal();
                }
            }
        ]);
        setTimeout(function () { var i = document.getElementById('dgDocTitleInp'); if (i) { i.focus(); i.select(); } }, 40);
    }

    function openEditNodeTextModal(nodeId) {
        var n = getNode(nodeId), a = api();
        if (!n || !a || !a.openToolModal) return;
        var html =
            '<label class="dg-field-lbl" for="dgNodeTextInput">Título principal</label>' +
            '<textarea id="dgNodeTextInput" class="sr-text-box" style="min-height:74px;" rows="2">' + esc(n.text) + '</textarea>' +
            '<label class="dg-field-lbl" for="dgNodeSubInput" style="margin-top:10px;">Subtítulo o nota breve (opcional)</label>' +
            '<input type="text" id="dgNodeSubInput" class="dg-text-input" maxlength="70" value="' + esc(n.subtitle || '') + '" placeholder="Ej. Responsable, detalle o métrica" />';
        a.openToolModal('Editar contenido del nodo', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: a.closeToolModal },
            {
                label: 'Guardar', class: 'btn-primary', action: 'save',
                handler: function () {
                    var ta = document.getElementById('dgNodeTextInput');
                    var sub = document.getElementById('dgNodeSubInput');
                    var val = ta ? ta.value.trim() : '';
                    if (val) {
                        n.text = val;
                        n.subtitle = sub ? sub.value.trim() : '';
                        if (n.subtitle && n.h < 74 && n.shape !== 'circle') n.h = 74;
                        pushHistory(); renderAll(); renderInspector(); playFx('tap');
                    }
                    a.closeToolModal();
                }
            }
        ]);
        setTimeout(function () { var ta = document.getElementById('dgNodeTextInput'); if (ta) { ta.focus(); ta.select(); } }, 40);
    }

    function openEditEdgeLabelModal(edgeId) {
        var e = getEdge(edgeId), a = api();
        if (!e || !a || !a.openToolModal) return;
        var html =
            '<label class="dg-field-lbl" for="dgEdgeLblInput">Etiqueta sobre la flecha</label>' +
            '<input type="text" id="dgEdgeLblInput" class="dg-text-input" maxlength="30" value="' + esc(e.label) + '" placeholder="Ej. Sí, No, Aprobado, Siguiente..." />';
        a.openToolModal('Etiqueta del conector', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: a.closeToolModal },
            {
                label: 'Aplicar', class: 'btn-primary', action: 'save',
                handler: function () {
                    var inp = document.getElementById('dgEdgeLblInput');
                    e.label = inp ? inp.value.trim() : '';
                    pushHistory(); renderAll(); renderInspector(); playFx('tap');
                    a.closeToolModal();
                }
            }
        ]);
        setTimeout(function () { var i = document.getElementById('dgEdgeLblInput'); if (i) { i.focus(); i.select(); } }, 40);
    }

    function openExportMenuModal() {
        var a = api(); if (!a || !a.openToolModal) return;
        var html =
            '<div class="dg-tpl-list">' +
                '<button type="button" class="dg-tpl-card" data-exp="pdf"><span class="dg-tpl-tag">PDF</span><span class="dg-tpl-txt"><strong>Insertar como página en tu PDF (HD 2400 px)</strong><small>Agrega este diagrama en nitidez de imprenta a tu documento</small></span></button>' +
                '<button type="button" class="dg-tpl-card" data-exp="png"><span class="dg-tpl-tag">PNG</span><span class="dg-tpl-txt"><strong>Descargar imagen PNG Ultra HD</strong><small>Ideal para presentaciones, WhatsApp o informes</small></span></button>' +
                '<button type="button" class="dg-tpl-card" data-exp="svg"><span class="dg-tpl-tag">SVG</span><span class="dg-tpl-txt"><strong>Descargar SVG Vectorial</strong><small>Escala infinita sin perder calidad</small></span></button>' +
                '<button type="button" class="dg-tpl-card" data-exp="savejson"><span class="dg-tpl-tag">JSON</span><span class="dg-tpl-txt"><strong>Guardar proyecto editable (.json)</strong><small>Respalda el diagrama para reabrirlo después</small></span></button>' +
                '<button type="button" class="dg-tpl-card" data-exp="loadjson"><span class="dg-tpl-tag">ABRIR</span><span class="dg-tpl-txt"><strong>Cargar proyecto guardado (.json)</strong><small>Importa un diagrama creado en EEnigmaPDF</small></span></button>' +
            '</div>';
        a.openToolModal('Exportar y Proyecto', html, [
            { label: 'Cerrar', class: 'btn-secondary', action: 'close', handler: a.closeToolModal }
        ]);
        setTimeout(function () {
            document.querySelectorAll('[data-exp]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var kind = this.getAttribute('data-exp');
                    a.closeToolModal();
                    if (kind === 'pdf') insertDiagramIntoPdf();
                    else if (kind === 'png') downloadPngHd();
                    else if (kind === 'svg') downloadSvgVector();
                    else if (kind === 'savejson') downloadProjectJson();
                    else if (kind === 'loadjson') triggerImportJson();
                });
            });
        }, 30);
    }

    /* ── Geometría SVG de las 14 Formas y Conectores ── */
    function svgElNew(tag, attrs) {
        var el = document.createElementNS(SVG_NS, tag);
        if (attrs) for (var k in attrs) if (attrs.hasOwnProperty(k)) el.setAttribute(k, String(attrs[k]));
        return el;
    }

    function wrapLines(text, maxW, fontSize, maxLines) {
        var avg = fontSize * 0.56;
        var maxChars = Math.max(6, Math.floor((maxW - 24) / avg));
        var out = [];
        String(text || '').split('\n').forEach(function (rl) {
            var words = rl.split(/\s+/), cur = '';
            for (var i = 0; i < words.length; i++) {
                var t = cur ? (cur + ' ' + words[i]) : words[i];
                if (t.length <= maxChars || !cur) cur = t;
                else { out.push(cur); cur = words[i]; }
            }
            if (cur) out.push(cur);
        });
        return out.length ? out.slice(0, maxLines || 4) : [''];
    }

    function ensurePaletteGradients() {
        if (!defsEl) return;
        if (defsEl.querySelector('#dgGrad_gold')) return;
        PALETTE.forEach(function (p) {
            var lg = svgElNew('linearGradient', { id: 'dgGrad_' + p.id, x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
            lg.appendChild(svgElNew('stop', { offset: '0%', 'stop-color': p.solid }));
            lg.appendChild(svgElNew('stop', { offset: '100%', 'stop-color': p.solid2 || p.solid }));
            defsEl.appendChild(lg);

            var lgs = svgElNew('linearGradient', { id: 'dgSoft_' + p.id, x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
            lgs.appendChild(svgElNew('stop', { offset: '0%', 'stop-color': p.fill }));
            lgs.appendChild(svgElNew('stop', { offset: '100%', 'stop-color': p.fill2 || p.fill }));
            defsEl.appendChild(lgs);
        });
    }

    function getNodeColors(n) {
        var pal = getPal(n.color);
        var th = SHEET_THEMES[sheetTheme] || SHEET_THEMES.dots;
        var fill, stroke, txt, subTxt;
        if (n.customFill) {
            fill = n.customFill;
            stroke = n.customStroke || pal.stroke;
            txt = isDarkHex(n.customFill) ? '#F8FAFC' : '#0F172A';
            subTxt = isDarkHex(n.customFill) ? '#CBD5E1' : '#475569';
            return { fill: fill, stroke: stroke, txt: txt, subTxt: subTxt };
        }
        stroke = n.customStroke || pal.stroke;
        if (n.finish === 'gradient') {
            fill = 'url(#dgGrad_' + pal.id + ')';
            txt = pal.solidText;
            subTxt = pal.solidText === '#0E1118' ? '#451A03' : 'rgba(255,255,255,0.82)';
        } else if (n.finish === 'solid') {
            fill = pal.solid;
            txt = pal.solidText;
            subTxt = pal.solidText === '#0E1118' ? '#451A03' : 'rgba(255,255,255,0.82)';
        } else if (n.finish === 'outline') {
            fill = th.bg;
            txt = (sheetTheme === 'obsidian' || sheetTheme === 'blueprint') ? '#F8FAFC' : pal.text;
            subTxt = (sheetTheme === 'obsidian' || sheetTheme === 'blueprint') ? '#94A3B8' : '#475569';
        } else {
            fill = 'url(#dgSoft_' + pal.id + ')';
            txt = pal.text;
            subTxt = pal.id === 'obsidian' ? '#CBD5E1' : '#475569';
        }
        return { fill: fill, stroke: stroke, txt: txt, subTxt: subTxt };
    }

    function isDarkHex(hex) {
        var h = String(hex || '').replace('#', '');
        if (h.length !== 6) return false;
        var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
        return (r * 0.299 + g * 0.587 + b * 0.114) < 145;
    }

    function buildShapeEl(n, fill, stroke, strokeW) {
        var x = n.x - n.w / 2, y = n.y - n.h / 2, w = n.w, h = n.h;
        var common = { fill: fill, stroke: stroke, 'stroke-width': strokeW, 'stroke-linejoin': 'round' };
        if (n.borderStyle === 'dashed') common['stroke-dasharray'] = '9 6';
        else if (n.borderStyle === 'dotted') common['stroke-dasharray'] = '3 5';

        if (n.shape === 'central' || n.shape === 'pill') {
            return svgElNew('rect', Object.assign({ x: x, y: y, width: w, height: h, rx: h / 2, ry: h / 2 }, common));
        }
        if (n.shape === 'circle') {
            return svgElNew('ellipse', Object.assign({ cx: n.x, cy: n.y, rx: w / 2, ry: h / 2 }, common));
        }
        if (n.shape === 'diamond') {
            return svgElNew('polygon', Object.assign({ points: [n.x + ',' + y, (x + w) + ',' + n.y, n.x + ',' + (y + h), x + ',' + n.y].join(' ') }, common));
        }
        if (n.shape === 'parallelogram') {
            var sk = Math.min(24, w * 0.15);
            return svgElNew('polygon', Object.assign({ points: [(x + sk) + ',' + y, (x + w) + ',' + y, (x + w - sk) + ',' + (y + h), x + ',' + (y + h)].join(' ') }, common));
        }
        if (n.shape === 'hexagon') {
            var c = Math.min(24, w * 0.16);
            return svgElNew('polygon', Object.assign({ points: [(x + c) + ',' + y, (x + w - c) + ',' + y, (x + w) + ',' + n.y, (x + w - c) + ',' + (y + h), (x + c) + ',' + (y + h), x + ',' + n.y].join(' ') }, common));
        }
        if (n.shape === 'subprocess') {
            var gS = svgElNew('g');
            gS.appendChild(svgElNew('rect', Object.assign({ x: x, y: y, width: w, height: h, rx: 10, ry: 10 }, common)));
            var ins = 14;
            gS.appendChild(svgElNew('line', { x1: x + ins, y1: y, x2: x + ins, y2: y + h, stroke: stroke, 'stroke-width': strokeW * 0.85 }));
            gS.appendChild(svgElNew('line', { x1: x + w - ins, y1: y, x2: x + w - ins, y2: y + h, stroke: stroke, 'stroke-width': strokeW * 0.85 }));
            return gS;
        }
        if (n.shape === 'cylinder') {
            var ry = Math.min(13, h * 0.18);
            var gC = svgElNew('g');
            gC.appendChild(svgElNew('path', Object.assign({ d: 'M ' + x + ' ' + (y + ry) + ' L ' + x + ' ' + (y + h - ry) + ' A ' + (w / 2) + ' ' + ry + ' 0 0 0 ' + (x + w) + ' ' + (y + h - ry) + ' L ' + (x + w) + ' ' + (y + ry) + ' Z' }, common)));
            gC.appendChild(svgElNew('ellipse', Object.assign({ cx: n.x, cy: y + ry, rx: w / 2, ry: ry }, common)));
            return gC;
        }
        if (n.shape === 'document') {
            var wv = Math.min(14, h * 0.20);
            var dD = 'M ' + x + ' ' + y + ' L ' + (x + w) + ' ' + y + ' L ' + (x + w) + ' ' + (y + h - wv) +
                ' Q ' + (x + w * 0.75) + ' ' + (y + h - wv * 2.1) + ' ' + (x + w * 0.5) + ' ' + (y + h - wv) +
                ' Q ' + (x + w * 0.25) + ' ' + (y + h + wv * 0.3) + ' ' + x + ' ' + (y + h - wv * 0.7) + ' Z';
            return svgElNew('path', Object.assign({ d: dD }, common));
        }
        if (n.shape === 'cloud') {
            var cx = n.x, cy = n.y;
            var dCl = 'M ' + (x + w * 0.24) + ' ' + (y + h * 0.82) +
                ' C ' + (x - w * 0.02) + ' ' + (y + h * 0.82) + ', ' + (x - w * 0.02) + ' ' + (y + h * 0.35) + ', ' + (x + w * 0.18) + ' ' + (y + h * 0.32) +
                ' C ' + (x + w * 0.20) + ' ' + (y + h * 0.02) + ', ' + (x + w * 0.55) + ' ' + (y - h * 0.02) + ', ' + (x + w * 0.64) + ' ' + (y + h * 0.22) +
                ' C ' + (x + w * 0.84) + ' ' + (y + h * 0.14) + ', ' + (x + w * 1.02) + ' ' + (y + h * 0.36) + ', ' + (x + w * 0.94) + ' ' + (y + h * 0.62) +
                ' C ' + (x + w * 1.00) + ' ' + (y + h * 0.84) + ', ' + (x + w * 0.82) + ' ' + (y + h * 0.90) + ', ' + (x + w * 0.68) + ' ' + (y + h * 0.86) +
                ' C ' + (x + w * 0.56) + ' ' + (y + h * 0.98) + ', ' + (x + w * 0.34) + ' ' + (y + h * 0.96) + ', ' + (x + w * 0.24) + ' ' + (y + h * 0.82) + ' Z';
            return svgElNew('path', Object.assign({ d: dCl }, common));
        }
        if (n.shape === 'star') {
            var pts = [], rx = w / 2, ryS = h / 2;
            for (var i = 0; i < 10; i++) {
                var a = (i * Math.PI) / 5 - Math.PI / 2;
                var rr = i % 2 === 0 ? 1.0 : 0.62;
                pts.push((n.x + Math.cos(a) * rx * rr).toFixed(1) + ',' + (n.y + Math.sin(a) * ryS * rr).toFixed(1));
            }
            return svgElNew('polygon', Object.assign({ points: pts.join(' ') }, common));
        }
        if (n.shape === 'note') {
            var f = 18, gN = svgElNew('g');
            gN.appendChild(svgElNew('path', Object.assign({ d: 'M ' + x + ' ' + y + ' L ' + (x + w - f) + ' ' + y + ' L ' + (x + w) + ' ' + (y + f) + ' L ' + (x + w) + ' ' + (y + h) + ' L ' + x + ' ' + (y + h) + ' Z' }, common)));
            gN.appendChild(svgElNew('path', { d: 'M ' + (x + w - f) + ' ' + y + ' L ' + (x + w - f) + ' ' + (y + f) + ' L ' + (x + w) + ' ' + (y + f), fill: 'none', stroke: stroke, 'stroke-width': strokeW * 0.85 }));
            return gN;
        }
        if (n.shape === 'group') {
            var gG = svgElNew('g');
            gG.appendChild(svgElNew('rect', Object.assign({ x: x, y: y, width: w, height: h, rx: 16, ry: 16 }, common)));
            gG.appendChild(svgElNew('rect', { x: x, y: y, width: w, height: 32, rx: 16, ry: 16, fill: stroke, opacity: '0.18' }));
            return gG;
        }
        return svgElNew('rect', Object.assign({ x: x, y: y, width: w, height: h, rx: 13, ry: 13 }, common));
    }

    function anchorPt(a, b) {
        var dx = b.x - a.x, dy = b.y - a.y, hw = a.w / 2, hh = a.h / 2;
        if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return { x: a.x, y: a.y };
        if (a.shape === 'diamond') {
            var dn = Math.abs(dx) / hw + Math.abs(dy) / hh;
            return { x: a.x + dx / dn, y: a.y + dy / dn };
        }
        if (a.shape === 'circle') {
            var ang = Math.atan2(dy, dx);
            return { x: a.x + Math.cos(ang) * hw, y: a.y + Math.sin(ang) * hh };
        }
        var sc = Math.min(hw / Math.max(0.001, Math.abs(dx)), hh / Math.max(0.001, Math.abs(dy)));
        return { x: a.x + dx * sc, y: a.y + dy * sc };
    }

    function computeEdgeGeom(e, a, b) {
        var p1 = anchorPt(a, b), p2 = anchorPt(b, a);
        var dx = p2.x - p1.x, dy = p2.y - p1.y;
        var mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
        if (e.style === 'straight') {
            return { d: 'M ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' L ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1), lx: mx, ly: my, p1: p1, p2: p2 };
        }
        if (e.style === 'step') {
            // Codo limpio en L (una sola esquina de 90°)
            var cornerX = Math.abs(dx) >= Math.abs(dy) ? p2.x : p1.x;
            var cornerY = Math.abs(dx) >= Math.abs(dy) ? p1.y : p2.y;
            return {
                d: 'M ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' L ' + cornerX.toFixed(1) + ' ' + cornerY.toFixed(1) + ' L ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1),
                lx: cornerX, ly: cornerY, p1: p1, p2: p2
            };
        }
        if (e.style === 'ortho') {
            if (Math.abs(dy) >= Math.abs(dx)) {
                return { d: 'M ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' L ' + p1.x.toFixed(1) + ' ' + my.toFixed(1) + ' L ' + p2.x.toFixed(1) + ' ' + my.toFixed(1) + ' L ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1), lx: mx, ly: my, p1: p1, p2: p2 };
            }
            return { d: 'M ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' L ' + mx.toFixed(1) + ' ' + p1.y.toFixed(1) + ' L ' + mx.toFixed(1) + ' ' + p2.y.toFixed(1) + ' L ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1), lx: mx, ly: my, p1: p1, p2: p2 };
        }
        if (e.style === 'arc') {
            // Arco parabólico elegante perpendicular a la cuerda (ideal para enlaces paralelos o retroalimentación)
            var dist = Math.max(1, Math.hypot(dx, dy));
            var bend = clamp(dist * 0.28, 36, 150);
            var nx = -dy / dist, ny = dx / dist;
            var qx = mx + nx * bend, qy = my + ny * bend;
            var lx = 0.25 * p1.x + 0.5 * qx + 0.25 * p2.x;
            var ly = 0.25 * p1.y + 0.5 * qy + 0.25 * p2.y;
            return { d: 'M ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' Q ' + qx.toFixed(1) + ' ' + qy.toFixed(1) + ' ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1), lx: lx, ly: ly, p1: p1, p2: p2 };
        }
        var h = Math.abs(dx) >= Math.abs(dy);
        var c1x = h ? (p1.x + dx * 0.5) : p1.x, c1y = h ? p1.y : (p1.y + dy * 0.5);
        var c2x = h ? (p2.x - dx * 0.5) : p2.x, c2y = h ? p2.y : (p2.y - dy * 0.5);
        return { d: 'M ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' C ' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ', ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ', ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1), lx: mx, ly: my, p1: p1, p2: p2 };
    }

    function ensureColorMarkers(hexColor) {
        if (!defsEl || !hexColor) return null;
        var safe = String(hexColor).replace(/[^a-zA-Z0-9]/g, '');
        if (!safe) return null;
        var endId = 'dgArrowEnd_' + safe;
        var startId = 'dgArrowStart_' + safe;
        if (!defsEl.querySelector('#' + endId)) {
            var m1 = svgElNew('marker', { id: endId, viewBox: '0 0 12 12', refX: 10, refY: 6, markerWidth: 8, markerHeight: 8, orient: 'auto' });
            m1.appendChild(svgElNew('path', { d: 'M 1 1 L 11 6 L 1 11 z', fill: hexColor }));
            defsEl.appendChild(m1);
        }
        if (!defsEl.querySelector('#' + startId)) {
            var m2 = svgElNew('marker', { id: startId, viewBox: '0 0 12 12', refX: 2, refY: 6, markerWidth: 8, markerHeight: 8, orient: 'auto' });
            m2.appendChild(svgElNew('path', { d: 'M 11 1 L 1 6 L 11 11 z', fill: hexColor }));
            defsEl.appendChild(m2);
        }
        return { end: 'url(#' + endId + ')', start: 'url(#' + startId + ')' };
    }

    function updateHeaderTitle() {
        if (titleBtnEl) titleBtnEl.textContent = docTitle;
    }

    function updateThemeUI() {
        var th = SHEET_THEMES[sheetTheme] || SHEET_THEMES.dots;
        if (stageEl) stageEl.style.background = th.bg;
        if (gridRectEl) {
            if (sheetTheme === 'dots') {
                gridRectEl.style.display = 'block';
                gridRectEl.setAttribute('fill', 'url(#dgDotsPat)');
            } else if (sheetTheme === 'grid' || sheetTheme === 'obsidian' || sheetTheme === 'blueprint') {
                gridRectEl.style.display = 'block';
                gridRectEl.setAttribute('fill', 'url(#dgGridPat)');
            } else {
                gridRectEl.style.display = 'none';
            }
        }
        var gp = document.getElementById('dgGridPath');
        var dp = document.getElementById('dgDotsCircle');
        if (gp) gp.setAttribute('stroke', th.grid);
        if (dp) dp.setAttribute('fill', th.dots);
        var me = document.getElementById('dgArrowEndPath'), ms = document.getElementById('dgArrowStartPath');
        if (me) me.setAttribute('fill', th.edge);
        if (ms) ms.setAttribute('fill', th.edge);

        if (themeBtnEl) { var s1 = themeBtnEl.querySelector('span'); if (s1) s1.textContent = th.label; }
        if (orientBtnEl) { var s2 = orientBtnEl.querySelector('span'); if (s2) s2.textContent = orientation === 'landscape' ? 'Horiz.' : 'Vert.'; }
        if (snapBtnEl) snapBtnEl.classList.toggle('active', snapToGrid);
        if (minimapWrapEl) minimapWrapEl.style.display = minimapVisible ? 'block' : 'none';
        if (minimapBtnEl) minimapBtnEl.classList.toggle('active', minimapVisible);
        updateHeaderTitle();
    }

    function updateViewportTransform() {
        if (!vpGroup) return;
        vpGroup.setAttribute('transform', 'translate(' + cam.x.toFixed(1) + ',' + cam.y.toFixed(1) + ') scale(' + cam.scale.toFixed(3) + ')');
        if (zoomLabelEl) zoomLabelEl.textContent = Math.round(cam.scale * 100) + '%';
        if (nodes.length >= 24) applyViewportCulling();
        if (!isInteracting) {
            if (selectedNodeIds.length) renderHandles();
            positionQuickFloat();
            renderMinimap();
        }
    }

    function renderNodeInto(container, n, forExport) {
        var cols = getNodeColors(n);
        var isSel = !forExport && isNodeSelected(n.id);
        var isSrc = !forExport && (n.id === connectSourceId);
        var strokeCol = isSrc ? '#22C55E' : (isSel ? '#F59E0B' : cols.stroke);
        var sw = (isSel || isSrc) ? Math.max(3.2, n.strokeW) : n.strokeW;

        var g = svgElNew('g', { 'data-node-id': n.id, class: 'dg-node-g', opacity: n.opacity });
        var shEl = buildShapeEl(n, cols.fill, strokeCol, sw);
        if (n.shadow) shEl.setAttribute('filter', 'url(#dgShadow)');
        g.appendChild(shEl);

        // Texto del nodo (en 'group' va en la cabecera superior)
        var fFam = FONTS[n.fontFamily] || FONTS.sans;
        if (n.shape === 'group') {
            var gt = svgElNew('text', {
                x: n.x - n.w / 2 + 16, y: n.y - n.h / 2 + 21,
                fill: cols.txt, 'font-size': 12.5, 'font-weight': '800', 'letter-spacing': '0.04em',
                'font-family': fFam, 'pointer-events': 'none'
            });
            gt.textContent = n.text;
            g.appendChild(gt);
        } else {
            var usableW = (n.shape === 'diamond' || n.shape === 'star') ? n.w * 0.66 : (n.shape === 'subprocess' ? n.w - 32 : n.w);
            var lines = wrapLines(n.text, usableW, n.fontSize, n.subtitle ? 3 : 4);
            var lh = n.fontSize * 1.22;
            var hasSub = !!(n.subtitle && n.subtitle.trim());
            var blockH = lines.length * lh + (hasSub ? 17 : 0);
            var topY = n.y - blockH / 2 + n.fontSize * 0.84;
            if (n.shape === 'cylinder') topY += 6;

            var anchor = n.align === 'left' ? 'start' : (n.align === 'right' ? 'end' : 'middle');
            var tx = n.align === 'left' ? (n.x - usableW / 2 + 12) : (n.align === 'right' ? (n.x + usableW / 2 - 12) : n.x);

            var tEl = svgElNew('text', {
                x: tx, y: topY, 'text-anchor': anchor, fill: cols.txt,
                'font-size': n.fontSize, 'font-weight': n.bold ? '800' : '600',
                'font-style': n.italic ? 'italic' : 'normal', 'font-family': fFam, 'pointer-events': 'none'
            });
            lines.forEach(function (ln, idx) {
                var ts = svgElNew('tspan', { x: tx, dy: idx === 0 ? 0 : lh });
                ts.textContent = ln;
                tEl.appendChild(ts);
            });
            g.appendChild(tEl);

            if (hasSub) {
                var subEl = svgElNew('text', {
                    x: tx, y: topY + lines.length * lh + 2,
                    'text-anchor': anchor, fill: cols.subTxt,
                    'font-size': Math.max(10, n.fontSize - 3), 'font-weight': '500',
                    'font-family': fFam, 'pointer-events': 'none'
                });
                var subStr = n.subtitle.length > 34 ? n.subtitle.slice(0, 33) + '…' : n.subtitle;
                subEl.textContent = subStr;
                g.appendChild(subEl);
            }
        }

        // Badge de estado/prioridad en esquina superior derecha
        if (n.badge) {
            var b = getBadge(n.badge);
            if (b && b.text) {
                var bw = Math.max(26, b.text.length * 6.8 + 14);
                var bx = n.x + n.w / 2 - bw - 6;
                var by = n.y - n.h / 2 - 10;
                g.appendChild(svgElNew('rect', { x: bx, y: by, width: bw, height: 20, rx: 10, fill: b.bg, stroke: '#FFFFFF', 'stroke-width': 1.5, 'pointer-events': 'none' }));
                var bt = svgElNew('text', { x: bx + bw / 2, y: by + 13.5, 'text-anchor': 'middle', fill: b.fg, 'font-size': 9.5, 'font-weight': '800', 'font-family': 'sans-serif', 'pointer-events': 'none' });
                bt.textContent = b.text;
                g.appendChild(bt);
            }
        }

        // Candado sutil si está bloqueado
        if (n.locked && !forExport) {
            var lx = n.x - n.w / 2 + 12, ly = n.y - n.h / 2 - 6;
            g.appendChild(svgElNew('circle', { cx: lx, cy: ly, r: 9, fill: '#0F172A', stroke: '#F59E0B', 'stroke-width': 1.5, 'pointer-events': 'none' }));
            var lt = svgElNew('text', { x: lx, y: ly + 3.5, 'text-anchor': 'middle', fill: '#FDE047', 'font-size': 9, 'font-weight': '800', 'pointer-events': 'none' });
            lt.textContent = 'L';
            g.appendChild(lt);
        }

        container.appendChild(g);
        return g;
    }

    function buildEdgeEl(e, th) {
        var a = getNode(e.from), b = getNode(e.to);
        if (!a || !b) return null;
        var geom = computeEdgeGeom(e, a, b);
        var isSel = e.id === selectedEdgeId;
        var col = isSel ? '#F59E0B' : (e.color || th.edge);
        var g = svgElNew('g', { 'data-edge-id': e.id, class: 'dg-edge-g' });
        var hitPath = svgElNew('path', { d: geom.d, fill: 'none', stroke: 'transparent', 'stroke-width': 24, class: 'dg-edge-hit' });
        g.appendChild(hitPath);

        var customMk = (!isSel && e.color) ? ensureColorMarkers(e.color) : null;
        var mkEnd = isSel ? 'url(#dgArrowSel)' : (customMk ? customMk.end : 'url(#dgArrowEnd)');
        var mkStart = isSel ? 'url(#dgArrowStartSel)' : (customMk ? customMk.start : 'url(#dgArrowStart)');

        var pA = { d: geom.d, fill: 'none', stroke: col, 'stroke-width': isSel ? Math.max(3.6, e.strokeW + 1) : e.strokeW, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
        if (e.lineStyle === 'dashed') pA['stroke-dasharray'] = '9 6';
        else if (e.lineStyle === 'dotted') pA['stroke-dasharray'] = '3 6';
        if (e.arrow === 'end' || e.arrow === 'both' || e.arrow === 'dot' || e.arrow === 'diamond') {
            pA['marker-end'] = mkEnd;
        }
        if (e.arrow === 'both') pA['marker-start'] = mkStart;
        var visPath = svgElNew('path', pA);
        g.appendChild(visPath);

        var dotEl = null, diamondEl = null, lblRect = null, lblText = null, lw = 0;
        if (e.arrow === 'dot') {
            dotEl = svgElNew('circle', { cx: geom.p1.x, cy: geom.p1.y, r: 4.8, fill: col, 'pointer-events': 'none' });
            g.appendChild(dotEl);
        } else if (e.arrow === 'diamond') {
            var dR = 6.5, px = geom.p1.x, py = geom.p1.y;
            diamondEl = svgElNew('polygon', {
                points: px + ',' + (py - dR) + ' ' + (px + dR) + ',' + py + ' ' + px + ',' + (py + dR) + ' ' + (px - dR) + ',' + py,
                fill: col, stroke: th.bg, 'stroke-width': 1.2, 'pointer-events': 'none'
            });
            g.appendChild(diamondEl);
        }
        if (e.label) {
            lw = Math.max(40, e.label.length * 7.8 + 18);
            lblRect = svgElNew('rect', { x: geom.lx - lw / 2, y: geom.ly - 13, width: lw, height: 26, rx: 13, fill: th.labelBg, stroke: col, 'stroke-width': 1.6 });
            g.appendChild(lblRect);
            lblText = svgElNew('text', { x: geom.lx, y: geom.ly + 4.2, 'text-anchor': 'middle', fill: th.labelText, 'font-size': 12, 'font-weight': '700', 'font-family': 'sans-serif' });
            lblText.textContent = e.label;
            g.appendChild(lblText);
        }
        edgeDomCache[e.id] = {
            g: g, hitPath: hitPath, visPath: visPath,
            dotEl: dotEl, diamondEl: diamondEl,
            lblRect: lblRect, lblText: lblText, lblW: lw
        };
        return g;
    }

    function refreshNodeInPlace(n) {
        if (!n) return;
        var container = n.shape === 'group' ? groupsLayer : nodesGroup;
        if (!container) return;
        var old = nodeDomCache[n.id] || container.querySelector('[data-node-id="' + n.id + '"]');
        var tmp = document.createDocumentFragment();
        var fresh = renderNodeInto(tmp, n, false);
        if (old && old.parentNode) old.parentNode.replaceChild(fresh, old);
        else container.appendChild(fresh);
        nodeDomCache[n.id] = fresh;
    }

    function refreshAffectedEdges(idMap) {
        if (!edgesGroup || !edges.length) return;
        var th = SHEET_THEMES[sheetTheme] || SHEET_THEMES.dots;

        // Recolectar conectores afectados
        var affected = [];
        for (var i = 0; i < edges.length; i++) {
            var e = edges[i];
            if (idMap && !idMap[e.from] && !idMap[e.to]) continue;
            affected.push(e);
        }
        if (!affected.length) return;

        // Motor Rust WASM + mutación SVG IN-PLACE (cero createElementNS / cero replaceChild durante drag/resize)
        if (hasRust() && typeof window.EEnigmaTurbo.computeDiagramEdgesBatch === 'function') {
            var nc = nodes.length;
            if (dgNodesFlat5.length < nc * 5) dgNodesFlat5 = new Float32Array(Math.max(nc * 5, dgNodesFlat5.length * 2));
            dgNodeIdxMap = {};
            for (var ni = 0; ni < nc; ni++) {
                var nd = nodes[ni];
                dgNodeIdxMap[nd.id] = ni;
                var no = ni * 5;
                dgNodesFlat5[no] = nd.x;
                dgNodesFlat5[no + 1] = nd.y;
                dgNodesFlat5[no + 2] = nd.w;
                dgNodesFlat5[no + 3] = nd.h;
                dgNodesFlat5[no + 4] = shapeToCode(nd.shape);
            }
            var ec = affected.length;
            if (dgEdgesFlat3.length < ec * 3) dgEdgesFlat3 = new Uint32Array(Math.max(ec * 3, dgEdgesFlat3.length * 2));
            var validEdges = [];
            for (var ei = 0; ei < ec; ei++) {
                var ae = affected[ei];
                var fi = dgNodeIdxMap[ae.from], ti = dgNodeIdxMap[ae.to];
                if (fi === undefined || ti === undefined) continue;
                var eo = validEdges.length * 3;
                dgEdgesFlat3[eo] = fi;
                dgEdgesFlat3[eo + 1] = ti;
                dgEdgesFlat3[eo + 2] = edgeStyleToCode(ae.style);
                validEdges.push(ae);
            }
            if (validEdges.length > 0) {
                var batch = window.EEnigmaTurbo.computeDiagramEdgesBatch(
                    dgNodesFlat5.subarray(0, nc * 5), nc,
                    dgEdgesFlat3.subarray(0, validEdges.length * 3), validEdges.length
                );
                if (batch) {
                    for (var bi = 0; bi < validEdges.length; bi++) {
                        var oo = bi * 12;
                        if (batch[oo + 11] < 0.5) continue;
                        var ve = validEdges[bi];
                        var ref = edgeDomCache[ve.id];
                        if (ref && ref.visPath && ref.visPath.parentNode) {
                            var dStr = formatEdgePathFromBatch(ve.style, batch, oo);
                            ref.hitPath.setAttribute('d', dStr);
                            ref.visPath.setAttribute('d', dStr);
                            var p1x = batch[oo], p1y = batch[oo + 1];
                            if (ref.dotEl) {
                                ref.dotEl.setAttribute('cx', p1x);
                                ref.dotEl.setAttribute('cy', p1y);
                            }
                            if (ref.diamondEl) {
                                var dR = 6.5;
                                ref.diamondEl.setAttribute('points',
                                    p1x + ',' + (p1y - dR) + ' ' + (p1x + dR) + ',' + p1y + ' ' + p1x + ',' + (p1y + dR) + ' ' + (p1x - dR) + ',' + p1y);
                            }
                            if (ref.lblRect && ref.lblText) {
                                var lx = batch[oo + 8], ly = batch[oo + 9];
                                ref.lblRect.setAttribute('x', lx - ref.lblW / 2);
                                ref.lblRect.setAttribute('y', ly - 13);
                                ref.lblText.setAttribute('x', lx);
                                ref.lblText.setAttribute('y', ly + 4.2);
                            }
                        } else {
                            var old0 = edgesGroup.querySelector('[data-edge-id="' + ve.id + '"]');
                            var fresh0 = buildEdgeEl(ve, th);
                            if (fresh0) {
                                if (old0 && old0.parentNode) old0.parentNode.replaceChild(fresh0, old0);
                                else edgesGroup.appendChild(fresh0);
                            }
                        }
                    }
                    return;
                }
            }
        }

        // Fallback JS in-place
        for (var fi2 = 0; fi2 < affected.length; fi2++) {
            var ef = affected[fi2];
            var ref2 = edgeDomCache[ef.id];
            var aN = getNode(ef.from), bN = getNode(ef.to);
            if (ref2 && ref2.visPath && ref2.visPath.parentNode && aN && bN) {
                var gm = computeEdgeGeom(ef, aN, bN);
                ref2.hitPath.setAttribute('d', gm.d);
                ref2.visPath.setAttribute('d', gm.d);
                if (ref2.dotEl) { ref2.dotEl.setAttribute('cx', gm.p1.x); ref2.dotEl.setAttribute('cy', gm.p1.y); }
                if (ref2.diamondEl) {
                    var dr2 = 6.5;
                    ref2.diamondEl.setAttribute('points',
                        gm.p1.x + ',' + (gm.p1.y - dr2) + ' ' + (gm.p1.x + dr2) + ',' + gm.p1.y + ' ' + gm.p1.x + ',' + (gm.p1.y + dr2) + ' ' + (gm.p1.x - dr2) + ',' + gm.p1.y);
                }
                if (ref2.lblRect && ref2.lblText) {
                    ref2.lblRect.setAttribute('x', gm.lx - ref2.lblW / 2);
                    ref2.lblRect.setAttribute('y', gm.ly - 13);
                    ref2.lblText.setAttribute('x', gm.lx);
                    ref2.lblText.setAttribute('y', gm.ly + 4.2);
                }
            } else {
                var old = edgesGroup.querySelector('[data-edge-id="' + ef.id + '"]');
                var fresh = buildEdgeEl(ef, th);
                if (!fresh) continue;
                if (old && old.parentNode) old.parentNode.replaceChild(fresh, old);
                else edgesGroup.appendChild(fresh);
            }
        }
    }

    function renderGuidesOnly() {
        if (!guidesGroup) return;
        guidesGroup.innerHTML = '';
        var sw = clamp(1.4 / Math.max(0.25, cam.scale), 0.7, 3.2);
        var dash = (5 / Math.max(0.25, cam.scale)).toFixed(1) + ' ' + (4 / Math.max(0.25, cam.scale)).toFixed(1);
        activeGuides.forEach(function (gd) {
            if (gd.type === 'v') {
                guidesGroup.appendChild(svgElNew('line', { x1: gd.pos, y1: -5000, x2: gd.pos, y2: 5000, stroke: '#38BDF8', 'stroke-width': sw, 'stroke-dasharray': dash, 'pointer-events': 'none' }));
            } else {
                guidesGroup.appendChild(svgElNew('line', { x1: -5000, y1: gd.pos, x2: 5000, y2: gd.pos, stroke: '#38BDF8', 'stroke-width': sw, 'stroke-dasharray': dash, 'pointer-events': 'none' }));
            }
        });
    }

    function renderMarqueeOnly() {
        if (!marqueeLayer) return;
        marqueeLayer.innerHTML = '';
        if (!marqueeRect) return;
        var x = Math.min(marqueeRect.x0, marqueeRect.x1);
        var y = Math.min(marqueeRect.y0, marqueeRect.y1);
        var w = Math.abs(marqueeRect.x1 - marqueeRect.x0);
        var h = Math.abs(marqueeRect.y1 - marqueeRect.y0);
        var sw = clamp(1.8 / Math.max(0.25, cam.scale), 0.8, 4);
        marqueeLayer.appendChild(svgElNew('rect', {
            x: x, y: y, width: w, height: h, rx: 6 / Math.max(0.3, cam.scale),
            fill: 'rgba(56, 189, 248, 0.16)', stroke: '#38BDF8',
            'stroke-width': sw, 'stroke-dasharray': (6 / cam.scale).toFixed(1) + ' ' + (4 / cam.scale).toFixed(1),
            'pointer-events': 'none'
        }));
    }

    function getActiveSelectionCornerPositions() {
        if (connectSourceId || !selectedNodeIds.length) return null;
        var selList = getSelectedNodes();
        if (!selList.length) return null;
        var unlocked = selList.filter(function (n) { return !n.locked; });
        if (!unlocked.length) return null;
        var inv = 1 / Math.max(0.25, cam.scale);
        var pad = clamp(6 * inv, 4, 14);
        var x0, y0, x1, y1;
        if (selList.length === 1) {
            var sel = selList[0];
            x0 = sel.x - sel.w / 2 - pad; y0 = sel.y - sel.h / 2 - pad;
            x1 = sel.x + sel.w / 2 + pad; y1 = sel.y + sel.h / 2 + pad;
        } else {
            var bb = getSelectionBounds(selList);
            if (!bb) return null;
            x0 = bb.minX - pad * 1.4; y0 = bb.minY - pad * 1.4;
            x1 = bb.maxX + pad * 1.4; y1 = bb.maxY + pad * 1.4;
        }
        return {
            x0: x0, y0: y0, x1: x1, y1: y1,
            corners: [
                { k: 'nw', x: x0, y: y0 },
                { k: 'ne', x: x1, y: y0 },
                { k: 'sw', x: x0, y: y1 },
                { k: 'se', x: x1, y: y1 }
            ]
        };
    }

    function hitTestCornerHandle(cx, cy) {
        var box = getActiveSelectionCornerPositions();
        if (!box || !stageEl) return null;
        var r = stageEl.getBoundingClientRect();
        var bestK = null, bestD = 34; // 34px radio en pantalla = 68px zona táctil cómoda
        for (var i = 0; i < box.corners.length; i++) {
            var c = box.corners[i];
            var sx = r.left + cam.x + c.x * cam.scale;
            var sy = r.top + cam.y + c.y * cam.scale;
            var d = Math.hypot(cx - sx, cy - sy);
            if (d <= bestD) { bestD = d; bestK = c.k; }
        }
        return bestK;
    }

    function updateHandlesInPlace() {
        if (!activeHandleRefs) { renderHandles(); return; }
        var box = getActiveSelectionCornerPositions();
        if (!box) return;
        var inv = 1 / Math.max(0.25, cam.scale);
        if (activeHandleRefs.frameRect) {
            activeHandleRefs.frameRect.setAttribute('x', box.x0);
            activeHandleRefs.frameRect.setAttribute('y', box.y0);
            activeHandleRefs.frameRect.setAttribute('width', Math.max(1, box.x1 - box.x0));
            activeHandleRefs.frameRect.setAttribute('height', Math.max(1, box.y1 - box.y0));
        }
        for (var i = 0; i < box.corners.length; i++) {
            var c = box.corners[i];
            var grp = activeHandleRefs.corners[c.k];
            if (!grp) continue;
            for (var j = 0; j < grp.length; j++) {
                grp[j].setAttribute('cx', c.x);
                grp[j].setAttribute('cy', c.y);
            }
        }
        if (activeHandleRefs.itemRects && activeHandleRefs.itemRects.length) {
            for (var k = 0; k < activeHandleRefs.itemRects.length; k++) {
                var ir = activeHandleRefs.itemRects[k];
                var nd = ir.node;
                ir.rect.setAttribute('x', nd.x - nd.w / 2 - 3 * inv);
                ir.rect.setAttribute('y', nd.y - nd.h / 2 - 3 * inv);
                ir.rect.setAttribute('width', nd.w + 6 * inv);
                ir.rect.setAttribute('height', nd.h + 6 * inv);
            }
        }
    }

    function renderHandles() {
        if (!handlesGroup) return;
        handlesGroup.innerHTML = '';
        handlesGroup.removeAttribute('transform');
        activeHandleRefs = null;
        if (connectSourceId || !selectedNodeIds.length) return;

        var selList = getSelectedNodes();
        if (!selList.length) return;
        var inv = 1 / Math.max(0.25, cam.scale);
        var pad = clamp(6 * inv, 4, 14);
        var dash = (5.5 * inv).toFixed(1) + ' ' + (4 * inv).toFixed(1);
        var frameW = clamp(1.8 * inv, 1.1, 3.6);
        var visR = clamp(9 * inv, 6, 17);
        var hitR = clamp(28 * inv, 20, 62);
        var ringW = clamp(2.4 * inv, 1.4, 4.5);

        var refs = { frameRect: null, corners: {}, itemRects: [] };

        function appendCornerHandles(x0, y0, x1, y1) {
            [{ k: 'nw', x: x0, y: y0 }, { k: 'ne', x: x1, y: y0 }, { k: 'sw', x: x0, y: y1 }, { k: 'se', x: x1, y: y1 }].forEach(function (c) {
                var hg = svgElNew('g', { 'data-handle': c.k, class: 'dg-corner-handle' });
                var cHit = svgElNew('circle', { cx: c.x, cy: c.y, r: hitR, fill: 'transparent', 'pointer-events': 'all' });
                var cVis = svgElNew('circle', { cx: c.x, cy: c.y, r: visR, fill: '#FDE047', stroke: '#0B0F17', 'stroke-width': ringW, 'pointer-events': 'none' });
                var cDot = svgElNew('circle', { cx: c.x, cy: c.y, r: visR * 0.34, fill: '#FFFFFF', 'pointer-events': 'none' });
                hg.appendChild(cHit);
                hg.appendChild(cVis);
                hg.appendChild(cDot);
                handlesGroup.appendChild(hg);
                refs.corners[c.k] = [cHit, cVis, cDot];
            });
        }

        if (selList.length === 1) {
            var sel = selList[0];
            if (sel.locked) return;
            var x0 = sel.x - sel.w / 2 - pad, y0 = sel.y - sel.h / 2 - pad;
            var x1 = sel.x + sel.w / 2 + pad, y1 = sel.y + sel.h / 2 + pad;
            refs.frameRect = svgElNew('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, rx: 10, fill: 'none', stroke: '#F59E0B', 'stroke-width': frameW, 'stroke-dasharray': dash, 'pointer-events': 'none' });
            handlesGroup.appendChild(refs.frameRect);
            appendCornerHandles(x0, y0, x1, y1);
        } else {
            selList.forEach(function (n) {
                var rEl = svgElNew('rect', {
                    x: n.x - n.w / 2 - 3 * inv, y: n.y - n.h / 2 - 3 * inv,
                    width: n.w + 6 * inv, height: n.h + 6 * inv, rx: 8,
                    fill: 'rgba(56, 189, 248, 0.06)', stroke: '#38BDF8',
                    'stroke-width': clamp(1.4 * inv, 0.9, 2.8), 'pointer-events': 'none'
                });
                handlesGroup.appendChild(rEl);
                refs.itemRects.push({ node: n, rect: rEl });
            });
            var bb = getSelectionBounds(selList);
            if (!bb) return;
            var gx0 = bb.minX - pad * 1.4, gy0 = bb.minY - pad * 1.4;
            var gx1 = bb.maxX + pad * 1.4, gy1 = bb.maxY + pad * 1.4;
            refs.frameRect = svgElNew('rect', {
                x: gx0, y: gy0, width: gx1 - gx0, height: gy1 - gy0, rx: 12,
                fill: 'rgba(245, 158, 11, 0.045)', stroke: '#F59E0B',
                'stroke-width': frameW * 1.15, 'stroke-dasharray': dash,
                class: 'dg-group-hit', 'data-group-box': '1'
            });
            handlesGroup.appendChild(refs.frameRect);
            var anyUnlocked = selList.some(function (n) { return !n.locked; });
            if (anyUnlocked) appendCornerHandles(gx0, gy0, gx1, gy1);
        }
        activeHandleRefs = refs;
    }

    function showSizeBadge(text, wx, wy) {
        if (!sizeBadgeEl || !stageEl) return;
        var r = stageEl.getBoundingClientRect();
        var sx = clamp(cam.x + wx * cam.scale, 64, Math.max(64, r.width - 64));
        var sy = clamp(cam.y + wy * cam.scale - 14, 34, Math.max(34, r.height - 20));
        sizeBadgeEl.textContent = text;
        sizeBadgeEl.style.left = sx.toFixed(0) + 'px';
        sizeBadgeEl.style.top = sy.toFixed(0) + 'px';
        sizeBadgeEl.style.display = 'block';
    }
    function hideSizeBadge() {
        if (sizeBadgeEl) sizeBadgeEl.style.display = 'none';
    }

    function renderAll() {
        if (!groupsLayer || !edgesGroup || !nodesGroup || !handlesGroup) return;
        ensurePaletteGradients();
        var th = SHEET_THEMES[sheetTheme] || SHEET_THEMES.dots;
        groupsLayer.innerHTML = '';
        edgesGroup.innerHTML = '';
        nodesGroup.innerHTML = '';
        edgeDomCache = {};
        nodeDomCache = {};

        // 1. Contenedores / Grupos al fondo
        var grpFrag = document.createDocumentFragment();
        var ndFrag = document.createDocumentFragment();
        var edFrag = document.createDocumentFragment();

        for (var gi = 0; gi < nodes.length; gi++) {
            var gn = nodes[gi];
            if (gn.shape === 'group') {
                nodeDomCache[gn.id] = renderNodeInto(grpFrag, gn, false);
            }
        }
        groupsLayer.appendChild(grpFrag);

        // 2. Conectores
        for (var ei = 0; ei < edges.length; ei++) {
            var el = buildEdgeEl(edges[ei], th);
            if (el) edFrag.appendChild(el);
        }
        edgesGroup.appendChild(edFrag);

        // 3. Nodos regulares encima
        for (var ni = 0; ni < nodes.length; ni++) {
            var nn = nodes[ni];
            if (nn.shape !== 'group') {
                nodeDomCache[nn.id] = renderNodeInto(ndFrag, nn, false);
            }
        }
        nodesGroup.appendChild(ndFrag);

        // 4. Guías inteligentes láser de alineación
        renderGuidesOnly();

        // 5. Marco + 4 esquinas de redimensión (individual o en conjunto)
        renderHandles();

        // 6. Marco de selección múltiple (marquee)
        renderMarqueeOnly();

        if (statusBadgeEl) {
            statusBadgeEl.textContent = selectedNodeIds.length > 1
                ? (selectedNodeIds.length + ' selec. · ' + nodes.length + ' nodos')
                : (nodes.length + ' nodos · ' + edges.length + ' enlaces');
        }
        if (connectHintEl) connectHintEl.style.display = connectSourceId ? 'flex' : 'none';
        updateMultiBarUI();
        updateViewportTransform();
    }

    /* ── Menú Rápido Flotante justo encima del nodo o conjunto seleccionado ── */
    function positionQuickFloat() {
        if (!quickFloatEl || !stageEl) return;
        if (isInteracting || connectSourceId || !selectedNodeIds.length) {
            quickFloatEl.style.display = 'none';
            return;
        }
        var selList = getSelectedNodes();
        var bb = getSelectionBounds(selList);
        if (!bb) { quickFloatEl.style.display = 'none'; return; }

        var isMulti = selList.length > 1;
        quickFloatEl.querySelectorAll('[data-qf-scope="single"]').forEach(function (b) { b.style.display = isMulti ? 'none' : 'inline-flex'; });
        quickFloatEl.querySelectorAll('[data-qf-scope="multi"]').forEach(function (b) { b.style.display = isMulti ? 'inline-flex' : 'none'; });

        var r = stageEl.getBoundingClientRect();
        var sx = cam.x + bb.cx * cam.scale;
        var sy = cam.y + bb.minY * cam.scale - 50;
        sx = clamp(sx, 128, Math.max(128, r.width - 128));
        sy = clamp(sy, 12, Math.max(12, r.height - 64));
        quickFloatEl.style.display = 'flex';
        quickFloatEl.style.left = sx.toFixed(0) + 'px';
        quickFloatEl.style.top = sy.toFixed(0) + 'px';
    }

    /* ── Minimapa Interactivo en Vivo (bounds acelerados por Blood WASM) ── */
    function renderMinimap() {
        if (!minimapVisible || !minimapSvgEl || !stageEl || !nodes.length) return;
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        var bf = (hasBlood() && typeof window.EEnigmaBlood.diagramBoundsFit === 'function')
            ? window.EEnigmaBlood.diagramBoundsFit(nodes, 300, 200, 120, 0.1, 2.0) : null;
        if (bf) {
            minX = bf.minX; minY = bf.minY; maxX = bf.maxX; maxY = bf.maxY;
        } else {
            nodes.forEach(function (n) {
                minX = Math.min(minX, n.x - n.w / 2); maxX = Math.max(maxX, n.x + n.w / 2);
                minY = Math.min(minY, n.y - n.h / 2); maxY = Math.max(maxY, n.y + n.h / 2);
            });
        }
        var pad = 120;
        minX -= pad; minY -= pad; maxX += pad; maxY += pad;
        var bw = Math.max(300, maxX - minX), bh = Math.max(200, maxY - minY);
        minimapSvgEl.setAttribute('viewBox', minX.toFixed(0) + ' ' + minY.toFixed(0) + ' ' + bw.toFixed(0) + ' ' + bh.toFixed(0));

        var html = '';
        edges.forEach(function (e) {
            var a = getNode(e.from), b = getNode(e.to);
            if (a && b) html += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="#64748B" stroke-width="10"/>';
        });
        nodes.forEach(function (n) {
            var pal = getPal(n.color);
            var col = isNodeSelected(n.id) ? '#FDE047' : pal.solid;
            html += '<rect x="' + (n.x - n.w / 2) + '" y="' + (n.y - n.h / 2) + '" width="' + n.w + '" height="' + n.h + '" rx="16" fill="' + col + '" opacity="' + (n.shape === 'group' ? '0.3' : '0.92') + '"/>';
        });
        // Rectángulo de cámara actual
        var r = cachedStageRect || stageEl.getBoundingClientRect();
        if (r.width > 10 && r.height > 10) {
            var vx = -cam.x / cam.scale, vy = -cam.y / cam.scale, vw = r.width / cam.scale, vh = r.height / cam.scale;
            html += '<rect x="' + vx.toFixed(0) + '" y="' + vy.toFixed(0) + '" width="' + vw.toFixed(0) + '" height="' + vh.toFixed(0) + '" fill="rgba(245,158,11,0.12)" stroke="#F59E0B" stroke-width="16"/>';
        }
        minimapSvgEl.innerHTML = html;
    }

    function fitToView() {
        if (!stageEl || !nodes.length) return;
        var rect = stageEl.getBoundingClientRect();
        if (rect.width < 20 || rect.height < 20) return;
        cachedStageRect = rect;
        // Motor Blood WASM: cálculo de límites + encuadre óptimo de cámara en 1 pasada
        if (hasBlood() && typeof window.EEnigmaBlood.diagramBoundsFit === 'function') {
            var fit = window.EEnigmaBlood.diagramBoundsFit(nodes, rect.width, rect.height, 72, 0.30, 1.45);
            if (fit && isFinite(fit.scale)) {
                cam.scale = fit.scale;
                cam.x = fit.camX;
                cam.y = fit.camY;
                updateViewportTransform();
                return;
            }
        }
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        nodes.forEach(function (n) {
            minX = Math.min(minX, n.x - n.w / 2); maxX = Math.max(maxX, n.x + n.w / 2);
            minY = Math.min(minY, n.y - n.h / 2); maxY = Math.max(maxY, n.y + n.h / 2);
        });
        var pad = 72;
        var bw = Math.max(160, (maxX - minX) + pad * 2);
        var bh = Math.max(160, (maxY - minY) + pad * 2);
        var sc = clamp(Math.min(rect.width / bw, (rect.height - 46) / bh), 0.30, 1.45);
        cam.scale = sc;
        cam.x = rect.width / 2 - ((minX + maxX) / 2) * sc;
        cam.y = rect.height / 2 - ((minY + maxY) / 2) * sc;
        updateViewportTransform();
    }

    function screenToWorld(cx, cy) {
        var r = stageEl.getBoundingClientRect();
        return { x: (cx - r.left - cam.x) / cam.scale, y: (cy - r.top - cam.y) / cam.scale };
    }

    /* ── Acciones sobre Nodos y Capas ── */
    function addChildBranch() {
        var par = selectedNodeId ? getNode(selectedNodeId) : (nodes[0] || null);
        if (!par) {
            var rn = normalizeNode({ text: 'Tema Principal', shape: 'central', x: 0, y: 0, color: 'obsidian', finish: 'gradient' });
            nodes.push(rn); setSelection([rn.id]);
            pushHistory(); renderAll(); renderInspector(); fitToView(); return;
        }
        var dirX = par.x < -30 ? -1 : 1;
        var sibs = edges.filter(function (e) { return e.from === par.id; }).length;
        var offY = sibs === 0 ? 0 : ((sibs % 2 === 1 ? -1 : 1) * Math.ceil(sibs / 2) * 98);
        var isVert = orientation === 'portrait';
        var nx = isVert ? (par.x + offY * 1.35) : (par.x + dirX * (par.w / 2 + 162));
        var ny = isVert ? (par.y + par.h / 2 + 108) : (par.y + offY);
        var col = par.shape === 'central' ? PALETTE[sibs % (PALETTE.length - 2)].id : par.color;
        var ch = normalizeNode({
            text: 'Subtema ' + nodes.length,
            shape: isVert ? 'rect' : (par.shape === 'central' ? 'pill' : 'rect'),
            x: nx, y: ny, color: col,
            finish: par.shape === 'central' ? 'gradient' : 'soft'
        });
        nodes.push(ch);
        edges.push(normalizeEdge({ from: par.id, to: ch.id, style: isVert ? 'ortho' : 'curve', arrow: isVert ? 'end' : 'dot' }));
        // Motor Blood WASM: separación suave automática si la nueva rama roza un nodo existente
        if (hasBlood() && typeof window.EEnigmaBlood.separateDiagram === 'function') {
            var sepNonGroup = [par];
            for (var si = 0; si < nodes.length; si++) {
                var sn = nodes[si];
                if (sn.id !== par.id && sn.shape !== 'group' && !sn.locked) sepNonGroup.push(sn);
            }
            if (sepNonGroup.length >= 2) {
                window.EEnigmaBlood.separateDiagram(sepNonGroup, 20, 4);
                ch.x = snap(ch.x); ch.y = snap(ch.y);
            }
        }
        setSelection([ch.id]); selectedEdgeId = null;
        pushHistory(); renderAll(); renderInspector(); playFx('stamp'); vib(12);
    }

    function addStandaloneNode(shapeId) {
        var r = stageEl.getBoundingClientRect();
        var c = screenToWorld(r.left + r.width / 2, r.top + r.height / 2);
        var j = ((nodes.length % 5) - 2) * 24;
        var defaults = {
            diamond: ['¿Decisión?', 'gold', 'soft'],
            pill: ['Inicio / Fin', 'emerald', 'gradient'],
            cylinder: ['Base de Datos', 'violet', 'soft'],
            document: ['Documento', 'amber', 'soft'],
            cloud: ['Idea / Nube', 'cyan', 'soft'],
            star: ['Hito Clave', 'gold', 'gradient'],
            group: ['ÁREA / MÓDULO', 'navy', 'soft'],
            note: ['Nota rápida', 'amber', 'soft'],
            central: ['Tema Central', 'obsidian', 'gradient']
        };
        var d = defaults[shapeId] || ['Nuevo Proceso', 'navy', 'soft'];
        var n = normalizeNode({ text: d[0], shape: shapeId || 'rect', x: c.x + j, y: c.y + j, color: d[1], finish: d[2] });
        nodes.push(n);
        setSelection([n.id]); selectedEdgeId = null;
        pushHistory(); renderAll(); renderInspector(); setInspectorOpen(true); playFx('stamp'); vib(12);
    }

    function duplicateSelected() {
        var list = getSelectedNodes();
        if (!list.length) return;
        var idMap = {};
        var newIds = [];
        list.forEach(function (n) {
            var cp = normalizeNode(Object.assign({}, n, { id: newId('n'), x: n.x + 40, y: n.y + 40, locked: false }));
            idMap[n.id] = cp.id;
            nodes.push(cp);
            newIds.push(cp.id);
        });
        // Si se duplica un conjunto, también clona las conexiones internas entre ellos
        if (list.length > 1) {
            var newEdges = [];
            edges.forEach(function (e) {
                if (idMap[e.from] && idMap[e.to]) {
                    newEdges.push(normalizeEdge(Object.assign({}, e, { id: newId('e'), from: idMap[e.from], to: idMap[e.to] })));
                }
            });
            newEdges.forEach(function (ne) { edges.push(ne); });
        }
        setSelection(newIds);
        pushHistory(); renderAll(); renderInspector(); playFx('stamp');
        if (newIds.length > 1) toast(newIds.length + ' objetos duplicados en conjunto', 'success');
    }

    function deleteSelection() {
        if (selectedNodeIds.length) {
            var delMap = {};
            selectedNodeIds.forEach(function (id) { delMap[id] = true; });
            nodes = nodes.filter(function (n) { return !delMap[n.id]; });
            edges = edges.filter(function (e) { return !delMap[e.from] && !delMap[e.to]; });
            setSelection([]); connectSourceId = null;
            pushHistory(); renderAll(); renderInspector(); playFx('delete'); vib(14);
        } else if (selectedEdgeId) {
            var eid = selectedEdgeId;
            edges = edges.filter(function (e) { return e.id !== eid; });
            selectedEdgeId = null;
            pushHistory(); renderAll(); renderInspector(); playFx('delete'); vib(14);
        }
    }

    function reorderNodeLayer(toFront) {
        if (!selectedNodeIds.length) return;
        var selMap = {};
        selectedNodeIds.forEach(function (id) { selMap[id] = true; });
        var picked = nodes.filter(function (n) { return !!selMap[n.id]; });
        var rest = nodes.filter(function (n) { return !selMap[n.id]; });
        nodes = toFront ? rest.concat(picked) : picked.concat(rest);
        pushHistory(); renderAll(); playFx('tap');
    }

    function alignSelectedNodes(mode) {
        var list = getSelectedNodes().filter(function (n) { return !n.locked; });
        if (list.length < 2) { toast('Selecciona al menos 2 objetos desbloqueados', 'info'); return; }
        var bb = getSelectionBounds(list);
        if (mode === 'left') list.forEach(function (n) { n.x = bb.minX + n.w / 2; });
        else if (mode === 'centerX') list.forEach(function (n) { n.x = bb.cx; });
        else if (mode === 'right') list.forEach(function (n) { n.x = bb.maxX - n.w / 2; });
        else if (mode === 'top') list.forEach(function (n) { n.y = bb.minY + n.h / 2; });
        else if (mode === 'centerY') list.forEach(function (n) { n.y = bb.cy; });
        else if (mode === 'bottom') list.forEach(function (n) { n.y = bb.maxY - n.h / 2; });
        else if (mode === 'distH' && list.length >= 3) {
            var sH = list.slice().sort(function (a, b) { return a.x - b.x; });
            var firstX = sH[0].x, lastX = sH[sH.length - 1].x;
            var stepH = (lastX - firstX) / (sH.length - 1);
            sH.forEach(function (n, i) { n.x = firstX + stepH * i; });
        } else if (mode === 'distV' && list.length >= 3) {
            var sV = list.slice().sort(function (a, b) { return a.y - b.y; });
            var firstY = sV[0].y, lastY = sV[sV.length - 1].y;
            var stepV = (lastY - firstY) / (sV.length - 1);
            sV.forEach(function (n, i) { n.y = firstY + stepV * i; });
        } else if (mode === 'sameSize') {
            var ref = getNode(selectedNodeId) || list[0];
            list.forEach(function (n) { n.w = ref.w; n.h = ref.h; });
        }
        pushHistory(); renderAll(); renderInspector(); playFx('xp');
    }

    function openAlignGroupModal() {
        var a = api(); if (!a || !a.openToolModal) return;
        if (selectedNodeIds.length < 2) { toast('Selecciona 2 o más objetos primero', 'info'); return; }
        var html =
            '<div class="dg-align-grid">' +
                '<button type="button" class="dg-align-btn" data-alg="left">⇤ Alinear izquierda</button>' +
                '<button type="button" class="dg-align-btn" data-alg="right">⇥ Alinear derecha</button>' +
                '<button type="button" class="dg-align-btn" data-alg="centerX">⇹ Centrar horizontal</button>' +
                '<button type="button" class="dg-align-btn" data-alg="centerY">⇳ Centrar vertical</button>' +
                '<button type="button" class="dg-align-btn" data-alg="top">⤒ Alinear arriba</button>' +
                '<button type="button" class="dg-align-btn" data-alg="bottom">⤓ Alinear abajo</button>' +
                '<button type="button" class="dg-align-btn" data-alg="distH">⫼ Distribuir horiz.</button>' +
                '<button type="button" class="dg-align-btn" data-alg="distV">☰ Distribuir vert.</button>' +
                '<button type="button" class="dg-align-btn" data-alg="sameSize" style="grid-column:1 / -1;">⊞ Igualar tamaño de todos</button>' +
            '</div>';
        a.openToolModal('Alinear y distribuir (' + selectedNodeIds.length + ' objetos)', html, [
            { label: 'Cerrar', class: 'btn-secondary', action: 'close', handler: a.closeToolModal }
        ]);
        setTimeout(function () {
            document.querySelectorAll('.dg-align-btn').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var m = this.getAttribute('data-alg');
                    a.closeToolModal();
                    alignSelectedNodes(m);
                });
            });
        }, 30);
    }

    /* ── Inspector Profesional con 3 Pestañas (Diseño / Contenido / Capas) ── */
    function setInspectorOpen(open) {
        inspectorOpen = !!open;
        if (inspectorEl) inspectorEl.classList.toggle('open', inspectorOpen);
    }

    function renderInspector() {
        if (!inspectorBodyEl || !inspectorTitleEl || !inspTabsEl) return;
        var selList = getSelectedNodes();
        var n = selList.length ? (getNode(selectedNodeId) || selList[0]) : null;
        var isMulti = selList.length > 1;
        var e = !n && selectedEdgeId ? getEdge(selectedEdgeId) : null;
        if (!n && !e) { setInspectorOpen(false); return; }

        if (n) {
            inspectorTitleEl.textContent = isMulti
                ? (selList.length + ' objetos (en conjunto)')
                : (n.text.length > 26 ? n.text.slice(0, 25) + '…' : n.text);
            inspTabsEl.style.display = 'flex';
            inspTabsEl.querySelectorAll('.dg-tab-btn').forEach(function (b) {
                b.classList.toggle('active', b.getAttribute('data-tab') === inspectorTab);
            });

            if (inspectorTab === 'style') {
                var safePickerCol = safeHexColor(n.customFill) || getPal(n.color).solid;
                var palHtml = PALETTE.map(function (p) {
                    return '<button type="button" class="dg-swatch ' + (!n.customFill && n.color === p.id ? 'active' : '') + '" data-act="color" data-val="' + p.id + '" style="background:' + p.solid + ';border-color:' + p.stroke + ';" title="' + p.name + '"></button>';
                }).join('') +
                '<label class="dg-swatch dg-color-picker" title="Color libre RGB"><input type="color" id="dgCustomFillInp" value="' + safePickerCol + '"/>+</label>';

                var shpHtml = SHAPES.map(function (s) {
                    return '<button type="button" class="dg-chip ' + (n.shape === s.id ? 'active' : '') + '" data-act="shape" data-val="' + s.id + '">' + s.label + '</button>';
                }).join('');

                inspectorBodyEl.innerHTML =
                    '<div class="dg-insp-row"><span class="dg-insp-lbl">Paleta</span><div class="dg-swatch-row">' + palHtml + '</div></div>' +
                    '<div class="dg-insp-row"><span class="dg-insp-lbl">Acabado</span><div class="dg-chip-scroll">' +
                        '<button type="button" class="dg-chip ' + (n.finish === 'soft' ? 'active' : '') + '" data-act="finish" data-val="soft">Suave</button>' +
                        '<button type="button" class="dg-chip ' + (n.finish === 'gradient' ? 'active' : '') + '" data-act="finish" data-val="gradient">Degradado</button>' +
                        '<button type="button" class="dg-chip ' + (n.finish === 'solid' ? 'active' : '') + '" data-act="finish" data-val="solid">Sólido</button>' +
                        '<button type="button" class="dg-chip ' + (n.finish === 'outline' ? 'active' : '') + '" data-act="finish" data-val="outline">Contorno</button>' +
                    '</div></div>' +
                    '<div class="dg-insp-row"><span class="dg-insp-lbl">Forma</span><div class="dg-chip-scroll">' + shpHtml + '</div></div>' +
                    '<div class="dg-insp-row"><span class="dg-insp-lbl">Borde</span><div class="dg-chip-scroll">' +
                        '<button type="button" class="dg-chip ' + (n.borderStyle === 'solid' ? 'active' : '') + '" data-act="bstyle" data-val="solid">Sólido</button>' +
                        '<button type="button" class="dg-chip ' + (n.borderStyle === 'dashed' ? 'active' : '') + '" data-act="bstyle" data-val="dashed">Guiones</button>' +
                        '<button type="button" class="dg-chip ' + (n.borderStyle === 'dotted' ? 'active' : '') + '" data-act="bstyle" data-val="dotted">Puntos</button>' +
                        '<button type="button" class="dg-chip ' + (n.shadow ? 'active' : '') + '" data-act="shadow">Sombra</button>' +
                    '</div></div>';

                var picker = document.getElementById('dgCustomFillInp');
                if (picker) picker.addEventListener('input', function () {
                    var val = this.value;
                    getSelectedNodes().forEach(function (it) { it.customFill = val; });
                    renderAll();
                });
                if (picker) picker.addEventListener('change', function () {
                    var val = this.value;
                    getSelectedNodes().forEach(function (it) { it.customFill = val; });
                    pushHistory(); renderInspector();
                });
            } else if (inspectorTab === 'content') {
                var bdgHtml = BADGES.map(function (b) {
                    return '<button type="button" class="dg-chip ' + (n.badge === b.id ? 'active' : '') + '" data-act="badge" data-val="' + b.id + '">' + b.label + '</button>';
                }).join('');
                inspectorBodyEl.innerHTML =
                    (isMulti
                        ? '<div class="dg-insp-actions"><button type="button" class="dg-act-btn primary" data-act="alignGroup">Alinear y distribuir conjunto</button></div>'
                        : '<div class="dg-insp-actions"><button type="button" class="dg-act-btn primary" data-act="editText">Editar título y subtítulo</button></div>') +
                    '<div class="dg-insp-row"><span class="dg-insp-lbl">Fuente</span><div class="dg-chip-scroll">' +
                        '<button type="button" class="dg-chip ' + (n.fontFamily === 'sans' ? 'active' : '') + '" data-act="ffam" data-val="sans">Moderna</button>' +
                        '<button type="button" class="dg-chip ' + (n.fontFamily === 'serif' ? 'active' : '') + '" data-act="ffam" data-val="serif">Editorial</button>' +
                        '<button type="button" class="dg-chip ' + (n.fontFamily === 'mono' ? 'active' : '') + '" data-act="ffam" data-val="mono">Técnica</button>' +
                        '<button type="button" class="dg-chip" data-act="fontDec">A−</button>' +
                        '<button type="button" class="dg-chip" data-act="fontInc">A+</button>' +
                        '<button type="button" class="dg-chip ' + (n.bold ? 'active' : '') + '" data-act="bold"><strong>B</strong></button>' +
                        '<button type="button" class="dg-chip ' + (n.italic ? 'active' : '') + '" data-act="italic"><em>I</em></button>' +
                    '</div></div>' +
                    '<div class="dg-insp-row"><span class="dg-insp-lbl">Alinear</span><div class="dg-chip-scroll">' +
                        '<button type="button" class="dg-chip ' + (n.align === 'left' ? 'active' : '') + '" data-act="align" data-val="left">Izquierda</button>' +
                        '<button type="button" class="dg-chip ' + (n.align === 'center' ? 'active' : '') + '" data-act="align" data-val="center">Centro</button>' +
                        '<button type="button" class="dg-chip ' + (n.align === 'right' ? 'active' : '') + '" data-act="align" data-val="right">Derecha</button>' +
                    '</div></div>' +
                    '<div class="dg-insp-row"><span class="dg-insp-lbl">Estado</span><div class="dg-chip-scroll">' + bdgHtml + '</div></div>';
            } else { // arrange / capas
                var allLocked = selList.every(function (it) { return it.locked; });
                inspectorBodyEl.innerHTML =
                    '<div class="dg-insp-row"><span class="dg-insp-lbl">Opacidad</span>' +
                        '<input type="range" id="dgOpSlider" min="25" max="100" value="' + Math.round(n.opacity * 100) + '" style="flex:1;accent-color:#F59E0B;"/>' +
                        '<strong style="font-size:0.75rem;color:#FDE047;min-width:34px;text-align:right;">' + Math.round(n.opacity * 100) + '%</strong>' +
                    '</div>' +
                    '<div class="dg-insp-row"><span class="dg-insp-lbl">Capas</span><div class="dg-chip-scroll">' +
                        '<button type="button" class="dg-chip" data-act="front">Traer al frente</button>' +
                        '<button type="button" class="dg-chip" data-act="back">Enviar al fondo</button>' +
                        '<button type="button" class="dg-chip ' + (allLocked ? 'active' : '') + '" data-act="lock">' + (allLocked ? 'Desbloquear' : 'Bloquear posición') + '</button>' +
                    '</div></div>' +
                    '<div class="dg-insp-actions">' +
                        (isMulti
                            ? '<button type="button" class="dg-act-btn primary" data-act="alignGroup">Alinear conjunto</button>'
                            : '<button type="button" class="dg-act-btn" data-act="addBranch">+ Rama hija</button><button type="button" class="dg-act-btn" data-act="connect">Conectar con flecha</button>') +
                        '<button type="button" class="dg-act-btn" data-act="dup">' + (isMulti ? 'Duplicar conjunto' : 'Duplicar') + '</button>' +
                        '<button type="button" class="dg-act-btn danger" data-act="del">' + (isMulti ? 'Eliminar conjunto' : 'Eliminar') + '</button>' +
                    '</div>';
                var sl = document.getElementById('dgOpSlider');
                if (sl) {
                    sl.addEventListener('input', function () {
                        var op = parseInt(this.value, 10) / 100;
                        getSelectedNodes().forEach(function (it) { it.opacity = op; });
                        renderAll();
                    });
                    sl.addEventListener('change', function () { pushHistory(); renderInspector(); });
                }
            }
        } else if (e) {
            var fn = getNode(e.from), tn = getNode(e.to);
            var routeTxt = (fn ? fn.text.slice(0, 12) : '?') + ' → ' + (tn ? tn.text.slice(0, 12) : '?');
            inspectorTitleEl.textContent = routeTxt + (e.label ? ' · «' + e.label + '»' : '');
            inspTabsEl.style.display = 'none';
            var eCols = ['', '#F59E0B', '#2563EB', '#16A34A', '#DC2626', '#7C3AED', '#0891B2', '#475569'];
            var cHtml = eCols.map(function (c) {
                return '<button type="button" class="dg-swatch ' + (e.color === c ? 'active' : '') + '" data-act="eColor" data-val="' + c + '" style="background:' + (c || '#94A3B8') + ';border-color:#fff;" title="' + (c || 'Auto') + '"></button>';
            }).join('');
            inspectorBodyEl.innerHTML =
                '<div class="dg-insp-actions">' +
                    '<button type="button" class="dg-act-btn primary" data-act="eRebind">Cambiar objetos</button>' +
                    '<button type="button" class="dg-act-btn" data-act="edgeLabel">Etiqueta</button>' +
                    '<button type="button" class="dg-act-btn" data-act="eFlip">⇄ Invertir</button>' +
                    '<button type="button" class="dg-act-btn danger" data-act="del">Eliminar</button>' +
                '</div>' +
                '<div class="dg-insp-row"><span class="dg-insp-lbl">Ruta</span><div class="dg-chip-scroll">' +
                    '<button type="button" class="dg-chip ' + (e.style === 'curve' ? 'active' : '') + '" data-act="eStyle" data-val="curve">Curva</button>' +
                    '<button type="button" class="dg-chip ' + (e.style === 'ortho' ? 'active' : '') + '" data-act="eStyle" data-val="ortho">Ortogonal 90°</button>' +
                    '<button type="button" class="dg-chip ' + (e.style === 'step' ? 'active' : '') + '" data-act="eStyle" data-val="step">Codo L</button>' +
                    '<button type="button" class="dg-chip ' + (e.style === 'straight' ? 'active' : '') + '" data-act="eStyle" data-val="straight">Recta</button>' +
                    '<button type="button" class="dg-chip ' + (e.style === 'arc' ? 'active' : '') + '" data-act="eStyle" data-val="arc">Arco</button>' +
                '</div></div>' +
                '<div class="dg-insp-row"><span class="dg-insp-lbl">Trazo</span><div class="dg-chip-scroll">' +
                    '<button type="button" class="dg-chip ' + (e.lineStyle === 'solid' ? 'active' : '') + '" data-act="eLine" data-val="solid">Sólido</button>' +
                    '<button type="button" class="dg-chip ' + (e.lineStyle === 'dashed' ? 'active' : '') + '" data-act="eLine" data-val="dashed">Guiones</button>' +
                    '<button type="button" class="dg-chip ' + (e.lineStyle === 'dotted' ? 'active' : '') + '" data-act="eLine" data-val="dotted">Puntos</button>' +
                    '<button type="button" class="dg-chip ' + (e.strokeW <= 2 ? 'active' : '') + '" data-act="eW" data-val="1.8">Fino</button>' +
                    '<button type="button" class="dg-chip ' + (e.strokeW > 2 && e.strokeW <= 3 ? 'active' : '') + '" data-act="eW" data-val="2.6">Medio</button>' +
                    '<button type="button" class="dg-chip ' + (e.strokeW > 3 ? 'active' : '') + '" data-act="eW" data-val="4.2">Grueso</button>' +
                '</div></div>' +
                '<div class="dg-insp-row"><span class="dg-insp-lbl">Punta</span><div class="dg-chip-scroll">' +
                    '<button type="button" class="dg-chip ' + (e.arrow === 'end' ? 'active' : '') + '" data-act="eArrow" data-val="end">→ Simple</button>' +
                    '<button type="button" class="dg-chip ' + (e.arrow === 'both' ? 'active' : '') + '" data-act="eArrow" data-val="both">↔ Doble</button>' +
                    '<button type="button" class="dg-chip ' + (e.arrow === 'dot' ? 'active' : '') + '" data-act="eArrow" data-val="dot">●→ Punto</button>' +
                    '<button type="button" class="dg-chip ' + (e.arrow === 'diamond' ? 'active' : '') + '" data-act="eArrow" data-val="diamond">◆→ Rombo</button>' +
                    '<button type="button" class="dg-chip ' + (e.arrow === 'none' ? 'active' : '') + '" data-act="eArrow" data-val="none">— Sin punta</button>' +
                '</div></div>' +
                '<div class="dg-insp-row"><span class="dg-insp-lbl">Color</span><div class="dg-swatch-row">' + cHtml + '</div></div>';
        }
    }

    function openLinkObjectsModal(preFromId, preToId, editEdgeId) {
        var a = api(); if (!a || !a.openToolModal) return;
        if (nodes.length < 2) {
            toast('Necesitas al menos 2 objetos en el lienzo para vincularlos', 'info');
            return;
        }
        var editingEdge = editEdgeId ? getEdge(editEdgeId) : null;
        var st = {
            from: editingEdge ? editingEdge.from : (preFromId || (selectedNodeIds.length >= 2 ? selectedNodeIds[0] : (selectedNodeId || nodes[0].id))),
            to: editingEdge ? editingEdge.to : (preToId || (selectedNodeIds.length >= 2 ? selectedNodeIds[1] : null)),
            style: editingEdge ? editingEdge.style : defaultEdgeOpts.style,
            lineStyle: editingEdge ? editingEdge.lineStyle : defaultEdgeOpts.lineStyle,
            arrow: editingEdge ? editingEdge.arrow : defaultEdgeOpts.arrow,
            strokeW: editingEdge ? editingEdge.strokeW : defaultEdgeOpts.strokeW,
            color: editingEdge ? editingEdge.color : defaultEdgeOpts.color,
            label: editingEdge ? (editingEdge.label || '') : ''
        };
        if (!st.to || st.to === st.from) {
            for (var ni = 0; ni < nodes.length; ni++) {
                if (nodes[ni].id !== st.from) { st.to = nodes[ni].id; break; }
            }
        }

        function shapeLabel(shId) {
            for (var i = 0; i < SHAPES.length; i++) if (SHAPES[i].id === shId) return SHAPES[i].label;
            return 'Objeto';
        }
        function nodeOptionsHtml(selId) {
            return nodes.map(function (nd, idx) {
                var txt = (nd.text || 'Sin texto').replace(/\s+/g, ' ');
                if (txt.length > 26) txt = txt.slice(0, 25) + '…';
                return '<option value="' + nd.id + '" ' + (nd.id === selId ? 'selected' : '') + '>' + (idx + 1) + '. [' + shapeLabel(nd.shape) + '] ' + esc(txt) + '</option>';
            }).join('');
        }

        var edgeColors = [
            { val: '',        label: 'Auto',      bg: '#94A3B8' },
            { val: '#F59E0B', label: 'Oro',       bg: '#F59E0B' },
            { val: '#2563EB', label: 'Azul',      bg: '#2563EB' },
            { val: '#16A34A', label: 'Esmeralda', bg: '#16A34A' },
            { val: '#DC2626', label: 'Carmesí',   bg: '#DC2626' },
            { val: '#7C3AED', label: 'Púrpura',   bg: '#7C3AED' },
            { val: '#0891B2', label: 'Cian',      bg: '#0891B2' },
            { val: '#EA580C', label: 'Naranja',   bg: '#EA580C' },
            { val: '#475569', label: 'Grafito',   bg: '#475569' }
        ];

        var routes = [
            ['curve', 'Curva Bézier'],
            ['ortho', 'Ortogonal 90°'],
            ['step', 'Codo en L'],
            ['straight', 'Recta'],
            ['arc', 'Arco']
        ];
        var strokes = [
            ['solid', 'Sólida'],
            ['dashed', 'Guiones'],
            ['dotted', 'Puntos']
        ];
        var arrows = [
            ['end', '→ Flecha'],
            ['both', '↔ Doble'],
            ['dot', '●→ Punto'],
            ['diamond', '◆→ Rombo'],
            ['none', '— Sin punta']
        ];
        var widths = [
            ['1.8', 'Fino'],
            ['2.6', 'Medio'],
            ['4.2', 'Grueso']
        ];

        var existingHtml = '';
        if (edges.length) {
            existingHtml = '<div class="dg-conn-existing"><span class="dg-field-lbl" style="margin:0;">Conectores actuales (' + edges.length + ')</span>' +
                edges.slice(0, 14).map(function (ed) {
                    var aN = getNode(ed.from), bN = getNode(ed.to);
                    var aT = aN ? aN.text.slice(0, 14) : '?';
                    var bT = bN ? bN.text.slice(0, 14) : '?';
                    var sym = ed.arrow === 'both' ? '↔' : (ed.arrow === 'none' ? '—' : '→');
                    return '<div class="dg-conn-item">' +
                        '<span class="dg-conn-item-txt">' + esc(aT) + ' ' + sym + ' ' + esc(bT) + (ed.label ? ' (' + esc(ed.label) + ')' : '') + '</span>' +
                        '<div class="dg-conn-item-acts">' +
                            '<button type="button" class="dg-conn-mini" data-cedit="' + ed.id + '">Editar</button>' +
                            '<button type="button" class="dg-conn-mini danger" data-cdel="' + ed.id + '">✕</button>' +
                        '</div>' +
                    '</div>';
                }).join('') +
            '</div>';
        }

        var html =
            '<div class="dg-conn-modal">' +
                '<div class="dg-conn-preview" id="dgConnPreview"></div>' +
                '<div class="dg-conn-pair">' +
                    '<div class="dg-conn-col">' +
                        '<label class="dg-field-lbl" for="dgConnFrom" style="margin:0;">Desde (Origen)</label>' +
                        '<select id="dgConnFrom" class="dg-conn-select">' + nodeOptionsHtml(st.from) + '</select>' +
                    '</div>' +
                    '<button type="button" class="dg-conn-swap" id="dgConnSwapBtn" title="Invertir origen y destino">⇄</button>' +
                    '<div class="dg-conn-col">' +
                        '<label class="dg-field-lbl" for="dgConnTo" style="margin:0;">Hacia (Destino)</label>' +
                        '<select id="dgConnTo" class="dg-conn-select">' + nodeOptionsHtml(st.to) + '</select>' +
                    '</div>' +
                '</div>' +
                '<div class="dg-conn-section"><span class="dg-field-lbl" style="margin:0;">Tipo de conector (ruta)</span><div class="dg-conn-pills">' +
                    routes.map(function (r) { return '<button type="button" class="dg-conn-pill ' + (st.style === r[0] ? 'active' : '') + '" data-cp="style" data-cv="' + r[0] + '">' + r[1] + '</button>'; }).join('') +
                '</div></div>' +
                '<div class="dg-conn-section"><span class="dg-field-lbl" style="margin:0;">Puntas / Extremos</span><div class="dg-conn-pills">' +
                    arrows.map(function (ar) { return '<button type="button" class="dg-conn-pill ' + (st.arrow === ar[0] ? 'active' : '') + '" data-cp="arrow" data-cv="' + ar[0] + '">' + ar[1] + '</button>'; }).join('') +
                '</div></div>' +
                '<div class="dg-conn-section"><span class="dg-field-lbl" style="margin:0;">Línea y grosor</span><div class="dg-conn-pills">' +
                    strokes.map(function (sr) { return '<button type="button" class="dg-conn-pill ' + (st.lineStyle === sr[0] ? 'active' : '') + '" data-cp="lineStyle" data-cv="' + sr[0] + '">' + sr[1] + '</button>'; }).join('') +
                    widths.map(function (w) { return '<button type="button" class="dg-conn-pill ' + (Math.abs(st.strokeW - parseFloat(w[0])) < 0.4 ? 'active' : '') + '" data-cp="strokeW" data-cv="' + w[0] + '">' + w[1] + '</button>'; }).join('') +
                '</div></div>' +
                '<div class="dg-conn-section"><span class="dg-field-lbl" style="margin:0;">Color del conector</span><div class="dg-conn-colors">' +
                    edgeColors.map(function (c) { return '<button type="button" class="dg-swatch ' + (st.color === c.val ? 'active' : '') + '" data-cp="color" data-cv="' + c.val + '" style="background:' + c.bg + ';border-color:#fff;" title="' + c.label + '"></button>'; }).join('') +
                '</div></div>' +
                '<div class="dg-conn-section">' +
                    '<label class="dg-field-lbl" for="dgConnLabelInp" style="margin:0;">Etiqueta sobre el conector (opcional)</label>' +
                    '<input type="text" id="dgConnLabelInp" class="dg-text-input" maxlength="28" value="' + esc(st.label) + '" placeholder="Ej. Sí, Aprueba, Envía datos..." />' +
                '</div>' +
                existingHtml +
            '</div>';

        function renderPreview() {
            var pv = document.getElementById('dgConnPreview');
            if (!pv) return;
            var fn = getNode(st.from), tn = getNode(st.to);
            var fName = fn ? (fn.text.length > 13 ? fn.text.slice(0, 12) + '…' : fn.text) : 'Origen';
            var tName = tn ? (tn.text.length > 13 ? tn.text.slice(0, 12) + '…' : tn.text) : 'Destino';
            var col = st.color || '#F59E0B';
            var dash = st.lineStyle === 'dashed' ? 'stroke-dasharray="8 5"' : (st.lineStyle === 'dotted' ? 'stroke-dasharray="3 5"' : '');
            var dPath = 'M 108 39 C 148 39, 168 39, 212 39';
            if (st.style === 'straight') dPath = 'M 108 39 L 212 39';
            else if (st.style === 'ortho') dPath = 'M 108 26 L 160 26 L 160 52 L 212 52';
            else if (st.style === 'step') dPath = 'M 108 24 L 212 24 L 212 52';
            else if (st.style === 'arc') dPath = 'M 108 46 Q 160 8 212 46';
            else dPath = 'M 108 26 C 148 26, 172 52, 212 52';

            var mkEnd = (st.arrow === 'end' || st.arrow === 'both' || st.arrow === 'dot' || st.arrow === 'diamond') ? 'marker-end="url(#pvArrE)"' : '';
            var mkStart = st.arrow === 'both' ? 'marker-start="url(#pvArrS)"' : '';
            var startY = (st.style === 'straight') ? 39 : (st.style === 'arc' ? 46 : (st.style === 'step' ? 24 : 26));
            var extraOrigin = '';
            if (st.arrow === 'dot') extraOrigin = '<circle cx="108" cy="' + startY + '" r="4.5" fill="' + col + '"/>';
            else if (st.arrow === 'diamond') extraOrigin = '<polygon points="108,' + (startY - 6) + ' 114,' + startY + ' 108,' + (startY + 6) + ' 102,' + startY + '" fill="' + col + '"/>';
            var lblSvg = st.label.trim()
                ? '<rect x="130" y="27" width="60" height="20" rx="10" fill="#0B0F17" stroke="' + col + '" stroke-width="1.3"/><text x="160" y="40.5" text-anchor="middle" fill="#F8FAFC" font-size="9.5" font-weight="700" font-family="sans-serif">' + esc(st.label.trim().slice(0, 10)) + '</text>'
                : '';

            pv.innerHTML =
                '<svg viewBox="0 0 320 76" width="100%" height="76">' +
                    '<defs>' +
                        '<marker id="pvArrE" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="8" markerHeight="8" orient="auto"><path d="M 1 1 L 11 6 L 1 11 z" fill="' + col + '"/></marker>' +
                        '<marker id="pvArrS" viewBox="0 0 12 12" refX="2" refY="6" markerWidth="8" markerHeight="8" orient="auto"><path d="M 11 1 L 1 6 L 11 11 z" fill="' + col + '"/></marker>' +
                    '</defs>' +
                    '<rect x="10" y="18" width="94" height="40" rx="9" fill="#1E293B" stroke="#F59E0B" stroke-width="1.5"/>' +
                    '<text x="57" y="41.5" text-anchor="middle" fill="#F8FAFC" font-size="10.5" font-weight="700" font-family="sans-serif">' + esc(fName) + '</text>' +
                    '<rect x="216" y="18" width="94" height="40" rx="9" fill="#1E293B" stroke="#38BDF8" stroke-width="1.5"/>' +
                    '<text x="263" y="41.5" text-anchor="middle" fill="#F8FAFC" font-size="10.5" font-weight="700" font-family="sans-serif">' + esc(tName) + '</text>' +
                    '<path d="' + dPath + '" fill="none" stroke="' + col + '" stroke-width="' + st.strokeW + '" stroke-linecap="round" stroke-linejoin="round" ' + dash + ' ' + mkEnd + ' ' + mkStart + '/>' +
                    extraOrigin + lblSvg +
                '</svg>';
        }

        function saveEdgeOpts() {
            defaultEdgeOpts = { style: st.style, lineStyle: st.lineStyle, arrow: st.arrow, strokeW: st.strokeW, color: st.color };
        }

        a.openToolModal(editingEdge ? 'Editar conector' : 'Vincular objetos con conector', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: a.closeToolModal },
            {
                label: 'Tocar en lienzo', class: 'btn-secondary', action: 'pick',
                handler: function () {
                    saveEdgeOpts();
                    connectSourceId = st.from;
                    a.closeToolModal();
                    setInspectorOpen(false);
                    renderAll();
                    playFx('select');
                    toast('Toca el objeto destino en el lienzo para vincularlo', 'info');
                }
            },
            {
                label: editingEdge ? 'Actualizar' : 'Vincular', class: 'btn-primary', action: 'ok',
                handler: function () {
                    if (!st.from || !st.to || st.from === st.to) {
                        toast('Selecciona dos objetos diferentes (origen y destino)', 'error');
                        return;
                    }
                    saveEdgeOpts();
                    if (editingEdge) {
                        editingEdge.from = st.from;
                        editingEdge.to = st.to;
                        editingEdge.style = st.style;
                        editingEdge.lineStyle = st.lineStyle;
                        editingEdge.arrow = st.arrow;
                        editingEdge.strokeW = st.strokeW;
                        editingEdge.color = st.color;
                        editingEdge.label = st.label.trim();
                        selectedEdgeId = editingEdge.id;
                        setSelection([]);
                        a.closeToolModal();
                        pushHistory(); renderAll(); renderInspector(); playFx('stamp');
                        toast('Conector actualizado', 'success');
                    } else {
                        var ne = normalizeEdge({
                            from: st.from, to: st.to,
                            style: st.style, lineStyle: st.lineStyle,
                            arrow: st.arrow, strokeW: st.strokeW,
                            color: st.color, label: st.label.trim()
                        });
                        edges.push(ne);
                        selectedEdgeId = ne.id;
                        setSelection([]);
                        a.closeToolModal();
                        pushHistory(); renderAll(); renderInspector(); setInspectorOpen(true); playFx('stamp'); vib(14);
                        toast('Objetos vinculados con conector', 'success');
                    }
                }
            }
        ]);

        setTimeout(function () {
            var fSel = document.getElementById('dgConnFrom');
            var tSel = document.getElementById('dgConnTo');
            var swapBtn = document.getElementById('dgConnSwapBtn');
            var lblInp = document.getElementById('dgConnLabelInp');

            if (fSel) fSel.addEventListener('change', function () { st.from = this.value; renderPreview(); });
            if (tSel) tSel.addEventListener('change', function () { st.to = this.value; renderPreview(); });
            if (swapBtn) swapBtn.addEventListener('click', function () {
                var tmp = st.from; st.from = st.to; st.to = tmp;
                if (fSel) fSel.value = st.from;
                if (tSel) tSel.value = st.to;
                playFx('tap'); renderPreview();
            });
            if (lblInp) lblInp.addEventListener('input', function () { st.label = this.value; renderPreview(); });

            document.querySelectorAll('[data-cp]').forEach(function (el) {
                el.addEventListener('click', function () {
                    var prop = this.getAttribute('data-cp'), val = this.getAttribute('data-cv');
                    st[prop] = (prop === 'strokeW') ? parseFloat(val) : val;
                    document.querySelectorAll('[data-cp="' + prop + '"]').forEach(function (sib) { sib.classList.remove('active'); });
                    this.classList.add('active');
                    playFx('swatch'); renderPreview();
                });
            });

            document.querySelectorAll('[data-cedit]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var eid = this.getAttribute('data-cedit');
                    a.closeToolModal();
                    openLinkObjectsModal(null, null, eid);
                });
            });
            document.querySelectorAll('[data-cdel]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var eid = this.getAttribute('data-cdel');
                    edges = edges.filter(function (ed) { return ed.id !== eid; });
                    if (selectedEdgeId === eid) selectedEdgeId = null;
                    pushHistory(); renderAll(); playFx('delete');
                    a.closeToolModal();
                    openLinkObjectsModal(st.from, st.to);
                });
            });

            renderPreview();
        }, 35);
    }

    function handleInspectorClick(ev) {
        var btn = ev.target.closest('button[data-act]');
        if (!btn) return;
        var act = btn.getAttribute('data-act'), val = btn.getAttribute('data-val');
        var selList = getSelectedNodes();
        var n = selList.length ? (getNode(selectedNodeId) || selList[0]) : null;
        var e = !n && selectedEdgeId ? getEdge(selectedEdgeId) : null;
        if (act === 'del') { deleteSelection(); return; }
        if (n) {
            if (act === 'editText') { openEditNodeTextModal(n.id); return; }
            if (act === 'alignGroup') { openAlignGroupModal(); return; }
            if (act === 'addBranch') { addChildBranch(); return; }
            if (act === 'connect') { connectSourceId = n.id; setInspectorOpen(false); renderAll(); playFx('select'); toast('Toca el nodo destino para conectar', 'info'); return; }
            if (act === 'dup') { duplicateSelected(); return; }
            if (act === 'front') { reorderNodeLayer(true); return; }
            if (act === 'back') { reorderNodeLayer(false); return; }

            var nextShadow = !n.shadow, nextBold = !n.bold, nextItalic = !n.italic;
            var nextLocked = !selList.every(function (it) { return it.locked; });
            selList.forEach(function (it) {
                if (act === 'color') { it.color = val; it.customFill = ''; }
                else if (act === 'finish') { it.finish = val; it.customFill = ''; }
                else if (act === 'shape') { it.shape = val; if (val === 'diamond' && it.h < 96) it.h = 108; if (val === 'group' && it.w < 260) { it.w = 320; it.h = 200; it.opacity = 0.55; it.borderStyle = 'dashed'; } }
                else if (act === 'bstyle') { it.borderStyle = val; }
                else if (act === 'shadow') { it.shadow = nextShadow; }
                else if (act === 'ffam') { it.fontFamily = val; }
                else if (act === 'fontInc') { it.fontSize = clamp(it.fontSize + 2, 10, 30); }
                else if (act === 'fontDec') { it.fontSize = clamp(it.fontSize - 2, 10, 30); }
                else if (act === 'bold') { it.bold = nextBold; }
                else if (act === 'italic') { it.italic = nextItalic; }
                else if (act === 'align') { it.align = val; }
                else if (act === 'badge') { it.badge = val; }
                else if (act === 'lock') { it.locked = nextLocked; }
            });
            if (act === 'lock') toast(nextLocked ? 'Posición bloqueada' : 'Posición desbloqueada', 'info');
            pushHistory(); renderAll(); renderInspector(); playFx('swatch');
        } else if (e) {
            if (act === 'eRebind') { openLinkObjectsModal(e.from, e.to, e.id); return; }
            if (act === 'edgeLabel') { openEditEdgeLabelModal(e.id); return; }
            if (act === 'eFlip') { var tmp = e.from; e.from = e.to; e.to = tmp; }
            else if (act === 'eStyle') { e.style = val; }
            else if (act === 'eLine') { e.lineStyle = val; }
            else if (act === 'eW') { e.strokeW = parseFloat(val) || 2.5; }
            else if (act === 'eArrow') { e.arrow = val; }
            else if (act === 'eColor') { e.color = val; }
            pushHistory(); renderAll(); renderInspector(); playFx('swatch');
        }
    }

    /* ── Exportación HD (SVG Vector puro -> Canvas 2400px -> PDF / PNG / SVG / JSON) ── */
    function buildStandaloneSvg(W, H) {
        var th = SHEET_THEMES[sheetTheme] || SHEET_THEMES.dots;
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        nodes.forEach(function (n) {
            minX = Math.min(minX, n.x - n.w / 2); maxX = Math.max(maxX, n.x + n.w / 2);
            minY = Math.min(minY, n.y - n.h / 2); maxY = Math.max(maxY, n.y + n.h / 2);
        });
        var pad = 96;
        var bw = Math.max(220, (maxX - minX) + pad * 2);
        var bh = Math.max(220, (maxY - minY) + pad * 2);
        var sc = Math.min((W - 140) / bw, (H - 140) / bh);
        var tx = W / 2 - ((minX + maxX) / 2) * sc;
        var ty = H / 2 - ((minY + maxY) / 2) * sc;

        var pIds = selectedNodeIds.slice(), pE = selectedEdgeId, pC = connectSourceId, pM = marqueeRect;
        selectedNodeIds = []; selectedNodeId = null; selectedEdgeId = null; connectSourceId = null; activeGuides = []; marqueeRect = null;
        suppressCulling = true;
        renderAll();

        var bgPat = '';
        if (sheetTheme === 'dots') {
            bgPat = '<pattern id="exDots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="14" cy="14" r="1.6" fill="' + th.dots + '"/></pattern><rect width="' + W + '" height="' + H + '" fill="url(#exDots)"/>';
        } else if (sheetTheme === 'grid' || sheetTheme === 'obsidian' || sheetTheme === 'blueprint') {
            bgPat = '<pattern id="exGrid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M 32 0 L 0 0 0 32" fill="none" stroke="' + th.grid + '" stroke-width="1"/></pattern><rect width="' + W + '" height="' + H + '" fill="url(#exGrid)"/>';
        }

        var gradDefs = '';
        PALETTE.forEach(function (p) {
            gradDefs += '<linearGradient id="dgGrad_' + p.id + '" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="' + p.solid + '"/><stop offset="100%" stop-color="' + (p.solid2 || p.solid) + '"/></linearGradient>';
            gradDefs += '<linearGradient id="dgSoft_' + p.id + '" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="' + p.fill + '"/><stop offset="100%" stop-color="' + (p.fill2 || p.fill) + '"/></linearGradient>';
        });

        var customMarkers = '';
        var seenCols = {};
        edges.forEach(function (ed) {
            var validCol = safeHexColor(ed.color);
            if (!validCol) return;
            var safe = validCol.replace(/[^a-zA-Z0-9]/g, '');
            if (!safe || seenCols[safe]) return;
            seenCols[safe] = true;
            customMarkers +=
                '<marker id="dgArrowEnd_' + safe + '" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="8" markerHeight="8" orient="auto"><path d="M 1 1 L 11 6 L 1 11 z" fill="' + validCol + '"/></marker>' +
                '<marker id="dgArrowStart_' + safe + '" viewBox="0 0 12 12" refX="2" refY="6" markerWidth="8" markerHeight="8" orient="auto"><path d="M 11 1 L 1 6 L 11 11 z" fill="' + validCol + '"/></marker>';
        });

        var svgStr =
            '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' +
            '<defs>' + gradDefs + customMarkers +
                '<filter id="dgShadow" x="-15%" y="-15%" width="130%" height="145%"><feDropShadow dx="0" dy="4" stdDeviation="5" flood-color="#000000" flood-opacity="0.18"/></filter>' +
                '<marker id="dgArrowEnd" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="8" markerHeight="8" orient="auto"><path d="M 1 1 L 11 6 L 1 11 z" fill="' + th.edge + '"/></marker>' +
                '<marker id="dgArrowStart" viewBox="0 0 12 12" refX="2" refY="6" markerWidth="8" markerHeight="8" orient="auto"><path d="M 11 1 L 1 6 L 11 11 z" fill="' + th.edge + '"/></marker>' +
            '</defs>' +
            '<rect width="' + W + '" height="' + H + '" fill="' + th.bg + '"/>' + bgPat +
            '<g transform="translate(' + tx.toFixed(1) + ',' + ty.toFixed(1) + ') scale(' + sc.toFixed(4) + ')">' +
                groupsLayer.innerHTML + edgesGroup.innerHTML + nodesGroup.innerHTML +
            '</g></svg>';

        suppressCulling = false;
        setSelection(pIds); selectedEdgeId = pE; connectSourceId = pC; marqueeRect = pM;
        renderAll();
        return { svg: svgStr, bg: th.bg };
    }

    function renderDiagramToHd(mime) {
        return new Promise(function (resolve, reject) {
            if (!nodes.length) { reject(new Error('El diagrama está vacío')); return; }
            var W = orientation === 'landscape' ? 2400 : 1697;
            var H = orientation === 'landscape' ? 1697 : 2400;
            var built = buildStandaloneSvg(W, H);
            var blob = new Blob([built.svg], { type: 'image/svg+xml;charset=utf-8' });
            var url = URL.createObjectURL(blob);
            var im = new Image();
            im.onload = function () {
                try {
                    var c = document.createElement('canvas');
                    c.width = W; c.height = H;
                    var ctx = c.getContext('2d');
                    ctx.fillStyle = built.bg;
                    ctx.fillRect(0, 0, W, H);
                    ctx.drawImage(im, 0, 0, W, H);
                    // Post-procesado Dual-Engine para nitidez de imprenta (Rust Unsharp + Blood luma check)
                    if (hasRust() && typeof window.EEnigmaTurbo.applyUnsharpMask === 'function') {
                        try {
                            var exImg = ctx.getImageData(0, 0, W, H);
                            if (hasBlood() && typeof window.EEnigmaBlood.pageLumaStats === 'function') {
                                window.EEnigmaBlood.pageLumaStats(exImg.data);
                            }
                            if (window.EEnigmaTurbo.applyUnsharpMask(exImg.data, W, H, 0.22, 6)) {
                                ctx.putImageData(exImg, 0, 0);
                            }
                        } catch (hdErr) {}
                    }
                    var dataUrl = c.toDataURL(mime || 'image/jpeg', 0.95);
                    URL.revokeObjectURL(url);
                    resolve({ dataUrl: dataUrl, width: W, height: H });
                } catch (err) { URL.revokeObjectURL(url); reject(err); }
            };
            im.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Error al rasterizar SVG')); };
            im.src = url;
        });
    }

    function insertDiagramIntoPdf() {
        var a = api();
        if (!a || !a.appendDiagramPage) return;
        playFx('tap');
        toast('Exportando diagrama en Ultra HD (2400 px)...', 'info');
        renderDiagramToHd('image/jpeg').then(function (res) {
            a.appendDiagramPage({
                dataUrl: res.dataUrl, baseDataUrl: res.dataUrl,
                width: res.width, height: res.height, rotation: 0,
                layers: [], textBlocks: [], annotations: []
            }, docTitle);
            close(true);
        }).catch(function (err) { toast('Error al exportar: ' + err.message, 'error'); });
    }

    function triggerDownloadBlob(blob, filename) {
        var u = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = u; a.download = filename;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
    }

    function downloadPngHd() {
        toast('Generando PNG Ultra HD...', 'info');
        renderDiagramToHd('image/png').then(function (res) {
            var bstr = atob(res.dataUrl.split(',')[1]);
            var u8 = new Uint8Array(bstr.length);
            for (var i = 0; i < bstr.length; i++) u8[i] = bstr.charCodeAt(i);
            var fname = docTitle.replace(/[^\w\-]+/g, '_') + '.png';
            if (window.EEnigmaBridge && typeof window.EEnigmaBridge.saveBase64Pdf === 'function') {
                window.EEnigmaBridge.saveBase64Pdf(res.dataUrl.split(',')[1], fname);
            } else {
                triggerDownloadBlob(new Blob([u8], { type: 'image/png' }), fname);
            }
            playFx('success');
            toast('PNG Ultra HD listo', 'success');
        }).catch(function (err) { toast('Error PNG: ' + err.message, 'error'); });
    }

    function downloadSvgVector() {
        var W = orientation === 'landscape' ? 2400 : 1697, H = orientation === 'landscape' ? 1697 : 2400;
        var built = buildStandaloneSvg(W, H);
        var fname = docTitle.replace(/[^\w\-]+/g, '_') + '.svg';
        triggerDownloadBlob(new Blob([built.svg], { type: 'image/svg+xml;charset=utf-8' }), fname);
        playFx('success');
        toast('SVG Vectorial exportado', 'success');
    }

    function downloadProjectJson() {
        var fname = docTitle.replace(/[^\w\-]+/g, '_') + '.eenigma.json';
        triggerDownloadBlob(new Blob([cloneState()], { type: 'application/json;charset=utf-8' }), fname);
        playFx('success');
        toast('Proyecto editable (.json) guardado', 'success');
    }

    function triggerImportJson() {
        var inp = document.createElement('input');
        inp.type = 'file'; inp.accept = '.json,application/json';
        inp.onchange = function () {
            if (!inp.files || !inp.files[0]) return;
            var fr = new FileReader();
            fr.onload = function (ev) {
                try {
                    var d = JSON.parse(ev.target.result);
                    if (!d || !Array.isArray(d.nodes)) throw new Error('Formato no válido');
                    docTitle = d.docTitle || 'Diagrama Importado';
                    sheetTheme = SHEET_THEMES[d.sheetTheme] ? d.sheetTheme : 'dots';
                    orientation = d.orientation || 'landscape';
                    nextId = d.nextId || 40;
                    nodes = d.nodes.map(normalizeNode);
                    edges = (d.edges || []).map(normalizeEdge);
                    setSelection([]); selectedEdgeId = null; multiSelectMode = false; updateMultiBarUI();
                    pushHistory(); updateThemeUI(); renderAll(); fitToView();
                    playFx('success'); toast('Proyecto cargado con éxito', 'success');
                } catch (err) { toast('Archivo JSON no válido', 'error'); }
            };
            fr.readAsText(inp.files[0]);
        };
        inp.click();
    }

    /* ── Interacción Táctil 60/120fps + Guías Láser Rust WASM + Multi-Selección + 4 Esquinas ── */
    function buildOthersFlat4(movingIdMap) {
        var cnt = 0;
        for (var i = 0; i < nodes.length; i++) {
            if (!movingIdMap[nodes[i].id]) cnt++;
        }
        if (!cnt) return { flat: null, count: 0 };
        var arr = new Float32Array(cnt * 4);
        var k = 0;
        for (var j = 0; j < nodes.length; j++) {
            var o = nodes[j];
            if (movingIdMap[o.id]) continue;
            arr[k++] = o.x;
            arr[k++] = o.y;
            arr[k++] = o.w;
            arr[k++] = o.h;
        }
        return { flat: arr, count: cnt };
    }

    function computeSmartGuidesForBox(box, movingIdMap, rawDx, rawDy, prebuiltOthers) {
        if (!snapToGrid) return { dx: rawDx, dy: rawDy, guides: [] };
        var tol = clamp(7 / Math.max(0.25, cam.scale), 4, 14);
        // Motor Rust WASM: alineación láser magnética sin asignaciones GC por cuadro
        if (hasRust() && typeof window.EEnigmaTurbo.computeSmartGuides === 'function') {
            var oth = prebuiltOthers || buildOthersFlat4(movingIdMap);
            var rGuides = window.EEnigmaTurbo.computeSmartGuides(box, oth.flat, oth.count, rawDx, rawDy, tol);
            if (rGuides) return rGuides;
        }
        var bestDx = rawDx, bestDy = rawDy;
        var minErrX = tol + 1, minErrY = tol + 1;
        var guideX = null, guideY = null;

        var mL = box.minX + rawDx, mR = box.maxX + rawDx, mCx = box.cx + rawDx;
        var mT = box.minY + rawDy, mB = box.maxY + rawDy, mCy = box.cy + rawDy;

        for (var i = 0; i < nodes.length; i++) {
            var o = nodes[i];
            if (movingIdMap[o.id]) continue;
            var oL = o.x - o.w / 2, oR = o.x + o.w / 2;
            var oT = o.y - o.h / 2, oB = o.y + o.h / 2;

            var xPairs = [[mCx, o.x], [mL, oL], [mR, oR]];
            for (var xi = 0; xi < xPairs.length; xi++) {
                var ex = Math.abs(xPairs[xi][0] - xPairs[xi][1]);
                if (ex < minErrX) {
                    minErrX = ex;
                    bestDx = rawDx + (xPairs[xi][1] - xPairs[xi][0]);
                    guideX = xPairs[xi][1];
                }
            }
            var yPairs = [[mCy, o.y], [mT, oT], [mB, oB]];
            for (var yi = 0; yi < yPairs.length; yi++) {
                var ey = Math.abs(yPairs[yi][0] - yPairs[yi][1]);
                if (ey < minErrY) {
                    minErrY = ey;
                    bestDy = rawDy + (yPairs[yi][1] - yPairs[yi][0]);
                    guideY = yPairs[yi][1];
                }
            }
        }
        var guides = [];
        if (guideX !== null) guides.push({ type: 'v', pos: guideX });
        if (guideY !== null) guides.push({ type: 'h', pos: guideY });
        return { dx: bestDx, dy: bestDy, guides: guides };
    }

    function bindCanvasInteractions() {
        var mode = null; // 'pan' | 'dragNodes' | 'resizeSingle' | 'resizeGroup' | 'marquee' | 'pinch'
        var activeHandle = null;
        var startScr = null, startCam = null, moved = false;
        var dragSnaps = null;      // [{ node, x, y, el }]
        var dragIdMap = null;
        var dragStartBox = null;
        var dragOthersCache = null;
        var marqueeNodesFlat = null;
        var dragMovesSelection = true;
        var lastDragDx = 0, lastDragDy = 0;
        var resizeSnapSingle = null;
        var resizeGroupSnaps = null;
        var resizeGroupBox = null;
        var resizeIdMap = null;
        var pressedNodeId = null;
        var longPressTimer = null;
        var longPressFired = false;
        var lastTapAt = 0, lastTapX = 0, lastTapY = 0, lastTapTarget = null, pinch0 = null;

        // Planificador 60fps con requestAnimationFrame
        var rafId = null;
        var pendingX = 0, pendingY = 0;

        function clearLongPress() {
            if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
        }
        function cancelRaf() {
            if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        }

        function prepareDrag(list, movesSel) {
            var unlocked = list.filter(function (n) { return n && !n.locked; });
            if (!unlocked.length) return false;
            dragIdMap = {};
            dragSnaps = [];
            unlocked.forEach(function (n) {
                if (dragIdMap[n.id]) return;
                dragIdMap[n.id] = true;
                var container = n.shape === 'group' ? groupsLayer : nodesGroup;
                var el = container ? container.querySelector('[data-node-id="' + n.id + '"]') : null;
                dragSnaps.push({ node: n, x: n.x, y: n.y, el: el });
            });
            dragStartBox = getSelectionBounds(unlocked);
            dragOthersCache = buildOthersFlat4(dragIdMap);
            dragMovesSelection = movesSel !== false;
            lastDragDx = 0; lastDragDy = 0;
            mode = 'dragNodes';
            return true;
        }

        function onDown(cx, cy, target) {
            clearLongPress();
            cancelRaf();
            moved = false;
            longPressFired = false;
            pressedNodeId = null;
            startScr = { x: cx, y: cy };
            activeGuides = [];

            // 1. Esquina de redimensión (individual o en conjunto) — detección geométrica amplia + DOM
            var hEl = target.closest && target.closest('.dg-corner-handle');
            var hitCorner = hEl ? hEl.getAttribute('data-handle') : hitTestCornerHandle(cx, cy);
            if (hitCorner && selectedNodeIds.length) {
                var selList = getSelectedNodes().filter(function (n) { return !n.locked; });
                if (selList.length === 1) {
                    var sn = selList[0];
                    mode = 'resizeSingle';
                    activeHandle = hitCorner;
                    resizeSnapSingle = {
                        node: sn,
                        left: sn.x - sn.w / 2, right: sn.x + sn.w / 2,
                        top: sn.y - sn.h / 2, bottom: sn.y + sn.h / 2,
                        w: sn.w, h: sn.h
                    };
                    resizeIdMap = {}; resizeIdMap[sn.id] = true;
                    isInteracting = true;
                    if (quickFloatEl) quickFloatEl.style.display = 'none';
                    vib(10);
                    return;
                } else if (selList.length > 1) {
                    mode = 'resizeGroup';
                    activeHandle = hitCorner;
                    resizeGroupBox = getSelectionBounds(selList);
                    resizeIdMap = {};
                    resizeGroupSnaps = selList.map(function (n) {
                        resizeIdMap[n.id] = true;
                        return { node: n, x: n.x, y: n.y, w: n.w, h: n.h };
                    });
                    isInteracting = true;
                    if (quickFloatEl) quickFloatEl.style.display = 'none';
                    vib(10);
                    return;
                }
            }

            // 2. Arrastre directo sobre el marco grupal (2+ objetos seleccionados)
            var gBox = target.closest && target.closest('.dg-group-hit');
            if (gBox && selectedNodeIds.length > 1) {
                var gList = getSelectedNodes();
                if (prepareDrag(gList)) return;
            }

            // 3. Toque sobre un nodo
            var nEl = target.closest && target.closest('.dg-node-g');
            if (nEl) {
                var nid = nEl.getAttribute('data-node-id');
                pressedNodeId = nid;
                if (connectSourceId) {
                    if (connectSourceId !== nid) {
                        var neTap = normalizeEdge({
                            from: connectSourceId, to: nid,
                            style: defaultEdgeOpts.style || (orientation === 'portrait' ? 'ortho' : 'curve'),
                            lineStyle: defaultEdgeOpts.lineStyle,
                            arrow: defaultEdgeOpts.arrow,
                            strokeW: defaultEdgeOpts.strokeW,
                            color: defaultEdgeOpts.color
                        });
                        edges.push(neTap);
                        pushHistory(); playFx('stamp'); toast('Objetos vinculados con conector', 'success');
                    }
                    connectSourceId = null; setSelection([nid]);
                    renderAll(); renderInspector(); mode = null; return;
                }

                var clickedNode = getNode(nid);
                if (!clickedNode) return;

                if (multiSelectMode) {
                    // En modo selección múltiple: si el nodo ya está seleccionado y se arrastra, mueve todo el conjunto
                    if (isNodeSelected(nid)) {
                        prepareDrag(getSelectedNodes(), true);
                    } else {
                        // Si se arrastra un nodo no seleccionado, se mueve individualmente sin desplazar el marco de otros
                        prepareDrag([clickedNode], false);
                    }
                    return;
                }

                // Modo normal: si ya pertenece a una selección múltiple (2+), arrastrar mueve todo el conjunto
                if (selectedNodeIds.length > 1 && isNodeSelected(nid)) {
                    prepareDrag(getSelectedNodes(), true);
                } else {
                    // IMPORTANTE: NO llamar a renderAll() dentro de touchstart (destruiría el nodo tocado y cortaría touchmove en Android)
                    var wasAlreadyOnlyThis = (selectedNodeIds.length === 1 && selectedNodeIds[0] === nid);
                    setSelection([nid]);
                    if (!wasAlreadyOnlyThis) {
                        renderHandles();
                        renderInspector();
                        positionQuickFloat();
                    }
                    // Si es un Contenedor (group), arrastrar mueve automáticamente los nodos dentro de él
                    var dragList = [clickedNode];
                    if (clickedNode.shape === 'group') {
                        dragList = dragList.concat(getContainedNodes(clickedNode));
                    }
                    prepareDrag(dragList, true);

                    // Pulsación larga (~360ms) activa selección múltiple sobre este objeto
                    longPressTimer = setTimeout(function () {
                        if (!moved && pressedNodeId === nid && !connectSourceId) {
                            longPressFired = true;
                            multiSelectMode = true;
                            mode = null;
                            setSelection([nid]);
                            renderAll(); renderInspector();
                            vib(22); playFx('select');
                            toast('Selección múltiple activa · Toca más objetos o arrastra un marco', 'info');
                        }
                    }, 360);
                }
                return;
            }

            // 4. Toque sobre un conector
            var eEl = target.closest && target.closest('.dg-edge-g');
            if (eEl) {
                setSelection([]); selectedEdgeId = eEl.getAttribute('data-edge-id'); connectSourceId = null;
                setInspectorOpen(true); renderAll(); renderInspector(); playFx('select'); mode = null; return;
            }

            // 5. Fondo vacío: marco de selección múltiple (si multiSelectMode) o desplazamiento suave (pan)
            if (multiSelectMode) {
                var wp0 = screenToWorld(cx, cy);
                marqueeRect = { x0: wp0.x, y0: wp0.y, x1: wp0.x, y1: wp0.y };
                marqueeNodesFlat = new Float32Array(nodes.length * 4);
                for (var mni = 0; mni < nodes.length; mni++) {
                    marqueeNodesFlat[mni * 4] = nodes[mni].x;
                    marqueeNodesFlat[mni * 4 + 1] = nodes[mni].y;
                    marqueeNodesFlat[mni * 4 + 2] = nodes[mni].w;
                    marqueeNodesFlat[mni * 4 + 3] = nodes[mni].h;
                }
                mode = 'marquee';
                isInteracting = true;
                if (quickFloatEl) quickFloatEl.style.display = 'none';
                return;
            }

            mode = 'pan';
            startCam = { x: cam.x, y: cam.y };
        }

        function processMoveFrame() {
            rafId = null;
            if (!mode || !startScr) return;
            var dx = pendingX - startScr.x, dy = pendingY - startScr.y;

            if (mode === 'pan' && startCam) {
                cam.x = startCam.x + dx;
                cam.y = startCam.y + dy;
                updateViewportTransform();
                return;
            }

            if (mode === 'dragNodes' && dragSnaps && dragStartBox) {
                var rawDx = dx / cam.scale, rawDy = dy / cam.scale;
                var sg = computeSmartGuidesForBox(dragStartBox, dragIdMap, rawDx, rawDy, dragOthersCache);
                lastDragDx = sg.dx;
                lastDragDy = sg.dy;
                activeGuides = sg.guides;

                var tf = 'translate(' + lastDragDx.toFixed(2) + ',' + lastDragDy.toFixed(2) + ')';
                for (var i = 0; i < dragSnaps.length; i++) {
                    var ds = dragSnaps[i];
                    ds.node.x = ds.x + lastDragDx;
                    ds.node.y = ds.y + lastDragDy;
                    if (ds.el) ds.el.setAttribute('transform', tf);
                }
                if (handlesGroup && dragMovesSelection) handlesGroup.setAttribute('transform', tf);
                refreshAffectedEdges(dragIdMap);
                renderGuidesOnly();
                return;
            }

            if (mode === 'resizeSingle' && resizeSnapSingle) {
                var s0 = resizeSnapSingle;
                var n = s0.node;
                var wdx = dx / cam.scale, wdy = dy / cam.scale;
                var newW = s0.w, newH = s0.h;
                var h = activeHandle;

                if (h === 'se') {
                    newW = clamp(s0.w + wdx, 68, 820);
                    newH = clamp(s0.h + wdy, 38, 620);
                    n.x = s0.left + newW / 2;
                    n.y = s0.top + newH / 2;
                } else if (h === 'nw') {
                    newW = clamp(s0.w - wdx, 68, 820);
                    newH = clamp(s0.h - wdy, 38, 620);
                    n.x = s0.right - newW / 2;
                    n.y = s0.bottom - newH / 2;
                } else if (h === 'ne') {
                    newW = clamp(s0.w + wdx, 68, 820);
                    newH = clamp(s0.h - wdy, 38, 620);
                    n.x = s0.left + newW / 2;
                    n.y = s0.bottom - newH / 2;
                } else if (h === 'sw') {
                    newW = clamp(s0.w - wdx, 68, 820);
                    newH = clamp(s0.h + wdy, 38, 620);
                    n.x = s0.right - newW / 2;
                    n.y = s0.top + newH / 2;
                }
                n.w = newW;
                n.h = newH;

                refreshNodeInPlace(n);
                refreshAffectedEdges(resizeIdMap);
                updateHandlesInPlace(); // Actualiza esquinas IN-PLACE sin destruir el objetivo táctil
                showSizeBadge(Math.round(n.w) + ' × ' + Math.round(n.h), n.x, n.y - n.h / 2);
                return;
            }

            if (mode === 'resizeGroup' && resizeGroupSnaps && resizeGroupBox) {
                var bb0 = resizeGroupBox;
                var hg = activeHandle;
                var gdx = dx / cam.scale, gdy = dy / cam.scale;
                var sxSign = (hg === 'ne' || hg === 'se') ? 1 : -1;
                var sySign = (hg === 'sw' || hg === 'se') ? 1 : -1;
                var ax = sxSign > 0 ? bb0.minX : bb0.maxX;
                var ay = sySign > 0 ? bb0.minY : bb0.maxY;

                var targetW = Math.max(96, bb0.w + sxSign * gdx);
                var targetH = Math.max(56, bb0.h + sySign * gdy);
                var scX = clamp(targetW / bb0.w, 0.35, 3.4);
                var scY = clamp(targetH / bb0.h, 0.35, 3.4);

                for (var gi = 0; gi < resizeGroupSnaps.length; gi++) {
                    var gs = resizeGroupSnaps[gi];
                    gs.node.x = ax + (gs.x - ax) * scX;
                    gs.node.y = ay + (gs.y - ay) * scY;
                    gs.node.w = clamp(gs.w * scX, 68, 820);
                    gs.node.h = clamp(gs.h * scY, 38, 620);
                    refreshNodeInPlace(gs.node);
                }
                refreshAffectedEdges(resizeIdMap);
                updateHandlesInPlace(); // Actualiza marco y esquinas IN-PLACE sin cortar el arrastre táctil
                var bbNow = getSelectionBounds(getSelectedNodes());
                if (bbNow) {
                    var pct = Math.round(((scX + scY) / 2) * 100);
                    showSizeBadge('Grupo · ' + pct + '% (' + Math.round(bbNow.w) + ' × ' + Math.round(bbNow.h) + ')', bbNow.cx, bbNow.minY);
                }
                return;
            }

            if (mode === 'marquee' && marqueeRect) {
                var wp = screenToWorld(pendingX, pendingY);
                marqueeRect.x1 = wp.x;
                marqueeRect.y1 = wp.y;
                renderMarqueeOnly();

                var rx0 = Math.min(marqueeRect.x0, marqueeRect.x1);
                var ry0 = Math.min(marqueeRect.y0, marqueeRect.y1);
                var rx1 = Math.max(marqueeRect.x0, marqueeRect.x1);
                var ry1 = Math.max(marqueeRect.y0, marqueeRect.y1);
                var insideIds = [];
                // Motor Rust WASM: intersección AABB del marco de selección múltiple
                var rustHits = (marqueeNodesFlat && hasRust() && typeof window.EEnigmaTurbo.marqueeHitTest === 'function')
                    ? window.EEnigmaTurbo.marqueeHitTest(marqueeNodesFlat, nodes.length, rx0, ry0, rx1, ry1)
                    : null;
                if (rustHits) {
                    for (var rhi = 0; rhi < rustHits.length; rhi++) {
                        var hitNd = nodes[rustHits[rhi]];
                        if (hitNd) insideIds.push(hitNd.id);
                    }
                } else {
                    for (var mi = 0; mi < nodes.length; mi++) {
                        var mn = nodes[mi];
                        var nl = mn.x - mn.w / 2, nr = mn.x + mn.w / 2, nt = mn.y - mn.h / 2, nb = mn.y + mn.h / 2;
                        if (nr >= rx0 && nl <= rx1 && nb >= ry0 && nt <= ry1) insideIds.push(mn.id);
                    }
                }
                setSelection(insideIds);
                renderHandles();
            }
        }

        function onMove(cx, cy) {
            if (!mode || !startScr) return;
            var dx = cx - startScr.x, dy = cy - startScr.y;
            if (!moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
                moved = true;
                clearLongPress();
                if (mode === 'dragNodes' || mode === 'pan') {
                    isInteracting = true;
                    if (quickFloatEl) quickFloatEl.style.display = 'none';
                    if (mode === 'dragNodes' && dragSnaps) dragSnaps.forEach(function (ds) { if (ds.el) ds.el.classList.add('dragging'); });
                }
            }
            if (!moved && mode !== 'resizeSingle' && mode !== 'resizeGroup') return;
            pendingX = cx; pendingY = cy;
            if (!rafId) rafId = requestAnimationFrame(processMoveFrame);
        }

        function onUp(cx, cy, target) {
            clearLongPress();
            if (rafId) {
                cancelRaf();
                processMoveFrame();
            }
            var prevMode = mode;
            var wasInteracting = isInteracting;
            isInteracting = false;
            hideSizeBadge();

            if (prevMode === 'dragNodes' && moved && dragSnaps) {
                // Ajuste fino suave al soltar (8px) solo si Imán está activo y no hubo guía láser
                if (snapToGrid && !activeGuides.length) {
                    var dSnapX = snapFine(dragStartBox.cx + lastDragDx) - (dragStartBox.cx + lastDragDx);
                    var dSnapY = snapFine(dragStartBox.cy + lastDragDy) - (dragStartBox.cy + lastDragDy);
                    dragSnaps.forEach(function (ds) {
                        ds.node.x = Math.round((ds.node.x + dSnapX) * 10) / 10;
                        ds.node.y = Math.round((ds.node.y + dSnapY) * 10) / 10;
                    });
                }
                activeGuides = [];
                renderAll();
                renderInspector();
                pushHistory();
            } else if ((prevMode === 'resizeSingle' || prevMode === 'resizeGroup') && moved) {
                if (snapToGrid) {
                    if (prevMode === 'resizeSingle' && resizeSnapSingle) {
                        var rn = resizeSnapSingle.node;
                        rn.w = clamp(snapFine(rn.w), 68, 820);
                        rn.h = clamp(snapFine(rn.h), 38, 620);
                    }
                }
                renderAll();
                renderInspector();
                pushHistory();
            } else if (prevMode === 'marquee') {
                marqueeRect = null;
                renderMarqueeOnly();
                renderAll();
                renderInspector();
                if (selectedNodeIds.length > 0) playFx('select');
            } else if (wasInteracting) {
                renderAll();
            }

            if (!moved && prevMode !== 'pinch' && !longPressFired) {
                var now = Date.now();
                var nEl = target && target.closest ? target.closest('.dg-node-g') : null;
                var nid = nEl ? nEl.getAttribute('data-node-id') : pressedNodeId;

                if (multiSelectMode && nid) {
                    // Toque en modo selección múltiple: añade o quita el objeto del conjunto
                    toggleNodeSelection(nid);
                    renderAll(); renderInspector(); playFx('select');
                } else if (now - lastTapAt < 300 && Math.abs(cx - lastTapX) < 36 && Math.abs(cy - lastTapY) < 36 && lastTapTarget === nid) {
                    lastTapAt = 0;
                    if (nid) openEditNodeTextModal(nid);
                    else if (!connectSourceId && !multiSelectMode) {
                        var wp = screenToWorld(cx, cy);
                        var nn = normalizeNode({ text: 'Nuevo nodo', shape: 'rect', x: wp.x, y: wp.y, color: 'gold' });
                        nodes.push(nn); setSelection([nn.id]); selectedEdgeId = null;
                        pushHistory(); renderAll(); renderInspector(); setInspectorOpen(true); playFx('stamp'); vib(12);
                    }
                } else {
                    lastTapAt = now; lastTapX = cx; lastTapY = cy; lastTapTarget = nid;
                    if (nid) {
                        // Asegura que el trazo dorado del nodo recién tocado se refleje al soltar
                        if (!multiSelectMode && selectedNodeIds.length > 1) {
                            setSelection([nid]);
                        }
                        renderAll(); renderInspector();
                        playFx('select');
                    } else if (prevMode === 'pan' || prevMode === 'marquee') {
                        connectSourceId = null; setSelection([]); selectedEdgeId = null;
                        setInspectorOpen(false); renderAll();
                    }
                }
            }

            mode = null; activeHandle = null; startScr = null; startCam = null;
            dragSnaps = null; dragIdMap = null; dragStartBox = null; dragOthersCache = null; marqueeNodesFlat = null;
            resizeSnapSingle = null; resizeGroupSnaps = null; resizeGroupBox = null; resizeIdMap = null;
            pressedNodeId = null;
            positionQuickFloat();
        }

        var activePtrs = {}; // pointerId -> { x, y }
        var primaryPtrId = null;

        function ptrList() {
            var arr = [];
            for (var k in activePtrs) if (Object.prototype.hasOwnProperty.call(activePtrs, k)) arr.push(activePtrs[k]);
            return arr;
        }

        stageEl.addEventListener('pointerdown', function (e) {
            if (e.button && e.button !== 0) return;
            if (e.target.closest('.dg-quick-float, .dg-minimap-wrap')) return;
            try { stageEl.setPointerCapture(e.pointerId); } catch (err) {}
            cachedStageRect = stageEl.getBoundingClientRect();
            activePtrs[e.pointerId] = { x: e.clientX, y: e.clientY };
            var pts = ptrList();

            if (pts.length === 2) {
                clearLongPress(); cancelRaf();
                if (pinchRaf) { cancelAnimationFrame(pinchRaf); pinchRaf = 0; }
                mode = 'pinch'; moved = true; isInteracting = true;
                if (quickFloatEl) quickFloatEl.style.display = 'none';
                var d0 = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
                var mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
                var r = cachedStageRect;
                pinch0 = { d0: d0, s0: cam.scale, rectLeft: r.left, rectTop: r.top, wx: (mx - r.left - cam.x) / cam.scale, wy: (my - r.top - cam.y) / cam.scale };
                e.preventDefault();
                return;
            }
            if (pts.length === 1) {
                primaryPtrId = e.pointerId;
                e.preventDefault();
                onDown(e.clientX, e.clientY, e.target);
            }
        });

        stageEl.addEventListener('pointermove', function (e) {
            if (!activePtrs[e.pointerId]) return;
            activePtrs[e.pointerId] = { x: e.clientX, y: e.clientY };
            var pts = ptrList();

            if (mode === 'pinch' && pts.length >= 2 && pinch0) {
                e.preventDefault();
                var d1 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                var mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
                cam.scale = clamp(pinch0.s0 * (d1 / pinch0.d0), 0.25, 3.2);
                cam.x = (mx - pinch0.rectLeft) - pinch0.wx * cam.scale;
                cam.y = (my - pinch0.rectTop) - pinch0.wy * cam.scale;
                if (!pinchRaf) {
                    pinchRaf = requestAnimationFrame(function () {
                        pinchRaf = 0;
                        updateViewportTransform();
                    });
                }
                return;
            }
            if (e.pointerId === primaryPtrId && mode && mode !== 'pinch') {
                e.preventDefault();
                onMove(e.clientX, e.clientY);
            }
        });

        function finishPointer(e, isCancel) {
            delete activePtrs[e.pointerId];
            try { if (stageEl.hasPointerCapture && stageEl.hasPointerCapture(e.pointerId)) stageEl.releasePointerCapture(e.pointerId); } catch (err) {}
            var pts = ptrList();

            if (pts.length < 2 && mode === 'pinch') {
                if (pinchRaf) { cancelAnimationFrame(pinchRaf); pinchRaf = 0; }
                isInteracting = false;
                pinch0 = null;
                updateViewportTransform();
                if (pts.length === 0) { mode = null; primaryPtrId = null; }
                return;
            }
            if (pts.length === 0) {
                if (isCancel) {
                    clearLongPress(); cancelRaf();
                    isInteracting = false; hideSizeBadge();
                    mode = null; pinch0 = null; marqueeRect = null; activeGuides = []; primaryPtrId = null;
                    renderAll();
                } else {
                    onUp(e.clientX, e.clientY, e.target);
                    primaryPtrId = null;
                }
            }
        }

        stageEl.addEventListener('pointerup', function (e) { finishPointer(e, false); });
        stageEl.addEventListener('pointercancel', function (e) { finishPointer(e, true); });
    }

    function initDom() {
        if (root) return true;
        root = document.getElementById('diagramOverlay');
        if (!root) return false;

        stageEl = document.getElementById('dgStage');
        svgEl = document.getElementById('dgSvg');
        defsEl = document.getElementById('dgDefs');
        vpGroup = document.getElementById('dgViewport');
        groupsLayer = document.getElementById('dgGroupsLayer');
        edgesGroup = document.getElementById('dgEdgesLayer');
        nodesGroup = document.getElementById('dgNodesLayer');
        guidesGroup = document.getElementById('dgGuidesLayer');
        handlesGroup = document.getElementById('dgHandlesLayer');
        marqueeLayer = document.getElementById('dgMarqueeLayer');
        gridRectEl = document.getElementById('dgGridRect');
        titleBtnEl = document.getElementById('dgTitleBtn');
        statusBadgeEl = document.getElementById('dgStatusBadge');
        zoomLabelEl = document.getElementById('dgZoomLabel');
        undoBtnEl = document.getElementById('dgUndoBtn');
        redoBtnEl = document.getElementById('dgRedoBtn');
        connectHintEl = document.getElementById('dgConnectHint');
        quickFloatEl = document.getElementById('dgQuickFloat');
        sizeBadgeEl = document.getElementById('dgSizeBadge');
        selectModeBtnEl = document.getElementById('dgSelectModeBtn');
        multiBarEl = document.getElementById('dgMultiBar');
        multiInfoEl = document.getElementById('dgMultiInfo');
        inspectorEl = document.getElementById('dgInspector');
        inspectorTitleEl = document.getElementById('dgInspectorTitle');
        inspectorBodyEl = document.getElementById('dgInspectorBody');
        inspTabsEl = document.getElementById('dgInspTabs');
        snapBtnEl = document.getElementById('dgSnapBtn');
        orientBtnEl = document.getElementById('dgOrientBtn');
        themeBtnEl = document.getElementById('dgThemeBtn');
        minimapWrapEl = document.getElementById('dgMinimapWrap');
        minimapSvgEl = document.getElementById('dgMinimapSvg');
        minimapBtnEl = document.getElementById('dgMinimapBtn');

        document.getElementById('dgCloseBtn').addEventListener('click', function () { close(); });
        if (titleBtnEl) titleBtnEl.addEventListener('click', openEditTitleModal);
        document.getElementById('dgExportMenuBtn').addEventListener('click', openExportMenuModal);
        document.getElementById('dgApplyPdfBtn').addEventListener('click', insertDiagramIntoPdf);
        if (selectModeBtnEl) selectModeBtnEl.addEventListener('click', function () {
            multiSelectMode = !multiSelectMode;
            if (!multiSelectMode && selectedNodeIds.length > 1) {
                // Deja el conjunto listo para mover o escalar, o si el usuario quiere limpiar usa Listo
            }
            updateMultiBarUI(); renderHandles(); playFx('tap');
            if (multiSelectMode) toast('Selección múltiple: arrastra un marco o toca varios objetos', 'info');
        });
        var selAllBtn = document.getElementById('dgSelectAllBtn');
        if (selAllBtn) selAllBtn.addEventListener('click', selectAllNodes);
        var alignGrpBtn = document.getElementById('dgAlignGroupBtn');
        if (alignGrpBtn) alignGrpBtn.addEventListener('click', openAlignGroupModal);
        var exitMultiBtn = document.getElementById('dgExitMultiBtn');
        if (exitMultiBtn) exitMultiBtn.addEventListener('click', function () {
            multiSelectMode = false;
            setSelection([]);
            setInspectorOpen(false);
            renderAll(); playFx('close');
        });

        document.getElementById('dgAddBranchBtn').addEventListener('click', addChildBranch);
        document.getElementById('dgAddShapeBtn').addEventListener('click', openShapesGalleryModal);
        var connToolBtn = document.getElementById('dgConnectToolBtn');
        if (connToolBtn) connToolBtn.addEventListener('click', function () { openLinkObjectsModal(); });
        document.getElementById('dgTextGenBtn').addEventListener('click', openTextGeneratorModal);
        document.getElementById('dgAutoLayoutBtn').addEventListener('click', openLayoutModal);
        document.getElementById('dgTemplatesBtn').addEventListener('click', openTemplatesModal);
        document.getElementById('dgSearchBtn').addEventListener('click', openSearchNodeModal);
        document.getElementById('dgFitBtn').addEventListener('click', function () { playFx('tap'); fitToView(); });
        document.getElementById('dgZoomInBtn').addEventListener('click', function () { cam.scale = clamp(cam.scale + 0.22, 0.25, 3.2); updateViewportTransform(); playFx('tap'); });
        document.getElementById('dgZoomOutBtn').addEventListener('click', function () { cam.scale = clamp(cam.scale - 0.22, 0.25, 3.2); updateViewportTransform(); playFx('tap'); });
        if (undoBtnEl) undoBtnEl.addEventListener('click', function () { playFx('undo'); restoreHistory(historyPos - 1); });
        if (redoBtnEl) redoBtnEl.addEventListener('click', function () { playFx('redo'); restoreHistory(historyPos + 1); });

        if (snapBtnEl) snapBtnEl.addEventListener('click', function () { snapToGrid = !snapToGrid; updateThemeUI(); playFx('tap'); });
        if (orientBtnEl) orientBtnEl.addEventListener('click', function () { orientation = orientation === 'landscape' ? 'portrait' : 'landscape'; updateThemeUI(); pushHistory(); playFx('swatch'); });
        if (themeBtnEl) themeBtnEl.addEventListener('click', function () {
            var order = ['dots', 'grid', 'white', 'cream', 'obsidian', 'blueprint'];
            sheetTheme = order[(order.indexOf(sheetTheme) + 1) % order.length];
            updateThemeUI(); pushHistory(); renderAll(); playFx('swatch');
        });
        if (minimapBtnEl) minimapBtnEl.addEventListener('click', function () {
            minimapVisible = !minimapVisible; updateThemeUI(); renderMinimap(); playFx('tap');
        });
        if (minimapWrapEl) minimapWrapEl.addEventListener('click', function () { playFx('tap'); fitToView(); });

        // Menú rápido flotante sobre el nodo o conjunto seleccionado
        if (quickFloatEl) quickFloatEl.addEventListener('click', function (ev) {
            var b = ev.target.closest('button[data-qf]');
            if (!b || !selectedNodeIds.length) return;
            var a = b.getAttribute('data-qf');
            if (a === 'branch') addChildBranch();
            else if (a === 'connect' && selectedNodeId) openLinkObjectsModal(selectedNodeId);
            else if (a === 'linkSelected') openLinkObjectsModal(selectedNodeIds[0], selectedNodeIds[1]);
            else if (a === 'edit' && selectedNodeId) openEditNodeTextModal(selectedNodeId);
            else if (a === 'align') openAlignGroupModal();
            else if (a === 'style') { setInspectorOpen(!inspectorOpen); renderInspector(); playFx('tap'); }
            else if (a === 'dup') duplicateSelected();
            else if (a === 'del') deleteSelection();
        });

        // Pestañas del inspector
        if (inspTabsEl) inspTabsEl.addEventListener('click', function (ev) {
            var b = ev.target.closest('.dg-tab-btn');
            if (!b) return;
            inspectorTab = b.getAttribute('data-tab');
            playFx('tap');
            renderInspector();
        });

        var cConn = document.getElementById('dgCancelConnectBtn');
        if (cConn) cConn.addEventListener('click', function () { connectSourceId = null; renderAll(); playFx('close'); });
        var iClose = document.getElementById('dgInspectorClose');
        if (iClose) iClose.addEventListener('click', function () { setInspectorOpen(false); playFx('close'); });
        if (inspectorBodyEl) inspectorBodyEl.addEventListener('click', handleInspectorClick);

        bindCanvasInteractions();
        return true;
    }

    function open(initialTemplate) {
        if (!initDom()) return false;
        try {
            if (window.EEnigmaStudio && window.EEnigmaStudio.isOpen && window.EEnigmaStudio.isOpen()) window.EEnigmaStudio.close();
            if (window.EEnigmaArchitect && window.EEnigmaArchitect.isOpen && window.EEnigmaArchitect.isOpen()) window.EEnigmaArchitect.close();
        } catch (e) {}

        root.classList.add('active');
        root.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        isOpen = true;

        if (initialTemplate) {
            historyStack = []; historyPos = -1;
            loadTemplate(initialTemplate, true);
        } else if (nodes.length === 0) {
            historyStack = []; historyPos = -1;
            if (!loadDraftIfAny()) loadTemplate('mindmap', true);
            else { pushHistory(); updateThemeUI(); renderAll(); setTimeout(fitToView, 40); }
        } else {
            updateThemeUI(); renderAll(); setTimeout(fitToView, 40);
        }
        playFx('open'); vib(16);
        return true;
    }

    function close(silent) {
        if (!isOpen || !root) return;
        connectSourceId = null;
        multiSelectMode = false;
        marqueeRect = null;
        isInteracting = false;
        hideSizeBadge();
        setInspectorOpen(false);
        root.classList.remove('active');
        root.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        isOpen = false;
        if (!silent) playFx('close');
    }

    function handleBack() {
        if (!isOpen) return false;
        if (connectSourceId) { connectSourceId = null; renderAll(); return true; }
        if (inspectorOpen) { setInspectorOpen(false); return true; }
        if (multiSelectMode || selectedNodeIds.length > 1) {
            multiSelectMode = false; setSelection([]); renderAll(); return true;
        }
        close();
        return true;
    }

    window.EEnigmaDiagram = {
        open: open,
        close: close,
        isOpen: function () { return isOpen; },
        handleBack: handleBack
    };
})();
