/* EEnigmaPDF · MODO ARQUITECTO v2 · Editor Estructural de PDF 100% Local y Estable
 * - Capas estrictamente separadas de Modo Studio (nunca abiertos simultáneamente)
 * - Un solo modo/herramienta activo a la vez (cero conflictos de toque)
 * - Arrastre y redimensionado 60fps sin reconstruir DOM en cada frame
 * - Barra contextual limpia para el elemento seleccionado (sin botones encimados)
 * - Herramienta Parche / Corrector profesional (muestreo de papel, censura, marco, bordes redondeados)
 * - Lectura, creación, respuesta y exportación real de Comentarios PDF (/Annots) + OCR 100% offline
 */
(function () {
    'use strict';

    var COMMENT_COLORS = [
        { hex: '#F59E0B', rgb: [0.96, 0.62, 0.04], name: 'Dorado' },
        { hex: '#EF4444', rgb: [0.94, 0.27, 0.27], name: 'Rojo' },
        { hex: '#38BDF8', rgb: [0.22, 0.74, 0.97], name: 'Azul' },
        { hex: '#22C55E', rgb: [0.13, 0.77, 0.37], name: 'Verde' },
        { hex: '#A855F7', rgb: [0.66, 0.33, 0.97], name: 'Morado' }
    ];

    var TOOL_HINTS = {
        all: [
            '🏛️ Modo Todo: inspecciona todos los elementos',
            'Toca cualquier texto, imagen, parche o pin 💬 para seleccionarlo. Usa la barra de acciones que aparece abajo para editarlo, reemplazarlo o borrarlo. Pellizca con dos dedos para acercar.'
        ],
        text: [
            '📝 Modo Texto: solo bloques de texto activos',
            'Solo los bloques de texto responden al toque para evitar mover imágenes o notas por accidente. Toca un bloque para moverlo o pulsa "✏️ Editar" abajo para cambiar contenido, fuente, tamaño o color.'
        ],
        image: [
            '🖼️ Modo Imágenes: solo imágenes activas',
            'Toca una imagen para seleccionarla, moverla o redimensionarla desde la esquina dorada. Usa la barra inferior para reemplazarla por otra de tu galería, extraerla en PNG o eliminarla.'
        ],
        comment: [
            '💬 Modo Notas: solo comentarios PDF activos',
            'Toca cualquier pin numerado (💬) para leer el autor, responder o cambiar su color. Los comentarios se exportan como anotaciones estándar PDF (/Annots) compatibles con Adobe Acrobat.'
        ],
        add_text: [
            '+T Insertar texto nuevo: toca el punto en la página',
            'Toca exactamente el lugar del documento donde quieres insertar un nuevo texto vectorial. Los bloques existentes quedan bloqueados temporalmente para que no interfieran.'
        ],
        add_comment: [
            '+💬 Insertar comentario PDF: toca la página',
            'Toca cualquier punto de la hoja para clavar un nuevo pin de comentario estándar PDF (con autor, color y respuestas).'
        ],
        add_patch: [
            '⬚ Parche corrector: toca o arrastra sobre la página',
            'Toca el punto donde deseas colocar un parche corrector profesional. Muestrea automáticamente el color real del papel (o elige Blanco, Censura negra, Resaltado o Marco con borde).'
        ]
    };

    var state = {
        open: false,
        pageIndex: -1,
        pageQueue: [],
        queuePos: 0,
        scopeLabel: 'Todas',
        hintExpanded: false,
        baseImg: null,
        baseCanvas: null,
        width: 1000,
        height: 1400,
        activeTool: 'all',    // 'all' | 'text' | 'image' | 'comment' | 'add_text' | 'add_comment' | 'add_patch'
        inspectorTab: 'all',
        inspectorOpen: false,
        items: [],
        selectedId: null,
        history: [],
        historyIdx: -1,
        ocrBusy: false,
        ocrToken: 0,
        zoom: 1,
        panX: 0,
        panY: 0,
        pinch: null,
        drag: null,
        canvasRaf: 0,
        viewRaf: 0
    };

    var dom = {};
    var uidCounter = 1;

    /* ── Doble Búfer Offscreen + Motores Duales (Rust + Blood WASM) en Arquitecto ── */
    var staticCacheCanvas = null, staticCacheCtx = null;
    var staticCacheReady = false, staticCacheAbove = [];
    var archGuides = { hasVx: false, vx: 0, hasHy: false, hy: 0 };
    var cachedWrapRect = null;

    function hasRust() { return !!(window.EEnigmaTurbo && window.EEnigmaTurbo.isReady && window.EEnigmaTurbo.isReady()); }
    function hasBlood() { return !!(window.EEnigmaBlood && window.EEnigmaBlood.isReady && window.EEnigmaBlood.isReady()); }

    function clearArchGuides() {
        archGuides.hasVx = false;
        archGuides.hasHy = false;
    }

    function clearStaticCache() {
        staticCacheReady = false;
        staticCacheAbove = [];
        clearArchGuides();
    }

    function prepareStaticCache(activeId) {
        if (!state.baseCanvas || !state.width || !state.height) { staticCacheReady = false; return; }
        if (!staticCacheCanvas) {
            staticCacheCanvas = document.createElement('canvas');
            staticCacheCtx = staticCacheCanvas.getContext('2d');
        }
        if (staticCacheCanvas.width !== state.width || staticCacheCanvas.height !== state.height) {
            staticCacheCanvas.width = state.width;
            staticCacheCanvas.height = state.height;
        }
        var g = staticCacheCtx;
        g.clearRect(0, 0, state.width, state.height);
        g.drawImage(state.baseCanvas, 0, 0);
        // Pasada 1: todas las máscaras originales (incluyendo la del elemento activo ya marcado como modified)
        for (var i = 0; i < state.items.length; i++) {
            drawOriginalMask(g, state.width, state.height, state.items[i]);
        }
        // Pasada 2: capas debajo del elemento activo en caché, capas encima en lista ligera
        staticCacheAbove = [];
        var seenActive = false;
        for (var j = 0; j < state.items.length; j++) {
            var it = state.items[j];
            if (it.id === activeId) { seenActive = true; continue; }
            if (it.kind === 'comment' || it.deleted || it.hidden) continue;
            if (!seenActive) drawItemOnContext(g, state.width, state.height, it);
            else staticCacheAbove.push(it);
        }
        staticCacheReady = true;
    }

    function buildOtherArchRectsFlat(excludeId) {
        var cnt = 0;
        for (var i = 0; i < state.items.length; i++) {
            var it = state.items[i];
            if (!it.deleted && !it.hidden && it.id !== excludeId) cnt++;
        }
        if (!cnt) return null;
        var arr = new Float32Array(cnt * 4);
        var k = 0;
        for (var j = 0; j < state.items.length; j++) {
            var o = state.items[j];
            if (o.deleted || o.hidden || o.id === excludeId) continue;
            arr[k++] = o.x;
            arr[k++] = o.y;
            arr[k++] = o.w;
            arr[k++] = o.h;
        }
        return arr;
    }

    function drawArchGuides(g, W, H) {
        if (!archGuides.hasVx && !archGuides.hasHy) return;
        g.save();
        g.strokeStyle = '#38BDF8';
        g.lineWidth = Math.max(1.4, W / 580);
        g.setLineDash([8, 5]);
        if (archGuides.hasVx) {
            var gx = archGuides.vx * W;
            g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx, H); g.stroke();
        }
        if (archGuides.hasHy) {
            var gy = archGuides.hy * H;
            g.beginPath(); g.moveTo(0, gy); g.lineTo(W, gy); g.stroke();
        }
        g.restore();
    }

    function nextId(prefix) { return (prefix || 'arch') + '_' + (uidCounter++) + '_' + Date.now().toString(36); }
    function el(id) { return document.getElementById(id); }
    function api() { return window.__EENIGMA_APP_API__ || {}; }
    function toast(msg, type) { if (api().toast) api().toast(msg, type || 'info'); }
    function vibrate(ms) { if (api().vibrate) api().vibrate(ms || 12); }

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function initDom() {
        if (dom.modal) return;
        dom.modal = el('architectModal');
        dom.closeBtn = el('archCloseBtn');
        dom.pageBadge = el('archPageBadge');
        dom.prevPageBtn = el('archPrevPageBtn');
        dom.nextPageBtn = el('archNextPageBtn');
        dom.scopeBtn = el('archScopeBtn');
        dom.undoBtn = el('archUndoBtn');
        dom.redoBtn = el('archRedoBtn');
        dom.inspectorBtn = el('archInspectorBtn');
        dom.inspectorCount = el('archInspectorCount');
        dom.saveBtn = el('archSaveBtn');
        dom.hintWrap = el('archHintWrap');
        dom.hintBar = el('archHintBar');
        dom.hintToggle = el('archHintToggle');
        dom.hintDetails = el('archHintDetails');
        dom.stageWrap = el('archStageWrap');
        dom.stage = el('archStage');
        dom.canvas = el('archCanvas');
        dom.overlay = el('archOverlay');
        dom.zoomPill = el('archZoomPill');
        dom.selBar = el('archSelBar');
        dom.inspector = el('archInspector');
        dom.inspectorClose = el('archInspectorClose');
        dom.inspectorTabs = el('archInspectorTabs');
        dom.inspectorList = el('archInspectorList');
        dom.toolbar = el('archToolbar');
        dom.imgInput = el('archImgInput');
        dom.replaceImgInput = el('archReplaceImgInput');

        dom.editModal = el('archEditModal');
        dom.editTitle = el('archEditTitle');
        dom.editBody = el('archEditBody');
        dom.editCancel = el('archEditCancel');
        dom.editDelete = el('archEditDelete');
        dom.editApply = el('archEditApply');

        if (!dom.modal) return;

        dom.closeBtn.addEventListener('click', close);
        dom.saveBtn.addEventListener('click', saveAndClose);
        dom.undoBtn.addEventListener('click', undo);
        dom.redoBtn.addEventListener('click', redo);
        if (dom.prevPageBtn) dom.prevPageBtn.addEventListener('click', function () { stepQueue(-1); });
        if (dom.nextPageBtn) dom.nextPageBtn.addEventListener('click', function () { stepQueue(1); });
        if (dom.scopeBtn) dom.scopeBtn.addEventListener('click', toggleScope);
        if (dom.hintToggle) dom.hintToggle.addEventListener('click', function () {
            state.hintExpanded = !state.hintExpanded;
            updateHintExpandedUI();
            vibrate(10);
        });

        dom.inspectorBtn.addEventListener('click', function () {
            state.inspectorOpen = !state.inspectorOpen;
            dom.inspector.classList.toggle('open', state.inspectorOpen);
            if (state.inspectorOpen) renderInspector();
        });
        dom.inspectorClose.addEventListener('click', function () {
            state.inspectorOpen = false;
            dom.inspector.classList.remove('open');
        });

        dom.inspectorTabs.addEventListener('click', function (e) {
            var tab = e.target.closest('[data-atab]');
            if (!tab) return;
            state.inspectorTab = tab.getAttribute('data-atab');
            dom.inspectorTabs.querySelectorAll('[data-atab]').forEach(function (t) {
                t.classList.toggle('active', t === tab);
            });
            renderInspector();
        });

        dom.toolbar.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-amode]');
            if (!btn) return;
            var act = btn.getAttribute('data-amode');
            vibrate(12);
            cancelActiveInteraction();

            if (act === 'add_image') {
                setActiveTool('image');
                if (dom.imgInput) dom.imgInput.click();
                return;
            }
            if (act === 'run_ocr') {
                runPageOcr(true);
                return;
            }
            setActiveTool(act);
        });

        dom.zoomPill.addEventListener('click', function () {
            resetViewTransform();
            vibrate(10);
        });

        dom.imgInput.addEventListener('change', function (e) {
            var f = e.target.files && e.target.files[0];
            dom.imgInput.value = '';
            if (!f) return;
            readImageFile(f, function (dataUrl, iw, ih) {
                var maxW = 0.42;
                var aspect = (ih / Math.max(1, iw)) * (state.width / Math.max(1, state.height));
                var w = maxW;
                var h = Math.min(0.45, Math.max(0.08, w * aspect));
                var item = {
                    id: nextId('img'),
                    kind: 'image',
                    isNew: true,
                    x: (1 - w) / 2,
                    y: (1 - h) / 2,
                    w: w,
                    h: h,
                    dataUrl: dataUrl,
                    opacity: 1,
                    modified: true,
                    deleted: false,
                    label: f.name || 'Imagen insertada'
                };
                state.items.push(item);
                state.selectedId = item.id;
                pushHistory();
                renderAll();
                toast('Imagen insertada · muévela o redimensiona', 'success');
            });
        });

        dom.replaceImgInput.addEventListener('change', function (e) {
            var f = e.target.files && e.target.files[0];
            dom.replaceImgInput.value = '';
            if (!f || !state.selectedId) return;
            var it = findItem(state.selectedId);
            if (!it || it.kind !== 'image') return;
            readImageFile(f, function (dataUrl) {
                it.dataUrl = dataUrl;
                it.modified = true;
                it.deleted = false;
                it.label = f.name || 'Imagen reemplazada';
                pushHistory();
                renderAll();
                toast('Imagen reemplazada', 'success');
            });
        });

        dom.editCancel.addEventListener('click', closeEditModal);
        dom.editModal.addEventListener('click', function (e) {
            if (e.target === dom.editModal) closeEditModal();
        });

        setupStageGestures();
    }

    function cancelActiveInteraction() {
        state.drag = null;
        state.pinch = null;
        clearStaticCache();
        if (state.canvasRaf) { cancelAnimationFrame(state.canvasRaf); state.canvasRaf = 0; }
        if (state.viewRaf) { cancelAnimationFrame(state.viewRaf); state.viewRaf = 0; }
    }

    function setActiveTool(tool) {
        state.activeTool = tool;
        // Limpiar selección si no pertenece a la nueva herramienta activa
        if (state.selectedId) {
            var sel = findItem(state.selectedId);
            if (!sel || !isItemInteractiveInTool(sel, tool)) {
                state.selectedId = null;
            }
        }
        if (dom.toolbar) {
            dom.toolbar.querySelectorAll('[data-amode]').forEach(function (b) {
                b.classList.toggle('active', b.getAttribute('data-amode') === tool);
            });
        }
        updateDefaultHint();
        renderOverlay();
        renderSelectionBar();
    }

    function isPlacementTool(tool) {
        return tool === 'add_text' || tool === 'add_comment' || tool === 'add_patch';
    }

    function isItemVisibleInTool(it, tool) {
        if (it.deleted || it.hidden) return false;
        if (tool === 'all' || isPlacementTool(tool)) return true;
        if (tool === 'text') return it.kind === 'text';
        if (tool === 'image') return it.kind === 'image';
        if (tool === 'comment') return it.kind === 'comment';
        return true;
    }

    function isItemInteractiveInTool(it, tool) {
        if (it.deleted || it.hidden) return false;
        if (isPlacementTool(tool)) return false; // En modo inserción, los toques van limpios a la página
        if (tool === 'all') return true;
        return it.kind === tool;
    }

    function readImageFile(file, cb) {
        var r = new FileReader();
        r.onload = function (ev) {
            var img = new Image();
            img.onload = function () {
                var maxDim = 1600;
                var sw = img.naturalWidth || img.width;
                var sh = img.naturalHeight || img.height;
                var sc = Math.min(1, maxDim / Math.max(sw, sh));
                var c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(sw * sc));
                c.height = Math.max(1, Math.round(sh * sc));
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                var mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
                cb(c.toDataURL(mime, 0.92), c.width, c.height);
            };
            img.src = ev.target.result;
        };
        r.readAsDataURL(file);
    }

    function setHint(shortText, detailText) {
        if (dom.hintBar) dom.hintBar.textContent = shortText;
        if (dom.hintDetails) dom.hintDetails.textContent = detailText || shortText;
    }

    function updateHintExpandedUI() {
        if (!dom.hintWrap || !dom.hintToggle) return;
        dom.hintWrap.classList.toggle('expanded', state.hintExpanded);
        dom.hintToggle.textContent = state.hintExpanded ? 'Ocultar ▴' : 'Ver más ▾';
    }

    function updateDefaultHint() {
        var pair = TOOL_HINTS[state.activeTool] || TOOL_HINTS.all;
        setHint(pair[0], pair[1]);
    }

    function findItem(id) {
        for (var i = 0; i < state.items.length; i++) {
            if (state.items[i].id === id) return state.items[i];
        }
        return null;
    }

    function cloneItems(arr) {
        return JSON.parse(JSON.stringify(arr.map(function (it) {
            var c = Object.assign({}, it);
            delete c._imgEl;
            return c;
        })));
    }

    function pushHistory() {
        if (state.historyIdx < state.history.length - 1) {
            state.history = state.history.slice(0, state.historyIdx + 1);
        }
        state.history.push(cloneItems(state.items));
        if (state.history.length > 30) state.history.shift();
        else state.historyIdx++;
        updateUndoButtons();
    }

    function updateUndoButtons() {
        if (dom.undoBtn) dom.undoBtn.disabled = state.historyIdx <= 0;
        if (dom.redoBtn) dom.redoBtn.disabled = state.historyIdx >= state.history.length - 1;
    }

    function undo() {
        if (state.historyIdx <= 0) return;
        cancelActiveInteraction();
        state.historyIdx--;
        state.items = cloneItems(state.history[state.historyIdx]);
        if (state.selectedId && !findItem(state.selectedId)) state.selectedId = null;
        updateUndoButtons();
        renderAll();
    }

    function redo() {
        if (state.historyIdx >= state.history.length - 1) return;
        cancelActiveInteraction();
        state.historyIdx++;
        state.items = cloneItems(state.history[state.historyIdx]);
        if (state.selectedId && !findItem(state.selectedId)) state.selectedId = null;
        updateUndoButtons();
        renderAll();
    }

    function sampleBackgroundHex(nx, ny, nw, nh) {
        if (!state.baseCanvas) return '#ffffff';
        try {
            var cw = state.baseCanvas.width;
            var ch = state.baseCanvas.height;
            // Motor Rust WASM: muestreo perimetral de 24 puntos con percentil 65 sobre buffer cacheado (cero GPU stall)
            if (hasRust() && typeof window.EEnigmaTurbo.sampleCachedPaperHex === 'function') {
                var rx = Math.max(0, Math.floor(nx * cw));
                var ry = Math.max(0, Math.floor(ny * ch));
                var rw = Math.max(1, Math.ceil(nw * cw));
                var rh = Math.max(1, Math.ceil(nh * ch));
                var rustHex = window.EEnigmaTurbo.sampleCachedPaperHex(rx, ry, rw, rh);
                if (rustHex) return rustHex;
            }
            var g = state.baseCanvas.getContext('2d');
            var pts = [
                [Math.max(0, Math.floor(nx * cw) - 3), Math.max(0, Math.floor(ny * ch) - 3)],
                [Math.min(cw - 1, Math.ceil((nx + nw) * cw) + 3), Math.max(0, Math.floor(ny * ch) - 3)],
                [Math.max(0, Math.floor(nx * cw) - 3), Math.min(ch - 1, Math.ceil((ny + nh) * ch) + 3)],
                [Math.min(cw - 1, Math.ceil((nx + nw) * cw) + 3), Math.min(ch - 1, Math.ceil((ny + nh) * ch) + 3)]
            ];
            var rs = [], gs = [], bs = [];
            pts.forEach(function (p) {
                var d = g.getImageData(p[0], p[1], 1, 1).data;
                rs.push(d[0]); gs.push(d[1]); bs.push(d[2]);
            });
            rs.sort(function (a, b) { return a - b; });
            gs.sort(function (a, b) { return a - b; });
            bs.sort(function (a, b) { return a - b; });
            return '#' + [rs[2], gs[2], bs[2]].map(function (v) { return v.toString(16).padStart(2, '0'); }).join('');
        } catch (e) {
            return '#ffffff';
        }
    }

    function updatePageNavUI() {
        var totalAll = api().getPageCount ? api().getPageCount() : 1;
        var qLen = state.pageQueue.length || 1;
        var pNum = state.pageIndex + 1;
        if (dom.pageBadge) {
            dom.pageBadge.textContent = state.scopeLabel === 'Sel.'
                ? ('Pág. ' + pNum + ' (' + (state.queuePos + 1) + '/' + qLen + ' sel.)')
                : ('Pág. ' + pNum + ' de ' + totalAll);
        }
        if (dom.prevPageBtn) dom.prevPageBtn.disabled = state.queuePos <= 0;
        if (dom.nextPageBtn) dom.nextPageBtn.disabled = state.queuePos >= qLen - 1;
        if (dom.scopeBtn) {
            var sel = api().getSelectedIndexes ? api().getSelectedIndexes() : [];
            if (sel.length > 0) {
                dom.scopeBtn.style.display = 'inline-flex';
                dom.scopeBtn.textContent = state.scopeLabel === 'Sel.' ? ('Solo sel. (' + sel.length + ')') : ('Todas (' + totalAll + ')');
            } else {
                dom.scopeBtn.style.display = 'none';
            }
        }
    }

    function toggleScope() {
        cancelActiveInteraction();
        persistCurrentPageToApp(true);
        var totalAll = api().getPageCount ? api().getPageCount() : 1;
        var sel = api().getSelectedIndexes ? api().getSelectedIndexes() : [];
        if (state.scopeLabel === 'Sel.' || sel.length === 0) {
            state.scopeLabel = 'Todas';
            state.pageQueue = [];
            for (var i = 0; i < totalAll; i++) state.pageQueue.push(i);
            state.queuePos = Math.max(0, state.pageQueue.indexOf(state.pageIndex));
            toast('Mostrando TODAS las páginas (' + totalAll + ')', 'info');
        } else {
            state.scopeLabel = 'Sel.';
            state.pageQueue = sel.slice();
            var idxInSel = state.pageQueue.indexOf(state.pageIndex);
            state.queuePos = idxInSel >= 0 ? idxInSel : 0;
            toast('Mostrando SOLO seleccionadas (' + sel.length + ')', 'info');
        }
        loadPageAtIndex(state.pageQueue[state.queuePos]);
    }

    function stepQueue(delta) {
        var nextPos = state.queuePos + delta;
        if (nextPos < 0 || nextPos >= state.pageQueue.length) return;
        cancelActiveInteraction();
        persistCurrentPageToApp(true);
        state.queuePos = nextPos;
        loadPageAtIndex(state.pageQueue[state.queuePos]);
        vibrate(12);
    }

    function runPageOcr(userTriggered) {
        if (state.ocrBusy) {
            if (userTriggered) toast('OCR ya está analizando la página...', 'info');
            return;
        }
        if (!api().runOcr || !state.baseCanvas) {
            if (userTriggered) toast('OCR local no disponible', 'error');
            return;
        }
        state.ocrBusy = true;
        var myToken = ++state.ocrToken;
        var targetIdx = state.pageIndex;
        if (userTriggered) toast('Analizando texto con OCR 100% local...', 'info');
        setHint('⏳ Leyendo texto con OCR 100% local...', 'Reconociendo texto directamente en tu celular para convertirlo en bloques editables.');

        var dataUrl = state.baseCanvas.toDataURL('image/jpeg', 0.92);
        // Pre-procesado Dual-Engine (Blood luma stats + Rust Unsharp Mask) para OCR más nítido
        if (hasRust() && hasBlood()) {
            try {
                var oc = document.createElement('canvas');
                oc.width = state.width; oc.height = state.height;
                var octx = oc.getContext('2d');
                octx.drawImage(state.baseCanvas, 0, 0);
                var oimg = octx.getImageData(0, 0, state.width, state.height);
                var st = window.EEnigmaBlood.pageLumaStats(oimg.data);
                if (st && st.inkPermille > 2) {
                    var amt = st.avgLuma < 175 ? 0.65 : 0.42;
                    if (window.EEnigmaTurbo.applyUnsharpMask(oimg.data, state.width, state.height, amt, 6)) {
                        octx.putImageData(oimg, 0, 0);
                        dataUrl = oc.toDataURL('image/jpeg', 0.93);
                    }
                }
            } catch (ocrPrepErr) {}
        }
        api().runOcr(dataUrl).then(function (res) {
            state.ocrBusy = false;
            if (!state.open || state.pageIndex !== targetIdx || myToken !== state.ocrToken) return;
            var blocks = (res && res.blocks) || [];
            if (!blocks.length) {
                updateDefaultHint();
                if (userTriggered) toast('No se detectó texto legible en esta página', 'info');
                return;
            }
            var preserved = state.items.filter(function (it) { return !(it.kind === 'text' && it.isOriginal && !it.modified); });
            var newTxt = blocks.map(function (tb) {
                return {
                    id: nextId('txt'),
                    kind: 'text',
                    isOriginal: true,
                    origX: tb.x, origY: tb.y, origW: tb.w, origH: tb.h,
                    origText: tb.text,
                    x: tb.x, y: tb.y, w: tb.w, h: tb.h,
                    text: tb.text,
                    fontSize: Math.max(10, Math.round(tb.h * state.height * 0.80)),
                    color: '#111827',
                    bgColor: null,
                    fontFamily: 'sans-serif',
                    bold: false,
                    italic: false,
                    modified: false,
                    deleted: false
                };
            });
            state.items = newTxt.concat(preserved);
            var pg = api().getPage ? api().getPage(targetIdx) : null;
            if (pg) pg.textBlocks = blocks;
            pushHistory();
            updateDefaultHint();
            renderAll();
            toast('OCR listo: ' + blocks.length + ' bloques editables', 'success');
        }).catch(function (err) {
            state.ocrBusy = false;
            if (!state.open || state.pageIndex !== targetIdx) return;
            updateDefaultHint();
            if (userTriggered) toast('Error OCR: ' + (err && err.message ? err.message : err), 'error');
        });
    }

    function loadPageAtIndex(pageIndex) {
        var page = api().getPage ? api().getPage(pageIndex) : null;
        if (!page) return;
        cancelActiveInteraction();
        state.ocrBusy = false;
        state.ocrToken++;
        state.pageIndex = pageIndex;
        state.selectedId = null;
        state.history = [];
        state.historyIdx = -1;
        updatePageNavUI();

        var img = new Image();
        img.onload = function () {
            if (!state.open || state.pageIndex !== pageIndex) return;
            state.baseImg = img;
            state.width = img.naturalWidth || page.width || 1000;
            state.height = img.naturalHeight || page.height || 1400;

            var bc = document.createElement('canvas');
            bc.width = state.width;
            bc.height = state.height;
            var bctx = bc.getContext('2d', { willReadFrequently: true });
            bctx.drawImage(img, 0, 0, state.width, state.height);
            state.baseCanvas = bc;
            clearStaticCache();

            // Subir UNA SOLA VEZ el buffer RGBA al motor Rust WASM (elimina stalls getImageData)
            if (hasRust() && typeof window.EEnigmaTurbo.setArchPageBuffer === 'function') {
                try {
                    var pageImgData = bctx.getImageData(0, 0, state.width, state.height);
                    window.EEnigmaTurbo.setArchPageBuffer(pageImgData.data, state.width, state.height);
                } catch (bufErr) {}
            }

            state.items = buildInitialItems(page);
            pushHistory();
            updateDefaultHint();
            resetViewTransform();
            requestAnimationFrame(renderAll);

            var hasText = state.items.some(function (it) { return it.kind === 'text' && !it.deleted; });
            if (!hasText && api().runOcr) {
                setTimeout(function () { if (state.open && state.pageIndex === pageIndex) runPageOcr(false); }, 200);
            }
        };
        // Arquitecto siempre trabaja sobre su propia base limpia (separada de capas de Studio)
        img.src = page.baseDataUrl || page.dataUrl;
    }

    function open(pageIndex, opts) {
        // Exclusividad estricta: nunca abiertos Studio y Arquitecto al mismo tiempo
        if (window.EEnigmaStudio && window.EEnigmaStudio.isOpen && window.EEnigmaStudio.isOpen()) {
            window.EEnigmaStudio.close();
        }
        initDom();
        if (!dom.modal) return;
        var total = api().getPageCount ? api().getPageCount() : 0;
        if (total === 0) { toast('Carga primero un PDF para abrir el Modo Arquitecto', 'error'); return; }

        opts = opts || {};
        var sel = api().getSelectedIndexes ? api().getSelectedIndexes() : [];
        if (opts.onlySelected && sel.length > 0) {
            state.scopeLabel = 'Sel.';
            state.pageQueue = sel.slice();
            var pos = state.pageQueue.indexOf(pageIndex);
            state.queuePos = pos >= 0 ? pos : 0;
        } else {
            state.scopeLabel = 'Todas';
            state.pageQueue = [];
            for (var i = 0; i < total; i++) state.pageQueue.push(i);
            state.queuePos = Math.max(0, Math.min(total - 1, typeof pageIndex === 'number' ? pageIndex : 0));
        }

        state.activeTool = 'all';
        state.inspectorTab = 'all';
        state.inspectorOpen = false;
        state.hintExpanded = false;
        dom.inspector.classList.remove('open');
        updateHintExpandedUI();

        state.open = true;
        dom.modal.classList.add('active');
        setActiveTool('all');
        loadPageAtIndex(state.pageQueue[state.queuePos]);
    }

    function groupTextBlocks(blocks) {
        if (!blocks || !blocks.length) return [];
        var sorted = blocks.slice().sort(function (a, b) {
            if (Math.abs(a.y - b.y) > Math.min(a.h, b.h) * 0.55) return a.y - b.y;
            return a.x - b.x;
        });
        // Motor Blood WASM: fusión rápida de bloques de texto en líneas base
        if (sorted.length >= 2 && hasBlood() && typeof window.EEnigmaBlood.archMergeTextLines === 'function') {
            var bloodMerged = window.EEnigmaBlood.archMergeTextLines(sorted);
            if (bloodMerged && bloodMerged.length) return bloodMerged;
        }
        var merged = [];
        sorted.forEach(function (b) {
            var prev = merged[merged.length - 1];
            if (prev &&
                Math.abs(prev.y - b.y) <= Math.max(prev.h, b.h) * 0.45 &&
                Math.abs(prev.h - b.h) <= Math.max(prev.h, b.h) * 0.45 &&
                (b.x - (prev.x + prev.w)) < Math.max(0.035, prev.h * 1.4) &&
                (b.x - (prev.x + prev.w)) > -0.015) {
                var gap = b.x - (prev.x + prev.w);
                prev.text += (gap > 0.003 ? ' ' : '') + b.text;
                var right = Math.max(prev.x + prev.w, b.x + b.w);
                var bottom = Math.max(prev.y + prev.h, b.y + b.h);
                prev.x = Math.min(prev.x, b.x);
                prev.y = Math.min(prev.y, b.y);
                prev.w = right - prev.x;
                prev.h = bottom - prev.y;
            } else {
                merged.push({ text: b.text, x: b.x, y: b.y, w: b.w, h: b.h });
            }
        });
        return merged;
    }

    function buildInitialItems(page) {
        if (page.architectItems && page.architectItems.length) {
            return cloneItems(page.architectItems);
        }
        var items = [];
        groupTextBlocks(page.textBlocks || []).forEach(function (tb) {
            items.push({
                id: nextId('txt'),
                kind: 'text',
                isOriginal: true,
                origX: tb.x, origY: tb.y, origW: tb.w, origH: tb.h,
                origText: tb.text,
                x: tb.x, y: tb.y, w: tb.w, h: tb.h,
                text: tb.text,
                fontSize: Math.max(10, Math.round(tb.h * state.height * 0.80)),
                color: '#111827',
                bgColor: null,
                fontFamily: 'sans-serif',
                bold: false,
                italic: false,
                modified: false,
                deleted: false
            });
        });

        (page.pdfImages || []).forEach(function (im, idx) {
            items.push({
                id: nextId('img'),
                kind: 'image',
                isOriginal: true,
                origX: im.x, origY: im.y, origW: im.w, origH: im.h,
                x: im.x, y: im.y, w: im.w, h: im.h,
                dataUrl: null,
                opacity: 1,
                modified: false,
                deleted: false,
                label: im.name || ('Imagen PDF #' + (idx + 1))
            });
        });

        (page.annotations || []).forEach(function (an, idx) {
            items.push({
                id: nextId('cmt'),
                kind: 'comment',
                isOriginal: true,
                x: typeof an.x === 'number' ? an.x : 0.85,
                y: typeof an.y === 'number' ? an.y : Math.min(0.9, 0.08 + idx * 0.08),
                w: 0.055,
                h: 0.042,
                author: an.author || 'Autor',
                date: an.date || new Date().toLocaleDateString('es-MX'),
                contents: an.contents || '',
                subtype: an.subtype || 'Text',
                color: an.color || '#F59E0B',
                replies: an.replies ? an.replies.slice() : [],
                deleted: false
            });
        });

        return items;
    }

    function renderAll() {
        renderCanvas();
        renderOverlay();
        renderSelectionBar();
        updateInspectorBadge();
        if (state.inspectorOpen) renderInspector();
    }

    function scheduleCanvasRender() {
        if (state.canvasRaf) return;
        state.canvasRaf = requestAnimationFrame(function () {
            state.canvasRaf = 0;
            renderCanvas();
        });
    }

    function drawRoundedRect(g, x, y, w, h, r) {
        r = Math.max(0, Math.min(r, w / 2, h / 2));
        g.beginPath();
        g.moveTo(x + r, y);
        g.lineTo(x + w - r, y);
        g.quadraticCurveTo(x + w, y, x + w, y + r);
        g.lineTo(x + w, y + h - r);
        g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        g.lineTo(x + r, y + h);
        g.quadraticCurveTo(x, y + h, x, y + h - r);
        g.lineTo(x, y + r);
        g.quadraticCurveTo(x, y, x + r, y);
        g.closePath();
    }

    /* ── Captura sincrónica de píxeles reales para imágenes originales del PDF ── */
    function ensureOriginalImageCaptured(it) {
        if (!it || it.kind !== 'image' || !it.isOriginal) return;
        if (!state.baseCanvas) return;
        if (!it.dataUrl) {
            var ox = it.origX != null ? it.origX : it.x;
            var oy = it.origY != null ? it.origY : it.y;
            var ow = it.origW != null ? it.origW : it.w;
            var oh = it.origH != null ? it.origH : it.h;
            var sx = Math.max(0, Math.floor(ox * state.width));
            var sy = Math.max(0, Math.floor(oy * state.height));
            var sw = Math.max(4, Math.min(state.width - sx, Math.ceil(ow * state.width)));
            var sh = Math.max(4, Math.min(state.height - sy, Math.ceil(oh * state.height)));
            var c = document.createElement('canvas');
            c.width = sw;
            c.height = sh;
            c.getContext('2d').drawImage(state.baseCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
            it.dataUrl = c.toDataURL('image/png');
            // Caché sincrónica en memoria (dibuja inmediatamente sin parpadeo al arrastrar)
            it._imgEl = c;
            it._imgEl._src = it.dataUrl;
        }
    }

    /* ── Gestión de Capas: Visibilidad (Ojo) y Orden Z (Al frente / Atrás / Subir / Bajar) ── */
    function toggleItemVisibility(id) {
        var it = findItem(id);
        if (!it || it.deleted) return;
        if (it.kind === 'image' && it.isOriginal && !it.dataUrl) {
            ensureOriginalImageCaptured(it);
        }
        it.hidden = !it.hidden;
        if (it.hidden && state.selectedId === id) {
            state.selectedId = null;
        }
        pushHistory();
        renderAll();
        vibrate(10);
        toast(it.hidden ? 'Capa oculta' : 'Capa visible', 'info');
    }

    function moveItemLayer(id, dir) {
        var idx = -1;
        for (var i = 0; i < state.items.length; i++) {
            if (state.items[i].id === id) { idx = i; break; }
        }
        if (idx < 0) return;
        var it = state.items[idx];
        var nextIdx = idx;
        if (dir === 'front') nextIdx = state.items.length - 1;
        else if (dir === 'back') nextIdx = 0;
        else if (dir === 'up') nextIdx = Math.min(state.items.length - 1, idx + 1);
        else if (dir === 'down') nextIdx = Math.max(0, idx - 1);

        if (nextIdx === idx) {
            toast(dir === 'front' || dir === 'up' ? 'Esta capa ya está al frente' : 'Esta capa ya está atrás', 'info');
            return;
        }
        // Si se mueve al frente una imagen/texto original del PDF, se captura para respetar su nuevo orden Z
        if (it.isOriginal) {
            if (it.kind === 'image') ensureOriginalImageCaptured(it);
            it.modified = true;
        }
        state.items.splice(idx, 1);
        state.items.splice(nextIdx, 0, it);
        pushHistory();
        renderAll();
        vibrate(10);
        var msg = dir === 'front' ? 'Capa traída al frente'
            : dir === 'back' ? 'Capa enviada atrás'
            : dir === 'up' ? 'Capa subida un nivel'
            : 'Capa bajada un nivel';
        toast(msg, 'info');
    }

    function drawOriginalMask(g, W, H, it) {
        if (!it.isOriginal || it.kind === 'comment') return;
        if (!(it.modified || it.deleted || it.hidden)) return;
        var maskCol = it.bgColor || sampleBackgroundHex(it.origX, it.origY, it.origW, it.origH);
        it.bgColor = maskCol;
        g.save();
        g.fillStyle = maskCol;
        if (it.kind === 'text') {
            var padX = Math.max(2, W * 0.003);
            var padY = Math.max(2, H * 0.002);
            g.fillRect(it.origX * W - padX, it.origY * H - padY, it.origW * W + padX * 2, it.origH * H + padY * 2);
        } else if (it.kind === 'image') {
            g.fillRect(it.origX * W - 2, it.origY * H - 2, it.origW * W + 4, it.origH * H + 4);
        }
        g.restore();
    }

    function drawItemOnContext(g, W, H, it) {
        if (it.deleted || it.hidden) return;

        if (it.kind === 'patch') {
            g.save();
            g.globalAlpha = it.opacity != null ? it.opacity : 1;
            var px = it.x * W, py = it.y * H, pw = it.w * W, ph = it.h * H;
            var rad = (it.radius || 0) * (W / Math.max(1, state.width));
            if (it.pixelate && state.baseCanvas && hasRust() && typeof window.EEnigmaTurbo.fastPixelateRegion === 'function') {
                // Censura pixelada real acelerada en Rust WASM
                var bx0 = Math.max(0, Math.floor(px)), by0 = Math.max(0, Math.floor(py));
                var bw0 = Math.max(4, Math.min(W - bx0, Math.ceil(pw)));
                var bh0 = Math.max(4, Math.min(H - by0, Math.ceil(ph)));
                var pCan = document.createElement('canvas');
                pCan.width = bw0; pCan.height = bh0;
                var pCtx = pCan.getContext('2d');
                pCtx.drawImage(state.baseCanvas, bx0, by0, bw0, bh0, 0, 0, bw0, bh0);
                var pImg = pCtx.getImageData(0, 0, bw0, bh0);
                var blk = Math.max(8, Math.round(Math.min(bw0, bh0) * 0.12));
                if (window.EEnigmaTurbo.fastPixelateRegion(pImg.data, bw0, bh0, 0, 0, bw0, bh0, blk)) {
                    pCtx.putImageData(pImg, 0, 0);
                    drawRoundedRect(g, px, py, pw, ph, rad);
                    g.clip();
                    g.drawImage(pCan, bx0, by0, bw0, bh0);
                }
            } else {
                drawRoundedRect(g, px, py, pw, ph, rad);
                if (!it.noFill) {
                    g.fillStyle = it.color || '#ffffff';
                    g.fill();
                }
            }
            if (it.borderEnabled && it.borderColor) {
                drawRoundedRect(g, px, py, pw, ph, rad);
                g.strokeStyle = it.borderColor;
                g.lineWidth = Math.max(2, (it.borderWidth || 3) * (W / Math.max(1, state.width)));
                g.stroke();
            }
            g.restore();
            return;
        }

        if (it.kind === 'text') {
            if (!it.isOriginal || it.modified) {
                g.save();
                var tx = it.x * W;
                var ty = it.y * H;
                var fs = Math.max(8, (it.fontSize || 24) * (W / Math.max(1, state.width)));
                g.font = (it.italic ? 'italic ' : '') + (it.bold ? '700 ' : '400 ') + fs + 'px ' + (it.fontFamily || 'sans-serif');
                g.textBaseline = 'top';
                var lines = String(it.text || '').split('\n');
                var lh = fs * 1.2;
                g.fillStyle = it.color || '#111827';
                lines.forEach(function (l, idx) { g.fillText(l, tx, ty + idx * lh); });
                g.restore();
            }
            return;
        }

        if (it.kind === 'image') {
            if (it.isOriginal && it.modified && !it.dataUrl) {
                ensureOriginalImageCaptured(it);
            }
            if (it.dataUrl) {
                var cacheImg = it._imgEl;
                if (!cacheImg || cacheImg._src !== it.dataUrl) {
                    cacheImg = new Image();
                    cacheImg._src = it.dataUrl;
                    cacheImg.onload = function () { scheduleCanvasRender(); };
                    cacheImg.src = it.dataUrl;
                    it._imgEl = cacheImg;
                }
                var isReady = (cacheImg instanceof HTMLCanvasElement) || (cacheImg.complete && cacheImg.naturalWidth > 0);
                if (isReady) {
                    g.save();
                    g.globalAlpha = it.opacity != null ? it.opacity : 1;
                    g.drawImage(cacheImg, it.x * W, it.y * H, it.w * W, it.h * H);
                    g.restore();
                }
            }
        }
    }

    function renderCanvas() {
        if (!state.baseCanvas || !dom.canvas) return;
        if (dom.canvas.width !== state.width || dom.canvas.height !== state.height) {
            dom.canvas.width = state.width;
            dom.canvas.height = state.height;
        }
        var g = dom.canvas.getContext('2d');
        g.clearRect(0, 0, state.width, state.height);

        // Ruta ultrarrápida con doble búfer offscreen durante arrastre/redimensión (60/120fps)
        if (staticCacheReady && staticCacheCanvas && state.drag && state.drag.item && state.drag.item.kind !== 'comment') {
            g.drawImage(staticCacheCanvas, 0, 0);
            drawItemOnContext(g, state.width, state.height, state.drag.item);
            for (var ai = 0; ai < staticCacheAbove.length; ai++) {
                drawItemOnContext(g, state.width, state.height, staticCacheAbove[ai]);
            }
            drawArchGuides(g, state.width, state.height);
            return;
        }

        g.drawImage(state.baseCanvas, 0, 0);

        // Pasada 1: máscaras limpias sobre elementos originales movidos, ocultos o eliminados
        for (var i = 0; i < state.items.length; i++) {
            drawOriginalMask(g, state.width, state.height, state.items[i]);
        }
        // Pasada 2: dibujado en orden Z estricto (del fondo al frente según el orden de capas)
        for (var j = 0; j < state.items.length; j++) {
            if (state.items[j].kind !== 'comment') drawItemOnContext(g, state.width, state.height, state.items[j]);
        }
        drawArchGuides(g, state.width, state.height);
    }

    function renderOverlay() {
        if (!dom.overlay) return;
        var frag = document.createDocumentFragment();
        var commentNum = 0;

        for (var i = 0; i < state.items.length; i++) {
            var it = state.items[i];
            if (!isItemVisibleInTool(it, state.activeTool)) continue;
            var interactive = isItemInteractiveInTool(it, state.activeTool);
            var box = document.createElement('div');
            box.dataset.archId = it.id;

            if (it.kind === 'comment') {
                commentNum++;
                box.className = 'arch-comment-pin' + (it.id === state.selectedId ? ' selected' : '') + (interactive ? '' : ' passive');
                box.style.left = (it.x * 100) + '%';
                box.style.top = (it.y * 100) + '%';
                box.style.background = it.color || '#F59E0B';
                box.innerHTML = '<span>💬' + commentNum + '</span>';
            } else {
                box.className = 'arch-box arch-box-' + it.kind +
                    (it.modified || it.isNew ? ' modified' : '') +
                    (it.id === state.selectedId ? ' selected' : '') +
                    (interactive ? '' : ' passive');
                box.style.left = (it.x * 100) + '%';
                box.style.top = (it.y * 100) + '%';
                box.style.width = Math.max(2.5, it.w * 100) + '%';
                box.style.height = Math.max(1.8, it.h * 100) + '%';

                if (it.id === state.selectedId && interactive) {
                    var handle = document.createElement('div');
                    handle.className = 'arch-resize-handle';
                    handle.dataset.resizeId = it.id;
                    box.appendChild(handle);
                }
            }
            frag.appendChild(box);
        }
        dom.overlay.innerHTML = '';
        dom.overlay.appendChild(frag);
    }

    /* ── Barra Contextual del Elemento Seleccionado (cero botones flotantes encimados) ── */
    function renderSelectionBar() {
        if (!dom.selBar) return;
        var it = state.selectedId ? findItem(state.selectedId) : null;
        if (!it || it.deleted) {
            dom.selBar.style.display = 'none';
            dom.selBar.innerHTML = '';
            return;
        }
        var label = it.kind === 'text' ? '📝 Texto'
            : it.kind === 'image' ? '🖼️ Imagen'
            : it.kind === 'comment' ? '💬 Comentario'
            : '⬚ Parche';

        var html = '<span class="arch-sel-label">' + label + '</span><div class="arch-sel-btns">';
        html += '<button type="button" class="arch-sel-btn primary" data-selact="edit">✏️ Editar</button>';
        if (it.kind !== 'comment') {
            html += '<button type="button" class="arch-sel-btn" data-selact="front" title="Traer al frente">⬆ Frente</button>';
            html += '<button type="button" class="arch-sel-btn" data-selact="back" title="Enviar atrás">⬇ Atrás</button>';
        }
        html += '<button type="button" class="arch-sel-btn" data-selact="hide" title="Ocultar capa">👁 Ocultar</button>';
        if (it.kind === 'image') {
            html += '<button type="button" class="arch-sel-btn" data-selact="replace">🔄 Reemplazar</button>';
            html += '<button type="button" class="arch-sel-btn" data-selact="extract">💾 Extraer</button>';
        }
        html += '<button type="button" class="arch-sel-btn danger" data-selact="delete">🗑️ Borrar</button>';
        html += '<button type="button" class="arch-sel-btn" data-selact="done">✓</button></div>';
        dom.selBar.innerHTML = html;
        dom.selBar.style.display = 'flex';

        dom.selBar.querySelectorAll('[data-selact]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var act = btn.getAttribute('data-selact');
                vibrate(10);
                if (act === 'edit') openItemEditor(it.id);
                else if (act === 'front') moveItemLayer(it.id, 'front');
                else if (act === 'back') moveItemLayer(it.id, 'back');
                else if (act === 'hide') toggleItemVisibility(it.id);
                else if (act === 'replace' && dom.replaceImgInput) dom.replaceImgInput.click();
                else if (act === 'extract') extractRegionPng(it);
                else if (act === 'delete') {
                    it.deleted = true;
                    state.selectedId = null;
                    pushHistory();
                    renderAll();
                    toast('Elemento eliminado', 'info');
                } else if (act === 'done') {
                    state.selectedId = null;
                    renderOverlay();
                    renderSelectionBar();
                }
            });
        });
    }

    function updateInspectorBadge() {
        if (!dom.inspectorCount) return;
        var active = state.items.filter(function (i) { return !i.deleted; }).length;
        dom.inspectorCount.textContent = String(active);
    }

    function reorderItemRelative(dragId, targetId, placeAboveVisual) {
        if (!dragId || !targetId || dragId === targetId) return false;
        var fromIdx = -1;
        for (var i = 0; i < state.items.length; i++) {
            if (state.items[i].id === dragId) { fromIdx = i; break; }
        }
        if (fromIdx < 0) return false;
        var item = state.items[fromIdx];

        state.items.splice(fromIdx, 1);

        var targetIdx = -1;
        for (var j = 0; j < state.items.length; j++) {
            if (state.items[j].id === targetId) { targetIdx = j; break; }
        }
        if (targetIdx < 0) {
            state.items.splice(fromIdx, 0, item);
            return false;
        }
        // En la lista visual: arriba = frente (mayor índice en state.items), abajo = fondo (menor índice)
        var insertAt = placeAboveVisual ? (targetIdx + 1) : targetIdx;
        state.items.splice(insertAt, 0, item);

        if (item.isOriginal) {
            if (item.kind === 'image') ensureOriginalImageCaptured(item);
            item.modified = true;
        }
        pushHistory();
        renderAll();
        vibrate(14);
        toast('Orden de capas actualizado', 'info');
        return true;
    }

    function bindLayerTouchDrag(listEl) {
        if (!listEl || listEl._dragBound) return;
        listEl._dragBound = true;

        var active = null; // { ptrId, dragId, rowEl, handleEl, startY, targetId, above, autoScrollRaf }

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
            var rows = listEl.querySelectorAll('.arch-layer-row');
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
                active.targetId = bestRow.getAttribute('data-insp-id');
                active.above = placeAbove;
            } else {
                active.targetId = null;
            }
        }

        listEl.addEventListener('pointerdown', function (e) {
            var handle = e.target.closest('.layer-drag-handle');
            if (!handle) return;
            var row = handle.closest('.arch-layer-row');
            if (!row) return;
            e.preventDefault();
            e.stopPropagation();
            try { handle.setPointerCapture(e.pointerId); } catch (err) {}

            active = {
                ptrId: e.pointerId,
                dragId: row.getAttribute('data-insp-id'),
                rowEl: row,
                handleEl: handle,
                startY: e.clientY,
                lastY: e.clientY,
                targetId: null,
                above: true,
                autoScrollRaf: 0
            };
            row.classList.add('layer-dragging');
            vibrate(12);
        });

        listEl.addEventListener('pointermove', function (e) {
            if (!active || e.pointerId !== active.ptrId) return;
            e.preventDefault();
            active.lastY = e.clientY;
            var dy = e.clientY - active.startY;
            active.rowEl.style.transform = 'translate3d(0,' + dy.toFixed(1) + 'px,0) scale(1.02)';
            updateDropTarget(e.clientY);

            // Auto-scroll suave si el dedo se acerca al borde superior o inferior de la lista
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
                reorderItemRelative(dId, tId, ab);
            }
        }

        listEl.addEventListener('pointerup', function (e) { finishDrag(e, false); });
        listEl.addEventListener('pointercancel', function (e) { finishDrag(e, true); });
    }

    function renderInspector() {
        if (!dom.inspectorList) return;
        bindLayerTouchDrag(dom.inspectorList);

        // Mostrar capas de arriba (frente) hacia abajo (fondo), igual que en Modo Studio
        var filtered = state.items.filter(function (it) {
            if (it.deleted) return false;
            if (state.inspectorTab === 'all') return true;
            if (state.inspectorTab === 'text') return it.kind === 'text' || it.kind === 'patch';
            return it.kind === state.inspectorTab;
        }).slice().reverse();

        if (filtered.length === 0) {
            dom.inspectorList.innerHTML =
                '<div class="arch-empty-list">No hay capas en esta categoría.<br>Usa la barra inferior para añadir texto, imágenes, parches o comentarios.</div>';
            return;
        }

        var gripSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="5" y1="7" x2="19" y2="7"/><line x1="5" y1="12" x2="19" y2="12"/><line x1="5" y1="17" x2="19" y2="17"/></svg>';
        var eyeOnSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
        var eyeOffSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

        var html = '<div class="arch-drag-hint">Arrastra ≡ arriba o abajo para cambiar el orden</div>';
        filtered.forEach(function (it, posInFiltered) {
            var icon = it.kind === 'text' ? 'T' : (it.kind === 'image' ? '🖼' : (it.kind === 'comment' ? '💬' : '⬚'));
            var rawTitle = it.kind === 'text'
                ? (it.text || '(Vacío)')
                : it.kind === 'comment'
                    ? ((it.author || 'Nota') + ': ' + (it.contents || '(Sin texto)'))
                    : (it.label || 'Capa');
            var title = String(rawTitle).replace(/\s+/g, ' ').slice(0, 26);
            var isTop = posInFiltered === 0;
            var isBottom = posInFiltered === filtered.length - 1;

            html +=
                '<div class="layer-row arch-layer-row' + (it.id === state.selectedId ? ' selected' : '') + (it.hidden ? ' is-hidden' : '') + '" data-insp-id="' + esc(it.id) + '">' +
                    '<button type="button" class="layer-drag-handle" title="Arrastra para mover esta capa" aria-label="Arrastrar capa">' + gripSvg + '</button>' +
                    '<button type="button" class="layer-row-btn' + (it.hidden ? ' off' : '') + '" data-insp-eye="' + esc(it.id) + '" title="' + (it.hidden ? 'Mostrar capa' : 'Ocultar capa') + '" aria-label="Visibilidad">' + (it.hidden ? eyeOffSvg : eyeOnSvg) + '</button>' +
                    '<span class="layer-row-name" title="' + esc(rawTitle) + '"><span class="arch-mini-ico">' + icon + '</span> ' + esc(title) + '</span>' +
                    '<button type="button" class="layer-row-btn" data-insp-edit="' + esc(it.id) + '" title="Editar" aria-label="Editar">✎</button>' +
                    '<button type="button" class="layer-row-btn" data-insp-move="up" data-insp-target="' + esc(it.id) + '" title="Subir capa"' + (isTop ? ' disabled' : '') + '>▲</button>' +
                    '<button type="button" class="layer-row-btn" data-insp-move="down" data-insp-target="' + esc(it.id) + '" title="Bajar capa"' + (isBottom ? ' disabled' : '') + '>▼</button>' +
                    '<button type="button" class="layer-row-btn danger" data-insp-del="' + esc(it.id) + '" title="Eliminar" aria-label="Eliminar">🗑</button>' +
                '</div>';
        });

        // Fila fija inferior igual que en Modo Studio
        html += '<div class="layer-row base"><span style="width:24px;text-align:center;">📄</span><span class="layer-row-name">Fondo PDF (Pág. ' + (state.pageIndex + 1) + ')</span><span style="font-size:0.75em;">🔒</span></div>';
        dom.inspectorList.innerHTML = html;

        dom.inspectorList.querySelectorAll('.arch-layer-row').forEach(function (row) {
            row.addEventListener('click', function () {
                var id = row.getAttribute('data-insp-id');
                var it = findItem(id);
                if (it && it.hidden) {
                    toast('Esta capa está oculta · toca el ojo para volver a verla', 'info');
                    return;
                }
                state.selectedId = id;
                if (state.activeTool !== 'all') setActiveTool('all');
                else { renderOverlay(); renderSelectionBar(); }
                renderInspector();
            });
        });
        dom.inspectorList.querySelectorAll('[data-insp-eye]').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                toggleItemVisibility(btn.getAttribute('data-insp-eye'));
            });
        });
        dom.inspectorList.querySelectorAll('[data-insp-move]').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                moveItemLayer(btn.getAttribute('data-insp-target'), btn.getAttribute('data-insp-move'));
            });
        });
        dom.inspectorList.querySelectorAll('[data-insp-edit]').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                openItemEditor(btn.getAttribute('data-insp-edit'));
            });
        });
        dom.inspectorList.querySelectorAll('[data-insp-del]').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var did = btn.getAttribute('data-insp-del');
                var target = findItem(did);
                if (!target) return;
                target.deleted = true;
                if (state.selectedId === did) state.selectedId = null;
                pushHistory();
                renderAll();
                toast('Capa eliminada', 'info');
            });
        });
    }

    function closeEditModal() {
        if (dom.editModal) dom.editModal.classList.remove('active');
    }

    function openItemEditor(id) {
        var it = findItem(id);
        if (!it) return;
        state.selectedId = id;
        renderOverlay();
        renderSelectionBar();

        dom.editDelete.style.display = 'inline-flex';
        dom.editDelete.onclick = function () {
            it.deleted = true;
            state.selectedId = null;
            pushHistory();
            closeEditModal();
            renderAll();
            toast('Componente eliminado', 'info');
        };

        if (it.kind === 'text') {
            dom.editTitle.textContent = it.isOriginal ? '📝 Editar texto del PDF' : '📝 Editar texto insertado';
            var bgSample = it.bgColor || sampleBackgroundHex(it.origX != null ? it.origX : it.x, it.origY != null ? it.origY : it.y, it.w, it.h);
            dom.editBody.innerHTML =
                '<div class="form-group"><label>Contenido del texto:</label>' +
                '<textarea id="aeTextVal" rows="3">' + esc(it.text || '') + '</textarea></div>' +
                '<div class="form-row">' +
                '<div class="form-group"><label>Tipografía:</label>' +
                '<select id="aeTextFont">' +
                '<option value="sans-serif"' + (it.fontFamily === 'sans-serif' ? ' selected' : '') + '>Sans (Helvética)</option>' +
                '<option value="serif"' + (it.fontFamily === 'serif' ? ' selected' : '') + '>Serif (Times)</option>' +
                '<option value="monospace"' + (it.fontFamily === 'monospace' ? ' selected' : '') + '>Monospace (Courier)</option>' +
                '</select></div>' +
                '<div class="form-group"><label>Tamaño (px):</label>' +
                '<input type="number" id="aeTextSize" min="8" max="220" value="' + (it.fontSize || 24) + '"></div></div>' +
                '<div class="form-row">' +
                '<div class="form-group"><label>Color texto:</label>' +
                '<input type="color" id="aeTextColor" value="' + esc(it.color || '#111827') + '"></div>' +
                '<div class="form-group"><label>Fondo cubre-texto:</label>' +
                '<input type="color" id="aeTextBg" value="' + esc(bgSample) + '"></div></div>' +
                '<div class="st-style-toggles">' +
                '<button type="button" class="preset-chip' + (it.bold ? ' active' : '') + '" id="aeBold"><strong>B</strong> Negrita</button>' +
                '<button type="button" class="preset-chip' + (it.italic ? ' active' : '') + '" id="aeItalic"><em>I</em> Cursiva</button>' +
                '</div>';

            var bBtn = el('aeBold'), iBtn = el('aeItalic');
            bBtn.addEventListener('click', function () { bBtn.classList.toggle('active'); });
            iBtn.addEventListener('click', function () { iBtn.classList.toggle('active'); });

            dom.editApply.textContent = 'Aplicar cambio';
            dom.editApply.onclick = function () {
                it.text = el('aeTextVal').value;
                it.fontFamily = el('aeTextFont').value;
                it.fontSize = Math.max(8, parseInt(el('aeTextSize').value, 10) || 24);
                it.color = el('aeTextColor').value;
                it.bgColor = el('aeTextBg').value;
                it.bold = bBtn.classList.contains('active');
                it.italic = iBtn.classList.contains('active');
                it.modified = true;
                pushHistory();
                closeEditModal();
                renderAll();
                toast('Texto actualizado', 'success');
            };
        } else if (it.kind === 'comment') {
            dom.editTitle.textContent = '💬 Comentario estándar PDF';
            var repliesHtml = (it.replies || []).map(function (rp) {
                return '<div class="arch-reply-item"><strong>' + esc(rp.author) + '</strong> <small>(' + esc(rp.date) + ')</small><div>' + esc(rp.text) + '</div></div>';
            }).join('');
            var swatches = COMMENT_COLORS.map(function (c) {
                return '<button type="button" class="ink-swatch' + (it.color === c.hex ? ' active' : '') +
                    '" data-accol="' + c.hex + '" style="background:' + c.hex + '" title="' + c.name + '"></button>';
            }).join('');

            dom.editBody.innerHTML =
                '<div class="form-row">' +
                '<div class="form-group"><label>Autor:</label><input type="text" id="aeCmtAuthor" value="' + esc(it.author || 'EEnigma06') + '"></div>' +
                '<div class="form-group"><label>Color del pin:</label><div class="st-color-row" id="aeCmtColors">' + swatches + '</div></div></div>' +
                '<div class="form-group"><label>Comentario:</label>' +
                '<textarea id="aeCmtText" rows="3" placeholder="Escribe tu nota o comentario...">' + esc(it.contents || '') + '</textarea></div>' +
                (repliesHtml ? '<div class="form-group"><label>Respuestas:</label><div class="arch-replies-box">' + repliesHtml + '</div></div>' : '') +
                '<div class="form-group"><label>Añadir respuesta (opcional):</label>' +
                '<input type="text" id="aeCmtReply" placeholder="Responder a este comentario..."></div>';

            var pickedCol = it.color || '#F59E0B';
            el('aeCmtColors').addEventListener('click', function (ev) {
                var sw = ev.target.closest('[data-accol]');
                if (!sw) return;
                pickedCol = sw.getAttribute('data-accol');
                el('aeCmtColors').querySelectorAll('[data-accol]').forEach(function (s) {
                    s.classList.toggle('active', s === sw);
                });
            });

            dom.editApply.textContent = 'Guardar comentario';
            dom.editApply.onclick = function () {
                it.author = (el('aeCmtAuthor').value || 'EEnigma06').trim();
                it.contents = el('aeCmtText').value.trim();
                it.color = pickedCol;
                var rep = el('aeCmtReply').value.trim();
                if (rep) {
                    it.replies = it.replies || [];
                    it.replies.push({ author: it.author, date: new Date().toLocaleDateString('es-MX'), text: rep });
                }
                it.modified = true;
                pushHistory();
                closeEditModal();
                renderAll();
                toast('Comentario guardado (se exporta como /Annot PDF)', 'success');
            };
        } else if (it.kind === 'image') {
            dom.editTitle.textContent = '🖼️ Componente de Imagen';
            dom.editBody.innerHTML =
                '<p style="font-size:0.86em;color:var(--text-muted);margin-bottom:12px;">' + esc(it.label || 'Imagen del documento') + '</p>' +
                '<div class="form-group"><label>Opacidad: <strong id="aeImgOpVal">' + Math.round((it.opacity != null ? it.opacity : 1) * 100) + '%</strong></label>' +
                '<input type="range" id="aeImgOp" min="15" max="100" value="' + Math.round((it.opacity != null ? it.opacity : 1) * 100) + '"></div>' +
                '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">' +
                '<button type="button" class="btn btn-primary btn-sm" id="aeImgReplaceBtn">🔄 Reemplazar imagen</button>' +
                '<button type="button" class="btn btn-teal btn-sm" id="aeImgExtractBtn">💾 Extraer esta región</button>' +
                '</div>';

            el('aeImgOp').addEventListener('input', function () {
                el('aeImgOpVal').textContent = el('aeImgOp').value + '%';
            });
            el('aeImgReplaceBtn').addEventListener('click', function () {
                closeEditModal();
                if (dom.replaceImgInput) dom.replaceImgInput.click();
            });
            el('aeImgExtractBtn').addEventListener('click', function () { extractRegionPng(it); });

            dom.editApply.textContent = 'Aplicar';
            dom.editApply.onclick = function () {
                if (it.isOriginal && !it.dataUrl) ensureOriginalImageCaptured(it);
                it.opacity = (parseInt(el('aeImgOp').value, 10) || 100) / 100;
                it.modified = true;
                pushHistory();
                closeEditModal();
                renderAll();
            };
        } else if (it.kind === 'patch') {
            dom.editTitle.textContent = '⬚ Corrector / Parche Profesional';
            var autoCol = sampleBackgroundHex(it.x, it.y, it.w, it.h);
            dom.editBody.innerHTML =
                '<div class="form-group"><label>Preajustes rápidos:</label>' +
                '<div class="st-style-toggles" id="aePatchPresets">' +
                '<button type="button" class="preset-chip" data-pp="auto">🎯 Auto-papel</button>' +
                '<button type="button" class="preset-chip" data-pp="white">⬜ Blanco</button>' +
                '<button type="button" class="preset-chip" data-pp="redact">⬛ Censura</button>' +
                '<button type="button" class="preset-chip' + (it.pixelate ? ' active' : '') + '" data-pp="pixelate">🧩 Pixelar</button>' +
                '<button type="button" class="preset-chip" data-pp="highlight">🟨 Resaltado</button>' +
                '</div></div>' +
                '<div class="form-row">' +
                '<div class="form-group"><label>Color relleno:</label><input type="color" id="aePatchCol" value="' + esc(it.color || autoCol) + '"></div>' +
                '<div class="form-group"><label>Opacidad (%):</label><input type="number" id="aePatchOp" min="10" max="100" value="' + Math.round((it.opacity != null ? it.opacity : 1) * 100) + '"></div></div>' +
                '<div class="form-row">' +
                '<div class="form-group"><label>Esquinas (px):</label><input type="number" id="aePatchRad" min="0" max="32" value="' + (it.radius || 0) + '"></div>' +
                '<div class="form-group"><label>Color borde:</label><input type="color" id="aePatchBorderCol" value="' + esc(it.borderColor || '#F59E0B') + '"></div></div>' +
                '<div class="st-style-toggles">' +
                '<button type="button" class="preset-chip' + (it.borderEnabled ? ' active' : '') + '" id="aePatchBorderBtn">▭ Mostrar borde</button>' +
                '</div>';

            var bToggle = el('aePatchBorderBtn');
            var patchPixelate = !!it.pixelate;
            bToggle.addEventListener('click', function () { bToggle.classList.toggle('active'); });
            el('aePatchPresets').addEventListener('click', function (ev) {
                var p = ev.target.closest('[data-pp]');
                if (!p) return;
                var k = p.getAttribute('data-pp');
                el('aePatchPresets').querySelectorAll('[data-pp]').forEach(function (x) { x.classList.toggle('active', x === p); });
                patchPixelate = (k === 'pixelate');
                if (k === 'auto') { el('aePatchCol').value = autoCol; el('aePatchOp').value = '100'; bToggle.classList.remove('active'); }
                else if (k === 'white') { el('aePatchCol').value = '#ffffff'; el('aePatchOp').value = '100'; bToggle.classList.remove('active'); }
                else if (k === 'redact') { el('aePatchCol').value = '#0d0f14'; el('aePatchOp').value = '100'; bToggle.classList.remove('active'); }
                else if (k === 'pixelate') { el('aePatchOp').value = '100'; bToggle.classList.remove('active'); }
                else if (k === 'highlight') { el('aePatchCol').value = '#fde047'; el('aePatchOp').value = '38'; bToggle.classList.remove('active'); }
            });

            dom.editApply.textContent = 'Aplicar parche';
            dom.editApply.onclick = function () {
                it.color = el('aePatchCol').value;
                it.opacity = Math.max(0.1, Math.min(1, (parseInt(el('aePatchOp').value, 10) || 100) / 100));
                it.radius = Math.max(0, Math.min(32, parseInt(el('aePatchRad').value, 10) || 0));
                it.borderEnabled = bToggle.classList.contains('active');
                it.borderColor = el('aePatchBorderCol').value;
                it.pixelate = patchPixelate;
                it.modified = true;
                pushHistory();
                closeEditModal();
                renderAll();
                toast(patchPixelate ? 'Parche pixelado (Rust WASM)' : 'Parche actualizado', 'success');
            };
        }

        dom.editModal.classList.add('active');
    }

    function extractRegionPng(it) {
        if (!state.baseCanvas && !it.dataUrl) return;
        var url = it.dataUrl;
        if (!url) {
            var c = document.createElement('canvas');
            var sx = Math.max(0, Math.floor((it.origX != null ? it.origX : it.x) * state.width));
            var sy = Math.max(0, Math.floor((it.origY != null ? it.origY : it.y) * state.height));
            var sw = Math.max(8, Math.floor((it.origW != null ? it.origW : it.w) * state.width));
            var sh = Math.max(8, Math.floor((it.origH != null ? it.origH : it.h) * state.height));
            c.width = sw; c.height = sh;
            var cCtx = c.getContext('2d');
            cCtx.drawImage(state.baseCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
            // Motor Blood WASM: recorte fino de márgenes blancos sobrantes si existen
            if (sw >= 24 && sh >= 24 && hasBlood() && typeof window.EEnigmaBlood.autoCropBounds === 'function') {
                try {
                    var regData = cCtx.getImageData(0, 0, sw, sh);
                    var crop = window.EEnigmaBlood.autoCropBounds(regData.data, sw, sh, 246);
                    if (crop && (crop.maxX - crop.minX) >= 12 && (crop.maxY - crop.minY) >= 12) {
                        var cw = Math.min(sw, crop.maxX - crop.minX + 5);
                        var ch = Math.min(sh, crop.maxY - crop.minY + 5);
                        var cx0 = Math.max(0, crop.minX - 2);
                        var cy0 = Math.max(0, crop.minY - 2);
                        if (cw < sw - 8 || ch < sh - 8) {
                            var trimmed = document.createElement('canvas');
                            trimmed.width = cw; trimmed.height = ch;
                            trimmed.getContext('2d').drawImage(c, cx0, cy0, cw, ch, 0, 0, cw, ch);
                            c = trimmed;
                        }
                    }
                } catch (cropErr) {}
            }
            url = c.toDataURL('image/png');
        }
        var b64 = url.split(',')[1];
        if (window.EEnigmaBridge && window.EEnigmaBridge.saveBase64Pdf) {
            window.EEnigmaBridge.saveBase64Pdf(b64, 'imagen_extraida_p' + (state.pageIndex + 1) + '.png');
            toast('Guardando imagen extraída...', 'success');
        } else {
            var a = document.createElement('a');
            a.href = url; a.download = 'imagen_extraida.png'; a.click();
        }
    }

    /* ── Zoom acotado y Gestos 60/120fps estables (rAF + cero reflow) ── */
    function clampPan() {
        if (state.zoom <= 1.01 || !dom.stageWrap) {
            state.panX = 0; state.panY = 0;
            return;
        }
        var wr = cachedWrapRect || dom.stageWrap.getBoundingClientRect();
        var maxX = wr.width * (state.zoom - 1) * 0.6 + 40;
        var maxY = wr.height * (state.zoom - 1) * 0.6 + 40;
        state.panX = Math.max(-maxX, Math.min(maxX, state.panX));
        state.panY = Math.max(-maxY, Math.min(maxY, state.panY));
    }

    function applyViewTransform() {
        state.viewRaf = 0;
        if (!dom.stage) return;
        clampPan();
        dom.stage.style.transform = 'translate3d(' + state.panX.toFixed(1) + 'px,' + state.panY.toFixed(1) + 'px,0) scale(' + state.zoom.toFixed(3) + ')';
        if (dom.zoomPill) {
            dom.zoomPill.style.display = state.zoom > 1.03 ? 'block' : 'none';
            dom.zoomPill.textContent = Math.round(state.zoom * 100) + '% ⟲';
        }
    }

    function scheduleViewTransform() {
        if (state.viewRaf) return;
        state.viewRaf = requestAnimationFrame(applyViewTransform);
    }

    function resetViewTransform() {
        cachedWrapRect = dom.stageWrap ? dom.stageWrap.getBoundingClientRect() : null;
        state.zoom = 1; state.panX = 0; state.panY = 0;
        applyViewTransform();
    }

    function clientToNorm(cx, cy, cachedRect) {
        var r = cachedRect || dom.overlay.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(1, (cx - r.left) / Math.max(1, r.width))),
            y: Math.max(0, Math.min(1, (cy - r.top) / Math.max(1, r.height)))
        };
    }

    function setupStageGestures() {
        var lastTapTime = 0, lastTapId = null;

        function onDown(e) {
            if (!state.open) return;
            cachedWrapRect = dom.stageWrap ? dom.stageWrap.getBoundingClientRect() : null;
            if (e.touches && e.touches.length === 2) {
                e.preventDefault();
                state.drag = null;
                clearStaticCache();
                var t0 = e.touches[0], t1 = e.touches[1];
                state.pinch = {
                    dist: Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY) || 1,
                    midX: (t0.clientX + t1.clientX) / 2,
                    midY: (t0.clientY + t1.clientY) / 2,
                    startZoom: state.zoom,
                    startPanX: state.panX,
                    startPanY: state.panY
                };
                return;
            }

            var pt = (e.touches && e.touches[0]) || e;
            var ovRect = dom.overlay ? dom.overlay.getBoundingClientRect() : null;

            // Modo inserción exclusivo: un toque limpio coloca el elemento exacto donde tocaste
            if (isPlacementTool(state.activeTool)) {
                e.preventDefault();
                var n = clientToNorm(pt.clientX, pt.clientY, ovRect);
                var kind = state.activeTool === 'add_text' ? 'text'
                    : (state.activeTool === 'add_comment' ? 'comment' : 'patch');
                createNewItemAt(kind, n.x, n.y);
                return;
            }

            // Manija de redimensionado
            var rh = e.target.closest('[data-resize-id]');
            if (rh) {
                e.preventDefault();
                var rid = rh.getAttribute('data-resize-id');
                var rit = findItem(rid);
                var boxDom = dom.overlay.querySelector('[data-arch-id="' + rid + '"]');
                if (rit && isItemInteractiveInTool(rit, state.activeTool)) {
                    if (rit.kind === 'image' && rit.isOriginal && !rit.dataUrl) ensureOriginalImageCaptured(rit);
                    state.drag = {
                        type: 'resize', item: rit, domEl: boxDom,
                        ovRect: ovRect,
                        startNorm: clientToNorm(pt.clientX, pt.clientY, ovRect),
                        origW: rit.w, origH: rit.h, moved: false, cachePrepared: false
                    };
                }
                return;
            }

            // Elemento o comentario activo según herramienta seleccionada
            var box = e.target.closest('[data-arch-id]');
            if (box && !box.classList.contains('passive')) {
                e.preventDefault();
                var id = box.getAttribute('data-arch-id');
                var it = findItem(id);
                if (!it || !isItemInteractiveInTool(it, state.activeTool)) return;
                if (it.kind === 'image' && it.isOriginal && !it.dataUrl) ensureOriginalImageCaptured(it);
                if (state.selectedId !== id) {
                    state.selectedId = id;
                    // Actualiza selección in-place sin destruir el nodo tocado durante touchstart
                    dom.overlay.querySelectorAll('.selected').forEach(function (elSel) { elSel.classList.remove('selected'); });
                    box.classList.add('selected');
                    renderSelectionBar();
                }
                state.drag = {
                    type: 'move', item: it, domEl: box,
                    ovRect: ovRect,
                    othersFlat: buildOtherArchRectsFlat(it.id),
                    startNorm: clientToNorm(pt.clientX, pt.clientY, ovRect),
                    origX: it.x, origY: it.y, moved: false, cachePrepared: false
                };
                return;
            }

            // Pan con 1 dedo si hay zoom
            if (state.zoom > 1.03) {
                e.preventDefault();
                state.drag = { type: 'pan', startX: pt.clientX, startY: pt.clientY, startPanX: state.panX, startPanY: state.panY, moved: false };
            } else if (state.selectedId) {
                state.selectedId = null;
                renderOverlay();
                renderSelectionBar();
            }
        }

        function onMove(e) {
            if (!state.open) return;
            if (state.pinch && e.touches && e.touches.length === 2) {
                e.preventDefault();
                var t0 = e.touches[0], t1 = e.touches[1];
                var d = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY) || 1;
                var mx = (t0.clientX + t1.clientX) / 2;
                var my = (t0.clientY + t1.clientY) / 2;
                state.zoom = Math.max(1, Math.min(4.5, state.pinch.startZoom * (d / state.pinch.dist)));
                state.panX = state.pinch.startPanX + (mx - state.pinch.midX);
                state.panY = state.pinch.startPanY + (my - state.pinch.midY);
                scheduleViewTransform();
                return;
            }

            if (!state.drag) return;
            var pt = (e.touches && e.touches[0]) || e;
            if (state.drag.type === 'pan') {
                e.preventDefault();
                state.panX = state.drag.startPanX + (pt.clientX - state.drag.startX);
                state.panY = state.drag.startPanY + (pt.clientY - state.drag.startY);
                scheduleViewTransform();
                return;
            }

            e.preventDefault();
            var cur = clientToNorm(pt.clientX, pt.clientY, state.drag.ovRect);
            var dx = cur.x - state.drag.startNorm.x;
            var dy = cur.y - state.drag.startNorm.y;
            // Umbral anti-temblor (~12px) para que tocar no mueva accidentalmente
            if (!state.drag.moved && Math.hypot(dx, dy) < 0.014) return;
            state.drag.moved = true;

            var it = state.drag.item;
            if (it.kind === 'image' && it.isOriginal && !it.dataUrl) {
                ensureOriginalImageCaptured(it);
            }
            it.modified = true;
            // Preparar caché estática offscreen UNA sola vez al iniciar movimiento real (60/120fps)
            if (!state.drag.cachePrepared && it.kind !== 'comment') {
                state.drag.cachePrepared = true;
                prepareStaticCache(it.id);
            }
            if (state.drag.type === 'move') {
                var rawX = Math.max(0, Math.min(0.96, state.drag.origX + dx));
                var rawY = Math.max(0, Math.min(0.96, state.drag.origY + dy));
                // Motor Blood WASM: guías magnéticas de columnas, filas y centro de página
                if (hasBlood() && typeof window.EEnigmaBlood.archSnapDrag === 'function') {
                    var snapTol = Math.max(0.004, 0.009 / Math.max(1, state.zoom));
                    var sn = window.EEnigmaBlood.archSnapDrag(rawX, rawY, it.w, it.h, state.drag.othersFlat, snapTol);
                    if (sn) {
                        it.x = sn.x;
                        it.y = sn.y;
                        archGuides.hasVx = sn.hasVx; archGuides.vx = sn.vx;
                        archGuides.hasHy = sn.hasHy; archGuides.hy = sn.hy;
                    } else {
                        it.x = rawX; it.y = rawY; clearArchGuides();
                    }
                } else {
                    it.x = rawX; it.y = rawY;
                }
                if (state.drag.domEl) {
                    state.drag.domEl.style.left = (it.x * 100) + '%';
                    state.drag.domEl.style.top = (it.y * 100) + '%';
                }
            } else if (state.drag.type === 'resize') {
                clearArchGuides();
                it.w = Math.max(0.04, Math.min(1 - it.x, state.drag.origW + dx));
                it.h = Math.max(0.025, Math.min(1 - it.y, state.drag.origH + dy));
                if (state.drag.domEl) {
                    state.drag.domEl.style.width = (it.w * 100) + '%';
                    state.drag.domEl.style.height = (it.h * 100) + '%';
                }
            }
            if (it.kind !== 'comment') scheduleCanvasRender();
        }

        function onUp() {
            state.pinch = null;
            clearStaticCache();
            if (!state.drag) return;
            var d = state.drag;
            state.drag = null;

            if (d.type === 'move' || d.type === 'resize') {
                if (d.moved) {
                    pushHistory();
                    renderAll();
                } else {
                    renderOverlay();
                    renderSelectionBar();
                    var now = Date.now();
                    if (d.item.kind === 'comment' || (lastTapId === d.item.id && (now - lastTapTime) < 420)) {
                        openItemEditor(d.item.id);
                    }
                    lastTapTime = now;
                    lastTapId = d.item.id;
                }
            }
        }

        dom.stageWrap.addEventListener('touchstart', onDown, { passive: false });
        dom.stageWrap.addEventListener('touchmove', onMove, { passive: false });
        dom.stageWrap.addEventListener('touchend', onUp);
        dom.stageWrap.addEventListener('touchcancel', onUp);
        dom.stageWrap.addEventListener('mousedown', onDown);
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    }

    function createNewItemAt(kind, nx, ny) {
        if (kind === 'text') {
            var txt = {
                id: nextId('txt'),
                kind: 'text',
                isNew: true,
                x: Math.min(0.75, nx),
                y: Math.min(0.9, ny),
                w: 0.35,
                h: 0.05,
                text: 'Nuevo texto',
                fontSize: 32,
                color: '#111827',
                fontFamily: 'sans-serif',
                bold: false,
                italic: false,
                modified: true,
                deleted: false
            };
            state.items.push(txt);
            state.selectedId = txt.id;
            setActiveTool('text');
            pushHistory();
            renderAll();
            openItemEditor(txt.id);
        } else if (kind === 'comment') {
            var cmt = {
                id: nextId('cmt'),
                kind: 'comment',
                isNew: true,
                x: Math.min(0.93, Math.max(0.02, nx)),
                y: Math.min(0.93, Math.max(0.02, ny)),
                w: 0.055,
                h: 0.042,
                author: 'EEnigma06',
                date: new Date().toLocaleDateString('es-MX'),
                contents: '',
                subtype: 'Text',
                color: '#F59E0B',
                replies: [],
                modified: true,
                deleted: false
            };
            state.items.push(cmt);
            state.selectedId = cmt.id;
            setActiveTool('comment');
            pushHistory();
            renderAll();
            openItemEditor(cmt.id);
        } else if (kind === 'patch') {
            var col = sampleBackgroundHex(nx, ny, 0.16, 0.055);
            var patch = {
                id: nextId('pat'),
                kind: 'patch',
                isNew: true,
                x: Math.min(0.76, Math.max(0, nx - 0.08)),
                y: Math.min(0.9, Math.max(0, ny - 0.025)),
                w: 0.24,
                h: 0.06,
                color: col,
                opacity: 1,
                radius: 4,
                borderEnabled: false,
                borderColor: '#F59E0B',
                label: 'Parche corrector',
                modified: true,
                deleted: false
            };
            state.items.push(patch);
            state.selectedId = patch.id;
            setActiveTool('all');
            pushHistory();
            renderAll();
            toast('Parche colocado · pulsa "✏️ Editar" abajo para estilos', 'success');
        }
    }

    function persistCurrentPageToApp(silent) {
        var page = api().getPage ? api().getPage(state.pageIndex) : null;
        if (!page || !state.baseCanvas) return 0;

        clearStaticCache();
        renderCanvas();
        var cleanItems = cloneItems(state.items);
        var outCanvas = document.createElement('canvas');
        outCanvas.width = state.width;
        outCanvas.height = state.height;
        outCanvas.getContext('2d').drawImage(dom.canvas, 0, 0);
        var updatedUrl = outCanvas.toDataURL('image/jpeg', 0.94);

        var updatedAnnotations = cleanItems
            .filter(function (it) { return it.kind === 'comment' && !it.deleted && !it.hidden && (it.contents || (it.replies && it.replies.length)); })
            .map(function (c) {
                var fullText = c.contents || '';
                if (c.replies && c.replies.length) {
                    fullText += '\n' + c.replies.map(function (r) { return '↳ ' + r.author + ' (' + r.date + '): ' + r.text; }).join('\n');
                }
                return {
                    x: c.x, y: c.y,
                    author: c.author || 'EEnigma06',
                    date: c.date || '',
                    contents: fullText,
                    subtype: c.subtype || 'Text',
                    color: c.color || '#F59E0B',
                    replies: c.replies || []
                };
            });

        var hasVisualEdits = cleanItems.some(function (it) {
            return it.kind !== 'comment' && (it.modified || it.isNew || it.deleted || it.hidden);
        });

        // Conserva intactas las capas de Studio (page.layers) sin mezclarlas
        var updatedPage = Object.assign({}, page, {
            dataUrl: updatedUrl,
            architectPreviewUrl: updatedUrl,
            architectItems: cleanItems,
            architectModified: hasVisualEdits,
            annotations: updatedAnnotations
        });

        if (api().updatePage) api().updatePage(state.pageIndex, updatedPage);
        if (!silent) {
            toast('Modo Arquitecto guardado (' + updatedAnnotations.length + ' comentarios PDF)', 'success');
        }
        return updatedAnnotations.length;
    }

    function saveAndClose() {
        persistCurrentPageToApp(false);
        close();
    }

    function close() {
        cancelActiveInteraction();
        closeEditModal();
        if (staticCacheCanvas) { staticCacheCanvas.width = 1; staticCacheCanvas.height = 1; }
        if (window.EEnigmaTurbo && typeof window.EEnigmaTurbo.clearArchPageBuffer === 'function') {
            window.EEnigmaTurbo.clearArchPageBuffer();
        }
        cachedWrapRect = null;
        state.open = false;
        state.ocrBusy = false;
        state.ocrToken++;
        if (dom.modal) dom.modal.classList.remove('active');
    }

    function hexToRgb01(hex) {
        var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '#F59E0B');
        if (!m) return [0.96, 0.62, 0.04];
        return [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255];
    }

    function attachNativeCommentsToPdfPage(pdfDoc, pdfPage, annotations) {
        if (!annotations || !annotations.length || typeof PDFLib === 'undefined') return;
        try {
            var size = pdfPage.getSize();
            var pw = size.width, ph = size.height;
            var ctx = pdfDoc.context;
            var annotsKey = PDFLib.PDFName.of('Annots');
            var existing = pdfPage.node.lookupMaybe(annotsKey, PDFLib.PDFArray);
            var annotsArr = existing || ctx.obj([]);

            annotations.forEach(function (an) {
                if (!an || !an.contents) return;
                var ax = Math.max(8, Math.min(pw - 28, (an.x || 0.85) * pw));
                var ay = Math.max(8, Math.min(ph - 28, (1 - (an.y || 0.1)) * ph));
                var rgb = hexToRgb01(an.color || '#F59E0B');
                var dict = ctx.obj({
                    Type: PDFLib.PDFName.of('Annot'),
                    Subtype: PDFLib.PDFName.of('Text'),
                    Rect: [ax, ay - 22, ax + 22, ay],
                    Contents: PDFLib.PDFHexString.fromText(String(an.contents)),
                    T: PDFLib.PDFHexString.fromText(String(an.author || 'EEnigma06')),
                    Name: PDFLib.PDFName.of('Comment'),
                    C: rgb,
                    F: 4
                });
                annotsArr.push(ctx.register(dict));
            });
            pdfPage.node.set(annotsKey, annotsArr);
        } catch (err) {
            console.warn('[Architect] /Annots error:', err);
        }
    }

    function applyVectorEditsToPdfPage(pdfDoc, pdfPage, page) {
        var items = page.architectItems || [];
        if (!items.length || typeof PDFLib === 'undefined') return Promise.resolve();
        var size = pdfPage.getSize();
        var pw = size.width, ph = size.height;

        var fontMap = {};
        function getFont(fam, bold, italic) {
            var key = fam + '_' + (bold ? 'B' : '') + (italic ? 'I' : '');
            if (fontMap[key]) return Promise.resolve(fontMap[key]);
            var sf = PDFLib.StandardFonts.Helvetica;
            if (fam === 'serif') {
                sf = bold && italic ? PDFLib.StandardFonts.TimesRomanBoldItalic
                    : bold ? PDFLib.StandardFonts.TimesRomanBold
                    : italic ? PDFLib.StandardFonts.TimesRomanItalic
                    : PDFLib.StandardFonts.TimesRoman;
            } else if (fam === 'monospace') {
                sf = bold && italic ? PDFLib.StandardFonts.CourierBoldOblique
                    : bold ? PDFLib.StandardFonts.CourierBold
                    : italic ? PDFLib.StandardFonts.CourierOblique
                    : PDFLib.StandardFonts.Courier;
            } else {
                sf = bold && italic ? PDFLib.StandardFonts.HelveticaBoldOblique
                    : bold ? PDFLib.StandardFonts.HelveticaBold
                    : italic ? PDFLib.StandardFonts.HelveticaOblique
                    : PDFLib.StandardFonts.Helvetica;
            }
            return pdfDoc.embedFont(sf).then(function (f) { fontMap[key] = f; return f; });
        }

        // Pasada 1: máscaras de elementos originales movidos, ocultos o eliminados
        items.forEach(function (it) {
            if (!it.isOriginal || it.kind === 'comment') return;
            if (!(it.modified || it.deleted || it.hidden)) return;
            var mr = hexToRgb01(it.bgColor || '#ffffff');
            var pad = it.kind === 'text' ? 1.5 : 1;
            pdfPage.drawRectangle({
                x: it.origX * pw - pad,
                y: (1 - it.origY - it.origH) * ph - pad,
                width: it.origW * pw + pad * 2,
                height: it.origH * ph + pad * 2,
                color: PDFLib.rgb(mr[0], mr[1], mr[2])
            });
        });

        // Pasada 2: renderizado en orden Z exacto de las capas visibles
        var chain = Promise.resolve();
        items.forEach(function (it) {
            if (it.kind === 'comment' || it.deleted || it.hidden) return;
            chain = chain.then(function () {
                if (it.kind === 'patch') {
                    var pr = hexToRgb01(it.color || '#ffffff');
                    var opts = {
                        x: it.x * pw,
                        y: (1 - it.y - it.h) * ph,
                        width: it.w * pw,
                        height: it.h * ph,
                        color: PDFLib.rgb(pr[0], pr[1], pr[2]),
                        opacity: it.opacity != null ? it.opacity : 1
                    };
                    if (it.borderEnabled && it.borderColor) {
                        var bc = hexToRgb01(it.borderColor);
                        opts.borderColor = PDFLib.rgb(bc[0], bc[1], bc[2]);
                        opts.borderWidth = 1.5;
                    }
                    pdfPage.drawRectangle(opts);
                    return;
                }
                if (it.kind === 'image') {
                    if (!it.dataUrl) return;
                    var isPng = it.dataUrl.indexOf('image/png') >= 0;
                    var rawB64 = it.dataUrl.split(',')[1];
                    var bin = atob(rawB64);
                    var bytes = new Uint8Array(bin.length);
                    for (var k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
                    var emb = isPng ? pdfDoc.embedPng(bytes) : pdfDoc.embedJpg(bytes);
                    return emb.then(function (imgObj) {
                        pdfPage.drawImage(imgObj, {
                            x: it.x * pw,
                            y: (1 - it.y - it.h) * ph,
                            width: it.w * pw,
                            height: it.h * ph,
                            opacity: it.opacity != null ? it.opacity : 1
                        });
                    });
                }
                if (it.kind === 'text') {
                    if (it.isOriginal && !it.modified) return;
                    return getFont(it.fontFamily || 'sans-serif', !!it.bold, !!it.italic).then(function (font) {
                        var fSize = Math.max(6, (it.fontSize || 24) * (pw / Math.max(1, page.width || 1000)));
                        var tc = hexToRgb01(it.color || '#111827');
                        String(it.text || '').split('\n').forEach(function (line, li) {
                            var safeLine = line.replace(/[^\u0020-\u00FF]/g, '');
                            if (!safeLine) return;
                            pdfPage.drawText(safeLine, {
                                x: it.x * pw,
                                y: (1 - it.y) * ph - fSize * (1 + li * 1.2),
                                size: fSize,
                                font: font,
                                color: PDFLib.rgb(tc[0], tc[1], tc[2])
                            });
                        });
                    });
                }
            });
        });
        return chain;
    }

    window.EEnigmaArchitect = {
        open: open,
        close: close,
        isOpen: function () { return state.open; },
        flushDraft: function () { if (state.open) persistCurrentPageToApp(true); },
        handleBack: function () {
            if (dom.editModal && dom.editModal.classList.contains('active')) {
                closeEditModal();
                return true;
            }
            if (state.open) {
                if (state.inspectorOpen) {
                    state.inspectorOpen = false;
                    dom.inspector.classList.remove('open');
                    return true;
                }
                close();
                return true;
            }
            return false;
        },
        attachNativeCommentsToPdfPage: attachNativeCommentsToPdfPage,
        applyVectorEditsToPdfPage: applyVectorEditsToPdfPage
    };
})();
