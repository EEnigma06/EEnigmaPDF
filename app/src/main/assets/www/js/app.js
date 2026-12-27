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
    var btnImagesPdf = el('btnImagesPdf');
    var btnBlankPage = el('btnBlankPage');
    var btnDocInfo = el('btnDocInfo');
    var btnPdfToImages = el('btnPdfToImages');
    var saveBtn = el('saveBtn');
    var shareBtn = el('shareBtn');
    var clearBtn = el('clearBtn');

    var undoBtn = el('undoBtn');
    var redoBtn = el('redoBtn');
    var undoCount = el('undoCount');
    var redoCount = el('redoCount');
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

    /* ── Utilidades ── */
    function libsReady() {
        var missing = [];
        if (typeof pdfjsLib === 'undefined' || !pdfjsLib.getDocument) missing.push('PDF.js');
        if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) missing.push('pdf-lib');
        if (missing.length > 0) {
            showBannerError('No se cargó: ' + missing.join(', ') + '. Verifica assets/www/lib/.');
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

    var audioContext = null;
    function playSound(type) {
        try {
            if (!audioContext) {
                var Ctx = window.AudioContext || window.webkitAudioContext;
                if (!Ctx) return;
                audioContext = new Ctx();
            }
            if (audioContext.state === 'suspended') audioContext.resume().catch(function () {});
            var osc = audioContext.createOscillator();
            var gain = audioContext.createGain();
            osc.connect(gain); gain.connect(audioContext.destination);
            var freq = type === 'success' ? 800 : type === 'error' ? 220 : 600;
            var dur = type === 'success' ? 0.08 : type === 'error' ? 0.14 : 0.04;
            osc.frequency.value = freq; gain.gain.value = 0.06;
            osc.start(); osc.stop(audioContext.currentTime + dur);
        } catch (e) {}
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

    function showProgress(msg) {
        progressContainer.classList.add('active');
        progressText.textContent = msg;
        progressBar.style.width = '0%';
        progressBar.textContent = '0%';
    }
    function updateProgress(pct, msg) {
        var p = Math.max(0, Math.min(100, pct));
        progressBar.style.width = p + '%';
        progressBar.textContent = Math.round(p) + '%';
        if (msg) progressText.textContent = msg;
    }
    function hideProgress() { progressContainer.classList.remove('active'); }
    function updateStatus(msg) { statusBar.textContent = msg; }

    function showError(msg) {
        updateStatus('❌ ' + msg);
        showToast(msg, 'error');
        playSound('error');
        vibrate([40, 25, 40]);
    }

    function updateButtons() {
        var has = pages.length > 0;
        [btnDocInfo, btnPdfToImages, saveBtn, shareBtn, clearBtn,
         toolWatermark, toolPageNumbers, toolSignature, toolFilters, toolRotateAngle, toolCrop, toolDuplicate,
         toolSplit, toolSplitRanges, toolExtract, toolReorder, toolExportImages, toolCompress, toolMetadata
        ].forEach(function (b) { if (b) b.disabled = !has; });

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
        var html = '<h3>' + escapeHtml(title) + '</h3>' + htmlBody + '<div class="modal-buttons">';
        for (var i = 0; i < buttons.length; i++) {
            var b = buttons[i];
            html += '<button type="button" class="btn ' + (b.class || 'btn-primary') + '" data-action="' + escapeHtml(b.action) + '">' + escapeHtml(b.label) + '</button>';
        }
        html += '</div>';
        toolModalContent.innerHTML = html;
        toolModal.classList.add('active');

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
                textBlocks: p.textBlocks || null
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
    }
    function updateUndoRedoButtons() {
        var uSteps = Math.max(0, historyIndex);
        var rSteps = Math.max(0, history.length - 1 - historyIndex);
        undoBtn.disabled = uSteps <= 0;
        redoBtn.disabled = rSteps <= 0;
        if (undoCount) undoCount.textContent = uSteps > 0 ? '(' + uSteps + ')' : '';
        if (redoCount) redoCount.textContent = rSteps > 0 ? '(' + rSteps + ')' : '';
    }
    function undo() {
        if (historyIndex <= 0) return;
        historyIndex--;
        isRestoringHistory = true;
        pages = clonePagesShallow(history[historyIndex]);
        selectedPages = {};
        refreshAllViews();
        isRestoringHistory = false;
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
        } catch (e) {}
    }
    function applyTheme(theme) {
        currentTheme = theme;
        document.documentElement.setAttribute('data-theme', theme);
        themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
        if (metaThemeColor) metaThemeColor.setAttribute('content', theme === 'dark' ? '#16181D' : '#4169E1');
        try { localStorage.setItem('eenigmapdf-theme', theme); } catch (e) {}
    }
    function toggleTheme() { applyTheme(currentTheme === 'dark' ? 'light' : 'dark'); vibrate(16); playSound('click'); }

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

    function renderPdfPage(pdf, num) {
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
                return extractTextBlocks(page, vp).then(function (blocks) {
                    if (typeof page.cleanup === 'function') page.cleanup();
                    return { dataUrl: url, baseDataUrl: url, width: w, height: h, rotation: 0, layers: [], textBlocks: blocks };
                });
            });
        });
    }

    function readPdfPages(file, label, onProg) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onerror = function () { reject(new Error('Error al leer "' + file.name + '".')); };
            reader.onload = function (evt) {
                var buf = evt.target.result;
                if (!buf || buf.byteLength === 0) { reject(new Error('Archivo vacío.')); return; }
                pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise.then(function (pdf) {
                    var total = pdf.numPages;
                    if (total === 0) { pdf.destroy().catch(function () {}); reject(new Error('PDF sin páginas.')); return; }
                    var loaded = [], idx = 0;
                    function step() {
                        if (idx >= total) { pdf.destroy().catch(function () {}); resolve(loaded); return; }
                        idx++;
                        renderPdfPage(pdf, idx).then(function (d) {
                            loaded.push(d);
                            if (onProg) onProg(idx, total, label);
                            return yieldFrame();
                        }).then(step).catch(function () { step(); });
                    }
                    step();
                }).catch(function (err) { reject(new Error('PDF inválido o protegido: ' + err.message)); });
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
        }).catch(function (err) { hideProgress(); showError(err.message); });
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
                showToast('Omitido: ' + file.name, 'error');
                console.warn(err);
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
        }).catch(function (err) { hideProgress(); showError('Error al insertar: ' + err.message); });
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
                '<div class="empty-actions">' +
                '<button type="button" class="btn btn-primary" id="emptyLoadPdfBtn">📂 Cargar PDF</button>' +
                '<button type="button" class="btn btn-teal" id="emptyImagesBtn">🖼️ Imágenes a PDF</button>' +
                '<button type="button" class="btn btn-secondary" id="emptyBlankBtn">➕ Página en Blanco</button>' +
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
        var b1 = el('emptyLoadPdfBtn'), b2 = el('emptyImagesBtn'), b3 = el('emptyBlankBtn');
        if (b1) b1.addEventListener('click', function () { pdfInput.click(); vibrate(16); });
        if (b2) b2.addEventListener('click', function () { imagesInput.click(); vibrate(16); });
        if (b3) b3.addEventListener('click', function () { openBlankPageTool(); vibrate(16); });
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
    function clearAll() {
        showModal('¿Cerrar el documento y limpiar todas las páginas?', function () {
            pages = []; selectedPages = {}; history = []; historyIndex = -1; currentPageVisible = 0; sourceFilename = 'EEnigmaPDF_Documento';
            refreshAllViews();
            updateStatus('✅ Todo limpio');
            showToast('Documento limpiado', 'info');
        });
    }

    /* ── Motor de Exportación PDF & Imágenes ── */
    function buildPdfBytes(pageList, meta, pageSizeMode, onStep) {
        return PDFLib.PDFDocument.create().then(function (pdfDoc) {
            pdfDoc.setCreator((meta && meta.creator) || 'EEnigmaPDF');
            pdfDoc.setProducer('EEnigmaPDF');
            if (meta) {
                if (meta.title) pdfDoc.setTitle(meta.title);
                if (meta.author) pdfDoc.setAuthor(meta.author);
                if (meta.subject) pdfDoc.setSubject(meta.subject);
                if (meta.keywords && meta.keywords.length) pdfDoc.setKeywords(meta.keywords);
                pdfDoc.setCreationDate(new Date());
                pdfDoc.setModificationDate(new Date());
            }

            var i = 0;
            function next() {
                if (i >= pageList.length) return pdfDoc.save({ useObjectStreams: true });
                var page = pageList[i];
                return pdfDoc.embedJpg(dataUrlToBytes(page.dataUrl)).then(function (image) {
                    var rot = page.rotation || 0;
                    var isRot = rot === 90 || rot === 270;
                    var iw = isRot ? image.height : image.width;
                    var ih = isRot ? image.width : image.height;
                    if (pageSizeMode && PAGE_SIZES[pageSizeMode]) {
                        var ps = PAGE_SIZES[pageSizeMode];
                        var land = iw > ih;
                        var pw = land ? ps.h : ps.w;
                        var ph = land ? ps.w : ps.h;
                        var pdfPage = pdfDoc.addPage([pw, ph]);
                        var s = Math.min((pw - 24) / iw, (ph - 24) / ih);
                        var dw = image.width * s, dh = image.height * s;
                        pdfPage.drawImage(image, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
                    } else {
                        var pdfPage2 = pdfDoc.addPage([iw, ih]);
                        pdfPage2.drawImage(image, rot !== 0
                            ? { x: iw / 2, y: ih / 2, width: image.width, height: image.height, rotate: PDFLib.degrees(rot) }
                            : { x: 0, y: 0, width: image.width, height: image.height });
                    }
                    i++;
                    if (onStep) onStep(i, pageList.length);
                    return yieldFrame().then(next);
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
        openToolModal('💾 Guardar PDF', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: '📨 Compartir', class: 'btn-info', action: 'share', handler: function () { executeExport(true); } },
            { label: '💾 Guardar', class: 'btn-success', action: 'save', handler: function () { executeExport(false); } }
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
        var opt = [], i = 0;
        function next() {
            if (i >= pages.length) {
                updateProgress(45, 'Ensamblando PDF...');
                buildPdfBytes(opt, meta, sizeMode, function (d, t) {
                    updateProgress(45 + (d / t) * 48, 'Empaquetando ' + d + ' de ' + t + '...');
                }).then(function (bytes) {
                    if (isShare) sharePdfBytes(bytes, rawName);
                    else deliverBytes(bytes, rawName, 'pdf', 'application/pdf');
                    updateProgress(100, '¡Listo!');
                    var orig = estimateSize();
                    var red = orig > 0 ? Math.round((1 - bytes.length / orig) * 100) : 0;
                    setTimeout(function () {
                        hideProgress();
                        updateStatus((isShare ? '✅ Compartido: ' : '✅ Guardado: ') + formatBytes(bytes.length) + (red > 0 ? ' (−' + red + '%)' : ''));
                        showToast(isShare ? 'Listo para compartir' : 'PDF guardado', 'success');
                        playSound('success');
                    }, 240);
                }).catch(function (err) { hideProgress(); showError('Error al ensamblar: ' + err.message); });
                return;
            }
            updateProgress((i / pages.length) * 42, 'Optimizando pág. ' + (i + 1) + ' de ' + pages.length + '...');
            convertToJpeg(pages[i].dataUrl, level.jpeg, 1).then(function (res) {
                opt.push({ dataUrl: res.dataUrl, width: res.width, height: res.height, rotation: pages[i].rotation || 0 });
                i++; return yieldFrame();
            }).then(next).catch(function () { opt.push(pages[i]); i++; next(); });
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
        if (isNaN(n) || n < 1 || n > pages.length) { showToast('Número entre 1 y ' + pages.length, 'error'); return; }
        scrollToPage(n - 1); navJumpInput.value = '';
        if (window.innerWidth <= 768) closeNavPanel();
    }
    function scrollToPage(idx) {
        var card = pagesContainer.querySelector('.page-card[data-index="' + idx + '"]');
        if (card) { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); showPageIndicator(idx + 1, pages.length); }
    }
    function setupPageObserver() {
        if (pageObserver) pageObserver.disconnect();
        var cards = pagesContainer.querySelectorAll('.page-card');
        if (cards.length === 0 || typeof IntersectionObserver === 'undefined') return;
        pageObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    var idx = parseInt(entry.target.dataset.index, 10);
                    if (!isNaN(idx) && idx !== currentPageVisible) {
                        currentPageVisible = idx;
                        navPanelBody.querySelectorAll('.nav-thumb').forEach(function (t) {
                            t.classList.toggle('active', parseInt(t.dataset.index, 10) === idx);
                        });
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
    function openNavPanel() { closeAllMenus(); renderNavPanel(); navPanel.classList.add('open'); navBackdrop.classList.add('active'); vibrate(16); }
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
        viewerCounter.textContent = (viewerCurrentIndex + 1) + ' / ' + pages.length;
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

    /* ── EDITAR 1: Marca de Agua PRO (Texto o Logo + Vista Previa) ── */
    function drawWatermarkOnCtx(ctx, w, h, opts, scaleRatio) {
        var size = opts.size * (scaleRatio || 1);
        ctx.save();
        ctx.globalAlpha = opts.opacity;
        if (opts.type === 'image' && opts.img) {
            var asp = opts.img.width / opts.img.height;
            var dw = size * 3, dh = dw / asp;
            if (opts.position === 'center') {
                ctx.translate(w / 2, h / 2); ctx.rotate(opts.angle * Math.PI / 180);
                ctx.drawImage(opts.img, -dw / 2, -dh / 2, dw, dh);
            } else if (opts.position === 'diagonal') {
                ctx.translate(w / 2, h / 2); ctx.rotate(opts.angle * Math.PI / 180);
                var stepX = Math.max(dw * 1.5, 90), stepY = Math.max(dh * 1.8, 90);
                for (var gy = -h; gy < h; gy += stepY)
                    for (var gx = -w; gx < w; gx += stepX) ctx.drawImage(opts.img, gx - dw / 2, gy - dh / 2, dw, dh);
            } else {
                var m = 24 * (scaleRatio || 1);
                var px = opts.position.indexOf('left') >= 0 ? m + dw / 2 : w - m - dw / 2;
                var py = opts.position.indexOf('top') === 0 ? m + dh / 2 : h - m - dh / 2;
                ctx.translate(px, py); ctx.rotate(opts.angle * Math.PI / 180);
                ctx.drawImage(opts.img, -dw / 2, -dh / 2, dw, dh);
            }
        } else {
            ctx.fillStyle = opts.color;
            ctx.font = 'bold ' + Math.max(6, size) + 'px Arial, sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            if (opts.position === 'center') {
                ctx.translate(w / 2, h / 2); ctx.rotate(opts.angle * Math.PI / 180);
                ctx.fillText(opts.text, 0, 0);
            } else if (opts.position === 'diagonal') {
                ctx.translate(w / 2, h / 2); ctx.rotate(opts.angle * Math.PI / 180);
                var sp = Math.max(size * 3.1, 60 * (scaleRatio || 1));
                for (var y = -h; y < h; y += sp)
                    for (var x = -w; x < w; x += sp) ctx.fillText(opts.text, x, y);
            } else {
                var margin = Math.max(size, 24 * (scaleRatio || 1));
                var tx = opts.position.indexOf('left') >= 0 ? margin : w - margin;
                var ty = opts.position.indexOf('top') === 0 ? margin : h - margin;
                ctx.textAlign = opts.position.indexOf('left') >= 0 ? 'left' : 'right';
                ctx.translate(tx, ty); ctx.rotate(opts.angle * Math.PI / 180);
                ctx.fillText(opts.text, 0, 0);
            }
        }
        ctx.restore();
    }

    function openWatermarkTool() {
        pendingWatermarkImg = null;
        var html =
            '<div class="preview-box"><canvas id="wmPreview"></canvas></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="wmType">Tipo:</label>' +
            '<select id="wmType"><option value="text" selected>Texto</option><option value="image">Imagen / Logo</option></select></div>' +
            '<div class="form-group"><label for="wmPosition">Posición:</label>' +
            '<select id="wmPosition"><option value="center">Centro</option><option value="diagonal" selected>Diagonal (repetido)</option>' +
            '<option value="top-left">Sup. Izquierda</option><option value="top-right">Sup. Derecha</option>' +
            '<option value="bottom-left">Inf. Izquierda</option><option value="bottom-right">Inf. Derecha</option></select></div></div>' +
            '<div id="wmTextGroup" class="form-group"><label for="wmText">Texto:</label><input type="text" id="wmText" value="CONFIDENCIAL"></div>' +
            '<div id="wmImgGroup" class="form-group" style="display:none;">' +
            '<button type="button" class="btn btn-sm btn-info" id="wmPickImgBtn">🖼️ Elegir imagen / logo</button> ' +
            '<span id="wmImgStatus" style="font-size:0.8em;color:var(--text-muted);">Sin imagen</span></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="wmSize">Tamaño: <span id="wmSizeVal">64</span></label><input type="range" id="wmSize" min="16" max="200" value="64"></div>' +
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
        function readOpts() {
            return {
                type: el('wmType').value, text: el('wmText').value || 'MARCA', img: pendingWatermarkImg,
                size: parseInt(el('wmSize').value, 10) || 64,
                opacity: (parseInt(el('wmOpacity').value, 10) || 28) / 100,
                angle: parseInt(el('wmAngle').value, 10) || 0,
                color: el('wmColor').value || '#dc2626',
                position: el('wmPosition').value
            };
        }
        function updatePv() {
            if (!sample || !pvCanvas) return;
            pvCanvas.width = sample.width; pvCanvas.height = sample.height;
            var ctx = pvCanvas.getContext('2d');
            ctx.drawImage(sample, 0, 0);
            drawWatermarkOnCtx(ctx, pvCanvas.width, pvCanvas.height, readOpts(), pvCanvas.width / pages[pvIdx].width);
        }
        makePreviewSample(pages[pvIdx].dataUrl, 380).then(function (s) { sample = s; updatePv(); });

        el('wmType').onchange = function () {
            var isImg = el('wmType').value === 'image';
            el('wmTextGroup').style.display = isImg ? 'none' : 'block';
            el('wmImgGroup').style.display = isImg ? 'block' : 'none';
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
                    updatePv();
                });
            };
            r.readAsDataURL(f);
        };
        ['wmText', 'wmSize', 'wmOpacity', 'wmAngle', 'wmColor', 'wmPosition'].forEach(function (id) {
            var node = el(id);
            if (node) node.addEventListener('input', function () {
                if (id === 'wmSize' && el('wmSizeVal')) el('wmSizeVal').textContent = node.value;
                if (id === 'wmOpacity' && el('wmOpacityVal')) el('wmOpacityVal').textContent = node.value;
                updatePv();
            });
        });
    }

    function applyWatermark() {
        var opts = {
            type: el('wmType').value, text: el('wmText').value || 'MARCA', img: pendingWatermarkImg,
            size: parseInt(el('wmSize').value, 10) || 64,
            opacity: (parseInt(el('wmOpacity').value, 10) || 28) / 100,
            angle: parseInt(el('wmAngle').value, 10) || 0,
            color: el('wmColor').value || '#dc2626',
            position: el('wmPosition').value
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
                pages[idx] = { dataUrl: url, width: p.width, height: p.height, rotation: p.rotation || 0 };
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

    /* ── EDITAR 3: Firma Digital PRO (Transparente, Tinta, Imagen, Vista Previa) ── */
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
            '<div class="form-group"><label for="sigStroke">Grosor: <span id="sigStrokeVal">3</span>px</label><input type="range" id="sigStroke" min="1" max="10" value="3"></div>' +
            '<div class="form-group"><label for="sigSize">Tamaño:</label><input type="number" id="sigSize" value="230" min="50" max="600"></div></div>' +
            '<div class="form-row">' +
            '<div class="form-group"><label for="sigX">Pos. X: <span id="sigXVal">68</span>%</label><input type="range" id="sigX" min="10" max="90" value="68"></div>' +
            '<div class="form-group"><label for="sigY">Pos. Y: <span id="sigYVal">84</span>%</label><input type="range" id="sigY" min="10" max="95" value="84"></div></div>' +
            '<div class="form-group"><label for="sigScope">Aplicar a:</label>' +
            '<select id="sigScope"><option value="current">Solo página actual</option><option value="selected">Seleccionadas</option><option value="all">Todas</option></select></div>';
        openToolModal('✍️ Firma Digital', html, [
            { label: 'Cancelar', class: 'btn-secondary', action: 'cancel', handler: closeToolModal },
            { label: 'Guardar Firma', class: 'btn-info', action: 'save', handler: saveSignature },
            { label: 'Aplicar', class: 'btn-primary', action: 'apply', handler: applySignature }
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
        el('sigX').oninput = function () { el('sigXVal').textContent = this.value; };
        el('sigY').oninput = function () { el('sigYVal').textContent = this.value; };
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

    function applySignature() {
        var c = el('signatureCanvas'); if (!c) return;
        var sigUrl = c.toDataURL('image/png');
        var size = parseInt(el('sigSize').value, 10) || 230;
        var xp = (parseInt(el('sigX').value, 10) || 68) / 100;
        var yp = (parseInt(el('sigY').value, 10) || 84) / 100;
        var targets = resolveTargetIndexes('sigScope');
        if (!targets) return;
        closeToolModal();
        showProgress('Aplicando firma...');
        loadImage(sigUrl).then(function (sigImg) {
            var dw = size, dh = size / (sigImg.width / sigImg.height), i = 0;
            function next() {
                if (i >= targets.length) {
                    saveState(); refreshAllViews(); updateProgress(100, '¡Listo!');
                    setTimeout(function () { hideProgress(); showToast('Firma aplicada', 'success'); playSound('success'); }, 220);
                    return;
                }
                var idx = targets[i], p = pages[idx];
                transformImage(p.dataUrl, function (ctx, w, h) {
                    ctx.drawImage(sigImg, w * xp - dw / 2, h * yp - dh / 2, dw, dh);
                }).then(function (url) {
                    pages[idx] = { dataUrl: url, width: p.width, height: p.height, rotation: p.rotation || 0 };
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
        var i = 0;
        function next() {
            if (i >= targets.length) {
                saveState(); refreshAllViews(); updateProgress(100, '¡Listo!');
                setTimeout(function () { hideProgress(); showToast('Filtro aplicado', 'success'); playSound('success'); }, 220);
                return;
            }
            var idx = targets[i], p = pages[idx];
            transformImage(p.dataUrl, function (ctx, w, h) { applyFilterToPixels(ctx, w, h, type, br, ct, th); }).then(function (url) {
                pages[idx] = { dataUrl: url, width: p.width, height: p.height, rotation: p.rotation || 0 };
                i++; updateProgress((i / targets.length) * 94, 'Filtrando ' + i + '/' + targets.length + '...');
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
        buildPdfBytes(idxs.map(function (i) { return pages[i]; }), null, '', function (d, t) {
            updateProgress((d / t) * 92, 'Extrayendo ' + d + '/' + t + '...');
        }).then(function (bytes) {
            deliverBytes(bytes, name, 'pdf', 'application/pdf');
            updateProgress(100, '¡Listo!');
            setTimeout(function () { hideProgress(); showToast(idxs.length + ' págs. extraídas', 'success'); playSound('success'); }, 220);
        }).catch(function (err) { hideProgress(); showError('Error al extraer: ' + err.message); });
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
        var comp = [], i = 0;
        function next() {
            if (i >= pages.length) {
                updateProgress(72, 'Ensamblando PDF...');
                buildPdfBytes(comp, null, '', function (d, t) {
                    updateProgress(72 + (d / t) * 24, 'Empaquetando ' + d + '/' + t + '...');
                }).then(function (bytes) {
                    deliverBytes(bytes, sourceFilename + '_comprimido', 'pdf', 'application/pdf');
                    var red = Math.round((1 - bytes.length / Math.max(1, estimateSize())) * 100);
                    updateProgress(100, '¡Completado!');
                    setTimeout(function () {
                        hideProgress();
                        updateStatus('✅ Comprimido: ' + formatBytes(bytes.length) + (red > 0 ? ' (−' + red + '%)' : ''));
                        showToast('PDF comprimido', 'success'); playSound('success');
                    }, 240);
                }).catch(function (err) { hideProgress(); showError('Error al comprimir: ' + err.message); });
                return;
            }
            updateProgress((i / pages.length) * 68, 'Comprimiendo ' + (i + 1) + '/' + pages.length + '...');
            convertToJpeg(pages[i].dataUrl, cfg.jpeg, cfg.scale).then(function (res) {
                comp.push({ dataUrl: res.dataUrl, width: res.width, height: res.height, rotation: pages[i].rotation || 0 });
                i++; return yieldFrame();
            }).then(next).catch(function (err) { hideProgress(); showError('Error: ' + err.message); });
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

    /* ── Botón Atrás de Android ── */
    window.__EENIGMA_HANDLE_BACK__ = function () {
        if (window.EEnigmaStudio && window.EEnigmaStudio.handleBack && window.EEnigmaStudio.handleBack()) return true;
        if (viewerModal.classList.contains('active')) { closeViewer(); return true; }
        if (toolModal.classList.contains('active')) { closeToolModal(); return true; }
        if (confirmModal.classList.contains('active')) { confirmModal.classList.remove('active'); return true; }
        if (navPanel.classList.contains('open')) { closeNavPanel(); return true; }
        if (activeMenu) { closeAllMenus(); return true; }
        if (donationPanel.classList.contains('active')) { closeDonationPanel(); return true; }
        return false;
    };

    /* ── Puente interno para EEnigma Studio ── */
    window.__EENIGMA_STUDIO_CTX__ = {
        getPage: function (idx) { return pages[idx] || null; },
        getPageCount: function () { return pages.length; },
        updatePage: function (idx, updated) {
            if (!pages[idx]) return;
            pages[idx] = updated;
            saveState();
            refreshAllViews();
        },
        toast: showToast,
        vibrate: vibrate
    };

    function bindMenu(btn, fn) { if (btn) btn.addEventListener('click', function () { closeAllMenus(); fn(); }); }

    /* ── Inicialización ── */
    function init() {
        try {
            initTheme();
            setupViewerGestures();
            bindEmptyButtons();
            libsReady();

            if (infoBannerToggle) infoBannerToggle.addEventListener('click', function () {
                var open = infoBanner.classList.toggle('open');
                infoBannerToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
                try { localStorage.setItem('eenigmapdf-tips-open', open ? '1' : '0'); } catch (e) {}
                vibrate(12);
            });

            /* Archivo */
            bindMenu(btnLoadPdf, function () { pdfInput.click(); vibrate(16); });
            bindMenu(btnAppendPdf, function () { appendInput.click(); vibrate(16); });
            bindMenu(btnImagesPdf, function () { imagesInput.click(); vibrate(16); });
            bindMenu(btnBlankPage, openBlankPageTool);
            bindMenu(btnDocInfo, openDocInfoTool);
            bindMenu(btnPdfToImages, openExportImagesTool);
            bindMenu(saveBtn, openSaveOptions);
            bindMenu(shareBtn, shareQuickPdf);
            bindMenu(clearBtn, clearAll);

            /* Editar */
            bindMenu(undoBtn, undo);
            bindMenu(redoBtn, redo);
            bindMenu(toolWatermark, openWatermarkTool);
            bindMenu(toolPageNumbers, openPageNumbersTool);
            bindMenu(toolSignature, openSignatureTool);
            bindMenu(toolFilters, openFiltersTool);
            bindMenu(toolRotateAngle, openRotateAngleTool);
            bindMenu(toolCrop, openCropTool);
            bindMenu(toolDuplicate, openDuplicateTool);

            /* Doc */
            bindMenu(toolSplit, openSplitTool);
            bindMenu(toolSplitRanges, openSplitRangesTool);
            bindMenu(toolExtract, openExtractTool);
            bindMenu(toolReorder, openReorderTool);
            bindMenu(toolExportImages, openExportImagesTool);
            bindMenu(toolCompress, openCompressTool);
            bindMenu(toolMetadata, openMetadataTool);

            /* Barra principal */
            sideBtnFile.addEventListener('click', function () { toggleMenu('menuFile'); });
            sideBtnEdit.addEventListener('click', function () { toggleMenu('menuEdit'); });
            sideBtnDoc.addEventListener('click', function () { toggleMenu('menuDoc'); });
            sideBtnCoffee.addEventListener('click', toggleDonationPanel);
            donationClose.addEventListener('click', closeDonationPanel);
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
            if (viewerStudioBtn) viewerStudioBtn.addEventListener('click', function () {
                if (window.EEnigmaStudio) window.EEnigmaStudio.open(viewerCurrentIndex, { mode: 'select' });
            });
            if (viewerScanBtn) viewerScanBtn.addEventListener('click', function () {
                if (window.EEnigmaStudio) window.EEnigmaStudio.open(viewerCurrentIndex, { mode: 'scan' });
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
            updateStatus('✅ EEnigmaPDF v2.3 listo · 100% local');
            console.log('[EEnigmaPDF] v2.3 inicializado correctamente.');
        } catch (err) {
            showBannerError('Error al inicializar: ' + err.message);
            console.error('[EEnigmaPDF] Error:', err);
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
