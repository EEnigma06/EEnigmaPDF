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
        canvasRaf: 0
    };

    var dom = {};
    var uidCounter = 1;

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
        if (state.canvasRaf) { cancelAnimationFrame(state.canvasRaf); state.canvasRaf = 0; }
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
        if (it.deleted) return false;
        if (tool === 'all' || isPlacementTool(tool)) return true;
        if (tool === 'text') return it.kind === 'text';
        if (tool === 'image') return it.kind === 'image';
        if (tool === 'comment') return it.kind === 'comment';
        return true;
    }

    function isItemInteractiveInTool(it, tool) {
        if (it.deleted) return false;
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
            var g = state.baseCanvas.getContext('2d');
            var cw = state.baseCanvas.width;
            var ch = state.baseCanvas.height;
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
            bc.getContext('2d').drawImage(img, 0, 0, state.width, state.height);
            state.baseCanvas = bc;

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

    function drawItemOnContext(g, W, H, it) {
        if (it.kind === 'patch' && !it.deleted) {
            g.save();
            g.globalAlpha = it.opacity != null ? it.opacity : 1;
            var px = it.x * W, py = it.y * H, pw = it.w * W, ph = it.h * H;
            var rad = (it.radius || 0) * (W / Math.max(1, state.width));
            drawRoundedRect(g, px, py, pw, ph, rad);
            if (!it.noFill) {
                g.fillStyle = it.color || '#ffffff';
                g.fill();
            }
            if (it.borderEnabled && it.borderColor) {
                g.strokeStyle = it.borderColor;
                g.lineWidth = Math.max(2, (it.borderWidth || 3) * (W / Math.max(1, state.width)));
                g.stroke();
            }
            g.restore();
            return;
        }

        if (it.kind === 'text') {
            if (it.isOriginal && (it.modified || it.deleted)) {
                var maskCol = it.bgColor || sampleBackgroundHex(it.origX, it.origY, it.origW, it.origH);
                it.bgColor = maskCol;
                g.save();
                g.fillStyle = maskCol;
                var padX = Math.max(2, W * 0.003);
                var padY = Math.max(2, H * 0.002);
                g.fillRect(it.origX * W - padX, it.origY * H - padY, it.origW * W + padX * 2, it.origH * H + padY * 2);
                g.restore();
            }
            if (it.deleted) return;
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
            if (it.isOriginal && (it.modified || it.deleted)) {
                var iMask = it.bgColor || sampleBackgroundHex(it.origX, it.origY, it.origW, it.origH);
                it.bgColor = iMask;
                g.save();
                g.fillStyle = iMask;
                g.fillRect(it.origX * W - 2, it.origY * H - 2, it.origW * W + 4, it.origH * H + 4);
                g.restore();
            }
            if (it.deleted) return;
            if (it.dataUrl) {
                var cacheImg = it._imgEl;
                if (!cacheImg || cacheImg._src !== it.dataUrl) {
                    cacheImg = new Image();
                    cacheImg._src = it.dataUrl;
                    cacheImg.onload = function () { scheduleCanvasRender(); };
                    cacheImg.src = it.dataUrl;
                    it._imgEl = cacheImg;
                }
                if (cacheImg.complete && cacheImg.naturalWidth > 0) {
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
        dom.canvas.width = state.width;
        dom.canvas.height = state.height;
        var g = dom.canvas.getContext('2d');
        g.clearRect(0, 0, state.width, state.height);
        g.drawImage(state.baseCanvas, 0, 0);

        state.items.forEach(function (it) {
            if (it.kind === 'patch' || it.kind === 'image') drawItemOnContext(g, state.width, state.height, it);
        });
        state.items.forEach(function (it) {
            if (it.kind === 'text') drawItemOnContext(g, state.width, state.height, it);
        });
    }

    function renderOverlay() {
        if (!dom.overlay) return;
        dom.overlay.innerHTML = '';
        var commentNum = 0;

        state.items.forEach(function (it) {
            if (!isItemVisibleInTool(it, state.activeTool)) return;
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
            dom.overlay.appendChild(box);
        });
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

    function renderInspector() {
        if (!dom.inspectorList) return;
        var filtered = state.items.filter(function (it) {
            if (it.deleted) return false;
            if (state.inspectorTab === 'all') return true;
            if (state.inspectorTab === 'text') return it.kind === 'text' || it.kind === 'patch';
            return it.kind === state.inspectorTab;
        });

        if (filtered.length === 0) {
            dom.inspectorList.innerHTML =
                '<div class="arch-empty-list">No hay elementos en esta categoría.<br>Usa la barra inferior para añadir texto, imágenes, parches o comentarios.</div>';
            return;
        }

        var html = '';
        filtered.forEach(function (it) {
            var icon = it.kind === 'text' ? '📝' : (it.kind === 'image' ? '🖼️' : (it.kind === 'comment' ? '💬' : '⬚'));
            var title = it.kind === 'text'
                ? (it.text || '(Vacío)').slice(0, 42)
                : it.kind === 'comment'
                    ? ((it.author || 'Nota') + ': ' + (it.contents || '(Sin texto)')).slice(0, 44)
                    : (it.label || 'Elemento');
            var badge = it.isNew ? '<span class="arch-tag new">Nuevo</span>'
                : (it.modified ? '<span class="arch-tag mod">Editado</span>' : '<span class="arch-tag orig">PDF</span>');
            html +=
                '<div class="arch-insp-row' + (it.id === state.selectedId ? ' selected' : '') + '" data-insp-id="' + esc(it.id) + '">' +
                '<div class="arch-insp-main"><span class="arch-insp-ico">' + icon + '</span>' +
                '<div class="arch-insp-txt"><strong>' + esc(title) + '</strong>' + badge + '</div></div>' +
                '<button type="button" class="arch-insp-btn" data-insp-edit="' + esc(it.id) + '">Editar</button>' +
                '</div>';
        });
        dom.inspectorList.innerHTML = html;

        dom.inspectorList.querySelectorAll('[data-insp-id]').forEach(function (row) {
            row.addEventListener('click', function () {
                var id = row.getAttribute('data-insp-id');
                state.selectedId = id;
                if (state.activeTool !== 'all') setActiveTool('all');
                else { renderOverlay(); renderSelectionBar(); }
                renderInspector();
            });
        });
        dom.inspectorList.querySelectorAll('[data-insp-edit]').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                openItemEditor(btn.getAttribute('data-insp-edit'));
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
            bToggle.addEventListener('click', function () { bToggle.classList.toggle('active'); });
            el('aePatchPresets').addEventListener('click', function (ev) {
                var p = ev.target.closest('[data-pp]');
                if (!p) return;
                var k = p.getAttribute('data-pp');
                if (k === 'auto') { el('aePatchCol').value = autoCol; el('aePatchOp').value = '100'; bToggle.classList.remove('active'); }
                else if (k === 'white') { el('aePatchCol').value = '#ffffff'; el('aePatchOp').value = '100'; bToggle.classList.remove('active'); }
                else if (k === 'redact') { el('aePatchCol').value = '#0d0f14'; el('aePatchOp').value = '100'; bToggle.classList.remove('active'); }
                else if (k === 'highlight') { el('aePatchCol').value = '#fde047'; el('aePatchOp').value = '38'; bToggle.classList.remove('active'); }
            });

            dom.editApply.textContent = 'Aplicar parche';
            dom.editApply.onclick = function () {
                it.color = el('aePatchCol').value;
                it.opacity = Math.max(0.1, Math.min(1, (parseInt(el('aePatchOp').value, 10) || 100) / 100));
                it.radius = Math.max(0, Math.min(32, parseInt(el('aePatchRad').value, 10) || 0));
                it.borderEnabled = bToggle.classList.contains('active');
                it.borderColor = el('aePatchBorderCol').value;
                it.modified = true;
                pushHistory();
                closeEditModal();
                renderAll();
                toast('Parche actualizado', 'success');
            };
        }

        dom.editModal.classList.add('active');
    }

    function extractRegionPng(it) {
        if (!state.baseCanvas) return;
        var c = document.createElement('canvas');
        var sx = Math.max(0, Math.floor(it.x * state.width));
        var sy = Math.max(0, Math.floor(it.y * state.height));
        var sw = Math.max(8, Math.floor(it.w * state.width));
        var sh = Math.max(8, Math.floor(it.h * state.height));
        c.width = sw; c.height = sh;
        c.getContext('2d').drawImage(state.baseCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
        var url = c.toDataURL('image/png');
        var b64 = url.split(',')[1];
        if (window.EEnigmaBridge && window.EEnigmaBridge.saveBase64Pdf) {
            window.EEnigmaBridge.saveBase64Pdf(b64, 'imagen_extraida_p' + (state.pageIndex + 1) + '.png');
            toast('Guardando imagen extraída...', 'success');
        } else {
            var a = document.createElement('a');
            a.href = url; a.download = 'imagen_extraida.png'; a.click();
        }
    }

    /* ── Zoom acotado y Gestos 60fps estables ── */
    function clampPan() {
        if (state.zoom <= 1.01 || !dom.stageWrap) {
            state.panX = 0; state.panY = 0;
            return;
        }
        var wr = dom.stageWrap.getBoundingClientRect();
        var maxX = wr.width * (state.zoom - 1) * 0.6 + 40;
        var maxY = wr.height * (state.zoom - 1) * 0.6 + 40;
        state.panX = Math.max(-maxX, Math.min(maxX, state.panX));
        state.panY = Math.max(-maxY, Math.min(maxY, state.panY));
    }

    function applyViewTransform() {
        if (!dom.stage) return;
        clampPan();
        dom.stage.style.transform = 'translate3d(' + state.panX.toFixed(1) + 'px,' + state.panY.toFixed(1) + 'px,0) scale(' + state.zoom.toFixed(3) + ')';
        if (dom.zoomPill) {
            dom.zoomPill.style.display = state.zoom > 1.03 ? 'block' : 'none';
            dom.zoomPill.textContent = Math.round(state.zoom * 100) + '% ⟲';
        }
    }

    function resetViewTransform() {
        state.zoom = 1; state.panX = 0; state.panY = 0;
        applyViewTransform();
    }

    function clientToNorm(cx, cy) {
        var r = dom.overlay.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(1, (cx - r.left) / Math.max(1, r.width))),
            y: Math.max(0, Math.min(1, (cy - r.top) / Math.max(1, r.height)))
        };
    }

    function setupStageGestures() {
        var lastTapTime = 0, lastTapId = null;

        function onDown(e) {
            if (!state.open) return;
            if (e.touches && e.touches.length === 2) {
                e.preventDefault();
                state.drag = null;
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

            // Modo inserción exclusivo: un toque limpio coloca el elemento exacto donde tocaste
            if (isPlacementTool(state.activeTool)) {
                e.preventDefault();
                var n = clientToNorm(pt.clientX, pt.clientY);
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
                    state.drag = {
                        type: 'resize', item: rit, domEl: boxDom,
                        startNorm: clientToNorm(pt.clientX, pt.clientY),
                        origW: rit.w, origH: rit.h, moved: false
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
                if (state.selectedId !== id) {
                    state.selectedId = id;
                    renderOverlay();
                    renderSelectionBar();
                    box = dom.overlay.querySelector('[data-arch-id="' + id + '"]');
                }
                state.drag = {
                    type: 'move', item: it, domEl: box,
                    startNorm: clientToNorm(pt.clientX, pt.clientY),
                    origX: it.x, origY: it.y, moved: false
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
                applyViewTransform();
                return;
            }

            if (!state.drag) return;
            var pt = (e.touches && e.touches[0]) || e;
            if (state.drag.type === 'pan') {
                e.preventDefault();
                state.panX = state.drag.startPanX + (pt.clientX - state.drag.startX);
                state.panY = state.drag.startPanY + (pt.clientY - state.drag.startY);
                applyViewTransform();
                return;
            }

            e.preventDefault();
            var cur = clientToNorm(pt.clientX, pt.clientY);
            var dx = cur.x - state.drag.startNorm.x;
            var dy = cur.y - state.drag.startNorm.y;
            // Umbral anti-temblor (~12px) para que tocar no mueva accidentalmente
            if (!state.drag.moved && Math.hypot(dx, dy) < 0.014) return;
            state.drag.moved = true;

            var it = state.drag.item;
            if (state.drag.type === 'move') {
                it.x = Math.max(0, Math.min(0.96, state.drag.origX + dx));
                it.y = Math.max(0, Math.min(0.96, state.drag.origY + dy));
                it.modified = true;
                if (state.drag.domEl) {
                    state.drag.domEl.style.left = (it.x * 100) + '%';
                    state.drag.domEl.style.top = (it.y * 100) + '%';
                }
            } else if (state.drag.type === 'resize') {
                it.w = Math.max(0.04, Math.min(1 - it.x, state.drag.origW + dx));
                it.h = Math.max(0.025, Math.min(1 - it.y, state.drag.origH + dy));
                it.modified = true;
                if (state.drag.domEl) {
                    state.drag.domEl.style.width = (it.w * 100) + '%';
                    state.drag.domEl.style.height = (it.h * 100) + '%';
                }
            }
            scheduleCanvasRender();
        }

        function onUp() {
            state.pinch = null;
            if (!state.drag) return;
            var d = state.drag;
            state.drag = null;

            if (d.type === 'move' || d.type === 'resize') {
                if (d.moved) {
                    pushHistory();
                    renderAll();
                } else {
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

        renderCanvas();
        var cleanItems = cloneItems(state.items);
        var outCanvas = document.createElement('canvas');
        outCanvas.width = state.width;
        outCanvas.height = state.height;
        outCanvas.getContext('2d').drawImage(dom.canvas, 0, 0);
        var updatedUrl = outCanvas.toDataURL('image/jpeg', 0.94);

        var updatedAnnotations = cleanItems
            .filter(function (it) { return it.kind === 'comment' && !it.deleted && (it.contents || (it.replies && it.replies.length)); })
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
            return it.kind !== 'comment' && (it.modified || it.isNew || it.deleted);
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

        var chain = Promise.resolve();
        items.forEach(function (it) {
            if (it.kind === 'comment') return;
            chain = chain.then(function () {
                if (it.kind === 'patch' && !it.deleted) {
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
                    if (it.isOriginal && (it.modified || it.deleted)) {
                        var imr = hexToRgb01(it.bgColor || '#ffffff');
                        pdfPage.drawRectangle({
                            x: it.origX * pw - 1,
                            y: (1 - it.origY - it.origH) * ph - 1,
                            width: it.origW * pw + 2,
                            height: it.origH * ph + 2,
                            color: PDFLib.rgb(imr[0], imr[1], imr[2])
                        });
                    }
                    if (it.deleted || !it.dataUrl) return;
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
                    if (it.isOriginal && (it.modified || it.deleted)) {
                        var tr = hexToRgb01(it.bgColor || '#ffffff');
                        pdfPage.drawRectangle({
                            x: it.origX * pw - 1.5,
                            y: (1 - it.origY - it.origH) * ph - 1.5,
                            width: it.origW * pw + 3,
                            height: it.origH * ph + 3,
                            color: PDFLib.rgb(tr[0], tr[1], tr[2])
                        });
                    }
                    if (it.deleted || (it.isOriginal && !it.modified)) return;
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
