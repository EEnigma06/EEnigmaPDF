/* EEnigmaPDF · Motor Profesional v2.3 · 100% Local · colofón de EEnigma06 */
(function () {
    'use strict';

    /* ── Constantes ── */
    var RENDER_SCALE = 1.8;
    var DEFAULT_JPEG_QUALITY = 0.94;
    var MAX_HISTORY = 25;

    var QUALITY_LEVELS = {
        high:   { jpeg: 0.94, label: 'Alta (recomendado)' },
        medium: { jpeg: 0.78, label: 'Media (equilibrado)' },
        low:    { jpeg: 0.55, label: 'Baja (mínimo peso)' }
    };

    var COMPRESS_LEVELS = {
        high:   { scale: 0.90, jpeg: 0.86 },
        medium: { scale: 0.72, jpeg: 0.70 },
        low:    { scale: 0.52, jpeg: 0.48 }
    };

    /* Puntos PDF estándar (72 dpi) */
    var PAGE_SIZES = {
        letter: { w: 612, h: 792, pxW: 1224, pxH: 1584, label: 'Carta (8.5×11")' },
        a4:     { w: 595.28, h: 841.89, pxW: 1190, pxH: 1684, label: 'A4 (210×297 mm)' }
    };

    var SVG_ICONS = {
        view:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
        studio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/></svg>',
        arch:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/></svg>',
        rotate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
        insert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
        del:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>'
    };

    var donationMessages = [
        { text: 'La ley de la termodinámica del desarrollador dicta que la energía no se crea ni se destruye, solo se transforma en una interfaz más pulida. Transfiere un poco de tu energía en forma de café y observa cómo la aplicación cobra vida:', code: '', textAfter: '' },
        { text: 'Dicen que detrás de toda gran aplicación hay un desarrollador con sueño, pero con una visión inquebrantable. Si este proyecto ha cautivado tu curiosidad, permíteme seducirte con la irresistible idea de invitarme el café que mantendrá viva esta promesa:', code: '', textAfter: '' },
        { text: 'Dicen que la generosidad es la elegancia suprema del alma, pero el café es el combustible del intelecto. Si mis palabras han cautivado tu mente hoy, permíteme seducirte con la irresistible idea de invitarme a un café:', code: '', textAfter: '' },
        { text: 'La probabilidad de que yo siga generando apk\'s de alto impacto aumenta exponencialmente con cada miligramo de cafeína en mi torrente sanguíneo. Ayúdame a inclinar la balanza estadística a nuestro favor invitándome un café:', code: '', textAfter: '' },
        { text: 'La lógica de mi arquitectura es simple:', code: 'if (cafe == true) {\n    app.compilar();\n} else {\n    desarrollador.dormir();\n}', textAfter: 'Ayúdame a mantener la sintaxis perfecta y el código limpio invitándome una taza:' }
    ];

    /* ── Estado ── */
    var pages = [];
    var sourceDocs = {};
    var sourceDocSeq = 1;
    var sourceFilename = 'EEnigmaPDF_Documento';
    var insertTargetIndex = -1;
    var navInsertTargetIndex = -1;
    var currentPageVisible = 0;
    var pageObserver = null;
    var indicatorTimeout = null;
    var selectedPages = {};
    var history = [];
    var historyIndex = -1;
    var isRestoringHistory = false;
    var currentTheme = 'light';
    var viewerCurrentIndex = 0;
    var currentDonationIndex = -1;
    var activeMenu = null;
    var navFilter = 'all';

    var pendingWatermarkImg = null;
    var pendingImageFiles = [];

    var isDragging = false;
    var draggedIndexes = [];
    var dragGhost = null;

    /* ── DOM ── */
    var el = function (id) { return document.getElementById(id); };
    var pdfInput = el('pdfInput');
    var appendInput = el('appendInput');
    var imagesInput = el('imagesInput');
    var insertInput = el('insertInput');
    var navInsertInput = el('navInsertInput');
    var watermarkImgInput = el('watermarkImgInput');
    var sigImgInput = el('sigImgInput');

    var infoBanner = el('infoBanner');
    var infoBannerToggle = el('infoBannerToggle');
    var errorBanner = el('errorBanner');
    var pagesContainer = el('pagesContainer');
    var statusBar = el('statusBar');
    var confirmModal = el('confirmModal');
    var modalMessage = el('modalMessage');
    var confirmYes = el('confirmYes');
    var confirmNo = el('confirmNo');
    var progressContainer = el('progressContainer');
    var progressBar = el('progressBar');
    var progressText = el('progressText');
    var progressPct = el('progressPct');

    var navPanel = el('navPanel');
    var navPanelClose = el('navPanelClose');
    var navPanelInfo = el('navPanelInfo');
    var navControls = el('navControls');
    var navJumpInput = el('navJumpInput');
    var navJumpBtn = el('navJumpBtn');
    var navPanelBody = el('navPanelBody');
    var navBackdrop = el('navBackdrop');
    var navBadge = el('navBadge');
    var navSelectAllBtn = el('navSelectAllBtn');
    var navReverseBtn = el('navReverseBtn');
    var navDeleteSelBtn = el('navDeleteSelBtn');
    var navClearSelBtn = el('navClearSelBtn');

    var pageIndicator = el('pageIndicator');
    var viewerModal = el('viewerModal');
    var viewerImage = el('viewerImage');
    var viewerCounter = el('viewerCounter');
    var viewerCloseBtn = el('viewerCloseBtn');
    var viewerPrevBtn = el('viewerPrevBtn');
    var viewerNextBtn = el('viewerNextBtn');
    var viewerRotateBtn = el('viewerRotateBtn');
    var viewerPrintBtn = el('viewerPrintBtn');
    var viewerArchitectBtn = el('viewerArchitectBtn');
    var viewerStudioBtn = el('viewerStudioBtn');
    var viewerScanBtn = el('viewerScanBtn');
    var viewerZoomIn = el('viewerZoomIn');
    var viewerZoomOut = el('viewerZoomOut');
    var viewerZoomReset = el('viewerZoomReset');
    var viewerZoomLevel = el('viewerZoomLevel');
    var viewerBody = el('viewerBody');

    var themeToggle = el('themeToggle');
    var metaThemeColor = el('metaThemeColor');
    var creditsToggle = el('creditsToggle');
    var creditsToggleText = el('creditsToggleText');
    var creditsSection = el('creditsSection');
    var toolModal = el('toolModal');
    var toolModalContent = el('toolModalContent');

    var selectionBar = el('selectionBar');
    var selectionInfo = el('selectionInfo');
    var selectAllBtn = el('selectAllBtn');
    var deselectAllBtn = el('deselectAllBtn');
    var rotateSelectedBtn = el('rotateSelectedBtn');
    var dupSelectedBtn = el('dupSelectedBtn');
    var extractSelectedBtn = el('extractSelectedBtn');
    var deleteSelectedBtn = el('deleteSelectedBtn');

    var btnLoadPdf = el('btnLoadPdf');
    var btnAppendPdf = el('btnAppendPdf');
    var btnScanDoc = el('btnScanDoc');
    var btnImagesPdf = el('btnImagesPdf');
    var btnBlankPage = el('btnBlankPage');
    var btnCreateDiagram = el('btnCreateDiagram');
    var toolDiagram = el('toolDiagram');
    var btnDocInfo = el('btnDocInfo');
    var btnPdfToImages = el('btnPdfToImages');
    var saveBtn = el('saveBtn');
    var printBtn = el('printBtn');
    var headerPrintBtn = el('headerPrintBtn');
    var shareBtn = el('shareBtn');
    var clearBtn = el('clearBtn');

    var undoBtn = el('undoBtn');
    var redoBtn = el('redoBtn');
    var undoCount = el('undoCount');
    var redoCount = el('redoCount');
    var workspaceQuickbar = el('workspaceQuickbar');
    var quickDocMeta = el('quickDocMeta');
    var quickUndoBtn = el('quickUndoBtn');
    var quickRedoBtn = el('quickRedoBtn');
    var quickUndoCount = el('quickUndoCount');
    var quickRedoCount = el('quickRedoCount');
    var toolStudio = el('toolStudio');
    var toolArchitect = el('toolArchitect');
    var toolWatermark = el('toolWatermark');
    var toolPageNumbers = el('toolPageNumbers');
    var toolSignature = el('toolSignature');
    var toolFilters = el('toolFilters');
    var toolRotateAngle = el('toolRotateAngle');
    var toolCrop = el('toolCrop');
    var toolDuplicate = el('toolDuplicate');

    var toolSplit = el('toolSplit');
    var toolSplitRanges = el('toolSplitRanges');
    var toolExtract = el('toolExtract');
    var toolReorder = el('toolReorder');
    var toolExportImages = el('toolExportImages');
    var toolCompress = el('toolCompress');
    var toolMetadata = el('toolMetadata');

    var sideBtnFile = el('sideBtnFile');
    var sideBtnEdit = el('sideBtnEdit');
    var sideBtnDoc = el('sideBtnDoc');
    var sideBtnNav = el('sideBtnNav');
    var sideBtnCoffee = el('sideBtnCoffee');
    var menuFile = el('menuFile');
    var menuEdit = el('menuEdit');
    var menuDoc = el('menuDoc');

    var donationPanel = el('donationPanel');
    var donationClose = el('donationClose');
    var donationMessage = el('donationMessage');
    var donationCode = el('donationCode');
    var donationAfterText = el('donationAfterText');
    var donationCounter = el('donationCounter');
    var toastContainer = el('toastContainer');

    /* ── Cargador Perezoso (Lazy-Load) para arranque instantáneo ── */
    var LAZY_MODULE_MAP = {
        pdflib:    { src: './lib/pdf-lib/pdf-lib.min.js', check: function () { return typeof PDFLib !== 'undefined' && !!PDFLib.PDFDocument; } },
        studio:    { src: './js/studio.js',               check: function () { return !!window.EEnigmaStudio; } },
        scanner:   { src: './js/scanner.js',              check: function () { return !!window.EEnigmaScanner; } },
        architect: { src: './js/architect.js',            check: function () { return !!window.EEnigmaArchitect; } },
        printer:   { src: './js/printer.js',              check: function () { return !!window.EEnigmaPrinter; } },
        diagram:   { src: './js/diagram.js',              check: function () { return !!window.EEnigmaDiagram; } },
        forensics: { src: './js/forensics.js',            check: function () { return !!window.EEnigmaForensics; } }
    };
    var lazyModulePromises = {};

    function ensureModule(key) {
        var cfg = LAZY_MODULE_MAP[key];
        if (!cfg) return Promise.resolve(false);
        if (cfg.check()) return Promise.resolve(true);
        if (lazyModulePromises[key]) return lazyModulePromises[key];
        lazyModulePromises[key] = new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = cfg.src;
            s.async = true;
            s.onload = function () {
                if (cfg.check()) resolve(true);
                else {
                    delete lazyModulePromises[key];
                    reject(new Error('No se inicializó módulo: ' + key));
                }
            };
            s.onerror = function () {
                delete lazyModulePromises[key];
                reject(new Error('No se pudo cargar: ' + cfg.src));
            };
            document.head.appendChild(s);
        });
        return lazyModulePromises[key];
    }

    function openLazyModule(key, onReady) {
        var cfg = LAZY_MODULE_MAP[key];
        var needsPdfLib = (key === 'printer');
        if (cfg && cfg.check() && (!needsPdfLib || LAZY_MODULE_MAP.pdflib.check())) {
            onReady();
            return;
        }
        var tasks = [ensureModule(key)];
        if (needsPdfLib) tasks.push(ensureModule('pdflib'));
        Promise.all(tasks).then(function () {
            onReady();
        }).catch(function (err) {
            showError((err && err.message) || 'Error cargando módulo');
        });
    }

    /* ── Utilidades ── */
    function libsReady() {
        if (typeof pdfjsLib === 'undefined' || !pdfjsLib.getDocument) {
            showBannerError('No se cargó: PDF.js. Verifica assets/www/lib/.');
            return false;
        }
        hideBannerError();
        try { pdfjsLib.GlobalWorkerOptions.workerSrc = './lib/pdfjs/pdf.worker.min.js'; } catch (e) {}
        return true;
    }

    function showBannerError(msg) {
        if (!errorBanner) return;
        errorBanner.textContent = '⚠️ ' + msg;
        errorBanner.style.display = 'block';
    }
    function hideBannerError() { if (errorBanner) errorBanner.style.display = 'none'; }

    function escapeHtml(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function stripExt(name) {
        return String(name || '').replace(/\.pdf$/i, '').trim() || 'EEnigmaPDF_Documento';
    }

    function sanitizeFilename(name, ext, fallback) {
        ext = (ext || 'pdf').replace(/^\./, '').toLowerCase();
        var re = new RegExp('\\.' + ext + '$', 'i');
        var base = String(name || fallback || sourceFilename || 'EEnigmaPDF_Documento')
            .trim()
            .replace(/[\\/:*?"<>|]+/g, '_')
            .replace(re, '')
            .replace(/\.pdf$/i, '');
        if (!base) base = fallback || 'EEnigmaPDF_Documento';
        return base + '.' + ext;
    }

    function releaseCanvas(c) { if (c) { c.width = 0; c.height = 0; } }
    function isLandscape(p) { return p && p.width > p.height * 1.02; }
    function vibrate(pat) { try { if (navigator.vibrate) navigator.vibrate(pat || 22); } catch (e) {} }
    function yieldFrame() { return new Promise(function (r) { setTimeout(r, 0); }); }

    var xpLastSoundAt = 0;
    var xpLastPct = -1;
    var xpPingTimer = null;

    function playXpOrb(pct) {
        if (window.EEnigmaAudio) window.EEnigmaAudio.playXpOrb(pct);
    }

    function playXpLevelUp() {
        if (window.EEnigmaAudio) window.EEnigmaAudio.playXpLevelUp();
    }

    function playSound(type, opts) {
        if (window.EEnigmaAudio) window.EEnigmaAudio.play(type, opts);
    }

    function showToast(msg, type) {
        type = type || 'info';
        var t = document.createElement('div');
        t.className = 'toast ' + type;
        var icon = type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️';
        t.innerHTML = '<span aria-hidden="true">' + icon + '</span><span>' + escapeHtml(msg) + '</span>';
        toastContainer.appendChild(t);
        setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3050);
    }

    function formatBytes(b) {
        if (b < 1024) return b + ' B';
        if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
        return (b / 1048576).toFixed(2) + ' MB';
    }

    function estimateSize(list) {
        list = list || pages;
        var total = 0;
        for (var i = 0; i < list.length; i++) total += list[i].dataUrl.length;
        return total * 0.75;
    }

    function dataUrlToBytes(dataUrl) {
        var idx = dataUrl.indexOf(',');
        var bin = atob(idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl);
        var out = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
    }

    function bytesToBase64(bytes) {
        var chunk = 0x8000, parts = [];
        for (var i = 0; i < bytes.length; i += chunk) {
            parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + chunk)));
        }
        return btoa(parts.join(''));
    }

    var progressStageEl = el('progressStage');
    var progressMetaEl = el('progressMeta');
    var progressMicroTagEl = el('progressMicroTag');

    function syncAstraLoaderTelemetry(pct, msg) {
        var m = String(msg || '').toLowerCase();
        var stage = 'PROCESANDO';
        var meta = 'PDFium C++ · Rust WASM · Blood WASM · Local';
        var tag = 'WASM.DUAL';
        if (pct >= 100) {
            stage = 'COMPLETADO';
            meta = '✓ Integridad verificada · Listo para editar';
            tag = 'SYNC.100%';
        } else if (m.indexOf('render') >= 0 || m.indexOf('cargando') >= 0 || m.indexOf('abriendo') >= 0) {
            stage = pct < 25 ? 'DECODIFICANDO' : (pct < 85 ? 'RENDERIZANDO' : 'INDEXANDO');
            meta = 'PDFium C++ + Caché LRU 24 MB · 0 KB a la nube';
            tag = 'PDF.CORE';
        } else if (m.indexOf('export') >= 0 || m.indexOf('guard') >= 0 || m.indexOf('generando') >= 0) {
            stage = 'COMPILANDO PDF';
            meta = 'pdf-lib Vectorial + Hilo Nativo ioExecutor';
            tag = 'EXPORT.IO';
        } else if (m.indexOf('fantasma') >= 0 || m.indexOf('sanitiz') >= 0 || m.indexOf('limpi') >= 0) {
            stage = 'MODO FANTASMA';
            meta = 'Eliminando metadatos XMP, historial y rastros';
            tag = 'CLEAN.0X';
        } else if (m.indexOf('comprim') >= 0) {
            stage = 'OPTIMIZANDO';
            meta = 'Compresión inteligente local · Rust WASM';
            tag = 'OPT.TURBO';
        }
        if (progressStageEl) progressStageEl.textContent = stage;
        if (progressMetaEl) progressMetaEl.textContent = meta;
        if (progressMicroTagEl) progressMicroTagEl.textContent = tag;
    }

    function showProgress(msg) {
        progressContainer.classList.remove('is-complete');
        progressContainer.classList.add('active');
        progressText.textContent = msg;
        progressBar.style.width = '4%';
        if (progressPct) progressPct.textContent = '0%';
        syncAstraLoaderTelemetry(4, msg);
        xpLastPct = 0;
        xpLastSoundAt = 0;
        if (window.EEnigmaAudio) window.EEnigmaAudio.resetXpStreak();
    }
    function updateProgress(pct, msg) {
        var p = Math.max(0, Math.min(100, pct));
        var rounded = Math.round(p);
        progressBar.style.width = Math.max(p, 3) + '%';
        if (progressPct) progressPct.textContent = rounded + '%';
        if (msg) progressText.textContent = msg;
        syncAstraLoaderTelemetry(rounded, msg || progressText.textContent);

        var now = Date.now();
        if (p >= 100) {
            progressContainer.classList.add('is-complete');
            if (xpLastPct < 100) {
                playXpLevelUp();
            }
            xpLastPct = 100;
        } else if (p > xpLastPct + 1.5 && (now - xpLastSoundAt) >= 80) {
            xpLastSoundAt = now;
            xpLastPct = p;
            playXpOrb(p);
            progressBar.classList.add('xp-ping');
            if (xpPingTimer) clearTimeout(xpPingTimer);
            xpPingTimer = setTimeout(function () { progressBar.classList.remove('xp-ping'); }, 130);
        }
    }
    function hideProgress() {
        progressContainer.classList.remove('active');
        progressContainer.classList.remove('is-complete');
    }
    function updateStatus(msg) { statusBar.textContent = msg; }

    function showError(msg) {
        updateStatus('❌ ' + msg);
        showToast(msg, 'error');
        playSound('error');
        vibrate([40, 25, 40]);
    }

    function updateButtons() {
        var has = pages.length > 0;
        [btnDocInfo, btnPdfToImages, saveBtn, printBtn, shareBtn, clearBtn,
         toolStudio, toolArchitect, toolWatermark, toolPageNumbers, toolSignature, toolFilters, toolRotateAngle, toolCrop, toolDuplicate,
         toolSplit, toolSplitRanges, toolExtract, toolReorder, toolExportImages, toolCompress, toolMetadata
        ].forEach(function (b) { if (b) b.disabled = !has; });
        if (headerPrintBtn) headerPrintBtn.style.display = has ? 'inline-flex' : 'none';
        if (workspaceQuickbar) workspaceQuickbar.style.display = has ? 'flex' : 'none';
        if (quickDocMeta && has) {
            quickDocMeta.textContent = (sourceFilename || 'Documento') + ' · ' + pages.length + (pages.length === 1 ? ' pág.' : ' págs.');
        }

        updateUndoRedoButtons();
        if (navBadge) {
            navBadge.style.display = has ? 'block' : 'none';
            if (has) navBadge.textContent = String(pages.length);
        }
        if (navControls) navControls.style.display = has ? 'flex' : 'none';
        if (navJumpInput) navJumpInput.max = String(pages.length || 1);
    }

    /* ── Modales ── */
    function showModal(msg, onConfirm) {
        modalMessage.textContent = msg;
        confirmModal.classList.add('active');
        confirmYes.onclick = function () {
            confirmModal.classList.remove('active');
            vibrate(22);
            if (typeof onConfirm === 'function') onConfirm();
        };
    }

    function openToolModal(title, htmlBody, buttons) {
        var cleanTitle = String(title || '').replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\s]+/u, '').trim() || title;
        var multiCls = (buttons && buttons.length >= 3) ? ' tm-footer-multi' : '';
        var html =
            '<div class="tm-header">' +
                '<div class="tm-title-wrap"><span class="tm-accent-dot"></span><h3>' + escapeHtml(cleanTitle) + '</h3></div>' +
                '<button type="button" class="tm-close-btn" data-tm-close aria-label="Cerrar">✕</button>' +
            '</div>' +
            '<div class="tm-body">' + htmlBody + '</div>' +
            '<div class="tm-footer modal-buttons' + multiCls + '">';
        for (var i = 0; i < buttons.length; i++) {
            var b = buttons[i];
            var icoHtml = b.icon ? '<span class="tm-btn-ico" aria-hidden="true">' + b.icon + '</span>' : '';
            html += '<button type="button" class="btn ' + (b.class || 'btn-primary') + '" data-action="' + escapeHtml(b.action) + '">' + icoHtml + '<span class="tm-btn-lbl">' + escapeHtml(b.label) + '</span></button>';
        }
        html += '</div>';
        toolModalContent.className = 'modal-content tool-sheet-pro';
        toolModalContent.innerHTML = html;
        toolModal.classList.add('active');

        var xBtn = toolModalContent.querySelector('[data-tm-close]');
        if (xBtn) xBtn.addEventListener('click', closeToolModal);

        toolModalContent.querySelectorAll('[data-action]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var act = btn.getAttribute('data-action');
                for (var k = 0; k < buttons.length; k++) {
                    if (buttons[k].action === act && typeof buttons[k].handler === 'function') {
                        buttons[k].handler();
                        break;
                    }
                }
            });
        });
    }
    function closeToolModal() { toolModal.classList.remove('active'); }

    /* ── Historial (copia superficial RAM-safe) ── */
    function clonePagesShallow(list) {
        return list.map(function (p) {
            return {
                dataUrl: p.dataUrl,
                baseDataUrl: p.baseDataUrl || p.dataUrl,
                width: p.width,
                height: p.height,
                rotation: p.rotation || 0,
                layers: p.layers ? JSON.parse(JSON.stringify(p.layers)) : [],
                textBlocks: p.textBlocks || null,
                sourceDocId: p.sourceDocId || null,
                sourcePageIndex: typeof p.sourcePageIndex === 'number' ? p.sourcePageIndex : -1,
                annotations: p.annotations ? JSON.parse(JSON.stringify(p.annotations)) : [],
                pdfImages: p.pdfImages ? JSON.parse(JSON.stringify(p.pdfImages)) : [],
                architectItems: p.architectItems ? JSON.parse(JSON.stringify(p.architectItems)) : null,
                architectModified: !!p.architectModified,
                architectPreviewUrl: p.architectPreviewUrl || null,
                rasterDirty: !!p.rasterDirty
            };
        });
    }
    function saveState() {
        if (isRestoringHistory) return;
        if (historyIndex < history.length - 1) history = history.slice(0, historyIndex + 1);
        history.push(clonePagesShallow(pages));
        if (history.length > MAX_HISTORY) history.shift();
        else historyIndex++;
        updateUndoRedoButtons();
        scheduleSessionSave();
    }

    /* ── Memoria Persistente Local (IndexedDB v2 · documentos binarios deduplicados) ── */
    var SESSION_DB_NAME = 'EEnigmaPDF_SessionDB';
    var SESSION_STORE = 'workspace';
    var SESSION_DOCS_STORE = 'source_docs';
    var sessionSaveTimer = null;
    var sessionIdleHandle = null;
    var persistedDocIds = {};

    function openSessionDb() {
        return new Promise(function (resolve, reject) {
            if (typeof indexedDB === 'undefined') { reject(new Error('No IndexedDB')); return; }
            var req = indexedDB.open(SESSION_DB_NAME, 2);
            req.onupgradeneeded = function (e) {
                var db = e.target.result;
                if (!db.objectStoreNames.contains(SESSION_STORE)) {
                    db.createObjectStore(SESSION_STORE);
                }
                if (!db.objectStoreNames.contains(SESSION_DOCS_STORE)) {
                    db.createObjectStore(SESSION_DOCS_STORE);
                }
            };
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { reject(req.error || new Error('IndexedDB error')); };
        });
    }

    function persistSessionNow() {
        if (sessionSaveTimer) { clearTimeout(sessionSaveTimer); sessionSaveTimer = null; }
        if (sessionIdleHandle) {
            try {
                if (typeof cancelIdleCallback === 'function') cancelIdleCallback(sessionIdleHandle);
                else clearTimeout(sessionIdleHandle);
            } catch (e) {}
            sessionIdleHandle = null;
        }
        if (!pages || pages.length === 0) {
            clearSessionDb();
            return;
        }
        try {
            var usedDocIds = {};
            var docsToWrite = {};
            pages.forEach(function (p) {
                if (p && p.sourceDocId && sourceDocs[p.sourceDocId]) {
                    usedDocIds[p.sourceDocId] = true;
                    if (!persistedDocIds[p.sourceDocId]) {
                        docsToWrite[p.sourceDocId] = sourceDocs[p.sourceDocId];
                    }
                }
            });
            var payload = {
                version: 2,
                savedAt: Date.now(),
                sourceFilename: sourceFilename,
                currentPageVisible: currentPageVisible || 0,
                selectedPages: selectedPages || {},
                pages: pages,
                sourceDocIds: Object.keys(usedDocIds)
            };
            openSessionDb().then(function (db) {
                var stores = db.objectStoreNames.contains(SESSION_DOCS_STORE)
                    ? [SESSION_STORE, SESSION_DOCS_STORE]
                    : [SESSION_STORE];
                var tx = db.transaction(stores, 'readwrite');
                tx.objectStore(SESSION_STORE).put(payload, 'active');
                if (stores.length > 1) {
                    var docStore = tx.objectStore(SESSION_DOCS_STORE);
                    Object.keys(docsToWrite).forEach(function (docId) {
                        docStore.put(docsToWrite[docId], docId);
                    });
                }
                tx.oncomplete = function () {
                    Object.keys(docsToWrite).forEach(function (docId) { persistedDocIds[docId] = true; });
                    db.close();
                };
                tx.onerror = function () { db.close(); };
            }).catch(function () {});
        } catch (err) {
            console.warn('[Session] No se pudo guardar sesión:', err);
        }
    }

    function scheduleSessionSave() {
        if (sessionSaveTimer) clearTimeout(sessionSaveTimer);
        if (sessionIdleHandle) {
            try {
                if (typeof cancelIdleCallback === 'function') cancelIdleCallback(sessionIdleHandle);
                else clearTimeout(sessionIdleHandle);
            } catch (e) {}
            sessionIdleHandle = null;
        }
        sessionSaveTimer = setTimeout(function () {
            sessionSaveTimer = null;
            if (typeof requestIdleCallback === 'function') {
                sessionIdleHandle = requestIdleCallback(function () {
                    sessionIdleHandle = null;
                    persistSessionNow();
                }, { timeout: 1500 });
            } else {
                sessionIdleHandle = setTimeout(function () {
                    sessionIdleHandle = null;
                    persistSessionNow();
                }, 80);
            }
        }, 2000);
    }

    function clearSessionDb() {
        if (sessionSaveTimer) { clearTimeout(sessionSaveTimer); sessionSaveTimer = null; }
        persistedDocIds = {};
        openSessionDb().then(function (db) {
            var stores = db.objectStoreNames.contains(SESSION_DOCS_STORE)
                ? [SESSION_STORE, SESSION_DOCS_STORE]
                : [SESSION_STORE];
            var tx = db.transaction(stores, 'readwrite');
            tx.objectStore(SESSION_STORE).delete('active');
            if (stores.length > 1) tx.objectStore(SESSION_DOCS_STORE).clear();
            tx.oncomplete = function () { db.close(); };
            tx.onerror = function () { db.close(); };
        }).catch(function () {});
    }

    function restoreSessionFromDb() {
        return openSessionDb().then(function (db) {
            return new Promise(function (resolve) {
                var hasDocsStore = db.objectStoreNames.contains(SESSION_DOCS_STORE);
                var stores = hasDocsStore ? [SESSION_STORE, SESSION_DOCS_STORE] : [SESSION_STORE];
                var tx = db.transaction(stores, 'readonly');
                var req = tx.objectStore(SESSION_STORE).get('active');
                req.onsuccess = function () {
                    var saved = req.result || null;
                    if (!saved || !saved.pages || !saved.pages.length) {
                        db.close(); resolve(null); return;
                    }
                    if (saved.sourceDocIds && saved.sourceDocIds.length && hasDocsStore) {
                        var docStore = tx.objectStore(SESSION_DOCS_STORE);
                        var loadedDocs = {};
                        var pending = saved.sourceDocIds.length;
                        saved.sourceDocIds.forEach(function (docId) {
                            var dr = docStore.get(docId);
                            dr.onsuccess = function () {
                                if (dr.result) loadedDocs[docId] = dr.result;
                                pending--;
                                if (pending <= 0) {
                                    saved._loadedDocs = loadedDocs;
                                    db.close(); resolve(saved);
                                }
                            };
                            dr.onerror = function () {
                                pending--;
                                if (pending <= 0) {
                                    saved._loadedDocs = loadedDocs;
                                    db.close(); resolve(saved);
                                }
                            };
                        });
                    } else {
                        db.close(); resolve(saved);
                    }
                };
                req.onerror = function () { db.close(); resolve(null); };
            });
        }).then(function (saved) {
            if (!saved || !saved.pages || !saved.pages.length || pages.length > 0) return false;
            sourceFilename = saved.sourceFilename || 'EEnigmaPDF_Documento';
            currentPageVisible = Math.max(0, Math.min(saved.pages.length - 1, saved.currentPageVisible || 0));
            selectedPages = saved.selectedPages || {};
            sourceDocs = {};
            persistedDocIds = {};
            var docMap = saved._loadedDocs || saved.sourceDocs;
            if (docMap) {
                Object.keys(docMap).forEach(function (k) {
                    var v = docMap[k];
                    sourceDocs[k] = v instanceof Uint8Array ? v : new Uint8Array(v);
                    if (saved._loadedDocs) persistedDocIds[k] = true;
                });
            }
            pages = saved.pages;
            history = []; historyIndex = -1;
            isRestoringHistory = true;
            history.push(clonePagesShallow(pages));
            historyIndex = 0;
            isRestoringHistory = false;
            refreshAllViews();
            updateStatus('💾 Sesión recuperada: ' + sourceFilename + ' · ' + pages.length + ' págs.');
            showToast('Sesión anterior restaurada (' + pages.length + ' págs.)', 'info');
            return true;
        }).catch(function () { return false; });
    }

    window.__EENIGMA_FLUSH_SESSION__ = function () {
        try {
            if (window.EEnigmaArchitect && window.EEnigmaArchitect.flushDraft) window.EEnigmaArchitect.flushDraft();
            if (window.EEnigmaStudio && window.EEnigmaStudio.flushDraft) window.EEnigmaStudio.flushDraft();
        } catch (e) {}
        persistSessionNow();
    };
    function updateUndoRedoButtons() {
        var uSteps = Math.max(0, historyIndex);
        var rSteps = Math.max(0, history.length - 1 - historyIndex);
        undoBtn.disabled = uSteps <= 0;
        redoBtn.disabled = rSteps <= 0;
        if (undoCount) undoCount.textContent = uSteps > 0 ? '(' + uSteps + ')' : '';
        if (redoCount) redoCount.textContent = rSteps > 0 ? '(' + rSteps + ')' : '';
        if (quickUndoBtn) quickUndoBtn.disabled = uSteps <= 0;
        if (quickRedoBtn) quickRedoBtn.disabled = rSteps <= 0;
        if (quickUndoCount) {
            quickUndoCount.textContent = uSteps > 0 ? String(uSteps) : '';
            quickUndoCount.style.display = uSteps > 0 ? 'inline-flex' : 'none';
        }
        if (quickRedoCount) {
            quickRedoCount.textContent = rSteps > 0 ? String(rSteps) : '';
            quickRedoCount.style.display = rSteps > 0 ? 'inline-flex' : 'none';
        }
    }
    function undo() {
        if (historyIndex <= 0) return;
        historyIndex--;
        isRestoringHistory = true;
        pages = clonePagesShallow(history[historyIndex]);
        selectedPages = {};
        refreshAllViews();
        isRestoringHistory = false;
        scheduleSessionSave();
        updateStatus('↶ Acción deshecha');
        showToast('Acción deshecha', 'info');
        vibrate(16);
    }
    function redo() {
        if (historyIndex >= history.length - 1) return;
        historyIndex++;
        isRestoringHistory = true;
        pages = clonePagesShallow(history[historyIndex]);
        selectedPages = {};
        refreshAllViews();
        isRestoringHistory = false;
        scheduleSessionSave();
        updateStatus('↷ Acción rehecha');
        showToast('Acción rehecha', 'info');
        vibrate(16);
    }

    function refreshAllViews() {
        renderPages();
        updateButtons();
        renderNavPanel();
        updateSelectionBar();
        if (viewerModal.classList.contains('active')) {
            if (pages.length === 0) closeViewer();
            else {
                viewerCurrentIndex = Math.min(viewerCurrentIndex, pages.length - 1);
                loadViewerImage();
                updateViewerControls();
            }
        }
    }

    /* ── Tema, Banner & Créditos ── */
    function initTheme() {
        try { applyTheme(localStorage.getItem('eenigmapdf-theme') === 'dark' ? 'dark' : 'light'); }
        catch (e) { applyTheme('light'); }
        try {
            if (localStorage.getItem('eenigmapdf-tips-open') === '1' && infoBanner && infoBannerToggle) {
                infoBanner.classList.add('open');
                infoBannerToggle.setAttribute('aria-expanded', 'true');
            }
            if (localStorage.getItem('eenigmapdf-phoenix-aura') === '1') {
                document.documentElement.classList.add('phoenix-aura');
            }
        } catch (e) {}
    }
    function applyTheme(theme) {
        currentTheme = theme;
        document.documentElement.setAttribute('data-theme', theme);
        themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
        if (metaThemeColor) metaThemeColor.setAttribute('content', '#0D0F14');
        try { localStorage.setItem('eenigmapdf-theme', theme); } catch (e) {}
    }
    var themeEggTaps = 0;
    var themeEggLastTap = 0;
    function toggleTheme() {
        applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
        vibrate(16);
        playSound('click');
        if (!canTriggerEgg(3)) { themeEggTaps = 0; return; }
        var now = Date.now();
        if (now - themeEggLastTap > 2600) themeEggTaps = 0;
        themeEggLastTap = now;
        themeEggTaps++;
        if (themeEggTaps === 4 || themeEggTaps === 5) {
            vibrate(10);
            playSound('swatch');
        } else if (themeEggTaps >= 6) {
            themeEggTaps = 0;
            openEclipseEasterEgg();
        }
    }

    function toggleCredits() {
        var visible = creditsSection.classList.toggle('visible');
        creditsToggleText.textContent = visible ? 'Ocultar' : 'Créditos';
        if (visible) setTimeout(function () { creditsSection.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 90);
        vibrate(16);
    }

    /* ── Menús & Donaciones ── */
    function toggleMenu(id) {
        var m = el(id);
        if (!m) return;
        var active = m.classList.contains('active');
        closeAllMenus();
        if (!active) { m.classList.add('active'); activeMenu = id; }
        vibrate(14); playSound('click');
    }
    function closeAllMenus() {
        [menuFile, menuEdit, menuDoc].forEach(function (m) { if (m) m.classList.remove('active'); });
        activeMenu = null;
    }
    document.addEventListener('click', function (e) {
        if (!e.target.closest('.side-menu') && !e.target.closest('.side-btn')) closeAllMenus();
    });

    function toggleDonationPanel() {
        closeAllMenus();
        if (donationPanel.classList.contains('active')) donationPanel.classList.remove('active');
        else {
            currentDonationIndex = (currentDonationIndex + 1) % donationMessages.length;
            var msg = donationMessages[currentDonationIndex];
            donationMessage.textContent = msg.text;
            donationCode.style.display = msg.code ? 'block' : 'none';
            donationCode.textContent = msg.code || '';
            donationAfterText.style.display = msg.textAfter ? 'block' : 'none';
            donationAfterText.textContent = msg.textAfter || '';
            donationCounter.textContent = '✨ Mensaje ' + (currentDonationIndex + 1) + ' de ' + donationMessages.length + ' • Toca ☕ para ver otro';
            donationPanel.classList.add('active');
            setTimeout(function () { donationPanel.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
        }
        vibrate(16);
    }
    function closeDonationPanel() { donationPanel.classList.remove('active'); }

    function parseForensicSeal(raw) {
        if (!raw || typeof raw !== 'string') return null;
        var out = {};
        raw.split('|').forEach(function (part) {
            var idx = part.indexOf(':');
            if (idx > 0) out[part.slice(0, idx)] = part.slice(idx + 1);
        });
        return (out.OWNER && out.DEV) ? out : null;
    }

    function verifyPngSealAsync() {
        return fetch('./img/eenigmapdf-mark.png').then(function (r) {
            if (!r.ok) return false;
            return r.arrayBuffer();
        }).then(function (buf) {
            if (!buf) return false;
            var u8 = new Uint8Array(buf);
            // Buscar la huella criptográfica dentro de los bloques tEXt del PNG
            var needle = '356FC3429374C7DE';
            var nBytes = [];
            for (var i = 0; i < needle.length; i++) nBytes.push(needle.charCodeAt(i));
            for (var p = 0; p <= u8.length - nBytes.length; p++) {
                var ok = true;
                for (var j = 0; j < nBytes.length; j++) {
                    if (u8[p + j] !== nBytes[j]) { ok = false; break; }
                }
                if (ok) return true;
            }
            return false;
        }).catch(function () { return false; });
    }

    /* ── Sistema Secuencial de los 6 Huevos de Pascua + Reactivación Anual cada 13 de Junio ── */
    var EGGS_STORAGE_KEY = 'eenigmapdf-eggs-v3';
    var CREATOR_MODE_KEY = 'eenigmapdf-creator-mode';

    function isCreatorInfiniteMode() {
        try { return localStorage.getItem(CREATOR_MODE_KEY) === '1'; } catch (e) { return false; }
    }

    function setCreatorInfiniteMode(on) {
        try {
            if (on) localStorage.setItem(CREATOR_MODE_KEY, '1');
            else localStorage.removeItem(CREATOR_MODE_KEY);
        } catch (e) {}
        syncCreatorModeBadge();
    }

    function syncCreatorModeBadge() {
        var box = el('creatorVaultBox');
        if (!box) return;
        var active = isCreatorInfiniteMode();
        box.classList.toggle('creator-unlocked', active);
        var badge = el('creatorModeStatus');
        if (!badge) {
            badge = document.createElement('div');
            badge.id = 'creatorModeStatus';
            badge.className = 'creator-mode-status';
            box.appendChild(badge);
        }
        if (active) {
            badge.textContent = '🔓 Modo Creador activo: todos los huevos están abiertos indefinidamente. Ingresa el código inverso para sellarlos.';
            badge.style.display = 'block';
        } else {
            badge.textContent = '';
            badge.style.display = 'none';
        }
    }

    function getNextJune13Timestamp(fromMs) {
        var d = new Date(fromMs || Date.now());
        var y = d.getFullYear();
        var june13 = new Date(y, 5, 13, 0, 0, 0, 0).getTime(); // Mes 5 = Junio
        if ((fromMs || Date.now()) >= june13) {
            june13 = new Date(y + 1, 5, 13, 0, 0, 0, 0).getTime();
        }
        return june13;
    }

    function formatJune13Label(ts) {
        var d = new Date(ts || getNextJune13Timestamp(Date.now()));
        return '13 de junio de ' + d.getFullYear();
    }

    function formatJune13Short(ts) {
        var d = new Date(ts || getNextJune13Timestamp(Date.now()));
        return '13/06/' + d.getFullYear();
    }

    function loadEggState() {
        var st = { found: [], cycleCompletedAt: null, nextUnlockAt: null, cyclesCount: 0 };
        try {
            var raw = localStorage.getItem(EGGS_STORAGE_KEY);
            if (raw) {
                var parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.found)) st.found = parsed.found;
                if (parsed && typeof parsed.cycleCompletedAt === 'number') st.cycleCompletedAt = parsed.cycleCompletedAt;
                if (parsed && typeof parsed.nextUnlockAt === 'number') st.nextUnlockAt = parsed.nextUnlockAt;
                if (parsed && typeof parsed.cyclesCount === 'number') st.cyclesCount = parsed.cyclesCount;
            }
        } catch (e) {}
        if (st.cycleCompletedAt && !st.nextUnlockAt) {
            st.nextUnlockAt = getNextJune13Timestamp(st.cycleCompletedAt);
        }
        // Reactivación automática únicamente cada 13 de junio (fecha de nacimiento del creador)
        if (st.nextUnlockAt && Date.now() >= st.nextUnlockAt) {
            st.found = [];
            st.cycleCompletedAt = null;
            st.nextUnlockAt = null;
            st.cyclesCount = (st.cyclesCount || 0) + 1;
            saveEggState(st);
        }
        return st;
    }

    function saveEggState(st) {
        try { localStorage.setItem(EGGS_STORAGE_KEY, JSON.stringify(st)); } catch (e) {}
    }

    function getFoundEggs() {
        return loadEggState().found;
    }

    // Reglas estrictas:
    // - Si el Modo Creador está activo (código secreto): TODOS los huevos (#1..#6) se pueden abrir indefinidamente.
    // - En modo normal: Huevo #1 es infinito; Huevos #2 a #6 son secuenciales (#N requiere #(N-1)),
    //   una sola visualización por ciclo, y únicamente se reactivan cada 13 de junio.
    function canTriggerEgg(num) {
        if (num === 1 || isCreatorInfiniteMode()) return true;
        var st = loadEggState();
        if (st.cycleCompletedAt) return false;
        if (st.found.indexOf(num) !== -1) return false;
        if (st.found.indexOf(num - 1) === -1) return false;
        return true;
    }

    function markEggFound(num) {
        var st = loadEggState();
        if (isCreatorInfiniteMode()) return st;
        if (st.cycleCompletedAt && num === 1) return st;
        if (st.found.indexOf(num) === -1) {
            st.found.push(num);
            st.found.sort(function (a, b) { return a - b; });
        }
        if (num === 6 && !st.cycleCompletedAt) {
            st.cycleCompletedAt = Date.now();
            st.nextUnlockAt = getNextJune13Timestamp(st.cycleCompletedAt);
        }
        saveEggState(st);
        return st;
    }

    function formatRemainingUntilUnlock(nextUnlockAt) {
        var rem = Math.max(0, nextUnlockAt - Date.now());
        var days = Math.floor(rem / 86400000);
        var hrs = Math.floor((rem % 86400000) / 3600000);
        if (days > 0) return days + (days === 1 ? ' día' : ' días') + (hrs > 0 ? ' y ' + hrs + ' h' : '');
        var mins = Math.max(1, Math.floor((rem % 3600000) / 60000));
        return hrs > 0 ? (hrs + ' h y ' + mins + ' min') : (mins + ' min');
    }

    function renderNextEggRiddleHtml(currentEggNum) {
        var riddles = {
            1: {
                title: '🗝️ Acertijo para el Secreto #2',
                text: 'En lo más alto del cielo descansa el nombre del Fénix junto a su insignia. Llama a su puerta con el número que lleva su creador en su firma, seis golpes sin pausa, y su ADN oculto responderá.'
            },
            2: {
                title: '🗝️ Acertijo para el Secreto #3',
                text: 'Donde el sol y la luna se disputan la corona en lo alto, haz que el día y la noche cambien de trono seis veces seguidas. Solo así el Fénix te concederá su eclipse.'
            },
            3: {
                title: '🗝️ Acertijo para el Secreto #4',
                text: 'Cruza el umbral del rayo donde viven los créditos del artífice. Busca su nombre secreto entre comillas, apoya tu dedo sobre él sin soltarlo durante tres latidos y escucharás la crónica del origen.'
            },
            4: {
                title: '🗝️ Acertijo para el Secreto #5',
                text: 'Bajo la luz de una pequeña bombilla se guardan consejos para el viajero. Abre y cierra ese cofre diez veces con insistencia: aunque proteste y se asombre, al décimo intento despertarás al Fénix.'
            },
            5: {
                title: '🗝️ Acertijo para el Último Secreto (#6)',
                text: 'El último sello espera donde se guarda el año y los derechos del creador, al pie de los créditos: llama seis veces sobre esa línea… o bien atrévete a saltar a la página 105, la cifra cuyo eco suma seis.'
            },
            6: {
                title: '🗝️ Cierre del Códice',
                text: 'Has descifrado todos los acertijos del Fénix. Guarda tu pergamino: el próximo 13 de junio, fecha en que nació el creador, los sellos volverán a despertar.'
            }
        };
        var r = riddles[currentEggNum];
        if (!r) return '';
        return '<div class="egg-riddle-box">' +
            '<div class="egg-riddle-title">' + escapeHtml(r.title) + '</div>' +
            '<p class="egg-riddle-text">«' + escapeHtml(r.text) + '»</p>' +
        '</div>';
    }

    function renderEggsProgressHtml() {
        var st = loadEggState();
        var found = st.found;
        var chips = '';
        for (var i = 1; i <= 6; i++) {
            var ok = found.indexOf(i) !== -1;
            var icon = (i === 1 && ok) ? '♾ #' : ((i === 6 && ok) ? '👑 #' : (ok ? '🥚 #' : (i === 6 ? '🔒 #' : '· #')));
            chips += '<span class="egg-slot ' + (ok ? 'found' : '') + (i === 6 && ok ? ' legendary' : '') + '">' + icon + i + '</span>';
        }
        var footerNote = '';
        if (isCreatorInfiniteMode()) {
            footerNote = '<div class="egg-master-badge legendary">🔓 Modo Creador activo · Acceso indefinido a los 6 huevos de pascua hasta ingresar el código inverso.</div>';
        } else if (st.cycleCompletedAt && st.nextUnlockAt) {
            footerNote =
                '<div class="egg-master-badge legendary">👑 ¡Leyenda del Sexto Enigma! Completaste los 6 huevos de pascua.</div>' +
                '<div class="egg-cycle-note">🎂 Se reactivarán solos el <strong>' + escapeHtml(formatJune13Label(st.nextUnlockAt)) + '</strong> (en ' + escapeHtml(formatRemainingUntilUnlock(st.nextUnlockAt)) + ') — fecha en que nació el creador.</div>';
        } else {
            var nextNum = Math.min(6, found.length + 1);
            footerNote = '<div class="egg-cycle-note">Desbloqueo secuencial · Siguiente secreto disponible: <strong>#' + nextNum + '</strong> · Reactivación anual cada 13 de junio.</div>';
        }
        return '<div class="egg-tracker">' +
            '<div class="egg-tracker-lbl">Códice secreto: ' + found.length + ' de 6 descubiertos</div>' +
            '<div class="egg-slots">' + chips + '</div>' +
            footerNote +
        '</div>';
    }

    /* ── Huevo de Pascua #6 · El Pergamino del Sexto Enigma (PDF Coleccionable HD + Mapa Completo) ── */
    function wrapCanvasText(ctx, text, maxW) {
        var words = String(text || '').split(/\s+/);
        var lines = [], cur = '';
        for (var i = 0; i < words.length; i++) {
            var test = cur ? (cur + ' ' + words[i]) : words[i];
            if (ctx.measureText(test).width > maxW && cur) {
                lines.push(cur);
                cur = words[i];
            } else {
                cur = test;
            }
        }
        if (cur) lines.push(cur);
        return lines;
    }

    function drawCornerOrnament(ctx, cx, cy, flipX, flipY) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(flipX, flipY);
        ctx.strokeStyle = '#B88212';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 62); ctx.lineTo(0, 0); ctx.lineTo(62, 0);
        ctx.stroke();
        ctx.strokeStyle = '#E5B23A';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(14, 48); ctx.lineTo(14, 14); ctx.lineTo(48, 14);
        ctx.stroke();
        ctx.fillStyle = '#B88212';
        ctx.beginPath();
        ctx.moveTo(26, 20); ctx.lineTo(32, 26); ctx.lineTo(26, 32); ctx.lineTo(20, 26);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    function buildSixthEnigmaParchment() {
        return new Promise(function (resolve) {
            var W = 1654, H = 2339; // A4 Alta Definición (200 DPI)
            var c = document.createElement('canvas');
            c.width = W; c.height = H;
            var g = c.getContext('2d');

            var now = new Date();
            var nextJune13Ts = getNextJune13Timestamp(now.getTime());
            var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
            var dateStr = pad2(now.getDate()) + '/' + pad2(now.getMonth() + 1) + '/' + now.getFullYear() + ' · ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes());
            var renewStr = formatJune13Short(nextJune13Ts);
            var serial = 'ENIGMA06-' + Math.abs((now.getTime() ^ 0x130699) % 899999 + 100000).toString(16).toUpperCase().slice(0, 6) + '-13J';

            var finish = function (logoImg) {
                // 1) Fondo pergamino imperial marfil-oro cálido con viñeta suave
                var bg = g.createRadialGradient(W / 2, H * 0.44, 140, W / 2, H / 2, H * 0.72);
                bg.addColorStop(0, '#FCF8EE');
                bg.addColorStop(0.65, '#F5EBD3');
                bg.addColorStop(1, '#E7D4AC');
                g.fillStyle = bg;
                g.fillRect(0, 0, W, H);

                // 2) Marca de agua sutil del Fénix al centro
                if (logoImg) {
                    g.save();
                    g.globalAlpha = 0.055;
                    var wmS = 960;
                    g.drawImage(logoImg, (W - wmS) / 2, (H - wmS) / 2 - 40, wmS, wmS);
                    g.restore();
                }

                // 3) Triple marco ornamental imperial
                g.strokeStyle = '#2A1D0E';
                g.lineWidth = 7;
                g.strokeRect(48, 48, W - 96, H - 96);

                g.strokeStyle = '#C88D12';
                g.lineWidth = 3.5;
                g.strokeRect(66, 66, W - 132, H - 132);

                g.strokeStyle = 'rgba(184, 130, 18, 0.45)';
                g.lineWidth = 1.6;
                g.strokeRect(80, 80, W - 160, H - 160);

                drawCornerOrnament(g, 92, 92, 1, 1);
                drawCornerOrnament(g, W - 92, 92, -1, 1);
                drawCornerOrnament(g, 92, H - 92, 1, -1);
                drawCornerOrnament(g, W - 92, H - 92, -1, -1);

                // 4) Medallón superior del Fénix
                var topY = 178;
                g.save();
                g.beginPath();
                g.arc(W / 2, topY, 68, 0, Math.PI * 2);
                g.fillStyle = '#141720';
                g.fill();
                g.lineWidth = 5;
                g.strokeStyle = '#D99B16';
                g.stroke();
                g.lineWidth = 2;
                g.strokeStyle = '#FEF08A';
                g.beginPath();
                g.arc(W / 2, topY, 61, 0, Math.PI * 2);
                g.stroke();
                if (logoImg) {
                    g.drawImage(logoImg, W / 2 - 44, topY - 44, 88, 88);
                }
                g.restore();

                // 5) Encabezado solemne
                g.textAlign = 'center';
                g.fillStyle = '#9A5B06';
                g.font = 'bold 25px Georgia, serif';
                g.fillText('✦  HUEVO DE PASCUA #6  ·  EDICIÓN COLECCIONABLE  ✦', W / 2, 286);

                g.fillStyle = '#1A130A';
                g.font = 'bold 62px Georgia, serif';
                g.fillText('EL PERGAMINO DEL SEXTO ENIGMA', W / 2, 358);

                g.fillStyle = '#8B2318';
                g.font = 'italic bold 28px Georgia, serif';
                g.fillText('Códice Oficial y Mapa Completo de los 6 Secretos de EEnigmaPDF', W / 2, 404);

                // Divisor ornamental
                g.strokeStyle = '#C88D12';
                g.lineWidth = 2.5;
                g.beginPath();
                g.moveTo(220, 434); g.lineTo(W / 2 - 36, 434);
                g.moveTo(W / 2 + 36, 434); g.lineTo(W - 220, 434);
                g.stroke();
                g.fillStyle = '#C88D12';
                g.font = 'bold 28px Georgia, serif';
                g.fillText('✦', W / 2, 443);

                // 6) Proclamación épica
                g.fillStyle = '#2B2115';
                g.font = 'italic 26px Georgia, serif';
                var proclLines = wrapCanvasText(
                    g,
                    'Se certifica solemnemente que el portador de este pergamino ha descifrado en su orden sagrado los seis secretos ocultos en el ADN de EEnigmaPDF, demostrando paciencia, ingenio y una curiosidad digna del Fénix.',
                    W - 310
                );
                var py = 492;
                proclLines.forEach(function (ln) { g.fillText(ln, W / 2, py); py += 38; });

                // 7) Cinta obsidiana-oro con metadatos del descubridor
                var ribY = py + 14;
                var ribH = 104;
                g.save();
                g.fillStyle = '#141720';
                g.beginPath();
                if (g.roundRect) g.roundRect(140, ribY, W - 280, ribH, 16); else g.rect(140, ribY, W - 280, ribH);
                g.fill();
                g.strokeStyle = '#D99B16';
                g.lineWidth = 2.5;
                g.stroke();

                var colW = (W - 280) / 3;
                var cols = [
                    { k: 'N.º DE SERIE ÚNICO', v: serial },
                    { k: 'FECHA DE HALLAZGO', v: dateStr },
                    { k: 'PRÓXIMA REACTIVACIÓN', v: renewStr }
                ];
                for (var ci = 0; ci < 3; ci++) {
                    var cx = 140 + colW * ci + colW / 2;
                    if (ci > 0) {
                        g.strokeStyle = 'rgba(217, 155, 22, 0.35)';
                        g.lineWidth = 1.5;
                        g.beginPath();
                        g.moveTo(140 + colW * ci, ribY + 18);
                        g.lineTo(140 + colW * ci, ribY + ribH - 18);
                        g.stroke();
                    }
                    g.fillStyle = '#FCD34D';
                    g.font = 'bold 18px Arial, sans-serif';
                    g.fillText(cols[ci].k, cx, ribY + 39);
                    g.fillStyle = '#F8FAFC';
                    g.font = 'bold 25px ui-monospace, monospace';
                    g.fillText(cols[ci].v, cx, ribY + 78);
                }
                g.restore();

                // 8) Título del Mapa Completo
                var mapTop = ribY + ribH + 58;
                g.fillStyle = '#1A130A';
                g.font = 'bold 34px Georgia, serif';
                g.fillText('MAPA COMPLETO DE LOS 6 HUEVOS DE PASCUA', W / 2, mapTop);
                g.fillStyle = '#7A5416';
                g.font = 'italic 22px Georgia, serif';
                g.fillText('Orden secuencial obligatorio · Solo el #1 es infinito; del #2 al #6 se reactivan cada 13 de junio', W / 2, mapTop + 34);

                // 9) 6 Tarjetas del Códice del Explorador
                var eggsMap = [
                    {
                        n: '#1',
                        title: 'El Botón Falso (Único infinito)',
                        how: 'Abre el apartado Apoyo (☕) en la barra inferior y toca la falsa «✕» de la esquina superior derecha. Es el único huevo que siempre podrás ver y repetir.'
                    },
                    {
                        n: '#2',
                        title: 'Firma Forense (Desbloqueado tras #1)',
                        how: 'Toca 6 veces rápidas el logotipo «EEnigmaPDF» del encabezado superior para auditar en vivo las 6 capas criptográficas de autoría.'
                    },
                    {
                        n: '#3',
                        title: 'El Eclipse del Fénix (Desbloqueado tras #2)',
                        how: 'Alterna 6 veces seguidas el botón de tema (🌙 / ☀️) en el encabezado superior para invocar el destello dorado del eclipse.'
                    },
                    {
                        n: '#4',
                        title: 'Génesis del Creador (Desbloqueado tras #3)',
                        how: 'Abre «⚡ Créditos» y mantén presionado 3 segundos el alias « EEnigma06 » para revelar la crónica bíblica del origen y la auditoría genética.'
                    },
                    {
                        n: '#5',
                        title: 'El Despertar del Fénix (Desbloqueado tras #4)',
                        how: 'Abre y cierra 10 veces seguidas la barra «💡 Consejos de uso y gestos» hasta despertar al guardián y desbloquear el Aura Dorada.'
                    },
                    {
                        n: '#6',
                        title: 'El Pergamino del Sexto Enigma (Desbloqueado tras #5)',
                        how: 'Abre «⚡ Créditos» y toca 6 veces el pie «© 2026 — Todos los derechos reservados», o escribe «105» en «Ir a página» dentro del panel Págs.'
                    }
                ];

                var cardY = mapTop + 60;
                var cardX = 140;
                var cardW = W - 280;
                var cardH = 144;
                var cardGap = 18;

                for (var ei = 0; ei < eggsMap.length; ei++) {
                    var item = eggsMap[ei];
                    g.save();
                    g.fillStyle = ei === 5 ? 'rgba(20, 23, 32, 0.94)' : 'rgba(255, 252, 244, 0.86)';
                    g.beginPath();
                    if (g.roundRect) g.roundRect(cardX, cardY, cardW, cardH, 14); else g.rect(cardX, cardY, cardW, cardH);
                    g.fill();
                    g.strokeStyle = ei === 5 ? '#E5A91C' : 'rgba(184, 130, 18, 0.55)';
                    g.lineWidth = ei === 5 ? 3 : 2;
                    g.stroke();

                    // Medallón numerado
                    var mx = cardX + 64, my = cardY + cardH / 2;
                    g.beginPath();
                    g.arc(mx, my, 38, 0, Math.PI * 2);
                    g.fillStyle = ei === 5 ? '#D97706' : '#1A130A';
                    g.fill();
                    g.lineWidth = 3;
                    g.strokeStyle = '#F5B82E';
                    g.stroke();

                    g.textAlign = 'center';
                    g.fillStyle = ei === 5 ? '#141720' : '#FDE047';
                    g.font = 'bold 28px Georgia, serif';
                    g.fillText(item.n, mx, my + 10);

                    // Título y pista
                    g.textAlign = 'left';
                    g.fillStyle = ei === 5 ? '#FDE047' : '#7C2D12';
                    g.font = 'bold 25px Georgia, serif';
                    g.fillText(item.title, cardX + 124, cardY + 42);

                    g.fillStyle = ei === 5 ? '#E2E8F0' : '#2C2217';
                    g.font = '22px Arial, sans-serif';
                    var descLines = wrapCanvasText(g, item.how, cardW - 154);
                    var dy = cardY + 78;
                    for (var dl = 0; dl < Math.min(2, descLines.length); dl++) {
                        g.fillText(descLines[dl], cardX + 124, dy);
                        dy += 30;
                    }
                    g.restore();
                    cardY += cardH + cardGap;
                }

                // 10) Pie de página: Nota del 13 de Junio + Sello Lacrado Rojo-Oro
                var footY = cardY + 24;
                g.save();
                g.textAlign = 'left';
                g.fillStyle = '#7C2D12';
                g.font = 'bold 24px Georgia, serif';
                g.fillText('LEY ANUAL DEL 13 DE JUNIO', 148, footY + 26);

                g.fillStyle = '#2B2115';
                g.font = 'italic 22px Georgia, serif';
                var cycleLines = wrapCanvasText(
                    g,
                    'Una vez revelados los 6 misterios, los huevos #2 al #6 quedan sellados y únicamente se reactivan de forma automática cada 13 de junio, fecha en que nació el creador. Solo el Huevo #1 permanece siempre abierto.',
                    W - 560
                );
                var cyText = footY + 62;
                cycleLines.forEach(function (ln) { g.fillText(ln, 148, cyText); cyText += 32; });

                // Sello lacrado imperial (derecha)
                var sx = W - 260, sy = footY + 100;
                g.beginPath();
                g.arc(sx, sy, 92, 0, Math.PI * 2);
                g.fillStyle = '#8B1A1A';
                g.fill();
                g.lineWidth = 6;
                g.strokeStyle = '#D99B16';
                g.stroke();
                g.lineWidth = 2;
                g.strokeStyle = '#FDE68A';
                g.setLineDash([7, 5]);
                g.beginPath();
                g.arc(sx, sy, 78, 0, Math.PI * 2);
                g.stroke();
                g.setLineDash([]);

                g.textAlign = 'center';
                g.fillStyle = '#FDE68A';
                g.font = 'bold 20px Georgia, serif';
                g.fillText('SELLO 105', sx, sy - 24);
                g.font = 'bold 25px Georgia, serif';
                g.fillText('EEnigma06', sx, sy + 8);
                g.font = 'bold 18px Arial, sans-serif';
                g.fillText('13 DE JUNIO', sx, sy + 38);
                g.restore();

                // Firma final al borde inferior
                g.textAlign = 'center';
                g.fillStyle = '#573B11';
                g.font = 'bold 21px Georgia, serif';
                g.fillText('EDWIN EDUARDO PLATAS GOMEZ  ·  « EEnigma06 »  ·  2026', W / 2, H - 134);
                g.fillStyle = '#6B5532';
                g.font = '18px ui-monospace, monospace';
                g.fillText('ADN ORIGINAL VERIFICADO · SHA-256: 356FC3429374C7DE · EEnigmaPDF', W / 2, H - 104);

                var dataUrl = c.toDataURL('image/jpeg', 0.94);
                releaseCanvas(c);
                resolve({ dataUrl: dataUrl, width: W, height: H, serial: serial, dateStr: dateStr, renewStr: renewStr });
            };

            loadImage('./img/eenigmapdf-mark.png').then(finish).catch(function () { finish(null); });
        });
    }

    function exportParchmentPdf(parchment) {
        if (!libsReady() || !parchment) return;
        showProgress('Sellando Pergamino PDF coleccionable...');
        ensureModule('pdflib').then(function () {
            return PDFLib.PDFDocument.create();
        }).then(function (pdfDoc) {
            pdfDoc.setTitle('El Pergamino del Sexto Enigma - EEnigmaPDF');
            pdfDoc.setAuthor('EDWIN EDUARDO PLATAS GOMEZ (EEnigma06)');
            pdfDoc.setSubject('Códice Oficial y Mapa Completo de los 6 Huevos de Pascua');
            pdfDoc.setCreator('EEnigmaPDF · Sello 105');
            pdfDoc.setProducer('EEnigmaPDF · ADN SHA-256 356FC3429374C7DE');
            updateProgress(45, 'Incrustando pergamino en HD...');
            return pdfDoc.embedJpg(dataUrlToBytes(parchment.dataUrl)).then(function (img) {
                var page = pdfDoc.addPage([595.28, 841.89]); // A4 exacto en puntos
                page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
                updateProgress(85, 'Generando archivo PDF...');
                return pdfDoc.save();
            });
        }).then(function (bytes) {
            deliverBytes(bytes, 'Pergamino_Sexto_Enigma_EEnigmaPDF', 'pdf', 'application/pdf');
            updateProgress(100, '¡Pergamino guardado!');
            setTimeout(function () {
                hideProgress();
                showToast('Pergamino PDF coleccionable listo para guardar', 'success');
            }, 240);
        }).catch(function (err) {
            hideProgress();
            showError('No se pudo exportar el pergamino: ' + (err && err.message ? err.message : err));
        });
    }

    function openSixthEnigmaEasterEgg() {
        if (!canTriggerEgg(6)) return;
        markEggFound(6);
        launchPhoenixSparks();
        vibrate([25, 45, 25, 45, 35, 55, 55]);
        playSound('phoenix-fanfare');

        buildSixthEnigmaParchment().then(function (parchment) {
            var html =
                '<div class="fegg-wrap fegg-legendary">' +
                    '<div class="fegg-pill legendary">👑 HUEVO DE PASCUA #6 · EL PERGAMINO DEL SEXTO ENIGMA</div>' +
                    '<p class="egg-msg">¡Has conquistado el sexto y último misterio de <strong>EEnigmaPDF</strong>! Como tributo eterno, la aplicación ha forjado este <strong>Pergamino PDF coleccionable</strong> con el mapa completo de los 6 secretos.</p>' +
                    '<div class="sixth-preview-card">' +
                        '<img src="' + parchment.dataUrl + '" alt="Vista previa del Pergamino del Sexto Enigma" class="sixth-preview-img" />' +
                        '<div class="sixth-preview-meta">Serie: <strong>' + escapeHtml(parchment.serial) + '</strong> · Próxima reactivación: <strong>' + escapeHtml(parchment.renewStr) + '</strong></div>' +
                    '</div>' +
                    '<p class="sixth-cycle-warn"><strong>Ley del 13 de junio:</strong> Al cerrar esta ventana, los huevos #2 al #6 quedarán sellados y únicamente se reactivarán de forma automática cada <strong>13 de junio</strong>, fecha en que nació el creador. ¡Guarda tu pergamino antes de salir!</p>' +
                    renderNextEggRiddleHtml(6) +
                    renderEggsProgressHtml() +
                '</div>';

            var icoSave = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>';
            var icoOpen = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';

            openToolModal('👑 ¡Último Huevo! · El Sexto Enigma', html, [
                { label: 'Cerrar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
                {
                    label: 'Abrir en editor',
                    icon: icoOpen,
                    class: 'btn-teal',
                    action: 'open_parchment',
                    handler: function () {
                        closeToolModal();
                        pages.push({
                            dataUrl: parchment.dataUrl,
                            baseDataUrl: parchment.dataUrl,
                            width: parchment.width,
                            height: parchment.height,
                            rotation: 0,
                            layers: [],
                            textBlocks: [],
                            annotations: [],
                            pdfImages: [],
                            rasterDirty: true
                        });
                        if (pages.length === 1) sourceFilename = 'Pergamino_Sexto_Enigma_EEnigmaPDF';
                        saveState();
                        refreshAllViews();
                        openViewer(pages.length - 1);
                        showToast('Pergamino del Sexto Enigma añadido al espacio de trabajo', 'success');
                    }
                },
                {
                    label: 'Guardar PDF',
                    icon: icoSave,
                    class: 'btn-primary',
                    action: 'save_parchment',
                    handler: function () { exportParchmentPdf(parchment); }
                }
            ]);
        });
    }

    /* ── Consola Exclusiva del Creador (Códigos secretos de 6 dígitos · Sin texto plano en JS) ── */
    function hashCreatorCode(raw) {
        var digits = String(raw || '').replace(/\D+/g, '');
        if (digits.length !== 6) return 0;
        var s = digits + '#EEnigma06#105';
        var h = 0x811c9dc5;
        for (var i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 0x01000193) >>> 0;
        }
        return h;
    }

    function verifyCreatorCode(raw) {
        return hashCreatorCode(raw) === 0x34c6a701;
    }

    function verifyCreatorSealCode(raw) {
        return hashCreatorCode(raw) === 0x97a79ab5;
    }

    function openCreatorMasterDossier() {
        vibrate([20, 35, 25, 35, 35]);
        playSound('phoenix-fanfare');
        var audit = createForensicAuditContext('creator');
        var st = loadEggState();
        var nextJune = formatJune13Label(st.nextUnlockAt || getNextJune13Timestamp(Date.now()));

        var html =
            '<div class="cm-dossier">' +
                '<div class="fegg-pill legendary">👑 CONSOLA MAESTRA DEL CREADOR · EDWIN EDUARDO PLATAS GOMEZ</div>' +
                '<p class="cm-intro">Bienvenido, creador <strong>« EEnigma06 »</strong>. Este expediente confidencial concentra el mapa maestro de tus 6 huevos de pascua, su calendario de reactivación y la ubicación exacta de tu ADN forense dentro del proyecto.</p>' +

                '<div class="cm-sec">' +
                    '<div class="cm-sec-title">1. Mapa maestro de los 6 huevos de pascua (orden secuencial)</div>' +
                    '<ol class="cm-list">' +
                        '<li><strong>#1 · El Botón Falso (Único infinito):</strong> Abre <em>Apoyo (☕)</em> en la barra inferior y toca la falsa <strong>✕</strong> de la esquina superior derecha.</li>' +
                        '<li><strong>#2 · Firma Forense (Tras #1):</strong> Toca <strong>6 veces rápidas</strong> el logotipo <em>EEnigmaPDF</em> en el encabezado superior.</li>' +
                        '<li><strong>#3 · El Eclipse del Fénix (Tras #2):</strong> Alterna <strong>6 veces seguidas</strong> el botón de tema (<em>🌙 / ☀️</em>) del encabezado.</li>' +
                        '<li><strong>#4 · Génesis del Creador (Tras #3):</strong> En <em>⚡ Créditos</em>, mantén presionado <strong>3 segundos</strong> el alias <em>« EEnigma06 »</em>.</li>' +
                        '<li><strong>#5 · El Despertar del Fénix (Tras #4):</strong> Abre y cierra <strong>10 veces seguidas</strong> la barra <em>«💡 Consejos de uso y gestos»</em> (desbloquea el <em>Aura Dorada</em>).</li>' +
                        '<li><strong>#6 · El Pergamino del Sexto Enigma (Tras #5):</strong> En <em>⚡ Créditos</em>, toca <strong>6 veces</strong> <em>«© 2026 — Todos los derechos reservados»</em> o escribe <strong>105</strong> en <em>Ir a página</em> del panel <em>Págs</em> (genera el PDF coleccionable con mapa completo).</li>' +
                    '</ol>' +
                '</div>' +

                '<div class="cm-sec">' +
                    '<div class="cm-sec-title">2. Calendario de reactivación y Modo Creador</div>' +
                    '<p class="cm-text">En modo normal, solo el <strong>Huevo #1</strong> es infinito; los huevos <strong>#2 al #6</strong> se revelan en orden estricto, solo una vez por ciclo, y únicamente se reactivan solos cada <strong>13 de junio</strong> (próxima fecha: <strong>' + escapeHtml(nextJune) + '</strong>), fecha en que nació el creador.</p>' +
                    '<p class="cm-text"><strong>Modo Creador activo:</strong> al ingresar tu código maestro, todos los huevos (#1 al #6) quedan abiertos de forma indefinida y sin restricciones. Cuando quieras volver a sellarlos en modo normal, ingresa el <strong>código inverso</strong> en el mismo apartado de Créditos.</p>' +
                    renderEggsProgressHtml() +
                '</div>' +

                '<div class="cm-sec">' +
                    '<div class="cm-sec-title">3. Dónde está escondido tu ADN en el código (6 capas)</div>' +
                    '<ul class="cm-dna-list">' +
                        '<li><strong>Rust WebAssembly (<code>rust_turbo/src/lib.rs</code> → <code>assets/www/wasm/eenigma_turbo.wasm</code>):</strong> tabla cifrada <code>CORE_SEAL_BYTES</code> (XOR con clave rotatoria, cero texto plano en el binario), ligada a <code>turbo_version()</code> (<code>300</code>) y leída por <code>turbo_sig_read()</code>.</li>' +
                        '<li><strong>Blood WebAssembly Paralelo (<code>blood_accel/src/main.blood</code> → <code>assets/www/wasm/eenigma_blood.wasm</code>):</strong> micro-módulo paralelo <em>freestanding</em> con tabla cifrada <code>BLOOD_SEAL_BYTES</code> (XOR rotatorio independiente, cero texto plano), ligada a <code>blood_version()</code> (<code>105</code>) y leída por <code>blood_sig_read()</code>.</li>' +
                        '<li><strong>Escudo Antimalware PHOENIX.SHIELD (<code>assets/www/js/app.js</code> → <code>EEnigmaPdfShield</code>):</strong> tabla cifrada <code>SHIELD_SEAL_BYTES</code> (XOR rotatorio independiente, cero texto plano), ligada a <code>shieldVersion()</code> (<code>105</code>) y respaldada por una sonda viva <code>selfTestEngine()</code> que comprueba en tiempo real que el detector de malware/inyección no fue alterado ni desactivado.</li>' +
                        '<li><strong>Núcleo Kotlin (<code>MainActivity.kt</code> → <code>classes.dex</code>):</strong> arreglo ofuscado <code>CORE_SEAL_TABLE</code> (XOR independiente) decodificado en <code>decodeCoreSeal()</code>, expuesto en <code>EEnigmaBridge.coreSeal()</code> y protegido en <code>proguard-rules.pro</code>.</li>' +
                        '<li><strong>Imágenes PNG (<code>assets/www/img/eenigmapdf-mark.png</code> y los 9 PNG en <code>res/drawable*</code>):</strong> bloques binarios <code>tEXt</code> (<code>Author</code>, <code>Copyright</code>, <code>Software</code> con CRC32 exacto) incrustados antes de <code>IEND</code> sin alterar ni un píxel.</li>' +
                        '<li><strong>Logotipo SVG (<code>assets/www/img/eenigmapdf-wordmark.svg</code>):</strong> bloque XML invisible <code>&lt;metadata id="eenigma-seal"&gt;</code> con tu nombre, alias, sello <code>105</code> y huella <code>SHA-256: 356FC3429374C7DE</code>.</li>' +
                    '</ul>' +
                '</div>' +

                '<div class="cm-sec cm-sec-warn">' +
                    '<div class="cm-sec-title">4. Qué pasa si alguien modifica alguna de estas partes</div>' +
                    '<ul class="cm-dna-list">' +
                        '<li><strong>Auditoría en vivo (#2 y #4):</strong> si alguien altera el sello en Rust, Blood, PHOENIX.SHIELD, Kotlin, PNG o SVG, el componente manipulado aparece marcado en rojo (<strong>✕ Alterado / ✕ Modificado</strong>) y el veredicto cambia de <strong>🧬 ADN íntegro</strong> a <strong>⚠️ Alerta genética</strong>.</li>' +
                        '<li><strong>Binario Rust:</strong> si alteran <code>CORE_SEAL_BYTES</code>, la validación vinculada a <code>turbo_version()</code> pierde la firma canónica <code>300</code> y rompe la verificación criptográfica.</li>' +
                        '<li><strong>Binario Blood paralelo:</strong> si alteran <code>BLOOD_SEAL_BYTES</code>, <code>blood_version()</code> pierde el sello canónico <code>105</code> y la auditoría marca de inmediato el micro-módulo paralelo como alterado.</li>' +
                        '<li><strong>Escudo Antimalware PHOENIX.SHIELD:</strong> si un atacante modifica <code>SHIELD_SEAL_BYTES</code> o intenta desactivar/suavizar el escáner antimalware pre-importación, la sonda viva <code>selfTestEngine()</code> falla al instante y dispara la alerta genética.</li>' +
                        '<li><strong>Bloques PNG:</strong> editar los bytes <code>tEXt</code> sin recalcular su <code>CRC32</code> corrompe la imagen; sustituir el PNG sin el sello dispara de inmediato la alerta de modificación.</li>' +
                        '<li><strong>Protección multicapa:</strong> aunque un copión cambie la pantalla de Créditos o el nombre visible de la app, las 6 capas binarias, de seguridad y gráficas conservan tu huella original <code>356FC3429374C7DE</code> como prueba irrefutable de autoría.</li>' +
                    '</ul>' +
                '</div>' +

                audit.html +
            '</div>';

        openToolModal('👑 Consola del Creador · EEnigma06', html, [
            {
                label: '🔄 Reiniciar ciclo (Prueba)',
                class: 'btn-info',
                action: 'reset_cycle',
                handler: function () {
                    saveEggState({ found: [], cycleCompletedAt: null, nextUnlockAt: null, cyclesCount: st.cyclesCount || 0 });
                    closeToolModal();
                    showToast('Ciclo de huevos reiniciado para pruebas del creador', 'success');
                }
            },
            { label: '✓ Cerrar consola', class: 'btn-primary', action: 'ok', handler: closeToolModal }
        ]);
        runLiveForensicAudit(audit);
    }

    function bindCreatorAccessBox() {
        var inp = el('creatorCodeInput');
        var btn = el('creatorUnlockBtn');
        var errEl = el('creatorCodeErr');
        if (!inp || !btn) return;
        syncCreatorModeBadge();

        function attemptUnlock() {
            var val = inp.value || '';
            if (verifyCreatorCode(val)) {
                inp.value = '';
                if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
                setCreatorInfiniteMode(true);
                showToast('Modo Creador activado: todos los huevos abiertos indefinidamente', 'success');
                openCreatorMasterDossier();
            } else if (verifyCreatorSealCode(val)) {
                inp.value = '';
                if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
                setCreatorInfiniteMode(false);
                playSound('stamp');
                vibrate([18, 35, 22]);
                showToast('🔒 Huevos de pascua sellados nuevamente en modo normal (ciclo 13 de junio)', 'success');
            } else {
                playSound('error');
                vibrate([35, 30, 35]);
                inp.classList.remove('creator-shake');
                void inp.offsetWidth;
                inp.classList.add('creator-shake');
                if (errEl) {
                    errEl.textContent = 'Código incorrecto. Acceso reservado únicamente para el creador.';
                    errEl.style.display = 'block';
                }
            }
        }

        btn.addEventListener('click', attemptUnlock);
        inp.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { e.preventDefault(); attemptUnlock(); }
        });
        inp.addEventListener('input', function () {
            if (errEl) errEl.style.display = 'none';
        });
    }

    function bindSixthEnigmaEasterEgg() {
        var yearEl = document.querySelector('.credits-year');
        if (!yearEl) return;
        var taps = 0;
        var lastTap = 0;
        yearEl.style.cursor = 'pointer';
        yearEl.addEventListener('click', function () {
            if (!canTriggerEgg(6)) { taps = 0; return; }
            var now = Date.now();
            if (now - lastTap > 2400) taps = 0;
            lastTap = now;
            taps++;
            if (taps === 4 || taps === 5) {
                vibrate(12);
                playSound('swatch');
            } else if (taps >= 6) {
                taps = 0;
                openSixthEnigmaEasterEgg();
            }
        });
    }

    /* ── Huevo de Pascua #5 · El Despertar del Fénix (10 repeticiones + partículas + Aura Dorada) ── */
    function isPhoenixAuraOn() {
        return document.documentElement.classList.contains('phoenix-aura');
    }

    function setPhoenixAura(on) {
        document.documentElement.classList.toggle('phoenix-aura', !!on);
        try { localStorage.setItem('eenigmapdf-phoenix-aura', on ? '1' : '0'); } catch (e) {}
    }

    function launchPhoenixSparks() {
        try {
            var old = document.getElementById('phoenixSparksCanvas');
            if (old && old.parentNode) old.parentNode.removeChild(old);
            var c = document.createElement('canvas');
            c.id = 'phoenixSparksCanvas';
            c.className = 'phoenix-sparks-canvas';
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            var w = window.innerWidth, h = window.innerHeight;
            c.width = Math.floor(w * dpr);
            c.height = Math.floor(h * dpr);
            document.body.appendChild(c);
            var g = c.getContext('2d');
            g.setTransform(dpr, 0, 0, dpr, 0, 0);

            var palette = ['#FEF08A', '#FDE047', '#F59E0B', '#EA580C', '#EF4444', '#FFFFFF'];
            var parts = [];
            for (var i = 0; i < 95; i++) {
                var ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.45;
                var spd = 4.2 + Math.random() * 9.5;
                parts.push({
                    x: w * (0.2 + Math.random() * 0.6),
                    y: h * (0.68 + Math.random() * 0.28),
                    vx: Math.cos(ang) * spd + (Math.random() - 0.5) * 2.4,
                    vy: Math.sin(ang) * spd - Math.random() * 2.2,
                    r: 2.2 + Math.random() * 4.2,
                    col: palette[i % palette.length],
                    life: 1,
                    decay: 0.008 + Math.random() * 0.011,
                    flicker: Math.random() * Math.PI * 2
                });
            }

            var startTs = performance.now();
            function frame(now) {
                if (now - startTs > 3600) {
                    if (c.parentNode) c.parentNode.removeChild(c);
                    return;
                }
                g.clearRect(0, 0, w, h);
                var alive = 0;
                for (var k = 0; k < parts.length; k++) {
                    var p = parts[k];
                    if (p.life <= 0) continue;
                    alive++;
                    p.x += p.vx;
                    p.y += p.vy;
                    p.vy += 0.14; // gravedad suave
                    p.vx *= 0.992;
                    p.life -= p.decay;
                    p.flicker += 0.25;
                    var alpha = Math.max(0, p.life * (0.72 + 0.28 * Math.sin(p.flicker)));
                    g.save();
                    g.globalAlpha = alpha;
                    g.fillStyle = p.col;
                    g.shadowColor = p.col;
                    g.shadowBlur = 10;
                    g.beginPath();
                    g.arc(p.x, p.y, p.r * (0.55 + 0.45 * p.life), 0, Math.PI * 2);
                    g.fill();
                    g.restore();
                }
                if (alive > 0) requestAnimationFrame(frame);
                else if (c.parentNode) c.parentNode.removeChild(c);
            }
            requestAnimationFrame(frame);
        } catch (e) {}
    }

    function openPhoenixAwakeningEasterEgg() {
        if (!canTriggerEgg(5)) return;
        markEggFound(5);
        launchPhoenixSparks();
        vibrate([22, 45, 22, 45, 30, 50, 45]);
        playSound('phoenix-fanfare');

        var auraOn = isPhoenixAuraOn();
        var html =
            '<div class="fegg-wrap fegg-legendary">' +
                '<div class="fegg-pill legendary">👑 HUEVO DE PASCUA #5 · EL DESPERTAR DEL FÉNIX</div>' +
                '<div class="phoenix-crest" aria-hidden="true">' +
                    '<img src="./img/eenigmapdf-mark.png" alt="" draggable="false">' +
                '</div>' +
                '<p class="egg-msg">¡Despertaste al guardián oculto de EEnigmaPDF! Abrir y cerrar los consejos 10 veces seguidas demostró una curiosidad legendaria.</p>' +
                '<div class="phoenix-reward-box">' +
                    '<div class="phoenix-reward-lbl">✨ Recompensa secreta desbloqueada</div>' +
                    '<p class="phoenix-reward-desc">Activa el <strong>Aura Dorada del Fénix</strong> para darle un brillo dorado exclusivo al encabezado de tu aplicación.</p>' +
                    '<button type="button" class="phoenix-aura-btn ' + (auraOn ? 'active' : '') + '" id="phoenixAuraToggleBtn">' +
                        (auraOn ? '✨ Aura Dorada activa · Tocar para desactivar' : '✨ Activar Aura Dorada del Fénix') +
                    '</button>' +
                '</div>' +
                renderNextEggRiddleHtml(5) +
                renderEggsProgressHtml() +
            '</div>';

        openToolModal('👑 ¡Huevo de Pascua! · El Despertar del Fénix', html, [
            { label: '🔥 ¡Legendario!', class: 'btn-primary', action: 'ok', handler: closeToolModal }
        ]);

        var auraBtn = el('phoenixAuraToggleBtn');
        if (auraBtn) {
            auraBtn.addEventListener('click', function () {
                var next = !isPhoenixAuraOn();
                setPhoenixAura(next);
                auraBtn.classList.toggle('active', next);
                auraBtn.textContent = next
                    ? '✨ Aura Dorada activa · Tocar para desactivar'
                    : '✨ Activar Aura Dorada del Fénix';
                vibrate(18);
                playSound(next ? 'stamp' : 'close');
                showToast(next ? 'Aura Dorada del Fénix activada' : 'Aura Dorada desactivada', 'success');
            });
        }
    }

    function triggerEclipseFlash() {
        var old = document.getElementById('phoenixEclipseFlash');
        if (old && old.parentNode) old.parentNode.removeChild(old);
        var fl = document.createElement('div');
        fl.id = 'phoenixEclipseFlash';
        fl.className = 'phoenix-eclipse-flash';
        document.body.appendChild(fl);
        setTimeout(function () { if (fl.parentNode) fl.parentNode.removeChild(fl); }, 750);
    }

    function openEclipseEasterEgg() {
        if (!canTriggerEgg(3)) return;
        markEggFound(3);
        triggerEclipseFlash();
        vibrate([18, 40, 22, 40, 28]);
        playSound('xp-levelup');
        openToolModal(
            '🥚 ¡Huevo de Pascua! · El Eclipse del Fénix',
            '<div class="egg-card">' +
                '<div class="fegg-pill">🥚 HUEVO DE PASCUA #3 · EL ECLIPSE DEL FÉNIX</div>' +
                '<div class="egg-icon egg-eclipse-orb" aria-hidden="true">🌒</div>' +
                '<p class="egg-msg">¡Invocaste el Eclipse del Fénix! Alternar entre el día y la noche tantas veces revela a un verdadero explorador curioso. Gracias por probar cada rincón de EEnigmaPDF.</p>' +
                renderNextEggRiddleHtml(3) +
                renderEggsProgressHtml() +
            '</div>',
            [
                { label: '✨ ¡Genial!', class: 'btn-primary', action: 'ok', handler: closeToolModal }
            ]
        );
    }

    function isCanonicalSeal(parsed) {
        return !!(parsed &&
            parsed.OWNER === 'EDWIN EDUARDO PLATAS GOMEZ' &&
            parsed.DEV === 'EEnigma06' &&
            parsed.SEAL === '105' &&
            parsed.SHA === '356FC3429374C7DE');
    }

    function verifySvgSealAsync() {
        return fetch('./img/eenigmapdf-wordmark.svg').then(function (r) {
            if (!r.ok) return false;
            return r.text();
        }).then(function (txt) {
            if (!txt) return false;
            return txt.indexOf('356FC3429374C7DE') >= 0 &&
                txt.indexOf('EDWIN EDUARDO PLATAS GOMEZ') >= 0 &&
                txt.indexOf('EEnigma06') >= 0;
        }).catch(function () { return false; });
    }

    function createForensicAuditContext(prefix) {
        var hasRustEngine = !!(window.EEnigmaTurbo && window.EEnigmaTurbo.isReady && window.EEnigmaTurbo.isReady());
        var rustRaw = (window.EEnigmaTurbo && typeof window.EEnigmaTurbo.readSeal === 'function')
            ? window.EEnigmaTurbo.readSeal() : null;
        var rustVerOk = !hasRustEngine || (typeof window.EEnigmaTurbo.version !== 'function') || window.EEnigmaTurbo.version() === 300;
        var rustParsed = parseForensicSeal(rustRaw);
        var rustOk = isCanonicalSeal(rustParsed) && rustVerOk;
        var rustTampered = hasRustEngine && !rustOk;

        var hasBloodEngine = !!(window.EEnigmaBlood && window.EEnigmaBlood.isReady && window.EEnigmaBlood.isReady());
        var bloodRaw = (window.EEnigmaBlood && typeof window.EEnigmaBlood.readSeal === 'function')
            ? window.EEnigmaBlood.readSeal() : null;
        var bloodVerOk = !hasBloodEngine || (typeof window.EEnigmaBlood.version !== 'function') || window.EEnigmaBlood.version() === 105;
        var bloodParsed = parseForensicSeal(bloodRaw);
        var bloodOk = isCanonicalSeal(bloodParsed) && bloodVerOk;
        var bloodTampered = hasBloodEngine && !bloodOk;

        var hasShieldEngine = !!(window.EEnigmaPdfShield && typeof window.EEnigmaPdfShield.readSeal === 'function' && typeof window.EEnigmaPdfShield.selfTestEngine === 'function');
        var shieldRaw = hasShieldEngine ? window.EEnigmaPdfShield.readSeal() : null;
        var shieldVerOk = hasShieldEngine && typeof window.EEnigmaPdfShield.shieldVersion === 'function' && window.EEnigmaPdfShield.shieldVersion() === 105;
        var shieldProbe = hasShieldEngine ? window.EEnigmaPdfShield.selfTestEngine() : { ok: false };
        var shieldParsed = parseForensicSeal(shieldRaw);
        var shieldOk = isCanonicalSeal(shieldParsed) && shieldVerOk && !!(shieldProbe && shieldProbe.ok);
        var shieldTampered = !shieldOk;

        var hasBridge = !!(window.EEnigmaBridge && typeof window.EEnigmaBridge.coreSeal === 'function');
        var ktRaw = hasBridge ? window.EEnigmaBridge.coreSeal() : null;
        var ktParsed = parseForensicSeal(ktRaw);
        var ktOk = isCanonicalSeal(ktParsed);
        var ktTampered = hasBridge && !ktOk;

        var rustCls = rustOk ? 'ok' : (rustTampered ? 'danger' : 'warn');
        var rustTxt = rustOk ? '✓ Original intacto' : (rustTampered ? '✕ Alterado' : 'No cargado');
        var bloodCls = bloodOk ? 'ok' : (bloodTampered ? 'danger' : 'warn');
        var bloodTxt = bloodOk ? '✓ Original intacto' : (bloodTampered ? '✕ Alterado' : 'No cargado');
        var shieldCls = shieldOk ? 'ok' : 'danger';
        var shieldTxt = shieldOk ? '✓ Activo e intacto' : (hasShieldEngine ? '✕ Alterado' : '✕ Desactivado');
        var ktCls = ktOk ? 'ok' : (ktTampered ? 'danger' : 'warn');
        var ktTxt = ktOk ? '✓ Original intacto' : (ktTampered ? '✕ Alterado' : 'Entorno Web');

        var pngId = prefix + 'PngSt';
        var svgId = prefix + 'SvgSt';
        var verdictId = prefix + 'DnaVerdict';

        var active = (rustOk ? rustParsed : null) || (bloodOk ? bloodParsed : null) || (shieldOk ? shieldParsed : null) || (ktOk ? ktParsed : null) || rustParsed || bloodParsed || shieldParsed || ktParsed || {
            OWNER: 'EDWIN EDUARDO PLATAS GOMEZ',
            DEV: 'EEnigma06',
            ORIGIN: 'MX-2026',
            SEAL: '105',
            SHA: '356FC3429374C7DE'
        };

        var html =
            '<div class="dna-audit-head">Revisión de integridad en vivo (6 componentes)</div>' +
            '<div class="fegg-layers">' +
                '<div class="fegg-layer-row">' +
                    '<span>ADN Binario · Rust (.wasm)</span>' +
                    '<strong class="fegg-st ' + rustCls + '">' + rustTxt + '</strong>' +
                '</div>' +
                '<div class="fegg-layer-row">' +
                    '<span>ADN Paralelo · Blood (.wasm)</span>' +
                    '<strong class="fegg-st ' + bloodCls + '">' + bloodTxt + '</strong>' +
                '</div>' +
                '<div class="fegg-layer-row">' +
                    '<span>Escudo Antimalware · PHOENIX.SHIELD</span>' +
                    '<strong class="fegg-st ' + shieldCls + '">' + shieldTxt + '</strong>' +
                '</div>' +
                '<div class="fegg-layer-row">' +
                    '<span>Médula Nativa · Kotlin (.dex)</span>' +
                    '<strong class="fegg-st ' + ktCls + '">' + ktTxt + '</strong>' +
                '</div>' +
                '<div class="fegg-layer-row">' +
                    '<span>Luz Invisible · Marca PNG</span>' +
                    '<strong class="fegg-st pending" id="' + pngId + '">Analizando...</strong>' +
                '</div>' +
                '<div class="fegg-layer-row">' +
                    '<span>Inscripción Vectorial · Logo SVG</span>' +
                    '<strong class="fegg-st pending" id="' + svgId + '">Analizando...</strong>' +
                '</div>' +
            '</div>' +
            '<div class="dna-verdict pending" id="' + verdictId + '">Analizando integridad del código original...</div>';

        return {
            active: active,
            html: html,
            pngId: pngId,
            svgId: svgId,
            verdictId: verdictId,
            rustTampered: rustTampered,
            bloodTampered: bloodTampered,
            shieldTampered: shieldTampered,
            ktTampered: ktTampered
        };
    }

    function runLiveForensicAudit(ctx) {
        Promise.all([verifyPngSealAsync(), verifySvgSealAsync()]).then(function (res) {
            var pngOk = !!res[0];
            var svgOk = !!res[1];
            var pngEl = el(ctx.pngId);
            var svgEl = el(ctx.svgId);
            var verdictEl = el(ctx.verdictId);

            if (pngEl) {
                pngEl.className = 'fegg-st ' + (pngOk ? 'ok' : 'danger');
                pngEl.textContent = pngOk ? '✓ Original intacto' : '✕ Modificado';
            }
            if (svgEl) {
                svgEl.className = 'fegg-st ' + (svgOk ? 'ok' : 'danger');
                svgEl.textContent = svgOk ? '✓ Original intacto' : '✕ Modificado';
            }
            if (verdictEl) {
                var anyTampered = ctx.rustTampered || ctx.bloodTampered || ctx.shieldTampered || ctx.ktTampered || !pngOk || !svgOk;
                if (anyTampered) {
                    verdictEl.className = 'dna-verdict tampered';
                    verdictEl.textContent = '⚠️ Alerta genética: uno o más componentes ocultos (o el Escudo Antimalware) fueron modificados respecto al código original.';
                } else {
                    verdictEl.className = 'dna-verdict ok';
                    verdictEl.textContent = '🧬 ADN íntegro: los 6 componentes ocultos conservan el código genético original (SHA 356FC3429374C7DE).';
                }
            }
        });
    }

    function openCreatorVaultEasterEgg() {
        if (!canTriggerEgg(4)) return;
        markEggFound(4);
        vibrate([20, 45, 25, 45, 32]);
        playSound('xp-levelup');

        var audit = createForensicAuditContext('vault');
        var html =
            '<div class="fegg-wrap">' +
                '<div class="fegg-pill">🥚 HUEVO DE PASCUA #4 · GÉNESIS DEL CREADOR</div>' +
                '<div class="vault-quote-card vault-genesis">' +
                    '<div class="vault-quote-icon" aria-hidden="true">🧬</div>' +
                    '<div class="vault-genesis-title">Crónica del Origen</div>' +
                    '<p class="vault-quote-text">En el principio todo era un lienzo vacío, sin forma y en silencio. Antes de que existiera una sola línea de código, un ser superior conocido como <strong>EL ALTÍSIMO</strong> posó su mirada sobre <strong>EDWIN EDUARDO PLATAS GOMEZ (« EEnigma06 »)</strong> y derramó en él el poder, la sabiduría, la inteligencia, todo el conocimiento necesario y las herramientas precisas, otorgándole todas las facultades para convertirlo en un creador.</p>' +
                    '<p class="vault-quote-text">Investido con ese don, el creador tomó el polvo digital y moldeó con paciencia cada estructura hasta dar forma a <strong>EEnigmaPDF</strong> y soplar sobre ella la chispa viva del Fénix.</p>' +
                    '<p class="vault-quote-text">Mas antes de entregar su obra al mundo, comprendió que las letras en la superficie pueden ser borradas por manos ajenas. Por eso, así como el alfarero graba su sello en la arcilla viva y el linaje queda escrito en la sangre, escondió su <strong>código genético irremovible</strong> dentro del ADN mismo de su creación: en el hierro compilado de <strong>Rust</strong>, en la sangre paralela de <strong>Blood</strong>, en el escudo antimalware de <strong>PHOENIX.SHIELD</strong>, en la médula nativa de <strong>Kotlin</strong> y en la luz invisible de sus <strong>imágenes</strong>.</p>' +
                    '<p class="vault-quote-text">Otros podrán cambiarle el rostro o el vestido a esta obra, pero jamás podrán arrancar la semilla de su origen sin fracturar su esencia; porque el ADN siempre reconoce a quien le dio vida.</p>' +
                    '<div class="vault-quote-sign">— EDWIN EDUARDO PLATAS GOMEZ · « EEnigma06 »</div>' +
                '</div>' +
                audit.html +
                renderNextEggRiddleHtml(4) +
                renderEggsProgressHtml() +
            '</div>';

        openToolModal('🥚 ¡Huevo de Pascua! · Génesis del Creador', html, [
            { label: '🧬 ¡Asombroso!', class: 'btn-primary', action: 'ok', handler: closeToolModal }
        ]);
        runLiveForensicAudit(audit);
    }

    function bindCreatorVaultEasterEgg() {
        var aliasEl = document.querySelector('.credits-alias');
        if (!aliasEl) return;
        aliasEl.classList.add('vault-hold-target');
        var holdTimer = null;
        var chargeTimer = null;
        var startX = 0, startY = 0;

        function cancelHold() {
            if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
            if (chargeTimer) { clearTimeout(chargeTimer); chargeTimer = null; }
            aliasEl.classList.remove('vault-charging');
        }

        function startHold(e) {
            cancelHold();
            if (!canTriggerEgg(4)) return;
            var pt = (e.touches && e.touches[0]) || e;
            startX = pt.clientX || 0;
            startY = pt.clientY || 0;
            chargeTimer = setTimeout(function () {
                aliasEl.classList.add('vault-charging');
                vibrate(10);
            }, 320);
            holdTimer = setTimeout(function () {
                cancelHold();
                openCreatorVaultEasterEgg();
            }, 2800);
        }

        function moveHold(e) {
            if (!holdTimer) return;
            var pt = (e.touches && e.touches[0]) || e;
            if (Math.hypot((pt.clientX || 0) - startX, (pt.clientY || 0) - startY) > 18) {
                cancelHold();
            }
        }

        aliasEl.addEventListener('touchstart', startHold, { passive: true });
        aliasEl.addEventListener('touchmove', moveHold, { passive: true });
        aliasEl.addEventListener('touchend', cancelHold);
        aliasEl.addEventListener('touchcancel', cancelHold);
        aliasEl.addEventListener('mousedown', startHold);
        aliasEl.addEventListener('mousemove', moveHold);
        aliasEl.addEventListener('mouseup', cancelHold);
        aliasEl.addEventListener('mouseleave', cancelHold);
        aliasEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }

    function openForensicEasterEgg() {
        if (!canTriggerEgg(2)) return;
        markEggFound(2);
        vibrate([16, 40, 20, 40, 28]);
        playSound('xp-levelup');

        var audit = createForensicAuditContext('fegg');
        var active = audit.active;
        var sealSummary = 'EEnigmaPDF · Propietario: ' + active.OWNER + ' (' + active.DEV + ') · Sello ' + (active.SEAL || '105') + ' · SHA-256: ' + (active.SHA || '356FC3429374C7DE');

        var html =
            '<div class="fegg-wrap">' +
                '<div class="fegg-pill">🥚 HUEVO DE PASCUA #2 · FIRMA FORENSE</div>' +
                '<p class="fegg-intro">¡Felicidades! Descubriste otro huevo de pascua oculto con 6 toques. Esta es la firma criptográfica de autoría incrustada en el código original:</p>' +
                '<div class="fegg-owner-card">' +
                    '<div class="fegg-owner-lbl">Propietario y autor original</div>' +
                    '<div class="fegg-owner-name">' + escapeHtml(active.OWNER) + '</div>' +
                    '<div class="fegg-owner-dev">Programador: « ' + escapeHtml(active.DEV) + ' »</div>' +
                '</div>' +
                audit.html +
                '<div class="fegg-hash">Sello ' + escapeHtml(active.SEAL || '105') + ' · SHA-256: ' + escapeHtml(active.SHA || '356FC3429374C7DE') + '</div>' +
                renderNextEggRiddleHtml(2) +
                renderEggsProgressHtml() +
            '</div>';

        openToolModal('🥚 ¡Huevo de Pascua! · Autoría', html, [
            {
                label: 'Copiar huella',
                class: 'btn-info',
                action: 'copy_seal',
                handler: function () {
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        navigator.clipboard.writeText(sealSummary).then(function () {
                            showToast('Huella de autoría copiada', 'success');
                        }).catch(function () { showToast('No se pudo copiar', 'error'); });
                    } else {
                        var ta = document.createElement('textarea');
                        ta.value = sealSummary; ta.style.position = 'fixed'; ta.style.opacity = '0';
                        document.body.appendChild(ta); ta.select();
                        try { document.execCommand('copy'); showToast('Huella de autoría copiada', 'success'); }
                        catch (e) { showToast('No se pudo copiar', 'error'); }
                        document.body.removeChild(ta);
                    }
                }
            },
            { label: '✓ Cerrar', class: 'btn-primary', action: 'ok', handler: closeToolModal }
        ]);

        runLiveForensicAudit(audit);
    }

    function bindForensicEasterEgg() {
        var brand = document.querySelector('.header-info');
        if (!brand) return;
        var taps = 0;
        var lastTap = 0;
        brand.style.cursor = 'pointer';
        brand.addEventListener('click', function () {
            if (!canTriggerEgg(2)) { taps = 0; return; }
            var now = Date.now();
            if (now - lastTap > 2200) taps = 0;
            lastTap = now;
            taps++;
            if (taps === 4 || taps === 5) {
                vibrate(10);
                playSound('swatch');
            } else if (taps >= 6) {
                taps = 0;
                openForensicEasterEgg();
            }
        });
    }

    var lastDonationEggAt = 0;
    function triggerDonationEasterEgg(e) {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        var now = Date.now();
        if (now - lastDonationEggAt < 250) return;
        lastDonationEggAt = now;
        markEggFound(1);
        if (donationPanel && !donationPanel.classList.contains('active')) {
            donationPanel.classList.add('active');
        }
        if (donationClose) {
            donationClose.classList.remove('egg-wiggle');
            void donationClose.offsetWidth;
            donationClose.classList.add('egg-wiggle');
        }
        vibrate([18, 45, 22]);
        playSound('xp-levelup');
        openToolModal(
            '🥚 ¡Huevo de Pascua! · El Botón Falso',
            '<div class="egg-card">' +
                '<div class="fegg-pill">🥚 HUEVO DE PASCUA #1 · EL BOTÓN FALSO</div>' +
                '<div class="egg-icon" aria-hidden="true">☕</div>' +
                '<p class="egg-msg">No te olvides de ser generoso. El verdadero botón para cerrar este apartado es la misma tacita de café con la que lo abriste.</p>' +
                '<p class="egg-infinite-note">♾ <strong>Nota secreta:</strong> este es el único huevo de pascua que puedes ver y repetir infinitamente. Los demás secretos se desbloquean en orden secuencial, solo se muestran una vez por ciclo y únicamente se reactivan cada <strong>13 de junio</strong>, fecha en que nació el creador.</p>' +
                renderNextEggRiddleHtml(1) +
                renderEggsProgressHtml() +
            '</div>',
            [
                {
                    label: '☕ ¡Entendido!',
                    class: 'btn-primary',
                    action: 'ok',
                    handler: function () {
                        closeToolModal();
                        if (sideBtnCoffee) {
                            sideBtnCoffee.classList.remove('coffee-beacon');
                            void sideBtnCoffee.offsetWidth;
                            sideBtnCoffee.classList.add('coffee-beacon');
                            setTimeout(function () { sideBtnCoffee.classList.remove('coffee-beacon'); }, 2200);
                        }
                    }
                }
            ]
        );
    }

    /* ── Selección Múltiple ── */
    function togglePageSelection(index) {
        if (selectedPages[index]) delete selectedPages[index];
        else selectedPages[index] = true;
        updateSelectionBar();
        vibrate(12);
        var card = pagesContainer.querySelector('.page-card[data-index="' + index + '"]');
        if (card) {
            card.classList.toggle('selected', !!selectedPages[index]);
            var cb = card.querySelector('.page-checkbox');
            if (cb) {
                cb.classList.toggle('checked', !!selectedPages[index]);
                cb.setAttribute('aria-checked', selectedPages[index] ? 'true' : 'false');
                cb.textContent = selectedPages[index] ? '✓' : '';
            }
        }
        if (navPanel.classList.contains('open')) renderNavPanel();
    }
    function selectAllPages() {
        selectedPages = {};
        for (var i = 0; i < pages.length; i++) selectedPages[i] = true;
        renderPages(); renderNavPanel(); updateSelectionBar(); vibrate(20);
    }
    function deselectAllPages() {
        selectedPages = {};
        renderPages(); renderNavPanel(); updateSelectionBar(); vibrate(16);
    }
    function getSelectedIndexes() {
        return Object.keys(selectedPages).filter(function (k) { return selectedPages[k]; })
            .map(function (k) { return parseInt(k, 10); })
            .sort(function (a, b) { return a - b; });
    }
    function updateSelectionBar() {
        var c = Object.keys(selectedPages).length;
        selectionBar.classList.toggle('active', c > 0);
        if (c > 0) selectionInfo.textContent = c + ' pág' + (c !== 1 ? 's.' : '.') + ' sel.';
    }

    function resolveTargetIndexes(scopeId) {
        var scope = (el(scopeId) && el(scopeId).value) || 'all';
        if (scope === 'selected') {
            var sel = getSelectedIndexes();
            if (sel.length === 0) { showError('No hay páginas seleccionadas'); return null; }
            return sel;
        }
        if (scope === 'current') {
            return pages.length > 0 ? [Math.max(0, Math.min(pages.length - 1, currentPageVisible))] : null;
        }
        var all = [];
        for (var i = 0; i < pages.length; i++) all.push(i);
        return all;
    }

    /* ── Helpers de Canvas / Imagen ── */
    function loadImage(dataUrl) {
        return new Promise(function (resolve, reject) {
            var img = new Image();
            img.onload = function () { resolve(img); };
            img.onerror = function () { reject(new Error('Error cargando imagen')); };
            img.src = dataUrl;
        });
    }

    function makePreviewSample(dataUrl, maxDim) {
        maxDim = maxDim || 420;
        return loadImage(dataUrl).then(function (img) {
            var scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            var c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(img.width * scale));
            c.height = Math.max(1, Math.round(img.height * scale));
            var ctx = c.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(img, 0, 0, c.width, c.height);
            return c;
        });
    }

    function getTargetPreviewIndex() {
        var sel = getSelectedIndexes();
        return sel.length > 0 ? sel[0] : Math.max(0, Math.min(pages.length - 1, currentPageVisible));
    }

    function convertToJpeg(dataUrl, quality, scale) {
        quality = quality || DEFAULT_JPEG_QUALITY;
        scale = scale || 1;
        return loadImage(dataUrl).then(function (img) {
            var c = document.createElement('canvas');
            c.width = Math.max(1, Math.floor(img.width * scale));
            c.height = Math.max(1, Math.floor(img.height * scale));
            var ctx = c.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.imageSmoothingEnabled = true;
            if (ctx.imageSmoothingQuality !== undefined) ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, c.width, c.height);
            var out = c.toDataURL('image/jpeg', quality);
            var w = c.width, h = c.height;
            releaseCanvas(c);
            return { dataUrl: out, width: w, height: h };
        });
    }

    function transformImage(dataUrl, fn) {
        return loadImage(dataUrl).then(function (img) {
            var c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            var ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0);
            fn(ctx, c.width, c.height);
            var out = c.toDataURL('image/jpeg', DEFAULT_JPEG_QUALITY);
            releaseCanvas(c);
            return out;
        });
    }

    function rotatePageImage(page, angle, bg) {
        bg = bg || '#FFFFFF';
        return loadImage(page.dataUrl).then(function (img) {
            var rad = angle * Math.PI / 180;
            var sin = Math.abs(Math.sin(rad)), cos = Math.abs(Math.cos(rad));
            var nw = Math.max(1, Math.floor(img.width * cos + img.height * sin));
            var nh = Math.max(1, Math.floor(img.width * sin + img.height * cos));
            var c = document.createElement('canvas');
            c.width = nw; c.height = nh;
            var ctx = c.getContext('2d');
            ctx.fillStyle = bg; ctx.fillRect(0, 0, nw, nh);
            ctx.translate(nw / 2, nh / 2); ctx.rotate(rad);
            ctx.drawImage(img, -img.width / 2, -img.height / 2);
            var out = c.toDataURL('image/jpeg', DEFAULT_JPEG_QUALITY);
            releaseCanvas(c);
            return { dataUrl: out, width: nw, height: nh, rotation: 0 };
        });
    }

    function rotatePage(index, angle, refreshViewer) {
        if (!pages[index]) return;
        angle = angle || 90;
        showProgress('Rotando página ' + angle + '°...');
        vibrate(16);
        rotatePageImage(pages[index], angle).then(function (res) {
            pages[index] = res;
            saveState();
            renderPages();
            renderNavPanel();
            if (refreshViewer || (viewerModal.classList.contains('active') && viewerCurrentIndex === index)) {
                loadViewerImage();
            }
            updateProgress(100, '¡Completado!');
            setTimeout(function () {
                hideProgress();
                updateStatus('✅ Página ' + (index + 1) + ' rotada ' + angle + '°');
                showToast('Página rotada ' + angle + '°', 'success');
                playSound('success');
            }, 200);
        }).catch(function (err) { hideProgress(); showError('Error al rotar: ' + err.message); });
    }

    function rotateSelectedPages() {
        var idxs = getSelectedIndexes();
        if (idxs.length === 0) { showError('No hay páginas seleccionadas'); return; }
        showProgress('Rotando ' + idxs.length + ' páginas...');
        var i = 0;
        function next() {
            if (i >= idxs.length) {
                saveState(); renderPages(); renderNavPanel();
                updateProgress(100, '¡Completado!');
                setTimeout(function () {
                    hideProgress(); showToast(idxs.length + ' páginas rotadas', 'success'); playSound('success');
                }, 200);
                return;
            }
            var idx = idxs[i];
            rotatePageImage(pages[idx], 90).then(function (res) {
                pages[idx] = res; i++;
                updateProgress((i / idxs.length) * 100, 'Rotando ' + i + ' de ' + idxs.length + '...');
                return yieldFrame();
            }).then(next).catch(function () { i++; next(); });
        }
        next();
    }

    /* ── ARCHIVO: Cargar, Combinar (múltiple), Imágenes con formato, Página en Blanco, Info ── */
    /* ── Extraer bloques de texto incrustado (offline, estilo Google Lens) ── */
    function extractTextBlocks(page, vp) {
        if (typeof page.getTextContent !== 'function') return Promise.resolve([]);
        return page.getTextContent().then(function (tc) {
            var blocks = [];
            var items = (tc && tc.items) || [];
            var vw = vp.width || 1, vh = vp.height || 1;
            items.forEach(function (it) {
                if (!it || !it.str || !it.str.trim()) return;
                var tr = pdfjsLib.Util ? pdfjsLib.Util.transform(vp.transform, it.transform) : it.transform;
                var x = tr[4];
                var fontH = Math.hypot(tr[2], tr[3]) || (it.height ? it.height * (vp.scale || 1) : 12);
                var yTop = tr[5] - fontH;
                var w = (it.width || 0) * (vp.scale || 1);
                if (w < 4) w = Math.max(8, it.str.length * fontH * 0.45);
                var nx = Math.max(0, Math.min(1, x / vw));
                var ny = Math.max(0, Math.min(1, yTop / vh));
                var nw = Math.max(0.01, Math.min(1 - nx, w / vw));
                var nh = Math.max(0.012, Math.min(1 - ny, (fontH * 1.18) / vh));
                blocks.push({ text: it.str, x: nx, y: ny, w: nw, h: nh });
            });
            return blocks;
        }).catch(function () { return []; });
    }

    /* ── Extraer comentarios/anotaciones nativas de un PDF (/Annots) ── */
    function extractPdfAnnotations(page, vp) {
        if (typeof page.getAnnotations !== 'function') return Promise.resolve([]);
        return page.getAnnotations().then(function (annots) {
            var out = [];
            var vw = vp.width || 1, vh = vp.height || 1;
            (annots || []).forEach(function (a) {
                if (!a) return;
                var sub = a.subtype || '';
                var txt = (a.contentsObj && a.contentsObj.str) || a.contents || '';
                if (!txt && sub !== 'Text' && sub !== 'FreeText') return;
                var rect = a.rect && a.rect.length === 4 ? vp.convertToViewportRectangle(a.rect) : null;
                var nx = 0.85, ny = 0.1;
                if (rect) {
                    var rx = Math.min(rect[0], rect[2]);
                    var ry = Math.min(rect[1], rect[3]);
                    nx = Math.max(0.02, Math.min(0.95, rx / vw));
                    ny = Math.max(0.02, Math.min(0.95, ry / vh));
                }
                var colHex = '#F59E0B';
                if (a.color && a.color.length >= 3) {
                    colHex = '#' + [a.color[0], a.color[1], a.color[2]].map(function (v) {
                        var n = v <= 1 ? Math.round(v * 255) : Math.round(v);
                        return Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
                    }).join('');
                }
                var author = (a.titleObj && a.titleObj.str) || a.title || 'Autor PDF';
                out.push({
                    x: nx,
                    y: ny,
                    author: author,
                    date: a.modificationDate ? String(a.modificationDate).slice(2, 10) : '',
                    contents: txt,
                    subtype: sub || 'Text',
                    color: colHex,
                    replies: []
                });
            });
            return out;
        }).catch(function () { return []; });
    }

    /* ── Extraer bounding boxes de imágenes incrustadas en la página PDF ── */
    function extractPdfImages(page, vp) {
        if (typeof page.getOperatorList !== 'function' || !pdfjsLib.OPS || !pdfjsLib.Util) return Promise.resolve([]);
        return page.getOperatorList().then(function (opList) {
            var imgs = [];
            var vw = vp.width || 1, vh = vp.height || 1;
            var stack = [];
            var ctm = [1, 0, 0, 1, 0, 0];
            var OPS = pdfjsLib.OPS;
            var fnArr = opList.fnArray || [];
            var argsArr = opList.argsArray || [];
            for (var i = 0; i < fnArr.length; i++) {
                var fn = fnArr[i];
                if (fn === OPS.save) {
                    stack.push(ctm.slice());
                } else if (fn === OPS.restore) {
                    if (stack.length) ctm = stack.pop();
                } else if (fn === OPS.transform) {
                    ctm = pdfjsLib.Util.transform(ctm, argsArr[i]);
                } else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintJpegXObject) {
                    var m = pdfjsLib.Util.transform(vp.transform, ctm);
                    var p0 = [m[4], m[5]];
                    var p1 = [m[0] + m[4], m[1] + m[5]];
                    var p2 = [m[2] + m[4], m[3] + m[5]];
                    var p3 = [m[0] + m[2] + m[4], m[1] + m[3] + m[5]];
                    var xs = [p0[0], p1[0], p2[0], p3[0]];
                    var ys = [p0[1], p1[1], p2[1], p3[1]];
                    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
                    var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
                    var nw = (maxX - minX) / vw;
                    var nh = (maxY - minY) / vh;
                    if (nw >= 0.04 && nh >= 0.03 && nw <= 1.02 && nh <= 1.02) {
                        imgs.push({
                            x: Math.max(0, Math.min(1, minX / vw)),
                            y: Math.max(0, Math.min(1, minY / vh)),
                            w: Math.min(1, nw),
                            h: Math.min(1, nh),
                            name: (argsArr[i] && typeof argsArr[i][0] === 'string') ? argsArr[i][0] : ('Imagen #' + (imgs.length + 1))
                        });
                    }
                }
            }
            return imgs;
        }).catch(function () { return []; });
    }

    function renderPdfPage(pdf, num, docId) {
        return pdf.getPage(num).then(function (page) {
            var vp = page.getViewport({ scale: RENDER_SCALE });
            var c = document.createElement('canvas');
            c.width = Math.max(1, Math.floor(vp.width));
            c.height = Math.max(1, Math.floor(vp.height));
            var ctx = c.getContext('2d');
            ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height);
            ctx.imageSmoothingEnabled = true;
            if (ctx.imageSmoothingQuality !== undefined) ctx.imageSmoothingQuality = 'high';
            return page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () {
                var url = c.toDataURL('image/jpeg', DEFAULT_JPEG_QUALITY);
                var w = c.width, h = c.height;
                releaseCanvas(c);
                return Promise.all([
                    extractTextBlocks(page, vp),
                    extractPdfAnnotations(page, vp),
                    extractPdfImages(page, vp)
                ]).then(function (extra) {
                    if (typeof page.cleanup === 'function') page.cleanup();
                    return {
                        dataUrl: url,
                        baseDataUrl: url,
                        width: w,
                        height: h,
                        rotation: 0,
                        layers: [],
                        textBlocks: extra[0],
                        annotations: extra[1],
                        pdfImages: extra[2],
                        sourceDocId: docId || null,
                        sourcePageIndex: num - 1,
                        architectItems: null,
                        architectModified: false,
                        rasterDirty: false
                    };
                });
            });
        });
    }

    /* ── Turbo Híbrido: Motor Nativo Android PdfRenderer (C++ PDFium) + Metadatos ligeros ── */
    function canUseNativePdfRenderer() {
        return !!(window.EEnigmaBridge &&
            typeof window.EEnigmaBridge.nativePdfBeginUpload === 'function' &&
            typeof window.EEnigmaBridge.nativePdfFinishUpload === 'function');
    }

    function openNativePdfSession(bytesCopy, incomingId) {
        if (!canUseNativePdfRenderer()) return null;
        try {
            if (incomingId && typeof window.EEnigmaBridge.nativePdfOpenIncoming === 'function') {
                var rInc = JSON.parse(window.EEnigmaBridge.nativePdfOpenIncoming(String(incomingId)));
                if (rInc && rInc.ok && rInc.sessionId && rInc.numPages > 0) {
                    return { sessionId: rInc.sessionId, numPages: rInc.numPages };
                }
            }
            var sid = 'np_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
            if (!window.EEnigmaBridge.nativePdfBeginUpload(sid)) return null;
            // Subida en bloques de 384 KB para mantener bajo consumo de RAM
            var CHUNK = 393216;
            for (var off = 0; off < bytesCopy.length; off += CHUNK) {
                var slice = bytesCopy.subarray(off, Math.min(bytesCopy.length, off + CHUNK));
                if (!window.EEnigmaBridge.nativePdfAppendChunk(sid, bytesToBase64(slice))) {
                    window.EEnigmaBridge.nativePdfClose(sid);
                    return null;
                }
            }
            var rFin = JSON.parse(window.EEnigmaBridge.nativePdfFinishUpload(sid));
            if (rFin && rFin.ok && rFin.sessionId && rFin.numPages > 0) {
                return { sessionId: rFin.sessionId, numPages: rFin.numPages };
            }
        } catch (e) {
            console.warn('[NativePDF] Fallback a pdf.js:', e && e.message ? e.message : e);
        }
        return null;
    }

    function fetchNativePdfPage(sessionId, pageIdx) {
        var q = Math.round(DEFAULT_JPEG_QUALITY * 100);
        var url = '/native-pdf/' + encodeURIComponent(sessionId) + '/' + pageIdx + '?scale=' + RENDER_SCALE + '&q=' + q;
        return fetch(url).then(function (resp) {
            if (!resp.ok) throw new Error('NativePDF HTTP ' + resp.status);
            var w = parseInt(resp.headers.get('X-Page-Width'), 10) || 0;
            var h = parseInt(resp.headers.get('X-Page-Height'), 10) || 0;
            return resp.blob().then(function (blob) {
                return new Promise(function (resolve, reject) {
                    var fr = new FileReader();
                    fr.onload = function () {
                        var dataUrl = String(fr.result || '');
                        if (w > 0 && h > 0) {
                            resolve({ dataUrl: dataUrl, width: w, height: h });
                        } else {
                            loadImage(dataUrl).then(function (im) {
                                resolve({ dataUrl: dataUrl, width: im.naturalWidth || 1200, height: im.naturalHeight || 1600 });
                            }).catch(function () {
                                resolve({ dataUrl: dataUrl, width: 1200, height: 1600 });
                            });
                        }
                    };
                    fr.onerror = reject;
                    fr.readAsDataURL(blob);
                });
            });
        });
    }

    function extractLightPageMeta(pdf, num) {
        if (!pdf) return Promise.resolve([[], [], []]);
        return pdf.getPage(num).then(function (page) {
            var vp = page.getViewport({ scale: RENDER_SCALE });
            return Promise.all([
                extractTextBlocks(page, vp),
                extractPdfAnnotations(page, vp),
                extractPdfImages(page, vp)
            ]).then(function (extra) {
                if (typeof page.cleanup === 'function') page.cleanup();
                return extra;
            });
        }).catch(function () { return [[], [], []]; });
    }

    function readPdfBufferNative(bytesCopy, docId, label, onProg, nativeSess) {
        var total = nativeSess.numPages;
        var sid = nativeSess.sessionId;
        var results = new Array(total);
        var doneCount = 0;

        // Abrimos pdf.js en paralelo SOLO para extraer texto/anotaciones/imágenes sin dibujar canvas
        var metaPdfPromise = pdfjsLib.getDocument({ data: bytesCopy.slice(0) }).promise.catch(function () { return null; });

        return metaPdfPromise.then(function (metaPdf) {
            var nextIndex = 0;
            var concurrency = Math.min(3, total);

            function worker() {
                if (nextIndex >= total) return Promise.resolve();
                var idx = nextIndex++;
                return Promise.all([
                    fetchNativePdfPage(sid, idx),
                    extractLightPageMeta(metaPdf, idx + 1)
                ]).then(function (pair) {
                    var imgRes = pair[0];
                    var extra = pair[1];
                    results[idx] = {
                        dataUrl: imgRes.dataUrl,
                        baseDataUrl: imgRes.dataUrl,
                        width: imgRes.width,
                        height: imgRes.height,
                        rotation: 0,
                        layers: [],
                        textBlocks: extra[0],
                        annotations: extra[1],
                        pdfImages: extra[2],
                        sourceDocId: docId || null,
                        sourcePageIndex: idx,
                        architectItems: null,
                        architectModified: false,
                        rasterDirty: false
                    };
                    doneCount++;
                    if (onProg) onProg(doneCount, total, label);
                    return yieldFrame();
                }).then(worker);
            }

            var workers = [];
            for (var w = 0; w < concurrency; w++) workers.push(worker());

            return Promise.all(workers).then(function () {
                if (metaPdf) metaPdf.destroy().catch(function () {});
                try { window.EEnigmaBridge.nativePdfClose(sid); } catch (e) {}
                return results.filter(Boolean);
            }, function (err) {
                if (metaPdf) metaPdf.destroy().catch(function () {});
                try { window.EEnigmaBridge.nativePdfClose(sid); } catch (e) {}
                throw err;
            });
        });
    }

    function readPdfBuffer(buf, name, label, onProg, incomingId) {
        if (!buf || buf.byteLength === 0) return Promise.reject(new Error('Archivo vacío.'));
        var bytesCopy = new Uint8Array(buf.slice ? buf.slice(0) : buf);

        var gateP = (window.EEnigmaPdfShield && typeof window.EEnigmaPdfShield.runPreImportGate === 'function')
            ? window.EEnigmaPdfShield.runPreImportGate(bytesCopy, name || 'Documento.pdf')
            : Promise.resolve({ action: 'allow', report: null });

        return gateP.then(function (gateRes) {
            if (!gateRes || gateRes.action === 'block') {
                var cancelErr = new Error('Importación cancelada por Escudo Forense');
                cancelErr.cancelledBySecurity = true;
                throw cancelErr;
            }
            var safeMode = gateRes.action === 'safe';
            var docId = 'doc_' + (sourceDocSeq++);
            sourceDocs[docId] = bytesCopy;

            function postProcessPages(loadedPages) {
                if (!safeMode || !loadedPages) return loadedPages;
                return loadedPages.map(function (p) {
                    return Object.assign({}, p, {
                        _forceRaster: true,
                        annotations: [],
                        _safeModeImported: true
                    });
                });
            }

            // Intentar ruta ultra-rápida con motor nativo Android PdfRenderer (C++ PDFium)
            var nativeSess = openNativePdfSession(bytesCopy, incomingId);
            if (nativeSess) {
                return readPdfBufferNative(bytesCopy, docId, label, onProg, nativeSess).then(postProcessPages).catch(function (nativeErr) {
                    console.warn('[NativePDF] Error en render nativo, usando pdf.js:', nativeErr);
                    return readPdfBufferFallback(bytesCopy, docId, label, onProg).then(postProcessPages);
                });
            }
            return readPdfBufferFallback(bytesCopy, docId, label, onProg).then(postProcessPages);
        });
    }

    function readPdfBufferFallback(bytesCopy, docId, label, onProg) {
        return pdfjsLib.getDocument({ data: bytesCopy.slice(0) }).promise.then(function (pdf) {
            var total = pdf.numPages;
            if (total === 0) { pdf.destroy().catch(function () {}); delete sourceDocs[docId]; throw new Error('PDF sin páginas.'); }
            var loaded = [], idx = 0;
            function step() {
                if (idx >= total) { pdf.destroy().catch(function () {}); return loaded; }
                idx++;
                return renderPdfPage(pdf, idx, docId).then(function (d) {
                    loaded.push(d);
                    if (onProg) onProg(idx, total, label);
                    return yieldFrame();
                }).then(step).catch(function () { return step(); });
            }
            return step();
        }).catch(function (err) {
            delete sourceDocs[docId];
            throw new Error('PDF inválido o protegido: ' + err.message);
        });
    }

    function readPdfPages(file, label, onProg) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onerror = function () { reject(new Error('Error al leer "' + file.name + '".')); };
            reader.onload = function (evt) {
                readPdfBuffer(evt.target.result, file.name, label, onProg).then(resolve).catch(reject);
            };
            reader.readAsArrayBuffer(file);
        });
    }

    function handlePdfUpload(e) {
        var file = e.target.files && e.target.files[0];
        pdfInput.value = '';
        if (!file || !libsReady()) return;
        showProgress('Cargando PDF...');
        readPdfPages(file, 'Renderizando', function (d, t, l) {
            updateProgress(8 + (d / t) * 88, l + ' página ' + d + ' de ' + t + '...');
        }).then(function (loaded) {
            sourceFilename = stripExt(file.name);
            pages = loaded;
            selectedPages = {}; history = []; historyIndex = -1; currentPageVisible = 0;
            saveState(); refreshAllViews();
            updateProgress(100, '¡Completado!');
            setTimeout(function () {
                hideProgress();
                updateStatus('✅ ' + sourceFilename + '.pdf · ' + pages.length + ' págs. · ~' + formatBytes(estimateSize()));
                showToast('PDF cargado: ' + pages.length + ' páginas', 'success');
                playSound('success');
            }, 220);
        }).catch(function (err) {
            hideProgress();
            if (err && err.cancelledBySecurity) { showToast('🛡️ Importación bloqueada por seguridad', 'info'); return; }
            showError(err.message);
        });
    }

    function handlePdfAppend(e) {
        var files = e.target.files ? Array.prototype.slice.call(e.target.files) : [];
        appendInput.value = '';
        if (files.length === 0 || !libsReady()) return;
        showProgress('Combinando ' + files.length + ' PDF(s)...');
        var allLoaded = [], fIdx = 0;
        function nextFile() {
            if (fIdx >= files.length) {
                if (pages.length === 0 && files[0]) sourceFilename = stripExt(files[0].name);
                pages = pages.concat(allLoaded);
                saveState(); refreshAllViews();
                updateProgress(100, '¡Completado!');
                setTimeout(function () {
                    hideProgress();
                    updateStatus('✅ +' + allLoaded.length + ' págs. · Total: ' + pages.length);
                    showToast(files.length + ' PDF(s) combinados (+' + allLoaded.length + ')', 'success');
                    playSound('success');
                }, 220);
                return;
            }
            var file = files[fIdx];
            readPdfPages(file, 'Archivo ' + (fIdx + 1) + '/' + files.length, function (d, t, l) {
                var base = (fIdx / files.length) * 92;
                var part = (d / t) * (92 / files.length);
                updateProgress(base + part, l + ' · pág. ' + d + '/' + t);
            }).then(function (loaded) {
                allLoaded = allLoaded.concat(loaded);
                fIdx++;
                return nextFile();
            }).catch(function (err) {
                if (err && err.cancelledBySecurity) {
                    showToast('🛡️ Bloqueado por seguridad: ' + file.name, 'info');
                } else {
                    showToast('Omitido: ' + file.name, 'error');
                    console.warn(err);
                }
                fIdx++;
                nextFile();
            });
        }
        nextFile();
    }

    function insertPdfAfterIndex(file, targetIdx) {
        if (!file || !libsReady() || targetIdx < 0 || targetIdx >= pages.length) return;
        showProgress('Insertando PDF después de pág. ' + (targetIdx + 1) + '...');
        readPdfPages(file, 'Procesando', function (d, t, l) {
            updateProgress(8 + (d / t) * 86, l + ' pág. ' + d + '/' + t);
        }).then(function (loaded) {
            Array.prototype.splice.apply(pages, [targetIdx + 1, 0].concat(loaded));
            selectedPages = {};
            saveState(); refreshAllViews();
            updateProgress(100, '¡Completado!');
            setTimeout(function () {
                hideProgress();
                showToast(loaded.length + ' páginas insertadas', 'success');
                playSound('success');
            }, 220);
        }).catch(function (err) {
            hideProgress();
            if (err && err.cancelledBySecurity) { showToast('🛡️ Inserción bloqueada por seguridad', 'info'); return; }
            showError('Error al insertar: ' + err.message);
        });
    }
    function handlePdfInsert(e) {
        var f = e.target.files && e.target.files[0], t = insertTargetIndex;
        insertInput.value = ''; insertTargetIndex = -1;
        insertPdfAfterIndex(f, t);
    }
    function handleNavPdfInsert(e) {
        var f = e.target.files && e.target.files[0], t = navInsertTargetIndex;
        navInsertInput.value = ''; navInsertTargetIndex = -1;
        insertPdfAfterIndex(f, t);
    }

    /* Imágenes a PDF con opciones profesionales de hoja */
    function handleImagesToPdf(e) {
        var files = e.target.files ? Array.prototype.slice.call(e.target.files) : [];
        imagesInput.value = '';
        if (files.length === 0) return;
        pendingImageFiles = files;
        var html =
            '<p>Se importarán <strong>' + files.length + ' imagen(es)</strong>.</p>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="imgPageSize">Tamaño de hoja:</label>' +
            '<select id="imgPageSize">' +
            '<option value="fit" selected>Ajustar a la imagen</option>' +
            '<option value="letter">Carta (8.5×11")</option>' +
            '<option value="a4">A4 (210×297 mm)</option>' +
            '</select></div>' +
            '<div class="form-group"><label for="imgOrientation">Orientación:</label>' +
            '<select id="imgOrientation">' +
            '<option value="auto" selected>Automática</option>' +
            '<option value="portrait">Vertical</option>' +
            '<option value="landscape">Horizontal</option>' +
            '</select></div></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="imgMargin">Margen (px):</label><input type="number" id="imgMargin" value="24" min="0" max="150"></div>' +
            '<div class="form-group"><label for="imgQuality">Calidad:</label>' +
            '<select id="imgQuality"><option value="high" selected>Alta (94%)</option><option value="medium">Media (78%)</option><option value="low">Baja (55%)</option></select></div></div>';
        openToolModal('🖼️ Imágenes a PDF', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: function () { pendingImageFiles = []; closeToolModal(); } },
            { label: 'Importar', class: 'btn-primary', action: 'go', handler: executeImagesImport }
        ]);
    }

    function executeImagesImport() {
        var files = pendingImageFiles.slice();
        pendingImageFiles = [];
        var pageSize = el('imgPageSize').value;
        var orient = el('imgOrientation').value;
        var margin = Math.max(0, parseInt(el('imgMargin').value, 10) || 0);
        var qKey = el('imgQuality').value;
        var jpegQ = (QUALITY_LEVELS[qKey] || QUALITY_LEVELS.high).jpeg;
        closeToolModal();
        showProgress('Procesando ' + files.length + ' imagen(es)...');

        var out = [], i = 0;
        function next() {
            if (i >= files.length) {
                if (out.length === 0) { hideProgress(); showError('No se pudo importar ninguna imagen.'); return; }
                pages = pages.concat(out);
                saveState(); refreshAllViews();
                updateProgress(100, '¡Completado!');
                setTimeout(function () {
                    hideProgress();
                    updateStatus('✅ ' + out.length + ' imagen(es) agregada(s) · Total: ' + pages.length);
                    showToast('Imágenes importadas', 'success');
                    playSound('success');
                }, 220);
                return;
            }
            var reader = new FileReader();
            reader.onerror = function () { i++; next(); };
            reader.onload = function (evt) {
                loadImage(evt.target.result).then(function (img) {
                    var c = document.createElement('canvas');
                    var cw, ch;
                    if (pageSize === 'fit') {
                        cw = img.width; ch = img.height;
                        c.width = cw; c.height = ch;
                        var ctx0 = c.getContext('2d');
                        ctx0.fillStyle = '#FFFFFF'; ctx0.fillRect(0, 0, cw, ch);
                        ctx0.drawImage(img, 0, 0);
                    } else {
                        var ps = PAGE_SIZES[pageSize];
                        var land = orient === 'landscape' || (orient === 'auto' && img.width > img.height);
                        cw = land ? ps.pxH : ps.pxW;
                        ch = land ? ps.pxW : ps.pxH;
                        c.width = cw; c.height = ch;
                        var ctx1 = c.getContext('2d');
                        ctx1.fillStyle = '#FFFFFF'; ctx1.fillRect(0, 0, cw, ch);
                        var availW = Math.max(10, cw - margin * 2);
                        var availH = Math.max(10, ch - margin * 2);
                        var scale = Math.min(availW / img.width, availH / img.height);
                        var dw = img.width * scale, dh = img.height * scale;
                        ctx1.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
                    }
                    out.push({ dataUrl: c.toDataURL('image/jpeg', jpegQ), width: cw, height: ch, rotation: 0 });
                    releaseCanvas(c);
                    i++;
                    updateProgress((i / files.length) * 92, 'Imagen ' + i + ' de ' + files.length + '...');
                    return yieldFrame();
                }).then(next).catch(function () { i++; next(); });
            };
            reader.readAsDataURL(files[i]);
        }
        next();
    }

    /* Nueva herramienta: Página en Blanco */
    function openBlankPageTool() {
        var html =
            '<div class="form-row">' +
            '<div class="form-group"><label for="bpSize">Tamaño:</label>' +
            '<select id="bpSize"><option value="letter" selected>Carta (8.5×11")</option><option value="a4">A4 (210×297 mm)</option></select></div>' +
            '<div class="form-group"><label for="bpOrient">Orientación:</label>' +
            '<select id="bpOrient"><option value="portrait" selected>Vertical</option><option value="landscape">Horizontal</option></select></div></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="bpPattern">Diseño:</label>' +
            '<select id="bpPattern"><option value="blank" selected>Lisa (blanca)</option><option value="lined">Rayada (notas)</option><option value="grid">Cuadrícula</option></select></div>' +
            '<div class="form-group"><label for="bpPos">Posición:</label>' +
            '<select id="bpPos"><option value="end" selected>Al final</option><option value="start">Al principio</option><option value="after">Después de pág. actual</option></select></div></div>' +
            '<div class="form-group"><label for="bpColor">Color de fondo:</label><input type="color" id="bpColor" value="#ffffff"></div>';
        openToolModal('➕ Insertar Página en Blanco', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Insertar', class: 'btn-primary', action: 'add', handler: applyBlankPage }
        ]);
    }

    function applyBlankPage() {
        var ps = PAGE_SIZES[el('bpSize').value] || PAGE_SIZES.letter;
        var land = el('bpOrient').value === 'landscape';
        var pattern = el('bpPattern').value;
        var pos = el('bpPos').value;
        var bg = el('bpColor').value || '#ffffff';
        closeToolModal();

        var w = land ? ps.pxH : ps.pxW;
        var h = land ? ps.pxW : ps.pxH;
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        var ctx = c.getContext('2d');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

        if (pattern === 'lined') {
            ctx.strokeStyle = 'rgba(100,116,139,0.32)';
            ctx.lineWidth = 2;
            for (var y = 100; y < h - 70; y += 52) {
                ctx.beginPath(); ctx.moveTo(70, y); ctx.lineTo(w - 70, y); ctx.stroke();
            }
        } else if (pattern === 'grid') {
            ctx.strokeStyle = 'rgba(100,116,139,0.24)';
            ctx.lineWidth = 1.5;
            for (var gx = 60; gx < w - 40; gx += 44) {
                ctx.beginPath(); ctx.moveTo(gx, 60); ctx.lineTo(gx, h - 60); ctx.stroke();
            }
            for (var gy = 60; gy < h - 40; gy += 44) {
                ctx.beginPath(); ctx.moveTo(60, gy); ctx.lineTo(w - 60, gy); ctx.stroke();
            }
        }

        var pageObj = { dataUrl: c.toDataURL('image/jpeg', 0.9), width: w, height: h, rotation: 0 };
        releaseCanvas(c);

        if (pos === 'start') pages.unshift(pageObj);
        else if (pos === 'after' && pages.length > 0) pages.splice(Math.min(pages.length, currentPageVisible + 1), 0, pageObj);
        else pages.push(pageObj);

        saveState(); refreshAllViews();
        showToast('Página en blanco agregada', 'success');
        playSound('success');
    }

    /* Nueva herramienta: Info del Documento */
    function openDocInfoTool() {
        var portrait = 0, landscape = 0;
        pages.forEach(function (p) { if (isLandscape(p)) landscape++; else portrait++; });
        var first = pages[0];
        var dimText = first ? (first.width + ' × ' + first.height + ' px') : '—';
        var html =
            '<div class="info-grid">' +
            '<div class="info-stat"><small>Archivo base</small><strong>' + escapeHtml(sourceFilename) + '.pdf</strong></div>' +
            '<div class="info-stat"><small>Total de páginas</small><strong>' + pages.length + '</strong></div>' +
            '<div class="info-stat"><small>Orientación</small><strong>' + portrait + ' Vert. · ' + landscape + ' Horiz.</strong></div>' +
            '<div class="info-stat"><small>Peso en memoria</small><strong>~' + escapeHtml(formatBytes(estimateSize())) + '</strong></div>' +
            '<div class="info-stat"><small>Dimensión pág. 1</small><strong>' + dimText + '</strong></div>' +
            '<div class="info-stat"><small>Pasos en historial</small><strong>' + history.length + ' / ' + MAX_HISTORY + '</strong></div>' +
            '</div>' +
            '<p style="font-size:0.82em;color:var(--text-muted);">El procesamiento ocurre íntegramente en tu dispositivo. Al guardar con calidad Alta u Optimizada, el PDF final suele pesar mucho menos que la memoria de trabajo.</p>';
        openToolModal('ℹ️ Información del Documento', html, [
            { label: 'Cerrar', class: 'btn-primary', action: 'ok', handler: closeToolModal }
        ]);
    }

    /* ── Renderizado de Grid (TARJETAS LIMPIAS Y UNIFORMES) ── */
    function makeIconBtn(cls, svg, label, onClick) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'page-btn ' + cls;
        b.setAttribute('aria-label', label);
        b.innerHTML = svg;
        b.addEventListener('click', function (e) { e.stopPropagation(); onClick(); });
        return b;
    }

    function renderPages() {
        if (pageObserver) { pageObserver.disconnect(); pageObserver = null; }
        if (pages.length === 0) {
            pagesContainer.innerHTML =
                '<div class="empty-state">' +
                '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">' +
                '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />' +
                '</svg>' +
                '<h3>No hay PDF cargado</h3>' +
                '<p>Todo se procesa en tu dispositivo, sin subir archivos a la nube.</p>' +
                '<div class="empty-actions empty-grid-pro">' +
                '<button type="button" class="empty-pro-card primary" id="emptyLoadPdfBtn"><span class="epc-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg></span><strong>Cargar PDF</strong><small>Abrir documento local</small></button>' +
                '<button type="button" class="empty-pro-card accent" id="emptyScanDocBtn"><span class="epc-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg></span><strong>Escanear Hoja</strong><small>Cámara · 4 esquinas · OCR</small></button>' +
                '<button type="button" class="empty-pro-card" id="emptyImagesBtn"><span class="epc-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg></span><strong>Imágenes a PDF</strong><small>Convertir fotos a hojas</small></button>' +
                '<button type="button" class="empty-pro-card" id="emptyBlankBtn"><span class="epc-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg></span><strong>Página en Blanco</strong><small>Lisa, rayada o cuadrícula</small></button>' +
                '<button type="button" class="empty-pro-card wide diagram" id="emptyDiagramBtn"><span class="epc-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="5" rx="1.5"/><rect x="2" y="16" width="6" height="5" rx="1.5"/><rect x="16" y="16" width="6" height="5" rx="1.5"/><path d="M12 7v4"/><path d="M5 16v-3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/></svg></span><span class="epc-wide-text"><strong>Mapa Mental / Diagrama</strong><small>Flujos, esquemas, plantillas y generador desde texto</small></span></button>' +
                '<button type="button" class="empty-pro-card wide forensics" id="emptyForensicsBtn"><span class="epc-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><circle cx="12" cy="11" r="2.6"/><path d="M14 13l2.2 2.2"/></svg></span><span class="epc-wide-text"><strong>PhoEEnix Forense</strong><small>Rayos X, cifrado AES-256, códigos ocultos, reconstrucción y QR</small></span></button>' +
                '</div></div>';
            bindEmptyButtons();
            return;
        }

        var frag = document.createDocumentFragment();
        pages.forEach(function (page, index) {
            var card = document.createElement('div');
            card.className = 'page-card' + (selectedPages[index] ? ' selected' : '');
            card.dataset.index = String(index);

            var imgWrapper = document.createElement('div');
            imgWrapper.className = 'page-image-wrapper';

            var checkbox = document.createElement('div');
            checkbox.className = 'page-checkbox' + (selectedPages[index] ? ' checked' : '');
            checkbox.setAttribute('role', 'checkbox');
            checkbox.setAttribute('aria-checked', selectedPages[index] ? 'true' : 'false');
            checkbox.setAttribute('aria-label', 'Seleccionar página ' + (index + 1));
            checkbox.textContent = selectedPages[index] ? '✓' : '';
            checkbox.addEventListener('click', function (e) {
                e.stopPropagation();
                togglePageSelection(index);
            });

            var orientBadge = document.createElement('span');
            orientBadge.className = 'page-orient-badge';
            orientBadge.textContent = isLandscape(page) ? 'H' : 'V';

            var img = document.createElement('img');
            img.src = page.dataUrl;
            img.className = 'page-image';
            img.alt = 'Página ' + (index + 1);
            img.loading = 'lazy';
            img.decoding = 'async';
            img.draggable = false;

            imgWrapper.appendChild(checkbox);
            imgWrapper.appendChild(orientBadge);
            if (page.annotations && page.annotations.length > 0) {
                var cBadge = document.createElement('span');
                cBadge.className = 'page-comment-badge';
                cBadge.textContent = '💬 ' + page.annotations.length;
                imgWrapper.appendChild(cBadge);
            }
            imgWrapper.appendChild(img);
            imgWrapper.addEventListener('click', function () {
                if (!isDragging) openViewer(index);
            });

            var footer = document.createElement('div');
            footer.className = 'page-footer';

            var info = document.createElement('div');
            info.className = 'page-info';
            info.innerHTML = '<span>Pág. ' + (index + 1) + '</span><span class="page-info-meta">de ' + pages.length + '</span>';

            var actions = document.createElement('div');
            actions.className = 'page-actions';
            actions.appendChild(makeIconBtn('view', SVG_ICONS.view, 'Ver página ' + (index + 1), function () { openViewer(index); }));
            actions.appendChild(makeIconBtn('view', SVG_ICONS.studio, 'Modo Studio pág. ' + (index + 1), function () {
                openLazyModule('studio', function () { window.EEnigmaStudio.open(index, { mode: 'select' }); });
            }));
            actions.appendChild(makeIconBtn('view', SVG_ICONS.arch, 'Modo Arquitecto pág. ' + (index + 1), function () {
                openLazyModule('architect', function () { window.EEnigmaArchitect.open(index); });
            }));
            actions.appendChild(makeIconBtn('rotate', SVG_ICONS.rotate, 'Rotar página ' + (index + 1), function () { rotatePage(index, 90); }));
            actions.appendChild(makeIconBtn('insert', SVG_ICONS.insert, 'Insertar PDF después de página ' + (index + 1), function () {
                insertTargetIndex = index; insertInput.click();
            }));
            actions.appendChild(makeIconBtn('delete', SVG_ICONS.del, 'Eliminar página ' + (index + 1), function () { deletePage(index); }));

            footer.appendChild(info);
            footer.appendChild(actions);

            card.appendChild(imgWrapper);
            card.appendChild(footer);
            setupDragAndDrop(card, index);
            frag.appendChild(card);
        });

        pagesContainer.innerHTML = '';
        pagesContainer.appendChild(frag);
        setupPageObserver();
    }

    function bindEmptyButtons() {
        var b1 = el('emptyLoadPdfBtn'), b2 = el('emptyImagesBtn'), b3 = el('emptyBlankBtn'), b4 = el('emptyScanDocBtn'), b5 = el('emptyDiagramBtn'), b6 = el('emptyForensicsBtn');
        if (b1) b1.addEventListener('click', function () { pdfInput.click(); vibrate(16); });
        if (b2) b2.addEventListener('click', function () { imagesInput.click(); vibrate(16); });
        if (b3) b3.addEventListener('click', function () { openBlankPageTool(); vibrate(16); });
        if (b4) b4.addEventListener('click', function () {
            openLazyModule('scanner', function () { window.EEnigmaScanner.open(); });
            vibrate(16);
        });
        if (b5) b5.addEventListener('click', function () {
            openLazyModule('diagram', function () { window.EEnigmaDiagram.open(); });
            vibrate(16);
        });
        if (b6) b6.addEventListener('click', function () {
            openLazyModule('forensics', function () { window.EEnigmaForensics.open(); });
            vibrate(16);
        });
    }

    /* ── Drag & Drop ── */
    function setupDragAndDrop(card, index) {
        var startX = 0, startY = 0, lpTimer = null;
        card.addEventListener('mousedown', function (e) {
            if (e.target.closest('.page-btn') || e.target.closest('.page-checkbox')) return;
            if (e.button !== 0) return;
            startX = e.clientX; startY = e.clientY;
            var onMove = function (ev) {
                if (!isDragging && (Math.abs(ev.clientX - startX) > 10 || Math.abs(ev.clientY - startY) > 10)) startDragMulti(ev.clientX, ev.clientY, index);
                if (isDragging) moveDragMulti(ev.clientX, ev.clientY);
            };
            var onUp = function (ev) {
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
                if (isDragging) endDragMulti(ev.clientX, ev.clientY);
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        });

        card.addEventListener('touchstart', function (e) {
            if (e.target.closest('.page-btn') || e.target.closest('.page-checkbox')) return;
            var t = e.touches[0];
            startX = t.clientX; startY = t.clientY;
            lpTimer = setTimeout(function () { startDragMulti(t.clientX, t.clientY, index); vibrate(34); }, 260);
        }, { passive: true });

        card.addEventListener('touchmove', function (e) {
            var t = e.touches[0];
            if (!isDragging && lpTimer && (Math.abs(t.clientX - startX) > 10 || Math.abs(t.clientY - startY) > 10)) {
                clearTimeout(lpTimer); lpTimer = null;
            }
            if (isDragging) { e.preventDefault(); moveDragMulti(t.clientX, t.clientY); }
        }, { passive: false });

        card.addEventListener('touchend', function (e) {
            if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
            if (isDragging) endDragMulti(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
        });
        card.addEventListener('touchcancel', function () {
            if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
            if (isDragging) cancelDragMulti();
        });
    }

    function startDragMulti(x, y, srcIdx) {
        isDragging = true;
        draggedIndexes = selectedPages[srcIdx] ? getSelectedIndexes() : [srcIdx];
        var cards = pagesContainer.querySelectorAll('.page-card');
        draggedIndexes.forEach(function (idx) { if (cards[idx]) cards[idx].classList.add('dragging'); });
        if (dragGhost) dragGhost.remove();
        dragGhost = document.createElement('div');
        dragGhost.className = 'drag-ghost';
        var img = document.createElement('img'); img.src = pages[srcIdx].dataUrl;
        dragGhost.appendChild(img);
        if (draggedIndexes.length > 1) {
            var badge = document.createElement('div');
            badge.className = 'drag-ghost-count'; badge.textContent = String(draggedIndexes.length);
            dragGhost.appendChild(badge);
        }
        document.body.appendChild(dragGhost);
        dragGhost.style.left = (x - 65) + 'px'; dragGhost.style.top = (y - 88) + 'px';
    }
    function moveDragMulti(x, y) {
        if (!dragGhost) return;
        dragGhost.style.left = (x - 65) + 'px'; dragGhost.style.top = (y - 88) + 'px';
        dragGhost.style.display = 'none';
        var below = document.elementFromPoint(x, y);
        dragGhost.style.display = '';
        var card = below ? below.closest('.page-card') : null;
        pagesContainer.querySelectorAll('.page-card.drag-over').forEach(function (c) { if (c !== card) c.classList.remove('drag-over'); });
        if (card && draggedIndexes.indexOf(parseInt(card.dataset.index, 10)) === -1) card.classList.add('drag-over');
    }
    function endDragMulti(x, y) {
        if (!isDragging) return;
        isDragging = false;
        if (dragGhost) { dragGhost.remove(); dragGhost = null; }
        pagesContainer.querySelectorAll('.page-card.dragging').forEach(function (c) { c.classList.remove('dragging'); });
        var below = document.elementFromPoint(x, y);
        var card = below ? below.closest('.page-card') : null;
        if (card) {
            var tIdx = parseInt(card.dataset.index, 10);
            if (draggedIndexes.indexOf(tIdx) === -1) { movePagesToPosition(draggedIndexes, tIdx); vibrate([24, 16, 24]); playSound('success'); }
        }
        pagesContainer.querySelectorAll('.page-card.drag-over').forEach(function (c) { c.classList.remove('drag-over'); });
        draggedIndexes = [];
    }
    function cancelDragMulti() {
        isDragging = false;
        if (dragGhost) { dragGhost.remove(); dragGhost = null; }
        pagesContainer.querySelectorAll('.page-card.dragging, .page-card.drag-over').forEach(function (c) {
            c.classList.remove('dragging'); c.classList.remove('drag-over');
        });
        draggedIndexes = [];
    }
    function movePagesToPosition(indexes, targetIndex) {
        var moved = indexes.map(function (i) { return pages[i]; });
        indexes.slice().sort(function (a, b) { return b - a; }).forEach(function (i) { pages.splice(i, 1); });
        var before = indexes.filter(function (i) { return i < targetIndex; }).length;
        var insertAt = Math.max(0, Math.min(pages.length, targetIndex - before));
        Array.prototype.splice.apply(pages, [insertAt, 0].concat(moved));
        selectedPages = {};
        saveState(); refreshAllViews();
        showToast(indexes.length + ' pág(s). movida(s)', 'success');
    }

    function moveSinglePage(fromIdx, toIdx) {
        if (toIdx < 0 || toIdx >= pages.length || fromIdx === toIdx) return;
        var item = pages.splice(fromIdx, 1)[0];
        pages.splice(toIdx, 0, item);
        selectedPages = {};
        saveState(); refreshAllViews();
        vibrate(14);
    }

    function duplicateIndexes(indexes) {
        if (!indexes || indexes.length === 0) { showError('No hay páginas seleccionadas'); return; }
        var copies = indexes.slice().sort(function (a, b) { return b - a; });
        copies.forEach(function (idx) {
            var p = pages[idx];
            pages.splice(idx + 1, 0, { dataUrl: p.dataUrl, width: p.width, height: p.height, rotation: p.rotation || 0 });
        });
        selectedPages = {};
        saveState(); refreshAllViews();
        showToast(indexes.length + ' página(s) duplicada(s)', 'success');
        playSound('success');
    }

    function deletePage(index) {
        showModal('¿Eliminar la página ' + (index + 1) + '?', function () {
            pages.splice(index, 1);
            selectedPages = {};
            saveState(); refreshAllViews();
            updateStatus('✅ Página eliminada · Total: ' + pages.length);
            showToast('Página eliminada', 'success');
        });
    }
    function deleteSelectedPages() {
        var idxs = getSelectedIndexes();
        if (idxs.length === 0) { showError('No hay páginas seleccionadas'); return; }
        showModal('¿Eliminar ' + idxs.length + ' página(s) seleccionada(s)?', function () {
            idxs.slice().sort(function (a, b) { return b - a; }).forEach(function (i) { pages.splice(i, 1); });
            selectedPages = {};
            saveState(); refreshAllViews();
            showToast(idxs.length + ' páginas eliminadas', 'success');
        });
    }
    function performClearAll() {
        pages = [];
        sourceDocs = {};
        selectedPages = {};
        history = [];
        historyIndex = -1;
        currentPageVisible = 0;
        sourceFilename = 'EEnigmaPDF_Documento';
        clearSessionDb();
        refreshAllViews();
        updateStatus('✅ Espacio de trabajo limpio');
        showToast('Espacio de trabajo limpiado', 'info');
    }

    function clearAll() {
        if (pages.length === 0) return;
        var docName = (sourceFilename || 'EEnigmaPDF_Documento') + '.pdf';
        var pageLbl = pages.length + (pages.length === 1 ? ' página' : ' páginas');
        var icoDoc = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';
        var icoSave = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>';
        var icoTrash = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
        openToolModal(
            'Limpiar todo',
            '<div class="tm-file-pill">' +
                '<span class="tm-file-pill-ico" aria-hidden="true">' + icoDoc + '</span>' +
                '<span class="tm-file-pill-name">' + escapeHtml(docName) + ' · ' + escapeHtml(pageLbl) + '</span>' +
            '</div>' +
            '<p class="tm-file-desc">¿Deseas guardar todos tus cambios en el PDF antes de limpiar el espacio de trabajo?</p>',
            [
                { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
                { label: 'Limpiar sin guardar', icon: icoTrash, class: 'btn-danger', action: 'clear', handler: function () { closeToolModal(); performClearAll(); } },
                { label: 'Guardar PDF primero', icon: icoSave, class: 'btn-primary', action: 'save_first', handler: function () { closeToolModal(); openSaveOptions(); } }
            ]
        );
    }

    /* ── Motor de Exportación Híbrido (Vectorial + Comentarios /Annots + Imágenes) ── */
    function buildPdfBytes(pageList, meta, pageSizeMode, onStep) {
        var needsArch = pageList.some(function (p) {
            return (p.architectItems && p.architectModified) || (p.annotations && p.annotations.length);
        });
        var prereqs = [ensureModule('pdflib')];
        if (needsArch) prereqs.push(ensureModule('architect'));
        return Promise.all(prereqs).then(function () {
            return PDFLib.PDFDocument.create();
        }).then(function (pdfDoc) {
            pdfDoc.setCreator((meta && meta.creator) || 'EEnigmaPDF');
            pdfDoc.setProducer('EEnigmaPDF · Modo Arquitecto');
            if (meta) {
                if (meta.title) pdfDoc.setTitle(meta.title);
                if (meta.author) pdfDoc.setAuthor(meta.author);
                if (meta.subject) pdfDoc.setSubject(meta.subject);
                if (meta.keywords && meta.keywords.length) pdfDoc.setKeywords(meta.keywords);
                pdfDoc.setCreationDate(new Date());
                pdfDoc.setModificationDate(new Date());
            }

            var loadedSrcCache = {};
            function getSourcePdfDoc(docId) {
                if (!docId || !sourceDocs[docId]) return Promise.resolve(null);
                if (loadedSrcCache[docId]) return Promise.resolve(loadedSrcCache[docId]);
                return PDFLib.PDFDocument.load(sourceDocs[docId], { ignoreEncryption: true }).then(function (doc) {
                    loadedSrcCache[docId] = doc;
                    return doc;
                }).catch(function () { return null; });
            }

            var i = 0;
            function next() {
                if (i >= pageList.length) return pdfDoc.save({ useObjectStreams: true });
                var page = pageList[i];
                var onlyOriginalOrArchitect = (page.dataUrl === page.baseDataUrl) || (page.architectPreviewUrl && page.dataUrl === page.architectPreviewUrl);
                var canKeepVector = !!(
                    page.sourceDocId &&
                    sourceDocs[page.sourceDocId] &&
                    typeof page.sourcePageIndex === 'number' &&
                    page.sourcePageIndex >= 0 &&
                    onlyOriginalOrArchitect &&
                    !page.rasterDirty &&
                    !(page.layers && page.layers.length > 0) &&
                    !page._forceRaster &&
                    !pageSizeMode &&
                    (!page.rotation || page.rotation === 0)
                );

                var stepPromise;
                if (canKeepVector) {
                    stepPromise = getSourcePdfDoc(page.sourceDocId).then(function (srcDoc) {
                        if (!srcDoc || page.sourcePageIndex >= srcDoc.getPageCount()) {
                            return exportAsRasterPage(pdfDoc, page, pageSizeMode);
                        }
                        return pdfDoc.copyPages(srcDoc, [page.sourcePageIndex]).then(function (copied) {
                            var pdfPage = pdfDoc.addPage(copied[0]);
                            var vecP = (window.EEnigmaArchitect && page.architectItems && page.architectModified)
                                ? window.EEnigmaArchitect.applyVectorEditsToPdfPage(pdfDoc, pdfPage, page)
                                : Promise.resolve();
                            return vecP.then(function () {
                                if (window.EEnigmaArchitect && page.annotations && page.annotations.length) {
                                    window.EEnigmaArchitect.attachNativeCommentsToPdfPage(pdfDoc, pdfPage, page.annotations);
                                }
                            });
                        });
                    });
                } else {
                    stepPromise = exportAsRasterPage(pdfDoc, page, pageSizeMode);
                }

                return stepPromise.then(function () {
                    i++;
                    if (onStep) onStep(i, pageList.length);
                    return yieldFrame().then(next);
                });
            }

            function exportAsRasterPage(targetDoc, page, sizeMode) {
                return targetDoc.embedJpg(dataUrlToBytes(page.dataUrl)).then(function (image) {
                    var rot = page.rotation || 0;
                    var isRot = rot === 90 || rot === 270;
                    var iw = isRot ? image.height : image.width;
                    var ih = isRot ? image.width : image.height;
                    var outPage;
                    if (sizeMode && PAGE_SIZES[sizeMode]) {
                        var ps = PAGE_SIZES[sizeMode];
                        var land = iw > ih;
                        var pw = land ? ps.h : ps.w;
                        var ph = land ? ps.w : ps.h;
                        outPage = targetDoc.addPage([pw, ph]);
                        var s = Math.min((pw - 24) / iw, (ph - 24) / ih);
                        var dw = image.width * s, dh = image.height * s;
                        outPage.drawImage(image, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
                    } else {
                        outPage = targetDoc.addPage([iw, ih]);
                        outPage.drawImage(image, rot !== 0
                            ? { x: iw / 2, y: ih / 2, width: image.width, height: image.height, rotate: PDFLib.degrees(rot) }
                            : { x: 0, y: 0, width: image.width, height: image.height });
                    }
                    if (window.EEnigmaArchitect && page.annotations && page.annotations.length) {
                        window.EEnigmaArchitect.attachNativeCommentsToPdfPage(targetDoc, outPage, page.annotations);
                    }
                });
            }

            return next();
        });
    }

    function deliverBytes(bytes, filename, ext, mime) {
        var safeName = sanitizeFilename(filename, ext);
        if (window.EEnigmaBridge && typeof window.EEnigmaBridge.saveBase64Pdf === 'function') {
            window.EEnigmaBridge.saveBase64Pdf(bytesToBase64(bytes), safeName);
            return;
        }
        var blob = new Blob([bytes], { type: mime || 'application/pdf' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = safeName;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
    }

    function sharePdfBytes(bytes, filename) {
        var safeName = sanitizeFilename(filename, 'pdf');
        if (window.EEnigmaBridge && typeof window.EEnigmaBridge.shareBase64Pdf === 'function') {
            if (!window.EEnigmaBridge.shareBase64Pdf(bytesToBase64(bytes), safeName)) showError('No se pudo compartir.');
            return;
        }
        if (navigator.share && typeof File !== 'undefined') {
            navigator.share({ files: [new File([bytes], safeName, { type: 'application/pdf' })], title: safeName }).catch(function () {});
        } else deliverBytes(bytes, safeName, 'pdf', 'application/pdf');
    }

    function openSaveOptions() {
        var html =
            '<p>Peso estimado en memoria: <strong>' + escapeHtml(formatBytes(estimateSize())) + '</strong></p>' +
            '<div class="form-group"><label for="saveFilename">Nombre del archivo:</label>' +
            '<input type="text" id="saveFilename" value="' + escapeHtml(sourceFilename + '_editado') + '"></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="saveQuality">Calidad:</label>' +
            '<select id="saveQuality">' +
            '<option value="high" selected>🟢 Alta (recomendada)</option>' +
            '<option value="medium">🟡 Media (equilibrada)</option>' +
            '<option value="low">🔴 Baja (ligera)</option></select></div>' +
            '<div class="form-group"><label for="savePageSize">Tamaño de hoja:</label>' +
            '<select id="savePageSize">' +
            '<option value="" selected>Original</option>' +
            '<option value="letter">Estandarizar Carta</option>' +
            '<option value="a4">Estandarizar A4</option></select></div></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="saveMetaTitle">Título (opcional):</label><input type="text" id="saveMetaTitle" placeholder="Sin título"></div>' +
            '<div class="form-group"><label for="saveMetaAuthor">Autor (opcional):</label><input type="text" id="saveMetaAuthor" placeholder="Autor"></div></div>';
        var icoShare = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
        var icoSave = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>';
        openToolModal('💾 Guardar PDF', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Compartir', icon: icoShare, class: 'btn-info', action: 'share', handler: function () { executeExport(true); } },
            { label: 'Guardar', icon: icoSave, class: 'btn-success', action: 'save', handler: function () { executeExport(false); } }
        ]);
    }

    function executeExport(isShare) {
        if (!libsReady() || pages.length === 0) return;
        var level = QUALITY_LEVELS[el('saveQuality').value] || QUALITY_LEVELS.high;
        var rawName = el('saveFilename').value || sourceFilename;
        var sizeMode = el('savePageSize').value || '';
        var metaTitle = (el('saveMetaTitle').value || '').trim();
        var metaAuthor = (el('saveMetaAuthor').value || '').trim();
        var meta = (metaTitle || metaAuthor) ? { title: metaTitle, author: metaAuthor, creator: 'EEnigmaPDF' } : null;
        closeToolModal();

        showProgress('Optimizando y generando PDF...');
        var spyHud = (window.EEnigmaSpyScan && window.EEnigmaSpyScan.openOverlay)
            ? window.EEnigmaSpyScan.openOverlay({
                title: isShare ? 'EXPORT.RELAY // COMPILADOR PDF SEGURO' : 'EXPORT.COMPILER // ENSAMBLAJE BINARIO PDF',
                subtitle: 'PDF-LIB + VECTOR PRESERVE · 100% LOCAL',
                hexBadges: ['%PDF-1.7', 'XREF.BUILD', 'PAGS:' + pages.length, 'LOCAL.OK'],
                logs: [
                    '[01] PREPARANDO ' + pages.length + ' PÁGINA(S) PARA COMPILACIÓN BINARIA...',
                    '[02] ANALIZANDO CAPAS VECTORIALES Y FLUJOS DE IMAGEN...'
                ]
            })
            : null;
        var opt = [], i = 0;
        function next() {
            if (i >= pages.length) {
                updateProgress(45, 'Ensamblando PDF...');
                if (spyHud) spyHud.setProgress(50, '[03] ENSAMBLANDO TABLA XREF Y OBJETOS PDF...', 'hl');
                buildPdfBytes(opt, meta, sizeMode, function (d, t) {
                    var p = 45 + (d / t) * 48;
                    updateProgress(p, 'Empaquetando ' + d + ' de ' + t + '...');
                    if (spyHud) spyHud.setProgress(p, '[04] EMPAQUETANDO PÁG. ' + d + '/' + t + ' EN FLUJO BINARIO...');
                }).then(function (bytes) {
                    if (spyHud) spyHud.setHexBytes(bytes, ['%PDF', 'BYTES:' + formatBytes(bytes.length), '%%EOF.OK']);
                    if (isShare) sharePdfBytes(bytes, rawName);
                    else deliverBytes(bytes, rawName, 'pdf', 'application/pdf');
                    updateProgress(100, '¡Listo!');
                    var orig = estimateSize();
                    var red = orig > 0 ? Math.round((1 - bytes.length / orig) * 100) : 0;
                    var finishP = spyHud
                        ? spyHud.finish('[05] ✓ COMPILADO: ' + formatBytes(bytes.length) + (red > 0 ? (' (−' + red + '%)') : ''), 380)
                        : Promise.resolve();
                    finishP.then(function () {
                        hideProgress();
                        updateStatus((isShare ? '✅ Compartido: ' : '✅ Guardado: ') + formatBytes(bytes.length) + (red > 0 ? ' (−' + red + '%)' : ''));
                        showToast(isShare ? 'Listo para compartir' : 'PDF guardado', 'success');
                        playSound('success');
                    });
                }).catch(function (err) { if (spyHud) spyHud.close(); hideProgress(); showError('Error al ensamblar: ' + err.message); });
                return;
            }
            var qKey = el('saveQuality').value || 'high';
            var curPage = pages[i];
            var onlyOrigOrArch = (curPage.dataUrl === curPage.baseDataUrl) || (curPage.architectPreviewUrl && curPage.dataUrl === curPage.architectPreviewUrl);
            var preserveVec = (qKey === 'high' && !sizeMode && curPage.sourceDocId && onlyOrigOrArch && !curPage.rasterDirty && !(curPage.layers && curPage.layers.length));
            if (preserveVec) {
                opt.push(curPage);
                i++;
                yieldFrame().then(next);
                return;
            }
            var pOpt = (i / pages.length) * 42;
            updateProgress(pOpt, 'Optimizando pág. ' + (i + 1) + ' de ' + pages.length + '...');
            if (spyHud && (i === 0 || i % 2 === 0 || i === pages.length - 1)) {
                spyHud.setProgress(Math.max(12, pOpt), '[02] OPTIMIZANDO FLUJO PÁG. ' + (i + 1) + '/' + pages.length + '...');
            }
            convertToJpeg(curPage.dataUrl, level.jpeg, 1).then(function (res) {
                opt.push(Object.assign({}, curPage, {
                    dataUrl: res.dataUrl,
                    width: res.width,
                    height: res.height,
                    rotation: curPage.rotation || 0,
                    _forceRaster: true
                }));
                i++; return yieldFrame();
            }).then(next).catch(function () { opt.push(curPage); i++; next(); });
        }
        next();
    }

    function shareQuickPdf() {
        if (!libsReady() || pages.length === 0) return;
        showProgress('Preparando PDF para compartir...');
        buildPdfBytes(pages, null, '', function (d, t) {
            updateProgress((d / t) * 90, 'Empaquetando ' + d + ' de ' + t + '...');
        }).then(function (bytes) {
            sharePdfBytes(bytes, sourceFilename);
            updateProgress(100, '¡Listo!');
            setTimeout(function () { hideProgress(); showToast('Listo para compartir', 'success'); playSound('success'); }, 220);
        }).catch(function (err) { hideProgress(); showError('Error al compartir: ' + err.message); });
    }

    /* ── Navegador Lateral Profesional (filtros, ir a pág., subir/bajar, duplicar, sel.) ── */
    function setNavFilter(f) {
        navFilter = f;
        document.querySelectorAll('.filter-chip').forEach(function (c) {
            c.classList.toggle('active', c.getAttribute('data-nav-filter') === f);
        });
        renderNavPanel();
    }

    function renderNavPanel() {
        var portrait = 0, landscape = 0;
        pages.forEach(function (p) { if (isLandscape(p)) landscape++; else portrait++; });
        if (pages.length === 0) {
            navPanelBody.innerHTML = '<div style="text-align:center;padding:38px 16px;color:var(--text-muted);font-size:0.9em;">Carga un PDF para navegar por sus páginas</div>';
            navPanelInfo.textContent = 'Sin documento';
            if (navBadge) navBadge.style.display = 'none';
            if (navControls) navControls.style.display = 'none';
            return;
        }
        navPanelInfo.textContent = pages.length + ' págs. · ' + portrait + ' Vert. · ' + landscape + ' Horiz.';
        if (navBadge) { navBadge.style.display = 'block'; navBadge.textContent = String(pages.length); }
        if (navControls) navControls.style.display = 'flex';
        if (navJumpInput) navJumpInput.max = String(pages.length);

        var filtered = [];
        pages.forEach(function (p, i) {
            if (navFilter === 'selected' && !selectedPages[i]) return;
            if (navFilter === 'portrait' && isLandscape(p)) return;
            if (navFilter === 'landscape' && !isLandscape(p)) return;
            filtered.push({ page: p, index: i });
        });

        if (filtered.length === 0) {
            navPanelBody.innerHTML = '<div style="text-align:center;padding:32px 14px;color:var(--text-muted);font-size:0.86em;">Ninguna página coincide con el filtro actual.</div>';
            return;
        }

        var frag = document.createDocumentFragment();
        filtered.forEach(function (item) {
            var page = item.page, idx = item.index;
            var thumb = document.createElement('div');
            thumb.className = 'nav-thumb' + (idx === currentPageVisible ? ' active' : '') + (selectedPages[idx] ? ' selected' : '');
            thumb.dataset.index = String(idx);

            function nb(cls, text, label, fn, disabled) {
                var b = document.createElement('button');
                b.type = 'button'; b.className = 'nav-thumb-btn ' + (cls || '');
                b.textContent = text; b.setAttribute('aria-label', label);
                if (disabled) b.disabled = true;
                b.addEventListener('click', function (e) { e.stopPropagation(); fn(); });
                return b;
            }

            var head = document.createElement('div');
            head.className = 'nav-thumb-head';

            var headLeft = document.createElement('div');
            headLeft.className = 'nav-thumb-head-left';
            var badge = document.createElement('span');
            badge.className = 'nav-thumb-number'; badge.textContent = String(idx + 1);
            var title = document.createElement('span');
            title.className = 'nav-thumb-title'; title.textContent = 'Página ' + (idx + 1);
            headLeft.appendChild(badge);
            headLeft.appendChild(title);

            var headRight = document.createElement('div');
            headRight.className = 'nav-thumb-head-right';
            var dim = document.createElement('span');
            dim.className = 'nav-thumb-dim'; dim.textContent = isLandscape(page) ? 'Horiz.' : 'Vert.';
            headRight.appendChild(dim);
            headRight.appendChild(nb(selectedPages[idx] ? 'sel-active' : '', selectedPages[idx] ? '✓' : '☐', 'Seleccionar página ' + (idx + 1), function () { togglePageSelection(idx); }));

            head.appendChild(headLeft);
            head.appendChild(headRight);

            var imgWrap = document.createElement('div');
            imgWrap.className = 'nav-thumb-img-wrapper';
            var img = document.createElement('img');
            img.className = 'nav-thumb-img'; img.src = page.dataUrl; img.loading = 'lazy'; img.draggable = false;
            img.alt = 'Vista previa página ' + (idx + 1);
            imgWrap.appendChild(img);
            imgWrap.addEventListener('click', function () {
                scrollToPage(idx);
                if (window.innerWidth <= 768) closeNavPanel();
            });

            var acts = document.createElement('div');
            acts.className = 'nav-thumb-actions';
            acts.appendChild(nb('', '▲', 'Subir página ' + (idx + 1), function () { moveSinglePage(idx, idx - 1); }, idx === 0));
            acts.appendChild(nb('', '▼', 'Bajar página ' + (idx + 1), function () { moveSinglePage(idx, idx + 1); }, idx === pages.length - 1));
            acts.appendChild(nb('', '👁', 'Ver página ' + (idx + 1), function () { openViewer(idx); }));
            acts.appendChild(nb('', '📋', 'Duplicar página ' + (idx + 1), function () { duplicateIndexes([idx]); }));
            acts.appendChild(nb('success', '➕', 'Insertar PDF después de ' + (idx + 1), function () { navInsertTargetIndex = idx; navInsertInput.click(); }));

            var rotSel = document.createElement('select');
            rotSel.className = 'nav-thumb-rotate-select';
            rotSel.setAttribute('aria-label', 'Rotar página ' + (idx + 1));
            rotSel.innerHTML = '<option value="">↻</option><option value="90">90°</option><option value="180">180°</option><option value="270">270°</option>';
            rotSel.addEventListener('change', function (e) {
                e.stopPropagation();
                var a = parseInt(rotSel.value, 10);
                if (a) rotatePage(idx, a);
                rotSel.value = '';
            });
            acts.appendChild(rotSel);
            acts.appendChild(nb('danger', '🗑', 'Eliminar página ' + (idx + 1), function () { deletePage(idx); }));

            thumb.appendChild(head);
            thumb.appendChild(imgWrap);
            thumb.appendChild(acts);
            frag.appendChild(thumb);
        });
        navPanelBody.innerHTML = '';
        navPanelBody.appendChild(frag);
    }

    function jumpToPageFromInput() {
        var n = parseInt(navJumpInput.value, 10);
        if (n === 105 && canTriggerEgg(6)) {
            navJumpInput.value = '';
            closeNavPanel();
            openSixthEnigmaEasterEgg();
            return;
        }
        if (isNaN(n) || n < 1 || n > pages.length) { showToast('Número entre 1 y ' + pages.length, 'error'); return; }
        scrollToPage(n - 1); navJumpInput.value = '';
        if (window.innerWidth <= 768) closeNavPanel();
    }
    function scrollToPage(idx) {
        var card = pagesContainer.querySelector('.page-card[data-index="' + idx + '"]');
        if (card) { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); showPageIndicator(idx + 1, pages.length); }
    }
    var lastActiveNavThumb = null;
    function syncActiveNavThumb(idx) {
        if (!navPanel || !navPanel.classList.contains('open')) return;
        if (lastActiveNavThumb && lastActiveNavThumb.parentNode) {
            lastActiveNavThumb.classList.remove('active');
        }
        var nextThumb = navPanelBody ? navPanelBody.querySelector('.nav-thumb[data-index="' + idx + '"]') : null;
        if (nextThumb) {
            nextThumb.classList.add('active');
            lastActiveNavThumb = nextThumb;
        } else {
            lastActiveNavThumb = null;
        }
    }
    function setupPageObserver() {
        if (pageObserver) pageObserver.disconnect();
        lastActiveNavThumb = null;
        var cards = pagesContainer.querySelectorAll('.page-card');
        if (cards.length === 0 || typeof IntersectionObserver === 'undefined') return;
        pageObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    var idx = parseInt(entry.target.dataset.index, 10);
                    if (!isNaN(idx) && idx !== currentPageVisible) {
                        currentPageVisible = idx;
                        syncActiveNavThumb(idx);
                        showPageIndicator(idx + 1, pages.length);
                    }
                }
            });
        }, { root: null, rootMargin: '-30% 0px -30% 0px', threshold: 0.1 });
        cards.forEach(function (c) { pageObserver.observe(c); });
    }
    function showPageIndicator(cur, tot) {
        pageIndicator.textContent = '📄 Página ' + cur + ' de ' + tot;
        pageIndicator.classList.add('visible');
        if (indicatorTimeout) clearTimeout(indicatorTimeout);
        indicatorTimeout = setTimeout(function () { pageIndicator.classList.remove('visible'); }, 1700);
    }
    function openNavPanel() { closeAllMenus(); renderNavPanel(); navPanel.classList.add('open'); navBackdrop.classList.add('active'); syncActiveNavThumb(currentPageVisible || 0); vibrate(16); }
    function closeNavPanel() { navPanel.classList.remove('open'); navBackdrop.classList.remove('active'); }

    /* ── Visor GPU Fluid ── */
    var vState = { scale: 1, tx: 0, ty: 0 }, V_MIN = 1, V_MAX = 8, V_STEP = 0.5, viewerRaf = 0;
    function clampViewerPan() {
        var vw = viewerBody.clientWidth || 1, vh = viewerBody.clientHeight || 1;
        var bw = viewerImage.offsetWidth || vw, bh = viewerImage.offsetHeight || vh;
        var mx = Math.max(0, (bw * vState.scale - vw) / 2 + 24), my = Math.max(0, (bh * vState.scale - vh) / 2 + 24);
        vState.tx = Math.max(-mx, Math.min(mx, vState.tx));
        vState.ty = Math.max(-my, Math.min(my, vState.ty));
    }
    function renderViewerTransform() {
        viewerRaf = 0;
        if (vState.scale <= 1.001) { vState.scale = 1; vState.tx = 0; vState.ty = 0; }
        else clampViewerPan();
        viewerImage.style.transform = 'translate3d(' + vState.tx + 'px,' + vState.ty + 'px,0) scale(' + vState.scale + ')';
        viewerZoomLevel.textContent = Math.round(vState.scale * 100) + '%';
    }
    function scheduleViewerTransform() { if (!viewerRaf) viewerRaf = requestAnimationFrame(renderViewerTransform); }
    function resetViewerTransform() { vState.scale = 1; vState.tx = 0; vState.ty = 0; renderViewerTransform(); }
    function setViewerZoomAround(target, cxClient, cyClient) {
        var next = Math.max(V_MIN, Math.min(V_MAX, target));
        if (Math.abs(next - vState.scale) < 0.005) return;
        var r = viewerBody.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var px = (cxClient !== undefined ? cxClient : cx) - cx;
        var py = (cyClient !== undefined ? cyClient : cy) - cy;
        var k = next / vState.scale;
        vState.tx = px - k * (px - vState.tx); vState.ty = py - k * (py - vState.ty); vState.scale = next;
        scheduleViewerTransform();
    }
    function openViewer(idx) {
        if (pages.length === 0) return;
        closeAllMenus();
        viewerCurrentIndex = Math.max(0, Math.min(pages.length - 1, idx));
        loadViewerImage(); updateViewerControls();
        viewerModal.classList.add('active'); document.body.style.overflow = 'hidden'; vibrate(16);
    }
    function loadViewerImage() {
        if (!pages[viewerCurrentIndex]) return;
        viewerImage.src = pages[viewerCurrentIndex].dataUrl;
        viewerCounter.textContent = 'Pág. ' + (viewerCurrentIndex + 1) + ' / ' + pages.length;
        resetViewerTransform();
    }
    function closeViewer() { viewerModal.classList.remove('active'); document.body.style.overflow = ''; resetViewerTransform(); }
    function updateViewerControls() {
        viewerPrevBtn.disabled = viewerCurrentIndex <= 0;
        viewerNextBtn.disabled = viewerCurrentIndex >= pages.length - 1;
    }
    function viewerPrev() { if (viewerCurrentIndex > 0) { viewerCurrentIndex--; loadViewerImage(); updateViewerControls(); vibrate(12); } }
    function viewerNext() { if (viewerCurrentIndex < pages.length - 1) { viewerCurrentIndex++; loadViewerImage(); updateViewerControls(); vibrate(12); } }
    function viewerRotate() { if (pages[viewerCurrentIndex]) rotatePage(viewerCurrentIndex, 90, true); }
    function viewerZoomInFn() { setViewerZoomAround(vState.scale + V_STEP); }
    function viewerZoomOutFn() { setViewerZoomAround(vState.scale - V_STEP); }
    function viewerZoomResetFn() { resetViewerTransform(); }

    function setupViewerGestures() {
        var pinch = null, pan = null, lastTap = 0, lastX = 0, lastY = 0;
        function dist(a, b) { return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }
        function mid(a, b) { return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; }

        viewerBody.addEventListener('touchstart', function (e) {
            if (e.target.closest('.viewer-nav-btn')) return;
            if (e.touches.length === 2) {
                pan = null;
                var m = mid(e.touches[0], e.touches[1]);
                pinch = { d0: Math.max(1, dist(e.touches[0], e.touches[1])), s0: vState.scale, c0x: m.x, c0y: m.y, tx0: vState.tx, ty0: vState.ty };
                e.preventDefault();
            } else if (e.touches.length === 1) {
                var t = e.touches[0], now = Date.now();
                if (now - lastTap < 280 && Math.abs(t.clientX - lastX) < 34 && Math.abs(t.clientY - lastY) < 34) {
                    e.preventDefault();
                    if (vState.scale > 1.2) resetViewerTransform();
                    else setViewerZoomAround(2.6, t.clientX, t.clientY);
                    vibrate(16); lastTap = 0; pan = null; return;
                }
                lastTap = now; lastX = t.clientX; lastY = t.clientY;
                pan = { x0: t.clientX, y0: t.clientY, tx0: vState.tx, ty0: vState.ty, moved: false };
            }
        }, { passive: false });

        viewerBody.addEventListener('touchmove', function (e) {
            if (pinch && e.touches.length === 2) {
                e.preventDefault();
                var d1 = dist(e.touches[0], e.touches[1]), m1 = mid(e.touches[0], e.touches[1]);
                var target = Math.max(V_MIN, Math.min(V_MAX, pinch.s0 * (d1 / pinch.d0)));
                var r = viewerBody.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
                var k = target / pinch.s0;
                vState.scale = target;
                vState.tx = (m1.x - cx) - k * ((pinch.c0x - cx) - pinch.tx0);
                vState.ty = (m1.y - cy) - k * ((pinch.c0y - cy) - pinch.ty0);
                scheduleViewerTransform();
            } else if (pan && e.touches.length === 1) {
                var t = e.touches[0], dx = t.clientX - pan.x0, dy = t.clientY - pan.y0;
                if (Math.abs(dx) > 6 || Math.abs(dy) > 6) pan.moved = true;
                if (vState.scale > 1.01) { e.preventDefault(); vState.tx = pan.tx0 + dx; vState.ty = pan.ty0 + dy; scheduleViewerTransform(); }
            }
        }, { passive: false });

        viewerBody.addEventListener('touchend', function (e) {
            if (pinch && e.touches.length < 2) pinch = null;
            if (pan && e.touches.length === 0) {
                if (vState.scale <= 1.02 && pan.moved) {
                    var t = e.changedTouches[0], dx = t.clientX - pan.x0, dy = t.clientY - pan.y0;
                    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
                        if (dx < 0) viewerNext(); else viewerPrev();
                    }
                }
                pan = null;
            }
        });
        viewerBody.addEventListener('wheel', function (e) {
            if (e.ctrlKey || e.metaKey) { e.preventDefault(); setViewerZoomAround(vState.scale + (e.deltaY > 0 ? -0.35 : 0.35), e.clientX, e.clientY); }
        }, { passive: false });
        viewerImage.addEventListener('dblclick', function (e) {
            e.stopPropagation();
            if (vState.scale > 1.2) resetViewerTransform(); else setViewerZoomAround(2.5, e.clientX, e.clientY);
        });
    }

    /* ── Colocador Visual Interactivo (Mover libremente + Redimensionar desde 4 esquinas) ── */
    var visualPlacerEl = null;

    function trimCanvasAlpha(srcCanvas) {
        var w = srcCanvas.width, h = srcCanvas.height;
        var ctx = srcCanvas.getContext('2d');
        var data = ctx.getImageData(0, 0, w, h).data;
        var minX = w, minY = h, maxX = -1, maxY = -1;
        for (var y = 0; y < h; y++) {
            var row = y * w * 4;
            for (var x = 0; x < w; x++) {
                if (data[row + x * 4 + 3] > 8) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }
        if (maxX < minX || maxY < minY) return null;
        var pad = 6;
        minX = Math.max(0, minX - pad);
        minY = Math.max(0, minY - pad);
        maxX = Math.min(w - 1, maxX + pad);
        maxY = Math.min(h - 1, maxY + pad);
        var cw = maxX - minX + 1, ch = maxY - minY + 1;
        var out = document.createElement('canvas');
        out.width = cw; out.height = ch;
        out.getContext('2d').drawImage(srcCanvas, minX, minY, cw, ch, 0, 0, cw, ch);
        return { dataUrl: out.toDataURL('image/png'), width: cw, height: ch, aspect: cw / Math.max(1, ch) };
    }

    function openVisualPlacer(cfg) {
        // cfg: { title, confirmLabel, page, initialBox:{cx,cy,wNorm,hNorm}, lockAspect, renderContent(boxInner, boxState, pagePxW, pagePxH), onConfirm(boxState), onCancel() }
        if (visualPlacerEl && visualPlacerEl.parentNode) visualPlacerEl.parentNode.removeChild(visualPlacerEl);
        var page = cfg.page;
        if (!page) return;
        var pageAspect = (page.width || 1200) / Math.max(1, page.height || 1600);

        var st = {
            cx: cfg.initialBox ? cfg.initialBox.cx : 0.5,
            cy: cfg.initialBox ? cfg.initialBox.cy : 0.5,
            wNorm: cfg.initialBox ? cfg.initialBox.wNorm : 0.34,
            hNorm: cfg.initialBox ? cfg.initialBox.hNorm : 0.14
        };
        var lockAspect = cfg.lockAspect !== false;
        var boxAspectPx = (st.wNorm * (page.width || 1200)) / Math.max(1, st.hNorm * (page.height || 1600));

        var modal = document.createElement('div');
        modal.id = 'visualPlacerModal';
        modal.className = 'vp-modal active';
        modal.innerHTML =
            '<div class="vp-header">' +
                '<button type="button" class="vp-btn vp-btn-back" id="vpBackBtn">← Volver</button>' +
                '<div class="vp-title">' + escapeHtml(cfg.title || 'Colocar en página') + '</div>' +
                '<button type="button" class="vp-btn vp-btn-confirm" id="vpConfirmBtn">' + escapeHtml(cfg.confirmLabel || '✓ Aplicar') + '</button>' +
            '</div>' +
            '<div class="vp-hint">Arrastra para mover libremente · Ajusta el tamaño desde cualquiera de las 4 esquinas</div>' +
            '<div class="vp-stage" id="vpStage">' +
                '<div class="vp-page-frame" id="vpPageFrame">' +
                    '<img class="vp-page-img" id="vpPageImg" alt="Página" draggable="false">' +
                    '<div class="vp-box" id="vpBox">' +
                        '<div class="vp-box-inner" id="vpBoxInner"></div>' +
                        '<div class="vp-handle nw" data-corner="nw" aria-label="Esquina superior izquierda"></div>' +
                        '<div class="vp-handle ne" data-corner="ne" aria-label="Esquina superior derecha"></div>' +
                        '<div class="vp-handle sw" data-corner="sw" aria-label="Esquina inferior izquierda"></div>' +
                        '<div class="vp-handle se" data-corner="se" aria-label="Esquina inferior derecha"></div>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<div class="vp-footer">' +
                '<span class="vp-readout" id="vpReadout">Pos: 50%, 50% · 34%</span>' +
                '<div class="vp-quick-btns">' +
                    '<button type="button" class="vp-qbtn" id="vpShrinkBtn" aria-label="Reducir">−</button>' +
                    '<button type="button" class="vp-qbtn" id="vpGrowBtn" aria-label="Expandir">+</button>' +
                    '<button type="button" class="vp-qbtn" id="vpCenterBtn">Centrar</button>' +
                '</div>' +
            '</div>';
        document.body.appendChild(modal);
        visualPlacerEl = modal;

        var frame = modal.querySelector('#vpPageFrame');
        var imgEl = modal.querySelector('#vpPageImg');
        var boxEl = modal.querySelector('#vpBox');
        var innerEl = modal.querySelector('#vpBoxInner');
        var readout = modal.querySelector('#vpReadout');
        imgEl.src = page.dataUrl;

        function clampState() {
            st.wNorm = Math.max(0.07, Math.min(0.95, st.wNorm));
            if (lockAspect) {
                st.hNorm = (st.wNorm * pageAspect) / Math.max(0.05, boxAspectPx);
                if (st.hNorm > 0.92) {
                    st.hNorm = 0.92;
                    st.wNorm = (st.hNorm * boxAspectPx) / Math.max(0.05, pageAspect);
                }
            } else {
                st.hNorm = Math.max(0.04, Math.min(0.92, st.hNorm));
            }
            var hw = st.wNorm / 2, hh = st.hNorm / 2;
            st.cx = Math.max(hw * 0.35, Math.min(1 - hw * 0.35, st.cx));
            st.cy = Math.max(hh * 0.35, Math.min(1 - hh * 0.35, st.cy));
        }

        function syncBoxUI() {
            clampState();
            boxEl.style.left = ((st.cx - st.wNorm / 2) * 100) + '%';
            boxEl.style.top = ((st.cy - st.hNorm / 2) * 100) + '%';
            boxEl.style.width = (st.wNorm * 100) + '%';
            boxEl.style.height = (st.hNorm * 100) + '%';
            if (readout) {
                readout.textContent = 'X: ' + Math.round(st.cx * 100) + '% · Y: ' + Math.round(st.cy * 100) + '% · Ancho: ' + Math.round(st.wNorm * 100) + '%';
            }
            if (typeof cfg.renderContent === 'function') {
                var r = frame.getBoundingClientRect();
                cfg.renderContent(innerEl, st, r.width || 300, r.height || 400);
            }
        }

        imgEl.onload = function () { syncBoxUI(); };
        setTimeout(syncBoxUI, 40);

        var activeDrag = null;
        function getXY(e) {
            var t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
            return { x: t.clientX, y: t.clientY };
        }
        function onStart(e) {
            var h = e.target.closest ? e.target.closest('.vp-handle') : null;
            var onBox = e.target.closest ? e.target.closest('#vpBox') : null;
            if (!h && !onBox) return;
            e.preventDefault();
            var pt = getXY(e);
            var fr = frame.getBoundingClientRect();
            activeDrag = {
                mode: h ? 'resize' : 'move',
                corner: h ? h.getAttribute('data-corner') : null,
                sx: pt.x, sy: pt.y,
                fw: Math.max(1, fr.width), fh: Math.max(1, fr.height),
                orig: { cx: st.cx, cy: st.cy, wNorm: st.wNorm, hNorm: st.hNorm }
            };
            boxEl.classList.add('dragging');
            vibrate(10);
        }
        function onMove(e) {
            if (!activeDrag) return;
            e.preventDefault();
            var pt = getXY(e);
            var dx = (pt.x - activeDrag.sx) / activeDrag.fw;
            var dy = (pt.y - activeDrag.sy) / activeDrag.fh;
            var o = activeDrag.orig;

            if (activeDrag.mode === 'move') {
                st.cx = o.cx + dx;
                st.cy = o.cy + dy;
            } else {
                var c = activeDrag.corner;
                var oL = o.cx - o.wNorm / 2, oR = o.cx + o.wNorm / 2;
                var oT = o.cy - o.hNorm / 2, oB = o.cy + o.hNorm / 2;
                var nL = oL, nR = oR, nT = oT, nB = oB;
                if (c === 'nw' || c === 'sw') nL = Math.min(oR - 0.07, oL + dx);
                if (c === 'ne' || c === 'se') nR = Math.max(oL + 0.07, oR + dx);
                if (c === 'nw' || c === 'ne') nT = Math.min(oB - 0.04, oT + dy);
                if (c === 'sw' || c === 'se') nB = Math.max(oT + 0.04, oB + dy);

                var reqW = Math.max(0.07, Math.min(0.95, nR - nL));
                var reqH = Math.max(0.04, Math.min(0.92, nB - nT));
                if (lockAspect) {
                    var sW = reqW / Math.max(0.01, o.wNorm);
                    var sH = reqH / Math.max(0.01, o.hNorm);
                    var sc = (Math.abs(sW - 1) >= Math.abs(sH - 1)) ? sW : sH;
                    var w2 = Math.max(0.07, Math.min(0.95, o.wNorm * sc));
                    var h2 = (w2 * pageAspect) / Math.max(0.05, boxAspectPx);
                    if (h2 > 0.92) { h2 = 0.92; w2 = (h2 * boxAspectPx) / Math.max(0.05, pageAspect); }
                    st.wNorm = w2;
                    st.hNorm = h2;
                    // Anclar exactamente la esquina opuesta
                    st.cx = (c === 'nw' || c === 'sw') ? (oR - w2 / 2) : (oL + w2 / 2);
                    st.cy = (c === 'nw' || c === 'ne') ? (oB - h2 / 2) : (oT + h2 / 2);
                } else {
                    st.wNorm = reqW;
                    st.hNorm = reqH;
                    st.cx = (nL + nR) / 2;
                    st.cy = (nT + nB) / 2;
                }
            }
            syncBoxUI();
        }
        function onEnd() {
            if (!activeDrag) return;
            activeDrag = null;
            boxEl.classList.remove('dragging');
        }

        frame.addEventListener('touchstart', onStart, { passive: false });
        frame.addEventListener('mousedown', onStart);
        window.addEventListener('touchmove', onMove, { passive: false });
        window.addEventListener('mousemove', onMove);
        window.addEventListener('touchend', onEnd);
        window.addEventListener('mouseup', onEnd);

        function cleanup() {
            window.removeEventListener('touchmove', onMove);
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('touchend', onEnd);
            window.removeEventListener('mouseup', onEnd);
            if (modal.parentNode) modal.parentNode.removeChild(modal);
            if (visualPlacerEl === modal) visualPlacerEl = null;
        }

        modal.querySelector('#vpShrinkBtn').onclick = function () {
            st.wNorm *= 0.88;
            if (!lockAspect) st.hNorm *= 0.88;
            syncBoxUI(); vibrate(8);
        };
        modal.querySelector('#vpGrowBtn').onclick = function () {
            st.wNorm *= 1.13;
            if (!lockAspect) st.hNorm *= 1.13;
            syncBoxUI(); vibrate(8);
        };
        modal.querySelector('#vpCenterBtn').onclick = function () {
            st.cx = 0.5; st.cy = 0.5; syncBoxUI(); vibrate(10);
        };
        modal.querySelector('#vpBackBtn').onclick = function () {
            cleanup();
            if (typeof cfg.onCancel === 'function') cfg.onCancel();
        };
        modal.querySelector('#vpConfirmBtn').onclick = function () {
            var finalState = { cx: st.cx, cy: st.cy, wNorm: st.wNorm, hNorm: st.hNorm };
            cleanup();
            vibrate(16);
            if (typeof cfg.onConfirm === 'function') cfg.onConfirm(finalState);
        };
    }

    /* ── EDITAR 1: Marca de Agua PRO (Texto o Logo + Mover Libre + 4 Esquinas) ── */
    function computeWatermarkBoxMetrics(ctx, w, h, opts, scaleRatio) {
        var size = opts.size * (scaleRatio || 1);
        var bw, bh;
        if (opts.type === 'image' && opts.img) {
            var asp = opts.img.width / Math.max(1, opts.img.height);
            bw = (opts.customBox && opts.customBox.wNorm) ? (opts.customBox.wNorm * w) : (size * 3);
            bh = bw / asp;
        } else {
            ctx.save();
            ctx.font = 'bold ' + Math.max(6, size) + 'px Arial, sans-serif';
            var tw = Math.max(size * 1.4, ctx.measureText(opts.text || 'MARCA').width);
            ctx.restore();
            bw = tw + size * 0.25;
            bh = size * 1.28;
        }
        var cx = w / 2, cy = h / 2;
        if (opts.customBox) {
            cx = opts.customBox.cx * w;
            cy = opts.customBox.cy * h;
        } else if (opts.position === 'top-left') {
            var ml = Math.max(18 * (scaleRatio || 1), 10);
            cx = ml + bw / 2; cy = ml + bh / 2;
        } else if (opts.position === 'top-right') {
            var mr = Math.max(18 * (scaleRatio || 1), 10);
            cx = w - mr - bw / 2; cy = mr + bh / 2;
        } else if (opts.position === 'bottom-left') {
            var mbl = Math.max(18 * (scaleRatio || 1), 10);
            cx = mbl + bw / 2; cy = h - mbl - bh / 2;
        } else if (opts.position === 'bottom-right') {
            var mbr = Math.max(18 * (scaleRatio || 1), 10);
            cx = w - mbr - bw / 2; cy = h - mbr - bh / 2;
        }
        return { cx: cx, cy: cy, bw: bw, bh: bh };
    }

    function drawWatermarkOnCtx(ctx, w, h, opts, scaleRatio) {
        var size = opts.size * (scaleRatio || 1);
        ctx.save();
        ctx.globalAlpha = opts.opacity;
        if (opts.type === 'image' && opts.img) {
            var asp = opts.img.width / Math.max(1, opts.img.height);
            if (opts.position === 'diagonal') {
                var dw0 = size * 3, dh0 = dw0 / asp;
                ctx.translate(w / 2, h / 2); ctx.rotate(opts.angle * Math.PI / 180);
                var stepX = Math.max(dw0 * 1.5, 90), stepY = Math.max(dh0 * 1.8, 90);
                for (var gy = -h; gy < h; gy += stepY)
                    for (var gx = -w; gx < w; gx += stepX) ctx.drawImage(opts.img, gx - dw0 / 2, gy - dh0 / 2, dw0, dh0);
            } else {
                var mImg = computeWatermarkBoxMetrics(ctx, w, h, opts, scaleRatio);
                ctx.translate(mImg.cx, mImg.cy);
                ctx.rotate(opts.angle * Math.PI / 180);
                ctx.drawImage(opts.img, -mImg.bw / 2, -mImg.bh / 2, mImg.bw, mImg.bh);
            }
        } else {
            ctx.fillStyle = opts.color;
            ctx.font = 'bold ' + Math.max(6, size) + 'px Arial, sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            if (opts.position === 'diagonal') {
                ctx.translate(w / 2, h / 2); ctx.rotate(opts.angle * Math.PI / 180);
                var sp = Math.max(size * 3.1, 60 * (scaleRatio || 1));
                for (var y = -h; y < h; y += sp)
                    for (var x = -w; x < w; x += sp) ctx.fillText(opts.text, x, y);
            } else {
                var mTxt = computeWatermarkBoxMetrics(ctx, w, h, opts, scaleRatio);
                ctx.translate(mTxt.cx, mTxt.cy);
                ctx.rotate(opts.angle * Math.PI / 180);
                ctx.fillText(opts.text, 0, 0);
            }
        }
        ctx.restore();
    }

    var wmCustomBox = null;

    function openWatermarkTool() {
        pendingWatermarkImg = null;
        wmCustomBox = null;
        var html =
            '<div class="preview-box vp-inline-wrap"><canvas id="wmPreview" style="touch-action:none;"></canvas></div>' +
            '<div id="wmPlaceRow" class="vp-inline-bar" style="display:none;">' +
                '<span class="vp-inline-tip">Arrastra o ajusta el tamaño desde las 4 esquinas</span>' +
                '<button type="button" class="btn btn-sm btn-primary" id="wmFullPlaceBtn">✥ Pantalla completa</button>' +
            '</div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="wmType">Tipo:</label>' +
            '<select id="wmType"><option value="text" selected>Texto</option><option value="image">Imagen / Logo</option></select></div>' +
            '<div class="form-group"><label for="wmPosition">Posición:</label>' +
            '<select id="wmPosition"><option value="center">Única (Libre / Centro)</option><option value="diagonal" selected>Diagonal (repetido)</option>' +
            '<option value="top-left">Única · Sup. Izquierda</option><option value="top-right">Única · Sup. Derecha</option>' +
            '<option value="bottom-left">Única · Inf. Izquierda</option><option value="bottom-right">Única · Inf. Derecha</option></select></div></div>' +
            '<div id="wmTextGroup" class="form-group"><label for="wmText">Texto:</label><input type="text" id="wmText" value="CONFIDENCIAL"></div>' +
            '<div id="wmImgGroup" class="form-group" style="display:none;">' +
            '<button type="button" class="btn btn-sm btn-info" id="wmPickImgBtn">🖼️ Elegir imagen / logo</button> ' +
            '<span id="wmImgStatus" style="font-size:0.8em;color:var(--text-muted);">Sin imagen</span></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="wmSize">Tamaño: <span id="wmSizeVal">64</span></label><input type="range" id="wmSize" min="16" max="260" value="64"></div>' +
            '<div class="form-group"><label for="wmOpacity">Opacidad: <span id="wmOpacityVal">28</span>%</label><input type="range" id="wmOpacity" min="5" max="100" value="28"></div></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="wmAngle">Ángulo (°):</label><input type="number" id="wmAngle" value="-30" min="-180" max="180"></div>' +
            '<div class="form-group"><label for="wmColor">Color:</label><input type="color" id="wmColor" value="#dc2626"></div>' +
            '<div class="form-group"><label for="wmScope">Aplicar a:</label>' +
            '<select id="wmScope"><option value="all">Todas</option><option value="selected">Seleccionadas</option><option value="current">Actual</option></select></div></div>';
        openToolModal('💧 Marca de Agua', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Aplicar', class: 'btn-primary', action: 'apply', handler: applyWatermark }
        ]);

        var pvIdx = getTargetPreviewIndex(), sample = null;
        var pvCanvas = el('wmPreview');
        var placeRow = el('wmPlaceRow');
        var lastBoxPx = null;

        function readOpts() {
            var posVal = el('wmPosition').value;
            return {
                type: el('wmType').value, text: el('wmText').value || 'MARCA', img: pendingWatermarkImg,
                size: parseInt(el('wmSize').value, 10) || 64,
                opacity: (parseInt(el('wmOpacity').value, 10) || 28) / 100,
                angle: parseInt(el('wmAngle').value, 10) || 0,
                color: el('wmColor').value || '#dc2626',
                position: posVal,
                customBox: posVal === 'diagonal' ? null : wmCustomBox
            };
        }

        function drawInlineHandles(ctx, box) {
            var x = box.cx - box.bw / 2, y = box.cy - box.bh / 2;
            ctx.save();
            ctx.strokeStyle = '#F59E0B';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([5, 4]);
            ctx.strokeRect(x, y, box.bw, box.bh);
            ctx.setLineDash([]);
            var pts = [
                [x, y], [x + box.bw, y],
                [x, y + box.bh], [x + box.bw, y + box.bh]
            ];
            for (var k = 0; k < pts.length; k++) {
                ctx.beginPath();
                ctx.arc(pts[k][0], pts[k][1], 6, 0, Math.PI * 2);
                ctx.fillStyle = '#FFFFFF';
                ctx.fill();
                ctx.lineWidth = 2;
                ctx.strokeStyle = '#F59E0B';
                ctx.stroke();
            }
            ctx.restore();
        }

        function updatePv() {
            if (!sample || !pvCanvas) return;
            var opts = readOpts();
            var isSingle = opts.position !== 'diagonal';
            if (placeRow) placeRow.style.display = isSingle ? 'flex' : 'none';
            pvCanvas.width = sample.width; pvCanvas.height = sample.height;
            var ctx = pvCanvas.getContext('2d');
            ctx.drawImage(sample, 0, 0);
            var sr = pvCanvas.width / pages[pvIdx].width;
            drawWatermarkOnCtx(ctx, pvCanvas.width, pvCanvas.height, opts, sr);
            if (isSingle && (opts.type !== 'image' || opts.img)) {
                lastBoxPx = computeWatermarkBoxMetrics(ctx, pvCanvas.width, pvCanvas.height, opts, sr);
                drawInlineHandles(ctx, lastBoxPx);
            } else {
                lastBoxPx = null;
            }
        }
        makePreviewSample(pages[pvIdx].dataUrl, 380).then(function (s) { sample = s; updatePv(); });

        // Interacción táctil directa sobre la vista previa para marca de agua única (mover + 4 esquinas)
        var pvDrag = null;
        function pvPt(e) {
            var r = pvCanvas.getBoundingClientRect();
            var t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
            return {
                x: (t.clientX - r.left) * (pvCanvas.width / Math.max(1, r.width)),
                y: (t.clientY - r.top) * (pvCanvas.height / Math.max(1, r.height))
            };
        }
        function onPvDown(e) {
            if (!lastBoxPx || el('wmPosition').value === 'diagonal') return;
            var pt = pvPt(e);
            var b = lastBoxPx;
            var corners = [
                { id: 'nw', x: b.cx - b.bw / 2, y: b.cy - b.bh / 2 },
                { id: 'ne', x: b.cx + b.bw / 2, y: b.cy - b.bh / 2 },
                { id: 'sw', x: b.cx - b.bw / 2, y: b.cy + b.bh / 2 },
                { id: 'se', x: b.cx + b.bw / 2, y: b.cy + b.bh / 2 }
            ];
            var hitCorner = null, bestD = 22;
            for (var ci = 0; ci < corners.length; ci++) {
                var d = Math.hypot(pt.x - corners[ci].x, pt.y - corners[ci].y);
                if (d <= bestD) { bestD = d; hitCorner = corners[ci].id; }
            }
            var inBox = pt.x >= b.cx - b.bw / 2 - 12 && pt.x <= b.cx + b.bw / 2 + 12 &&
                        pt.y >= b.cy - b.bh / 2 - 12 && pt.y <= b.cy + b.bh / 2 + 12;
            if (!hitCorner && !inBox) return;
            e.preventDefault();
            pvDrag = {
                mode: hitCorner ? 'resize' : 'move',
                corner: hitCorner,
                sx: pt.x, sy: pt.y,
                origBox: { cx: b.cx, cy: b.cy, bw: b.bw, bh: b.bh },
                origSize: parseInt(el('wmSize').value, 10) || 64
            };
            vibrate(8);
        }
        function onPvMove(e) {
            if (!pvDrag) return;
            e.preventDefault();
            var pt = pvPt(e);
            var ob = pvDrag.origBox;
            if (pvDrag.mode === 'move') {
                var ncx = Math.max(0.04, Math.min(0.96, (ob.cx + (pt.x - pvDrag.sx)) / pvCanvas.width));
                var ncy = Math.max(0.04, Math.min(0.96, (ob.cy + (pt.y - pvDrag.sy)) / pvCanvas.height));
                wmCustomBox = { cx: ncx, cy: ncy, wNorm: ob.bw / pvCanvas.width, hNorm: ob.bh / pvCanvas.height };
            } else {
                var c = pvDrag.corner;
                var oL = ob.cx - ob.bw / 2, oR = ob.cx + ob.bw / 2;
                var oT = ob.cy - ob.bh / 2, oB = ob.cy + ob.bh / 2;
                var dx = pt.x - pvDrag.sx, dy = pt.y - pvDrag.sy;
                var nL = (c === 'nw' || c === 'sw') ? Math.min(oR - 20, oL + dx) : oL;
                var nR = (c === 'ne' || c === 'se') ? Math.max(oL + 20, oR + dx) : oR;
                var nT = (c === 'nw' || c === 'ne') ? Math.min(oB - 14, oT + dy) : oT;
                var nB = (c === 'sw' || c === 'se') ? Math.max(oT + 14, oB + dy) : oB;
                var sW = (nR - nL) / Math.max(1, ob.bw);
                var sH = (nB - nT) / Math.max(1, ob.bh);
                var sc = Math.max(0.25, Math.min(4.2, (Math.abs(sW - 1) >= Math.abs(sH - 1)) ? sW : sH));
                var newSize = Math.max(16, Math.min(260, Math.round(pvDrag.origSize * sc)));
                el('wmSize').value = String(newSize);
                if (el('wmSizeVal')) el('wmSizeVal').textContent = String(newSize);
                var newW = ob.bw * (newSize / Math.max(1, pvDrag.origSize));
                var newH = ob.bh * (newSize / Math.max(1, pvDrag.origSize));
                var anchorCx = (c === 'nw' || c === 'sw') ? (oR - newW / 2) : (oL + newW / 2);
                var anchorCy = (c === 'nw' || c === 'ne') ? (oB - newH / 2) : (oT + newH / 2);
                wmCustomBox = {
                    cx: Math.max(0.04, Math.min(0.96, anchorCx / pvCanvas.width)),
                    cy: Math.max(0.04, Math.min(0.96, anchorCy / pvCanvas.height)),
                    wNorm: newW / pvCanvas.width,
                    hNorm: newH / pvCanvas.height
                };
            }
            updatePv();
        }
        function onPvUp() { pvDrag = null; }
        pvCanvas.addEventListener('touchstart', onPvDown, { passive: false });
        pvCanvas.addEventListener('touchmove', onPvMove, { passive: false });
        pvCanvas.addEventListener('touchend', onPvUp);
        pvCanvas.addEventListener('mousedown', onPvDown);
        pvCanvas.addEventListener('mousemove', onPvMove);
        pvCanvas.addEventListener('mouseup', onPvUp);

        if (el('wmFullPlaceBtn')) {
            el('wmFullPlaceBtn').onclick = function () {
                var opts = readOpts();
                if (opts.type === 'image' && !opts.img) { showError('Primero elige una imagen o logo'); return; }
                var pg = pages[pvIdx];
                var tmpC = document.createElement('canvas');
                var m = computeWatermarkBoxMetrics(tmpC.getContext('2d'), pg.width, pg.height, opts, 1);
                var initW = Math.max(0.1, Math.min(0.88, m.bw / pg.width));
                var initH = Math.max(0.05, Math.min(0.85, m.bh / pg.height));
                var baseSize = opts.size;
                openVisualPlacer({
                    title: 'Colocar Marca de Agua',
                    confirmLabel: '✓ Usar posición',
                    page: pg,
                    lockAspect: true,
                    initialBox: { cx: m.cx / pg.width, cy: m.cy / pg.height, wNorm: initW, hNorm: initH },
                    renderContent: function (inner, bst, fW) {
                        var ratio = bst.wNorm / Math.max(0.01, initW);
                        if (opts.type === 'image' && opts.img) {
                            inner.innerHTML = '';
                            var im = document.createElement('img');
                            im.src = opts.img.src;
                            im.style.cssText = 'width:100%;height:100%;object-fit:contain;opacity:' + opts.opacity + ';transform:rotate(' + opts.angle + 'deg);pointer-events:none;';
                            inner.appendChild(im);
                        } else {
                            var fontPx = Math.max(8, baseSize * ratio * (fW / pg.width));
                            inner.innerHTML = '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;overflow:visible;pointer-events:none;">' +
                                '<span style="font-family:Arial,sans-serif;font-weight:700;white-space:nowrap;color:' + escapeHtml(opts.color) + ';opacity:' + opts.opacity + ';font-size:' + fontPx.toFixed(1) + 'px;transform:rotate(' + opts.angle + 'deg);">' +
                                escapeHtml(opts.text) + '</span></div>';
                        }
                    },
                    onConfirm: function (res) {
                        var ratio = res.wNorm / Math.max(0.01, initW);
                        var newSize = Math.max(16, Math.min(260, Math.round(baseSize * ratio)));
                        el('wmSize').value = String(newSize);
                        if (el('wmSizeVal')) el('wmSizeVal').textContent = String(newSize);
                        wmCustomBox = { cx: res.cx, cy: res.cy, wNorm: res.wNorm, hNorm: res.hNorm };
                        updatePv();
                        showToast('Posición y tamaño actualizados', 'success');
                    }
                });
            };
        }

        el('wmType').onchange = function () {
            var isImg = el('wmType').value === 'image';
            el('wmTextGroup').style.display = isImg ? 'none' : 'block';
            el('wmImgGroup').style.display = isImg ? 'block' : 'none';
            wmCustomBox = null;
            updatePv();
        };
        el('wmPosition').onchange = function () {
            wmCustomBox = null;
            updatePv();
        };
        el('wmPickImgBtn').onclick = function () { watermarkImgInput.click(); };
        watermarkImgInput.onchange = function (e) {
            var f = e.target.files && e.target.files[0]; watermarkImgInput.value = '';
            if (!f) return;
            var r = new FileReader();
            r.onload = function (ev) {
                loadImage(ev.target.result).then(function (im) {
                    pendingWatermarkImg = im;
                    if (el('wmImgStatus')) el('wmImgStatus').textContent = f.name;
                    wmCustomBox = null;
                    updatePv();
                });
            };
            r.readAsDataURL(f);
        };
        ['wmText', 'wmSize', 'wmOpacity', 'wmAngle', 'wmColor'].forEach(function (id) {
            var node = el(id);
            if (node) node.addEventListener('input', function () {
                if (id === 'wmSize') {
                    if (el('wmSizeVal')) el('wmSizeVal').textContent = node.value;
                    if (wmCustomBox) {
                        // Mantener centro libre mientras se cambia tamaño desde el slider
                        wmCustomBox = { cx: wmCustomBox.cx, cy: wmCustomBox.cy };
                    }
                }
                if (id === 'wmOpacity' && el('wmOpacityVal')) el('wmOpacityVal').textContent = node.value;
                updatePv();
            });
        });
    }

    function applyWatermark() {
        var posVal = el('wmPosition').value;
        var opts = {
            type: el('wmType').value, text: el('wmText').value || 'MARCA', img: pendingWatermarkImg,
            size: parseInt(el('wmSize').value, 10) || 64,
            opacity: (parseInt(el('wmOpacity').value, 10) || 28) / 100,
            angle: parseInt(el('wmAngle').value, 10) || 0,
            color: el('wmColor').value || '#dc2626',
            position: posVal,
            customBox: posVal === 'diagonal' ? null : wmCustomBox
        };
        if (opts.type === 'image' && !opts.img) { showError('Primero elige una imagen o logo'); return; }
        var targets = resolveTargetIndexes('wmScope');
        if (!targets) return;
        closeToolModal();
        showProgress('Aplicando marca de agua...');
        var i = 0;
        function next() {
            if (i >= targets.length) {
                saveState(); refreshAllViews(); updateProgress(100, '¡Listo!');
                setTimeout(function () { hideProgress(); showToast('Marca de agua aplicada', 'success'); playSound('success'); }, 220);
                return;
            }
            var idx = targets[i], p = pages[idx];
            transformImage(p.dataUrl, function (ctx, w, h) { drawWatermarkOnCtx(ctx, w, h, opts, 1); }).then(function (url) {
                pages[idx] = Object.assign({}, p, { dataUrl: url, baseDataUrl: url, rasterDirty: true });
                i++; updateProgress((i / targets.length) * 94, 'Aplicando ' + i + '/' + targets.length + '...');
                return yieldFrame();
            }).then(next).catch(function () { i++; next(); });
        }
        next();
    }

    /* ── EDITAR 2: Numerar Páginas PRO (Prefijo, Portada, Pastilla y Vista Previa) ── */
    function drawPageNumOnCtx(ctx, w, h, text, opts, scaleRatio) {
        var sz = Math.max(8, opts.size * (scaleRatio || 1));
        ctx.save();
        ctx.font = 'bold ' + sz + 'px Arial, sans-serif';
        var margin = sz + 14 * (scaleRatio || 1);
        var y = opts.position.indexOf('top') === 0 ? margin : h - margin;
        var x = w / 2, align = 'center';
        if (opts.position.indexOf('left') >= 0) { x = margin; align = 'left'; }
        else if (opts.position.indexOf('right') >= 0) { x = w - margin; align = 'right'; }
        ctx.textAlign = align; ctx.textBaseline = 'middle';

        if (opts.pill) {
            var tw = ctx.measureText(text).width;
            var padX = sz * 0.5, padY = sz * 0.35;
            var rx = align === 'center' ? x - tw / 2 - padX : (align === 'left' ? x - padX : x - tw - padX);
            ctx.fillStyle = 'rgba(255,255,255,0.88)';
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(rx, y - sz / 2 - padY, tw + padX * 2, sz + padY * 2, sz * 0.4)
                : ctx.rect(rx, y - sz / 2 - padY, tw + padX * 2, sz + padY * 2);
            ctx.fill();
        }
        ctx.fillStyle = opts.color;
        ctx.fillText(text, x, y);
        ctx.restore();
    }

    function openPageNumbersTool() {
        var html =
            '<div class="preview-box"><canvas id="pnPreview"></canvas></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="pnFormat">Formato:</label>' +
            '<select id="pnFormat"><option value="num">1, 2, 3...</option><option value="page">Página 1</option>' +
            '<option value="of" selected>1 / N</option><option value="pageof">Página 1 de N</option></select></div>' +
            '<div class="form-group"><label for="pnPosition">Posición:</label>' +
            '<select id="pnPosition"><option value="bottom-center" selected>Inferior Centro</option>' +
            '<option value="bottom-right">Inferior Derecha</option><option value="bottom-left">Inferior Izquierda</option>' +
            '<option value="top-center">Superior Centro</option><option value="top-right">Superior Derecha</option><option value="top-left">Superior Izquierda</option></select></div></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="pnPrefix">Prefijo:</label><input type="text" id="pnPrefix" placeholder="Ej: Doc - "></div>' +
            '<div class="form-group"><label for="pnStart">Iniciar en:</label><input type="number" id="pnStart" value="1" min="0"></div></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="pnSize">Tamaño:</label><input type="number" id="pnSize" value="30" min="10" max="90"></div>' +
            '<div class="form-group"><label for="pnColor">Color:</label><input type="color" id="pnColor" value="#1e293b"></div></div>' +
            '<label class="checkbox-line"><input type="checkbox" id="pnSkipFirst"> Omitir primera página (portada)</label>' +
            '<label class="checkbox-line"><input type="checkbox" id="pnPill" checked> Fondo blanco sutil (mejor lectura)</label>';
        openToolModal('🔢 Numerar Páginas', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Aplicar', class: 'btn-primary', action: 'apply', handler: applyPageNumbers }
        ]);

        var pvIdx = getTargetPreviewIndex(), sample = null, cv = el('pnPreview');
        function makeText(num, total) {
            var pre = el('pnPrefix').value || '';
            var fmt = el('pnFormat').value;
            var base = fmt === 'page' ? ('Página ' + num) : fmt === 'of' ? (num + ' / ' + total) : fmt === 'pageof' ? ('Página ' + num + ' de ' + total) : String(num);
            return pre + base;
        }
        function updatePv() {
            if (!sample || !cv) return;
            cv.width = sample.width; cv.height = sample.height;
            var ctx = cv.getContext('2d'); ctx.drawImage(sample, 0, 0);
            var st = parseInt(el('pnStart').value, 10); if (isNaN(st)) st = 1;
            drawPageNumOnCtx(ctx, cv.width, cv.height, makeText(st + pvIdx, st + pages.length - 1), {
                position: el('pnPosition').value, size: parseInt(el('pnSize').value, 10) || 30,
                color: el('pnColor').value || '#1e293b', pill: el('pnPill').checked
            }, cv.width / pages[pvIdx].width);
        }
        makePreviewSample(pages[pvIdx].dataUrl, 360).then(function (s) { sample = s; updatePv(); });
        ['pnFormat', 'pnPosition', 'pnPrefix', 'pnStart', 'pnSize', 'pnColor', 'pnPill'].forEach(function (id) {
            if (el(id)) el(id).addEventListener('input', updatePv);
            if (el(id)) el(id).addEventListener('change', updatePv);
        });
    }

    function applyPageNumbers() {
        var fmt = el('pnFormat').value, pre = el('pnPrefix').value || '';
        var opts = {
            position: el('pnPosition').value, size: parseInt(el('pnSize').value, 10) || 30,
            color: el('pnColor').value || '#1e293b', pill: el('pnPill').checked
        };
        var start = parseInt(el('pnStart').value, 10); if (isNaN(start)) start = 1;
        var skipFirst = el('pnSkipFirst').checked;
        closeToolModal();
        showProgress('Numerando páginas...');
        var total = pages.length, i = 0, lastNum = start + total - 1 - (skipFirst ? 1 : 0);
        function next() {
            if (i >= total) {
                saveState(); refreshAllViews(); updateProgress(100, '¡Listo!');
                setTimeout(function () { hideProgress(); showToast('Páginas numeradas', 'success'); playSound('success'); }, 220);
                return;
            }
            if (skipFirst && i === 0) { i++; next(); return; }
            var idx = i, p = pages[idx];
            var num = start + idx - (skipFirst ? 1 : 0);
            var text = pre + (fmt === 'page' ? ('Página ' + num) : fmt === 'of' ? (num + ' / ' + lastNum) : fmt === 'pageof' ? ('Página ' + num + ' de ' + lastNum) : String(num));
            transformImage(p.dataUrl, function (ctx, w, h) { drawPageNumOnCtx(ctx, w, h, text, opts, 1); }).then(function (url) {
                pages[idx] = { dataUrl: url, width: p.width, height: p.height, rotation: p.rotation || 0 };
                i++; updateProgress((i / total) * 94, 'Numerando ' + i + '/' + total + '...');
                return yieldFrame();
            }).then(next).catch(function () { i++; next(); });
        }
        next();
    }

    /* ── EDITAR 3: Firma Digital PRO (Transparente + Colocación Libre con 4 Esquinas) ── */
    function openSignatureTool() {
        var html =
            '<div class="form-group"><label>Dibuja tu firma (fondo transparente):</label>' +
            '<canvas id="signatureCanvas" class="signature-canvas" width="520" height="190"></canvas></div>' +
            '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:10px;">' +
            '<div class="ink-swatches" aria-label="Color de tinta">' +
            '<button type="button" class="ink-swatch active" data-ink="#0f172a" style="background:#0f172a" aria-label="Negro"></button>' +
            '<button type="button" class="ink-swatch" data-ink="#1d4ed8" style="background:#1d4ed8" aria-label="Azul tinta"></button>' +
            '<button type="button" class="ink-swatch" data-ink="#b91c1c" style="background:#b91c1c" aria-label="Rojo"></button>' +
            '<button type="button" class="ink-swatch" data-ink="#15803d" style="background:#15803d" aria-label="Verde"></button></div>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-sm btn-secondary" id="clearSigBtn">Limpiar</button>' +
            '<button type="button" class="btn btn-sm btn-info" id="importSigBtn">Imagen</button>' +
            '<button type="button" class="btn btn-sm btn-teal" id="loadSigBtn">Cargar</button></div></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="sigStroke">Grosor de trazo: <span id="sigStrokeVal">3</span>px</label><input type="range" id="sigStroke" min="1" max="10" value="3"></div>' +
            '<div class="form-group"><label for="sigScope">Aplicar a:</label>' +
            '<select id="sigScope"><option value="current">Solo página actual</option><option value="selected">Seleccionadas</option><option value="all">Todas</option></select></div></div>' +
            '<div class="vp-sig-callout">Al tocar <strong>Colocar en página</strong>, podrás arrastrar tu firma libremente sobre el documento y ajustar su tamaño desde las 4 esquinas antes de aplicarla.</div>';
        openToolModal('✍️ Firma Digital', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Guardar Firma', class: 'btn-info', action: 'save', handler: saveSignature },
            { label: 'Colocar en página →', class: 'btn-primary', action: 'apply', handler: launchSignaturePlacer }
        ]);
        initSignatureCanvas();
    }

    function initSignatureCanvas() {
        var canvas = el('signatureCanvas'); if (!canvas) return;
        var ctx = canvas.getContext('2d');
        var ink = '#0f172a', stroke = 3, drawing = false, lx = 0, ly = 0;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        function pos(e) {
            var r = canvas.getBoundingClientRect(), p = (e.touches && e.touches[0]) ? e.touches[0] : e;
            return { x: (p.clientX - r.left) * (canvas.width / r.width), y: (p.clientY - r.top) * (canvas.height / r.height) };
        }
        function start(e) { e.preventDefault(); drawing = true; var p = pos(e); lx = p.x; ly = p.y; }
        function move(e) {
            if (!drawing) return; e.preventDefault();
            var p = pos(e);
            ctx.strokeStyle = ink; ctx.lineWidth = stroke; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(p.x, p.y); ctx.stroke();
            lx = p.x; ly = p.y;
        }
        function end() { drawing = false; }
        canvas.addEventListener('mousedown', start); canvas.addEventListener('mousemove', move);
        canvas.addEventListener('mouseup', end); canvas.addEventListener('mouseout', end);
        canvas.addEventListener('touchstart', start, { passive: false }); canvas.addEventListener('touchmove', move, { passive: false });
        canvas.addEventListener('touchend', end);

        toolModalContent.querySelectorAll('.ink-swatch').forEach(function (sw) {
            sw.onclick = function () {
                ink = sw.getAttribute('data-ink');
                toolModalContent.querySelectorAll('.ink-swatch').forEach(function (s) { s.classList.remove('active'); });
                sw.classList.add('active');
            };
        });
        el('sigStroke').oninput = function () { stroke = parseInt(this.value, 10) || 3; el('sigStrokeVal').textContent = stroke; };
        el('clearSigBtn').onclick = function () { ctx.clearRect(0, 0, canvas.width, canvas.height); };
        el('importSigBtn').onclick = function () { sigImgInput.click(); };
        sigImgInput.onchange = function (e) {
            var f = e.target.files && e.target.files[0]; sigImgInput.value = ''; if (!f) return;
            var r = new FileReader();
            r.onload = function (ev) {
                loadImage(ev.target.result).then(function (img) {
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    var s = Math.min(canvas.width / img.width, canvas.height / img.height);
                    var dw = img.width * s, dh = img.height * s;
                    ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
                });
            };
            r.readAsDataURL(f);
        };
        el('loadSigBtn').onclick = function () {
            try {
                var saved = localStorage.getItem('eenigmapdf-signature');
                if (!saved) { showToast('Sin firma guardada', 'info'); return; }
                loadImage(saved).then(function (img) {
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    showToast('Firma cargada', 'success');
                });
            } catch (err) { showToast('Error al cargar', 'error'); }
        };
    }

    function saveSignature() {
        var c = el('signatureCanvas'); if (!c) return;
        try { localStorage.setItem('eenigmapdf-signature', c.toDataURL('image/png')); showToast('Firma guardada', 'success'); }
        catch (e) { showError('No se pudo guardar la firma'); }
    }

    function launchSignaturePlacer() {
        var c = el('signatureCanvas'); if (!c) return;
        var trimmed = trimCanvasAlpha(c);
        if (!trimmed) { showError('Primero dibuja o carga tu firma'); return; }
        var targets = resolveTargetIndexes('sigScope');
        if (!targets) return;
        var previewPage = pages[targets[0]] || pages[getTargetPreviewIndex()];
        if (!previewPage) return;

        var initW = 0.34;
        var pageAsp = (previewPage.width || 1200) / Math.max(1, previewPage.height || 1600);
        var initH = Math.max(0.05, Math.min(0.45, (initW * pageAsp) / Math.max(0.15, trimmed.aspect)));

        openVisualPlacer({
            title: 'Colocar Firma en Página',
            confirmLabel: '✓ Aplicar firma',
            page: previewPage,
            lockAspect: true,
            initialBox: { cx: 0.65, cy: 0.80, wNorm: initW, hNorm: initH },
            renderContent: function (inner) {
                if (!inner.firstChild) {
                    var im = document.createElement('img');
                    im.src = trimmed.dataUrl;
                    im.style.cssText = 'width:100%;height:100%;object-fit:contain;pointer-events:none;display:block;';
                    inner.appendChild(im);
                }
            },
            onConfirm: function (box) {
                stampSignatureAtBox(trimmed.dataUrl, targets, box);
            }
        });
    }

    function stampSignatureAtBox(sigUrl, targets, box) {
        closeToolModal();
        showProgress('Aplicando firma...');
        loadImage(sigUrl).then(function (sigImg) {
            var asp = sigImg.width / Math.max(1, sigImg.height);
            var i = 0;
            function next() {
                if (i >= targets.length) {
                    saveState(); refreshAllViews(); updateProgress(100, '¡Listo!');
                    setTimeout(function () { hideProgress(); showToast('Firma aplicada', 'success'); playSound('success'); }, 220);
                    return;
                }
                var idx = targets[i], p = pages[idx];
                transformImage(p.dataUrl, function (ctx, w, h) {
                    var dw = box.wNorm * w;
                    var dh = dw / asp;
                    ctx.drawImage(sigImg, box.cx * w - dw / 2, box.cy * h - dh / 2, dw, dh);
                }).then(function (url) {
                    pages[idx] = Object.assign({}, p, { dataUrl: url, baseDataUrl: url, rasterDirty: true });
                    i++; updateProgress((i / targets.length) * 94, 'Firmando ' + i + '/' + targets.length + '...');
                    return yieldFrame();
                }).then(next).catch(function () { i++; next(); });
            }
            next();
        }).catch(function () { hideProgress(); showError('Error al aplicar la firma'); });
    }

    /* ── EDITAR 4: Filtros y Escaneo PRO (Vista previa en vivo + Escaneo nítido) ── */
    function applyFilterToPixels(ctx, w, h, type, brightness, contrast, threshold) {
        var imgData = ctx.getImageData(0, 0, w, h);
        if (window.EEnigmaTurbo && window.EEnigmaTurbo.isReady() &&
            window.EEnigmaTurbo.applyPageFilter(imgData.data, w, h, type, brightness, contrast, threshold)) {
            ctx.putImageData(imgData, 0, 0);
            return;
        }
        var d = imgData.data, k, r, g, b, avg;
        var cFactor = (259 * (contrast + 255)) / (255 * (259 - contrast));
        var bOff = brightness * 2.55;
        for (k = 0; k < d.length; k += 4) {
            r = d[k]; g = d[k + 1]; b = d[k + 2];
            if (type === 'scan') {
                avg = r * 0.299 + g * 0.587 + b * 0.114;
                var boosted = (avg - 128) * 1.45 + 150;
                r = g = b = boosted > 210 ? 255 : Math.max(0, boosted * 0.92);
            } else if (type === 'grayscale') {
                avg = r * 0.299 + g * 0.587 + b * 0.114; r = g = b = avg;
            } else if (type === 'bw') {
                avg = r * 0.299 + g * 0.587 + b * 0.114; r = g = b = avg >= threshold ? 255 : 0;
            } else if (type === 'invert') {
                r = 255 - r; g = 255 - g; b = 255 - b;
            } else if (type === 'sepia') {
                var nr = r * 0.393 + g * 0.769 + b * 0.189;
                var ng = r * 0.349 + g * 0.686 + b * 0.168;
                var nb = r * 0.272 + g * 0.534 + b * 0.131;
                r = nr; g = ng; b = nb;
            }
            if (brightness !== 0) { r += bOff; g += bOff; b += bOff; }
            if (contrast !== 0) { r = cFactor * (r - 128) + 128; g = cFactor * (g - 128) + 128; b = cFactor * (b - 128) + 128; }
            d[k] = Math.max(0, Math.min(255, r));
            d[k + 1] = Math.max(0, Math.min(255, g));
            d[k + 2] = Math.max(0, Math.min(255, b));
        }
        ctx.putImageData(imgData, 0, 0);
    }

    function openFiltersTool() {
        var html =
            '<div class="preview-box"><canvas id="flPreview"></canvas></div>' +
            '<div class="form-group"><label for="filterType">Preajuste:</label>' +
            '<select id="filterType">' +
            '<option value="none">Original (solo brillo/contraste)</option>' +
            '<option value="scan" selected>📄 Escaneo Nítido (fondo limpio)</option>' +
            '<option value="grayscale">Escala de Grises</option>' +
            '<option value="bw">Blanco y Negro</option>' +
            '<option value="sepia">Sepia</option>' +
            '<option value="invert">Invertir Colores</option></select></div>' +
            '<div class="form-group" id="flThreshGroup" style="display:none;"><label for="flThresh">Umbral B&N: <span id="flThreshVal">140</span></label><input type="range" id="flThresh" min="40" max="220" value="140"></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="flBright">Brillo: <span id="flBrightVal">0</span></label><input type="range" id="flBright" min="-80" max="80" value="0"></div>' +
            '<div class="form-group"><label for="flContrast">Contraste: <span id="flContrastVal">0</span></label><input type="range" id="flContrast" min="-80" max="80" value="0"></div></div>' +
            '<div class="form-group"><label for="filterScope">Aplicar a:</label>' +
            '<select id="filterScope"><option value="all">Todas</option><option value="selected">Seleccionadas</option><option value="current">Actual</option></select></div>';
        openToolModal('🎨 Filtros y Escaneo', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Aplicar', class: 'btn-primary', action: 'apply', handler: applyFilter }
        ]);
        var pvIdx = getTargetPreviewIndex(), sample = null, cv = el('flPreview');
        function updatePv() {
            if (!sample || !cv) return;
            cv.width = sample.width; cv.height = sample.height;
            var ctx = cv.getContext('2d'); ctx.drawImage(sample, 0, 0);
            applyFilterToPixels(ctx, cv.width, cv.height, el('filterType').value,
                parseInt(el('flBright').value, 10) || 0,
                parseInt(el('flContrast').value, 10) || 0,
                parseInt(el('flThresh').value, 10) || 140);
        }
        makePreviewSample(pages[pvIdx].dataUrl, 340).then(function (s) { sample = s; updatePv(); });
        el('filterType').onchange = function () { el('flThreshGroup').style.display = this.value === 'bw' ? 'block' : 'none'; updatePv(); };
        el('flBright').oninput = function () { el('flBrightVal').textContent = this.value; updatePv(); };
        el('flContrast').oninput = function () { el('flContrastVal').textContent = this.value; updatePv(); };
        el('flThresh').oninput = function () { el('flThreshVal').textContent = this.value; updatePv(); };
    }

    function applyFilter() {
        var type = el('filterType').value;
        var br = parseInt(el('flBright').value, 10) || 0;
        var ct = parseInt(el('flContrast').value, 10) || 0;
        var th = parseInt(el('flThresh').value, 10) || 140;
        var targets = resolveTargetIndexes('filterScope');
        if (!targets) return;
        closeToolModal();
        showProgress('Aplicando filtro...');
        var firstPage = pages[targets[0]];
        var spyHud = (window.EEnigmaSpyScan && window.EEnigmaSpyScan.openOverlay)
            ? window.EEnigmaSpyScan.openOverlay({
                title: 'WASM.FILTER // REALCE ÓPTICO DUAL-ENGINE',
                subtitle: 'RUST LUT-256 + BLOOD.WASM · ' + targets.length + ' PÁG(S)',
                imageUrl: firstPage ? firstPage.dataUrl : null,
                tagPrefix: 'LUT',
                logs: [
                    '[01] CALIBRANDO KERNEL DE FILTRO (' + String(type).toUpperCase() + ')...',
                    '[02] BRILLO=' + br + ' · CONTRASTE=' + ct + ' · UMBRAL=' + th + ' · OBJETIVO=' + targets.length + ' PÁG(S)'
                ]
            })
            : null;
        var i = 0;
        function next() {
            if (i >= targets.length) {
                saveState(); refreshAllViews(); updateProgress(100, '¡Listo!');
                var finishP = spyHud
                    ? spyHud.finish('[04] ✓ FILTRO APLICADO A ' + targets.length + ' PÁGINA(S)', 340)
                    : Promise.resolve();
                finishP.then(function () { hideProgress(); showToast('Filtro aplicado', 'success'); playSound('success'); });
                return;
            }
            var idx = targets[i], p = pages[idx];
            transformImage(p.dataUrl, function (ctx, w, h) { applyFilterToPixels(ctx, w, h, type, br, ct, th); }).then(function (url) {
                pages[idx] = { dataUrl: url, width: p.width, height: p.height, rotation: p.rotation || 0 };
                i++;
                var pct = (i / targets.length) * 94;
                updateProgress(pct, 'Filtrando ' + i + '/' + targets.length + '...');
                if (spyHud) spyHud.setProgress(pct, '[03] PROCESANDO PÁGINA ' + (idx + 1) + ' (' + i + '/' + targets.length + ')...');
                return yieldFrame();
            }).then(next).catch(function () { i++; next(); });
        }
        next();
    }

    /* ── EDITAR 5: Rotación Libre PRO (Preajustes + Vista Previa) ── */
    function openRotateAngleTool() {
        var html =
            '<div class="preview-box"><canvas id="rotPreview"></canvas></div>' +
            '<div class="preset-chips">' +
            '<button type="button" class="preset-chip" data-ang="-90">−90°</button>' +
            '<button type="button" class="preset-chip active" data-ang="90">+90°</button>' +
            '<button type="button" class="preset-chip" data-ang="180">180°</button>' +
            '<button type="button" class="preset-chip" data-ang="45">45°</button>' +
            '<button type="button" class="preset-chip" data-ang="0">0°</button></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="rotAngle">Ángulo (°):</label><input type="number" id="rotAngle" value="90" min="-360" max="360"></div>' +
            '<div class="form-group"><label for="rotBg">Fondo:</label><input type="color" id="rotBg" value="#ffffff"></div>' +
            '<div class="form-group"><label for="rotScope">Aplicar a:</label>' +
            '<select id="rotScope"><option value="selected">Seleccionadas</option><option value="current">Actual</option><option value="all">Todas</option></select></div></div>';
        openToolModal('📐 Rotación Libre', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Aplicar', class: 'btn-primary', action: 'apply', handler: applyRotateAngle }
        ]);
        var pvIdx = getTargetPreviewIndex(), sample = null, cv = el('rotPreview');
        function updatePv() {
            if (!sample || !cv) return;
            var ang = parseFloat(el('rotAngle').value) || 0, bg = el('rotBg').value || '#fff';
            var rad = ang * Math.PI / 180, s = Math.abs(Math.sin(rad)), c = Math.abs(Math.cos(rad));
            cv.width = Math.max(1, Math.floor(sample.width * c + sample.height * s));
            cv.height = Math.max(1, Math.floor(sample.width * s + sample.height * c));
            var ctx = cv.getContext('2d');
            ctx.fillStyle = bg; ctx.fillRect(0, 0, cv.width, cv.height);
            ctx.translate(cv.width / 2, cv.height / 2); ctx.rotate(rad);
            ctx.drawImage(sample, -sample.width / 2, -sample.height / 2);
        }
        makePreviewSample(pages[pvIdx].dataUrl, 240).then(function (s) { sample = s; updatePv(); });
        toolModalContent.querySelectorAll('[data-ang]').forEach(function (btn) {
            btn.onclick = function () {
                el('rotAngle').value = btn.getAttribute('data-ang');
                toolModalContent.querySelectorAll('[data-ang]').forEach(function (b) { b.classList.remove('active'); });
                btn.classList.add('active'); updatePv();
            };
        });
        el('rotAngle').oninput = updatePv; el('rotBg').oninput = updatePv;
    }

    function applyRotateAngle() {
        var angle = parseFloat(el('rotAngle').value) || 0, bg = el('rotBg').value || '#ffffff';
        var targets = resolveTargetIndexes('rotScope'); if (!targets) return;
        closeToolModal(); showProgress('Rotando páginas...');
        var i = 0;
        function next() {
            if (i >= targets.length) {
                saveState(); refreshAllViews(); updateProgress(100, '¡Listo!');
                setTimeout(function () { hideProgress(); showToast('Rotación aplicada', 'success'); playSound('success'); }, 220);
                return;
            }
            var idx = targets[i];
            rotatePageImage(pages[idx], angle, bg).then(function (res) {
                pages[idx] = res; i++; updateProgress((i / targets.length) * 94, 'Rotando ' + i + '/' + targets.length + '...');
                return yieldFrame();
            }).then(next).catch(function () { i++; next(); });
        }
        next();
    }

    /* ── EDITAR 6: NUEVA — Recortar Márgenes con Vista Previa ── */
    function openCropTool() {
        var html =
            '<div class="preview-box"><canvas id="cropPreview"></canvas></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="cropTop">Superior: <span id="cropTopVal">5</span>%</label><input type="range" id="cropTop" min="0" max="40" value="5"></div>' +
            '<div class="form-group"><label for="cropBottom">Inferior: <span id="cropBottomVal">5</span>%</label><input type="range" id="cropBottom" min="0" max="40" value="5"></div></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="cropLeft">Izquierda: <span id="cropLeftVal">5</span>%</label><input type="range" id="cropLeft" min="0" max="40" value="5"></div>' +
            '<div class="form-group"><label for="cropRight">Derecha: <span id="cropRightVal">5</span>%</label><input type="range" id="cropRight" min="0" max="40" value="5"></div></div>' +
            '<div class="form-group"><label for="cropScope">Aplicar a:</label>' +
            '<select id="cropScope"><option value="all">Todas</option><option value="selected">Seleccionadas</option><option value="current">Actual</option></select></div>';
        openToolModal('✂️ Recortar Márgenes', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Recortar', class: 'btn-primary', action: 'apply', handler: applyCrop }
        ]);
        var pvIdx = getTargetPreviewIndex(), sample = null, cv = el('cropPreview');
        function updatePv() {
            if (!sample || !cv) return;
            cv.width = sample.width; cv.height = sample.height;
            var ctx = cv.getContext('2d'); ctx.drawImage(sample, 0, 0);
            var t = (parseInt(el('cropTop').value, 10) || 0) / 100;
            var b = (parseInt(el('cropBottom').value, 10) || 0) / 100;
            var l = (parseInt(el('cropLeft').value, 10) || 0) / 100;
            var r = (parseInt(el('cropRight').value, 10) || 0) / 100;
            var x = cv.width * l, y = cv.height * t;
            var rw = cv.width * (1 - l - r), rh = cv.height * (1 - t - b);
            ctx.fillStyle = 'rgba(15,23,42,0.45)';
            ctx.fillRect(0, 0, cv.width, y);
            ctx.fillRect(0, y + rh, cv.width, cv.height - (y + rh));
            ctx.fillRect(0, y, x, rh);
            ctx.fillRect(x + rw, y, cv.width - (x + rw), rh);
            ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 3; ctx.strokeRect(x, y, rw, rh);
        }
        makePreviewSample(pages[pvIdx].dataUrl, 340).then(function (s) { sample = s; updatePv(); });
        ['Top', 'Bottom', 'Left', 'Right'].forEach(function (k) {
            el('crop' + k).oninput = function () { el('crop' + k + 'Val').textContent = this.value; updatePv(); };
        });
    }

    function applyCrop() {
        var t = (parseInt(el('cropTop').value, 10) || 0) / 100;
        var b = (parseInt(el('cropBottom').value, 10) || 0) / 100;
        var l = (parseInt(el('cropLeft').value, 10) || 0) / 100;
        var r = (parseInt(el('cropRight').value, 10) || 0) / 100;
        if (l + r >= 0.9 || t + b >= 0.9) { showError('Recorte demasiado grande'); return; }
        var targets = resolveTargetIndexes('cropScope'); if (!targets) return;
        closeToolModal(); showProgress('Recortando páginas...');
        var i = 0;
        function next() {
            if (i >= targets.length) {
                saveState(); refreshAllViews(); updateProgress(100, '¡Listo!');
                setTimeout(function () { hideProgress(); showToast('Márgenes recortados', 'success'); playSound('success'); }, 220);
                return;
            }
            var idx = targets[i], p = pages[idx];
            loadImage(p.dataUrl).then(function (img) {
                var sx = Math.floor(img.width * l), sy = Math.floor(img.height * t);
                var sw = Math.max(10, Math.floor(img.width * (1 - l - r)));
                var sh = Math.max(10, Math.floor(img.height * (1 - t - b)));
                var c = document.createElement('canvas'); c.width = sw; c.height = sh;
                c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
                var out = c.toDataURL('image/jpeg', DEFAULT_JPEG_QUALITY);
                releaseCanvas(c);
                pages[idx] = { dataUrl: out, width: sw, height: sh, rotation: 0 };
                i++; updateProgress((i / targets.length) * 94, 'Recortando ' + i + '/' + targets.length + '...');
                return yieldFrame();
            }).then(next).catch(function () { i++; next(); });
        }
        next();
    }

    /* ── EDITAR 7: NUEVA — Duplicar Páginas ── */
    function openDuplicateTool() {
        var selCount = getSelectedIndexes().length;
        var html =
            '<p>Duplica páginas conservando su orden y calidad.</p>' +
            '<div class="form-group"><label for="dupScope">Qué duplicar:</label>' +
            '<select id="dupScope">' +
            (selCount > 0 ? '<option value="selected" selected>Seleccionadas (' + selCount + ')</option>' : '') +
            '<option value="current">Página actual (pág. ' + (currentPageVisible + 1) + ')</option>' +
            '<option value="all">Todo el documento (' + pages.length + ')</option></select></div>';
        openToolModal('📋 Duplicar Páginas', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Duplicar', class: 'btn-primary', action: 'go', handler: function () {
                var idxs = resolveTargetIndexes('dupScope'); closeToolModal();
                if (idxs) duplicateIndexes(idxs);
            }}
        ]);
    }

    /* ── DOC 1: Dividir PDF PRO (Cada pág / Cada N / K partes iguales) ── */
    function openSplitTool() {
        var html =
            '<div class="form-group"><label for="splitPrefix">Prefijo de salida:</label><input type="text" id="splitPrefix" value="' + escapeHtml(sourceFilename) + '_parte"></div>' +
            '<div class="form-group"><label for="splitMethod">Método:</label>' +
            '<select id="splitMethod"><option value="each">Cada página en un PDF</option>' +
            '<option value="every" selected>Cada N páginas</option>' +
            '<option value="parts">Dividir en K partes iguales</option></select></div>' +
            '<div class="form-group" id="splitNGroup"><label for="splitN" id="splitNLabel">Páginas por archivo:</label><input type="number" id="splitN" value="2" min="1" max="' + pages.length + '"></div>';
        openToolModal('✂️ Dividir PDF', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Dividir y Guardar', class: 'btn-primary', action: 'apply', handler: applySplit }
        ]);
        var m = el('splitMethod'), g = el('splitNGroup'), lbl = el('splitNLabel');
        m.onchange = function () {
            g.style.display = m.value === 'each' ? 'none' : 'block';
            lbl.textContent = m.value === 'parts' ? 'Número de partes:' : 'Páginas por archivo:';
        };
    }

    function applySplit() {
        if (!libsReady()) return;
        var method = el('splitMethod').value;
        var n = Math.max(1, parseInt(el('splitN').value, 10) || 2);
        var prefix = (el('splitPrefix').value || 'EEnigmaPDF_parte').trim();
        var ranges = [];
        if (method === 'each') {
            for (var i = 0; i < pages.length; i++) ranges.push([i, i]);
        } else if (method === 'every') {
            for (var j = 0; j < pages.length; j += n) ranges.push([j, Math.min(j + n - 1, pages.length - 1)]);
        } else {
            var k = Math.min(pages.length, n), size = Math.ceil(pages.length / k);
            for (var p = 0; p < pages.length; p += size) ranges.push([p, Math.min(p + size - 1, pages.length - 1)]);
        }
        closeToolModal();
        showProgress('Dividiendo en ' + ranges.length + ' PDF(s)...');
        var idx = 0;
        function next() {
            if (idx >= ranges.length) {
                updateProgress(100, '¡Completado!');
                setTimeout(function () { hideProgress(); showToast(ranges.length + ' PDF(s) en cola de guardado', 'success'); playSound('success'); }, 240);
                return;
            }
            var r = ranges[idx];
            updateProgress((idx / ranges.length) * 94, 'Generando parte ' + (idx + 1) + '/' + ranges.length + '...');
            buildPdfBytes(pages.slice(r[0], r[1] + 1)).then(function (bytes) {
                deliverBytes(bytes, prefix + '_' + (idx + 1), 'pdf', 'application/pdf');
                idx++; return yieldFrame();
            }).then(next).catch(function (err) { hideProgress(); showError('Error al dividir: ' + err.message); });
        }
        next();
    }

    /* ── DOC 2: Dividir por Rangos PRO (+ Restante) ── */
    function openSplitRangesTool() {
        var html =
            '<p>Define rangos personalizados (1 a ' + pages.length + '):</p>' +
            '<div id="rangesContainer"></div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="add-range-btn" id="addRangeBtn" style="flex:1;">➕ Agregar rango</button>' +
            '<button type="button" class="add-range-btn" id="addRestBtn" style="flex:1;">↦ Agregar restante</button></div>';
        openToolModal('📊 Dividir por Rangos', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Dividir y Guardar', class: 'btn-primary', action: 'split', handler: executeSplitRanges }
        ]);
        var container = el('rangesContainer');
        el('addRangeBtn').onclick = function () { addRangeItem(container); };
        el('addRestBtn').onclick = function () {
            var lastEnd = 0;
            container.querySelectorAll('.range-end').forEach(function (inp) {
                var v = parseInt(inp.value, 10); if (!isNaN(v) && v > lastEnd) lastEnd = v;
            });
            if (lastEnd >= pages.length) { showToast('Ya cubriste hasta la última página', 'info'); return; }
            addRangeItem(container, lastEnd + 1, pages.length, 'Restante');
        };
        addRangeItem(container, 1, Math.min(pages.length, Math.max(1, Math.ceil(pages.length / 2))), 'Parte_1');
    }

    function addRangeItem(container, defS, defE, defN) {
        var div = document.createElement('div'); div.className = 'range-item';
        div.innerHTML =
            '<input type="number" class="range-start" placeholder="Desde" min="1" max="' + pages.length + '" value="' + (defS || '') + '">' +
            '<span>—</span>' +
            '<input type="number" class="range-end" placeholder="Hasta" min="1" max="' + pages.length + '" value="' + (defE || '') + '">' +
            '<input type="text" class="range-name" placeholder="Nombre" value="' + escapeHtml(defN || '') + '">' +
            '<button type="button" class="range-remove" aria-label="Quitar rango">✕</button>';
        div.querySelector('.range-remove').onclick = function () { div.remove(); };
        container.appendChild(div);
    }

    function executeSplitRanges() {
        if (!libsReady()) return;
        var items = el('rangesContainer').querySelectorAll('.range-item');
        var ranges = [], valid = true;
        items.forEach(function (item, i) {
            var s = parseInt(item.querySelector('.range-start').value, 10);
            var e = parseInt(item.querySelector('.range-end').value, 10);
            var nm = item.querySelector('.range-name').value.trim() || ('Rango_' + (i + 1));
            if (isNaN(s) || isNaN(e) || s < 1 || e > pages.length || s > e) { valid = false; return; }
            ranges.push({ start: s - 1, end: e - 1, name: nm });
        });
        if (!valid || ranges.length === 0) { showError('Rangos inválidos (usa 1 a ' + pages.length + ').'); return; }
        closeToolModal(); showProgress('Dividiendo por rangos...');
        var k = 0;
        function next() {
            if (k >= ranges.length) {
                updateProgress(100, '¡Completado!');
                setTimeout(function () { hideProgress(); showToast(ranges.length + ' PDF(s) preparados', 'success'); playSound('success'); }, 240);
                return;
            }
            var r = ranges[k];
            updateProgress((k / ranges.length) * 94, 'Generando "' + r.name + '"...');
            buildPdfBytes(pages.slice(r.start, r.end + 1)).then(function (bytes) {
                deliverBytes(bytes, r.name, 'pdf', 'application/pdf');
                k++; return yieldFrame();
            }).then(next).catch(function (err) { hideProgress(); showError('Error al dividir: ' + err.message); });
        }
        next();
    }

    /* ── DOC 3: Extraer Páginas PRO (Pares, Impares, Vert., Horiz., Rango) ── */
    function openExtractTool() {
        var html =
            '<div class="preset-chips">' +
            '<button type="button" class="preset-chip" id="extOdd">Impares</button>' +
            '<button type="button" class="preset-chip" id="extEven">Pares</button>' +
            '<button type="button" class="preset-chip" id="extPor">Verticales</button>' +
            '<button type="button" class="preset-chip" id="extLand">Horizontales</button></div>' +
            '<div class="form-group"><label for="extractName">Nombre de salida:</label><input type="text" id="extractName" value="' + escapeHtml(sourceFilename) + '_extraido"></div>' +
            '<div class="form-group"><label for="extractRanges">Rangos (ej: 1-3, 5, 7-9):</label>' +
            '<input type="text" id="extractRanges" placeholder="Vacío = usar selección (' + getSelectedIndexes().length + ')"></div>';
        openToolModal('📤 Extraer Páginas', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Extraer PDF', class: 'btn-primary', action: 'apply', handler: applyExtract }
        ]);
        function fill(list) { el('extractRanges').value = list.map(function (i) { return i + 1; }).join(', '); }
        el('extOdd').onclick = function () { fill(pages.map(function (_, i) { return i; }).filter(function (i) { return i % 2 === 0; })); };
        el('extEven').onclick = function () { fill(pages.map(function (_, i) { return i; }).filter(function (i) { return i % 2 === 1; })); };
        el('extPor').onclick = function () { fill(pages.map(function (_, i) { return i; }).filter(function (i) { return !isLandscape(pages[i]); })); };
        el('extLand').onclick = function () { fill(pages.map(function (_, i) { return i; }).filter(function (i) { return isLandscape(pages[i]); })); };
    }

    function parseRangeString(str, max) {
        var out = [];
        str.split(',').forEach(function (part) {
            var p = part.trim(); if (!p) return;
            if (p.indexOf('-') >= 0) {
                var b = p.split('-'), s = parseInt(b[0], 10) - 1, e = parseInt(b[1], 10) - 1;
                if (!isNaN(s) && !isNaN(e) && s <= e) for (var i = s; i <= e; i++) if (i >= 0 && i < max) out.push(i);
            } else {
                var n = parseInt(p, 10) - 1;
                if (!isNaN(n) && n >= 0 && n < max) out.push(n);
            }
        });
        return out;
    }

    function applyExtract() {
        var raw = el('extractRanges').value.trim();
        var idxs = raw ? parseRangeString(raw, pages.length) : getSelectedIndexes();
        var name = el('extractName').value || (sourceFilename + '_extraido');
        if (idxs.length === 0) { showError('Sin páginas válidas para extraer'); return; }
        closeToolModal(); extractIndexes(idxs, name);
    }
    function extractSelectedPages() {
        var idxs = getSelectedIndexes();
        if (idxs.length === 0) { showError('No hay páginas seleccionadas'); return; }
        extractIndexes(idxs, sourceFilename + '_seleccion');
    }
    function extractIndexes(idxs, name) {
        if (!libsReady()) return;
        showProgress('Extrayendo ' + idxs.length + ' página(s)...');
        var spyHud = (window.EEnigmaSpyScan && window.EEnigmaSpyScan.openOverlay)
            ? window.EEnigmaSpyScan.openOverlay({
                title: 'EXTRACT.STREAM // AISLAMIENTO DE PÁGINAS',
                subtitle: 'PDF-LIB LOCAL · ' + idxs.length + ' PÁGINA(S)',
                hexBadges: ['EXTRACT', 'PAGS:' + idxs.length, '%PDF-1.7'],
                logs: [
                    '[01] AISLANDO ' + idxs.length + ' PÁGINA(S) DEL DOCUMENTO MAESTRO...',
                    '[02] RECONSTRUYENDO ÍNDICE DE OBJETOS Y FLUJOS...'
                ]
            })
            : null;
        buildPdfBytes(idxs.map(function (i) { return pages[i]; }), null, '', function (d, t) {
            var pct = (d / t) * 92;
            updateProgress(pct, 'Extrayendo ' + d + '/' + t + '...');
            if (spyHud) spyHud.setProgress(pct, '[03] EXTRAYENDO PÁG. ' + d + '/' + t + '...');
        }).then(function (bytes) {
            if (spyHud) spyHud.setHexBytes(bytes, ['EXTRACT.OK', 'BYTES:' + formatBytes(bytes.length)]);
            deliverBytes(bytes, name, 'pdf', 'application/pdf');
            updateProgress(100, '¡Listo!');
            var doneP = spyHud
                ? spyHud.finish('[04] ✓ ' + idxs.length + ' PÁGINA(S) EXTRAÍDAS (' + formatBytes(bytes.length) + ')', 360)
                : Promise.resolve();
            doneP.then(function () { hideProgress(); showToast(idxs.length + ' págs. extraídas', 'success'); playSound('success'); });
        }).catch(function (err) { if (spyHud) spyHud.close(); hideProgress(); showError('Error al extraer: ' + err.message); });
    }

    /* ── DOC 4: NUEVA — Reordenar Avanzado ── */
    function openReorderTool() {
        var selCount = getSelectedIndexes().length;
        var html =
            '<div class="form-group"><label for="reordMode">Operación:</label>' +
            '<select id="reordMode">' +
            '<option value="reverse">⇅ Invertir orden de todas las páginas</option>' +
            '<option value="interleave">🔀 Intercalar mitades (doble cara 1, N/2+1, 2...)</option>' +
            '<option value="portrait-first">▯ Agrupar Verticales primero</option>' +
            '<option value="landscape-first">▭ Agrupar Horizontales primero</option>' +
            (selCount > 0 ? '<option value="move-sel">↦ Mover ' + selCount + ' seleccionada(s) a posición exacta</option>' : '') +
            '</select></div>' +
            '<div class="form-group" id="reordPosGroup" style="display:none;"><label for="reordPos">Posición destino (1 a ' + pages.length + '):</label><input type="number" id="reordPos" value="1" min="1" max="' + pages.length + '"></div>';
        openToolModal('🔃 Reordenar Avanzado', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Aplicar Orden', class: 'btn-primary', action: 'go', handler: applyReorder }
        ]);
        el('reordMode').onchange = function () { el('reordPosGroup').style.display = this.value === 'move-sel' ? 'block' : 'none'; };
    }

    function applyReorder() {
        var mode = el('reordMode').value;
        if (mode === 'reverse') {
            pages.reverse();
        } else if (mode === 'interleave') {
            var mid = Math.ceil(pages.length / 2), a = pages.slice(0, mid), b = pages.slice(mid), out = [];
            for (var i = 0; i < mid; i++) { out.push(a[i]); if (b[i]) out.push(b[i]); }
            pages = out;
        } else if (mode === 'portrait-first') {
            pages = pages.filter(function (p) { return !isLandscape(p); }).concat(pages.filter(isLandscape));
        } else if (mode === 'landscape-first') {
            pages = pages.filter(isLandscape).concat(pages.filter(function (p) { return !isLandscape(p); }));
        } else if (mode === 'move-sel') {
            var dest = Math.max(0, Math.min(pages.length - 1, (parseInt(el('reordPos').value, 10) || 1) - 1));
            var sel = getSelectedIndexes();
            closeToolModal();
            movePagesToPosition(sel, dest);
            return;
        }
        selectedPages = {};
        saveState(); refreshAllViews(); closeToolModal();
        showToast('Orden actualizado', 'success'); playSound('success');
    }

    /* ── ARCHIVO / DOC: PDF a Imágenes (JPG, PNG, WebP · calidad · escala · rango) ── */
    function openExportImagesTool() {
        var html =
            '<div class="form-group"><label for="expImgPrefix">Prefijo de nombre:</label>' +
            '<input type="text" id="expImgPrefix" value="' + escapeHtml(sourceFilename) + '_pag"></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="expImgFmt">Tipo de imagen:</label>' +
            '<select id="expImgFmt">' +
            '<option value="jpg" selected>JPG (ligero y compatible)</option>' +
            '<option value="png">PNG (máxima nitidez, sin pérdida)</option>' +
            '<option value="webp">WebP (moderno, ultra ligero)</option></select></div>' +
            '<div class="form-group"><label for="expImgScale">Resolución:</label>' +
            '<select id="expImgScale">' +
            '<option value="1" selected>Original (100%)</option>' +
            '<option value="1.5">HD (150%)</option>' +
            '<option value="0.75">Media (75%)</option>' +
            '<option value="0.5">Compacta (50%)</option></select></div></div>' +
            '<div class="form-group" id="expImgQualGroup"><label for="expImgQual">Calidad: <span id="expImgQualVal">92</span>%</label>' +
            '<input type="range" id="expImgQual" min="25" max="100" value="92">' +
            '<div class="preset-chips" style="margin-top:6px;margin-bottom:0;">' +
            '<button type="button" class="preset-chip" data-imgq="95">Alta (95%)</button>' +
            '<button type="button" class="preset-chip" data-imgq="80">Media (80%)</button>' +
            '<button type="button" class="preset-chip" data-imgq="55">Baja (55%)</button></div></div>' +
            '<div class="form-group"><label for="expImgScope">Páginas a exportar:</label>' +
            '<select id="expImgScope">' +
            '<option value="current" selected>Página actual (' + (currentPageVisible + 1) + ')</option>' +
            '<option value="selected">Seleccionadas (' + getSelectedIndexes().length + ')</option>' +
            '<option value="range">Rango personalizado</option>' +
            '<option value="all">Todas (' + pages.length + ')</option></select></div>' +
            '<div class="form-group" id="expImgRangeGroup" style="display:none;">' +
            '<label for="expImgRange">Rangos (ej: 1-3, 5, 8):</label>' +
            '<input type="text" id="expImgRange" placeholder="1-' + pages.length + '"></div>';
        openToolModal('🖼️ PDF a imágenes', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Exportar imágenes', class: 'btn-primary', action: 'go', handler: applyExportImages }
        ]);
        el('expImgFmt').onchange = function () {
            el('expImgQualGroup').style.display = this.value === 'png' ? 'none' : 'block';
        };
        el('expImgQual').oninput = function () { el('expImgQualVal').textContent = this.value; };
        toolModalContent.querySelectorAll('[data-imgq]').forEach(function (btn) {
            btn.onclick = function () {
                var v = btn.getAttribute('data-imgq');
                el('expImgQual').value = v; el('expImgQualVal').textContent = v;
            };
        });
        el('expImgScope').onchange = function () {
            el('expImgRangeGroup').style.display = this.value === 'range' ? 'block' : 'none';
        };
    }

    function applyExportImages() {
        var fmt = el('expImgFmt').value;
        var mime = fmt === 'png' ? 'image/png' : (fmt === 'webp' ? 'image/webp' : 'image/jpeg');
        var scale = parseFloat(el('expImgScale').value) || 1;
        var qual = (parseInt(el('expImgQual').value, 10) || 92) / 100;
        var prefix = (el('expImgPrefix').value || sourceFilename + '_pag').trim();
        var scope = el('expImgScope').value;
        var targets = scope === 'range'
            ? parseRangeString(el('expImgRange').value || '', pages.length)
            : resolveTargetIndexes('expImgScope');
        if (!targets || targets.length === 0) { showError('Sin páginas válidas para exportar'); return; }

        closeToolModal();
        showProgress('Exportando ' + targets.length + ' imagen(es) ' + fmt.toUpperCase() + '...');
        var i = 0;
        function next() {
            if (i >= targets.length) {
                updateProgress(100, '¡Completado!');
                setTimeout(function () {
                    hideProgress();
                    showToast(targets.length + ' imagen(es) ' + fmt.toUpperCase() + ' exportadas', 'success');
                    playSound('success');
                }, 220);
                return;
            }
            var idx = targets[i];
            loadImage(pages[idx].dataUrl).then(function (img) {
                var c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(img.width * scale));
                c.height = Math.max(1, Math.round(img.height * scale));
                var ctx = c.getContext('2d');
                if (fmt === 'jpg') { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height); }
                ctx.imageSmoothingEnabled = true;
                if (ctx.imageSmoothingQuality !== undefined) ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, 0, 0, c.width, c.height);
                var dataUrl = fmt === 'png' ? c.toDataURL('image/png') : c.toDataURL(mime, qual);
                var outFmt = fmt;
                if (fmt === 'webp' && dataUrl.indexOf('data:image/webp') !== 0) {
                    dataUrl = c.toDataURL('image/jpeg', qual);
                    outFmt = 'jpg';
                }
                releaseCanvas(c);
                deliverBytes(dataUrlToBytes(dataUrl), prefix + '_' + (idx + 1), outFmt, outFmt === 'jpg' ? 'image/jpeg' : mime);
                i++; updateProgress((i / targets.length) * 95, 'Exportando ' + i + '/' + targets.length + '...');
                return yieldFrame();
            }).then(next).catch(function () { i++; next(); });
        }
        next();
    }

    /* ── DOC 6: Comprimir PDF PRO (Preajustes + Personalizado) ── */
    function openCompressTool() {
        var html =
            '<p>Peso actual en memoria: <strong>' + escapeHtml(formatBytes(estimateSize())) + '</strong></p>' +
            '<div class="form-group"><label for="compressQuality">Nivel:</label>' +
            '<select id="compressQuality">' +
            '<option value="high">Alta calidad (90% escala · 86% JPEG)</option>' +
            '<option value="medium" selected>Equilibrado (72% escala · 70% JPEG)</option>' +
            '<option value="low">Máxima compresión (52% escala · 48% JPEG)</option>' +
            '<option value="custom">Personalizado</option></select></div>' +
            '<div id="compCustomBox" style="display:none;">' +
            '<div class="form-group"><label for="compScale">Escala: <span id="compScaleVal">70</span>%</label><input type="range" id="compScale" min="25" max="100" value="70"></div>' +
            '<div class="form-group"><label for="compJpeg">Calidad JPEG: <span id="compJpegVal">70</span>%</label><input type="range" id="compJpeg" min="20" max="95" value="70"></div></div>';
        openToolModal('🗜️ Comprimir PDF', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Comprimir y Guardar', class: 'btn-primary', action: 'apply', handler: applyCompress }
        ]);
        el('compressQuality').onchange = function () { el('compCustomBox').style.display = this.value === 'custom' ? 'block' : 'none'; };
        el('compScale').oninput = function () { el('compScaleVal').textContent = this.value; };
        el('compJpeg').oninput = function () { el('compJpegVal').textContent = this.value; };
    }

    function applyCompress() {
        if (!libsReady()) return;
        var q = el('compressQuality').value;
        var cfg = q === 'custom'
            ? { scale: (parseInt(el('compScale').value, 10) || 70) / 100, jpeg: (parseInt(el('compJpeg').value, 10) || 70) / 100 }
            : (COMPRESS_LEVELS[q] || COMPRESS_LEVELS.medium);
        closeToolModal(); showProgress('Comprimiendo PDF...');
        var spyHud = (window.EEnigmaSpyScan && window.EEnigmaSpyScan.openOverlay)
            ? window.EEnigmaSpyScan.openOverlay({
                title: 'COMPRESS.KERNEL // COMPRESIÓN BINARIA PDF',
                subtitle: 'ESCALA=' + Math.round(cfg.scale * 100) + '% · JPEG=' + Math.round(cfg.jpeg * 100) + '% · OFFLINE',
                hexBadges: ['DCT.JPEG', 'SCALE:' + Math.round(cfg.scale * 100) + '%', 'PAGS:' + pages.length],
                logs: [
                    '[01] INICIANDO RECODIFICACIÓN DE ' + pages.length + ' PÁGINA(S)...',
                    '[02] REDUCIENDO ENTROPÍA DE FLUJOS DE IMAGEN EN LOCAL...'
                ]
            })
            : null;
        var comp = [], i = 0;
        function next() {
            if (i >= pages.length) {
                updateProgress(72, 'Ensamblando PDF...');
                if (spyHud) spyHud.setProgress(74, '[03] ENSAMBLANDO CONTENEDOR PDF COMPACTO...', 'hl');
                buildPdfBytes(comp, null, '', function (d, t) {
                    var pct = 72 + (d / t) * 24;
                    updateProgress(pct, 'Empaquetando ' + d + '/' + t + '...');
                    if (spyHud) spyHud.setProgress(pct, '[04] EMPAQUETANDO OBJETO ' + d + '/' + t + '...');
                }).then(function (bytes) {
                    if (spyHud) spyHud.setHexBytes(bytes, ['%PDF', 'FINAL:' + formatBytes(bytes.length), 'OPTIMIZED']);
                    deliverBytes(bytes, sourceFilename + '_comprimido', 'pdf', 'application/pdf');
                    var red = Math.round((1 - bytes.length / Math.max(1, estimateSize())) * 100);
                    updateProgress(100, '¡Completado!');
                    var doneP = spyHud
                        ? spyHud.finish('[05] ✓ COMPRESIÓN COMPLETADA: ' + formatBytes(bytes.length) + (red > 0 ? (' (−' + red + '%)') : ''), 420)
                        : Promise.resolve();
                    doneP.then(function () {
                        hideProgress();
                        updateStatus('✅ Comprimido: ' + formatBytes(bytes.length) + (red > 0 ? ' (−' + red + '%)' : ''));
                        showToast('PDF comprimido', 'success'); playSound('success');
                    });
                }).catch(function (err) { if (spyHud) spyHud.close(); hideProgress(); showError('Error al comprimir: ' + err.message); });
                return;
            }
            var pComp = (i / pages.length) * 68;
            updateProgress(pComp, 'Comprimiendo ' + (i + 1) + '/' + pages.length + '...');
            if (spyHud) spyHud.setProgress(Math.max(12, pComp), '[02] COMPRIMIENDO PÁGINA ' + (i + 1) + '/' + pages.length + '...');
            convertToJpeg(pages[i].dataUrl, cfg.jpeg, cfg.scale).then(function (res) {
                comp.push({ dataUrl: res.dataUrl, width: res.width, height: res.height, rotation: pages[i].rotation || 0 });
                i++; return yieldFrame();
            }).then(next).catch(function (err) { if (spyHud) spyHud.close(); hideProgress(); showError('Error: ' + err.message); });
        }
        next();
    }

    /* ── DOC 7: Metadatos ── */
    function openMetadataTool() {
        var html =
            '<div class="form-group"><label for="metaTitle">Título:</label><input type="text" id="metaTitle" value="' + escapeHtml(sourceFilename) + '"></div>' +
            '<div class="form-group"><label for="metaAuthor">Autor:</label><input type="text" id="metaAuthor" placeholder="Nombre del autor"></div>' +
            '<div class="form-group"><label for="metaSubject">Asunto:</label><input type="text" id="metaSubject" placeholder="Asunto"></div>' +
            '<div class="form-group"><label for="metaKeywords">Palabras clave (comas):</label><input type="text" id="metaKeywords" placeholder="pdf, reporte"></div>' +
            '<div class="form-group"><label for="metaCreator">Creador:</label><input type="text" id="metaCreator" value="EEnigmaPDF"></div>';
        openToolModal('🏷️ Metadatos del PDF', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Guardar PDF', class: 'btn-primary', action: 'apply', handler: applyMetadata }
        ]);
    }
    function applyMetadata() {
        if (!libsReady()) return;
        var title = el('metaTitle').value.trim();
        var meta = {
            title: title, author: el('metaAuthor').value.trim(), subject: el('metaSubject').value.trim(),
            keywords: el('metaKeywords').value.split(',').map(function (k) { return k.trim(); }).filter(Boolean),
            creator: el('metaCreator').value.trim() || 'EEnigmaPDF'
        };
        closeToolModal(); showProgress('Aplicando metadatos...');
        buildPdfBytes(pages, meta, '', function (d, t) {
            updateProgress((d / t) * 92, 'Empaquetando ' + d + '/' + t + '...');
        }).then(function (bytes) {
            deliverBytes(bytes, title || sourceFilename, 'pdf', 'application/pdf');
            updateProgress(100, '¡Completado!');
            setTimeout(function () { hideProgress(); showToast('Metadatos aplicados', 'success'); playSound('success'); }, 220);
        }).catch(function (err) { hideProgress(); showError('Error al guardar: ' + err.message); });
    }

    /* ── Botón Atrás de Android (espeja exactamente la jerarquía de z-index) ── */
    window.__EENIGMA_HANDLE_BACK__ = function () {
        if (window.EEnigmaPdfShield && window.EEnigmaPdfShield.isOpen && window.EEnigmaPdfShield.isOpen()) { window.EEnigmaPdfShield.cancel(); return true; }
        if (window.EEnigmaSpyScan && window.EEnigmaSpyScan.isOpen && window.EEnigmaSpyScan.isOpen()) { window.EEnigmaSpyScan.skip(); return true; }
        if (window.EEnigmaForensics && window.EEnigmaForensics.handleScopeBack && window.EEnigmaForensics.handleScopeBack()) return true;
        if (confirmModal.classList.contains('active')) { confirmModal.classList.remove('active'); return true; }
        if (toolModal.classList.contains('active')) { closeToolModal(); return true; }
        if (window.EEnigmaForensics && window.EEnigmaForensics.handleBack && window.EEnigmaForensics.handleBack()) return true;
        if (window.EEnigmaPrinter && window.EEnigmaPrinter.handleBack && window.EEnigmaPrinter.handleBack()) return true;
        if (window.EEnigmaScanner && window.EEnigmaScanner.handleBack && window.EEnigmaScanner.handleBack()) return true;
        if (window.EEnigmaArchitect && window.EEnigmaArchitect.handleBack && window.EEnigmaArchitect.handleBack()) return true;
        if (window.EEnigmaStudio && window.EEnigmaStudio.handleBack && window.EEnigmaStudio.handleBack()) return true;
        if (viewerModal.classList.contains('active')) { closeViewer(); return true; }
        if (window.EEnigmaDiagram && window.EEnigmaDiagram.handleBack && window.EEnigmaDiagram.handleBack()) return true;
        if (window.EEnigmaReader && window.EEnigmaReader.handleBack && window.EEnigmaReader.handleBack()) return true;
        if (navPanel.classList.contains('open')) { closeNavPanel(); return true; }
        if (activeMenu) { closeAllMenus(); return true; }
        if (donationPanel.classList.contains('active')) { closeDonationPanel(); return true; }
        return false;
    };

    /* ── Puente interno para Studio, Escáner Lens y Modo Arquitecto ── */
    window.__EENIGMA_STUDIO_CTX__ = {
        getPage: function (idx) { return pages[idx] || null; },
        getPageCount: function () { return pages.length; },
        updatePage: function (idx, updated) {
            if (!pages[idx]) return;
            pages[idx] = updated;
            saveState();
            refreshAllViews();
            if (viewerModal.classList.contains('active') && viewerCurrentIndex === idx) {
                viewerImage.src = pages[idx].dataUrl;
            }
        },
        toast: showToast,
        vibrate: vibrate,
        playSound: playSound,
        shareDocument: shareQuickPdf,
        openPrint: function (idx) {
            var targetIdx = typeof idx === 'number' ? idx : (currentPageVisible || 0);
            openLazyModule('printer', function () {
                if (window.EEnigmaPrinter && typeof window.EEnigmaPrinter.open === 'function') {
                    window.EEnigmaPrinter.open(targetIdx);
                }
            });
        },
        openToolModal: openToolModal,
        closeToolModal: closeToolModal,
        showProgress: showProgress,
        updateProgress: updateProgress,
        hideProgress: hideProgress,
        escapeHtml: escapeHtml
    };

    var ocrPending = {};
    var ocrSeq = 1;
    window.__EENIGMA_ON_OCR_RESULT__ = function (reqId, payload) {
        var cb = ocrPending[reqId];
        if (!cb) return;
        delete ocrPending[reqId];
        if (payload && payload.ok) cb.resolve({ blocks: payload.blocks || [], fullText: payload.fullText || '' });
        else cb.reject(new Error((payload && payload.error) || 'Error ejecutando OCR'));
    };

    function runNativeOcr(dataUrl) {
        return new Promise(function (resolve, reject) {
            if (!window.EEnigmaBridge || typeof window.EEnigmaBridge.runOcrBase64 !== 'function') {
                reject(new Error('El OCR nativo requiere la app Android de EEnigmaPDF'));
                return;
            }
            var reqId = 'ocr_' + (ocrSeq++);
            ocrPending[reqId] = { resolve: resolve, reject: reject };
            setTimeout(function () {
                if (ocrPending[reqId]) {
                    delete ocrPending[reqId];
                    reject(new Error('Tiempo de espera agotado en OCR'));
                }
            }, 25000);
            window.EEnigmaBridge.runOcrBase64(dataUrl, reqId);
        });
    }

    /* ── Motor Global Spy-HUD (Procesamiento Estilo Hacker para OCR y Herramientas Generales) ── */
    window.EEnigmaSpyScan = (function () {
        var overlayEl = null;
        var activeHandle = null;

        function escHtml(s) {
            return String(s == null ? '' : s)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }

        function formatHexMatrixHtml(u8, highlights) {
            if (!u8 || !u8.length) {
                var synth = new Uint8Array(60);
                for (var s = 0; s < synth.length; s++) synth[s] = (s * 37 + 0x25) & 0xFF;
                u8 = synth;
            }
            var sample = u8.subarray(0, Math.min(u8.length, 84));
            var lines = [];
            for (var off = 0; off < sample.length; off += 12) {
                var addr = '0x' + off.toString(16).padStart(4, '0').toUpperCase();
                var hexPart = [], ascPart = '';
                for (var k = 0; k < 12 && off + k < sample.length; k++) {
                    var v = sample[off + k];
                    hexPart.push(v.toString(16).padStart(2, '0').toUpperCase());
                    ascPart += (v >= 32 && v <= 126) ? String.fromCharCode(v) : '·';
                }
                var rowStr = addr + '  ' + hexPart.join(' ') + '   |' + escHtml(ascPart) + '|';
                if (off === 0) rowStr = '<span class="hx-hi">' + rowStr + '</span>';
                lines.push(rowStr);
            }
            if (highlights && highlights.length) {
                lines.push('<span class="hx-warn">SIGNATURES: ' + highlights.slice(0, 6).map(escHtml).join(' · ') + '</span>');
            }
            return lines.join('\n');
        }

        function sampleHotReticlesFromCanvas(c, tagPrefix, count) {
            var out = [];
            if (!c || !c.width || !c.height) return out;
            var sw = 72, sh = Math.max(48, Math.round(72 * (c.height / Math.max(1, c.width))));
            var tmp = document.createElement('canvas');
            tmp.width = sw; tmp.height = sh;
            var g = tmp.getContext('2d');
            g.drawImage(c, 0, 0, sw, sh);
            var d = g.getImageData(0, 0, sw, sh).data;
            var gx = 6, gy = 6, cw = sw / gx, ch = sh / gy, cells = [];
            for (var gyi = 0; gyi < gy; gyi++) {
                for (var gxi = 0; gxi < gx; gxi++) {
                    var x0 = Math.floor(gxi * cw), y0 = Math.floor(gyi * ch);
                    var x1 = Math.min(sw - 1, Math.floor((gxi + 1) * cw));
                    var y1 = Math.min(sh - 1, Math.floor((gyi + 1) * ch));
                    var edge = 0, dark = 0, n = 0;
                    for (var y = y0; y < y1; y++) {
                        for (var x = x0; x < x1; x++) {
                            var idx = (y * sw + x) * 4;
                            var lum = (d[idx] * 77 + d[idx + 1] * 150 + d[idx + 2] * 29) >> 8;
                            if (lum < 190) dark++;
                            if (x + 1 < sw) {
                                var nIdx = idx + 4;
                                var nLum = (d[nIdx] * 77 + d[nIdx + 1] * 150 + d[nIdx + 2] * 29) >> 8;
                                edge += Math.abs(lum - nLum);
                            }
                            n++;
                        }
                    }
                    cells.push({
                        score: edge / Math.max(1, n) + (dark / Math.max(1, n)) * 32,
                        xPct: ((gxi + 0.5) / gx) * 100,
                        yPct: ((gyi + 0.5) / gy) * 100
                    });
                }
            }
            tmp.width = 0; tmp.height = 0;
            cells.sort(function (a, b) { return b.score - a.score; });
            var maxN = count || 5;
            for (var i = 0; i < Math.min(maxN, cells.length); i++) {
                var cell = cells[i];
                var px = Math.round((cell.xPct / 100) * c.width);
                var py = Math.round((cell.yPct / 100) * c.height);
                out.push({
                    xPct: Math.max(12, Math.min(88, cell.xPct)),
                    yPct: Math.max(14, Math.min(86, cell.yPct)),
                    wPx: 30 + (i % 3) * 12,
                    hPx: 18 + (i % 2) * 8,
                    label: (tagPrefix || 'NODE') + ' ' + px + ',' + py,
                    cls: i === 0 ? 'warn' : ''
                });
            }
            return out;
        }

        function ensureOverlay() {
            if (overlayEl) return overlayEl;
            overlayEl = document.createElement('div');
            overlayEl.id = 'spyScanOverlay';
            overlayEl.className = 'spy-hud-overlay';
            document.body.appendChild(overlayEl);
            return overlayEl;
        }

        function openOverlay(opts) {
            opts = opts || {};
            if (activeHandle) { try { activeHandle.close(); } catch (e) {} }
            var root = ensureOverlay();
            var title = opts.title || 'ASTRA.SPY // PROCESAMIENTO NEURAL LOCAL';
            var subtitle = opts.subtitle || 'RUST.WASM + BLOOD.WASM · OFFLINE';
            var initialLogs = (opts.logs && opts.logs.length) ? opts.logs.slice() : [
                '[01] INICIALIZANDO KERNEL LOCAL EN MEMORIA SEGURA...'
            ];
            var hasVisual = !!(opts.canvas || opts.imageUrl);
            var hexHtml = formatHexMatrixHtml(opts.hexBytes, opts.hexBadges);

            root.innerHTML =
                '<div class="spy-hud-card">' +
                    '<div class="fx-hack-head">' +
                        '<div class="fx-hack-title"><span class="fx-hack-dot"></span><span>' + escHtml(title) + '</span></div>' +
                        '<button type="button" class="fx-hack-skip" id="spyHudSkipBtn">Ocultar ⏭</button>' +
                    '</div>' +
                    '<div class="fx-hack-stage" id="spyHudStage">' +
                        (hasVisual
                            ? '<canvas class="fx-hack-canvas" id="spyHudCanvas"></canvas>'
                            : '<pre class="fx-hack-hex" id="spyHudHex">' + hexHtml + '</pre>') +
                        '<div class="fx-hack-corners"></div>' +
                        '<div class="fx-hack-reticles" id="spyHudReticles"></div>' +
                        '<div class="fx-hack-laser"></div>' +
                    '</div>' +
                    '<div class="fx-hack-rail"><div class="fx-hack-rail-fill" id="spyHudRail" style="width:10%;"></div></div>' +
                    '<div class="fx-hack-log" id="spyHudLog"></div>' +
                    '<div class="spy-hud-foot"><span>' + escHtml(subtitle) + '</span><span class="spy-hud-pct" id="spyHudPct">10%</span></div>' +
                '</div>';
            root.classList.add('active');

            var retBox = root.querySelector('#spyHudReticles');
            var rail = root.querySelector('#spyHudRail');
            var logBox = root.querySelector('#spyHudLog');
            var pctEl = root.querySelector('#spyHudPct');
            var skipBtn = root.querySelector('#spyHudSkipBtn');
            var closed = false;
            var timers = [];

            function pushLog(line, cls) {
                if (closed || !logBox) return;
                var d = document.createElement('div');
                d.className = 'fx-hack-line' + (cls ? ' ' + cls : '');
                d.textContent = line;
                logBox.appendChild(d);
                while (logBox.children.length > 7) logBox.removeChild(logBox.firstChild);
                logBox.scrollTop = logBox.scrollHeight;
            }

            function addReticle(r) {
                if (closed || !retBox || !r) return;
                var node = document.createElement('div');
                node.className = 'fx-reticle' + (r.cls ? ' ' + r.cls : '');
                node.style.left = Math.max(8, Math.min(92, r.xPct)) + '%';
                node.style.top = Math.max(10, Math.min(90, r.yPct)) + '%';
                node.style.width = (r.wPx || 40) + 'px';
                node.style.height = (r.hPx || 20) + 'px';
                node.innerHTML = '<span class="fx-reticle-tag">' + escHtml(r.label || 'TARGET') + '</span>';
                retBox.appendChild(node);
                while (retBox.children.length > 8) retBox.removeChild(retBox.firstChild);
            }

            function paintCanvas(c, tagPrefix) {
                var hc = root.querySelector('#spyHudCanvas');
                if (!hc || !c || !c.width || !c.height) return;
                var sc = Math.min(1, 520 / Math.max(1, c.width, c.height));
                hc.width = Math.max(1, Math.round(c.width * sc));
                hc.height = Math.max(1, Math.round(c.height * sc));
                hc.getContext('2d').drawImage(c, 0, 0, hc.width, hc.height);
                var autoRets = opts.reticles || sampleHotReticlesFromCanvas(c, tagPrefix || opts.tagPrefix || 'µPT', 5);
                autoRets.forEach(function (r, idx) {
                    timers.push(setTimeout(function () { addReticle(r); }, 120 + idx * 170));
                });
            }

            if (opts.canvas) {
                paintCanvas(opts.canvas, opts.tagPrefix);
            } else if (opts.imageUrl) {
                var img = new Image();
                img.onload = function () {
                    if (closed) return;
                    var tc = document.createElement('canvas');
                    var sc = Math.min(1, 520 / Math.max(1, img.width, img.height));
                    tc.width = Math.max(1, Math.round(img.width * sc));
                    tc.height = Math.max(1, Math.round(img.height * sc));
                    tc.getContext('2d').drawImage(img, 0, 0, tc.width, tc.height);
                    paintCanvas(tc, opts.tagPrefix);
                    tc.width = 0; tc.height = 0;
                };
                img.src = opts.imageUrl;
            } else {
                // En modo binario/hexadecimal no superponer retículas ni láser encima del texto para mantener 100% legibilidad
                var laserEl = root.querySelector('.fx-hack-laser');
                if (laserEl) laserEl.style.display = 'none';
            }

            initialLogs.forEach(function (ln, idx) {
                timers.push(setTimeout(function () {
                    pushLog(ln, idx === 0 ? 'hl' : '');
                }, idx * 160));
            });

            function close() {
                if (closed) return;
                closed = true;
                timers.forEach(clearTimeout);
                timers = [];
                var hc = root.querySelector('#spyHudCanvas');
                if (hc) { hc.width = 0; hc.height = 0; }
                root.classList.remove('active');
                root.innerHTML = '';
                if (activeHandle === handle) activeHandle = null;
            }

            var handle = {
                setProgress: function (pct, logLine, cls) {
                    if (closed) return;
                    var p = Math.max(0, Math.min(100, Math.round(pct || 0)));
                    if (rail) rail.style.width = p + '%';
                    if (pctEl) pctEl.textContent = p + '%';
                    if (logLine) pushLog(logLine, cls || (p >= 100 ? 'ok' : ''));
                },
                addLog: pushLog,
                addReticle: addReticle,
                setHexBytes: function (u8, badges) {
                    var hx = root.querySelector('#spyHudHex');
                    if (hx) hx.innerHTML = formatHexMatrixHtml(u8, badges);
                },
                finish: function (finalLine, holdMs) {
                    if (closed) return Promise.resolve();
                    if (rail) rail.style.width = '100%';
                    if (pctEl) pctEl.textContent = '100%';
                    if (finalLine) pushLog(finalLine, 'ok');
                    return new Promise(function (resolve) {
                        var t = setTimeout(function () { close(); resolve(); }, typeof holdMs === 'number' ? holdMs : 380);
                        timers.push(t);
                    });
                },
                close: close
            };

            if (skipBtn) skipBtn.addEventListener('click', close);
            activeHandle = handle;
            return handle;
        }

        return {
            openOverlay: openOverlay,
            formatHexMatrixHtml: formatHexMatrixHtml,
            sampleHotReticlesFromCanvas: sampleHotReticlesFromCanvas,
            isOpen: function () { return !!activeHandle; },
            skip: function () { if (activeHandle) activeHandle.close(); }
        };
    })();

    /* ── PHOENIX.SHIELD: Escáner Antimalware Forense Pre-Importación de 6 Capas + 6.ª Capa de ADN Forense ── */
    window.EEnigmaPdfShield = (function () {
        var activeCancelFn = null;

        // 6.ª Capa del ADN Forense (102 bytes cifrados con XOR rotatorio independiente, cero texto plano)
        var SHIELD_SEAL_BYTES = [
            216,131,129,113,38,7,242,236,161,72,75,47,222,252,158,86,23,19,59,255,152,180,3,9,49,203,
            134,162,93,13,75,196,241,167,91,121,50,170,244,147,72,107,13,252,237,151,173,30,8,51,241,
            161,150,119,34,92,163,194,168,66,112,37,194,250,231,75,119,117,179,154,225,202,89,29,50,
            225,133,200,42,116,88,234,236,160,80,0,80,185,131,152,68,3,109,176,146,231,202,18,12,79,229,143
        ];

        function readSeal() {
            var out = '';
            for (var i = 0; i < SHIELD_SEAL_BYTES.length; i++) {
                out += String.fromCharCode(SHIELD_SEAL_BYTES[i] ^ ((0x9D + i * 41) & 0xFF));
            }
            return out;
        }

        function shieldVersion() {
            if (SHIELD_SEAL_BYTES.length !== 102) return 0;
            var d0 = (SHIELD_SEAL_BYTES[78] ^ ((0x9D + 78 * 41) & 0xFF)) - 48;
            var d1 = (SHIELD_SEAL_BYTES[79] ^ ((0x9D + 79 * 41) & 0xFF)) - 48;
            var d2 = (SHIELD_SEAL_BYTES[80] ^ ((0x9D + 80 * 41) & 0xFF)) - 48;
            if (d0 < 0 || d0 > 9 || d1 < 0 || d1 > 9 || d2 < 0 || d2 > 9) return 0;
            return d0 * 100 + d1 * 10 + d2;
        }

        function selfTestEngine() {
            try {
                var cleanBytes = new Uint8Array([37,80,68,70,45,49,46,55,10,37,37,69,79,70,10]); // %PDF-1.7\n%%EOF\n
                var cleanRes = analyzePdfThreatLayers(cleanBytes, 'probe_clean.pdf');
                var hostileStr = '%PDF-1.7\n1 0 obj << /J#61vaScript 2 0 R /Launch (cmd.exe) /EmbeddedFile 3 0 R >> endobj\n%%EOF\n';
                var hostileBytes = new Uint8Array(hostileStr.length);
                for (var i = 0; i < hostileStr.length; i++) hostileBytes[i] = hostileStr.charCodeAt(i) & 0xFF;
                var hostileRes = analyzePdfThreatLayers(hostileBytes, 'probe_hostile.pdf');

                var verOk = shieldVersion() === 105;
                var cleanOk = !!(cleanRes && cleanRes.severity === 'safe' && cleanRes.score === 0);
                var hostileOk = !!(hostileRes && hostileRes.severity === 'danger' && hostileRes.hexObfCount >= 1 && hostileRes.launchCount >= 1 && hostileRes.embeddedCount >= 1 && hostileRes.score >= 80);
                var gateOk = typeof runPreImportGate === 'function';
                return { ok: verOk && cleanOk && hostileOk && gateOk, verOk: verOk, cleanOk: cleanOk, hostileOk: hostileOk, gateOk: gateOk };
            } catch (e) {
                return { ok: false };
            }
        }

        var AWARENESS_TIPS = [
            {
                title: 'Un PDF no es una simple imagen: puede ejecutar código',
                text: 'Detrás de un documento aparentemente inofensivo pueden ocultarse scripts /JavaScript y disparadores automáticos (/OpenAction o /AA) que intentan ejecutarse apenas abres el archivo.'
            },
            {
                title: 'Phishing invisible y robo silencioso de datos',
                text: 'Los atacantes pueden superponer botones /URI invisibles sobre toda la hoja o usar /SubmitForm para enviar tus datos a servidores externos sin que lo notes.'
            },
            {
                title: 'Caballos de Troya ocultos en /EmbeddedFile',
                text: 'El formato PDF permite incrustar archivos ejecutables, macros, ZIP o scripts dentro de capas internas que nunca aparecen visualmente en las páginas.'
            },
            {
                title: 'Ofuscación hexadecimal y archivos políglotas',
                text: 'El malware avanzado disfraza comandos usando códigos hexadecimales (como /J#61vaScript o /L#61unch) o mezcla un EXE/HTML/ZIP antes de %PDF para evadir antivirus clásicos.'
            },
            {
                title: 'Exploits históricos en formularios /XFA y /JBIG2Decode',
                text: 'Capas complejas como formularios XML (/XFA), contenido /RichMedia o decodificadores /JBIG2Decode han sido aprovechadas en ataques avanzados sin clic.'
            },
            {
                title: 'Protección 100% local en EEnigmaPDF',
                text: 'Auditamos las 6 capas binarias directamente en tu dispositivo antes de renderizar, sin subir tu PDF a la nube, y nuestro motor jamás ejecuta scripts ni comandos de un PDF.'
            }
        ];

        function escHtml(s) {
            return String(s == null ? '' : s)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }

        function bytesToLatin1Sample(u8) {
            // Para archivos enormes (>5 MB), auditar primeros 4 MB + último 1 MB (cabecera, objetos, xref y trailer)
            var chunks = [];
            var maxHead = 4 * 1024 * 1024;
            var maxTail = 1 * 1024 * 1024;
            function decodeSlice(slice) {
                var parts = [];
                var step = 32768;
                for (var i = 0; i < slice.length; i += step) {
                    parts.push(String.fromCharCode.apply(null, slice.subarray(i, Math.min(slice.length, i + step))));
                }
                return parts.join('');
            }
            if (u8.length <= maxHead + maxTail) {
                return decodeSlice(u8);
            }
            chunks.push(decodeSlice(u8.subarray(0, maxHead)));
            chunks.push('\n');
            chunks.push(decodeSlice(u8.subarray(u8.length - maxTail)));
            return chunks.join('');
        }

        function decodePdfHexNames(str) {
            var obfCount = 0;
            var obfNames = [];
            var decoded = str.replace(/\/([A-Za-z0-9_]*#[0-9A-Fa-f]{2}[A-Za-z0-9_#]*)/g, function (full, nameBody) {
                var clean = nameBody.replace(/#([0-9A-Fa-f]{2})/g, function (_, hx) {
                    return String.fromCharCode(parseInt(hx, 16));
                });
                if (/^(JavaScript|JS|OpenAction|AA|Launch|URI|GoToR|GoToE|SubmitForm|ImportData|EmbeddedFile|Filespec|RichMedia|XFA|JBIG2Decode|ObjStm|Encrypt|Names)$/i.test(clean)) {
                    obfCount++;
                    if (obfNames.length < 6) obfNames.push('/' + nameBody + ' → /' + clean);
                }
                return '/' + clean;
            });
            return { decoded: decoded, obfCount: obfCount, obfNames: obfNames };
        }

        function analyzePdfThreatLayers(u8, fileName) {
            var raw = bytesToLatin1Sample(u8);
            var hexInfo = decodePdfHexNames(raw);
            var txt = hexInfo.decoded;

            var pdfOffset = raw.indexOf('%PDF-');
            var verMatch = raw.match(/%PDF-(\d\.\d)/);
            var pdfVersion = verMatch ? verMatch[1] : '?.?';
            var eofMatches = raw.match(/%%EOF/g) || [];
            var revisions = eofMatches.length;
            var objStmCount = (txt.match(/\/ObjStm\b/g) || []).length;

            // Capa 1: Políglota y binarios embebidos
            var polyglotHits = [];
            if (pdfOffset > 8) polyglotHits.push('Cabecera %PDF desplazada (' + pdfOffset + ' B): posible archivo políglota');
            if (/MZ\x90\x00/.test(raw)) polyglotHits.push('Firma ejecutable Windows (MZ/PE) incrustada');
            if (/\x7fELF/.test(raw)) polyglotHits.push('Firma binaria ELF Linux/Android incrustada');
            if (/<script[\s>]/i.test(txt)) polyglotHits.push('Etiqueta HTML <script> detectada dentro del flujo');
            if (/(powershell(?:\.exe)?|cmd\.exe|\/bin\/sh\b|wscript\.shell|mshta\.exe)/i.test(txt)) {
                polyglotHits.push('Referencia a intérprete de comandos (PowerShell/CMD/Shell)');
            }

            // Capa 2: Scripts activos y ejecución automática
            var jsCount = (txt.match(/\/(?:JavaScript|JS)\b/g) || []).length;
            var openActCount = (txt.match(/\/OpenAction\b/g) || []).length;
            var aaCount = (txt.match(/\/AA\b/g) || []).length;
            var dangerousJsApis = [];
            var apiChecks = [
                { label: 'app.launchURL', re: /app\.launchURL\b/i },
                { label: 'exportDataObject', re: /exportDataObject\b/i },
                { label: 'util.printf', re: /util\.printf\b/i },
                { label: 'Collab.collectEmailInfo', re: /Collab\.[A-Za-z]+/i },
                { label: 'eval()', re: /\beval\s*\(/i },
                { label: 'unescape()', re: /\bunescape\s*\(/i },
                { label: 'String.fromCharCode', re: /String\.fromCharCode\b/i },
                { label: 'Function()', re: /\bnew\s+Function\s*\(/i }
            ];
            apiChecks.forEach(function (c) { if (c.re.test(txt)) dangerousJsApis.push(c.label); });

            // Capa 3: Comandos externos, exfiltración y enlaces phishing
            var launchCount = (txt.match(/\/Launch\b/g) || []).length;
            var gotoRemoteCount = (txt.match(/\/GoTo[RE]\b/g) || []).length;
            var submitFormCount = (txt.match(/\/(?:SubmitForm|ImportData)\b/g) || []).length;
            var uris = [];
            var suspUris = [];
            var uriRe = /\/URI\s*\(([^)]{1,260})\)/g;
            var um;
            while ((um = uriRe.exec(txt)) !== null && uris.length < 40) {
                var u = um[1].trim();
                if (u && uris.indexOf(u) === -1) {
                    uris.push(u);
                    if (/^(?:javascript:|file:|data:|vbscript:)/i.test(u) || /^https?:\/\/\d{1,3}(?:\.\d{1,3}){3}/i.test(u) || /(bit\.ly|tinyurl|t\.co|rb\.gy|cutt\.ly|ngrok|trycloudflare)/i.test(u)) {
                        suspUris.push(u);
                    }
                }
            }

            // Capa 4: Adjuntos incrustados, XFA, RichMedia y JBIG2
            var embeddedCount = (txt.match(/\/EmbeddedFile\b/g) || []).length;
            var xfaCount = (txt.match(/\/XFA\b/g) || []).length;
            var richMediaCount = (txt.match(/\/RichMedia\b/g) || []).length;
            var jbig2Count = (txt.match(/\/JBIG2Decode\b/g) || []).length;
            var acroFormCount = (txt.match(/\/AcroForm\b/g) || []).length;

            // Capa 5: Evasión y ofuscación
            var hexObfCount = hexInfo.obfCount;
            var multiFilter = /\/ASCII(?:Hex|85)Decode[\s\S]{0,60}\/FlateDecode|\/FlateDecode[\s\S]{0,60}\/ASCII(?:Hex|85)Decode/.test(txt);
            var hasEncrypt = /\/Encrypt\b/.test(txt);

            var score = 0;
            var findings = [];

            // Evaluar Capa 1
            var l1St = 'ok';
            if (polyglotHits.length) {
                l1St = 'danger'; score += 45;
                polyglotHits.forEach(function (h) { findings.push({ level: 'danger', text: '☣️ ' + h }); });
            } else if (revisions > 3) {
                l1St = 'warn'; score += 8;
                findings.push({ level: 'info', text: '📄 ' + revisions + ' revisiones incrementales (%%EOF) detectadas en el historial interno.' });
            }

            // Evaluar Capa 2
            var l2St = 'ok';
            if (jsCount > 0 || dangerousJsApis.length > 0) {
                l2St = 'danger'; score += 40 + Math.min(20, jsCount * 8);
                findings.push({ level: 'danger', text: '🚨 Código /JavaScript o /JS incrustado (' + Math.max(jsCount, 1) + '×): un PDF puede intentar ejecutar scripts ocultos.' });
                if (dangerousJsApis.length) {
                    score += 20;
                    findings.push({ level: 'danger', text: '💉 APIs de inyección/exploit detectadas: ' + dangerousJsApis.join(', ') });
                }
            }
            if (openActCount > 0 || aaCount > 0) {
                if (l2St !== 'danger') l2St = (jsCount > 0 || launchCount > 0) ? 'danger' : 'warn';
                score += (jsCount > 0 || launchCount > 0) ? 25 : 16;
                findings.push({ level: l2St, text: '⚡ Disparadores automáticos al abrir (/OpenAction: ' + openActCount + ', /AA: ' + aaCount + ').' });
            }

            // Evaluar Capa 3
            var l3St = 'ok';
            if (launchCount > 0) {
                l3St = 'danger'; score += 50;
                findings.push({ level: 'danger', text: '☣️ Acción /Launch (' + launchCount + '×): intenta ejecutar programas o comandos externos del sistema.' });
            }
            if (submitFormCount > 0) {
                if (l3St !== 'danger') l3St = 'danger';
                score += 32;
                findings.push({ level: 'danger', text: '📡 /SubmitForm o /ImportData (' + submitFormCount + '×): puede exfiltrar datos del documento hacia internet.' });
            }
            if (gotoRemoteCount > 0) {
                if (l3St === 'ok') l3St = 'warn';
                score += 18;
                findings.push({ level: 'warn', text: '🔗 Salto a archivo externo /GoToR o /GoToE (' + gotoRemoteCount + '×).' });
            }
            if (suspUris.length > 0) {
                if (l3St === 'ok') l3St = 'warn';
                score += 22;
                findings.push({ level: 'warn', text: '🎣 Enlaces sospechosos o acortados detectados (' + suspUris.length + '): ' + suspUris.slice(0, 2).join(', ') });
            } else if (uris.length > 0) {
                findings.push({ level: 'info', text: '🌐 Contiene ' + uris.length + ' enlace(s) externo(s) /URI (verifícalos antes de tocarlos).' });
            }

            // Evaluar Capa 4
            var l4St = 'ok';
            if (embeddedCount > 0) {
                l4St = 'danger'; score += 36;
                findings.push({ level: 'danger', text: '📦 Archivo(s) incrustado(s) oculto(s) /EmbeddedFile (' + embeddedCount + '×): posible dropper o adjunto oculto.' });
            }
            if (richMediaCount > 0 || xfaCount > 0) {
                if (l4St === 'ok') l4St = 'warn';
                score += 22;
                findings.push({ level: 'warn', text: '🧩 Capas complejas detectadas (' + (xfaCount ? '/XFA ' : '') + (richMediaCount ? '/RichMedia' : '') + '): vector común de exploits.' });
            }
            if (jbig2Count > 0) {
                if (l4St === 'ok') l4St = 'warn';
                score += 18;
                findings.push({ level: 'warn', text: '🧬 Flujo /JBIG2Decode (' + jbig2Count + '×): formato de compresión históricamente abusado en exploits.' });
            }

            // Evaluar Capa 5
            var l5St = 'ok';
            if (hexObfCount > 0) {
                l5St = 'danger'; score += 42;
                findings.push({ level: 'danger', text: '🕵️ Palabras clave ofuscadas con #HEX (' + hexObfCount + '×): ' + hexInfo.obfNames.join(', ') });
            } else if (multiFilter) {
                l5St = 'warn'; score += 16;
                findings.push({ level: 'warn', text: '🧬 Filtros de codificación encadenados (/ASCIIHex + /Flate): técnica frecuente para esconder cargas.' });
            }

            score = Math.min(100, score);
            var severity = score >= 45 ? 'danger' : (score >= 15 ? 'warn' : 'safe');
            var l6St = severity === 'danger' ? 'danger' : (severity === 'warn' ? 'warn' : 'ok');

            var layers = [
                { id: 'L1', name: 'L1 · POLÍGLOTA', status: l1St },
                { id: 'L2', name: 'L2 · SCRIPTS/JS', status: l2St },
                { id: 'L3', name: 'L3 · LAUNCH/URI', status: l3St },
                { id: 'L4', name: 'L4 · ADJUNTOS', status: l4St },
                { id: 'L5', name: 'L5 · OFUSCACIÓN', status: l5St },
                { id: 'L6', name: 'L6 · INTEGRIDAD', status: l6St }
            ];

            var badges = [
                '%PDF-' + pdfVersion,
                '%%EOF×' + Math.max(1, revisions),
                'OBJSTM:' + objStmCount,
                'JS:' + jsCount,
                'URI:' + uris.length,
                'RISK:' + score + '/100'
            ];

            return {
                fileName: fileName || 'Documento.pdf',
                sizeBytes: u8.length,
                pdfVersion: pdfVersion,
                revisions: revisions,
                objStmCount: objStmCount,
                jsCount: jsCount,
                launchCount: launchCount,
                embeddedCount: embeddedCount,
                hexObfCount: hexObfCount,
                acroFormCount: acroFormCount,
                hasEncrypt: hasEncrypt,
                uris: uris,
                score: score,
                severity: severity,
                layers: layers,
                findings: findings,
                badges: badges
            };
        }

        function computeSha256HexAsync(u8) {
            if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
                return crypto.subtle.digest('SHA-256', u8).then(function (buf) {
                    var arr = new Uint8Array(buf);
                    var hex = '';
                    for (var i = 0; i < arr.length; i++) hex += arr[i].toString(16).padStart(2, '0');
                    return hex.toUpperCase();
                }).catch(function () { return 'LOCAL-NO-SUBTLE'; });
            }
            return Promise.resolve('LOCAL-NO-SUBTLE');
        }

        function inflateSingleStream(rawSlice) {
            if (typeof DecompressionStream !== 'function' || !rawSlice || rawSlice.length < 4) {
                return Promise.resolve(null);
            }
            function tryMode(alg) {
                return new Promise(function (resolve) {
                    var done = false;
                    var timer = setTimeout(function () { if (!done) { done = true; resolve(null); } }, 180);
                    try {
                        var ds = new DecompressionStream(alg);
                        var writer = ds.writable.getWriter();
                        var reader = ds.readable.getReader();
                        var chunks = [], total = 0, MAX_OUT = 65536;
                        writer.write(rawSlice).then(function () { return writer.close(); }).catch(function () {});
                        function pump() {
                            return reader.read().then(function (res) {
                                if (done) return;
                                if (res.value && res.value.length) {
                                    var take = Math.min(res.value.length, MAX_OUT - total);
                                    if (take > 0) {
                                        chunks.push(res.value.subarray(0, take));
                                        total += take;
                                    }
                                    if (total >= MAX_OUT) {
                                        try { reader.cancel(); } catch (e) {}
                                        done = true; clearTimeout(timer);
                                        var out = new Uint8Array(total), pos = 0;
                                        chunks.forEach(function (c) { out.set(c, pos); pos += c.length; });
                                        resolve(out);
                                        return;
                                    }
                                }
                                if (res.done) {
                                    done = true; clearTimeout(timer);
                                    if (!total) { resolve(null); return; }
                                    var merged = new Uint8Array(total), off = 0;
                                    chunks.forEach(function (c) { merged.set(c, off); off += c.length; });
                                    resolve(merged);
                                    return;
                                }
                                return pump();
                            }).catch(function () {
                                if (!done) { done = true; clearTimeout(timer); resolve(null); }
                            });
                        }
                        pump();
                    } catch (e) {
                        if (!done) { done = true; clearTimeout(timer); resolve(null); }
                    }
                });
            }
            return tryMode('deflate').then(function (out) {
                return out || tryMode('deflate-raw');
            });
        }

        function findAsciiIndex(u8, patStr, startIdx, endIdx) {
            var pLen = patStr.length;
            var limit = Math.min(endIdx || u8.length, u8.length) - pLen;
            var c0 = patStr.charCodeAt(0);
            for (var i = startIdx || 0; i <= limit; i++) {
                if (u8[i] !== c0) continue;
                var ok = true;
                for (var j = 1; j < pLen; j++) {
                    if (u8[i + j] !== patStr.charCodeAt(j)) { ok = false; break; }
                }
                if (ok) return i;
            }
            return -1;
        }

        function scanCompressedFlateStreamsAsync(u8, maxStreams, maxTotalBytes) {
            maxStreams = maxStreams || 24;
            maxTotalBytes = maxTotalBytes || 512 * 1024;
            var scanLimit = Math.min(u8.length, 6 * 1024 * 1024);
            var candidates = [];
            var pos = 0;

            while (pos < scanLimit && candidates.length < maxStreams * 2) {
                var sPos = findAsciiIndex(u8, 'stream', pos, scanLimit);
                if (sPos < 0) break;
                // Evitar coincidencia con "endstream"
                if (sPos >= 3 && u8[sPos - 3] === 101 && u8[sPos - 2] === 110 && u8[sPos - 1] === 100) {
                    pos = sPos + 6;
                    continue;
                }
                var dataStart = sPos + 6;
                if (u8[dataStart] === 13 && u8[dataStart + 1] === 10) dataStart += 2;
                else if (u8[dataStart] === 10 || u8[dataStart] === 13) dataStart += 1;
                else { pos = sPos + 6; continue; }

                var ePos = findAsciiIndex(u8, 'endstream', dataStart, Math.min(scanLimit, dataStart + 262144));
                if (ePos < 0 || ePos <= dataStart + 4) { pos = dataStart; continue; }

                // Revisar el diccionario previo (hasta 340 bytes antes de "stream")
                var dictStart = Math.max(0, sPos - 340);
                var dictTxt = '';
                for (var k = dictStart; k < sPos; k++) dictTxt += String.fromCharCode(u8[k]);
                var isFlate = /\/FlateDecode\b/.test(dictTxt);
                var isImage = /\/Subtype\s*\/Image\b|\/DCTDecode\b|\/JPXDecode\b/.test(dictTxt);
                if (isFlate && !isImage) {
                    var sliceEnd = ePos;
                    while (sliceEnd > dataStart && (u8[sliceEnd - 1] === 10 || u8[sliceEnd - 1] === 13)) sliceEnd--;
                    if (sliceEnd - dataStart >= 6 && sliceEnd - dataStart <= 131072) {
                        candidates.push(u8.subarray(dataStart, sliceEnd));
                    }
                }
                pos = ePos + 9;
            }

            var toInspect = candidates.slice(0, maxStreams);
            var stats = {
                streamsFound: candidates.length,
                streamsInflated: 0,
                inflatedBytes: 0,
                hiddenThreats: [],
                hiddenUris: []
            };
            var idx = 0;

            function nextStream() {
                if (idx >= toInspect.length || stats.inflatedBytes >= maxTotalBytes) {
                    return Promise.resolve(stats);
                }
                var sl = toInspect[idx++];
                return inflateSingleStream(sl).then(function (plain) {
                    if (plain && plain.length) {
                        stats.streamsInflated++;
                        stats.inflatedBytes += plain.length;
                        var decStr = '';
                        var step = 16384;
                        for (var o = 0; o < plain.length; o += step) {
                            decStr += String.fromCharCode.apply(null, plain.subarray(o, Math.min(plain.length, o + step)));
                        }
                        var decClean = decodePdfHexNames(decStr).decoded;
                        if (/\/(?:JavaScript|JS)\b/.test(decClean)) stats.hiddenThreats.push('Código /JavaScript oculto dentro de flujo comprimido /FlateDecode');
                        if (/\/Launch\b/.test(decClean)) stats.hiddenThreats.push('Acción /Launch oculta dentro de flujo comprimido /FlateDecode');
                        if (/\/OpenAction\b|\/AA\b/.test(decClean)) stats.hiddenThreats.push('Disparador /OpenAction o /AA escondido dentro de flujo comprimido');
                        if (/\/EmbeddedFile\b/.test(decClean)) stats.hiddenThreats.push('Archivo adjunto /EmbeddedFile escondido en flujo comprimido');
                        if (/\beval\s*\(|\bunescape\s*\(|String\.fromCharCode|app\.launchURL|exportDataObject|<script[\s>]|powershell|cmd\.exe|\/bin\/sh\b/i.test(decClean)) {
                            stats.hiddenThreats.push('Inyección de script o comando detectada tras descomprimir flujo /FlateDecode');
                        }
                        if (/MZ\x90\x00|\x7fELF/.test(decStr)) {
                            stats.hiddenThreats.push('Binario ejecutable (MZ/ELF) escondido dentro de flujo comprimido');
                        }
                        var uRe = /\/URI\s*\(([^)]{1,220})\)/g, um;
                        while ((um = uRe.exec(decClean)) !== null && stats.hiddenUris.length < 10) {
                            var u = um[1].trim();
                            if (u && stats.hiddenUris.indexOf(u) === -1) stats.hiddenUris.push(u);
                        }
                    }
                    return nextStream();
                });
            }

            return nextStream();
        }

        function yieldScanFrame(minDelayMs) {
            return new Promise(function (resolve) {
                var raf = typeof requestAnimationFrame === 'function'
                    ? requestAnimationFrame
                    : function (cb) { return setTimeout(cb, 16); };
                raf(function () {
                    if (minDelayMs && minDelayMs > 0) setTimeout(resolve, minDelayMs);
                    else resolve();
                });
            });
        }

        function runRealTimePdfScan(u8, fileName, onEvent) {
            var notify = onEvent || function () {};
            var tGlobalStart = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            var nowMs = function () { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); };

            var raw = '';
            var hexInfo = null;
            var txt = '';
            var objCount = 0;
            var pdfVersion = '?.?';
            var revisions = 0;
            var objStmCount = 0;
            var jsCount = 0, launchCount = 0, embeddedCount = 0, hexObfCount = 0;
            var uris = [], suspUris = [];
            var findings = [];
            var score = 0;
            var layerResults = [
                { id: 'L1', name: 'L1 · Cabecera y Políglota', status: 'pending', ms: 0, whatChecks: 'Comprueba que el archivo empiece exactamente con %PDF-, cuenta sus objetos internos, revisiones %%EOF y busca ejecutables o HTML disfrazados.', summary: 'Esperando análisis...' },
                { id: 'L2', name: 'L2 · Scripts y Acciones', status: 'pending', ms: 0, whatChecks: 'Busca código /JavaScript, /JS, disparadores automáticos (/OpenAction, /AA) y funciones peligrosas como eval() o app.launchURL().', summary: 'Esperando análisis...' },
                { id: 'L3', name: 'L3 · Comandos y Enlaces', status: 'pending', ms: 0, whatChecks: 'Rastrea órdenes /Launch que intentan abrir programas del sistema, formularios /SubmitForm que envían datos y enlaces /URI de phishing.', summary: 'Esperando análisis...' },
                { id: 'L4', name: 'L4 · Adjuntos y Capas XFA', status: 'pending', ms: 0, whatChecks: 'Inspecciona archivos ocultos /EmbeddedFile (posibles troyanos), formularios XML /XFA, contenido /RichMedia y flujos /JBIG2Decode.', summary: 'Esperando análisis...' },
                { id: 'L5', name: 'L5 · Streams Comprimidos', status: 'pending', ms: 0, whatChecks: 'Descomprime en tiempo real los flujos /FlateDecode reales del PDF y decodifica palabras ofuscadas en #HEX (como /J#61vaScript).', summary: 'Esperando análisis...' },
                { id: 'L6', name: 'L6 · SHA-256 e Integridad', status: 'pending', ms: 0, whatChecks: 'Calcula la huella criptográfica real SHA-256 de todo el archivo y verifica que tu motor antimalware (6.ª capa de ADN) esté intacto.', summary: 'Esperando análisis...' }
            ];
            var flateStats = { streamsFound: 0, streamsInflated: 0, inflatedBytes: 0, hiddenThreats: [], hiddenUris: [] };
            var sha256Hex = '';

            // ── CAPA 1 REAL: Cabecera %PDF, políglotas, binarios embebidos y objetos ──
            notify({ phase: 'start', idx: 0, pct: 8, banner: 'Capa 1/6 · Inspeccionando cabecera binaria, objetos y firmas políglotas...', log: '[L1] LEYENDO ' + u8.length.toLocaleString('es-MX') + ' BYTES REALES EN MEMORIA LOCAL...' });
            if (u8.length > 5 * 1024 * 1024) {
                notify({ phase: 'info', idx: 0, log: '[INFO] Archivo grande (' + (u8.length / (1024 * 1024)).toFixed(1) + ' MB): muestreo optimizado (4 MB inicio + 1 MB final + hasta 24 streams /FlateDecode) para cuidar RAM.' });
            }
            return yieldScanFrame(90).then(function () {
                var t0 = nowMs();
                raw = bytesToLatin1Sample(u8);
                hexInfo = decodePdfHexNames(raw);
                txt = hexInfo.decoded;
                var pdfOffset = raw.indexOf('%PDF-');
                var verMatch = raw.match(/%PDF-(\d\.\d)/);
                pdfVersion = verMatch ? verMatch[1] : '?.?';
                revisions = (raw.match(/%%EOF/g) || []).length;
                objCount = (raw.match(/\b\d+\s+\d+\s+obj\b/g) || []).length;
                objStmCount = (txt.match(/\/ObjStm\b/g) || []).length;

                var polyglotHits = [];
                if (pdfOffset > 8) polyglotHits.push({ ev: 'Offset %PDF- = ' + pdfOffset + ' bytes', msg: 'Cabecera %PDF desplazada (' + pdfOffset + ' B): posible archivo políglota' });
                if (/MZ\x90\x00/.test(raw)) polyglotHits.push({ ev: 'Firma MZ\\x90\\x00 (PE/EXE)', msg: 'Firma ejecutable Windows (MZ/PE) incrustada' });
                if (/\x7fELF/.test(raw)) polyglotHits.push({ ev: 'Firma 0x7F ELF', msg: 'Firma binaria ELF Linux/Android incrustada' });
                if (/<script[\s>]/i.test(txt)) polyglotHits.push({ ev: 'Etiqueta <script> HTML', msg: 'Etiqueta HTML <script> detectada en el flujo' });
                if (/(powershell(?:\.exe)?|cmd\.exe|\/bin\/sh\b|wscript\.shell|mshta\.exe)/i.test(txt)) {
                    var cm = txt.match(/(powershell(?:\.exe)?|cmd\.exe|\/bin\/sh\b|wscript\.shell|mshta\.exe)/i);
                    polyglotHits.push({ ev: cm ? cm[0] : 'shell command', msg: 'Referencia a intérprete de comandos (' + (cm ? cm[0] : 'Shell') + ')' });
                }
                var st1 = 'ok';
                if (polyglotHits.length) {
                    st1 = 'danger'; score += 45;
                    polyglotHits.forEach(function (h) {
                        findings.push({
                            level: 'danger',
                            layer: 'L1 · Cabecera y Políglota',
                            title: 'Estructura políglota o ejecutable incrustado',
                            text: '☣️ ' + h.msg,
                            evidence: h.ev,
                            whatIsIt: 'Se encontraron bytes ajenos al estándar PDF (como HTML ejecutable, comandos del sistema o un binario MZ/ELF) mezclados dentro del documento.',
                            danger: 'Los archivos políglotas se usan para engañar a filtros de seguridad haciéndose pasar por un PDF normal mientras contienen código ejecutable.',
                            recommendation: 'Bloquea el archivo si no confías en su origen, o ábrelo exclusivamente en Modo Seguro.'
                        });
                    });
                    layerResults[0].summary = 'Detectadas ' + polyglotHits.length + ' anomalía(s) estructurales/políglotas.';
                } else if (revisions > 3) {
                    st1 = 'warn'; score += 8;
                    findings.push({
                        level: 'info',
                        layer: 'L1 · Cabecera y Políglota',
                        title: 'Múltiples revisiones incrementales (%%EOF)',
                        text: '📄 ' + revisions + ' revisiones incrementales (%%EOF) detectadas en el historial.',
                        evidence: revisions + ' bloques %%EOF · ' + objCount + ' objetos · %PDF-' + pdfVersion,
                        whatIsIt: 'Un PDF normal recién generado suele tener 1 o 2 bloques %%EOF. Tener ' + revisions + ' indica que el documento fue editado y re-guardado varias veces.',
                        danger: 'No es malware por sí solo, pero las ediciones incrementales pueden guardar versiones anteriores o datos borrados en el historial oculto.',
                        recommendation: 'Puedes abrirlo normalmente o usar Modo Fantasma / Rayos X para inspeccionar su historial.'
                    });
                    layerResults[0].summary = '%PDF-' + pdfVersion + ' · ' + objCount + ' objetos · ' + revisions + ' revisiones %%EOF.';
                } else {
                    layerResults[0].summary = 'Cabecera %PDF-' + pdfVersion + ' limpia · ' + objCount + ' objetos · ' + Math.max(1, revisions) + ' revisión(es).';
                }
                var dt1 = Math.max(1, Math.round(nowMs() - t0));
                layerResults[0].status = st1; layerResults[0].ms = dt1;
                notify({ phase: 'done', idx: 0, status: st1, ms: dt1, pct: 18, pdfVersion: pdfVersion, objCount: objCount, log: '[L1] %PDF-' + pdfVersion + ' · ' + objCount + ' objetos · ' + Math.max(1, revisions) + ' %%EOF · ' + (st1 === 'ok' ? 'SIN POLÍGLOTA' : 'ANOMALÍA') + ' (' + dt1 + ' ms)' });

                // ── CAPA 2 REAL: Scripts activos y disparadores automáticos ──
                notify({ phase: 'start', idx: 1, pct: 24, banner: 'Capa 2/6 · Buscando /JavaScript, /OpenAction y APIs de inyección...' });
                return yieldScanFrame(95);
            }).then(function () {
                var t0 = nowMs();
                jsCount = (txt.match(/\/(?:JavaScript|JS)\b/g) || []).length;
                var openActCount = (txt.match(/\/OpenAction\b/g) || []).length;
                var aaCount = (txt.match(/\/AA\b/g) || []).length;
                var dangerousJsApis = [];
                [
                    { label: 'app.launchURL', re: /app\.launchURL\b/i },
                    { label: 'exportDataObject', re: /exportDataObject\b/i },
                    { label: 'util.printf', re: /util\.printf\b/i },
                    { label: 'Collab.collectEmailInfo', re: /Collab\.[A-Za-z]+/i },
                    { label: 'eval()', re: /\beval\s*\(/i },
                    { label: 'unescape()', re: /\bunescape\s*\(/i },
                    { label: 'String.fromCharCode', re: /String\.fromCharCode\b/i },
                    { label: 'Function()', re: /\bnew\s+Function\s*\(/i }
                ].forEach(function (c) { if (c.re.test(txt)) dangerousJsApis.push(c.label); });

                var st2 = 'ok';
                if (jsCount > 0 || dangerousJsApis.length > 0) {
                    st2 = 'danger'; score += 40 + Math.min(20, jsCount * 8);
                    findings.push({
                        level: 'danger',
                        layer: 'L2 · Scripts y Acciones',
                        title: 'Código JavaScript incrustado en el PDF',
                        text: '🚨 Código /JavaScript o /JS incrustado (' + Math.max(jsCount, 1) + '×).',
                        evidence: '/JavaScript o /JS: ' + jsCount + '×' + (dangerousJsApis.length ? (' · APIs: ' + dangerousJsApis.join(', ')) : ''),
                        whatIsIt: 'El documento contiene código programable en JavaScript dentro de sus objetos internos.',
                        danger: 'Los PDF maliciosos usan JavaScript para explotar vulnerabilidades de visores antiguos, abrir ventanas ocultas o reconstruir malware en memoria.',
                        recommendation: 'Usa «Abrir en Modo Seguro» para purgar completamente todo script antes de visualizar las hojas.'
                    });
                    if (dangerousJsApis.length) {
                        score += 20;
                        findings.push({
                            level: 'danger',
                            layer: 'L2 · Scripts y Acciones',
                            title: 'Funciones de inyección o desofuscación detectadas',
                            text: '💉 APIs de inyección detectadas: ' + dangerousJsApis.join(', '),
                            evidence: dangerousJsApis.join(' · '),
                            whatIsIt: 'Se hallaron llamadas usadas habitualmente para decodificar código oculto en tiempo real o lanzar URLs/archivos.',
                            danger: 'Alto indicio de script evasivo o intento de explotación de visor PDF.',
                            recommendation: 'Bloquea este archivo o ábrelo solo en Modo Seguro (rasterizado sin scripts).'
                        });
                    }
                }
                if (openActCount > 0 || aaCount > 0) {
                    if (st2 !== 'danger') st2 = (jsCount > 0) ? 'danger' : 'warn';
                    score += (jsCount > 0) ? 25 : 16;
                    findings.push({
                        level: st2,
                        layer: 'L2 · Scripts y Acciones',
                        title: 'Acciones automáticas al abrir o pasar página',
                        text: '⚡ Disparadores automáticos al abrir (/OpenAction: ' + openActCount + ', /AA: ' + aaCount + ').',
                        evidence: '/OpenAction: ' + openActCount + ' · /AA (Additional Actions): ' + aaCount,
                        whatIsIt: 'Son instrucciones que le dicen al visor PDF que ejecute una acción automáticamente en cuanto abres el documento, sin pedir permiso.',
                        danger: 'A veces se usan para ajustar zoom, pero combinadas con /JS o /Launch disparan ataques automáticos al abrir el archivo.',
                        recommendation: 'Si no esperabas interactividad en este PDF, ábrelo en Modo Seguro para eliminar disparadores.'
                    });
                }
                layerResults[1].summary = st2 === 'ok'
                    ? '0 scripts /JavaScript y 0 disparadores automáticos detectados.'
                    : ('/JS: ' + jsCount + ' · /OpenAction: ' + openActCount + ' · /AA: ' + aaCount + ' · APIs: ' + dangerousJsApis.length);
                var dt2 = Math.max(1, Math.round(nowMs() - t0));
                layerResults[1].status = st2; layerResults[1].ms = dt2;
                notify({ phase: 'done', idx: 1, status: st2, ms: dt2, pct: 35, log: '[L2] /JavaScript=' + jsCount + ' · /OpenAction=' + openActCount + ' · /AA=' + aaCount + ' · APIs=' + dangerousJsApis.length + ' (' + dt2 + ' ms)' });

                // ── CAPA 3 REAL: Comandos externos y enlaces phishing /URI ──
                notify({ phase: 'start', idx: 2, pct: 42, banner: 'Capa 3/6 · Rastreador de comandos /Launch, formularios y enlaces /URI...' });
                return yieldScanFrame(95);
            }).then(function () {
                var t0 = nowMs();
                launchCount = (txt.match(/\/Launch\b/g) || []).length;
                var gotoRemoteCount = (txt.match(/\/GoTo[RE]\b/g) || []).length;
                var submitFormCount = (txt.match(/\/(?:SubmitForm|ImportData)\b/g) || []).length;
                var uriRe = /\/URI\s*\(([^)]{1,260})\)/g, um;
                while ((um = uriRe.exec(txt)) !== null && uris.length < 40) {
                    var u = um[1].trim();
                    if (u && uris.indexOf(u) === -1) {
                        uris.push(u);
                        if (/^(?:javascript:|file:|data:|vbscript:)/i.test(u) || /^https?:\/\/\d{1,3}(?:\.\d{1,3}){3}/i.test(u) || /(bit\.ly|tinyurl|t\.co|rb\.gy|cutt\.ly|ngrok|trycloudflare)/i.test(u)) {
                            suspUris.push(u);
                        }
                    }
                }
                var st3 = 'ok';
                if (launchCount > 0) {
                    st3 = 'danger'; score += 50;
                    findings.push({
                        level: 'danger',
                        layer: 'L3 · Comandos y Enlaces',
                        title: 'Intento de ejecución externa (/Launch)',
                        text: '☣️ Acción /Launch (' + launchCount + '×): intenta ejecutar comandos o programas externos.',
                        evidence: '/Launch detectado ' + launchCount + ' vez/veces',
                        whatIsIt: 'La etiqueta /Launch solicita al sistema operativo ejecutar un programa, script o comando externo.',
                        danger: 'Es uno de los vectores más peligrosos en PDFs maliciosos para instalar malware en computadoras o abrir procesos sin autorización.',
                        recommendation: 'Bloquea este documento o usa Modo Seguro para eliminar toda acción externa.'
                    });
                }
                if (submitFormCount > 0) {
                    st3 = 'danger'; score += 32;
                    findings.push({
                        level: 'danger',
                        layer: 'L3 · Comandos y Enlaces',
                        title: 'Exfiltración mediante formulario (/SubmitForm)',
                        text: '📡 /SubmitForm o /ImportData (' + submitFormCount + '×): puede exfiltrar datos.',
                        evidence: '/SubmitForm / /ImportData: ' + submitFormCount + '×',
                        whatIsIt: 'Acción diseñada para enviar información del documento o formularios hacia un servidor en internet.',
                        danger: 'Se emplea en campañas de phishing para robar contraseñas, correos o datos bancarios que el usuario escriba.',
                        recommendation: 'No ingreses datos personales y abre el PDF en Modo Seguro.'
                    });
                }
                if (gotoRemoteCount > 0) {
                    if (st3 === 'ok') st3 = 'warn';
                    score += 18;
                    findings.push({
                        level: 'warn',
                        layer: 'L3 · Comandos y Enlaces',
                        title: 'Salto a documento remoto (/GoToR o /GoToE)',
                        text: '🔗 Salto a documento externo /GoToR o /GoToE (' + gotoRemoteCount + '×).',
                        evidence: '/GoToR / /GoToE: ' + gotoRemoteCount + '×',
                        whatIsIt: 'Redirige al lector a otro archivo externo o incrustado fuera de las páginas actuales.',
                        danger: 'Puede usarse para abrir documentos maliciosos encadenados o filtrar tu dirección IP en redes corporativas.',
                        recommendation: 'Verifica que conoces al remitente antes de confiar en enlaces internos.'
                    });
                }
                if (suspUris.length > 0) {
                    if (st3 === 'ok') st3 = 'warn';
                    score += 22;
                    findings.push({
                        level: 'warn',
                        layer: 'L3 · Comandos y Enlaces',
                        title: 'Enlaces sospechosos o acortados (/URI)',
                        text: '🎣 Enlaces sospechosos/acortados (' + suspUris.length + '): ' + suspUris.slice(0, 2).join(', '),
                        evidence: suspUris.slice(0, 5).join('\n'),
                        whatIsIt: 'El PDF contiene enlaces que apuntan a direcciones IP directas, esquemas peligrosos (javascript:/file:) o acortadores que ocultan el destino real.',
                        danger: 'Técnica clásica de phishing en facturas falsas, currículums o avisos bancarios para robarte cuentas.',
                        recommendation: 'No abras esos enlaces; si solo necesitas leer el documento, ábrelo en Modo Seguro.'
                    });
                } else if (uris.length > 0) {
                    findings.push({
                        level: 'info',
                        layer: 'L3 · Comandos y Enlaces',
                        title: 'Enlaces externos detectados (' + uris.length + ' /URI)',
                        text: '🌐 Contiene ' + uris.length + ' enlace(s) externo(s) /URI.',
                        evidence: uris.slice(0, 5).join('\n') + (uris.length > 5 ? ('\n… y ' + (uris.length - 5) + ' enlace(s) más') : ''),
                        whatIsIt: 'El documento incluye hipervínculos hacia páginas web o correos electrónicos.',
                        danger: 'En documentos legítimos (como portafolios o facturas) son normales, pero conviene revisar los destinos reales antes de tocarlos.',
                        recommendation: 'Revisa los enlaces listados arriba; EEnigmaPDF nunca los abre automáticamente.'
                    });
                }
                layerResults[2].summary = st3 === 'ok'
                    ? ('0 comandos /Launch · ' + uris.length + ' enlace(s) /URI sin patrones de phishing.')
                    : ('/Launch: ' + launchCount + ' · /SubmitForm: ' + submitFormCount + ' · /URI sospechosos: ' + suspUris.length);
                var dt3 = Math.max(1, Math.round(nowMs() - t0));
                layerResults[2].status = st3; layerResults[2].ms = dt3;
                notify({ phase: 'done', idx: 2, status: st3, ms: dt3, pct: 52, log: '[L3] /Launch=' + launchCount + ' · /SubmitForm=' + submitFormCount + ' · /URI=' + uris.length + ' (' + suspUris.length + ' sospech.) (' + dt3 + ' ms)' });

                // ── CAPA 4 REAL: Adjuntos incrustados, XFA, RichMedia y JBIG2 ──
                notify({ phase: 'start', idx: 3, pct: 58, banner: 'Capa 4/6 · Auditando archivos ocultos /EmbeddedFile, /XFA y /JBIG2Decode...' });
                return yieldScanFrame(95);
            }).then(function () {
                var t0 = nowMs();
                embeddedCount = (txt.match(/\/EmbeddedFile\b/g) || []).length;
                var xfaCount = (txt.match(/\/XFA\b/g) || []).length;
                var richMediaCount = (txt.match(/\/RichMedia\b/g) || []).length;
                var jbig2Count = (txt.match(/\/JBIG2Decode\b/g) || []).length;

                var st4 = 'ok';
                if (embeddedCount > 0) {
                    st4 = 'danger'; score += 36;
                    findings.push({
                        level: 'danger',
                        layer: 'L4 · Adjuntos y Capas XFA',
                        title: 'Archivo(s) oculto(s) incrustado(s) (/EmbeddedFile)',
                        text: '📦 Archivo(s) incrustado(s) oculto(s) /EmbeddedFile (' + embeddedCount + '×).',
                        evidence: '/EmbeddedFile: ' + embeddedCount + ' archivo(s) dentro del contenedor PDF',
                        whatIsIt: 'Un PDF puede actuar como una carpeta ZIP oculta guardando archivos adicionales que no son visibles en las hojas.',
                        danger: 'Los atacantes esconden ejecutables, documentos con macros o scripts dentro de /EmbeddedFile para colarlos en correos o chats.',
                        recommendation: 'Abre en Modo Seguro para desechar cualquier archivo adjunto oculto.'
                    });
                }
                if (richMediaCount > 0 || xfaCount > 0) {
                    if (st4 === 'ok') st4 = 'warn';
                    score += 22;
                    findings.push({
                        level: 'warn',
                        layer: 'L4 · Adjuntos y Capas XFA',
                        title: 'Capas interactivas complejas (/XFA o /RichMedia)',
                        text: '🧩 Capas complejas (' + (xfaCount ? '/XFA ' : '') + (richMediaCount ? '/RichMedia' : '') + ').',
                        evidence: '/XFA: ' + xfaCount + ' · /RichMedia: ' + richMediaCount,
                        whatIsIt: 'Son módulos interactivos heredados (formularios XML dinámicos o multimedia embebida) ajenos a un PDF simple.',
                        danger: 'Han sido blanco frecuente de fallos de seguridad en lectores tradicionales.',
                        recommendation: 'Si solo deseas leer o imprimir el texto, usa Modo Seguro.'
                    });
                }
                if (jbig2Count > 0) {
                    if (st4 === 'ok') st4 = 'warn';
                    score += 18;
                    findings.push({
                        level: 'warn',
                        layer: 'L4 · Adjuntos y Capas XFA',
                        title: 'Flujo comprimido /JBIG2Decode detectado',
                        text: '🧬 Flujo /JBIG2Decode (' + jbig2Count + '×): vector histórico de exploits.',
                        evidence: '/JBIG2Decode: ' + jbig2Count + ' flujo(s)',
                        whatIsIt: 'Es un algoritmo de compresión de imágenes blanco y negro usado por algunos escáneres antiguos.',
                        danger: 'Su decodificador complejo fue explotado en ataques avanzados sin clic (como ForcedEntry).',
                        recommendation: 'Conviene verificar el origen del escaneo o abrirlo en Modo Seguro.'
                    });
                }
                layerResults[3].summary = st4 === 'ok'
                    ? '0 archivos ocultos /EmbeddedFile, 0 /XFA, 0 /RichMedia y 0 /JBIG2.'
                    : ('/EmbeddedFile: ' + embeddedCount + ' · /XFA: ' + xfaCount + ' · /RichMedia: ' + richMediaCount + ' · /JBIG2: ' + jbig2Count);
                var dt4 = Math.max(1, Math.round(nowMs() - t0));
                layerResults[3].status = st4; layerResults[3].ms = dt4;
                notify({ phase: 'done', idx: 3, status: st4, ms: dt4, pct: 68, log: '[L4] /EmbeddedFile=' + embeddedCount + ' · /XFA=' + xfaCount + ' · /RichMedia=' + richMediaCount + ' · /JBIG2=' + jbig2Count + ' (' + dt4 + ' ms)' });

                // ── CAPA 5 REAL: Descompresión real de flujos /FlateDecode + Ofuscación #HEX ──
                notify({ phase: 'start', idx: 4, pct: 74, banner: 'Capa 5/6 · Descomprimiendo flujos /FlateDecode reales en busca de cargas ocultas...' });
                var t5Start = nowMs();
                return yieldScanFrame(40).then(function () {
                    return scanCompressedFlateStreamsAsync(u8, 24, 512 * 1024);
                }).then(function (fStats) {
                    flateStats = fStats;
                    hexObfCount = hexInfo.obfCount;
                    var multiFilter = /\/ASCII(?:Hex|85)Decode[\s\S]{0,60}\/FlateDecode|\/FlateDecode[\s\S]{0,60}\/ASCII(?:Hex|85)Decode/.test(txt);
                    var st5 = 'ok';
                    if (hexObfCount > 0) {
                        st5 = 'danger'; score += 42;
                        findings.push({
                            level: 'danger',
                            layer: 'L5 · Streams Comprimidos',
                            title: 'Evasión por ofuscación hexadecimal (#HEX)',
                            text: '🕵️ Palabras clave ofuscadas con #HEX (' + hexObfCount + '×): ' + hexInfo.obfNames.join(', '),
                            evidence: hexInfo.obfNames.join(' · '),
                            whatIsIt: 'El creador del archivo disfrazó etiquetas críticas sustituyendo letras por códigos hexadecimales (ej. #61 = "a").',
                            danger: 'Un PDF legítimo nunca ofusca /JavaScript ni /Launch con #HEX; esto es una señal directa de intento de evadir antivirus.',
                            recommendation: 'Bloquea este archivo de inmediato o ábrelo exclusivamente en Modo Seguro.'
                        });
                    }
                    if (flateStats.hiddenThreats.length > 0) {
                        st5 = 'danger'; score += 48;
                        var seenT = {};
                        flateStats.hiddenThreats.forEach(function (ht) {
                            if (!seenT[ht]) {
                                seenT[ht] = true;
                                findings.push({
                                    level: 'danger',
                                    layer: 'L5 · Streams Comprimidos',
                                    title: 'Carga maliciosa oculta dentro de flujo /FlateDecode',
                                    text: '☣️ [STREAM DESCOMPRIMIDO] ' + ht,
                                    evidence: 'Detectado tras descomprimir ' + flateStats.streamsInflated + ' flujo(s) /FlateDecode (' + (flateStats.inflatedBytes / 1024).toFixed(1) + ' KB)',
                                    whatIsIt: 'El código sospechoso estaba comprimido con zlib dentro del PDF para que fuera invisible al revisar el archivo en texto plano.',
                                    danger: 'Ocultar scripts o comandos dentro de flujos comprimidos es una técnica real de malware evasivo.',
                                    recommendation: 'Bloquea este PDF o purga todas sus capas con Modo Seguro.'
                                });
                            }
                        });
                    } else if (multiFilter) {
                        if (st5 === 'ok') st5 = 'warn';
                        score += 16;
                        findings.push({
                            level: 'warn',
                            layer: 'L5 · Streams Comprimidos',
                            title: 'Filtros de codificación encadenados',
                            text: '🧬 Filtros encadenados (/ASCIIHex + /FlateDecode) detectados.',
                            evidence: 'Combinación /ASCIIHexDecode o /ASCII85Decode + /FlateDecode',
                            whatIsIt: 'Un flujo del PDF aplica múltiples capas de codificación una encima de otra.',
                            danger: 'Suele emplearse para dificultar la inspección automática de cargas ocultas.',
                            recommendation: 'Usa Modo Seguro si no conoces quién generó este archivo.'
                        });
                    }
                    layerResults[4].summary = st5 === 'ok'
                        ? ('Descomprimidos ' + flateStats.streamsInflated + '/' + flateStats.streamsFound + ' flujos /FlateDecode (' + (flateStats.inflatedBytes / 1024).toFixed(1) + ' KB) · 0 amenazas ocultas.')
                        : ('Flujos inflados: ' + flateStats.streamsInflated + ' · Amenazas en stream: ' + flateStats.hiddenThreats.length + ' · Ofuscación #HEX: ' + hexObfCount);
                    var dt5 = Math.max(1, Math.round(nowMs() - t5Start));
                    layerResults[4].status = st5; layerResults[4].ms = dt5;
                    notify({ phase: 'done', idx: 4, status: st5, ms: dt5, pct: 86, log: '[L5] DESCOMPRIMIDOS ' + flateStats.streamsInflated + '/' + flateStats.streamsFound + ' FLUJOS /FlateDecode (' + (flateStats.inflatedBytes / 1024).toFixed(1) + ' KB) · #HEX=' + hexObfCount + ' (' + dt5 + ' ms)' });

                    // ── CAPA 6 REAL: Hash SHA-256 real del archivo completo + autodiagnóstico ADN ──
                    notify({ phase: 'start', idx: 5, pct: 92, banner: 'Capa 6/6 · Calculando SHA-256 real del archivo y validando integridad...' });
                    var t6Start = nowMs();
                    return yieldScanFrame(40).then(function () {
                        return computeSha256HexAsync(u8);
                    }).then(function (sha) {
                        sha256Hex = sha;
                        var selfProbe = selfTestEngine();
                        score = Math.min(100, score);
                        var severity = score >= 45 ? 'danger' : (score >= 15 ? 'warn' : 'safe');
                        var st6 = !selfProbe.ok ? 'danger' : (severity === 'danger' ? 'danger' : (severity === 'warn' ? 'warn' : 'ok'));
                        var dt6 = Math.max(1, Math.round(nowMs() - t6Start));
                        var totalMs = Math.max(1, Math.round(nowMs() - tGlobalStart));
                        layerResults[5].status = st6; layerResults[5].ms = dt6;
                        layerResults[5].summary = 'SHA-256 real calculado (' + sha256Hex.slice(0, 14) + '…) · Motor ADN ' + (selfProbe.ok ? 'intacto ✓' : 'alterado ✕') + '.';
                        notify({ phase: 'done', idx: 5, status: st6, ms: dt6, pct: 100, sha256: sha256Hex, log: '[L6] SHA-256: ' + sha256Hex.slice(0, 20) + '… · ADN=' + (selfProbe.ok ? 'OK' : 'ERR') + ' · TOTAL ' + totalMs + ' ms' });

                        return {
                            fileName: fileName || 'Documento.pdf',
                            sizeBytes: u8.length,
                            pdfVersion: pdfVersion,
                            objCount: objCount,
                            revisions: revisions,
                            objStmCount: objStmCount,
                            jsCount: jsCount,
                            launchCount: launchCount,
                            embeddedCount: embeddedCount,
                            hexObfCount: hexObfCount,
                            flateStreamsInflated: flateStats.streamsInflated,
                            flateStreamsFound: flateStats.streamsFound,
                            flateInflatedBytes: flateStats.inflatedBytes,
                            sha256: sha256Hex,
                            totalMs: totalMs,
                            uris: uris,
                            score: score,
                            severity: severity,
                            layers: layerResults,
                            findings: findings
                        };
                    });
                });
            });
        }

        function runPreImportGate(u8, fileName) {
            return new Promise(function (resolve) {
                var existing = document.getElementById('secGateOverlay');
                if (existing) existing.remove();

                var progEl = document.getElementById('progressContainer');
                var progWasActive = !!(progEl && progEl.classList.contains('active'));
                if (progWasActive) progEl.style.visibility = 'hidden';

                var overlay = document.createElement('div');
                overlay.id = 'secGateOverlay';
                overlay.className = 'sec-gate-overlay';

                var tipIdx = Math.floor(Math.random() * AWARENESS_TIPS.length);
                var safeName = fileName || 'Documento.pdf';
                var initLayers = [
                    { id: 'L1', name: 'L1 · Cabecera y Políglota' },
                    { id: 'L2', name: 'L2 · Scripts y Acciones' },
                    { id: 'L3', name: 'L3 · Comandos y Enlaces' },
                    { id: 'L4', name: 'L4 · Adjuntos y Capas XFA' },
                    { id: 'L5', name: 'L5 · Streams Comprimidos' },
                    { id: 'L6', name: 'L6 · SHA-256 e Integridad' }
                ];

                overlay.innerHTML =
                    '<div class="sec-gate-card" id="secGateCard" role="dialog" aria-modal="true">' +
                        '<div class="fx-hack-head">' +
                            '<div class="fx-hack-title"><span class="fx-hack-dot"></span><span>PHOENIX.SHIELD · ANÁLISIS REAL</span></div>' +
                            '<span class="sec-live-badge" id="secLiveBadge">ESCANEANDO</span>' +
                        '</div>' +
                        '<div class="fx-hack-rail"><div class="fx-hack-rail-fill" id="secGateRail" style="width:4%;"></div></div>' +
                        '<div class="sec-gate-topmeta">' +
                            '<div class="sec-gate-filebar">' +
                                '<span class="sec-gate-fname">📄 ' + escHtml(safeName) + '</span>' +
                                '<span class="sec-gate-fmeta" id="secGateFmeta">' + formatBytes(u8.length) + '</span>' +
                            '</div>' +
                            '<div id="secVerdictSlot" class="sec-verdict-banner scanning">' +
                                '<div id="secLiveStatusText">🔍 Iniciando auditoría real de 6 capas sobre el binario...</div>' +
                            '</div>' +
                            '<div class="sec-tabs" id="secTabsBar" role="tablist">' +
                                '<button type="button" class="sec-tab-btn active" data-stab="summary">📋 Resumen</button>' +
                                '<button type="button" class="sec-tab-btn" data-stab="findings" id="secTabFindingsBtn">🔎 Hallazgos</button>' +
                                '<button type="button" class="sec-tab-btn" data-stab="console">💻 Consola</button>' +
                                '<button type="button" class="sec-tab-btn" data-stab="aware">🧠 Guía PDF</button>' +
                            '</div>' +
                        '</div>' +
                        '<div class="sec-gate-body" id="secGateBody">' +
                            '<div class="sec-tab-pane active" data-spane="summary">' +
                                '<div class="sec-section-label">6 capas auditadas en tiempo real (toca cualquiera para ver su explicación)</div>' +
                                '<div class="sec-layers-grid" id="secLayersGrid">' +
                                    initLayers.map(function (ly) {
                                        return '<button type="button" class="sec-layer-pill" data-layer="' + ly.id + '"><span class="sec-layer-name">' + escHtml(ly.name) + '</span><span class="sec-layer-st">···</span></button>';
                                    }).join('') +
                                '</div>' +
                                '<div class="sec-layer-detail" id="secLayerDetailBox" style="display:none;"></div>' +
                                '<div class="sec-metrics-grid" id="secMetricsGrid" style="display:none;"></div>' +
                                '<div class="sec-awareness-box" id="secQuickTipBox">' +
                                    '<div class="sec-awareness-head">' +
                                        '<span class="sec-awareness-tag">🧠 ¿SABÍAS QUÉ ESCONDE UN PDF?</span>' +
                                        '<button type="button" class="sec-awareness-next" id="secTipNextBtn">Otro dato ▸</button>' +
                                    '</div>' +
                                    '<div class="sec-awareness-title" id="secTipTitle"></div>' +
                                    '<div class="sec-awareness-text" id="secTipText"></div>' +
                                '</div>' +
                            '</div>' +
                            '<div class="sec-tab-pane" data-spane="findings" id="secFindingsPane">' +
                                '<div class="sec-empty-box">⏳ Analizando el archivo… aquí verás el detalle completo de cada hallazgo y su explicación.</div>' +
                            '</div>' +
                            '<div class="sec-tab-pane" data-spane="console">' +
                                '<div class="sec-section-label">Registro forense en vivo (datos reales del escaneo)</div>' +
                                '<div class="sec-console-box" id="secGateLog"></div>' +
                                '<div id="secShaCardSlot"></div>' +
                                '<div class="sec-glossary-box">' +
                                    '<div class="sec-glossary-title">📖 ¿Qué significa cada dato técnico?</div>' +
                                    '<div class="sec-glossary-item"><strong>%PDF-1.x y objetos (obj):</strong> indica la versión del estándar PDF y cuántos bloques internos componen el documento (texto, fuentes, imágenes o scripts).</div>' +
                                    '<div class="sec-glossary-item"><strong>%%EOF (Revisiones):</strong> cada vez que un PDF se edita y guarda encima, añade un bloque %%EOF al historial interno.</div>' +
                                    '<div class="sec-glossary-item"><strong>/FlateDecode (Streams):</strong> flujos comprimidos con zlib dentro del PDF; PHOENIX.SHIELD los descomprime de verdad para revisar si esconden código malicioso.</div>' +
                                    '<div class="sec-glossary-item"><strong>SHA-256:</strong> huella digital criptográfica única de este archivo; si cambia un solo bit, la huella cambia por completo.</div>' +
                                '</div>' +
                            '</div>' +
                            '<div class="sec-tab-pane" data-spane="aware">' +
                                '<div class="sec-section-label">Un PDF esconde más de lo que imaginas · Guía rápida</div>' +
                                AWARENESS_TIPS.map(function (t, i) {
                                    return '<div class="sec-aware-card"><div class="sec-aware-num">0' + (i + 1) + '</div><div><div class="sec-awareness-title">' + escHtml(t.title) + '</div><div class="sec-awareness-text">' + escHtml(t.text) + '</div></div></div>';
                                }).join('') +
                            '</div>' +
                        '</div>' +
                        '<div class="sec-gate-actions" id="secGateActions">' +
                            '<button type="button" class="sec-gate-btn" id="secGateAbortEarly">✕ Cancelar importación</button>' +
                        '</div>' +
                    '</div>';

                document.body.appendChild(overlay);

                var cardEl = overlay.querySelector('#secGateCard');
                var railEl = overlay.querySelector('#secGateRail');
                var badgeEl = overlay.querySelector('#secLiveBadge');
                var fmetaEl = overlay.querySelector('#secGateFmeta');
                var logEl = overlay.querySelector('#secGateLog');
                var verdictSlot = overlay.querySelector('#secVerdictSlot');
                var liveTxtEl = overlay.querySelector('#secLiveStatusText');
                var bodyScrollEl = overlay.querySelector('#secGateBody');
                var actionsEl = overlay.querySelector('#secGateActions');
                var closed = false;
                var finalReport = null;

                function switchTab(tabId) {
                    overlay.querySelectorAll('.sec-tab-btn').forEach(function (b) {
                        b.classList.toggle('active', b.getAttribute('data-stab') === tabId);
                    });
                    overlay.querySelectorAll('.sec-tab-pane').forEach(function (p) {
                        p.classList.toggle('active', p.getAttribute('data-spane') === tabId);
                    });
                    if (bodyScrollEl) bodyScrollEl.scrollTop = 0;
                }

                overlay.querySelectorAll('.sec-tab-btn').forEach(function (btn) {
                    btn.addEventListener('click', function () {
                        vibrate(8);
                        switchTab(btn.getAttribute('data-stab'));
                    });
                });

                function renderTip() {
                    var t = AWARENESS_TIPS[tipIdx % AWARENESS_TIPS.length];
                    var tt = overlay.querySelector('#secTipTitle');
                    var tx = overlay.querySelector('#secTipText');
                    if (tt) tt.textContent = t.title;
                    if (tx) tx.textContent = t.text;
                }
                renderTip();

                overlay.querySelector('#secTipNextBtn').addEventListener('click', function () {
                    tipIdx = (tipIdx + 1) % AWARENESS_TIPS.length;
                    renderTip();
                });

                function pushLog(line, cls) {
                    if (closed || !logEl || !line) return;
                    var d = document.createElement('div');
                    d.className = 'sec-console-line' + (cls ? ' ' + cls : '');
                    d.textContent = line;
                    logEl.appendChild(d);
                    logEl.scrollTop = logEl.scrollHeight;
                }

                function showLayerExplanation(layerObj) {
                    var box = overlay.querySelector('#secLayerDetailBox');
                    if (!box || !layerObj) return;
                    var stLabel = layerObj.status === 'danger' ? '☣️ Riesgo crítico' : (layerObj.status === 'warn' ? '⚠️ Precaución' : (layerObj.status === 'ok' ? '✅ Verificada sin amenazas' : '⏳ Analizando'));
                    box.style.display = 'block';
                    box.className = 'sec-layer-detail st-' + (layerObj.status || 'ok');
                    box.innerHTML =
                        '<div class="sec-ld-head"><strong>' + escHtml(layerObj.name) + '</strong><span>' + stLabel + (layerObj.ms ? (' · ' + layerObj.ms + ' ms') : '') + '</span></div>' +
                        '<div class="sec-ld-row"><strong>Resultado:</strong> ' + escHtml(layerObj.summary || '') + '</div>' +
                        '<div class="sec-ld-row"><strong>¿Qué revisa esta capa?</strong> ' + escHtml(layerObj.whatChecks || '') + '</div>';
                }

                function closeWith(action) {
                    if (closed) return;
                    closed = true;
                    if (activeCancelFn === cancelNow) activeCancelFn = null;
                    try { overlay.remove(); } catch (e) {}
                    if (progWasActive && progEl) progEl.style.visibility = '';
                    resolve({ action: action, report: finalReport });
                }

                function cancelNow() { closeWith('block'); }
                activeCancelFn = cancelNow;
                overlay.querySelector('#secGateAbortEarly').addEventListener('click', cancelNow);

                runRealTimePdfScan(u8, safeName, function (ev) {
                    if (closed || !ev) return;
                    if (typeof ev.pct === 'number' && railEl) railEl.style.width = ev.pct + '%';
                    if (ev.banner && liveTxtEl) liveTxtEl.textContent = '🔍 ' + ev.banner;
                    if (ev.pdfVersion && fmetaEl) {
                        fmetaEl.textContent = formatBytes(u8.length) + ' · PDF ' + ev.pdfVersion + ' · ' + (ev.objCount || 0) + ' obj';
                    }
                    var layerId = 'L' + (ev.idx + 1);
                    var pill = overlay.querySelector('.sec-layer-pill[data-layer="' + layerId + '"]');
                    if (pill) {
                        var stEl = pill.querySelector('.sec-layer-st');
                        if (ev.phase === 'start') {
                            pill.className = 'sec-layer-pill scanning';
                            if (stEl) stEl.textContent = 'SCAN';
                        } else if (ev.phase === 'done') {
                            pill.className = 'sec-layer-pill ' + ev.status;
                            if (stEl) {
                                var icon = ev.status === 'danger' ? '☣' : (ev.status === 'warn' ? '⚠' : '✓');
                                stEl.textContent = icon + ' ' + ev.ms + 'ms';
                            }
                        }
                    }
                    if (ev.log) pushLog(ev.log, ev.status === 'danger' ? 'danger' : (ev.status === 'warn' ? 'warn' : (ev.phase === 'done' ? 'ok' : 'hl')));
                }).then(function (report) {
                    if (closed) return;
                    finalReport = report;
                    cardEl.classList.add('sev-' + report.severity);
                    if (badgeEl) {
                        badgeEl.className = 'sec-live-badge ' + report.severity;
                        badgeEl.textContent = report.severity === 'danger' ? ('PELIGRO · ' + report.score + '/100') : (report.severity === 'warn' ? ('ALERTA · ' + report.score + '/100') : ('SEGURO · ' + report.score + '/100'));
                    }
                    if (report.severity === 'danger') {
                        vibrate([30, 40, 30]);
                        playSound('error');
                    } else if (report.severity === 'warn') {
                        vibrate(22);
                    } else {
                        playSound('success');
                    }

                    // 1) Banner de veredicto conciso y claro (sin saturar)
                    var verdictHead = report.severity === 'danger'
                        ? '🚨 <strong>PELIGRO CRÍTICO:</strong> se detectaron ' + report.findings.length + ' hallazgo(s) de alto riesgo. Revisa la pestaña <strong>Hallazgos</strong> o abre en <strong>Modo Seguro</strong>.'
                        : (report.severity === 'warn'
                            ? '⚠️ <strong>PRECAUCIÓN:</strong> se detectaron ' + report.findings.length + ' elemento(s) que requieren revisión en la pestaña <strong>Hallazgos</strong>.'
                            : '✅ <strong>PDF VERIFICADO · 6/6 CAPAS LIMPIAS:</strong> sin scripts maliciosos, sin comandos ocultos ni cargas en flujos comprimidos.');
                    verdictSlot.className = 'sec-verdict-banner ' + report.severity;
                    verdictSlot.innerHTML = '<div>' + verdictHead + '</div>';

                    // 2) Enlazar clic en cada una de las 6 capas para explicar exactamente qué revisó y encontró
                    report.layers.forEach(function (ly) {
                        var pill = overlay.querySelector('.sec-layer-pill[data-layer="' + ly.id + '"]');
                        if (!pill) return;
                        pill.addEventListener('click', function () {
                            vibrate(8);
                            overlay.querySelectorAll('.sec-layer-pill').forEach(function (x) { x.classList.remove('selected'); });
                            pill.classList.add('selected');
                            showLayerExplanation(ly);
                        });
                    });
                    // Mostrar explicación inicial de la capa más relevante
                    var focusLayer = report.layers.filter(function (l) { return l.status === 'danger' || l.status === 'warn'; })[0] || report.layers[0];
                    var focusPill = overlay.querySelector('.sec-layer-pill[data-layer="' + focusLayer.id + '"]');
                    if (focusPill) focusPill.classList.add('selected');
                    showLayerExplanation(focusLayer);

                    // 3) Tarjetas de métricas claras y explicadas en Resumen
                    var metricsEl = overlay.querySelector('#secMetricsGrid');
                    if (metricsEl) {
                        metricsEl.style.display = 'grid';
                        metricsEl.innerHTML =
                            '<div class="sec-metric-card"><div class="sec-metric-val">' + report.objCount + '</div><div class="sec-metric-lbl">Objetos PDF</div><div class="sec-metric-hint">Bloques internos auditados</div></div>' +
                            '<div class="sec-metric-card"><div class="sec-metric-val">' + report.flateStreamsInflated + '/' + report.flateStreamsFound + '</div><div class="sec-metric-lbl">Streams ZIP</div><div class="sec-metric-hint">' + (report.flateInflatedBytes / 1024).toFixed(1) + ' KB descomprimidos</div></div>' +
                            '<div class="sec-metric-card"><div class="sec-metric-val">' + report.totalMs + ' ms</div><div class="sec-metric-lbl">Tiempo real</div><div class="sec-metric-hint">Escaneo 100% local</div></div>' +
                            '<div class="sec-metric-card"><div class="sec-metric-val">' + report.score + '/100</div><div class="sec-metric-lbl">Índice riesgo</div><div class="sec-metric-hint">' + (report.severity === 'safe' ? 'Sin amenazas' : 'Revisar hallazgos') + '</div></div>';
                    }

                    // 4) Pestaña Hallazgos con explicación completa de cada elemento encontrado
                    var tabFindBtn = overlay.querySelector('#secTabFindingsBtn');
                    if (tabFindBtn) {
                        tabFindBtn.innerHTML = '🔎 Hallazgos' + (report.findings.length ? (' <span class="sec-tab-cnt ' + report.severity + '">' + report.findings.length + '</span>') : ' <span class="sec-tab-cnt safe">0</span>');
                    }
                    var findPane = overlay.querySelector('#secFindingsPane');
                    if (findPane) {
                        if (report.findings.length) {
                            findPane.innerHTML =
                                '<div class="sec-section-label">Detalle forense de cada hallazgo (' + report.findings.length + ')</div>' +
                                report.findings.map(function (f) {
                                    var lvlTxt = f.level === 'danger' ? '☣️ CRÍTICO' : (f.level === 'warn' ? '⚠️ PRECAUCIÓN' : 'ℹ️ INFORMATIVO');
                                    return '<div class="sec-fcard ' + escHtml(f.level) + '">' +
                                        '<div class="sec-fcard-head">' +
                                            '<span class="sec-fcard-badge ' + escHtml(f.level) + '">' + lvlTxt + '</span>' +
                                            '<span class="sec-fcard-layer">' + escHtml(f.layer || 'Auditoría PDF') + '</span>' +
                                        '</div>' +
                                        '<div class="sec-fcard-title">' + escHtml(f.title || f.text) + '</div>' +
                                        (f.evidence ? '<div class="sec-fcard-ev"><strong>Evidencia real:</strong><pre>' + escHtml(f.evidence) + '</pre></div>' : '') +
                                        (f.whatIsIt ? '<div class="sec-fcard-row"><strong>¿Qué significa?</strong> ' + escHtml(f.whatIsIt) + '</div>' : '') +
                                        (f.danger ? '<div class="sec-fcard-row"><strong>¿Qué peligro implica?</strong> ' + escHtml(f.danger) + '</div>' : '') +
                                        (f.recommendation ? '<div class="sec-fcard-rec">🛡️ <strong>Recomendación:</strong> ' + escHtml(f.recommendation) + '</div>' : '') +
                                    '</div>';
                                }).join('');
                        } else {
                            findPane.innerHTML =
                                '<div class="sec-clean-box">' +
                                    '<div class="sec-clean-title">✅ 0 amenazas encontradas en este PDF</div>' +
                                    '<p class="sec-clean-sub">Se inspeccionaron todas las capas internas y flujos comprimidos reales sin hallar código malicioso:</p>' +
                                    '<ul class="sec-clean-list">' +
                                        '<li><strong>Sin scripts ocultos:</strong> 0 bloques <code>/JavaScript</code>, <code>/JS</code> ni disparadores automáticos.</li>' +
                                        '<li><strong>Sin comandos externos:</strong> 0 acciones <code>/Launch</code> ni formularios de exfiltración <code>/SubmitForm</code>.</li>' +
                                        '<li><strong>Sin adjuntos ocultos:</strong> 0 archivos escondidos en <code>/EmbeddedFile</code>, <code>/XFA</code> o <code>/RichMedia</code>.</li>' +
                                        '<li><strong>Flujos comprimidos limpios:</strong> ' + report.flateStreamsInflated + ' flujo(s) <code>/FlateDecode</code> (' + (report.flateInflatedBytes / 1024).toFixed(1) + ' KB) descomprimidos y verificados.</li>' +
                                    '</ul>' +
                                '</div>';
                        }
                    }

                    // 5) Tarjeta SHA-256 completa y copiable en Consola
                    var shaSlot = overlay.querySelector('#secShaCardSlot');
                    if (shaSlot) {
                        shaSlot.innerHTML =
                            '<div class="sec-sha-card">' +
                                '<div class="sec-sha-head"><strong>🔐 Huella criptográfica SHA-256 real</strong><button type="button" class="sec-awareness-next" id="secCopyShaBtn">📋 Copiar</button></div>' +
                                '<div class="sec-sha-val">' + escHtml(report.sha256 || '') + '</div>' +
                            '</div>';
                        var cpBtn = shaSlot.querySelector('#secCopyShaBtn');
                        if (cpBtn) cpBtn.addEventListener('click', function () {
                            if (navigator.clipboard && navigator.clipboard.writeText) {
                                navigator.clipboard.writeText(report.sha256 || '').then(function () { showToast('SHA-256 copiado', 'success'); });
                            }
                        });
                    }

                    // Si hubo alertas o peligro, abrir automáticamente la pestaña Hallazgos para que vea el detalle de inmediato
                    if (report.severity !== 'safe' && report.findings.length > 0) {
                        switchTab('findings');
                    }

                    // 6) Botones inferiores claros y bien distribuidos
                    if (report.severity === 'safe') {
                        actionsEl.innerHTML =
                            '<button type="button" class="sec-gate-btn" id="secBtnCancel">✕ Cancelar</button>' +
                            '<button type="button" class="sec-gate-btn primary" id="secBtnAllow">🚀 Importar PDF seguro</button>';
                        actionsEl.querySelector('#secBtnCancel').addEventListener('click', function () { closeWith('block'); });
                        actionsEl.querySelector('#secBtnAllow').addEventListener('click', function () { closeWith('allow'); });
                    } else {
                        actionsEl.innerHTML =
                            '<button type="button" class="sec-gate-btn safe-mode" id="secBtnSafe">🛡️ Abrir en Modo Seguro (Purgar scripts, enlaces y adjuntos)</button>' +
                            '<button type="button" class="sec-gate-btn danger" id="secBtnBlock">🚫 Bloquear y Cancelar</button>' +
                            '<button type="button" class="sec-gate-btn risk" id="secBtnRisk">⚠️ Importar bajo mi riesgo</button>';
                        actionsEl.querySelector('#secBtnSafe').addEventListener('click', function () { closeWith('safe'); });
                        actionsEl.querySelector('#secBtnBlock').addEventListener('click', function () { closeWith('block'); });
                        actionsEl.querySelector('#secBtnRisk').addEventListener('click', function () { closeWith('allow'); });
                    }
                }).catch(function () {
                    closeWith('block');
                });
            });
        }

        return {
            analyzePdfThreatLayers: analyzePdfThreatLayers,
            runRealTimePdfScan: runRealTimePdfScan,
            runPreImportGate: runPreImportGate,
            readSeal: readSeal,
            shieldVersion: shieldVersion,
            selfTestEngine: selfTestEngine,
            isOpen: function () { return !!activeCancelFn; },
            cancel: function () { if (activeCancelFn) activeCancelFn(); }
        };
    })();

    window.__EENIGMA_APP_API__ = {
        getPage: function (idx) { return pages[idx] || null; },
        getAllPages: function () { return pages.slice(); },
        getFilename: function () { return sourceFilename; },
        getPageCount: function () { return pages.length; },
        getCurrentPageIndex: function () { return Math.max(0, Math.min(Math.max(0, pages.length - 1), currentPageVisible || 0)); },
        getSelectedIndexes: getSelectedIndexes,
        ensurePdfLib: function () { return ensureModule('pdflib'); },
        deliverBytes: deliverBytes,
        getPrimarySourceBytes: function () {
            for (var i = 0; i < pages.length; i++) {
                var id = pages[i] && pages[i].sourceDocId;
                if (id && sourceDocs[id]) return sourceDocs[id];
            }
            return null;
        },
        buildCurrentPdfBytes: function () {
            if (!pages || !pages.length) return Promise.reject(new Error('No hay documento abierto'));
            return buildPdfBytes(pages, { title: sourceFilename || 'EEnigmaPDF' }, null, null);
        },
        buildPagesPdfBytes: function (indices) {
            if (!pages || !pages.length) return Promise.reject(new Error('No hay documento abierto'));
            var list = (indices && indices.length)
                ? indices.map(function (i) { return pages[i]; }).filter(Boolean)
                : pages;
            if (!list.length) return Promise.reject(new Error('No hay páginas seleccionadas'));
            return buildPdfBytes(list, { title: sourceFilename || 'EEnigmaPDF' }, null, null);
        },
        exportSanitizedPdf: function () {
            if (!pages || !pages.length) { showError('Carga un PDF primero'); return; }
            showProgress('👻 Sanitizando en Modo Fantasma...');
            var spyHud = (window.EEnigmaSpyScan && window.EEnigmaSpyScan.openOverlay)
                ? window.EEnigmaSpyScan.openOverlay({
                    title: 'GHOST.SANITIZER // PURGA FORENSE DE METADATOS',
                    subtitle: 'STRIP XMP · %%EOF · ANNOTS · SCRIPTS · 100% LOCAL',
                    hexBadges: ['PURGE.XMP', 'ZERO.EXIF', 'RASTER.CLEAN'],
                    logs: [
                        '[01] DESTRUYENDO METADATOS, ANOTACIONES Y REVISIONES %%EOF...',
                        '[02] RECONSTRUYENDO ' + pages.length + ' HOJA(S) EN CONTENEDOR LIMPIO...'
                    ]
                })
                : null;
            var cleanPages = pages.map(function (p) { return Object.assign({}, p, { _forceRaster: true, annotations: [] }); });
            buildPdfBytes(cleanPages, { title: '', author: '', subject: '', creator: '', keywords: [] }, null, function (done, tot) {
                var pct = 10 + (done / Math.max(1, tot)) * 82;
                updateProgress(pct, 'Limpiando metadatos ' + done + '/' + tot + '...');
                if (spyHud) spyHud.setProgress(pct, '[03] PURGANDO HOJA ' + done + '/' + tot + '...');
            }).then(function (bytes) {
                if (spyHud) spyHud.setHexBytes(bytes, ['GHOST.OK', '0·SCRIPTS', '1·%%EOF']);
                deliverBytes(bytes, (sourceFilename || 'Documento') + '_Fantasma_Limpio', 'pdf', 'application/pdf');
                updateProgress(100, '¡PDF Sanitizado!');
                var doneP = spyHud
                    ? spyHud.finish('[04] ✓ PDF SANITIZADO SIN RASTROS NI METADATOS', 400)
                    : Promise.resolve();
                doneP.then(function () { hideProgress(); showToast('👻 PDF limpio sin metadatos ni historial', 'success'); playSound('success'); });
            }).catch(function (err) {
                if (spyHud) spyHud.close();
                hideProgress();
                showError((err && err.message) || 'No se pudo sanitizar el PDF');
            });
        },
        loadPdfBytesIntoApp: function (u8, filename) {
            if (!u8 || !u8.length || !libsReady()) return Promise.reject(new Error('Bytes PDF vacíos'));
            var fname = filename || 'Documento_Descifrado.pdf';
            var blob = new Blob([u8], { type: 'application/pdf' });
            blob.name = fname;
            showProgress('Abriendo PDF descifrado...');
            return readPdfPages(blob, 'Renderizando', function (d, t, l) {
                updateProgress(8 + (d / Math.max(1, t)) * 88, l + ' página ' + d + ' de ' + t + '...');
            }).then(function (loaded) {
                sourceFilename = stripExt(fname);
                pages = loaded;
                selectedPages = {}; history = []; historyIndex = -1; currentPageVisible = 0;
                saveState(); refreshAllViews();
                updateProgress(100, '¡Listo!');
                setTimeout(function () {
                    hideProgress();
                    updateStatus('✅ Descifrado y abierto: ' + sourceFilename + ' · ' + pages.length + ' págs.');
                    showToast('PDF abierto (' + pages.length + ' págs.)', 'success');
                    playSound('success');
                }, 220);
            }).catch(function (err) {
                hideProgress();
                if (err && err.cancelledBySecurity) { showToast('🛡️ Apertura cancelada por seguridad', 'info'); return; }
                showError((err && err.message) || 'Error abriendo PDF descifrado');
            });
        },
        runOcr: runNativeOcr,
        updatePage: function (idx, updated) {
            if (!pages[idx]) return;
            pages[idx] = updated;
            saveState();
            refreshAllViews();
            if (viewerModal.classList.contains('active') && viewerCurrentIndex === idx) {
                viewerImage.src = pages[idx].dataUrl;
            }
        },
        appendScannedPages: function (scannedList) {
            if (!scannedList || !scannedList.length) return;
            if (pages.length === 0) sourceFilename = 'Escaneo_EEnigmaPDF';
            pages = pages.concat(scannedList);
            saveState();
            refreshAllViews();
            updateStatus('✅ +' + scannedList.length + ' hoja(s) escaneada(s) · Total: ' + pages.length);
            showToast('Escaneo añadido (+' + scannedList.length + ' pág.)', 'success');
            playSound('success');
        },
        appendDiagramPage: function (pageObj, title) {
            if (!pageObj) return;
            if (pages.length === 0) sourceFilename = stripExt(title || 'Mapa_Mental_EEnigmaPDF');
            pages.push(pageObj);
            saveState();
            refreshAllViews();
            updateStatus('✅ Diagrama añadido al PDF · Total: ' + pages.length + ' pág(s).');
            showToast('Diagrama añadido como página ' + pages.length, 'success');
            playSound('xp-levelup');
        },
        toast: showToast,
        vibrate: vibrate,
        playSound: playSound,
        shareDocument: shareQuickPdf,
        openPrint: function (idx) {
            var targetIdx = typeof idx === 'number' ? idx : (currentPageVisible || 0);
            openLazyModule('printer', function () {
                if (window.EEnigmaPrinter && typeof window.EEnigmaPrinter.open === 'function') {
                    window.EEnigmaPrinter.open(targetIdx);
                }
            });
        },
        openToolModal: openToolModal,
        closeToolModal: closeToolModal,
        showProgress: showProgress,
        updateProgress: updateProgress,
        hideProgress: hideProgress,
        escapeHtml: escapeHtml
    };

    /* ── Fase 1: Recepción de PDFs e Imágenes compartidos desde Android ── */
    function loadIncomingBatch(items, mode) {
        if (!items || !items.length || !libsReady()) return;
        var hasSharedPdf = items.some(function (it) {
            return (it.mime && it.mime.indexOf('pdf') >= 0) || /\.pdf$/i.test(it.name || '');
        });
        showProgress('Importando archivo compartido...');
        var collected = [], idx = 0, blockedCount = 0;

        function nextItem() {
            if (idx >= items.length) {
                if (collected.length === 0) {
                    hideProgress();
                    if (blockedCount > 0) showToast('🛡️ Importación bloqueada por Escudo Forense', 'info');
                    else showError('No se pudo importar ningún archivo válido.');
                    return;
                }
                var readerStartIndex = 0;
                if (mode === 'replace') {
                    sourceFilename = stripExt(items[0].name || 'Documento_compartido');
                    pages = collected;
                    selectedPages = {}; history = []; historyIndex = -1; currentPageVisible = 0;
                    readerStartIndex = 0;
                } else {
                    if (pages.length === 0) sourceFilename = stripExt(items[0].name || 'Documento_compartido');
                    readerStartIndex = pages.length;
                    pages = pages.concat(collected);
                }
                saveState();
                refreshAllViews();
                updateProgress(100, '¡Completado!');
                setTimeout(function () {
                    hideProgress();
                    updateStatus('✅ ' + sourceFilename + ' · ' + pages.length + ' págs.');
                    if (hasSharedPdf && window.EEnigmaReader && typeof window.EEnigmaReader.open === 'function') {
                        window.EEnigmaReader.open(readerStartIndex);
                    } else {
                        showToast('Importado en espacio de trabajo (+' + collected.length + ' págs.)', 'success');
                        playSound('success');
                    }
                }, 220);
                return;
            }

            var item = items[idx];
            var isPdf = (item.mime && item.mime.indexOf('pdf') >= 0) || /\.pdf$/i.test(item.name || '');
            fetch(item.url).then(function (r) {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return isPdf ? r.arrayBuffer() : r.blob();
            }).then(function (data) {
                if (isPdf) {
                    var incId = null;
                    if (item.url && item.url.indexOf('/incoming/') >= 0) {
                        incId = item.url.split('/incoming/')[1].split('?')[0];
                    }
                    return readPdfBuffer(data, item.name || 'compartido.pdf', 'Cargando', function (d, t, l) {
                        updateProgress(10 + (d / t) * 84, l + ' pág. ' + d + '/' + t + '...');
                    }, incId).then(function (loaded) {
                        collected = collected.concat(loaded);
                    });
                }
                return new Promise(function (res, rej) {
                    var fr = new FileReader();
                    fr.onload = function (ev) {
                        loadImage(ev.target.result).then(function (im) {
                            var c = document.createElement('canvas');
                            var sc = Math.min(1, 1900 / Math.max(im.naturalWidth, im.naturalHeight));
                            c.width = Math.max(1, Math.round(im.naturalWidth * sc));
                            c.height = Math.max(1, Math.round(im.naturalHeight * sc));
                            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
                            var u = c.toDataURL('image/jpeg', 0.92);
                            collected.push({ dataUrl: u, baseDataUrl: u, width: c.width, height: c.height, rotation: 0, layers: [], textBlocks: [], annotations: [] });
                            res();
                        }).catch(rej);
                    };
                    fr.onerror = rej;
                    fr.readAsDataURL(data);
                });
            }).then(function () {
                idx++;
                nextItem();
            }).catch(function (err) {
                if (err && err.cancelledBySecurity) {
                    blockedCount++;
                    showToast('🛡️ Bloqueado por seguridad: ' + (item.name || 'PDF'), 'info');
                } else {
                    console.error('[Incoming]', err);
                    showToast('Error al abrir: ' + (item.name || 'archivo'), 'error');
                }
                idx++;
                nextItem();
            });
        }
        nextItem();
    }

    window.__EENIGMA_ON_INCOMING_FILES__ = function (items) {
        if (!items || !items.length) return;
        if (pages.length === 0) {
            loadIncomingBatch(items, 'replace');
            return;
        }
        var label = items.length === 1 ? (items[0].name || 'Archivo compartido') : (items.length + ' archivos compartidos');
        var icoDoc = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';
        var icoAppend = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>';
        var icoReplace = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>';
        openToolModal(
            '📨 Archivo recibido',
            '<div class="tm-file-pill">' +
                '<span class="tm-file-pill-ico" aria-hidden="true">' + icoDoc + '</span>' +
                '<span class="tm-file-pill-name">' + escapeHtml(label) + '</span>' +
            '</div>' +
            '<p class="tm-file-desc">Ya tienes un documento abierto en el espacio de trabajo. ¿Qué deseas hacer con este archivo?</p>',
            [
                { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
                { label: 'Anexar al actual', icon: icoAppend, class: 'btn-teal', action: 'append', handler: function () { closeToolModal(); loadIncomingBatch(items, 'append'); } },
                { label: 'Abrir como nuevo', icon: icoReplace, class: 'btn-primary', action: 'replace', handler: function () { closeToolModal(); loadIncomingBatch(items, 'replace'); } }
            ]
        );
    };

    function bindMenu(btn, fn) { if (btn) btn.addEventListener('click', function () { closeAllMenus(); fn(); }); }

    /* ── Inicialización ── */
    function init() {
        try {
            initTheme();
            setupViewerGestures();
            bindEmptyButtons();
            libsReady();

            var tipsEggCount = 0;
            var tipsEggLastAt = 0;
            if (infoBannerToggle) infoBannerToggle.addEventListener('click', function () {
                var open = infoBanner.classList.toggle('open');
                infoBannerToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
                try { localStorage.setItem('eenigmapdf-tips-open', open ? '1' : '0'); } catch (e) {}
                vibrate(12);

                if (!canTriggerEgg(5)) { tipsEggCount = 0; return; }
                var nowT = Date.now();
                if (nowT - tipsEggLastAt > 4500) tipsEggCount = 0;
                tipsEggLastAt = nowT;
                tipsEggCount++;

                if (tipsEggCount === 6) {
                    playSound('swatch');
                    showToast('¿Buscas algún consejo secreto por aquí...?', 'info');
                } else if (tipsEggCount === 7) {
                    playSound('swatch');
                    showToast('Mmm... parece que te divierte abrir y cerrar esto.', 'info');
                } else if (tipsEggCount === 8) {
                    playSound('swatch');
                    vibrate(18);
                    showToast('¿De verdad crees que escondí algo aquí adentro?', 'info');
                } else if (tipsEggCount === 9) {
                    playSound('select');
                    vibrate([16, 30, 22]);
                    if (infoBanner) {
                        infoBanner.classList.remove('phoenix-charge-pulse');
                        void infoBanner.offsetWidth;
                        infoBanner.classList.add('phoenix-charge-pulse');
                    }
                    showToast('¡Un toque más y despertarás al Fénix!', 'info');
                } else if (tipsEggCount >= 10) {
                    tipsEggCount = 0;
                    if (infoBanner) infoBanner.classList.remove('phoenix-charge-pulse');
                    openPhoenixAwakeningEasterEgg();
                }
            });

            /* Archivo */
            bindMenu(btnLoadPdf, function () { pdfInput.click(); vibrate(16); });
            bindMenu(btnAppendPdf, function () { appendInput.click(); vibrate(16); });
            bindMenu(btnScanDoc, function () { openLazyModule('scanner', function () { window.EEnigmaScanner.open(); }); vibrate(16); });
            bindMenu(btnImagesPdf, function () { imagesInput.click(); vibrate(16); });
            bindMenu(btnBlankPage, openBlankPageTool);
            bindMenu(btnCreateDiagram, function () { openLazyModule('diagram', function () { window.EEnigmaDiagram.open(); }); vibrate(16); });
            bindMenu(toolDiagram, function () { openLazyModule('diagram', function () { window.EEnigmaDiagram.open(); }); vibrate(16); });
            bindMenu(btnDocInfo, openDocInfoTool);
            bindMenu(btnPdfToImages, openExportImagesTool);
            bindMenu(saveBtn, openSaveOptions);
            bindMenu(printBtn, function () {
                openLazyModule('printer', function () { window.EEnigmaPrinter.open(currentPageVisible || 0); });
            });
            if (headerPrintBtn) headerPrintBtn.addEventListener('click', function () {
                openLazyModule('printer', function () { window.EEnigmaPrinter.open(currentPageVisible || 0); });
            });
            bindMenu(shareBtn, shareQuickPdf);
            bindMenu(clearBtn, clearAll);

            /* Editar */
            bindMenu(undoBtn, undo);
            bindMenu(redoBtn, redo);
            if (quickUndoBtn) quickUndoBtn.addEventListener('click', undo);
            if (quickRedoBtn) quickRedoBtn.addEventListener('click', redo);
            function openEditorWithPageSelection(kind) {
                if (pages.length === 0) { showError('Carga un PDF primero'); return; }
                var sel = getSelectedIndexes();
                if (sel.length > 0) {
                    if (kind === 'studio') {
                        openLazyModule('studio', function () {
                            window.EEnigmaStudio.open(sel[0], { mode: 'select', pageQueue: sel });
                        });
                    } else {
                        openLazyModule('architect', function () {
                            window.EEnigmaArchitect.open(sel[0], { onlySelected: true });
                        });
                    }
                    return;
                }

                // Ninguna página seleccionada: preguntar visualmente qué páginas desea editar
                var isStudio = (kind === 'studio');
                var modeName = isStudio ? 'Modo Studio' : 'Modo Arquitecto';
                var curIdx = Math.max(0, Math.min(pages.length - 1, currentPageVisible || 0));
                var picked = {};

                var cardsHtml = pages.map(function (p, i) {
                    return '<button type="button" class="ep-card" data-ep-idx="' + i + '" aria-pressed="false">' +
                        '<div class="ep-thumb-wrap">' +
                            '<img src="' + p.dataUrl + '" alt="Pág. ' + (i + 1) + '" loading="lazy" decoding="async">' +
                            '<span class="ep-check" aria-hidden="true"></span>' +
                            (i === curIdx ? '<span class="ep-cur-tag">Actual</span>' : '') +
                        '</div>' +
                        '<span class="ep-lbl">Pág. ' + (i + 1) + '</span>' +
                    '</button>';
                }).join('');

                var html =
                    '<div class="ep-picker">' +
                        '<p class="ep-intro">Aún no has seleccionado ninguna página. Toca las páginas que deseas editar en <strong>' + modeName + '</strong>:</p>' +
                        '<div class="ep-quick-bar">' +
                            '<button type="button" class="ep-chip" id="epAllBtn">✓ Todas (' + pages.length + ')</button>' +
                            '<button type="button" class="ep-chip" id="epCurBtn">📄 Solo pág. ' + (curIdx + 1) + '</button>' +
                            '<button type="button" class="ep-chip" id="epNoneBtn">Limpiar</button>' +
                            '<span class="ep-count-pill" id="epCountPill">0 sel.</span>' +
                        '</div>' +
                        '<div class="ep-grid" id="epGrid">' + cardsHtml + '</div>' +
                    '</div>';

                function getPickedList() {
                    return Object.keys(picked).map(function (k) { return parseInt(k, 10); }).sort(function (a, b) { return a - b; });
                }

                openToolModal((isStudio ? '🎨 ' : '🏛️ ') + 'Elegir páginas · ' + modeName, html, [
                    { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
                    {
                        label: 'Abrir ' + modeName,
                        class: 'btn-primary',
                        action: 'open_editor',
                        handler: function () {
                            var list = getPickedList();
                            if (!list.length) {
                                showToast('Selecciona al menos una página para editar', 'error');
                                vibrate([20, 30, 20]);
                                return;
                            }
                            selectedPages = {};
                            list.forEach(function (idx) { selectedPages[idx] = true; });
                            refreshAllViews();
                            closeToolModal();
                            if (isStudio) {
                                openLazyModule('studio', function () {
                                    window.EEnigmaStudio.open(list[0], { mode: 'select', pageQueue: list });
                                });
                            } else {
                                openLazyModule('architect', function () {
                                    window.EEnigmaArchitect.open(list[0], { onlySelected: true });
                                });
                            }
                        }
                    }
                ]);

                var gridEl = el('epGrid');
                var pillEl = el('epCountPill');
                var confirmBtn = toolModal ? toolModal.querySelector('[data-action="open_editor"]') : null;

                function syncPickerUI() {
                    var list = getPickedList();
                    if (pillEl) pillEl.textContent = list.length + ' sel.';
                    if (confirmBtn) {
                        var lblEl = confirmBtn.querySelector('.tm-btn-lbl') || confirmBtn;
                        lblEl.textContent = list.length > 0
                            ? ('Abrir ' + modeName + ' (' + list.length + ')')
                            : ('Abrir ' + modeName);
                    }
                    if (!gridEl) return;
                    gridEl.querySelectorAll('.ep-card').forEach(function (c) {
                        var idx = parseInt(c.getAttribute('data-ep-idx'), 10);
                        var on = !!picked[idx];
                        c.classList.toggle('selected', on);
                        c.setAttribute('aria-pressed', on ? 'true' : 'false');
                        var chk = c.querySelector('.ep-check');
                        if (chk) chk.textContent = on ? '✓' : '';
                    });
                }

                if (gridEl) {
                    gridEl.addEventListener('click', function (e) {
                        var card = e.target.closest('.ep-card');
                        if (!card) return;
                        var idx = parseInt(card.getAttribute('data-ep-idx'), 10);
                        if (picked[idx]) delete picked[idx];
                        else picked[idx] = true;
                        vibrate(10);
                        playSound('swatch');
                        syncPickerUI();
                    });
                }
                var allBtn = el('epAllBtn');
                var curBtn = el('epCurBtn');
                var noneBtn = el('epNoneBtn');
                if (allBtn) allBtn.addEventListener('click', function () {
                    for (var i = 0; i < pages.length; i++) picked[i] = true;
                    vibrate(12); syncPickerUI();
                });
                if (curBtn) curBtn.addEventListener('click', function () {
                    picked = {}; picked[curIdx] = true;
                    vibrate(12); syncPickerUI();
                });
                if (noneBtn) noneBtn.addEventListener('click', function () {
                    picked = {};
                    vibrate(10); syncPickerUI();
                });
                syncPickerUI();
            }

            bindMenu(toolStudio, function () { openEditorWithPageSelection('studio'); });
            bindMenu(toolArchitect, function () { openEditorWithPageSelection('architect'); });
            bindMenu(toolWatermark, openWatermarkTool);
            bindMenu(toolPageNumbers, openPageNumbersTool);
            bindMenu(toolSignature, openSignatureTool);
            bindMenu(toolFilters, openFiltersTool);
            bindMenu(toolRotateAngle, openRotateAngleTool);
            bindMenu(toolCrop, openCropTool);
            bindMenu(toolDuplicate, openDuplicateTool);

            /* Doc */
            var toolForensics = el('toolForensics');
            if (toolForensics) bindMenu(toolForensics, function () {
                openLazyModule('forensics', function () { window.EEnigmaForensics.open(); });
                vibrate(16);
            });
            var toolEditForensics = el('toolEditForensics');
            if (toolEditForensics) bindMenu(toolEditForensics, function () {
                openLazyModule('forensics', function () { window.EEnigmaForensics.open(); });
                vibrate(16);
            });
            bindMenu(toolSplit, openSplitTool);
            bindMenu(toolSplitRanges, openSplitRangesTool);
            bindMenu(toolExtract, openExtractTool);
            bindMenu(toolReorder, openReorderTool);
            bindMenu(toolExportImages, openExportImagesTool);
            bindMenu(toolCompress, openCompressTool);
            bindMenu(toolMetadata, openMetadataTool);

            /* Barra principal */
            bindForensicEasterEgg();
            bindCreatorVaultEasterEgg();
            bindSixthEnigmaEasterEgg();
            bindCreatorAccessBox();
            sideBtnFile.addEventListener('click', function () { toggleMenu('menuFile'); });
            sideBtnEdit.addEventListener('click', function () { toggleMenu('menuEdit'); });
            sideBtnDoc.addEventListener('click', function () { toggleMenu('menuDoc'); });
            sideBtnCoffee.addEventListener('click', toggleDonationPanel);
            if (donationClose) {
                donationClose.addEventListener('click', triggerDonationEasterEgg);
            }
            if (donationPanel) {
                donationPanel.addEventListener('click', function (e) {
                    if (e.target && e.target.closest && e.target.closest('#donationClose')) {
                        triggerDonationEasterEgg(e);
                    }
                }, true);
            }
            sideBtnNav.addEventListener('click', function () {
                if (navPanel.classList.contains('open')) closeNavPanel(); else openNavPanel();
            });

            /* Inputs de archivo */
            pdfInput.addEventListener('change', handlePdfUpload);
            appendInput.addEventListener('change', handlePdfAppend);
            imagesInput.addEventListener('change', handleImagesToPdf);
            insertInput.addEventListener('change', handlePdfInsert);
            navInsertInput.addEventListener('change', handleNavPdfInsert);

            /* Modales & selección */
            confirmNo.addEventListener('click', function () { confirmModal.classList.remove('active'); });
            toolModal.addEventListener('click', function (e) { if (e.target === toolModal) closeToolModal(); });
            confirmModal.addEventListener('click', function (e) { if (e.target === confirmModal) confirmModal.classList.remove('active'); });

            selectAllBtn.addEventListener('click', selectAllPages);
            deselectAllBtn.addEventListener('click', deselectAllPages);
            rotateSelectedBtn.addEventListener('click', rotateSelectedPages);
            dupSelectedBtn.addEventListener('click', function () { duplicateIndexes(getSelectedIndexes()); });
            extractSelectedBtn.addEventListener('click', extractSelectedPages);
            deleteSelectedBtn.addEventListener('click', deleteSelectedPages);

            /* Navegador lateral */
            navPanelClose.addEventListener('click', closeNavPanel);
            navBackdrop.addEventListener('click', closeNavPanel);
            navJumpBtn.addEventListener('click', jumpToPageFromInput);
            navJumpInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') jumpToPageFromInput(); });
            document.querySelectorAll('.filter-chip').forEach(function (chip) {
                chip.addEventListener('click', function () { setNavFilter(chip.getAttribute('data-nav-filter')); });
            });
            navSelectAllBtn.addEventListener('click', selectAllPages);
            navReverseBtn.addEventListener('click', function () {
                if (pages.length < 2) return;
                pages.reverse(); selectedPages = {}; saveState(); refreshAllViews();
                showToast('Orden invertido', 'success');
            });
            navDeleteSelBtn.addEventListener('click', deleteSelectedPages);
            navClearSelBtn.addEventListener('click', deselectAllPages);

            /* Visor */
            viewerCloseBtn.addEventListener('click', closeViewer);
            viewerPrevBtn.addEventListener('click', viewerPrev);
            viewerNextBtn.addEventListener('click', viewerNext);
            viewerRotateBtn.addEventListener('click', viewerRotate);
            if (viewerPrintBtn) viewerPrintBtn.addEventListener('click', function () {
                openLazyModule('printer', function () { window.EEnigmaPrinter.open(viewerCurrentIndex); });
            });
            if (viewerArchitectBtn) viewerArchitectBtn.addEventListener('click', function () {
                var sel = getSelectedIndexes();
                openLazyModule('architect', function () {
                    window.EEnigmaArchitect.open(viewerCurrentIndex, { onlySelected: sel.length > 0 && sel.indexOf(viewerCurrentIndex) >= 0 });
                });
            });
            if (viewerStudioBtn) viewerStudioBtn.addEventListener('click', function () {
                openLazyModule('studio', function () { window.EEnigmaStudio.open(viewerCurrentIndex, { mode: 'select' }); });
            });
            if (viewerScanBtn) viewerScanBtn.addEventListener('click', function () {
                openLazyModule('studio', function () { window.EEnigmaStudio.open(viewerCurrentIndex, { mode: 'scan' }); });
            });
            viewerZoomIn.addEventListener('click', viewerZoomInFn);
            viewerZoomOut.addEventListener('click', viewerZoomOutFn);
            viewerZoomReset.addEventListener('click', viewerZoomResetFn);

            /* Tema & Créditos */
            themeToggle.addEventListener('click', toggleTheme);
            creditsToggle.addEventListener('click', toggleCredits);

            /* Teclado */
            document.addEventListener('keydown', function (e) {
                if (viewerModal.classList.contains('active')) {
                    if (e.key === 'Escape') closeViewer();
                    else if (e.key === 'ArrowLeft') { e.preventDefault(); viewerPrev(); }
                    else if (e.key === 'ArrowRight') { e.preventDefault(); viewerNext(); }
                    else if (e.key === '+' || e.key === '=') viewerZoomInFn();
                    else if (e.key === '-') viewerZoomOutFn();
                    else if (e.key === '0') viewerZoomResetFn();
                    else if (e.key === 'r' || e.key === 'R') viewerRotate();
                    return;
                }
                if (e.key === 'Escape') { window.__EENIGMA_HANDLE_BACK__(); return; }
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
                else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
            });

            updateButtons();
            updateStatus('✅ EEnigmaPDF listo · 100% local');
            // Auto-guardar sesión si el usuario cambia de app o la pantalla se apaga
            document.addEventListener('visibilitychange', function () {
                if (document.visibilityState === 'hidden') window.__EENIGMA_FLUSH_SESSION__();
            });
            window.addEventListener('pagehide', function () {
                window.__EENIGMA_FLUSH_SESSION__();
            });
            // Restaurar trabajo anterior guardado automáticamente y luego atender archivos compartidos
            restoreSessionFromDb().then(function () {
                if (window.EEnigmaBridge && typeof window.EEnigmaBridge.consumePendingIncoming === 'function') {
                    setTimeout(function () { window.EEnigmaBridge.consumePendingIncoming(); }, 180);
                }
            });
            console.log('[EEnigmaPDF] inicializado correctamente.');
        } catch (err) {
            showBannerError('Error al inicializar: ' + err.message);
            console.error('[EEnigmaPDF] Error:', err);
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
