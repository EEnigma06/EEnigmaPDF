/* EEnigmaPDF · Estudio de Impresión Profesional estilo Word · 100% Local
 * - Descubrimiento en vivo de impresoras en red Wi-Fi (mDNS / IPP / Mopria / 9100)
 * - Vista previa de hoja en tiempo real (tamaño, orientación, márgenes, color/B&N, 1/2/4 págs por hoja, escala)
 * - Copias, intercalado, rangos personalizados, pares/impares, doble cara y envío nativo a Android PrintManager
 */
(function () {
    'use strict';

    var PAPER_DIMS = {
        letter: { wPt: 612,    hPt: 792,    label: 'Carta (8.5 × 11")' },
        a4:     { wPt: 595.28, hPt: 841.89, label: 'A4 (210 × 297 mm)' },
        legal:  { wPt: 612,    hPt: 1008,   label: 'Oficio (8.5 × 14")' },
        a5:     { wPt: 419.53, hPt: 595.28, label: 'A5 (148 × 210 mm)' }
    };

    var MARGIN_PT = {
        normal: 36,
        narrow: 16,
        wide:   64,
        none:   0
    };

    var state = {
        open: false,
        pages: [],
        selectedPageIdxs: [],
        currentPageIdx: 0,
        printers: [],
        selectedPrinterId: 'system_android',
        scanning: false,
        scanStatusText: '',
        // Opciones estilo Word
        rangeMode: 'all',        // 'all' | 'selected' | 'current' | 'odd' | 'even' | 'custom'
        customRange: '',
        copies: 1,
        collate: true,
        orientation: 'auto',     // 'auto' | 'portrait' | 'landscape'
        paperSize: 'letter',     // 'letter' | 'a4' | 'legal' | 'a5'
        colorMode: 'color',      // 'color' | 'grayscale' | 'bw'
        margins: 'normal',       // 'normal' | 'narrow' | 'wide' | 'none'
        pagesPerSheet: 1,        // 1 | 2 | 4
        duplex: 'none',          // 'none' | 'long' | 'short'
        fitMode: 'fit',          // 'fit' | 'fill' | 'custom'
        scalePct: 100,
        drawBorder: false,
        directRaw: false,
        // Vista previa
        sheetIndex: 0,
        imgCache: {},
        previewTimer: null
    };

    var dom = {};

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
        dom.modal = el('printModal');
        dom.closeBtn = el('printCloseBtn');
        dom.scanBtn = el('printScanPrintersBtn');
        dom.scanStatus = el('printScanStatus');
        dom.printerList = el('printPrinterList');
        dom.rawWrap = el('printRawWrap');
        dom.rawToggle = el('printRawToggle');

        dom.previewCanvas = el('printPreviewCanvas');
        dom.prevSheetBtn = el('printPrevSheetBtn');
        dom.nextSheetBtn = el('printNextSheetBtn');
        dom.sheetCounter = el('printSheetCounter');
        dom.summaryBadge = el('printSummaryBadge');

        dom.copiesMinus = el('printCopiesMinus');
        dom.copiesVal = el('printCopiesVal');
        dom.copiesPlus = el('printCopiesPlus');
        dom.collateSel = el('printCollate');
        dom.rangeSel = el('printRangeMode');
        dom.customRangeWrap = el('printCustomRangeWrap');
        dom.customRangeInput = el('printCustomRange');
        dom.orientSel = el('printOrientation');
        dom.paperSel = el('printPaperSize');
        dom.colorSel = el('printColorMode');
        dom.marginSel = el('printMargins');
        dom.nupSel = el('printPagesPerSheet');
        dom.duplexSel = el('printDuplex');
        dom.fitSel = el('printFitMode');
        dom.scaleWrap = el('printScaleWrap');
        dom.scaleSlider = el('printScaleSlider');
        dom.scaleVal = el('printScaleVal');
        dom.borderToggle = el('printBorderToggle');
        dom.submitBtn = el('printSubmitBtn');

        if (!dom.modal) return;

        dom.closeBtn.addEventListener('click', close);
        dom.scanBtn.addEventListener('click', function () {
            vibrate(14);
            triggerNetworkDiscovery();
        });

        dom.prevSheetBtn.addEventListener('click', function () {
            if (state.sheetIndex > 0) { state.sheetIndex--; vibrate(8); schedulePreview(); }
        });
        dom.nextSheetBtn.addEventListener('click', function () {
            var sheets = computeSheetGroups();
            if (state.sheetIndex < sheets.length - 1) { state.sheetIndex++; vibrate(8); schedulePreview(); }
        });

        dom.copiesMinus.addEventListener('click', function () {
            state.copies = Math.max(1, state.copies - 1);
            dom.copiesVal.value = String(state.copies);
            vibrate(8);
            updateSummary();
        });
        dom.copiesPlus.addEventListener('click', function () {
            state.copies = Math.min(99, state.copies + 1);
            dom.copiesVal.value = String(state.copies);
            vibrate(8);
            updateSummary();
        });
        dom.copiesVal.addEventListener('change', function () {
            state.copies = Math.max(1, Math.min(99, parseInt(dom.copiesVal.value, 10) || 1));
            dom.copiesVal.value = String(state.copies);
            updateSummary();
        });

        dom.collateSel.addEventListener('change', function () {
            state.collate = dom.collateSel.value === '1';
            updateSummary();
        });
        dom.rangeSel.addEventListener('change', function () {
            state.rangeMode = dom.rangeSel.value;
            dom.customRangeWrap.style.display = state.rangeMode === 'custom' ? 'block' : 'none';
            state.sheetIndex = 0;
            schedulePreview();
        });
        dom.customRangeInput.addEventListener('input', function () {
            state.customRange = dom.customRangeInput.value;
            state.sheetIndex = 0;
            schedulePreview();
        });
        dom.orientSel.addEventListener('change', function () { state.orientation = dom.orientSel.value; schedulePreview(); });
        dom.paperSel.addEventListener('change', function () { state.paperSize = dom.paperSel.value; schedulePreview(); });
        dom.colorSel.addEventListener('change', function () { state.colorMode = dom.colorSel.value; schedulePreview(); });
        dom.marginSel.addEventListener('change', function () { state.margins = dom.marginSel.value; schedulePreview(); });
        dom.nupSel.addEventListener('change', function () {
            state.pagesPerSheet = parseInt(dom.nupSel.value, 10) || 1;
            state.sheetIndex = 0;
            schedulePreview();
        });
        dom.duplexSel.addEventListener('change', function () { state.duplex = dom.duplexSel.value; updateSummary(); });
        dom.fitSel.addEventListener('change', function () {
            state.fitMode = dom.fitSel.value;
            dom.scaleWrap.style.display = state.fitMode === 'custom' ? 'block' : 'none';
            schedulePreview();
        });
        dom.scaleSlider.addEventListener('input', function () {
            state.scalePct = parseInt(dom.scaleSlider.value, 10) || 100;
            dom.scaleVal.textContent = state.scalePct + '%';
            schedulePreview();
        });
        dom.borderToggle.addEventListener('change', function () {
            state.drawBorder = !!dom.borderToggle.checked;
            schedulePreview();
        });
        if (dom.rawToggle) {
            dom.rawToggle.addEventListener('change', function () {
                state.directRaw = !!dom.rawToggle.checked;
            });
        }
        dom.submitBtn.addEventListener('click', executePrint);

        // Callbacks nativos desde MainActivity.kt (descubrimiento mDNS Wi-Fi)
        window.__EENIGMA_ON_PRINTERS_UPDATED__ = function (list) {
            state.printers = Array.isArray(list) ? list : [];
            // Si el usuario aún tenía la del sistema y encontramos impresoras reales, mantener su selección o mostrar las nuevas
            renderPrintersList();
        };
        window.__EENIGMA_ON_PRINTER_SCAN_STATUS__ = function (st, msg) {
            state.scanning = (st === 'scanning');
            state.scanStatusText = msg || '';
            updateScanStatusUI();
        };
    }

    function open(currentPageIdx) {
        initDom();
        if (!dom.modal) return;
        var allPages = api().getAllPages ? api().getAllPages() : [];
        if (!allPages.length) {
            toast('Carga o escanea un documento antes de imprimir', 'error');
            return;
        }
        state.pages = allPages;
        state.selectedPageIdxs = api().getSelectedIndexes ? api().getSelectedIndexes() : [];
        state.currentPageIdx = Math.max(0, Math.min(allPages.length - 1, typeof currentPageIdx === 'number' ? currentPageIdx : 0));
        state.sheetIndex = 0;
        state.imgCache = {};

        // Habilitar/deshabilitar opción "Solo seleccionadas"
        var optSel = dom.rangeSel.querySelector('option[value="selected"]');
        if (optSel) {
            optSel.disabled = state.selectedPageIdxs.length === 0;
            optSel.textContent = state.selectedPageIdxs.length > 0
                ? ('Solo seleccionadas (' + state.selectedPageIdxs.length + ')')
                : 'Solo seleccionadas (ninguna)';
            if (state.rangeMode === 'selected' && state.selectedPageIdxs.length === 0) {
                state.rangeMode = 'all';
                dom.rangeSel.value = 'all';
            }
        }

        // Restaurar impresora preferida si existía
        try {
            var saved = localStorage.getItem('eenigmapdf-last-printer');
            if (saved) state.selectedPrinterId = saved;
        } catch (e) {}

        state.open = true;
        dom.modal.classList.add('active');
        renderPrintersList();
        triggerNetworkDiscovery();
        schedulePreview();
        vibrate(14);
    }

    function close() {
        state.open = false;
        if (window.EEnigmaBridge && typeof window.EEnigmaBridge.stopPrinterDiscovery === 'function') {
            window.EEnigmaBridge.stopPrinterDiscovery();
        }
        if (dom.modal) dom.modal.classList.remove('active');
    }

    function triggerNetworkDiscovery() {
        if (window.EEnigmaBridge && typeof window.EEnigmaBridge.discoverNetworkPrinters === 'function') {
            state.scanning = true;
            state.scanStatusText = 'Buscando impresoras en tu red Wi-Fi...';
            updateScanStatusUI();
            window.EEnigmaBridge.discoverNetworkPrinters();
        } else {
            state.scanning = false;
            state.scanStatusText = 'Impresora del sistema disponible (modo web)';
            updateScanStatusUI();
        }
    }

    function updateScanStatusUI() {
        if (dom.scanStatus) dom.scanStatus.textContent = state.scanStatusText || 'Listo';
        if (dom.scanBtn) {
            dom.scanBtn.disabled = state.scanning;
            dom.scanBtn.textContent = state.scanning ? 'Buscando...' : '↻ Buscar red';
        }
    }

    function getSelectedPrinterObj() {
        for (var i = 0; i < state.printers.length; i++) {
            if (state.printers[i].id === state.selectedPrinterId) return state.printers[i];
        }
        return null;
    }

    function renderPrintersList() {
        if (!dom.printerList) return;
        var html = '';

        // Impresoras descubiertas en la red Wi-Fi
        state.printers.forEach(function (pr) {
            var sel = pr.id === state.selectedPrinterId;
            html +=
                '<button type="button" class="print-printer-card' + (sel ? ' active' : '') + '" data-pid="' + esc(pr.id) + '">' +
                '<div class="ppc-dot online"></div>' +
                '<div class="ppc-info">' +
                '<strong>' + esc(pr.name) + '</strong>' +
                '<small>' + esc(pr.host) + ':' + esc(pr.port) + ' · ' + esc(pr.protocol) + '</small>' +
                '</div>' +
                '<span class="ppc-check">' + (sel ? '✓' : '') + '</span>' +
                '</button>';
        });

        // Siempre incluir Servicio de Impresión Android (Mopria / Wi-Fi / USB / Guardar PDF)
        var sysSel = state.selectedPrinterId === 'system_android' || !getSelectedPrinterObj();
        if (sysSel) state.selectedPrinterId = 'system_android';
        html +=
            '<button type="button" class="print-printer-card' + (sysSel ? ' active' : '') + '" data-pid="system_android">' +
            '<div class="ppc-dot system"></div>' +
            '<div class="ppc-info">' +
            '<strong>Impresora del sistema Android</strong>' +
            '<small>Mopria · Wi-Fi Direct · HP/Epson/Canon · USB · PDF</small>' +
            '</div>' +
            '<span class="ppc-check">' + (sysSel ? '✓' : '') + '</span>' +
            '</button>';

        dom.printerList.innerHTML = html;

        var selPr = getSelectedPrinterObj();
        if (dom.rawWrap) {
            var showRaw = !!(selPr && selPr.supportsRaw);
            dom.rawWrap.style.display = showRaw ? 'flex' : 'none';
            if (!showRaw) { state.directRaw = false; if (dom.rawToggle) dom.rawToggle.checked = false; }
        }

        dom.printerList.querySelectorAll('[data-pid]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                state.selectedPrinterId = btn.getAttribute('data-pid');
                try { localStorage.setItem('eenigmapdf-last-printer', state.selectedPrinterId); } catch (e) {}
                vibrate(10);
                renderPrintersList();
            });
        });
    }

    /* ── Parseo de rangos estilo Word ("1-3, 5, 8-10") ── */
    function resolveSelectedPageIndices() {
        var total = state.pages.length;
        var out = [];
        if (state.rangeMode === 'all') {
            for (var i = 0; i < total; i++) out.push(i);
        } else if (state.rangeMode === 'selected') {
            out = state.selectedPageIdxs.filter(function (n) { return n >= 0 && n < total; });
        } else if (state.rangeMode === 'current') {
            out = [state.currentPageIdx];
        } else if (state.rangeMode === 'odd') {
            for (var o = 0; o < total; o += 2) out.push(o);
        } else if (state.rangeMode === 'even') {
            for (var ev = 1; ev < total; ev += 2) out.push(ev);
        } else if (state.rangeMode === 'custom') {
            var parts = String(state.customRange || '').split(/[,;]+/);
            var seen = {};
            parts.forEach(function (part) {
                var s = part.trim();
                if (!s) return;
                var m = /^(\d+)\s*-\s*(\d+)$/.exec(s);
                if (m) {
                    var a = Math.max(1, parseInt(m[1], 10));
                    var b = Math.min(total, parseInt(m[2], 10));
                    var step = a <= b ? 1 : -1;
                    for (var k = a; step > 0 ? k <= b : k >= b; k += step) {
                        if (!seen[k - 1]) { seen[k - 1] = true; out.push(k - 1); }
                    }
                } else if (/^\d+$/.test(s)) {
                    var p = parseInt(s, 10);
                    if (p >= 1 && p <= total && !seen[p - 1]) { seen[p - 1] = true; out.push(p - 1); }
                }
            });
        }
        return out;
    }

    function computeSheetGroups() {
        var idxs = resolveSelectedPageIndices();
        var nup = state.pagesPerSheet || 1;
        var groups = [];
        for (var i = 0; i < idxs.length; i += nup) {
            groups.push(idxs.slice(i, i + nup));
        }
        return groups;
    }

    function getSheetGeometry(pageIndices) {
        var paper = PAPER_DIMS[state.paperSize] || PAPER_DIMS.letter;
        var isLand = false;
        if (state.orientation === 'landscape') {
            isLand = true;
        } else if (state.orientation === 'portrait') {
            isLand = false;
        } else {
            // Automática: 2 páginas por hoja se aprovecha mejor en horizontal; 1 o 4 sigue la orientación de la primera hoja
            if (state.pagesPerSheet === 2) {
                isLand = true;
            } else if (pageIndices && pageIndices.length) {
                var p0 = state.pages[pageIndices[0]];
                if (p0 && p0.width > p0.height) isLand = true;
            }
        }
        return {
            wPt: isLand ? paper.hPt : paper.wPt,
            hPt: isLand ? paper.wPt : paper.hPt,
            isLandscape: isLand
        };
    }

    function loadCachedImage(url) {
        if (state.imgCache[url]) return Promise.resolve(state.imgCache[url]);
        return new Promise(function (resolve, reject) {
            var img = new Image();
            img.onload = function () { state.imgCache[url] = img; resolve(img); };
            img.onerror = reject;
            img.src = url;
        });
    }

    function applyColorTransform(canvas, mode) {
        if (mode === 'color') return;
        var g = canvas.getContext('2d');
        var img = g.getImageData(0, 0, canvas.width, canvas.height);
        var d = img.data;
        for (var i = 0; i < d.length; i += 4) {
            var lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            if (mode === 'bw') {
                // Blanco y negro nítido ahorro de tinta (fondo blanco puro)
                lum = lum > 205 ? 255 : (lum < 125 ? Math.max(0, lum * 0.5) : (lum - 125) * (255 / 80));
            }
            d[i] = d[i + 1] = d[i + 2] = lum;
        }
        g.putImageData(img, 0, 0);
    }

    function renderSheetToCanvas(groupIdxs, targetLongEdge) {
        var geom = getSheetGeometry(groupIdxs);
        var scale = targetLongEdge / Math.max(geom.wPt, geom.hPt);
        var W = Math.max(120, Math.round(geom.wPt * scale));
        var H = Math.max(120, Math.round(geom.hPt * scale));
        var c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        var g = c.getContext('2d');
        g.fillStyle = '#FFFFFF';
        g.fillRect(0, 0, W, H);
        g.imageSmoothingEnabled = true;
        if (g.imageSmoothingQuality !== undefined) g.imageSmoothingQuality = 'high';

        var marginPx = (MARGIN_PT[state.margins] != null ? MARGIN_PT[state.margins] : 36) * scale;
        var gapPx = state.pagesPerSheet > 1 ? Math.round(10 * scale) : 0;
        var cols = state.pagesPerSheet === 1 ? 1 : 2;
        var rows = state.pagesPerSheet === 4 ? 2 : 1;

        var innerW = Math.max(20, W - marginPx * 2 - gapPx * (cols - 1));
        var innerH = Math.max(20, H - marginPx * 2 - gapPx * (rows - 1));
        var cellW = innerW / cols;
        var cellH = innerH / rows;

        var urls = groupIdxs.map(function (idx) { return state.pages[idx] ? state.pages[idx].dataUrl : null; });
        return Promise.all(urls.map(function (u) { return u ? loadCachedImage(u) : Promise.resolve(null); })).then(function (imgs) {
            imgs.forEach(function (img, slot) {
                if (!img) return;
                var col = slot % cols;
                var row = Math.floor(slot / cols);
                var cx = marginPx + col * (cellW + gapPx);
                var cy = marginPx + row * (cellH + gapPx);

                var iw = img.naturalWidth || img.width || 1;
                var ih = img.naturalHeight || img.height || 1;
                var factor = state.fitMode === 'fill'
                    ? Math.max(cellW / iw, cellH / ih)
                    : Math.min(cellW / iw, cellH / ih);
                if (state.fitMode === 'custom') {
                    factor = Math.min(cellW / iw, cellH / ih) * (state.scalePct / 100);
                }

                var dw = iw * factor;
                var dh = ih * factor;
                var dx = cx + (cellW - dw) / 2;
                var dy = cy + (cellH - dh) / 2;

                g.save();
                g.beginPath();
                g.rect(cx, cy, cellW, cellH);
                g.clip();
                g.drawImage(img, dx, dy, dw, dh);
                g.restore();

                if (state.drawBorder) {
                    g.save();
                    g.strokeStyle = '#94A3B8';
                    g.lineWidth = Math.max(1, scale * 0.9);
                    g.strokeRect(cx, cy, cellW, cellH);
                    g.restore();
                }
            });

            if (state.colorMode !== 'color') {
                applyColorTransform(c, state.colorMode);
            }
            return { canvas: c, geom: geom };
        });
    }

    function updateSummary() {
        var idxs = resolveSelectedPageIndices();
        var sheets = computeSheetGroups();
        var sheetsPerCopy = sheets.length;
        var totalSheets = sheetsPerCopy * state.copies;
        if (state.duplex !== 'none') {
            totalSheets = Math.ceil(sheetsPerCopy / 2) * state.copies;
        }
        if (dom.summaryBadge) {
            if (idxs.length === 0) {
                dom.summaryBadge.textContent = 'Rango vacío · revisa las páginas';
            } else {
                var dupTxt = state.duplex !== 'none' ? ' (doble cara)' : '';
                dom.summaryBadge.textContent = idxs.length + ' pág. · ' + state.copies + ' cop. → ' + totalSheets + ' hoja(s) física(s)' + dupTxt;
            }
        }
        if (dom.sheetCounter) {
            dom.sheetCounter.textContent = sheets.length > 0
                ? ('Hoja ' + (state.sheetIndex + 1) + ' / ' + sheets.length)
                : 'Sin hojas';
        }
        if (dom.prevSheetBtn) dom.prevSheetBtn.disabled = state.sheetIndex <= 0;
        if (dom.nextSheetBtn) dom.nextSheetBtn.disabled = state.sheetIndex >= sheets.length - 1;
        if (dom.submitBtn) dom.submitBtn.disabled = idxs.length === 0;
    }

    function schedulePreview() {
        if (state.previewTimer) clearTimeout(state.previewTimer);
        state.previewTimer = setTimeout(renderLivePreview, 24);
    }

    function renderLivePreview() {
        var sheets = computeSheetGroups();
        if (state.sheetIndex >= sheets.length) state.sheetIndex = Math.max(0, sheets.length - 1);
        updateSummary();

        if (!dom.previewCanvas) return;
        var g = dom.previewCanvas.getContext('2d');
        if (!sheets.length) {
            dom.previewCanvas.width = 260;
            dom.previewCanvas.height = 340;
            g.fillStyle = '#1E2433';
            g.fillRect(0, 0, 260, 340);
            return;
        }

        renderSheetToCanvas(sheets[state.sheetIndex], 520).then(function (res) {
            if (!state.open) return;
            dom.previewCanvas.width = res.canvas.width;
            dom.previewCanvas.height = res.canvas.height;
            dom.previewCanvas.getContext('2d').drawImage(res.canvas, 0, 0);
        });
    }

    function bytesToBase64(bytes) {
        var bin = '', chunk = 0x8000;
        for (var i = 0; i < bytes.length; i += chunk) {
            bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
        }
        return btoa(bin);
    }

    function executePrint() {
        if (typeof PDFLib === 'undefined') { toast('Motor PDF no disponible', 'error'); return; }
        var baseGroups = computeSheetGroups();
        if (!baseGroups.length) { toast('No hay páginas válidas para imprimir', 'error'); return; }

        // Expandir copias respetando Intercalado (1-2-3, 1-2-3) vs Agrupado (1-1, 2-2)
        var finalGroups = [];
        if (state.collate) {
            for (var c = 0; c < state.copies; c++) {
                baseGroups.forEach(function (gr) { finalGroups.push(gr); });
            }
        } else {
            baseGroups.forEach(function (gr) {
                for (var c = 0; c < state.copies; c++) finalGroups.push(gr);
            });
        }

        var prevBtnHtml = dom.submitBtn.innerHTML;
        dom.submitBtn.disabled = true;
        dom.submitBtn.innerHTML = '<span>Preparando hojas...</span>';
        vibrate(18);

        PDFLib.PDFDocument.create().then(function (pdfDoc) {
            pdfDoc.setCreator('EEnigmaPDF · Estudio de Impresión');
            var idx = 0;

            function nextSheet() {
                if (idx >= finalGroups.length) return pdfDoc.save({ useObjectStreams: true });
                dom.submitBtn.innerHTML = '<span>Hoja ' + (idx + 1) + ' / ' + finalGroups.length + '...</span>';
                return renderSheetToCanvas(finalGroups[idx], 1650).then(function (res) {
                    var jpgUrl = res.canvas.toDataURL('image/jpeg', 0.93);
                    var rawB64 = jpgUrl.split(',')[1];
                    var bin = atob(rawB64);
                    var bytes = new Uint8Array(bin.length);
                    for (var k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
                    return pdfDoc.embedJpg(bytes).then(function (emb) {
                        var pg = pdfDoc.addPage([res.geom.wPt, res.geom.hPt]);
                        pg.drawImage(emb, { x: 0, y: 0, width: res.geom.wPt, height: res.geom.hPt });
                        idx++;
                        return nextSheet();
                    });
                });
            }
            return nextSheet();
        }).then(function (pdfBytes) {
            dom.submitBtn.disabled = false;
            dom.submitBtn.innerHTML = prevBtnHtml;

            var selPr = getSelectedPrinterObj();
            var jobName = (api().getFilename ? api().getFilename() : 'EEnigmaPDF') + '_imprimir.pdf';
            var opts = {
                paperSize: state.paperSize,
                orientation: state.orientation,
                colorMode: state.colorMode,
                duplex: state.duplex,
                copies: 1, // Ya expandido con intercalado exacto en el PDF
                printerName: selPr ? selPr.name : 'Sistema Android',
                printerHost: selPr ? selPr.host : '',
                printerPort: selPr ? selPr.port : 0,
                directRaw: !!(selPr && selPr.supportsRaw && state.directRaw)
            };

            if (window.EEnigmaBridge && typeof window.EEnigmaBridge.printBase64Pdf === 'function') {
                window.EEnigmaBridge.printBase64Pdf(bytesToBase64(pdfBytes), jobName, JSON.stringify(opts));
                toast('Enviando a cola de impresión (' + finalGroups.length + ' hojas)...', 'success');
            } else {
                var blob = new Blob([pdfBytes], { type: 'application/pdf' });
                var url = URL.createObjectURL(blob);
                window.open(url, '_blank');
                setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
                toast('PDF de impresión generado', 'success');
            }
        }).catch(function (err) {
            dom.submitBtn.disabled = false;
            dom.submitBtn.innerHTML = prevBtnHtml;
            toast('Error preparando impresión: ' + (err && err.message ? err.message : err), 'error');
        });
    }

    window.EEnigmaPrinter = {
        open: open,
        close: close,
        isOpen: function () { return state.open; },
        handleBack: function () {
            if (!state.open) return false;
            close();
            return true;
        }
    };
})();
