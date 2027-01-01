/* EEnigmaPDF · Escáner de Documentos estilo Microsoft Lens · 100% Local
 * Captura nativa + Detección de bordes + 4 esquinas con lupa + Homografía + Filtros Lens + Lote multi-página
 */
(function () {
    'use strict';

    var MAX_OUT_DIM = 1850;
    var FILTER_DEFS = [
        {
            id: 'original',
            label: 'Original',
            svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>'
        },
        {
            id: 'magic',
            label: 'Mágico',
            svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 3v4"/><path d="M21 5h-4"/></svg>'
        },
        {
            id: 'doc_bw',
            label: 'Doc B/N',
            svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="14" y2="17"/></svg>'
        },
        {
            id: 'grayscale',
            label: 'Grises',
            svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>'
        },
        {
            id: 'whiteboard',
            label: 'Pizarra',
            svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21l4-4 4 4"/></svg>'
        }
    ];

    var state = {
        open: false,
        step: 'crop',          // 'crop' | 'filter'
        img: null,
        srcCanvas: null,       // imagen fuente ya rotada
        warpedCanvas: null,    // resultado enderezado antes de filtro
        filteredDataUrl: null,
        lastOcrBlocks: [],
        lastOcrText: '',
        corners: null,         // [{x,y}, {x,y}, {x,y}, {x,y}] normalizado 0..1 (TL, TR, BR, BL)
        dragIdx: -1,
        filter: 'original',
        brightness: 0,
        contrast: 0,
        batch: [],             // [{ dataUrl, width, height }]
        displayRect: { x: 0, y: 0, w: 1, h: 1 }
    };

    var dom = {};

    function el(id) { return document.getElementById(id); }
    function ctxApi() { return window.__EENIGMA_APP_API__ || {}; }
    function toast(msg, type) { if (ctxApi().toast) ctxApi().toast(msg, type || 'info'); }
    function vibrate(ms) { if (ctxApi().vibrate) ctxApi().vibrate(ms || 14); }

    function initDom() {
        if (dom.modal) return;
        dom.modal = el('lensModal');
        dom.closeBtn = el('lensCloseBtn');
        dom.title = el('lensTitle');
        dom.batchBadge = el('lensBatchBadge');
        dom.stageWrap = el('lensStageWrap');
        dom.canvas = el('lensCanvas');
        dom.loupe = el('lensLoupe');
        dom.cropBar = el('lensCropBar');
        dom.filterBar = el('lensFilterBar');
        dom.filterChips = el('lensFilterChips');
        dom.brightSlider = el('lensBright');
        dom.contrastSlider = el('lensContrast');
        dom.brightVal = el('lensBrightVal');
        dom.contrastVal = el('lensContrastVal');
        dom.btnResetAdj = el('lensResetAdjBtn');
        dom.btnRetake = el('lensRetakeBtn');
        dom.btnGallery = el('lensGalleryBtn');
        dom.btnRotate = el('lensRotateBtn');
        dom.btnAuto = el('lensAutoBtn');
        dom.btnFull = el('lensFullBtn');
        dom.btnNextFilter = el('lensNextFilterBtn');
        dom.btnBackCrop = el('lensBackCropBtn');
        dom.btnOcr = el('lensOcrBtn');
        dom.btnAddAnother = el('lensAddAnotherBtn');
        dom.btnFinish = el('lensFinishBtn');
        dom.ocrModal = el('lensOcrModal');
        dom.ocrArea = el('lensOcrArea');
        dom.ocrClose = el('lensOcrClose');
        dom.ocrCopy = el('lensOcrCopy');
        dom.fileFallback = el('lensFileFallback');

        if (!dom.modal) return;

        // Renderizar tarjetas profesionales de filtro con iconos SVG
        dom.filterChips.innerHTML = FILTER_DEFS.map(function (f) {
            return '<button type="button" class="lens-chip' + (f.id === state.filter ? ' active' : '') +
                '" data-lfilter="' + f.id + '"><span class="lens-chip-ico">' + f.svg + '</span><span>' + f.label + '</span></button>';
        }).join('');

        dom.filterChips.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-lfilter]');
            if (!btn) return;
            state.filter = btn.getAttribute('data-lfilter');
            dom.filterChips.querySelectorAll('.lens-chip').forEach(function (b) {
                b.classList.toggle('active', b === btn);
            });
            vibrate(12);
            renderFilteredPreview();
        });

        dom.closeBtn.addEventListener('click', confirmClose);
        dom.btnRetake.addEventListener('click', function () { launchCapture(); });
        dom.btnGallery.addEventListener('click', function () {
            if (dom.fileFallback) {
                dom.fileFallback.removeAttribute('capture');
                dom.fileFallback.click();
            }
        });
        dom.btnRotate.addEventListener('click', rotateSource90);
        dom.btnAuto.addEventListener('click', function () {
            if (!state.srcCanvas) return;
            state.corners = detectDocumentCorners(state.srcCanvas);
            vibrate(14);
            drawCropView();
            toast('Bordes detectados automáticamente', 'info');
        });
        dom.btnFull.addEventListener('click', function () {
            state.corners = [
                { x: 0.02, y: 0.02 },
                { x: 0.98, y: 0.02 },
                { x: 0.98, y: 0.98 },
                { x: 0.02, y: 0.98 }
            ];
            vibrate(12);
            drawCropView();
        });
        dom.btnNextFilter.addEventListener('click', enterFilterStep);
        dom.btnBackCrop.addEventListener('click', function () {
            state.step = 'crop';
            updateStepUI();
            drawCropView();
        });
        if (dom.btnOcr) dom.btnOcr.addEventListener('click', runScannerOcr);
        if (dom.ocrClose) dom.ocrClose.addEventListener('click', function () { dom.ocrModal.classList.remove('active'); });
        if (dom.ocrModal) dom.ocrModal.addEventListener('click', function (e) { if (e.target === dom.ocrModal) dom.ocrModal.classList.remove('active'); });
        if (dom.ocrCopy) dom.ocrCopy.addEventListener('click', function () {
            var txt = dom.ocrArea ? dom.ocrArea.value : '';
            if (!txt) { toast('No hay texto para copiar', 'info'); return; }
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(txt).then(function () { toast('Texto copiado al portapapeles', 'success'); })
                    .catch(function () { copyFallback(txt); });
            } else copyFallback(txt);
        });
        dom.btnAddAnother.addEventListener('click', function () {
            commitCurrentToBatch();
            launchCapture();
        });
        dom.btnFinish.addEventListener('click', finishBatch);

        dom.brightSlider.addEventListener('input', function () {
            state.brightness = parseInt(dom.brightSlider.value, 10) || 0;
            updateAdjustmentReadout();
            renderFilteredPreview();
        });
        dom.contrastSlider.addEventListener('input', function () {
            state.contrast = parseInt(dom.contrastSlider.value, 10) || 0;
            updateAdjustmentReadout();
            renderFilteredPreview();
        });
        if (dom.btnResetAdj) {
            dom.btnResetAdj.addEventListener('click', function () {
                state.brightness = 0;
                state.contrast = 0;
                dom.brightSlider.value = '0';
                dom.contrastSlider.value = '0';
                updateAdjustmentReadout();
                vibrate(10);
                renderFilteredPreview();
            });
        }

        if (dom.fileFallback) {
            dom.fileFallback.addEventListener('change', function (e) {
                var f = e.target.files && e.target.files[0];
                dom.fileFallback.value = '';
                if (!f) {
                    if (!state.srcCanvas && state.batch.length === 0) closeModal();
                    return;
                }
                var reader = new FileReader();
                reader.onload = function (ev) { loadImageUrl(ev.target.result); };
                reader.readAsDataURL(f);
            });
        }

        setupCornerPointerEvents();
        window.addEventListener('resize', function () {
            if (!state.open) return;
            if (state.step === 'crop') drawCropView();
            else drawFilterView();
        });
    }

    function updateAdjustmentReadout() {
        if (dom.brightVal) dom.brightVal.textContent = (state.brightness > 0 ? '+' : '') + state.brightness;
        if (dom.contrastVal) dom.contrastVal.textContent = (state.contrast > 0 ? '+' : '') + state.contrast;
        if (dom.btnResetAdj) dom.btnResetAdj.style.visibility = (state.brightness !== 0 || state.contrast !== 0) ? 'visible' : 'hidden';
    }

    function openScanner() {
        initDom();
        if (!dom.modal) return;
        state.batch = [];
        state.srcCanvas = null;
        state.warpedCanvas = null;
        state.filteredDataUrl = null;
        state.filter = 'original';
        state.brightness = 0;
        state.contrast = 0;
        if (dom.brightSlider) dom.brightSlider.value = '0';
        if (dom.contrastSlider) dom.contrastSlider.value = '0';
        updateAdjustmentReadout();
        dom.filterChips.querySelectorAll('.lens-chip').forEach(function (b) {
            b.classList.toggle('active', b.getAttribute('data-lfilter') === state.filter);
        });
        updateBatchBadge();
        launchCapture();
    }

    function launchCapture() {
        if (window.EEnigmaBridge && typeof window.EEnigmaBridge.captureDocumentPhoto === 'function') {
            window.EEnigmaBridge.captureDocumentPhoto();
        } else if (dom.fileFallback) {
            dom.fileFallback.setAttribute('capture', 'environment');
            dom.fileFallback.click();
        } else {
            toast('Cámara no disponible en este entorno', 'error');
        }
    }

    window.__EENIGMA_ON_CAMERA_PHOTO__ = function (url) {
        initDom();
        loadImageUrl(url);
    };

    window.__EENIGMA_ON_CAMERA_CANCEL__ = function () {
        if (!state.open && state.batch.length === 0) return;
        if (!state.srcCanvas && state.batch.length > 0) {
            finishBatch();
        }
    };

    function loadImageUrl(url) {
        var img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function () {
            // Limitar tamaño fuente para rendimiento 60fps en móvil
            var maxSrc = 2200;
            var sw = img.naturalWidth || img.width;
            var sh = img.naturalHeight || img.height;
            var sc = Math.min(1, maxSrc / Math.max(sw, sh));
            var c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(sw * sc));
            c.height = Math.max(1, Math.round(sh * sc));
            var g = c.getContext('2d');
            g.drawImage(img, 0, 0, c.width, c.height);

            state.srcCanvas = c;
            state.warpedCanvas = null;
            state.filteredDataUrl = null;
            state.lastOcrBlocks = [];
            state.lastOcrText = '';
            state.corners = detectDocumentCorners(c);
            state.step = 'crop';
            state.open = true;
            dom.modal.classList.add('active');
            if (window.EEnigmaAudio) window.EEnigmaAudio.play('camera');
            updateStepUI();
            updateBatchBadge();
            requestAnimationFrame(drawCropView);
        };
        img.onerror = function () {
            toast('No se pudo cargar la foto capturada', 'error');
        };
        img.src = url;
    }

    function rotateSource90() {
        if (!state.srcCanvas) return;
        var s = state.srcCanvas;
        var c = document.createElement('canvas');
        c.width = s.height;
        c.height = s.width;
        var g = c.getContext('2d');
        g.translate(c.width / 2, c.height / 2);
        g.rotate(Math.PI / 2);
        g.drawImage(s, -s.width / 2, -s.height / 2);
        state.srcCanvas = c;
        state.corners = detectDocumentCorners(c);
        vibrate(14);
        drawCropView();
    }

    /* ── Detección de bordes de alta precisión (Segmentación de papel + Componente central + Hull convexo) ── */
    function detectDocumentCorners(srcCanvas) {
        var fallback = [
            { x: 0.07, y: 0.07 },
            { x: 0.93, y: 0.07 },
            { x: 0.93, y: 0.93 },
            { x: 0.07, y: 0.93 }
        ];
        try {
            var tw = 220;
            var th = Math.max(80, Math.round(srcCanvas.height * (tw / srcCanvas.width)));
            var tmp = document.createElement('canvas');
            tmp.width = tw; tmp.height = th;
            var g = tmp.getContext('2d');
            g.filter = 'blur(1.5px)';
            g.drawImage(srcCanvas, 0, 0, tw, th);
            var data = g.getImageData(0, 0, tw, th).data;
            // Aceleración Rust WebAssembly (Otsu + Hull convexo a velocidad nativa)
            if (window.EEnigmaTurbo && window.EEnigmaTurbo.isReady()) {
                var rQuad = window.EEnigmaTurbo.detectDocumentCorners(data, tw, th);
                return rQuad || fallback;
            }
            var N = tw * th;
            var lum = new Uint8Array(N);
            var sat = new Uint8Array(N);
            var hist = new Int32Array(256);

            for (var i = 0, p = 0; i < N; i++, p += 4) {
                var r = data[p], gr = data[p + 1], b = data[p + 2];
                var l = Math.round(0.299 * r + 0.587 * gr + 0.114 * b);
                var mx = Math.max(r, gr, b), mn = Math.min(r, gr, b);
                lum[i] = l;
                sat[i] = mx > 0 ? Math.round(((mx - mn) / mx) * 255) : 0;
                hist[l]++;
            }

            // 1) Calcular umbral de Otsu (separa hoja clara de fondo más oscuro)
            var sumAll = 0;
            for (var h = 0; h < 256; h++) sumAll += h * hist[h];
            var sumB = 0, wB = 0, maxVar = -1, otsu = 128;
            for (var t = 0; t < 256; t++) {
                wB += hist[t];
                if (wB === 0) continue;
                var wF = N - wB;
                if (wF === 0) break;
                sumB += t * hist[t];
                var mB = sumB / wB;
                var mF = (sumAll - sumB) / wF;
                var between = wB * wF * (mB - mF) * (mB - mF);
                if (between > maxVar) { maxVar = between; otsu = t; }
            }

            // Medir luminancia del borde externo vs centro para ajustar umbral si el papel es brillante
            var borderSum = 0, borderCnt = 0, centerSum = 0, centerCnt = 0;
            for (var y = 0; y < th; y++) {
                for (var x = 0; x < tw; x++) {
                    var v = lum[y * tw + x];
                    if (x < 6 || x >= tw - 6 || y < 6 || y >= th - 6) { borderSum += v; borderCnt++; }
                    else if (x > tw * 0.28 && x < tw * 0.72 && y > th * 0.28 && y < th * 0.72) { centerSum += v; centerCnt++; }
                }
            }
            var borderAvg = borderSum / Math.max(1, borderCnt);
            var centerAvg = centerSum / Math.max(1, centerCnt);

            // Solo usar segmentación por brillo si la hoja es notablemente más clara que los bordes
            if (centerAvg > borderAvg + 14) {
                // Umbral combinado: favorece zonas claras y de baja-media saturación (papel blanco/crema/cuaderno)
                var thr = Math.round(Math.max(otsu * 0.92, borderAvg + (centerAvg - borderAvg) * 0.36));
                var mask = new Uint8Array(N);
                for (var k = 0; k < N; k++) {
                    if (lum[k] >= thr && sat[k] < 165) mask[k] = 1;
                }

                // Cierre morfológico rápido (rellena letras oscuras dentro de la hoja para no partirla)
                var dil = new Uint8Array(N);
                for (var dy = 2; dy < th - 2; dy++) {
                    for (var dx = 2; dx < tw - 2; dx++) {
                        var idx = dy * tw + dx;
                        if (mask[idx] || mask[idx - 1] || mask[idx + 1] || mask[idx - tw] || mask[idx + tw] ||
                            mask[idx - 2] || mask[idx + 2] || mask[idx - tw * 2] || mask[idx + tw * 2]) {
                            dil[idx] = 1;
                        }
                    }
                }

                // Encontrar el componente conectado más grande que toque el 50% central
                var visited = new Uint8Array(N);
                var queue = new Int32Array(N);
                var bestPts = null;
                var bestArea = 0;
                var cMinX = Math.floor(tw * 0.25), cMaxX = Math.floor(tw * 0.75);
                var cMinY = Math.floor(th * 0.25), cMaxY = Math.floor(th * 0.75);

                for (var sy = cMinY; sy < cMaxY; sy += 3) {
                    for (var sx = cMinX; sx < cMaxX; sx += 3) {
                        var startIdx = sy * tw + sx;
                        if (!dil[startIdx] || visited[startIdx]) continue;
                        var qHead = 0, qTail = 0;
                        queue[qTail++] = startIdx;
                        visited[startIdx] = 1;
                        var boundary = [];
                        var count = 0;
                        while (qHead < qTail) {
                            var cur = queue[qHead++];
                            count++;
                            var cx = cur % tw;
                            var cy = (cur / tw) | 0;
                            var isEdge = false;
                            if (cx > 1 && dil[cur - 1]) { if (!visited[cur - 1]) { visited[cur - 1] = 1; queue[qTail++] = cur - 1; } } else isEdge = true;
                            if (cx < tw - 2 && dil[cur + 1]) { if (!visited[cur + 1]) { visited[cur + 1] = 1; queue[qTail++] = cur + 1; } } else isEdge = true;
                            if (cy > 1 && dil[cur - tw]) { if (!visited[cur - tw]) { visited[cur - tw] = 1; queue[qTail++] = cur - tw; } } else isEdge = true;
                            if (cy < th - 2 && dil[cur + tw]) { if (!visited[cur + tw]) { visited[cur + tw] = 1; queue[qTail++] = cur + tw; } } else isEdge = true;
                            if (isEdge) boundary.push({ x: cx, y: cy });
                        }
                        if (count > bestArea) {
                            bestArea = count;
                            bestPts = boundary;
                        }
                    }
                }

                if (bestPts && bestArea > N * 0.14 && bestArea < N * 0.94) {
                    // Hull convexo (Andrew's monotone chain) para eliminar muescas/dedos
                    bestPts.sort(function (a, b) { return a.x === b.x ? a.y - b.y : a.x - b.x; });
                    function cross(o, a, b) { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); }
                    var lower = [], upper = [];
                    for (var pi = 0; pi < bestPts.length; pi++) {
                        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], bestPts[pi]) <= 0) lower.pop();
                        lower.push(bestPts[pi]);
                    }
                    for (var pj = bestPts.length - 1; pj >= 0; pj--) {
                        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], bestPts[pj]) <= 0) upper.pop();
                        upper.push(bestPts[pj]);
                    }
                    lower.pop(); upper.pop();
                    var hull = lower.concat(upper);

                    if (hull.length >= 4) {
                        // Encontrar las 4 esquinas extremas sobre el hull convexo
                        var tl = hull[0], tr = hull[0], br = hull[0], bl = hull[0];
                        var minS = 1e9, maxS = -1e9, maxD = -1e9, minD = 1e9;
                        hull.forEach(function (pt) {
                            var s = pt.x + pt.y;
                            var d = pt.x - pt.y;
                            if (s < minS) { minS = s; tl = pt; }
                            if (s > maxS) { maxS = s; br = pt; }
                            if (d > maxD) { maxD = d; tr = pt; }
                            if (d < minD) { minD = d; bl = pt; }
                        });
                        var quad = [
                            { x: Math.max(0.01, Math.min(0.99, tl.x / tw)), y: Math.max(0.01, Math.min(0.99, tl.y / th)) },
                            { x: Math.max(0.01, Math.min(0.99, tr.x / tw)), y: Math.max(0.01, Math.min(0.99, tr.y / th)) },
                            { x: Math.max(0.01, Math.min(0.99, br.x / tw)), y: Math.max(0.01, Math.min(0.99, br.y / th)) },
                            { x: Math.max(0.01, Math.min(0.99, bl.x / tw)), y: Math.max(0.01, Math.min(0.99, bl.y / th)) }
                        ];
                        var area = Math.abs(
                            (quad[0].x * quad[1].y - quad[1].x * quad[0].y) +
                            (quad[1].x * quad[2].y - quad[2].x * quad[1].y) +
                            (quad[2].x * quad[3].y - quad[3].x * quad[2].y) +
                            (quad[3].x * quad[0].y - quad[0].x * quad[3].y)
                        ) * 0.5;
                        if (area > 0.16 && area < 0.96) return quad;
                    }
                }
            }
        } catch (err) {
            console.warn('[Scanner] auto-edge fallback:', err);
        }
        return fallback;
    }

    function copyFallback(txt) {
        var ta = document.createElement('textarea');
        ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); toast('Texto copiado', 'success'); }
        catch (e) { toast('No se pudo copiar', 'error'); }
        document.body.removeChild(ta);
    }

    function runScannerOcr() {
        var src = state.filteredCanvas || state.warpedCanvas;
        if (!src) { toast('Primero estabiliza la hoja', 'info'); return; }
        if (!ctxApi().runOcr) { toast('Motor OCR no disponible', 'error'); return; }
        var dataUrl = src.toDataURL('image/jpeg', 0.92);
        var prevHtml = dom.btnOcr ? dom.btnOcr.innerHTML : '';
        if (dom.btnOcr) { dom.btnOcr.disabled = true; dom.btnOcr.innerHTML = '<span>Leyendo...</span>'; }
        var spyHud = (window.EEnigmaSpyScan && window.EEnigmaSpyScan.openOverlay)
            ? window.EEnigmaSpyScan.openOverlay({
                title: 'LENS.OCR // DECODIFICADOR ÓPTICO EN VIVO',
                subtitle: 'ESCÁNER IA · ML KIT NEURAL OFFLINE',
                canvas: src,
                tagPrefix: 'OCR',
                logs: [
                    '[01] CAPTURANDO HOJA ESTABILIZADA (' + src.width + '×' + src.height + ' px)...',
                    '[02] SEGMENTANDO LÍNEAS Y CARACTERES EN ML KIT LOCAL...',
                    '[03] EXTRAYENDO BLOQUES DE TEXTO CON COORDENADAS...'
                ]
            })
            : null;
        if (spyHud) spyHud.setProgress(45, '[04] PROCESANDO RECONOCIMIENTO NEURAL...');

        ctxApi().runOcr(dataUrl).then(function (res) {
            if (dom.btnOcr) { dom.btnOcr.disabled = false; dom.btnOcr.innerHTML = prevHtml; }
            state.lastOcrBlocks = (res && res.blocks) || [];
            state.lastOcrText = (res && res.fullText) || '';
            if (spyHud) {
                state.lastOcrBlocks.slice(0, 6).forEach(function (b) {
                    spyHud.addReticle({
                        xPct: Math.max(10, Math.min(90, (b.x + b.w * 0.5) * 100)),
                        yPct: Math.max(10, Math.min(90, (b.y + b.h * 0.5) * 100)),
                        wPx: Math.max(34, Math.min(110, Math.round(b.w * 300))),
                        hPx: Math.max(16, Math.min(34, Math.round(b.h * 300))),
                        label: 'OCR·' + String(b.text || '').trim().slice(0, 9).toUpperCase(),
                        cls: ''
                    });
                });
            }
            var doneP = spyHud
                ? spyHud.finish('[05] ✓ ' + state.lastOcrBlocks.length + ' BLOQUES DETECTADOS · TEXTO LISTO', 420)
                : Promise.resolve();
            doneP.then(function () {
                if (dom.ocrArea) {
                    dom.ocrArea.value = state.lastOcrText || 'No se detectó texto legible en esta hoja.';
                }
                if (dom.ocrModal) dom.ocrModal.classList.add('active');
                if (state.lastOcrBlocks.length > 0) {
                    toast('Detectadas ' + state.lastOcrBlocks.length + ' líneas de texto (OCR local)', 'success');
                } else {
                    toast('No se encontró texto claro en la imagen', 'info');
                }
            });
        }).catch(function (err) {
            if (spyHud) spyHud.close();
            if (dom.btnOcr) { dom.btnOcr.disabled = false; dom.btnOcr.innerHTML = prevHtml; }
            toast('Error OCR: ' + (err && err.message ? err.message : err), 'error');
        });
    }

    function updateStepUI() {
        var isCrop = state.step === 'crop';
        dom.cropBar.style.display = isCrop ? 'flex' : 'none';
        dom.filterBar.style.display = isCrop ? 'none' : 'flex';
        dom.title.textContent = isCrop ? 'Ajustar esquinas' : 'Mejorar escaneo';
        if (dom.loupe) dom.loupe.style.display = 'none';
    }

    function updateBatchBadge() {
        if (!dom.batchBadge) return;
        var n = state.batch.length + (state.srcCanvas ? 1 : 0);
        dom.batchBadge.textContent = n + (n === 1 ? ' hoja' : ' hojas');
    }

    /* ── Dibujo del modo Recorte por 4 Esquinas ── */
    function drawCropView() {
        if (!state.srcCanvas || !dom.canvas || !dom.stageWrap) return;
        var wrap = dom.stageWrap.getBoundingClientRect();
        var cw = Math.max(240, Math.floor(wrap.width));
        var ch = Math.max(260, Math.floor(wrap.height));
        var dpr = Math.min(window.devicePixelRatio || 1, 2);

        dom.canvas.width = Math.floor(cw * dpr);
        dom.canvas.height = Math.floor(ch * dpr);
        dom.canvas.style.width = cw + 'px';
        dom.canvas.style.height = ch + 'px';

        var g = dom.canvas.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, cw, ch);

        var pad = 18;
        var imgW = state.srcCanvas.width;
        var imgH = state.srcCanvas.height;
        var sc = Math.min((cw - pad * 2) / imgW, (ch - pad * 2) / imgH);
        var dw = imgW * sc;
        var dh = imgH * sc;
        var dx = (cw - dw) / 2;
        var dy = (ch - dh) / 2;
        state.displayRect = { x: dx, y: dy, w: dw, h: dh };

        g.drawImage(state.srcCanvas, dx, dy, dw, dh);

        var pts = state.corners.map(function (c) {
            return { x: dx + c.x * dw, y: dy + c.y * dh };
        });

        // Máscara oscura exterior al cuadrilátero
        g.save();
        g.fillStyle = 'rgba(13, 15, 20, 0.58)';
        g.beginPath();
        g.rect(dx, dy, dw, dh);
        g.moveTo(pts[0].x, pts[0].y);
        g.lineTo(pts[3].x, pts[3].y);
        g.lineTo(pts[2].x, pts[2].y);
        g.lineTo(pts[1].x, pts[1].y);
        g.closePath();
        g.fill('evenodd');
        g.restore();

        // Rejilla interior sutil estilo Lens (tercios)
        g.save();
        g.strokeStyle = 'rgba(245, 158, 11, 0.32)';
        g.lineWidth = 1;
        for (var k = 1; k <= 2; k++) {
            var t = k / 3;
            g.beginPath();
            g.moveTo(pts[0].x + (pts[1].x - pts[0].x) * t, pts[0].y + (pts[1].y - pts[0].y) * t);
            g.lineTo(pts[3].x + (pts[2].x - pts[3].x) * t, pts[3].y + (pts[2].y - pts[3].y) * t);
            g.moveTo(pts[0].x + (pts[3].x - pts[0].x) * t, pts[0].y + (pts[3].y - pts[0].y) * t);
            g.lineTo(pts[1].x + (pts[2].x - pts[1].x) * t, pts[1].y + (pts[2].y - pts[1].y) * t);
            g.stroke();
        }
        g.restore();

        // Contorno dorado Fénix
        g.save();
        g.strokeStyle = '#F59E0B';
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(pts[0].x, pts[0].y);
        g.lineTo(pts[1].x, pts[1].y);
        g.lineTo(pts[2].x, pts[2].y);
        g.lineTo(pts[3].x, pts[3].y);
        g.closePath();
        g.stroke();
        g.restore();

        // 4 manijas circulares grandes táctiles
        pts.forEach(function (pt, idx) {
            var active = idx === state.dragIdx;
            g.save();
            g.beginPath();
            g.arc(pt.x, pt.y, active ? 17 : 13, 0, Math.PI * 2);
            g.fillStyle = active ? '#F59E0B' : 'rgba(13, 15, 20, 0.85)';
            g.fill();
            g.lineWidth = 3;
            g.strokeStyle = active ? '#FFFFFF' : '#F59E0B';
            g.stroke();

            g.beginPath();
            g.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
            g.fillStyle = '#FFFFFF';
            g.fill();
            g.restore();
        });
    }

    function drawLoupe(normX, normY) {
        if (!dom.loupe || !state.srcCanvas) return;
        dom.loupe.style.display = 'block';
        // Colocar lupa en el lado opuesto al dedo
        dom.loupe.style.left = normX > 0.5 ? '14px' : 'auto';
        dom.loupe.style.right = normX > 0.5 ? 'auto' : '14px';

        var size = 112;
        dom.loupe.width = size;
        dom.loupe.height = size;
        var g = dom.loupe.getContext('2d');
        g.clearRect(0, 0, size, size);

        var sx = normX * state.srcCanvas.width;
        var sy = normY * state.srcCanvas.height;
        var sampleR = Math.min(state.srcCanvas.width, state.srcCanvas.height) * 0.085;
        g.save();
        g.beginPath();
        g.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
        g.clip();
        g.fillStyle = '#0D0F14';
        g.fillRect(0, 0, size, size);
        g.drawImage(
            state.srcCanvas,
            sx - sampleR, sy - sampleR, sampleR * 2, sampleR * 2,
            0, 0, size, size
        );
        // Mira de precisión central
        g.strokeStyle = '#F59E0B';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(size / 2 - 14, size / 2); g.lineTo(size / 2 + 14, size / 2);
        g.moveTo(size / 2, size / 2 - 14); g.lineTo(size / 2, size / 2 + 14);
        g.stroke();
        g.restore();
    }

    function setupCornerPointerEvents() {
        function getPos(e) {
            var rect = dom.canvas.getBoundingClientRect();
            var t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
            return { x: t.clientX - rect.left, y: t.clientY - rect.top };
        }

        function onDown(e) {
            if (state.step !== 'crop' || !state.corners) return;
            var p = getPos(e);
            var r = state.displayRect;
            var best = -1, bestD = 42;
            for (var i = 0; i < 4; i++) {
                var cx = r.x + state.corners[i].x * r.w;
                var cy = r.y + state.corners[i].y * r.h;
                var d = Math.hypot(p.x - cx, p.y - cy);
                if (d < bestD) { bestD = d; best = i; }
            }
            if (best >= 0) {
                e.preventDefault();
                state.dragIdx = best;
                vibrate(10);
                drawCropView();
                drawLoupe(state.corners[best].x, state.corners[best].y);
            }
        }

        function onMove(e) {
            if (state.dragIdx < 0 || state.step !== 'crop') return;
            e.preventDefault();
            var p = getPos(e);
            var r = state.displayRect;
            var nx = Math.max(0, Math.min(1, (p.x - r.x) / r.w));
            var ny = Math.max(0, Math.min(1, (p.y - r.y) / r.h));
            state.corners[state.dragIdx] = { x: nx, y: ny };
            drawCropView();
            drawLoupe(nx, ny);
        }

        function onUp() {
            if (state.dragIdx >= 0) {
                state.dragIdx = -1;
                if (dom.loupe) dom.loupe.style.display = 'none';
                drawCropView();
            }
        }

        dom.canvas.addEventListener('touchstart', onDown, { passive: false });
        dom.canvas.addEventListener('touchmove', onMove, { passive: false });
        dom.canvas.addEventListener('touchend', onUp);
        dom.canvas.addEventListener('mousedown', onDown);
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    }

    /* ── Corrección de Perspectiva Real (Homografía Proyectiva + Interpolación Bilineal) ── */
    function solveHomography(dstPts, srcPts) {
        // Resuelve H tal que src = H * dst (para mapeo inverso sin huecos)
        var A = [];
        var b = [];
        for (var i = 0; i < 4; i++) {
            var x = dstPts[i].x, y = dstPts[i].y;
            var u = srcPts[i].x, v = srcPts[i].y;
            A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
            A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
        }
        // Eliminación Gaussiana con pivoteo parcial
        var n = 8;
        for (var col = 0; col < n; col++) {
            var piv = col;
            for (var r = col + 1; r < n; r++) {
                if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
            }
            var tmpA = A[col]; A[col] = A[piv]; A[piv] = tmpA;
            var tmpB = b[col]; b[col] = b[piv]; b[piv] = tmpB;
            var div = A[col][col] || 1e-12;
            for (var c = col; c < n; c++) A[col][c] /= div;
            b[col] /= div;
            for (var rr = 0; rr < n; rr++) {
                if (rr === col) continue;
                var fac = A[rr][col];
                for (var cc = col; cc < n; cc++) A[rr][cc] -= fac * A[col][cc];
                b[rr] -= fac * b[col];
            }
        }
        return [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], 1];
    }

    function warpPerspective(srcCanvas, corners) {
        var sw = srcCanvas.width, sh = srcCanvas.height;
        var srcPts = corners.map(function (c) { return { x: c.x * sw, y: c.y * sh }; });

        var topW = Math.hypot(srcPts[1].x - srcPts[0].x, srcPts[1].y - srcPts[0].y);
        var botW = Math.hypot(srcPts[2].x - srcPts[3].x, srcPts[2].y - srcPts[3].y);
        var leftH = Math.hypot(srcPts[3].x - srcPts[0].x, srcPts[3].y - srcPts[0].y);
        var rightH = Math.hypot(srcPts[2].x - srcPts[1].x, srcPts[2].y - srcPts[1].y);

        var outW = Math.max(120, Math.round((topW + botW) * 0.5));
        var outH = Math.max(120, Math.round((leftH + rightH) * 0.5));
        var capScale = Math.min(1, MAX_OUT_DIM / Math.max(outW, outH));
        outW = Math.max(120, Math.round(outW * capScale));
        outH = Math.max(120, Math.round(outH * capScale));

        var dstPts = [
            { x: 0, y: 0 },
            { x: outW - 1, y: 0 },
            { x: outW - 1, y: outH - 1 },
            { x: 0, y: outH - 1 }
        ];
        var H = solveHomography(dstPts, srcPts);

        var sCtx = srcCanvas.getContext('2d');
        var sData = sCtx.getImageData(0, 0, sw, sh).data;

        var out = document.createElement('canvas');
        out.width = outW;
        out.height = outH;
        var oCtx = out.getContext('2d');

        // Aceleración Rust WebAssembly (Homografía 8x8 + Interpolación bilineal)
        if (window.EEnigmaTurbo && window.EEnigmaTurbo.isReady()) {
            var rustPixels = window.EEnigmaTurbo.warpPerspective(sData, sw, sh, outW, outH, corners);
            if (rustPixels) {
                oCtx.putImageData(new ImageData(rustPixels, outW, outH), 0, 0);
                return out;
            }
        }

        var oImg = oCtx.createImageData(outW, outH);
        var oData = oImg.data;

        var h0 = H[0], h1 = H[1], h2 = H[2],
            h3 = H[3], h4 = H[4], h5 = H[5],
            h6 = H[6], h7 = H[7], h8 = H[8];

        for (var y = 0; y < outH; y++) {
            var y1 = h1 * y + h2;
            var y4 = h4 * y + h5;
            var y7 = h7 * y + h8;
            var rowOff = y * outW * 4;
            for (var x = 0; x < outW; x++) {
                var w = h6 * x + y7;
                var sx = (h0 * x + y1) / w;
                var sy = (h3 * x + y4) / w;
                var di = rowOff + x * 4;

                var x0 = sx | 0;
                var y0 = sy | 0;
                if (x0 < 0 || y0 < 0 || x0 >= sw - 1 || y0 >= sh - 1) {
                    oData[di] = 255; oData[di + 1] = 255; oData[di + 2] = 255; oData[di + 3] = 255;
                    continue;
                }
                var fx = sx - x0;
                var fy = sy - y0;
                var w00 = (1 - fx) * (1 - fy);
                var w10 = fx * (1 - fy);
                var w01 = (1 - fx) * fy;
                var w11 = fx * fy;

                var i00 = (y0 * sw + x0) * 4;
                var i10 = i00 + 4;
                var i01 = i00 + sw * 4;
                var i11 = i01 + 4;

                oData[di]     = sData[i00] * w00 + sData[i10] * w10 + sData[i01] * w01 + sData[i11] * w11;
                oData[di + 1] = sData[i00 + 1] * w00 + sData[i10 + 1] * w10 + sData[i01 + 1] * w01 + sData[i11 + 1] * w11;
                oData[di + 2] = sData[i00 + 2] * w00 + sData[i10 + 2] * w10 + sData[i01 + 2] * w01 + sData[i11 + 2] * w11;
                oData[di + 3] = 255;
            }
        }
        oCtx.putImageData(oImg, 0, 0);
        return out;
    }

    /* ── Filtros profesionales estilo Microsoft Lens (Eliminación de sombras + Realce) ── */
    function buildBackgroundIllumination(srcCanvas, srcRgba) {
        if (srcCanvas.__bgIllumCache && srcCanvas.__bgIllumCache.length === srcCanvas.width * srcCanvas.height * 4) {
            return srcCanvas.__bgIllumCache;
        }
        // Ruta ultrarrápida Rust WebAssembly (cero canvases temporales ni ctx.filter)
        if (srcRgba && window.EEnigmaTurbo && window.EEnigmaTurbo.isReady() &&
            typeof window.EEnigmaTurbo.buildBgIllumination === 'function') {
            var wasmBg = window.EEnigmaTurbo.buildBgIllumination(srcRgba, srcCanvas.width, srcCanvas.height, 3);
            if (wasmBg && wasmBg.length === srcRgba.length) {
                srcCanvas.__bgIllumCache = wasmBg;
                return wasmBg;
            }
        }
        // Fallback Canvas JS: estima la iluminación de fondo (sombras) bajando resolución y suavizando
        var bw = 64;
        var bh = Math.max(32, Math.round(srcCanvas.height * (bw / srcCanvas.width)));
        var small = document.createElement('canvas');
        small.width = bw; small.height = bh;
        var sg = small.getContext('2d');
        sg.filter = 'blur(4px)';
        sg.drawImage(srcCanvas, 0, 0, bw, bh);

        var up = document.createElement('canvas');
        up.width = srcCanvas.width;
        up.height = srcCanvas.height;
        var ug = up.getContext('2d');
        ug.drawImage(small, 0, 0, up.width, up.height);
        var bgData = ug.getImageData(0, 0, up.width, up.height).data;
        srcCanvas.__bgIllumCache = bgData;
        return bgData;
    }

    function applyLensFilter(warpedCanvas, filterId, bright, contr) {
        var w = warpedCanvas.width, h = warpedCanvas.height;
        var out = document.createElement('canvas');
        out.width = w; out.height = h;
        var g = out.getContext('2d');
        g.drawImage(warpedCanvas, 0, 0);

        if (filterId === 'original' && bright === 0 && contr === 0) return out;

        var imgData = g.getImageData(0, 0, w, h);
        var d = imgData.data;
        var bg = (filterId === 'magic' || filterId === 'doc_bw' || filterId === 'whiteboard')
            ? buildBackgroundIllumination(warpedCanvas, d)
            : null;

        // Aceleración Rust WebAssembly in-place (LUT + realce de texto)
        if (window.EEnigmaTurbo && window.EEnigmaTurbo.isReady() &&
            window.EEnigmaTurbo.applyLensFilter(d, bg, w, h, filterId, bright, contr)) {
            if ((filterId === 'magic' || filterId === 'doc_bw') &&
                typeof window.EEnigmaTurbo.applyUnsharpMask === 'function') {
                window.EEnigmaTurbo.applyUnsharpMask(d, w, h, filterId === 'doc_bw' ? 0.55 : 0.35, 8);
            }
            g.putImageData(imgData, 0, 0);
            return out;
        }

        var cFactor = (259 * (contr * 2.2 + 255)) / (255 * (259 - contr * 2.2));
        var bOff = bright * 1.8;

        for (var i = 0; i < d.length; i += 4) {
            var r = d[i], gr = d[i + 1], b = d[i + 2];

            if (filterId === 'magic' && bg) {
                // Normalización de sombra estilo Lens: divide por fondo local y realza tinta
                var br = Math.max(60, bg[i]);
                var bgr = Math.max(60, bg[i + 1]);
                var bb = Math.max(60, bg[i + 2]);
                r = Math.min(255, (r / br) * 248);
                gr = Math.min(255, (gr / bgr) * 248);
                b = Math.min(255, (b / bb) * 248);
                // S-curve suave + empujón al blanco en papel
                var lum = 0.299 * r + 0.587 * gr + 0.114 * b;
                if (lum > 218) { r = gr = b = 255; }
                else {
                    r = (r - 128) * 1.18 + 128;
                    gr = (gr - 128) * 1.18 + 128;
                    b = (b - 128) * 1.18 + 128;
                }
            } else if (filterId === 'doc_bw' && bg) {
                var bgL = Math.max(55, 0.299 * bg[i] + 0.587 * bg[i + 1] + 0.114 * bg[i + 2]);
                var pxL = 0.299 * r + 0.587 * gr + 0.114 * b;
                var norm = (pxL / bgL) * 255;
                // Umbral adaptativo suave para texto súper nítido sobre blanco puro
                var val = norm > 212 ? 255 : (norm < 135 ? Math.max(0, norm * 0.45) : (norm - 135) * (255 / 77));
                r = gr = b = val;
            } else if (filterId === 'grayscale') {
                var gl = 0.299 * r + 0.587 * gr + 0.114 * b;
                r = gr = b = (gl - 128) * 1.15 + 132;
            } else if (filterId === 'whiteboard' && bg) {
                var wbr = Math.max(65, bg[i]);
                var wbg = Math.max(65, bg[i + 1]);
                var wbb = Math.max(65, bg[i + 2]);
                r = Math.min(255, (r / wbr) * 252);
                gr = Math.min(255, (gr / wbg) * 252);
                b = Math.min(255, (b / wbb) * 252);
                // Aumentar saturación de marcadores sobre fondo blanco
                var avg = (r + gr + b) / 3;
                r = avg + (r - avg) * 1.45;
                gr = avg + (gr - avg) * 1.45;
                b = avg + (b - avg) * 1.45;
                if (avg > 224 && Math.max(r, gr, b) - Math.min(r, gr, b) < 22) {
                    r = gr = b = 255;
                }
            }

            // Ajuste fino usuario
            if (contr !== 0 || bright !== 0) {
                r = cFactor * (r - 128) + 128 + bOff;
                gr = cFactor * (gr - 128) + 128 + bOff;
                b = cFactor * (b - 128) + 128 + bOff;
            }

            d[i] = r < 0 ? 0 : (r > 255 ? 255 : r);
            d[i + 1] = gr < 0 ? 0 : (gr > 255 ? 255 : gr);
            d[i + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
        }

        g.putImageData(imgData, 0, 0);
        return out;
    }

    function enterFilterStep() {
        if (!state.srcCanvas || !state.corners) return;
        vibrate(16);
        dom.title.textContent = 'Estabilizando perspectiva...';
        setTimeout(function () {
            state.warpedCanvas = warpPerspective(state.srcCanvas, state.corners);
            state.step = 'filter';
            updateStepUI();
            renderFilteredPreview();
        }, 25);
    }

    var filterTimer = null;
    function renderFilteredPreview() {
        if (!state.warpedCanvas) return;
        if (filterTimer) clearTimeout(filterTimer);
        filterTimer = setTimeout(function () {
            var filtered = applyLensFilter(state.warpedCanvas, state.filter, state.brightness, state.contrast);
            state.filteredDataUrl = filtered.toDataURL('image/jpeg', 0.93);
            state.filteredCanvas = filtered;
            drawFilterView();
        }, 16);
    }

    function drawFilterView() {
        var src = state.filteredCanvas || state.warpedCanvas;
        if (!src || !dom.canvas || !dom.stageWrap) return;
        var wrap = dom.stageWrap.getBoundingClientRect();
        var cw = Math.max(240, Math.floor(wrap.width));
        var ch = Math.max(260, Math.floor(wrap.height));
        var dpr = Math.min(window.devicePixelRatio || 1, 2);

        dom.canvas.width = Math.floor(cw * dpr);
        dom.canvas.height = Math.floor(ch * dpr);
        dom.canvas.style.width = cw + 'px';
        dom.canvas.style.height = ch + 'px';

        var g = dom.canvas.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, cw, ch);

        var pad = 16;
        var sc = Math.min((cw - pad * 2) / src.width, (ch - pad * 2) / src.height);
        var dw = src.width * sc;
        var dh = src.height * sc;
        var dx = (cw - dw) / 2;
        var dy = (ch - dh) / 2;

        g.save();
        g.shadowColor = 'rgba(0,0,0,0.5)';
        g.shadowBlur = 18;
        g.drawImage(src, dx, dy, dw, dh);
        g.restore();
    }

    function commitCurrentToBatch() {
        if (!state.warpedCanvas && state.srcCanvas) {
            state.warpedCanvas = warpPerspective(state.srcCanvas, state.corners);
        }
        var finalCanvas = state.filteredCanvas || (state.warpedCanvas ? applyLensFilter(state.warpedCanvas, state.filter, state.brightness, state.contrast) : null);
        if (!finalCanvas) return;
        var url = finalCanvas.toDataURL('image/jpeg', 0.93);
        state.batch.push({
            dataUrl: url,
            baseDataUrl: url,
            width: finalCanvas.width,
            height: finalCanvas.height,
            rotation: 0,
            layers: [],
            textBlocks: state.lastOcrBlocks ? state.lastOcrBlocks.slice() : [],
            annotations: [],
            isScanned: true
        });
        state.srcCanvas = null;
        state.warpedCanvas = null;
        state.filteredCanvas = null;
        state.filteredDataUrl = null;
        state.lastOcrBlocks = [];
        state.lastOcrText = '';
        updateBatchBadge();
        toast('Hoja #' + state.batch.length + ' lista en el lote', 'success');
    }

    function finishBatch() {
        if (state.srcCanvas) commitCurrentToBatch();
        var items = state.batch.slice();
        state.batch = [];
        closeModal();
        if (items.length > 0 && ctxApi().appendScannedPages) {
            ctxApi().appendScannedPages(items);
        }
    }

    function confirmClose() {
        if (state.batch.length > 0) {
            finishBatch();
            return;
        }
        closeModal();
    }

    function closeModal() {
        state.open = false;
        state.srcCanvas = null;
        state.warpedCanvas = null;
        state.filteredCanvas = null;
        if (dom.modal) dom.modal.classList.remove('active');
        if (dom.loupe) dom.loupe.style.display = 'none';
    }

    window.EEnigmaScanner = {
        open: openScanner,
        isOpen: function () { return state.open; },
        handleBack: function () {
            if (dom.ocrModal && dom.ocrModal.classList.contains('active')) {
                dom.ocrModal.classList.remove('active');
                return true;
            }
            if (!state.open) return false;
            if (state.step === 'filter') {
                state.step = 'crop';
                updateStepUI();
                drawCropView();
                return true;
            }
            closeModal();
            return true;
        }
    };
})();
