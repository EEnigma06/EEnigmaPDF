/* EEnigmaPDF · Studio de Página v1 · Capas, Texto, Figuras, Pluma, Pincel y Escáner · colofón de EEnigma06 */
(function () {
    'use strict';

    var SWATCHES = [
        '#0f172a', '#334155', '#64748b', '#ffffff',
        '#1d4ed8', '#0284c7', '#0d9488', '#16a34a',
        '#65a30d', '#f59e0b', '#ea580c', '#dc2626',
        '#be123c', '#db2777', '#9333ea', '#7c3aed',
        '#78350f', '#000000'
    ];

    var HIGHLIGHT_SWATCHES = [
        '#fef08a', '#bef264', '#67e8f9', '#f9a8d4',
        '#fdba74', '#d8b4fe', '#fca5a5', '#cbd5e1',
        '#fde047', '#4ade80', '#38bdf8', '#fb7185'
    ];

    var PEN_TIPS = [
        { id: 'boligrafo',   label: 'Bolígrafo',  width: 4,  opacity: 1.0 },
        { id: 'estilografo', label: 'Caligrafía', width: 7,  opacity: 1.0 },
        { id: 'plumon',      label: 'Plumón',     width: 14, opacity: 0.90 },
        { id: 'lapiz',       label: 'Lápiz',      width: 5,  opacity: 0.72 }
    ];

    var BRUSH_TIPS = [
        { id: 'marcatextos',      label: 'Marcatextos', width: 28, opacity: 0.42 },
        { id: 'resaltador_suave', label: 'Pincel suave', width: 32, opacity: 0.34 },
        { id: 'subrayador_recto', label: 'Subrayar recto', width: 24, opacity: 0.44 }
    ];

    var DASH_STYLES = [
        { id: 'solid',  label: '─── Sólida' },
        { id: 'dashed', label: '- - Guiones' },
        { id: 'dotted', label: '··· Puntos' }
    ];

    var el = function (id) { return document.getElementById(id); };

    var modal, stageWrap, stageEl, zoomPill, canvas, ctx, pageBadge, prevPageBtn, nextPageBtn, propsBar, layersDrawer, layersList, layerCount;
    var scanOverlay, scanBar, scanStatus, undoBtn, redoBtn;
    var textModal, stArea, stFont, stSize, stColor, stAlign, stBold, stItalic, stBg, stBgColor, stSample, stTitle, stApply;
    var scanModal, scanModalText, scanModalNote;

    var state = {
        pageIndex: -1,
        pageQueue: [],
        queuePos: 0,
        scopeSelected: false,
        baseImg: null,
        baseUrl: '',
        w: 0,
        h: 0,
        layers: [],
        selectedId: null,
        tool: 'select',
        strokeColor: '#dc2626',
        fillColor: '#fde047',
        filled: false,
        strokeWidth: 5,
        opacity: 1,
        penTip: 'boligrafo',
        brushTip: 'marcatextos',
        dashStyle: 'solid',
        doubleArrow: false,
        roundedRect: false,
        undoStack: [],
        redoStack: [],
        textFont: 'sans-serif',
        textSize: 42,
        textColor: '#0f172a',
        textAlign: 'left',
        textOpacity: 1,
        textBold: false,
        textItalic: false,
        textUseBg: false,
        textBgColor: '#fef08a',
        editingTextId: null,
        pendingTextPos: null,
        selectedWords: {},
        scanBlocks: []
    };

    var lastTouchTs = 0;
    var lastTapInfo = { id: null, ts: 0 };

    /* ── Motor de Zoom & Pan GPU Fluido (60-120fps con inercia) ── */
    var V_MIN = 1, V_MAX = 6;
    var view = { scale: 1, tx: 0, ty: 0, baseW: 0, baseH: 0 };
    var viewRaf = 0, animRaf = 0, inertiaRaf = 0;
    var pinchState = null, panState = null;
    var pinchEndTs = 0;
    var emptyTapInfo = { ts: 0, x: 0, y: 0 };

    /* ── Doble Búfer Offscreen + Planificador rAF + Motor Dual (Rust + Blood WASM) en Studio ── */
    var bgCacheCanvas = null, bgCacheCtx = null;
    var bgCacheReady = false, bgCacheAbove = [];
    var drawRaf = 0, drawRafSel = false;
    var studioGuides = { hasGx: false, gx: 0, hasGy: false, gy: 0 };
    var hitRectsBuf = new Float32Array(256);

    function hasRust() { return !!(window.EEnigmaTurbo && window.EEnigmaTurbo.isReady && window.EEnigmaTurbo.isReady()); }
    function hasBlood() { return !!(window.EEnigmaBlood && window.EEnigmaBlood.isReady && window.EEnigmaBlood.isReady()); }

    function clearStudioGuides() {
        studioGuides.hasGx = false;
        studioGuides.hasGy = false;
    }

    function drawStudioGuides() {
        if (!studioGuides.hasGx && !studioGuides.hasGy) return;
        var invZoom = 1 / Math.sqrt(Math.max(1, view.scale));
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(1.2, (state.w / 620) * invZoom);
        ctx.setLineDash([7 * invZoom, 5 * invZoom]);
        if (studioGuides.hasGx) {
            ctx.beginPath();
            ctx.moveTo(studioGuides.gx, 0);
            ctx.lineTo(studioGuides.gx, state.h);
            ctx.stroke();
        }
        if (studioGuides.hasGy) {
            ctx.beginPath();
            ctx.moveTo(0, studioGuides.gy);
            ctx.lineTo(state.w, studioGuides.gy);
            ctx.stroke();
        }
        ctx.restore();
    }

    function invalidateLayerBounds(ly) {
        if (ly) ly._bCache = null;
    }

    function buildOtherLayersRectsFlat(excludeId) {
        var cnt = 0;
        for (var i = 0; i < state.layers.length; i++) {
            var l = state.layers[i];
            if (!l.hidden && l.id !== excludeId) cnt++;
        }
        if (!cnt) return null;
        var arr = new Float32Array(cnt * 4);
        var idx = 0;
        for (var j = 0; j < state.layers.length; j++) {
            var ly = state.layers[j];
            if (ly.hidden || ly.id === excludeId) continue;
            var b = layerBounds(ly);
            arr[idx++] = b.x;
            arr[idx++] = b.y;
            arr[idx++] = b.w;
            arr[idx++] = b.h;
        }
        return arr;
    }

    function clearStaticCache() {
        bgCacheReady = false;
        bgCacheAbove = [];
        clearStudioGuides();
        if (drawRaf) { cancelAnimationFrame(drawRaf); drawRaf = 0; }
    }

    function prepareStaticCache(activeLayerId) {
        if (!state.baseImg || !state.w || !state.h) { bgCacheReady = false; return; }
        if (!bgCacheCanvas) {
            bgCacheCanvas = document.createElement('canvas');
            bgCacheCtx = bgCacheCanvas.getContext('2d');
        }
        if (bgCacheCanvas.width !== state.w || bgCacheCanvas.height !== state.h) {
            bgCacheCanvas.width = state.w;
            bgCacheCanvas.height = state.h;
        }
        bgCacheCtx.clearRect(0, 0, state.w, state.h);
        bgCacheCtx.drawImage(state.baseImg, 0, 0, state.w, state.h);
        bgCacheAbove = [];
        var seenActive = false;
        for (var i = 0; i < state.layers.length; i++) {
            var ly = state.layers[i];
            if (ly.id === activeLayerId) { seenActive = true; continue; }
            if (!seenActive) drawLayer(bgCacheCtx, ly);
            else bgCacheAbove.push(ly);
        }
        bgCacheReady = true;
    }

    function drawSelectionChrome() {
        if (!state.selectedId) return;
        var sel = findLayer(state.selectedId);
        if (!sel || sel.hidden) return;
        var b = layerBounds(sel);
        var invZoom = 1 / Math.sqrt(Math.max(1, view.scale));
        ctx.save();
        ctx.strokeStyle = sel.locked ? '#94a3b8' : '#f59e0b';
        ctx.lineWidth = Math.max(1.8, (state.w / 340) * invZoom);
        ctx.setLineDash([8 * invZoom, 5 * invZoom]);
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.setLineDash([]);
        if (!sel.locked) {
            var hr = Math.max(7, Math.min(16, (state.w / 62) * invZoom));
            var handles = getCornerHandles(b);
            ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
            ctx.shadowBlur = 4 * invZoom;
            for (var hi = 0; hi < handles.length; hi++) {
                var hpt = handles[hi];
                ctx.beginPath();
                ctx.arc(hpt.x, hpt.y, hr, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.lineWidth = Math.max(2, 2.8 * invZoom);
                ctx.strokeStyle = '#f59e0b';
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(hpt.x, hpt.y, hr * 0.34, 0, Math.PI * 2);
                ctx.fillStyle = '#0d0f14';
                ctx.fill();
            }
            ctx.shadowBlur = 0;
        }
        ctx.restore();
    }

    function renderInteractiveFrame(includeSelection) {
        if (!state.baseImg) return;
        if (bgCacheReady && bgCacheCanvas && drag && drag.layer) {
            ctx.clearRect(0, 0, state.w, state.h);
            ctx.drawImage(bgCacheCanvas, 0, 0);
            drawLayer(ctx, drag.layer);
            for (var i = 0; i < bgCacheAbove.length; i++) drawLayer(ctx, bgCacheAbove[i]);
            drawStudioGuides();
            if (includeSelection) drawSelectionChrome();
        } else {
            renderCanvas(includeSelection);
        }
    }

    function scheduleStudioDraw(includeSelection) {
        drawRafSel = includeSelection;
        if (drawRaf) return;
        drawRaf = requestAnimationFrame(function () {
            drawRaf = 0;
            renderInteractiveFrame(drawRafSel);
        });
    }

    function stopViewMotion() {
        if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
        if (inertiaRaf) { cancelAnimationFrame(inertiaRaf); inertiaRaf = 0; }
    }

    function getPanBounds(s) {
        if (!stageWrap) return { mx: 0, my: 0 };
        var vw = stageWrap.clientWidth || 1, vh = stageWrap.clientHeight || 1;
        var bw = view.baseW || (stageEl ? stageEl.offsetWidth : vw) || vw;
        var bh = view.baseH || (stageEl ? stageEl.offsetHeight : vh) || vh;
        return {
            mx: Math.max(0, (bw * s - vw) / 2 + 36),
            my: Math.max(0, (bh * s - vh) / 2 + 36)
        };
    }

    function clampView(allowRubber) {
        if (!allowRubber && view.scale <= 1.002) {
            view.scale = 1; view.tx = 0; view.ty = 0;
            return;
        }
        var b = getPanBounds(Math.max(1, view.scale));
        if (allowRubber) {
            var overX = b.mx + 48, overY = b.my + 48;
            view.tx = Math.max(-overX, Math.min(overX, view.tx));
            view.ty = Math.max(-overY, Math.min(overY, view.ty));
        } else {
            view.tx = Math.max(-b.mx, Math.min(b.mx, view.tx));
            view.ty = Math.max(-b.my, Math.min(b.my, view.ty));
        }
    }

    function applyViewTransform(allowRubber) {
        viewRaf = 0;
        if (!stageEl) return;
        clampView(!!allowRubber);
        stageEl.style.transform = 'translate3d(' + view.tx.toFixed(2) + 'px,' + view.ty.toFixed(2) + 'px,0) scale(' + view.scale.toFixed(4) + ')';
        if (zoomPill) {
            var pct = Math.round(view.scale * 100);
            zoomPill.textContent = pct + '% ⟲';
            zoomPill.classList.toggle('visible', view.scale > 1.03);
        }
    }

    function scheduleView(allowRubber) {
        if (!viewRaf) viewRaf = requestAnimationFrame(function () { applyViewTransform(allowRubber); });
    }

    function animateViewTo(targetScale, targetTx, targetTy, durationMs) {
        stopViewMotion();
        var s0 = view.scale, tx0 = view.tx, ty0 = view.ty;
        var s1 = Math.max(V_MIN, Math.min(V_MAX, targetScale));
        var b = getPanBounds(s1);
        var tx1 = s1 <= 1.002 ? 0 : Math.max(-b.mx, Math.min(b.mx, targetTx));
        var ty1 = s1 <= 1.002 ? 0 : Math.max(-b.my, Math.min(b.my, targetTy));
        var t0 = performance.now();
        var dur = durationMs || 220;
        function step(now) {
            var p = Math.min(1, (now - t0) / dur);
            var ease = 1 - Math.pow(1 - p, 3);
            view.scale = s0 + (s1 - s0) * ease;
            view.tx = tx0 + (tx1 - tx0) * ease;
            view.ty = ty0 + (ty1 - ty0) * ease;
            applyViewTransform(false);
            if (p < 1) animRaf = requestAnimationFrame(step);
            else animRaf = 0;
        }
        animRaf = requestAnimationFrame(step);
    }

    function resetView(animate) {
        stopViewMotion();
        if (animate && (view.scale > 1.01 || Math.abs(view.tx) > 1 || Math.abs(view.ty) > 1)) {
            animateViewTo(1, 0, 0, 210);
        } else {
            view.scale = 1; view.tx = 0; view.ty = 0;
            applyViewTransform(false);
        }
    }

    function zoomAroundClient(targetScale, clientX, clientY, animate) {
        if (!stageWrap) return;
        var next = Math.max(V_MIN, Math.min(V_MAX, targetScale));
        var r = stageWrap.getBoundingClientRect();
        var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var px = (clientX !== undefined ? clientX : cx) - cx;
        var py = (clientY !== undefined ? clientY : cy) - cy;
        var k = next / Math.max(0.01, view.scale);
        var nextTx = px - k * (px - view.tx);
        var nextTy = py - k * (py - view.ty);
        if (animate) {
            animateViewTo(next, nextTx, nextTy, 220);
        } else {
            stopViewMotion();
            view.scale = next; view.tx = nextTx; view.ty = nextTy;
            scheduleView(false);
        }
    }

    function startPanInertia(vx, vy) {
        stopViewMotion();
        if (view.scale <= 1.01) return;
        if (Math.hypot(vx, vy) < 0.08) {
            var b0 = getPanBounds(view.scale);
            if (Math.abs(view.tx) > b0.mx || Math.abs(view.ty) > b0.my) {
                animateViewTo(view.scale, view.tx, view.ty, 180);
            }
            return;
        }
        var lastT = performance.now();
        function step(now) {
            var dt = Math.min(34, Math.max(4, now - lastT));
            lastT = now;
            view.tx += vx * dt;
            view.ty += vy * dt;
            var decay = Math.pow(0.915, dt / 16.67);
            vx *= decay;
            vy *= decay;
            var b = getPanBounds(view.scale);
            if (view.tx > b.mx) { view.tx = b.mx; vx = 0; }
            else if (view.tx < -b.mx) { view.tx = -b.mx; vx = 0; }
            if (view.ty > b.my) { view.ty = b.my; vy = 0; }
            else if (view.ty < -b.my) { view.ty = -b.my; vy = 0; }
            applyViewTransform(false);
            if (Math.hypot(vx, vy) > 0.03) inertiaRaf = requestAnimationFrame(step);
            else inertiaRaf = 0;
        }
        inertiaRaf = requestAnimationFrame(step);
    }

    function touchDist(t0, t1) { return Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY); }
    function touchMid(t0, t1) { return { x: (t0.clientX + t1.clientX) / 2, y: (t0.clientY + t1.clientY) / 2 }; }

    function isLightHex(hex) {
        if (!hex || hex.charAt(0) !== '#' || hex.length < 7) return false;
        var r = parseInt(hex.slice(1, 3), 16) || 0;
        var g = parseInt(hex.slice(3, 5), 16) || 0;
        var b = parseInt(hex.slice(5, 7), 16) || 0;
        return (0.299 * r + 0.587 * g + 0.114 * b) > 210;
    }

    function fillRoundedRect(c, x, y, w, h, r) {
        var rr = Math.min(r, w / 2, h / 2);
        c.beginPath();
        c.moveTo(x + rr, y);
        c.arcTo(x + w, y, x + w, y + h, rr);
        c.arcTo(x + w, y + h, x, y + h, rr);
        c.arcTo(x, y + h, x, y, rr);
        c.arcTo(x, y, x + w, y, rr);
        c.closePath();
        c.fill();
    }

    var uidSeq = 1;
    function nextId() { return 'ly_' + (Date.now().toString(36)) + '_' + (uidSeq++); }
    function cloneLayers(arr) { return JSON.parse(JSON.stringify(arr || [])); }
    function getCtxApi() { return window.__EENIGMA_STUDIO_CTX__; }
    function toast(msg, t) { var a = getCtxApi(); if (a && a.toast) a.toast(msg, t || 'info'); }
    function vib(p) { var a = getCtxApi(); if (a && a.vibrate) a.vibrate(p || 14); }

    function initDom() {
        if (modal) return;
        modal = el('studioModal');
        stageWrap = el('studioStageWrap');
        stageEl = el('studioStage');
        zoomPill = el('studioZoomPill');
        canvas = el('studioCanvas');
        ctx = canvas.getContext('2d');
        pageBadge = el('studioPageBadge');
        propsBar = el('studioPropsBar');
        layersDrawer = el('studioLayersDrawer');
        layersList = el('studioLayersList');
        layerCount = el('studioLayerCount');
        scanOverlay = el('studioScanOverlay');
        scanBar = el('studioScanBar');
        scanStatus = el('studioScanStatus');
        undoBtn = el('studioUndoBtn');
        redoBtn = el('studioRedoBtn');

        textModal = el('studioTextModal');
        stArea = el('stTextArea');
        stFont = el('stFontFamily');
        stSize = el('stFontSize');
        stColor = el('stColor');
        stAlign = el('stAlign');
        stBold = el('stBoldBtn');
        stItalic = el('stItalicBtn');
        stBg = el('stBgBtn');
        stBgColor = el('stBgColor');
        stSample = el('stLiveSample');
        stTitle = el('studioTextModalTitle');
        stApply = el('stApplyBtn');

        scanModal = el('studioScanModal');
        scanModalText = el('studioScanTextArea');
        scanModalNote = el('studioScanModalNote');

        bindUi();
    }

    function pushUndo() {
        state.undoStack.push(cloneLayers(state.layers));
        if (state.undoStack.length > 40) state.undoStack.shift();
        state.redoStack = [];
        syncUndoRedo();
    }
    function syncUndoRedo() {
        if (undoBtn) undoBtn.disabled = state.undoStack.length === 0;
        if (redoBtn) redoBtn.disabled = state.redoStack.length === 0;
    }
    function doUndo() {
        if (state.undoStack.length === 0) return;
        state.redoStack.push(cloneLayers(state.layers));
        state.layers = state.undoStack.pop();
        state.selectedId = null;
        renderAll(); syncUndoRedo(); vib(12);
    }
    function doRedo() {
        if (state.redoStack.length === 0) return;
        state.undoStack.push(cloneLayers(state.layers));
        state.layers = state.redoStack.pop();
        state.selectedId = null;
        renderAll(); syncUndoRedo(); vib(12);
    }

    /* ── Renderizado de capas sobre el canvas (bounds acelerados por Blood WASM + caché) ── */
    function layerBounds(ly) {
        if (ly.type === 'text') {
            var tKey = ly.text + '|' + ly.size + '|' + ly.font + '|' + ly.bold + '|' + ly.italic + '|' + ly.align + '|' + ly.bg + '|' + ly.x + '|' + ly.y;
            if (ly._bCache && ly._bKey === tKey) return ly._bCache;
            ctx.save();
            ctx.font = (ly.italic ? 'italic ' : '') + (ly.bold ? '700 ' : '400 ') + ly.size + 'px ' + ly.font;
            var lines = String(ly.text || '').split('\n');
            var maxW = 24;
            for (var ti = 0; ti < lines.length; ti++) {
                var lw = ctx.measureText(lines[ti]).width;
                if (lw > maxW) maxW = lw;
            }
            ctx.restore();
            var lh = ly.size * 1.24;
            var h = Math.max(ly.size, lines.length * lh);
            var pad = ly.bg ? ly.size * 0.28 : 6;
            var bx = ly.align === 'center' ? ly.x - maxW / 2 : (ly.align === 'right' ? ly.x - maxW : ly.x);
            ly._bCache = { x: bx - pad, y: ly.y - pad, w: maxW + pad * 2, h: h + pad * 2 };
            ly._bKey = tKey;
            return ly._bCache;
        }
        if (ly.type === 'path') {
            var pts = ly.points || [];
            if (pts.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
            if (ly._bCache && ly._bLen === pts.length && ly._bFirstX === pts[0].x && ly._bFirstY === pts[0].y && ly._bLastX === pts[pts.length - 1].x && ly._bLastY === pts[pts.length - 1].y) {
                return ly._bCache;
            }
            var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            var bb = (pts.length >= 12 && hasBlood() && typeof window.EEnigmaBlood.studioPathBounds === 'function')
                ? window.EEnigmaBlood.studioPathBounds(pts) : null;
            if (bb) {
                minX = bb.minX; minY = bb.minY; maxX = bb.maxX; maxY = bb.maxY;
            } else {
                for (var pi = 0; pi < pts.length; pi++) {
                    var p = pts[pi];
                    if (p.x < minX) minX = p.x; if (p.y < minY) minY = p.y;
                    if (p.x > maxX) maxX = p.x; if (p.y > maxY) maxY = p.y;
                }
            }
            var m = Math.max(8, ly.strokeWidth);
            ly._bCache = { x: minX - m, y: minY - m, w: (maxX - minX) + m * 2, h: (maxY - minY) + m * 2 };
            ly._bLen = pts.length;
            ly._bFirstX = pts[0].x; ly._bFirstY = pts[0].y;
            ly._bLastX = pts[pts.length - 1].x; ly._bLastY = pts[pts.length - 1].y;
            return ly._bCache;
        }
        var x1 = ly.x1, y1 = ly.y1, x2 = ly.x2, y2 = ly.y2;
        var lx = Math.min(x1, x2), ty = Math.min(y1, y2);
        var pad2 = Math.max(6, (ly.strokeWidth || 2));
        return { x: lx - pad2, y: ty - pad2, w: Math.abs(x2 - x1) + pad2 * 2, h: Math.abs(y2 - y1) + pad2 * 2 };
    }

    function applyDashStyle(c, style, sw) {
        var w = Math.max(2, sw || 4);
        if (style === 'dashed') c.setLineDash([w * 3.2, w * 2.1]);
        else if (style === 'dotted') c.setLineDash([Math.max(1.5, w * 0.6), w * 1.9]);
        else c.setLineDash([]);
    }

    function strokeSmoothPath(c, pts) {
        c.beginPath();
        c.moveTo(pts[0].x, pts[0].y);
        if (pts.length === 1) {
            c.lineTo(pts[0].x + 0.5, pts[0].y + 0.5);
        } else if (pts.length === 2) {
            c.lineTo(pts[1].x, pts[1].y);
        } else {
            for (var i = 1; i < pts.length - 1; i++) {
                var midX = (pts[i].x + pts[i + 1].x) * 0.5;
                var midY = (pts[i].y + pts[i + 1].y) * 0.5;
                c.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
            }
            var last = pts[pts.length - 1];
            c.lineTo(last.x, last.y);
        }
        c.stroke();
    }

    function drawArrowHead(c, x, y, ang, head, col) {
        c.save();
        c.setLineDash([]);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - head * Math.cos(ang - Math.PI / 6), y - head * Math.sin(ang - Math.PI / 6));
        c.lineTo(x - head * Math.cos(ang + Math.PI / 6), y - head * Math.sin(ang + Math.PI / 6));
        c.closePath();
        c.fillStyle = col;
        c.fill();
        c.restore();
    }

    function drawLayer(c, ly) {
        if (ly.hidden) return;
        c.save();
        c.globalAlpha = ly.opacity !== undefined ? ly.opacity : 1;
        c.strokeStyle = ly.color || '#dc2626';
        c.fillStyle = ly.fillColor || '#fde047';
        c.lineWidth = ly.strokeWidth || 4;
        c.lineCap = 'round';
        c.lineJoin = 'round';

        if (ly.type === 'text') {
            c.font = (ly.italic ? 'italic ' : '') + (ly.bold ? '700 ' : '400 ') + ly.size + 'px ' + ly.font;
            c.textBaseline = 'top';
            c.textAlign = ly.align || 'left';
            var lines = String(ly.text || '').split('\n');
            var lh = ly.size * 1.24;
            if (ly.bg) {
                var maxW = 10;
                lines.forEach(function (ln) { maxW = Math.max(maxW, c.measureText(ln).width); });
                var pad = ly.size * 0.26;
                var rx = ly.align === 'center' ? ly.x - maxW / 2 - pad : (ly.align === 'right' ? ly.x - maxW - pad : ly.x - pad);
                c.fillStyle = ly.bgColor || '#fef08a';
                fillRoundedRect(c, rx, ly.y - pad * 0.85, maxW + pad * 2, lines.length * lh + pad * 1.4, Math.max(4, ly.size * 0.2));
            }
            c.fillStyle = ly.color || '#0f172a';
            lines.forEach(function (ln, i) { c.fillText(ln, ly.x, ly.y + i * lh); });
        } else if (ly.type === 'path') {
            var pts = ly.points || [];
            if (pts.length > 0) {
                var tip = ly.tipStyle || (ly.isBrush ? 'marcatextos' : 'boligrafo');
                if (tip === 'marcatextos' || tip === 'subrayador_recto') {
                    c.globalCompositeOperation = 'multiply';
                    c.lineCap = 'butt';
                    c.lineJoin = 'bevel';
                    strokeSmoothPath(c, pts);
                } else if (tip === 'resaltador_suave') {
                    c.globalCompositeOperation = 'multiply';
                    c.lineCap = 'round';
                    c.shadowColor = ly.color || '#fde047';
                    c.shadowBlur = Math.max(4, (ly.strokeWidth || 20) * 0.35);
                    strokeSmoothPath(c, pts);
                } else if (tip === 'estilografo') {
                    // Estilógrafo caligráfico: grosor variable según ángulo del trazo (~35°)
                    var baseW = ly.strokeWidth || 6;
                    c.lineCap = 'round';
                    if (pts.length === 1) {
                        c.beginPath(); c.arc(pts[0].x, pts[0].y, baseW * 0.5, 0, Math.PI * 2); c.fillStyle = ly.color; c.fill();
                    } else {
                        for (var ci = 1; ci < pts.length; ci++) {
                            var pA = pts[ci - 1], pB = pts[ci];
                            var segAng = Math.atan2(pB.y - pA.y, pB.x - pA.x);
                            var nibFactor = 0.42 + 0.88 * Math.abs(Math.sin(segAng - 0.6));
                            c.lineWidth = Math.max(1.4, baseW * nibFactor);
                            c.beginPath();
                            c.moveTo(pA.x, pA.y);
                            c.lineTo(pB.x, pB.y);
                            c.stroke();
                        }
                    }
                } else if (tip === 'lapiz') {
                    // Lápiz grafito: doble pasada fina ligeramente desplazada para textura orgánica
                    var pw = ly.strokeWidth || 4;
                    c.lineWidth = pw;
                    strokeSmoothPath(c, pts);
                    c.globalAlpha = (ly.opacity !== undefined ? ly.opacity : 0.72) * 0.42;
                    c.lineWidth = Math.max(1, pw * 0.55);
                    c.setLineDash([pw * 0.8, pw * 0.6]);
                    c.translate(0.9, 0.9);
                    strokeSmoothPath(c, pts);
                } else {
                    // Bolígrafo y Plumón con curvas cuadráticas suaves
                    strokeSmoothPath(c, pts);
                }
            }
        } else if (ly.type === 'line') {
            applyDashStyle(c, ly.dashStyle, ly.strokeWidth);
            c.beginPath(); c.moveTo(ly.x1, ly.y1); c.lineTo(ly.x2, ly.y2); c.stroke();
        } else if (ly.type === 'arrow') {
            var ang = Math.atan2(ly.y2 - ly.y1, ly.x2 - ly.x1);
            var head = Math.max(14, (ly.strokeWidth || 4) * 3.8);
            applyDashStyle(c, ly.dashStyle, ly.strokeWidth);
            c.beginPath(); c.moveTo(ly.x1, ly.y1); c.lineTo(ly.x2, ly.y2); c.stroke();
            drawArrowHead(c, ly.x2, ly.y2, ang, head, ly.color || '#dc2626');
            if (ly.doubleArrow) {
                drawArrowHead(c, ly.x1, ly.y1, ang + Math.PI, head, ly.color || '#dc2626');
            }
        } else if (ly.type === 'rect') {
            var rx2 = Math.min(ly.x1, ly.x2), ry2 = Math.min(ly.y1, ly.y2);
            var rw = Math.abs(ly.x2 - ly.x1), rh = Math.abs(ly.y2 - ly.y1);
            applyDashStyle(c, ly.dashStyle, ly.strokeWidth);
            if (ly.rounded) {
                var rRad = Math.min(22, rw * 0.2, rh * 0.2);
                c.beginPath();
                c.moveTo(rx2 + rRad, ry2);
                c.lineTo(rx2 + rw - rRad, ry2);
                c.quadraticCurveTo(rx2 + rw, ry2, rx2 + rw, ry2 + rRad);
                c.lineTo(rx2 + rw, ry2 + rh - rRad);
                c.quadraticCurveTo(rx2 + rw, ry2 + rh, rx2 + rw - rRad, ry2 + rh);
                c.lineTo(rx2 + rRad, ry2 + rh);
                c.quadraticCurveTo(rx2, ry2 + rh, rx2, ry2 + rh - rRad);
                c.lineTo(rx2, ry2 + rRad);
                c.quadraticCurveTo(rx2, ry2, rx2 + rRad, ry2);
                c.closePath();
                if (ly.filled) c.fill();
                c.stroke();
            } else {
                if (ly.filled) c.fillRect(rx2, ry2, rw, rh);
                c.strokeRect(rx2, ry2, rw, rh);
            }
        } else if (ly.type === 'ellipse') {
            var cx = (ly.x1 + ly.x2) / 2, cy = (ly.y1 + ly.y2) / 2;
            var erx = Math.abs(ly.x2 - ly.x1) / 2, ery = Math.abs(ly.y2 - ly.y1) / 2;
            applyDashStyle(c, ly.dashStyle, ly.strokeWidth);
            c.beginPath(); c.ellipse(cx, cy, Math.max(1, erx), Math.max(1, ery), 0, 0, Math.PI * 2);
            if (ly.filled) c.fill();
            c.stroke();
        } else if (ly.type === 'triangle') {
            var tx1 = Math.min(ly.x1, ly.x2), ty1 = Math.min(ly.y1, ly.y2);
            var tx2 = Math.max(ly.x1, ly.x2), ty2 = Math.max(ly.y1, ly.y2);
            applyDashStyle(c, ly.dashStyle, ly.strokeWidth);
            c.beginPath();
            c.moveTo((tx1 + tx2) / 2, ty1); c.lineTo(tx2, ty2); c.lineTo(tx1, ty2); c.closePath();
            if (ly.filled) c.fill();
            c.stroke();
        } else if (ly.type === 'diamond') {
            var dx = (ly.x1 + ly.x2) / 2, dy = (ly.y1 + ly.y2) / 2;
            var dtx = Math.min(ly.x1, ly.x2), dty = Math.min(ly.y1, ly.y2);
            var dbx = Math.max(ly.x1, ly.x2), dby = Math.max(ly.y1, ly.y2);
            applyDashStyle(c, ly.dashStyle, ly.strokeWidth);
            c.beginPath();
            c.moveTo(dx, dty); c.lineTo(dbx, dy); c.lineTo(dx, dby); c.lineTo(dtx, dy); c.closePath();
            if (ly.filled) c.fill();
            c.stroke();
        } else if (ly.type === 'star') {
            var scx = (ly.x1 + ly.x2) / 2, scy = (ly.y1 + ly.y2) / 2;
            var outer = Math.max(8, Math.min(Math.abs(ly.x2 - ly.x1), Math.abs(ly.y2 - ly.y1)) / 2);
            var inner = outer * 0.45;
            applyDashStyle(c, ly.dashStyle, ly.strokeWidth);
            c.beginPath();
            for (var s = 0; s < 10; s++) {
                var rr = s % 2 === 0 ? outer : inner;
                var a = -Math.PI / 2 + s * Math.PI / 5;
                var sx = scx + rr * Math.cos(a), sy = scy + rr * Math.sin(a);
                if (s === 0) c.moveTo(sx, sy); else c.lineTo(sx, sy);
            }
            c.closePath();
            if (ly.filled) c.fill();
            c.stroke();
        }
        c.restore();
    }

    function getCornerHandles(b) {
        return [
            { id: 'nw', x: b.x,       y: b.y },
            { id: 'ne', x: b.x + b.w, y: b.y },
            { id: 'sw', x: b.x,       y: b.y + b.h },
            { id: 'se', x: b.x + b.w, y: b.y + b.h }
        ];
    }

    function renderCanvas(includeSelection) {
        if (!state.baseImg) return;
        ctx.clearRect(0, 0, state.w, state.h);
        ctx.drawImage(state.baseImg, 0, 0, state.w, state.h);
        state.layers.forEach(function (ly) { drawLayer(ctx, ly); });
        if (includeSelection) drawSelectionChrome();
    }

    function renderAll() {
        renderCanvas(true);
        renderLayersPanel();
        renderPropsBar();
        if (layerCount) layerCount.textContent = String(state.layers.length);
    }

    function findLayer(id) {
        for (var i = 0; i < state.layers.length; i++) if (state.layers[i].id === id) return state.layers[i];
        return null;
    }

    function layerLabel(ly) {
        if (ly.type === 'text') return 'T  ' + String(ly.text || '').replace(/\n/g, ' ').slice(0, 18);
        if (ly.type === 'path') {
            var tipNames = {
                boligrafo: 'Bolígrafo', estilografo: 'Caligrafía', plumon: 'Plumón', lapiz: 'Lápiz',
                marcatextos: 'Marcatextos', resaltador_suave: 'Pincel suave', subrayador_recto: 'Subrayado'
            };
            return tipNames[ly.tipStyle] || (ly.isBrush ? 'Marcatextos' : 'Pluma');
        }
        var map = { line: 'Línea', arrow: 'Flecha', rect: 'Rectángulo', ellipse: 'Óvalo', triangle: 'Triángulo', diamond: 'Rombo', star: 'Estrella' };
        return map[ly.type] || 'Capa';
    }

    function reorderLayerRelative(dragId, targetId, placeAboveVisual) {
        if (!dragId || !targetId || dragId === targetId) return false;
        var fromIdx = -1;
        for (var i = 0; i < state.layers.length; i++) {
            if (state.layers[i].id === dragId) { fromIdx = i; break; }
        }
        if (fromIdx < 0) return false;

        pushUndo();
        var item = state.layers.splice(fromIdx, 1)[0];
        var targetIdx = -1;
        for (var j = 0; j < state.layers.length; j++) {
            if (state.layers[j].id === targetId) { targetIdx = j; break; }
        }
        if (targetIdx < 0) {
            state.layers.splice(fromIdx, 0, item);
            state.undoStack.pop();
            return false;
        }
        // Lista visual invertida: arriba = frente (mayor índice en state.layers), abajo = atrás
        var insertAt = placeAboveVisual ? (targetIdx + 1) : targetIdx;
        state.layers.splice(insertAt, 0, item);
        clearStaticCache();
        renderAll();
        syncUndoRedo();
        vib(14);
        return true;
    }

    function bindStudioLayerDrag(listEl) {
        if (!listEl || listEl._dragBound) return;
        listEl._dragBound = true;

        var active = null;

        function clearDropMarks() {
            listEl.querySelectorAll('.drop-above, .drop-below').forEach(function (elM) {
                elM.classList.remove('drop-above', 'drop-below');
            });
        }

        function stopAutoScroll() {
            if (active && active.autoScrollRaf) {
                cancelAnimationFrame(active.autoScrollRaf);
                active.autoScrollRaf = 0;
            }
        }

        function updateDropTarget(clientY) {
            if (!active) return;
            var rows = listEl.querySelectorAll('.studio-layer-row');
            var bestRow = null;
            var bestDist = Infinity;
            var placeAbove = true;

            for (var i = 0; i < rows.length; i++) {
                var rEl = rows[i];
                if (rEl === active.rowEl) continue;
                var rect = rEl.getBoundingClientRect();
                var mid = rect.top + rect.height / 2;
                var d = Math.abs(clientY - mid);
                if (d < bestDist) {
                    bestDist = d;
                    bestRow = rEl;
                    placeAbove = clientY < mid;
                }
            }
            clearDropMarks();
            if (bestRow) {
                bestRow.classList.add(placeAbove ? 'drop-above' : 'drop-below');
                active.targetId = bestRow.getAttribute('data-layer-id');
                active.above = placeAbove;
            } else {
                active.targetId = null;
            }
        }

        listEl.addEventListener('pointerdown', function (e) {
            var handle = e.target.closest('.layer-drag-handle');
            if (!handle) return;
            var row = handle.closest('.studio-layer-row');
            if (!row) return;
            e.preventDefault();
            e.stopPropagation();
            try { handle.setPointerCapture(e.pointerId); } catch (err) {}

            active = {
                ptrId: e.pointerId,
                dragId: row.getAttribute('data-layer-id'),
                rowEl: row,
                handleEl: handle,
                startY: e.clientY,
                lastY: e.clientY,
                targetId: null,
                above: true,
                autoScrollRaf: 0
            };
            row.classList.add('layer-dragging');
            vib(12);
        });

        listEl.addEventListener('pointermove', function (e) {
            if (!active || e.pointerId !== active.ptrId) return;
            e.preventDefault();
            active.lastY = e.clientY;
            var dy = e.clientY - active.startY;
            active.rowEl.style.transform = 'translate3d(0,' + dy.toFixed(1) + 'px,0) scale(1.02)';
            updateDropTarget(e.clientY);

            var lRect = listEl.getBoundingClientRect();
            var edgeZone = 38;
            var speed = 0;
            if (e.clientY < lRect.top + edgeZone) speed = -6;
            else if (e.clientY > lRect.bottom - edgeZone) speed = 6;
            if (speed !== 0 && !active.autoScrollRaf) {
                (function scrollStep() {
                    if (!active) return;
                    var lr = listEl.getBoundingClientRect();
                    var sp = 0;
                    if (active.lastY < lr.top + edgeZone) sp = -6;
                    else if (active.lastY > lr.bottom - edgeZone) sp = 6;
                    if (sp === 0) { active.autoScrollRaf = 0; return; }
                    listEl.scrollTop += sp;
                    updateDropTarget(active.lastY);
                    active.autoScrollRaf = requestAnimationFrame(scrollStep);
                })();
            }
        });

        function finishDrag(e, cancelled) {
            if (!active || e.pointerId !== active.ptrId) return;
            stopAutoScroll();
            try {
                if (active.handleEl && active.handleEl.hasPointerCapture && active.handleEl.hasPointerCapture(e.pointerId)) {
                    active.handleEl.releasePointerCapture(e.pointerId);
                }
            } catch (err) {}
            active.rowEl.classList.remove('layer-dragging');
            active.rowEl.style.transform = '';
            clearDropMarks();
            var dId = active.dragId, tId = active.targetId, ab = active.above;
            active = null;
            if (!cancelled && tId && tId !== dId) {
                reorderLayerRelative(dId, tId, ab);
            }
        }

        listEl.addEventListener('pointerup', function (e) { finishDrag(e, false); });
        listEl.addEventListener('pointercancel', function (e) { finishDrag(e, true); });
    }

    function renderLayersPanel() {
        if (!layersList) return;
        bindStudioLayerDrag(layersList);
        layersList.innerHTML = '';

        if (state.layers.length > 1) {
            var hint = document.createElement('div');
            hint.className = 'arch-drag-hint';
            hint.textContent = 'Arrastra ≡ arriba o abajo para cambiar el orden';
            layersList.appendChild(hint);
        }

        var gripSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="5" y1="7" x2="19" y2="7"/><line x1="5" y1="12" x2="19" y2="12"/><line x1="5" y1="17" x2="19" y2="17"/></svg>';

        for (var i = state.layers.length - 1; i >= 0; i--) {
            (function (ly, idx) {
                var row = document.createElement('div');
                row.className = 'layer-row studio-layer-row' + (ly.id === state.selectedId ? ' selected' : '') + (ly.hidden ? ' is-hidden' : '');
                row.setAttribute('data-layer-id', ly.id);

                var grip = document.createElement('button');
                grip.type = 'button';
                grip.className = 'layer-drag-handle';
                grip.setAttribute('aria-label', 'Arrastrar capa');
                grip.title = 'Arrastra para mover esta capa';
                grip.innerHTML = gripSvg;
                row.appendChild(grip);

                var name = document.createElement('span');
                name.className = 'layer-row-name';
                name.textContent = layerLabel(ly);
                name.onclick = function () { state.selectedId = ly.id; setTool('select'); renderAll(); };

                function lb(cls, txt, title, fn, disabled) {
                    var b = document.createElement('button');
                    b.type = 'button'; b.className = 'layer-row-btn ' + (cls || '');
                    b.textContent = txt; b.setAttribute('aria-label', title);
                    if (disabled) b.disabled = true;
                    b.onclick = function (e) { e.stopPropagation(); fn(); };
                    return b;
                }

                row.appendChild(lb(ly.hidden ? 'off' : '', ly.hidden ? '🙈' : '👁', 'Visibilidad', function () {
                    pushUndo(); ly.hidden = !ly.hidden; renderAll();
                }));
                row.appendChild(name);
                if (ly.type === 'text') {
                    row.appendChild(lb('', '✎', 'Editar texto', function () { openTextModal(ly); }));
                }
                row.appendChild(lb('', '▲', 'Subir capa', function () {
                    if (idx < state.layers.length - 1) {
                        pushUndo();
                        var tmp = state.layers[idx + 1]; state.layers[idx + 1] = ly; state.layers[idx] = tmp;
                        renderAll();
                    }
                }, idx === state.layers.length - 1));
                row.appendChild(lb('', '▼', 'Bajar capa', function () {
                    if (idx > 0) {
                        pushUndo();
                        var tmp = state.layers[idx - 1]; state.layers[idx - 1] = ly; state.layers[idx] = tmp;
                        renderAll();
                    }
                }, idx === 0));
                row.appendChild(lb(ly.locked ? '' : 'off', ly.locked ? '🔒' : '🔓', 'Fijar / Bloquear', function () {
                    pushUndo(); ly.locked = !ly.locked; renderAll();
                }));
                row.appendChild(lb('danger', '🗑', 'Eliminar', function () {
                    pushUndo();
                    state.layers = state.layers.filter(function (x) { return x.id !== ly.id; });
                    if (state.selectedId === ly.id) state.selectedId = null;
                    renderAll();
                }));
                layersList.appendChild(row);
            })(state.layers[i], i);
        }

        var baseRow = document.createElement('div');
        baseRow.className = 'layer-row base';
        baseRow.innerHTML = '<span style="width:26px;text-align:center;">📄</span><span class="layer-row-name">Fondo PDF (Pág. ' + (state.pageIndex + 1) + ')</span><span style="font-size:0.75em;">🔒</span>';
        layersList.appendChild(baseRow);
    }

    var TOOL_HINTS = {
        select:   ['↖ Mover y editar objetos', 'Toca cualquier elemento agregado en Studio para moverlo o redimensionarlo con los tiradores. Haz doble toque sobre un texto para editar su contenido. Pellizca con dos dedos para acercar o alejar.'],
        text:     ['T Insertar texto profesional', 'Pulsa "+ Nuevo texto" en la barra superior o toca directamente el punto de la página donde quieres escribir. Puedes elegir tipografía, color, negrita, cursiva y fondo resaltado.'],
        pen:      ['🖊 Pluma de tinta fluida', 'Desliza un dedo sobre la página para escribir o firmar con trazo fino y suave. Usa la barra superior para cambiar el color, grosor y opacidad.'],
        brush:    ['🖌 Pincel / Resaltador', 'Ideal para subrayar o resaltar párrafos importantes con trazo grueso y semitransparente. Ajusta color y grosor arriba.'],
        line:     ['╱ Línea recta', 'Arrastra desde el punto inicial hasta el final para dibujar una línea recta precisa.'],
        arrow:    ['➜ Flecha indicadora', 'Arrastra sobre la página para trazar una flecha que señale datos, firmas o correcciones.'],
        rect:     ['▭ Rectángulo / Marco', 'Arrastra para crear un recuadro o marco. Activa "Relleno" arriba si quieres cubrir o destacar una zona.'],
        ellipse:  ['◯ Óvalo / Círculo', 'Arrastra para encerrar fechas, números o logos con un círculo u óvalo.'],
        triangle: ['△ Triángulo', 'Arrastra sobre la hoja para insertar un triángulo vectorial redimensionable.'],
        diamond:  ['◇ Rombo', 'Arrastra para dibujar un rombo en diagramas o señalizaciones.'],
        star:     ['☆ Estrella', 'Arrastra para colocar una estrella de destacado sobre cualquier parte del documento.'],
        scan:     ['🔍 Texto IA (Copia con OCR local)', 'Detecta texto incrustado del PDF o lee automáticamente texto de hojas escaneadas/fotos usando OCR 100% local. Toca los bloques azules para elegir párrafos y pulsa "Copiar".'],
        erase:    ['🧹 Borrador de capas', 'Toca cualquier dibujo, figura o texto agregado en Studio para eliminarlo al instante sin dañar el documento base.']
    };

    function updateStudioHint(toolName) {
        var bar = el('studioHintBar');
        var det = el('studioHintDetails');
        var pair = TOOL_HINTS[toolName] || TOOL_HINTS.select;
        if (bar) bar.textContent = pair[0];
        if (det) det.textContent = pair[1];
    }

    function renderPropsBar() {
        updateStudioHint(state.tool);
        if (!propsBar) return;
        propsBar.classList.remove('sp-pro-mode');
        propsBar.innerHTML = '';
        var sel = state.selectedId ? findLayer(state.selectedId) : null;

        if (state.tool === 'scan') {
            var hint = document.createElement('span');
            hint.className = 'sp-label';
            hint.textContent = state.ocrBusy
                ? '⏳ Analizando texto con OCR local...'
                : (state.scanBlocks.length > 0
                    ? state.scanBlocks.length + ' bloques listos · toca para elegir'
                    : 'Sin texto incrustado · usa OCR local');
            propsBar.appendChild(hint);
            var ocrBtn = makeChip(state.ocrBusy ? '⏳ Leyendo...' : '🔍 Detectar OCR', true, function () { runStudioOcr(true); });
            if (state.ocrBusy) ocrBtn.disabled = true;
            propsBar.appendChild(ocrBtn);
            return;
        }

        if (state.tool === 'erase') {
            var h2 = document.createElement('span'); h2.className = 'sp-label';
            h2.textContent = 'Toca cualquier objeto o trazo en la página para eliminarlo';
            propsBar.appendChild(h2);
            return;
        }

        if (state.tool === 'select' && sel) {
            if (sel.type === 'text') {
                propsBar.appendChild(makeChip('✎ Editar', true, function () { openTextModal(sel); }));
                var tSep0 = document.createElement('span'); tSep0.className = 'sp-sep'; propsBar.appendChild(tSep0);

                SWATCHES.forEach(function (hex) {
                    var sw = document.createElement('button');
                    sw.type = 'button';
                    sw.className = 'sp-swatch' + ((sel.color || '').toLowerCase() === hex ? ' active' : '');
                    sw.style.background = hex;
                    sw.setAttribute('aria-label', 'Color ' + hex);
                    sw.onclick = function () { pushUndo(); sel.color = hex; state.textColor = hex; renderAll(); };
                    propsBar.appendChild(sw);
                });
                var tcp = document.createElement('input'); tcp.type = 'color'; tcp.className = 'sp-color'; tcp.value = sel.color || '#0f172a';
                var tcpUndo = false;
                tcp.oninput = function () {
                    if (!tcpUndo) { pushUndo(); tcpUndo = true; }
                    sel.color = tcp.value; state.textColor = tcp.value; renderCanvas(true);
                };
                propsBar.appendChild(tcp);

                var tSep1 = document.createElement('span'); tSep1.className = 'sp-sep'; propsBar.appendChild(tSep1);

                propsBar.appendChild(makeChip('A−', false, function () {
                    pushUndo(); sel.size = Math.max(10, (sel.size || 42) - 4); state.textSize = sel.size; renderAll();
                }));
                var sv = document.createElement('span'); sv.className = 'sp-size-val'; sv.textContent = (sel.size || 42) + 'px'; propsBar.appendChild(sv);
                propsBar.appendChild(makeChip('A+', false, function () {
                    pushUndo(); sel.size = Math.min(240, (sel.size || 42) + 4); state.textSize = sel.size; renderAll();
                }));

                propsBar.appendChild(makeChip('B', !!sel.bold, function () { pushUndo(); sel.bold = !sel.bold; renderAll(); }));
                propsBar.appendChild(makeChip('I', !!sel.italic, function () { pushUndo(); sel.italic = !sel.italic; renderAll(); }));
                propsBar.appendChild(makeChip('Fondo', !!sel.bg, function () {
                    pushUndo(); sel.bg = !sel.bg; if (!sel.bgColor) sel.bgColor = state.textBgColor; renderAll();
                }));
                if (sel.bg) {
                    var tbgc = document.createElement('input'); tbgc.type = 'color'; tbgc.className = 'sp-color'; tbgc.value = sel.bgColor || '#fef08a';
                    var tbgUndo = false;
                    tbgc.oninput = function () {
                        if (!tbgUndo) { pushUndo(); tbgUndo = true; }
                        sel.bgColor = tbgc.value; state.textBgColor = tbgc.value; renderCanvas(true);
                    };
                    propsBar.appendChild(tbgc);
                }

                var tSep2 = document.createElement('span'); tSep2.className = 'sp-sep'; propsBar.appendChild(tSep2);
            }
            propsBar.appendChild(makeChip(sel.locked ? '🔒 Fijado' : '🔓 Fijar', !!sel.locked, function () {
                pushUndo(); sel.locked = !sel.locked; renderAll();
            }));
            propsBar.appendChild(makeChip('📋 Duplicar', false, function () {
                pushUndo();
                var copy = JSON.parse(JSON.stringify(sel));
                copy.id = nextId(); copy.locked = false;
                if (copy.type === 'text') { copy.x += 24; copy.y += 24; }
                else if (copy.type !== 'path') { copy.x1 += 24; copy.y1 += 24; copy.x2 += 24; copy.y2 += 24; }
                state.layers.push(copy); state.selectedId = copy.id; renderAll();
            }));
            propsBar.appendChild(makeChip('Al frente', false, function () {
                pushUndo();
                state.layers = state.layers.filter(function (x) { return x.id !== sel.id; });
                state.layers.push(sel); renderAll();
            }));
            var del = makeChip('🗑 Eliminar', false, function () {
                pushUndo();
                state.layers = state.layers.filter(function (x) { return x.id !== sel.id; });
                state.selectedId = null; renderAll();
            });
            del.classList.add('danger');
            propsBar.appendChild(del);
            return;
        }

        if (state.tool === 'select') {
            var info = document.createElement('span'); info.className = 'sp-label';
            info.textContent = 'Toca un objeto para mover o redimensionar · Doble toque en texto para editar';
            propsBar.appendChild(info);
            return;
        }

        if (state.tool === 'text') {
            propsBar.appendChild(makeChip('+ Nuevo texto', true, function () {
                state.pendingTextPos = { x: Math.round(state.w * 0.12), y: Math.round(state.h * 0.18) };
                openTextModal(null);
            }));

            var ts0 = document.createElement('span'); ts0.className = 'sp-sep'; propsBar.appendChild(ts0);

            SWATCHES.forEach(function (hex) {
                var sw = document.createElement('button');
                sw.type = 'button';
                sw.className = 'sp-swatch' + (state.textColor.toLowerCase() === hex ? ' active' : '');
                sw.style.background = hex;
                sw.setAttribute('aria-label', 'Color ' + hex);
                sw.onclick = function () { state.textColor = hex; renderPropsBar(); };
                propsBar.appendChild(sw);
            });
            var cpT = document.createElement('input'); cpT.type = 'color'; cpT.className = 'sp-color'; cpT.value = state.textColor;
            cpT.oninput = function () { state.textColor = cpT.value; };
            propsBar.appendChild(cpT);

            var ts1 = document.createElement('span'); ts1.className = 'sp-sep'; propsBar.appendChild(ts1);

            propsBar.appendChild(makeChip('A−', false, function () {
                state.textSize = Math.max(10, state.textSize - 4); renderPropsBar();
            }));
            var szLbl = document.createElement('span'); szLbl.className = 'sp-size-val'; szLbl.textContent = state.textSize + 'px'; propsBar.appendChild(szLbl);
            propsBar.appendChild(makeChip('A+', false, function () {
                state.textSize = Math.min(240, state.textSize + 4); renderPropsBar();
            }));

            propsBar.appendChild(makeChip('B', state.textBold, function () { state.textBold = !state.textBold; renderPropsBar(); }));
            propsBar.appendChild(makeChip('I', state.textItalic, function () { state.textItalic = !state.textItalic; renderPropsBar(); }));
            propsBar.appendChild(makeChip('Fondo', state.textUseBg, function () { state.textUseBg = !state.textUseBg; renderPropsBar(); }));
            if (state.textUseBg) {
                var bgc = document.createElement('input'); bgc.type = 'color'; bgc.className = 'sp-color'; bgc.value = state.textBgColor;
                bgc.oninput = function () { state.textBgColor = bgc.value; };
                propsBar.appendChild(bgc);
            }

            var ts2 = document.createElement('span'); ts2.className = 'sp-sep'; propsBar.appendChild(ts2);

            var tol = document.createElement('span'); tol.className = 'sp-label'; tol.textContent = 'Opac.'; propsBar.appendChild(tol);
            var tor = document.createElement('input'); tor.type = 'range'; tor.className = 'sp-range';
            tor.min = '20'; tor.max = '100'; tor.value = String(Math.round(state.textOpacity * 100));
            tor.oninput = function () { state.textOpacity = (parseInt(tor.value, 10) || 100) / 100; };
            propsBar.appendChild(tor);
            return;
        }

        /* Propiedades avanzadas de Pluma, Marcatextos, Líneas y Figuras (2 filas limpias Pro) */
        propsBar.classList.add('sp-pro-mode');
        var row1 = document.createElement('div'); row1.className = 'sp-row';
        var row2 = document.createElement('div'); row2.className = 'sp-row';

        // 1) Indicador de punta EN VIVO (muestra color + diámetro + opacidad reales)
        var previewWrap = document.createElement('div');
        previewWrap.className = 'sp-tip-preview';
        previewWrap.title = 'Vista previa de punta';
        var previewDot = document.createElement('span');
        previewDot.className = 'sp-tip-dot';
        function syncTipDot() {
            var d = Math.max(4, Math.min(24, state.strokeWidth * (state.tool === 'brush' ? 0.45 : 0.9)));
            previewDot.style.width = d + 'px';
            previewDot.style.height = (state.tool === 'brush' && state.brushTip !== 'resaltador_suave') ? Math.max(6, d * 0.48) + 'px' : d + 'px';
            previewDot.style.borderRadius = (state.tool === 'brush' && state.brushTip !== 'resaltador_suave') ? '3px' : '50%';
            previewDot.style.background = state.strokeColor;
            previewDot.style.opacity = String(state.opacity);
        }
        syncTipDot();
        previewWrap.appendChild(previewDot);
        row1.appendChild(previewWrap);

        // 2) Selector de Puntas (Pluma o Marcatextos) o Estilos de Trazo (Líneas/Figuras)
        if (state.tool === 'pen') {
            PEN_TIPS.forEach(function (tip) {
                row1.appendChild(makeChip(tip.label, state.penTip === tip.id, function () {
                    state.penTip = tip.id;
                    state.strokeWidth = tip.width;
                    state.opacity = tip.opacity;
                    renderPropsBar();
                }));
            });
        } else if (state.tool === 'brush') {
            BRUSH_TIPS.forEach(function (tip) {
                row1.appendChild(makeChip(tip.label, state.brushTip === tip.id, function () {
                    state.brushTip = tip.id;
                    state.strokeWidth = tip.width;
                    state.opacity = tip.opacity;
                    renderPropsBar();
                }));
            });
        } else {
            DASH_STYLES.forEach(function (ds) {
                row1.appendChild(makeChip(ds.label, state.dashStyle === ds.id, function () {
                    state.dashStyle = ds.id;
                    renderPropsBar();
                }));
            });
            if (state.tool === 'arrow') {
                row1.appendChild(makeChip(state.doubleArrow ? '↔ Doble' : '→ Simple', state.doubleArrow, function () {
                    state.doubleArrow = !state.doubleArrow;
                    renderPropsBar();
                }));
            }
            if (state.tool === 'rect') {
                row1.appendChild(makeChip(state.roundedRect ? '▢ Redond.' : '▭ Recto', state.roundedRect, function () {
                    state.roundedRect = !state.roundedRect;
                    renderPropsBar();
                }));
            }
            if (['rect', 'ellipse', 'triangle', 'diamond', 'star'].indexOf(state.tool) >= 0) {
                row1.appendChild(makeChip(state.filled ? '■ Relleno' : '□ Solo borde', state.filled, function () {
                    state.filled = !state.filled;
                    renderPropsBar();
                }));
                if (state.filled) {
                    var fc = document.createElement('input');
                    fc.type = 'color'; fc.className = 'sp-color'; fc.value = state.fillColor;
                    fc.title = 'Color de relleno';
                    fc.oninput = function () { state.fillColor = fc.value; };
                    row1.appendChild(fc);
                }
            }
        }

        // 3) Presets de grosor + Slider Grosor con valor px + Slider Opacidad con valor %
        var sep1 = document.createElement('span'); sep1.className = 'sp-sep'; row1.appendChild(sep1);

        var sizePresets = state.tool === 'brush'
            ? [{ l: 'S', v: 14 }, { l: 'M', v: 26 }, { l: 'L', v: 40 }, { l: 'XL', v: 58 }]
            : [{ l: 'XS', v: 2 }, { l: 'S', v: 5 }, { l: 'M', v: 10 }, { l: 'L', v: 18 }];
        sizePresets.forEach(function (sp) {
            var b = makeChip(sp.l, state.strokeWidth === sp.v, function () {
                state.strokeWidth = sp.v;
                renderPropsBar();
            });
            b.classList.add('sp-size-preset');
            row1.appendChild(b);
        });

        var wBadge = document.createElement('span'); wBadge.className = 'sp-num-badge'; wBadge.textContent = state.strokeWidth + 'px';
        var wr = document.createElement('input'); wr.type = 'range'; wr.className = 'sp-range';
        wr.min = state.tool === 'brush' ? '8' : '1';
        wr.max = state.tool === 'brush' ? '72' : '36';
        wr.value = String(state.strokeWidth);
        wr.oninput = function () {
            state.strokeWidth = parseInt(wr.value, 10) || 4;
            wBadge.textContent = state.strokeWidth + 'px';
            syncTipDot();
        };
        var wl = document.createElement('span'); wl.className = 'sp-label'; wl.textContent = 'Punta';
        row1.appendChild(wl); row1.appendChild(wr); row1.appendChild(wBadge);

        var sep2 = document.createElement('span'); sep2.className = 'sp-sep'; row1.appendChild(sep2);

        var oBadge = document.createElement('span'); oBadge.className = 'sp-num-badge'; oBadge.textContent = Math.round(state.opacity * 100) + '%';
        var or = document.createElement('input'); or.type = 'range'; or.className = 'sp-range';
        or.min = '10'; or.max = '100'; or.value = String(Math.round(state.opacity * 100));
        or.oninput = function () {
            state.opacity = (parseInt(or.value, 10) || 100) / 100;
            oBadge.textContent = Math.round(state.opacity * 100) + '%';
            syncTipDot();
        };
        var ol = document.createElement('span'); ol.className = 'sp-label'; ol.textContent = 'Opac.';
        row1.appendChild(ol); row1.appendChild(or); row1.appendChild(oBadge);

        // 4) Fila 2: Paleta ampliada (18 tintas o 12 neón marcatextos) + selector RGB libre
        var palette = state.tool === 'brush' ? HIGHLIGHT_SWATCHES : SWATCHES;
        var palLbl = document.createElement('span');
        palLbl.className = 'sp-label';
        palLbl.textContent = state.tool === 'brush' ? 'Neón' : 'Tinta';
        row2.appendChild(palLbl);

        palette.forEach(function (hex) {
            var sw = document.createElement('button');
            sw.type = 'button';
            sw.className = 'sp-swatch' + (state.strokeColor.toLowerCase() === hex ? ' active' : '');
            sw.style.background = hex;
            sw.setAttribute('aria-label', 'Color ' + hex);
            sw.onclick = function () { state.strokeColor = hex; renderPropsBar(); };
            row2.appendChild(sw);
        });
        var cp = document.createElement('input');
        cp.type = 'color'; cp.className = 'sp-color'; cp.value = state.strokeColor;
        cp.title = 'Elegir cualquier color personalizado';
        cp.oninput = function () { state.strokeColor = cp.value; syncTipDot(); };
        row2.appendChild(cp);

        propsBar.appendChild(row1);
        propsBar.appendChild(row2);
    }

    function makeChip(label, active, fn) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'sp-chip' + (active ? ' active' : '');
        b.textContent = label; b.onclick = fn;
        return b;
    }

    function setTool(tool) {
        state.tool = tool;
        if (propsBar) propsBar.classList.remove('sp-pro-mode');
        if (tool === 'brush') {
            var bTip = BRUSH_TIPS.filter(function (x) { return x.id === state.brushTip; })[0] || BRUSH_TIPS[0];
            state.strokeWidth = bTip.width;
            state.opacity = bTip.opacity;
            if (HIGHLIGHT_SWATCHES.indexOf(state.strokeColor.toLowerCase()) < 0) state.strokeColor = '#fef08a';
        } else if (tool === 'pen') {
            var pTip = PEN_TIPS.filter(function (x) { return x.id === state.penTip; })[0] || PEN_TIPS[0];
            state.strokeWidth = pTip.width;
            state.opacity = pTip.opacity;
            if (HIGHLIGHT_SWATCHES.indexOf(state.strokeColor.toLowerCase()) >= 0 && state.strokeColor !== '#fde047') {
                state.strokeColor = '#0f172a';
            }
        } else if (tool !== 'select') {
            if (state.opacity < 0.5) state.opacity = 1;
            if (state.strokeWidth > 16) state.strokeWidth = 5;
        }

        modal.querySelectorAll('.studio-tool').forEach(function (btn) {
            btn.classList.toggle('active', btn.getAttribute('data-stool') === tool);
        });

        var isScan = tool === 'scan';
        scanOverlay.style.display = isScan ? 'block' : 'none';
        scanBar.style.display = isScan ? 'flex' : 'none';
        if (isScan) buildScanOverlay();
        renderAll();
    }

    /* ── Interacción Táctil / Ratón en el Canvas (Hit-test Blood WASM + caché rect cero reflow) ── */
    function canvasPoint(e, cachedRect) {
        var r = cachedRect || canvas.getBoundingClientRect();
        var t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
        return {
            x: (t.clientX - r.left) * (state.w / Math.max(1, r.width)),
            y: (t.clientY - r.top) * (state.h / Math.max(1, r.height))
        };
    }

    function hitTest(pt) {
        var n = state.layers.length;
        if (n === 0) return null;
        var tol = Math.max(5, 12 / Math.max(1, view.scale));
        if (hasBlood() && typeof window.EEnigmaBlood.studioHitTest === 'function') {
            var needed = n * 4;
            if (hitRectsBuf.length < needed) hitRectsBuf = new Float32Array(Math.max(needed, hitRectsBuf.length * 2));
            for (var hi = 0; hi < n; hi++) {
                var hly = state.layers[hi];
                var off = hi * 4;
                if (hly.hidden) {
                    hitRectsBuf[off] = 0; hitRectsBuf[off + 1] = 0; hitRectsBuf[off + 2] = -1; hitRectsBuf[off + 3] = 0;
                } else {
                    var hb = layerBounds(hly);
                    hitRectsBuf[off] = hb.x; hitRectsBuf[off + 1] = hb.y; hitRectsBuf[off + 2] = hb.w; hitRectsBuf[off + 3] = hb.h;
                }
            }
            var sub = hitRectsBuf.subarray(0, needed);
            var hitIdx = window.EEnigmaBlood.studioHitTest(sub, pt.x, pt.y, tol);
            if (hitIdx >= 0 && hitIdx < n) return state.layers[hitIdx];
            if (hitIdx === -1) return null;
        }
        for (var i = n - 1; i >= 0; i--) {
            var ly = state.layers[i];
            if (ly.hidden) continue;
            var b = layerBounds(ly);
            if (pt.x >= b.x - tol && pt.x <= b.x + b.w + tol && pt.y >= b.y - tol && pt.y <= b.y + b.h + tol) return ly;
        }
        return null;
    }

    function hitResizeHandle(pt, ly) {
        if (!ly || ly.locked || ly.hidden) return null;
        var b = layerBounds(ly);
        var hs = Math.max(20, Math.max(30, state.w / 26) / Math.sqrt(Math.max(1, view.scale)));
        var handles = getCornerHandles(b);
        var bestId = null, bestD = hs;
        for (var i = 0; i < handles.length; i++) {
            var d = Math.hypot(pt.x - handles[i].x, pt.y - handles[i].y);
            if (d <= bestD) { bestD = d; bestId = handles[i].id; }
        }
        return bestId;
    }

    function cancelAccidentalDrag() {
        if (!drag) return;
        if (Date.now() - (drag.startedAt || 0) < 260) {
            if (drag.mode === 'draw-path' || drag.mode === 'draw-shape') {
                state.layers.pop();
                if (state.undoStack.length) state.undoStack.pop();
                state.selectedId = null;
            } else if ((drag.mode === 'move' || drag.mode === 'resize') && state.undoStack.length) {
                state.layers = state.undoStack.pop();
            }
            renderAll(); syncUndoRedo();
        }
        drag = null;
    }

    function isPointInsideCanvas(clientX, clientY) {
        var r = canvas.getBoundingClientRect();
        return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
    }

    var drag = null;
    var pendingTextTap = null;
    function onPointerDown(e) {
        if (e.target && (e.target.closest('.studio-layers-drawer') || e.target.closest('.studio-zoom-pill'))) return;

        if (e.type === 'touchstart') {
            lastTouchTs = Date.now();
            stopViewMotion();

            /* Pellizco con 2 dedos: zoom + paneo simultáneo desde CUALQUIER herramienta */
            if (e.touches.length >= 2) {
                e.preventDefault();
                cancelAccidentalDrag();
                pendingTextTap = null;
                panState = null;
                var m = touchMid(e.touches[0], e.touches[1]);
                var wr0 = stageWrap ? stageWrap.getBoundingClientRect() : { left: 0, top: 0, width: 1, height: 1 };
                pinchState = {
                    d0: Math.max(1, touchDist(e.touches[0], e.touches[1])),
                    s0: view.scale,
                    sema: view.scale,
                    c0x: m.x, c0y: m.y,
                    tx0: view.tx, ty0: view.ty,
                    cx: wr0.left + wr0.width / 2,
                    cy: wr0.top + wr0.height / 2
                };
                return;
            }

            if (Date.now() - pinchEndTs < 140) return;

            var t0 = e.touches[0];
            var onCanvas = isPointInsideCanvas(t0.clientX, t0.clientY);

            /* En modo Texto IA o tocando fuera de la hoja: paneo táctil fluido + doble toque zoom */
            if (state.tool === 'scan' || !onCanvas) {
                if (state.tool === 'scan' && e.target && e.target.classList.contains('scan-word-box') && view.scale <= 1.02) {
                    return;
                }
                var nowScan = Date.now();
                if (nowScan - emptyTapInfo.ts < 290 && Math.hypot(t0.clientX - emptyTapInfo.x, t0.clientY - emptyTapInfo.y) < 34) {
                    e.preventDefault();
                    emptyTapInfo.ts = 0;
                    if (view.scale > 1.15) resetView(true);
                    else zoomAroundClient(2.6, t0.clientX, t0.clientY, true);
                    vib(14);
                    return;
                }
                emptyTapInfo = { ts: nowScan, x: t0.clientX, y: t0.clientY };
                if (view.scale > 1.01) {
                    panState = {
                        x0: t0.clientX, y0: t0.clientY,
                        tx0: view.tx, ty0: view.ty,
                        lx: t0.clientX, ly: t0.clientY, lt: performance.now(),
                        vx: 0, vy: 0, moved: false
                    };
                }
                return;
            }
        } else if (e.type === 'mousedown') {
            if (Date.now() - lastTouchTs < 450) return;
            if (state.tool === 'scan') return;
            if (!isPointInsideCanvas(e.clientX, e.clientY)) return;
        }

        if (state.tool === 'scan') return;
        e.preventDefault();
        var cachedCanvasRect = canvas.getBoundingClientRect();
        var pt = canvasPoint(e, cachedCanvasRect);

        /* Permitir redimensionar desde cualquiera de las 4 esquinas del objeto seleccionado inmediatamente */
        if (state.tool !== 'erase' && state.selectedId) {
            var activeSel = findLayer(state.selectedId);
            var cornerHit = activeSel ? hitResizeHandle(pt, activeSel) : null;
            if (cornerHit) {
                pushUndo();
                var origPathBB1 = (activeSel.type === 'path' && activeSel.points && activeSel.points.length)
                    ? (hasBlood() ? window.EEnigmaBlood.studioPathBounds(activeSel.points) : null) : null;
                drag = {
                    mode: 'resize',
                    handle: cornerHit,
                    layer: activeSel,
                    sx: pt.x,
                    sy: pt.y,
                    orig: JSON.parse(JSON.stringify(activeSel)),
                    origBounds: layerBounds(activeSel),
                    origPathBB: origPathBB1,
                    canvasRect: cachedCanvasRect,
                    startedAt: Date.now()
                };
                prepareStaticCache(activeSel.id);
                vib(10);
                return;
            }
        }

        if (state.tool === 'text') {
            var tTxt = (e.touches && e.touches[0]) || e;
            pendingTextTap = { pt: pt, x0: tTxt.clientX, y0: tTxt.clientY };
            return;
        }
        if (state.tool === 'erase') {
            var victim = hitTest(pt);
            if (victim && !victim.locked) {
                pushUndo();
                state.layers = state.layers.filter(function (x) { return x.id !== victim.id; });
                if (state.selectedId === victim.id) state.selectedId = null;
                renderAll(); vib(16);
            }
            return;
        }
        if (state.tool === 'select') {
            var cur = state.selectedId ? findLayer(state.selectedId) : null;
            var curHandle = cur ? hitResizeHandle(pt, cur) : null;
            if (cur && curHandle) {
                pushUndo();
                var origPathBB2 = (cur.type === 'path' && cur.points && cur.points.length)
                    ? (hasBlood() ? window.EEnigmaBlood.studioPathBounds(cur.points) : null) : null;
                drag = {
                    mode: 'resize',
                    handle: curHandle,
                    layer: cur,
                    sx: pt.x,
                    sy: pt.y,
                    orig: JSON.parse(JSON.stringify(cur)),
                    origBounds: layerBounds(cur),
                    origPathBB: origPathBB2,
                    canvasRect: cachedCanvasRect,
                    startedAt: Date.now()
                };
                prepareStaticCache(cur.id);
                return;
            }
            var hit = hitTest(pt);
            if (hit) {
                var now = Date.now();
                if (hit.type === 'text' && lastTapInfo.id === hit.id && (now - lastTapInfo.ts) < 340) {
                    lastTapInfo = { id: null, ts: 0 };
                    state.selectedId = hit.id;
                    renderAll();
                    openTextModal(hit);
                    return;
                }
                lastTapInfo = { id: hit.id, ts: now };
                state.selectedId = hit.id;
                if (!hit.locked) {
                    pushUndo();
                    drag = {
                        mode: 'move',
                        layer: hit,
                        sx: pt.x,
                        sy: pt.y,
                        orig: JSON.parse(JSON.stringify(hit)),
                        origBounds: layerBounds(hit),
                        othersFlat: buildOtherLayersRectsFlat(hit.id),
                        canvasRect: cachedCanvasRect,
                        startedAt: Date.now()
                    };
                    prepareStaticCache(hit.id);
                }
                renderAll();
                return;
            }

            /* Espacio vacío en Mover: doble toque para zoom rápido o arrastrar para desplazarse con 1 dedo */
            lastTapInfo = { id: null, ts: 0 };
            state.selectedId = null;
            renderAll();

            var tEmpty = (e.touches && e.touches[0]) || e;
            var nowEmpty = Date.now();
            if (nowEmpty - emptyTapInfo.ts < 290 && Math.hypot(tEmpty.clientX - emptyTapInfo.x, tEmpty.clientY - emptyTapInfo.y) < 34) {
                emptyTapInfo.ts = 0;
                if (view.scale > 1.15) resetView(true);
                else zoomAroundClient(2.6, tEmpty.clientX, tEmpty.clientY, true);
                vib(14);
                return;
            }
            emptyTapInfo = { ts: nowEmpty, x: tEmpty.clientX, y: tEmpty.clientY };

            if (view.scale > 1.01) {
                panState = {
                    x0: tEmpty.clientX, y0: tEmpty.clientY,
                    tx0: view.tx, ty0: view.ty,
                    lx: tEmpty.clientX, ly: tEmpty.clientY, lt: performance.now(),
                    vx: 0, vy: 0, moved: false
                };
            }
            return;
        }

        /* Crear trazo o figura con estilo de punta / línea profesional */
        pushUndo();
        if (state.tool === 'pen' || state.tool === 'brush') {
            var pathLy = {
                id: nextId(),
                type: 'path',
                isBrush: state.tool === 'brush',
                tipStyle: state.tool === 'brush' ? state.brushTip : state.penTip,
                color: state.strokeColor,
                strokeWidth: state.strokeWidth,
                opacity: state.opacity,
                points: [pt]
            };
            state.layers.push(pathLy); state.selectedId = pathLy.id;
            drag = { mode: 'draw-path', layer: pathLy, canvasRect: cachedCanvasRect, startedAt: Date.now() };
            prepareStaticCache(pathLy.id);
        } else {
            var shLy = {
                id: nextId(),
                type: state.tool,
                color: state.strokeColor,
                fillColor: state.fillColor,
                filled: state.filled,
                strokeWidth: state.strokeWidth,
                opacity: state.opacity,
                dashStyle: state.dashStyle,
                doubleArrow: state.doubleArrow,
                rounded: state.roundedRect,
                x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y
            };
            state.layers.push(shLy); state.selectedId = shLy.id;
            drag = { mode: 'draw-shape', layer: shLy, canvasRect: cachedCanvasRect, startedAt: Date.now() };
            prepareStaticCache(shLy.id);
        }
        renderInteractiveFrame(false);
    }

    function onPointerMove(e) {
        if (pinchState && e.touches && e.touches.length >= 2) {
            e.preventDefault();
            var d1 = touchDist(e.touches[0], e.touches[1]);
            var m1 = touchMid(e.touches[0], e.touches[1]);
            var rawScale = pinchState.s0 * (d1 / pinchState.d0);
            /* Suave elasticidad por debajo de 1x y límite fluido hasta V_MAX */
            var bounded = rawScale < V_MIN ? (V_MIN - (V_MIN - rawScale) * 0.25) : Math.min(V_MAX, rawScale);
            bounded = Math.max(0.86, bounded);
            pinchState.sema += (bounded - pinchState.sema) * 0.55;
            var cx = pinchState.cx, cy = pinchState.cy;
            var k = pinchState.sema / Math.max(0.01, pinchState.s0);
            view.scale = pinchState.sema;
            view.tx = (m1.x - cx) - k * ((pinchState.c0x - cx) - pinchState.tx0);
            view.ty = (m1.y - cy) - k * ((pinchState.c0y - cy) - pinchState.ty0);
            scheduleView(true);
            return;
        }

        if (pendingTextTap) {
            var tMove = (e.touches && e.touches[0]) || e;
            if (Math.hypot(tMove.clientX - pendingTextTap.x0, tMove.clientY - pendingTextTap.y0) > 8) {
                var sx0 = pendingTextTap.x0, sy0 = pendingTextTap.y0;
                pendingTextTap = null;
                if (view.scale > 1.01) {
                    panState = {
                        x0: sx0, y0: sy0,
                        tx0: view.tx, ty0: view.ty,
                        lx: tMove.clientX, ly: tMove.clientY, lt: performance.now(),
                        vx: 0, vy: 0, moved: true
                    };
                }
            }
            return;
        }

        if (panState) {
            var tp = (e.touches && e.touches[0]) || e;
            var dxp = tp.clientX - panState.x0, dyp = tp.clientY - panState.y0;
            if (!panState.moved && Math.hypot(dxp, dyp) > 4) panState.moved = true;
            if (panState.moved) {
                e.preventDefault();
                var nowP = performance.now();
                var dtP = Math.max(4, nowP - panState.lt);
                var instVx = (tp.clientX - panState.lx) / dtP;
                var instVy = (tp.clientY - panState.ly) / dtP;
                panState.vx = panState.vx * 0.45 + instVx * 0.55;
                panState.vy = panState.vy * 0.45 + instVy * 0.55;
                panState.lx = tp.clientX; panState.ly = tp.clientY; panState.lt = nowP;
                view.tx = panState.tx0 + dxp;
                view.ty = panState.ty0 + dyp;
                scheduleView(true);
            }
            return;
        }

        if (!drag) return;
        e.preventDefault();
        var pt = canvasPoint(e, drag.canvasRect);
        var ly = drag.layer;

        if (drag.mode === 'draw-path') {
            if (ly.tipStyle === 'subrayador_recto' && ly.points.length > 0) {
                ly.points = [ly.points[0], { x: pt.x, y: ly.points[0].y }];
            } else {
                var prevP = ly.points[ly.points.length - 1];
                var minStep = Math.max(1.6, 2.8 / Math.max(1, view.scale));
                if (!prevP || ((pt.x - prevP.x) * (pt.x - prevP.x) + (pt.y - prevP.y) * (pt.y - prevP.y)) >= minStep * minStep) {
                    ly.points.push(pt);
                    invalidateLayerBounds(ly);
                } else {
                    return;
                }
            }
            scheduleStudioDraw(false);
        } else if (drag.mode === 'draw-shape') {
            ly.x2 = pt.x; ly.y2 = pt.y;
            scheduleStudioDraw(false);
        } else if (drag.mode === 'move') {
            var dx = pt.x - drag.sx, dy = pt.y - drag.sy;
            // Motor Blood WASM: guías magnéticas inteligentes (centro de hoja + capas hermanas)
            if (drag.origBounds && hasBlood() && typeof window.EEnigmaBlood.studioSnapAlign === 'function') {
                var snapTol = Math.max(5, (state.w / 140) / Math.max(1, view.scale));
                var sg = window.EEnigmaBlood.studioSnapAlign(
                    drag.origBounds.x + dx, drag.origBounds.y + dy,
                    drag.origBounds.w, drag.origBounds.h,
                    state.w, state.h, drag.othersFlat, snapTol
                );
                if (sg) {
                    dx += sg.dx; dy += sg.dy;
                    studioGuides.hasGx = sg.hasGx; studioGuides.gx = sg.gx;
                    studioGuides.hasGy = sg.hasGy; studioGuides.gy = sg.gy;
                } else {
                    clearStudioGuides();
                }
            }
            if (ly.type === 'text') {
                ly.x = drag.orig.x + dx; ly.y = drag.orig.y + dy;
                invalidateLayerBounds(ly);
            } else if (ly.type === 'path') {
                // Motor Rust WASM: traslación in-place cero asignaciones GC por cuadro
                if (!hasRust() || !window.EEnigmaTurbo.transformPointsInPlace(drag.orig.points, ly.points, 0, 0, 1, 1, dx, dy)) {
                    for (var mi = 0; mi < drag.orig.points.length; mi++) {
                        ly.points[mi].x = drag.orig.points[mi].x + dx;
                        ly.points[mi].y = drag.orig.points[mi].y + dy;
                    }
                }
                invalidateLayerBounds(ly);
            } else {
                ly.x1 = drag.orig.x1 + dx; ly.y1 = drag.orig.y1 + dy;
                ly.x2 = drag.orig.x2 + dx; ly.y2 = drag.orig.y2 + dy;
            }
            scheduleStudioDraw(true);
        } else if (drag.mode === 'resize') {
            clearStudioGuides();
            var ob = drag.origBounds || layerBounds(drag.orig);
            var hId = drag.handle || 'se';
            var minDim = Math.max(18, state.w / 65);
            var left = ob.x, right = ob.x + ob.w, top = ob.y, bottom = ob.y + ob.h;
            if (hId === 'nw' || hId === 'sw') left = Math.min(pt.x, right - minDim);
            if (hId === 'ne' || hId === 'se') right = Math.max(pt.x, left + minDim);
            if (hId === 'nw' || hId === 'ne') top = Math.min(pt.y, bottom - minDim);
            if (hId === 'sw' || hId === 'se') bottom = Math.max(pt.y, top + minDim);
            var newW = Math.max(minDim, right - left);
            var newH = Math.max(minDim, bottom - top);

            if (ly.type === 'text') {
                var ratioW = newW / Math.max(1, ob.w);
                var ratioH = newH / Math.max(1, ob.h);
                var ratio = Math.max(0.2, Math.min(8, (ratioW + ratioH) * 0.5));
                ly.size = Math.max(10, Math.min(260, Math.round(drag.orig.size * ratio)));
                ly.x = drag.orig.x;
                ly.y = drag.orig.y;
                invalidateLayerBounds(ly);
                var nb = layerBounds(ly);
                // Mantener anclada exactamente la esquina opuesta a la que se arrastra
                if (hId === 'nw' || hId === 'sw') ly.x += (ob.x + ob.w) - (nb.x + nb.w);
                else ly.x += ob.x - nb.x;
                if (hId === 'nw' || hId === 'ne') ly.y += (ob.y + ob.h) - (nb.y + nb.h);
                else ly.y += ob.y - nb.y;
                invalidateLayerBounds(ly);
            } else if (ly.type === 'path') {
                var oPts = drag.orig.points || [];
                if (oPts.length > 0) {
                    var pm = Math.max(8, drag.orig.strokeWidth || 4);
                    var pMinX, pMinY, pMaxX, pMaxY;
                    if (drag.origPathBB) {
                        pMinX = drag.origPathBB.minX; pMinY = drag.origPathBB.minY;
                        pMaxX = drag.origPathBB.maxX; pMaxY = drag.origPathBB.maxY;
                    } else {
                        pMinX = Infinity; pMinY = Infinity; pMaxX = -Infinity; pMaxY = -Infinity;
                        for (var pi = 0; pi < oPts.length; pi++) {
                            if (oPts[pi].x < pMinX) pMinX = oPts[pi].x;
                            if (oPts[pi].y < pMinY) pMinY = oPts[pi].y;
                            if (oPts[pi].x > pMaxX) pMaxX = oPts[pi].x;
                            if (oPts[pi].y > pMaxY) pMaxY = oPts[pi].y;
                        }
                        drag.origPathBB = { minX: pMinX, minY: pMinY, maxX: pMaxX, maxY: pMaxY };
                    }
                    var oSpanX = Math.max(1, pMaxX - pMinX);
                    var oSpanY = Math.max(1, pMaxY - pMinY);
                    var nL = left + pm, nR = Math.max(nL + 4, right - pm);
                    var nT = top + pm, nB = Math.max(nT + 4, bottom - pm);
                    var scX = (nR - nL) / oSpanX;
                    var scY = (nB - nT) / oSpanY;
                    // Motor Rust WASM: escalado in-place cero asignaciones GC por cuadro
                    if (!hasRust() || !window.EEnigmaTurbo.transformPointsInPlace(oPts, ly.points, pMinX, pMinY, scX, scY, nL, nT)) {
                        for (var ri = 0; ri < oPts.length; ri++) {
                            ly.points[ri].x = nL + (oPts[ri].x - pMinX) * scX;
                            ly.points[ri].y = nT + (oPts[ri].y - pMinY) * scY;
                        }
                    }
                    invalidateLayerBounds(ly);
                }
            } else {
                var pad2 = Math.max(6, drag.orig.strokeWidth || 2);
                var nLeft = left + pad2;
                var nRight = Math.max(nLeft + 6, right - pad2);
                var nTop = top + pad2;
                var nBottom = Math.max(nTop + 6, bottom - pad2);
                if (drag.orig.x1 <= drag.orig.x2) { ly.x1 = nLeft; ly.x2 = nRight; }
                else { ly.x1 = nRight; ly.x2 = nLeft; }
                if (drag.orig.y1 <= drag.orig.y2) { ly.y1 = nTop; ly.y2 = nBottom; }
                else { ly.y1 = nBottom; ly.y2 = nTop; }
            }
            scheduleStudioDraw(true);
        }
    }

    function onPointerUp(e) {
        if (pinchState) {
            if (!e || !e.touches || e.touches.length < 2) {
                pinchState = null;
                pinchEndTs = Date.now();
                if (view.scale < 1.03) {
                    resetView(true);
                } else {
                    var b = getPanBounds(view.scale);
                    if (Math.abs(view.tx) > b.mx || Math.abs(view.ty) > b.my) {
                        animateViewTo(view.scale, view.tx, view.ty, 190);
                    } else if (e && e.touches && e.touches.length === 1 && (state.tool === 'select' || state.tool === 'scan')) {
                        /* Transición fluida de 2 dedos a 1 dedo para seguir desplazándote sin cortes */
                        var rem = e.touches[0];
                        panState = {
                            x0: rem.clientX, y0: rem.clientY,
                            tx0: view.tx, ty0: view.ty,
                            lx: rem.clientX, ly: rem.clientY, lt: performance.now(),
                            vx: 0, vy: 0, moved: true
                        };
                    }
                }
            }
            return;
        }

        if (pendingTextTap) {
            var tapPt = pendingTextTap.pt;
            pendingTextTap = null;
            if (Date.now() - pinchEndTs > 150) {
                state.pendingTextPos = tapPt;
                openTextModal(null);
            }
            return;
        }

        if (panState) {
            var p = panState;
            panState = null;
            if (p.moved) {
                var stale = performance.now() - p.lt > 90;
                startPanInertia(stale ? 0 : p.vx, stale ? 0 : p.vy);
            }
            return;
        }

        if (!drag) return;
        clearStaticCache();
        if (drag.mode === 'draw-path' && drag.layer && drag.layer.points && drag.layer.points.length >= 6 &&
            drag.layer.tipStyle !== 'subrayador_recto' && hasRust() &&
            typeof window.EEnigmaTurbo.simplifySmoothPath === 'function') {
            // Motor Rust WASM: simplificación RDP + suavizado Chaikin al finalizar trazo
            var eps = Math.max(1.0, (state.w / 900) * 1.15);
            var passes = drag.layer.tipStyle === 'estilografo' ? 1 : 1;
            var smoothed = window.EEnigmaTurbo.simplifySmoothPath(drag.layer.points, eps, passes);
            if (smoothed && smoothed.length >= 2) {
                drag.layer.points = smoothed;
                invalidateLayerBounds(drag.layer);
            }
        }
        if (drag.mode === 'draw-shape') {
            var ly = drag.layer;
            if (Math.hypot(ly.x2 - ly.x1, ly.y2 - ly.y1) < 6) {
                state.layers.pop(); state.undoStack.pop(); state.selectedId = null;
            }
        }
        drag = null;
        renderAll(); syncUndoRedo();
    }

    /* ── Diálogo de Texto Profesional ── */
    function updateTextSample() {
        stSample.textContent = stArea.value || 'Vista previa de tu texto';
        stSample.style.fontFamily = stFont.value;
        stSample.style.fontSize = Math.min(34, Math.max(14, (parseInt(stSize.value, 10) || 24) * 0.65)) + 'px';
        stSample.style.color = stColor.value;
        stSample.style.fontWeight = state.textBold ? '700' : '400';
        stSample.style.fontStyle = state.textItalic ? 'italic' : 'normal';
        stSample.style.textAlign = stAlign.value;
        if (state.textUseBg) {
            stSample.style.background = stBgColor.value;
        } else {
            stSample.style.background = isLightHex(stColor.value) ? '#1E293B' : '#F8FAFC';
        }
    }

    function openTextModal(layerToEdit) {
        state.editingTextId = layerToEdit ? layerToEdit.id : null;
        stTitle.textContent = layerToEdit ? 'T Editar texto' : 'T Insertar texto';
        stApply.textContent = layerToEdit ? 'Actualizar' : 'Insertar en página';
        stArea.value = layerToEdit ? layerToEdit.text : '';
        stFont.value = layerToEdit ? layerToEdit.font : state.textFont;
        if (!stFont.value) stFont.selectedIndex = 0;
        stSize.value = layerToEdit ? String(layerToEdit.size) : String(state.textSize);
        stColor.value = layerToEdit ? layerToEdit.color : state.textColor;
        stAlign.value = layerToEdit ? layerToEdit.align : state.textAlign;
        state.textBold = layerToEdit ? !!layerToEdit.bold : state.textBold;
        state.textItalic = layerToEdit ? !!layerToEdit.italic : state.textItalic;
        state.textUseBg = layerToEdit ? !!layerToEdit.bg : state.textUseBg;
        stBgColor.value = (layerToEdit && layerToEdit.bgColor) ? layerToEdit.bgColor : state.textBgColor;
        stBold.classList.toggle('active', state.textBold);
        stItalic.classList.toggle('active', state.textItalic);
        stBg.classList.toggle('active', state.textUseBg);
        updateTextSample();
        textModal.classList.add('active');
        setTimeout(function () { stArea.focus(); }, 100);
    }

    function commitTextModal() {
        var txt = stArea.value;
        if (!txt.trim()) { toast('Escribe un texto primero', 'error'); return; }
        var chosenSize = Math.max(10, Math.min(240, parseInt(stSize.value, 10) || state.textSize || 42));
        state.textFont = stFont.value;
        state.textSize = chosenSize;
        state.textColor = stColor.value;
        state.textAlign = stAlign.value;
        state.textBgColor = stBgColor.value;

        pushUndo();
        if (state.editingTextId) {
            var ly = findLayer(state.editingTextId);
            if (ly) {
                ly.text = txt; ly.font = stFont.value;
                ly.size = chosenSize;
                ly.color = stColor.value; ly.align = stAlign.value;
                ly.bold = state.textBold; ly.italic = state.textItalic;
                ly.bg = state.textUseBg; ly.bgColor = stBgColor.value;
                state.selectedId = ly.id;
            }
        } else {
            var pos = state.pendingTextPos || { x: Math.round(state.w * 0.12), y: Math.round(state.h * 0.18) };
            var newLy = {
                id: nextId(), type: 'text', text: txt, font: stFont.value,
                size: chosenSize,
                color: stColor.value, align: stAlign.value,
                bold: state.textBold, italic: state.textItalic,
                bg: state.textUseBg, bgColor: stBgColor.value,
                opacity: state.textOpacity, x: pos.x, y: pos.y
            };
            var b = layerBounds(newLy);
            var margin = 14;
            if (b.x + b.w > state.w - margin) newLy.x -= (b.x + b.w) - (state.w - margin);
            if (b.x < margin) newLy.x += (margin - b.x);
            if (b.y + b.h > state.h - margin) newLy.y -= (b.y + b.h) - (state.h - margin);
            if (b.y < margin) newLy.y += (margin - b.y);

            state.layers.push(newLy);
            state.selectedId = newLy.id;
            state.tool = 'select';
            modal.querySelectorAll('.studio-tool').forEach(function (bBtn) {
                bBtn.classList.toggle('active', bBtn.getAttribute('data-stool') === 'select');
            });
        }
        textModal.classList.remove('active');
        renderAll(); syncUndoRedo(); vib(16);
    }

    /* ── Escáner de Texto estilo Google Lens + OCR 100% Local Mejorado ── */
    function sortBlocksReadingOrder(blocks) {
        if (!blocks || !blocks.length) return [];
        return blocks.slice().sort(function (a, b) {
            var tol = Math.max(0.012, Math.min(a.h || 0.02, b.h || 0.02) * 0.6);
            if (Math.abs(a.y - b.y) > tol) return a.y - b.y;
            return a.x - b.x;
        });
    }

    function runStudioOcr(userTriggered) {
        if (state.ocrBusy) {
            if (userTriggered) toast('OCR ya está analizando esta página...', 'info');
            return;
        }
        var appApi = window.__EENIGMA_APP_API__;
        var ctxApi = getCtxApi();
        if (!appApi || !appApi.runOcr) {
            toast('OCR local requiere la app Android de EEnigmaPDF', 'error');
            return;
        }
        var pg = ctxApi && ctxApi.getPage ? ctxApi.getPage(state.pageIndex) : null;
        var srcUrl = (pg && (pg.baseDataUrl || pg.dataUrl)) || (state.baseImg && state.baseImg.src) || state.baseUrl;
        if (!srcUrl) {
            toast('No hay imagen cargada para OCR', 'error');
            return;
        }

        state.ocrBusy = true;
        var targetPage = state.pageIndex;
        scanStatus.textContent = '⏳ Leyendo texto (OCR 100% local · Dual WASM)...';
        renderPropsBar();

        var spyHud = (window.EEnigmaSpyScan && window.EEnigmaSpyScan.openOverlay)
            ? window.EEnigmaSpyScan.openOverlay({
                title: 'ML.KIT OCR // RECONOCIMIENTO ÓPTICO NEURAL',
                subtitle: 'STUDIO · RUST UNSHARP + BLOOD LUMA + ML KIT OFFLINE',
                imageUrl: srcUrl,
                tagPrefix: 'OCR',
                logs: [
                    '[01] CALIBRANDO PÁGINA ' + (targetPage + 1) + ' EN MOTOR DUAL WASM...',
                    '[02] ANALIZANDO DENSIDAD DE TINTA Y CONTRASTE LOCAL...',
                    '[03] EJECUTANDO RED NEURONAL ML KIT OCR 100% OFFLINE...'
                ]
            })
            : null;

        // Pre-procesado inteligente Dual-Engine para OCR (Blood luma stats + Rust Unsharp Mask)
        var ocrPayloadUrl = srcUrl;
        if (state.baseImg && state.w > 0 && state.h > 0 && hasRust() && hasBlood()) {
            try {
                var tmpC = document.createElement('canvas');
                tmpC.width = state.w; tmpC.height = state.h;
                var tmpCtx = tmpC.getContext('2d');
                tmpCtx.drawImage(state.baseImg, 0, 0, state.w, state.h);
                var idata = tmpCtx.getImageData(0, 0, state.w, state.h);
                var lumaSt = window.EEnigmaBlood.pageLumaStats(idata.data);
                if (lumaSt && lumaSt.inkPermille > 2) {
                    var sharpAmt = lumaSt.avgLuma < 175 ? 0.65 : 0.42;
                    if (window.EEnigmaTurbo.applyUnsharpMask(idata.data, state.w, state.h, sharpAmt, 6)) {
                        tmpCtx.putImageData(idata, 0, 0);
                        ocrPayloadUrl = tmpC.toDataURL('image/jpeg', 0.93);
                        if (spyHud) spyHud.setProgress(48, '[04] REALCE UNSHARP RUST APLICADO (LUMA=' + lumaSt.avgLuma + ')', 'hl');
                    }
                }
            } catch (ocrPrepErr) {}
        } else if (spyHud) {
            spyHud.setProgress(42, '[04] ENVIANDO MATRIZ ÓPTICA A ML KIT OFFLINE...');
        }

        appApi.runOcr(ocrPayloadUrl).then(function (res) {
            state.ocrBusy = false;
            var blocks = sortBlocksReadingOrder((res && res.blocks) || []);
            if (spyHud) {
                blocks.slice(0, 6).forEach(function (b) {
                    spyHud.addReticle({
                        xPct: Math.max(10, Math.min(90, (b.x + b.w * 0.5) * 100)),
                        yPct: Math.max(10, Math.min(90, (b.y + b.h * 0.5) * 100)),
                        wPx: Math.max(34, Math.min(110, Math.round(b.w * 300))),
                        hPx: Math.max(16, Math.min(34, Math.round(b.h * 300))),
                        label: 'TXT·' + String(b.text || '').trim().slice(0, 9).toUpperCase(),
                        cls: ''
                    });
                });
            }
            var doneP = spyHud
                ? spyHud.finish('[05] ✓ OCR COMPLETADO · ' + blocks.length + ' LÍNEAS EXTRAÍDAS', 420)
                : Promise.resolve();
            doneP.then(function () {
                if (!modal || !modal.classList.contains('active') || state.pageIndex !== targetPage) return;
                state.scanBlocks = blocks;
                if (pg) pg.textBlocks = blocks;
                buildScanOverlay(true);
                renderPropsBar();
                if (blocks.length > 0) {
                    toast('OCR completado: ' + blocks.length + ' líneas listas para copiar', 'success');
                } else {
                    toast('No se detectó texto legible en esta página', 'info');
                }
            });
        }).catch(function (err) {
            state.ocrBusy = false;
            if (spyHud) spyHud.close();
            if (!modal || !modal.classList.contains('active')) return;
            scanStatus.textContent = 'Error en OCR local';
            renderPropsBar();
            toast('Error OCR: ' + (err && err.message ? err.message : err), 'error');
        });
    }

    function buildScanOverlay(skipAutoOcr) {
        scanOverlay.innerHTML = '';
        state.selectedWords = {};
        var blocks = sortBlocksReadingOrder(state.scanBlocks || []);
        state.scanBlocks = blocks;
        if (blocks.length === 0) {
            if (!skipAutoOcr && window.__EENIGMA_APP_API__ && window.__EENIGMA_APP_API__.runOcr) {
                runStudioOcr(false);
            } else {
                scanStatus.textContent = 'Sin texto detectado · pulsa "🔍 Detectar OCR"';
            }
            return;
        }
        blocks.forEach(function (b, idx) {
            var d = document.createElement('div');
            d.className = 'scan-word-box';
            d.style.left = (b.x * 100) + '%';
            d.style.top = (b.y * 100) + '%';
            d.style.width = (b.w * 100) + '%';
            d.style.height = (b.h * 100) + '%';
            d.onclick = function (e) {
                e.stopPropagation();
                if (state.selectedWords[idx]) delete state.selectedWords[idx];
                else state.selectedWords[idx] = true;
                d.classList.toggle('selected', !!state.selectedWords[idx]);
                updateScanStatus(); vib(8);
            };
            scanOverlay.appendChild(d);
        });
        updateScanStatus();
    }

    function updateScanStatus() {
        var selCount = Object.keys(state.selectedWords).length;
        scanStatus.textContent = selCount > 0
            ? selCount + ' bloque(s) seleccionado(s)'
            : state.scanBlocks.length + ' bloques detectados';
    }

    function getScanText(all) {
        var blocks = state.scanBlocks || [];
        var chosen = all ? blocks : blocks.filter(function (_, i) { return !!state.selectedWords[i]; });
        if (chosen.length === 0) chosen = blocks;
        var out = [], lastY = -1;
        chosen.forEach(function (b) {
            if (lastY >= 0 && Math.abs(b.y - lastY) > 0.018) out.push('\n');
            else if (out.length > 0) out.push(' ');
            out.push(b.text);
            lastY = b.y;
        });
        return out.join('').trim();
    }

    function copyTextString(text) {
        if (!text) { toast('No hay texto para copiar', 'info'); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
                toast('Texto copiado al portapapeles', 'success');
            }).catch(function () { fallbackCopy(text); });
        } else fallbackCopy(text);
    }
    function fallbackCopy(text) {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); toast('Texto copiado', 'success'); }
        catch (e) { toast('No se pudo copiar', 'error'); }
        document.body.removeChild(ta);
    }

    /* ── Bindings ── */
    function bindUi() {
        prevPageBtn = el('studioPrevPageBtn');
        nextPageBtn = el('studioNextPageBtn');
        if (prevPageBtn) prevPageBtn.onclick = function () { goStudioQueuePage(-1); };
        if (nextPageBtn) nextPageBtn.onclick = function () { goStudioQueuePage(1); };
        el('studioCloseBtn').onclick = close;
        el('studioSaveBtn').onclick = saveAndClose;
        undoBtn.onclick = doUndo;
        redoBtn.onclick = doRedo;
        var sHintBtn = el('studioHintToggle');
        var sHintWrap = el('studioHintWrap');
        if (sHintBtn && sHintWrap) {
            sHintBtn.onclick = function () {
                var exp = sHintWrap.classList.toggle('expanded');
                sHintBtn.textContent = exp ? 'Ocultar ▴' : 'Ver más ▾';
                vib(10);
            };
        }
        el('studioLayersBtn').onclick = function () {
            var open = layersDrawer.classList.toggle('open');
            el('studioLayersBtn').classList.toggle('active', open);
        };
        el('studioLayersCloseBtn').onclick = function () {
            layersDrawer.classList.remove('open');
            el('studioLayersBtn').classList.remove('active');
        };
        el('studioClearLayersBtn').onclick = function () {
            if (state.layers.length === 0) return;
            pushUndo(); state.layers = []; state.selectedId = null; renderAll();
        };

        modal.querySelectorAll('.studio-tool').forEach(function (btn) {
            btn.onclick = function () { setTool(btn.getAttribute('data-stool')); vib(12); };
        });

        stageWrap.addEventListener('mousedown', onPointerDown);
        window.addEventListener('mousemove', onPointerMove);
        window.addEventListener('mouseup', onPointerUp);
        stageWrap.addEventListener('touchstart', onPointerDown, { passive: false });
        stageWrap.addEventListener('touchmove', onPointerMove, { passive: false });
        stageWrap.addEventListener('touchend', onPointerUp);
        stageWrap.addEventListener('touchcancel', onPointerUp);
        stageWrap.addEventListener('wheel', function (e) {
            e.preventDefault();
            var step = e.deltaY > 0 ? -0.35 : 0.35;
            zoomAroundClient(view.scale + step, e.clientX, e.clientY, false);
        }, { passive: false });
        if (zoomPill) {
            zoomPill.onclick = function (e) {
                e.stopPropagation();
                resetView(true);
                vib(12);
            };
        }

        /* Texto */
        [stArea, stFont, stSize, stColor, stAlign, stBgColor].forEach(function (n) {
            n.addEventListener('input', updateTextSample);
            n.addEventListener('change', updateTextSample);
        });
        textModal.querySelectorAll('[data-stcol]').forEach(function (sw) {
            sw.onclick = function () { stColor.value = sw.getAttribute('data-stcol'); updateTextSample(); };
        });
        stBold.onclick = function () { state.textBold = !state.textBold; stBold.classList.toggle('active', state.textBold); updateTextSample(); };
        stItalic.onclick = function () { state.textItalic = !state.textItalic; stItalic.classList.toggle('active', state.textItalic); updateTextSample(); };
        stBg.onclick = function () { state.textUseBg = !state.textUseBg; stBg.classList.toggle('active', state.textUseBg); updateTextSample(); };
        el('stCancelBtn').onclick = function () { textModal.classList.remove('active'); };
        stApply.onclick = commitTextModal;

        /* Escáner */
        el('studioScanAllBtn').onclick = function () {
            var all = state.scanBlocks.length;
            if (Object.keys(state.selectedWords).length === all) state.selectedWords = {};
            else for (var i = 0; i < all; i++) state.selectedWords[i] = true;
            scanOverlay.querySelectorAll('.scan-word-box').forEach(function (elBox, i) {
                elBox.classList.toggle('selected', !!state.selectedWords[i]);
            });
            updateScanStatus();
        };
        el('studioScanCopyBtn').onclick = function () { copyTextString(getScanText(false)); };
        el('studioScanViewBtn').onclick = function () {
            var txt = getScanText(false);
            scanModalText.value = txt;
            scanModalNote.textContent = state.scanBlocks.length > 0
                ? 'Puedes editar, seleccionar una frase o pulsar "Copiar todo".'
                : 'Aún no hay texto detectado. Cierra y pulsa "🔍 Detectar OCR" para leer el texto 100% local.';
            scanModal.classList.add('active');
        };
        el('studioScanModalClose').onclick = function () { scanModal.classList.remove('active'); };
        el('studioScanModalCopy').onclick = function () { copyTextString(scanModalText.value); };
    }

    function updateStudioNavUI() {
        var api = getCtxApi();
        var totalAll = (api && api.getPageCount) ? api.getPageCount() : 1;
        var qLen = state.pageQueue.length || 1;
        var pNum = state.pageIndex + 1;
        if (pageBadge) {
            pageBadge.textContent = (state.scopeSelected && qLen > 1)
                ? ('Pág. ' + pNum + ' (' + (state.queuePos + 1) + '/' + qLen + ' sel.)')
                : ('Pág. ' + pNum + ' / ' + totalAll);
        }
        var showNav = qLen > 1;
        if (prevPageBtn) {
            prevPageBtn.style.display = showNav ? 'inline-flex' : 'none';
            prevPageBtn.disabled = state.queuePos <= 0;
        }
        if (nextPageBtn) {
            nextPageBtn.style.display = showNav ? 'inline-flex' : 'none';
            nextPageBtn.disabled = state.queuePos >= qLen - 1;
        }
    }

    function persistCurrentStudioPage(silent) {
        var api = getCtxApi();
        if (!api || state.pageIndex < 0 || !state.baseImg || !state.w || !state.h) return;
        renderCanvas(false);
        var flatUrl = canvas.toDataURL('image/jpeg', 0.94);
        var orig = api.getPage(state.pageIndex) || {};
        // Preserva intactos todos los metadatos y capas separadas de Modo Arquitecto (sourceDocId, annotations, architectItems)
        api.updatePage(state.pageIndex, Object.assign({}, orig, {
            dataUrl: flatUrl,
            baseDataUrl: state.baseUrl,
            studioPreviewUrl: flatUrl,
            width: state.w,
            height: state.h,
            rotation: orig.rotation || 0,
            layers: cloneLayers(state.layers),
            textBlocks: state.scanBlocks
        }));
        if (!silent) {
            toast('Cambios de Studio guardados en página ' + (state.pageIndex + 1), 'success');
        }
    }

    function loadStudioPageAt(pageIndex, initialMode) {
        var api = getCtxApi();
        if (!api) return;
        var page = api.getPage(pageIndex);
        if (!page) return;

        state.pageIndex = pageIndex;
        state.ocrBusy = false;
        // Studio siempre trabaja en su propia capa sobre la base limpia (sin mezclarse con Arquitecto)
        state.baseUrl = page.baseDataUrl || page.dataUrl;
        state.layers = cloneLayers(page.layers || []);
        state.scanBlocks = page.textBlocks || [];
        state.selectedId = null;
        state.undoStack = [];
        state.redoStack = [];
        updateStudioNavUI();
        layersDrawer.classList.remove('open');
        el('studioLayersBtn').classList.remove('active');

        var img = new Image();
        img.onload = function () {
            state.baseImg = img;
            state.w = img.width;
            state.h = img.height;
            state.textSize = Math.round(Math.max(26, Math.min(64, state.w * 0.04)));
            canvas.width = state.w;
            canvas.height = state.h;
            modal.classList.add('active');
            fitStudioStage();
            syncUndoRedo();
            setTool(initialMode === 'scan' ? 'scan' : 'select');
            vib(16);
        };
        img.src = state.baseUrl;
    }

    function goStudioQueuePage(delta) {
        var nextPos = state.queuePos + delta;
        if (nextPos < 0 || nextPos >= state.pageQueue.length) return;
        persistCurrentStudioPage(true);
        state.queuePos = nextPos;
        loadStudioPageAt(state.pageQueue[state.queuePos], state.tool === 'scan' ? 'scan' : 'select');
    }

    function open(pageIndex, options) {
        // Exclusividad estricta: nunca tener Modo Studio y Modo Arquitecto abiertos a la vez
        if (window.EEnigmaArchitect && window.EEnigmaArchitect.isOpen && window.EEnigmaArchitect.isOpen()) {
            window.EEnigmaArchitect.close();
        }
        initDom();
        var api = getCtxApi();
        if (!api) return;
        options = options || {};

        if (Array.isArray(options.pageQueue) && options.pageQueue.length > 0) {
            state.pageQueue = options.pageQueue.slice();
            var pos = state.pageQueue.indexOf(pageIndex);
            state.queuePos = pos >= 0 ? pos : 0;
            state.scopeSelected = true;
        } else {
            state.pageQueue = [pageIndex];
            state.queuePos = 0;
            state.scopeSelected = false;
        }

        loadStudioPageAt(state.pageQueue[state.queuePos], options.mode);
    }

    function fitStudioStage() {
        var stage = stageEl || el('studioStage');
        var wrap = stageWrap || (stage && stage.parentElement);
        if (!stage || !wrap || !state.w || !state.h) return;
        var availW = Math.max(120, wrap.clientWidth - 20);
        var availH = Math.max(120, wrap.clientHeight - 20);
        var scale = Math.min(availW / state.w, availH / state.h);
        var bw = Math.round(state.w * scale);
        var bh = Math.round(state.h * scale);
        stage.style.width = bw + 'px';
        stage.style.height = bh + 'px';
        view.baseW = bw;
        view.baseH = bh;
        resetView(false);
    }
    window.addEventListener('resize', function () {
        if (modal && modal.classList.contains('active')) fitStudioStage();
    });

    function saveAndClose() {
        persistCurrentStudioPage(false);
        close();
    }

    function close() {
        stopViewMotion();
        clearStaticCache();
        if (bgCacheCanvas) { bgCacheCanvas.width = 1; bgCacheCanvas.height = 1; }
        state.ocrBusy = false;
        pinchState = null; panState = null; drag = null; pendingTextTap = null;
        resetView(false);
        if (textModal) textModal.classList.remove('active');
        if (scanModal) scanModal.classList.remove('active');
        if (modal) modal.classList.remove('active');
        state.baseImg = null;
    }

    function isOpen() {
        return !!(modal && modal.classList.contains('active'));
    }

    function handleBack() {
        if (textModal && textModal.classList.contains('active')) { textModal.classList.remove('active'); return true; }
        if (scanModal && scanModal.classList.contains('active')) { scanModal.classList.remove('active'); return true; }
        if (layersDrawer && layersDrawer.classList.contains('open')) { layersDrawer.classList.remove('open'); el('studioLayersBtn').classList.remove('active'); return true; }
        if (modal && modal.classList.contains('active')) { close(); return true; }
        return false;
    }

    function flushDraft() {
        if (!isOpen() || !state.baseImg) return;
        var api = getCtxApi();
        if (!api) return;
        renderCanvas(false);
        var flatUrl = canvas.toDataURL('image/jpeg', 0.94);
        var orig = api.getPage(state.pageIndex) || {};
        api.updatePage(state.pageIndex, Object.assign({}, orig, {
            dataUrl: flatUrl,
            baseDataUrl: state.baseUrl,
            studioPreviewUrl: flatUrl,
            width: state.w,
            height: state.h,
            rotation: orig.rotation || 0,
            layers: cloneLayers(state.layers),
            textBlocks: state.scanBlocks
        }));
    }

    window.EEnigmaStudio = { open: open, close: close, isOpen: isOpen, flushDraft: flushDraft, handleBack: handleBack };
})();
