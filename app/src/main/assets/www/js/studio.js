/* EEnigmaPDF · Studio de Página v1 · Capas, Texto, Figuras, Pluma, Pincel y Escáner · colofón de EEnigma06 */
(function () {
    'use strict';

    var SWATCHES = ['#0f172a', '#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#ffffff'];

    var el = function (id) { return document.getElementById(id); };

    var modal, stageWrap, stageEl, zoomPill, canvas, ctx, pageBadge, propsBar, layersDrawer, layersList, layerCount;
    var scanOverlay, scanBar, scanStatus, undoBtn, redoBtn;
    var textModal, stArea, stFont, stSize, stColor, stAlign, stBold, stItalic, stBg, stBgColor, stSample, stTitle, stApply;
    var scanModal, scanModalText, scanModalNote;

    var state = {
        pageIndex: -1,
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

    /* ── Renderizado de capas sobre el canvas ── */
    function layerBounds(ly) {
        if (ly.type === 'text') {
            ctx.save();
            ctx.font = (ly.italic ? 'italic ' : '') + (ly.bold ? '700 ' : '400 ') + ly.size + 'px ' + ly.font;
            var lines = String(ly.text || '').split('\n');
            var maxW = 24;
            lines.forEach(function (ln) { maxW = Math.max(maxW, ctx.measureText(ln).width); });
            ctx.restore();
            var lh = ly.size * 1.24;
            var h = Math.max(ly.size, lines.length * lh);
            var pad = ly.bg ? ly.size * 0.28 : 6;
            var bx = ly.align === 'center' ? ly.x - maxW / 2 : (ly.align === 'right' ? ly.x - maxW : ly.x);
            return { x: bx - pad, y: ly.y - pad, w: maxW + pad * 2, h: h + pad * 2 };
        }
        if (ly.type === 'path') {
            var pts = ly.points || [];
            if (pts.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
            var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            pts.forEach(function (p) {
                if (p.x < minX) minX = p.x; if (p.y < minY) minY = p.y;
                if (p.x > maxX) maxX = p.x; if (p.y > maxY) maxY = p.y;
            });
            var m = Math.max(8, ly.strokeWidth);
            return { x: minX - m, y: minY - m, w: (maxX - minX) + m * 2, h: (maxY - minY) + m * 2 };
        }
        var x1 = ly.x1, y1 = ly.y1, x2 = ly.x2, y2 = ly.y2;
        var lx = Math.min(x1, x2), ty = Math.min(y1, y2);
        var pad2 = Math.max(6, (ly.strokeWidth || 2));
        return { x: lx - pad2, y: ty - pad2, w: Math.abs(x2 - x1) + pad2 * 2, h: Math.abs(y2 - y1) + pad2 * 2 };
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
                c.beginPath();
                c.moveTo(pts[0].x, pts[0].y);
                for (var i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
                if (pts.length === 1) c.lineTo(pts[0].x + 0.5, pts[0].y + 0.5);
                c.stroke();
            }
        } else if (ly.type === 'line') {
            c.beginPath(); c.moveTo(ly.x1, ly.y1); c.lineTo(ly.x2, ly.y2); c.stroke();
        } else if (ly.type === 'arrow') {
            var ang = Math.atan2(ly.y2 - ly.y1, ly.x2 - ly.x1);
            var head = Math.max(14, (ly.strokeWidth || 4) * 3.8);
            c.beginPath(); c.moveTo(ly.x1, ly.y1); c.lineTo(ly.x2, ly.y2); c.stroke();
            c.beginPath();
            c.moveTo(ly.x2, ly.y2);
            c.lineTo(ly.x2 - head * Math.cos(ang - Math.PI / 6), ly.y2 - head * Math.sin(ang - Math.PI / 6));
            c.lineTo(ly.x2 - head * Math.cos(ang + Math.PI / 6), ly.y2 - head * Math.sin(ang + Math.PI / 6));
            c.closePath();
            c.fillStyle = ly.color || '#dc2626';
            c.fill();
        } else if (ly.type === 'rect') {
            var rx2 = Math.min(ly.x1, ly.x2), ry2 = Math.min(ly.y1, ly.y2);
            var rw = Math.abs(ly.x2 - ly.x1), rh = Math.abs(ly.y2 - ly.y1);
            if (ly.filled) c.fillRect(rx2, ry2, rw, rh);
            c.strokeRect(rx2, ry2, rw, rh);
        } else if (ly.type === 'ellipse') {
            var cx = (ly.x1 + ly.x2) / 2, cy = (ly.y1 + ly.y2) / 2;
            var erx = Math.abs(ly.x2 - ly.x1) / 2, ery = Math.abs(ly.y2 - ly.y1) / 2;
            c.beginPath(); c.ellipse(cx, cy, Math.max(1, erx), Math.max(1, ery), 0, 0, Math.PI * 2);
            if (ly.filled) c.fill();
            c.stroke();
        } else if (ly.type === 'triangle') {
            var tx1 = Math.min(ly.x1, ly.x2), ty1 = Math.min(ly.y1, ly.y2);
            var tx2 = Math.max(ly.x1, ly.x2), ty2 = Math.max(ly.y1, ly.y2);
            c.beginPath();
            c.moveTo((tx1 + tx2) / 2, ty1); c.lineTo(tx2, ty2); c.lineTo(tx1, ty2); c.closePath();
            if (ly.filled) c.fill();
            c.stroke();
        } else if (ly.type === 'diamond') {
            var dx = (ly.x1 + ly.x2) / 2, dy = (ly.y1 + ly.y2) / 2;
            var dtx = Math.min(ly.x1, ly.x2), dty = Math.min(ly.y1, ly.y2);
            var dbx = Math.max(ly.x1, ly.x2), dby = Math.max(ly.y1, ly.y2);
            c.beginPath();
            c.moveTo(dx, dty); c.lineTo(dbx, dy); c.lineTo(dx, dby); c.lineTo(dtx, dy); c.closePath();
            if (ly.filled) c.fill();
            c.stroke();
        } else if (ly.type === 'star') {
            var scx = (ly.x1 + ly.x2) / 2, scy = (ly.y1 + ly.y2) / 2;
            var outer = Math.max(8, Math.min(Math.abs(ly.x2 - ly.x1), Math.abs(ly.y2 - ly.y1)) / 2);
            var inner = outer * 0.45;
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

    function renderCanvas(includeSelection) {
        if (!state.baseImg) return;
        ctx.clearRect(0, 0, state.w, state.h);
        ctx.drawImage(state.baseImg, 0, 0, state.w, state.h);
        state.layers.forEach(function (ly) { drawLayer(ctx, ly); });

        if (includeSelection && state.selectedId) {
            var sel = findLayer(state.selectedId);
            if (sel && !sel.hidden) {
                var b = layerBounds(sel);
                ctx.save();
                ctx.strokeStyle = sel.locked ? '#f59e0b' : '#3b82f6';
                ctx.lineWidth = Math.max(2, state.w / 320);
                ctx.setLineDash([8, 6]);
                ctx.strokeRect(b.x, b.y, b.w, b.h);
                ctx.setLineDash([]);
                if (!sel.locked && sel.type !== 'path') {
                    var hs = Math.max(14, state.w / 55);
                    ctx.fillStyle = '#3b82f6';
                    ctx.fillRect(b.x + b.w - hs / 2, b.y + b.h - hs / 2, hs, hs);
                    ctx.strokeStyle = '#fff';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(b.x + b.w - hs / 2, b.y + b.h - hs / 2, hs, hs);
                }
                ctx.restore();
            }
        }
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
        if (ly.type === 'path') return (ly.isBrush ? '🖌 Pincel' : '🖊 Pluma');
        var map = { line: '╱ Línea', arrow: '➜ Flecha', rect: '▭ Rectángulo', ellipse: '◯ Óvalo', triangle: '△ Triángulo', diamond: '◇ Rombo', star: '☆ Estrella' };
        return map[ly.type] || 'Capa';
    }

    function renderLayersPanel() {
        if (!layersList) return;
        layersList.innerHTML = '';
        for (var i = state.layers.length - 1; i >= 0; i--) {
            (function (ly, idx) {
                var row = document.createElement('div');
                row.className = 'layer-row' + (ly.id === state.selectedId ? ' selected' : '');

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

    function renderPropsBar() {
        if (!propsBar) return;
        propsBar.innerHTML = '';
        var sel = state.selectedId ? findLayer(state.selectedId) : null;

        if (state.tool === 'scan') {
            var hint = document.createElement('span');
            hint.className = 'sp-label';
            hint.textContent = state.scanBlocks.length > 0
                ? 'Toca los bloques azules para seleccionar y copiar texto'
                : 'Esta página es una imagen sin capa de texto incrustada';
            propsBar.appendChild(hint);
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

        /* Propiedades de dibujo / figuras */
        SWATCHES.forEach(function (hex) {
            var sw = document.createElement('button');
            sw.type = 'button';
            sw.className = 'sp-swatch' + (state.strokeColor.toLowerCase() === hex ? ' active' : '');
            sw.style.background = hex;
            sw.setAttribute('aria-label', 'Color ' + hex);
            sw.onclick = function () { state.strokeColor = hex; renderPropsBar(); };
            propsBar.appendChild(sw);
        });
        var cp = document.createElement('input'); cp.type = 'color'; cp.className = 'sp-color'; cp.value = state.strokeColor;
        cp.oninput = function () { state.strokeColor = cp.value; };
        propsBar.appendChild(cp);

        var sep = document.createElement('span'); sep.className = 'sp-sep'; propsBar.appendChild(sep);

        var wl = document.createElement('span'); wl.className = 'sp-label'; wl.textContent = 'Grosor'; propsBar.appendChild(wl);
        var wr = document.createElement('input'); wr.type = 'range'; wr.className = 'sp-range';
        wr.min = state.tool === 'brush' ? '10' : '2';
        wr.max = state.tool === 'brush' ? '64' : '30';
        wr.value = String(state.strokeWidth);
        wr.oninput = function () { state.strokeWidth = parseInt(wr.value, 10) || 4; };
        propsBar.appendChild(wr);

        var ol = document.createElement('span'); ol.className = 'sp-label'; ol.textContent = 'Opac.'; propsBar.appendChild(ol);
        var or = document.createElement('input'); or.type = 'range'; or.className = 'sp-range';
        or.min = '15'; or.max = '100'; or.value = String(Math.round(state.opacity * 100));
        or.oninput = function () { state.opacity = (parseInt(or.value, 10) || 100) / 100; };
        propsBar.appendChild(or);

        if (['rect', 'ellipse', 'triangle', 'diamond', 'star'].indexOf(state.tool) >= 0) {
            propsBar.appendChild(makeChip(state.filled ? '■ Relleno' : '□ Borde', state.filled, function () {
                state.filled = !state.filled; renderPropsBar();
            }));
            if (state.filled) {
                var fc = document.createElement('input'); fc.type = 'color'; fc.className = 'sp-color'; fc.value = state.fillColor;
                fc.oninput = function () { state.fillColor = fc.value; };
                propsBar.appendChild(fc);
            }
        }
    }

    function makeChip(label, active, fn) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'sp-chip' + (active ? ' active' : '');
        b.textContent = label; b.onclick = fn;
        return b;
    }

    function setTool(tool) {
        state.tool = tool;
        if (tool === 'brush') { state.strokeWidth = 26; state.opacity = 0.38; state.strokeColor = '#fde047'; }
        else if (tool === 'pen') { state.strokeWidth = 4; state.opacity = 1; if (state.strokeColor === '#fde047') state.strokeColor = '#0f172a'; }
        else if (tool !== 'select') { if (state.opacity < 0.5 && tool !== 'brush') state.opacity = 1; if (state.strokeWidth > 16) state.strokeWidth = 5; }

        modal.querySelectorAll('.studio-tool').forEach(function (btn) {
            btn.classList.toggle('active', btn.getAttribute('data-stool') === tool);
        });

        var isScan = tool === 'scan';
        scanOverlay.style.display = isScan ? 'block' : 'none';
        scanBar.style.display = isScan ? 'flex' : 'none';
        if (isScan) buildScanOverlay();
        renderAll();
    }

    /* ── Interacción Táctil / Ratón en el Canvas ── */
    function canvasPoint(e) {
        var r = canvas.getBoundingClientRect();
        var t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
        return {
            x: (t.clientX - r.left) * (state.w / Math.max(1, r.width)),
            y: (t.clientY - r.top) * (state.h / Math.max(1, r.height))
        };
    }

    function hitTest(pt) {
        var tol = Math.max(5, 12 / Math.max(1, view.scale));
        for (var i = state.layers.length - 1; i >= 0; i--) {
            var ly = state.layers[i];
            if (ly.hidden) continue;
            var b = layerBounds(ly);
            if (pt.x >= b.x - tol && pt.x <= b.x + b.w + tol && pt.y >= b.y - tol && pt.y <= b.y + b.h + tol) return ly;
        }
        return null;
    }

    function hitResizeHandle(pt, ly) {
        if (!ly || ly.locked || ly.type === 'path') return false;
        var b = layerBounds(ly);
        var hs = Math.max(16, Math.max(28, state.w / 28) / Math.sqrt(Math.max(1, view.scale)));
        return pt.x >= b.x + b.w - hs && pt.x <= b.x + b.w + hs && pt.y >= b.y + b.h - hs && pt.y <= b.y + b.h + hs;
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
                pinchState = {
                    d0: Math.max(1, touchDist(e.touches[0], e.touches[1])),
                    s0: view.scale,
                    sema: view.scale,
                    c0x: m.x, c0y: m.y,
                    tx0: view.tx, ty0: view.ty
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
        var pt = canvasPoint(e);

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
            if (cur && hitResizeHandle(pt, cur)) {
                pushUndo();
                drag = { mode: 'resize', layer: cur, sx: pt.x, sy: pt.y, orig: JSON.parse(JSON.stringify(cur)), startedAt: Date.now() };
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
                    drag = { mode: 'move', layer: hit, sx: pt.x, sy: pt.y, orig: JSON.parse(JSON.stringify(hit)), startedAt: Date.now() };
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

        /* Crear trazo o figura */
        pushUndo();
        if (state.tool === 'pen' || state.tool === 'brush') {
            var pathLy = {
                id: nextId(), type: 'path', isBrush: state.tool === 'brush',
                color: state.strokeColor, strokeWidth: state.strokeWidth, opacity: state.opacity,
                points: [pt]
            };
            state.layers.push(pathLy); state.selectedId = pathLy.id;
            drag = { mode: 'draw-path', layer: pathLy, startedAt: Date.now() };
        } else {
            var shLy = {
                id: nextId(), type: state.tool,
                color: state.strokeColor, fillColor: state.fillColor, filled: state.filled,
                strokeWidth: state.strokeWidth, opacity: state.opacity,
                x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y
            };
            state.layers.push(shLy); state.selectedId = shLy.id;
            drag = { mode: 'draw-shape', layer: shLy, startedAt: Date.now() };
        }
        renderCanvas(false);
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
            var r = stageWrap.getBoundingClientRect();
            var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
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
        var pt = canvasPoint(e);
        var ly = drag.layer;

        if (drag.mode === 'draw-path') {
            ly.points.push(pt);
            renderCanvas(false);
        } else if (drag.mode === 'draw-shape') {
            ly.x2 = pt.x; ly.y2 = pt.y;
            renderCanvas(false);
        } else if (drag.mode === 'move') {
            var dx = pt.x - drag.sx, dy = pt.y - drag.sy;
            if (ly.type === 'text') { ly.x = drag.orig.x + dx; ly.y = drag.orig.y + dy; }
            else if (ly.type === 'path') {
                ly.points = drag.orig.points.map(function (p) { return { x: p.x + dx, y: p.y + dy }; });
            } else {
                ly.x1 = drag.orig.x1 + dx; ly.y1 = drag.orig.y1 + dy;
                ly.x2 = drag.orig.x2 + dx; ly.y2 = drag.orig.y2 + dy;
            }
            renderCanvas(true);
        } else if (drag.mode === 'resize') {
            if (ly.type === 'text') {
                var delta = ((pt.x - drag.sx) * 0.45) + ((pt.y - drag.sy) * 0.75);
                var factor = Math.max(0.25, 1 + delta / 160);
                ly.size = Math.max(10, Math.min(240, Math.round(drag.orig.size * factor)));
            } else {
                ly.x2 = pt.x; ly.y2 = pt.y;
            }
            renderCanvas(true);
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

    /* ── Escáner de Texto estilo Google Lens ── */
    function buildScanOverlay() {
        scanOverlay.innerHTML = '';
        state.selectedWords = {};
        var blocks = state.scanBlocks || [];
        if (blocks.length === 0) {
            scanStatus.textContent = 'Sin texto incrustado (imagen/escaneo)';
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
        el('studioCloseBtn').onclick = close;
        el('studioSaveBtn').onclick = saveAndClose;
        undoBtn.onclick = doUndo;
        redoBtn.onclick = doRedo;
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
                ? 'Selecciona cualquier parte o pulsa "Copiar todo".'
                : 'Esta página es una imagen/escaneo sin capa de texto incrustada. Puedes usar "PDF a imágenes" y compartirla con Google Lens si requieres OCR.';
            scanModal.classList.add('active');
        };
        el('studioScanModalClose').onclick = function () { scanModal.classList.remove('active'); };
        el('studioScanModalCopy').onclick = function () { copyTextString(scanModalText.value); };
    }

    function open(pageIndex, options) {
        initDom();
        var api = getCtxApi();
        if (!api) return;
        var page = api.getPage(pageIndex);
        if (!page) return;
        options = options || {};

        state.pageIndex = pageIndex;
        state.baseUrl = page.baseDataUrl || page.dataUrl;
        state.layers = cloneLayers(page.layers || []);
        state.scanBlocks = page.textBlocks || [];
        state.selectedId = null;
        state.undoStack = [];
        state.redoStack = [];
        pageBadge.textContent = 'Pág. ' + (pageIndex + 1) + ' / ' + api.getPageCount();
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
            setTool(options.mode === 'scan' ? 'scan' : 'select');
            vib(16);
        };
        img.src = state.baseUrl;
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
        var api = getCtxApi();
        if (!api) return;
        renderCanvas(false);
        var flatUrl = canvas.toDataURL('image/jpeg', 0.94);
        var orig = api.getPage(state.pageIndex) || {};
        api.updatePage(state.pageIndex, {
            dataUrl: flatUrl,
            baseDataUrl: state.baseUrl,
            width: state.w,
            height: state.h,
            rotation: orig.rotation || 0,
            layers: cloneLayers(state.layers),
            textBlocks: state.scanBlocks
        });
        toast('Cambios guardados en página ' + (state.pageIndex + 1), 'success');
        close();
    }

    function close() {
        stopViewMotion();
        pinchState = null; panState = null; drag = null; pendingTextTap = null;
        resetView(false);
        if (textModal) textModal.classList.remove('active');
        if (scanModal) scanModal.classList.remove('active');
        if (modal) modal.classList.remove('active');
        state.baseImg = null;
    }

    function handleBack() {
        if (textModal && textModal.classList.contains('active')) { textModal.classList.remove('active'); return true; }
        if (scanModal && scanModal.classList.contains('active')) { scanModal.classList.remove('active'); return true; }
        if (layersDrawer && layersDrawer.classList.contains('open')) { layersDrawer.classList.remove('open'); el('studioLayersBtn').classList.remove('active'); return true; }
        if (modal && modal.classList.contains('active')) { close(); return true; }
        return false;
    }

    window.EEnigmaStudio = { open: open, close: close, handleBack: handleBack };
})();
