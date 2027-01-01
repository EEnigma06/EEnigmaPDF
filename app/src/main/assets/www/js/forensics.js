/* ═══════════════════════════════════════════════════════════════════════════
   EEnigmaPDF · PhoEEnix Forense (forensics.js)
   Suite forense 100% local y cargada bajo demanda (cero impacto en arranque):
     1. Rayos X Forenses de Metadatos e Integridad (PDF X-Ray + Modo Fantasma)
     2. Bóveda Criptográfica AES-256-GCM (Encriptador .epdf + Desencriptador PDF)
     3. Esteganografía y Lector de Códigos Ocultos (LSB + Micro-puntos MIC)
     4. Reconstructor Forense de Hojas Rotas o Trituradas (Phoenix Rebuilder)
     5. Comparador Cuántico de Versiones (Diff Visual Blood WASM + Texto)
     6. Laboratorio Espectral para Tinta Borrada (UV / Térmico / ELA / LSB)
     7. Censura Forense Irreversible con IA Local (ML Kit OCR Auto-Redacción)
     8. Sello de Autenticidad Verificable con QR + SHA-256 Offline
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    var modalEl = null;
    var headerTitleEl = null;
    var backBtnEl = null;
    var bodyEl = null;
    var isOpenFlag = false;
    var activeToolId = null;

    function api() { return window.__EENIGMA_APP_API__ || {}; }
    function toast(msg, type) { if (api().toast) api().toast(msg, type || 'info'); }
    function vib(ms) { if (api().vibrate) api().vibrate(ms || 14); }
    function playFx(name) { if (api().playSound) api().playSound(name); }
    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    var TOOLS = [
        {
            id: 'xray',
            badge: 'RAYOS X',
            accent: 'cyan',
            icon: '🕵️‍♂️',
            title: 'Rayos X de Metadatos',
            desc: 'Audita revisiones ocultas, scripts, URLs, texto invisible, EXIF y limpia en Modo Fantasma.'
        },
        {
            id: 'vault',
            badge: 'AES-256',
            accent: 'violet',
            icon: '🔐',
            title: 'Bóveda Criptográfica',
            desc: 'Cifra PDFs en bóveda .epdf AES-256-GCM con caducidad o desencripta PDFs con clave.'
        },
        {
            id: 'stego',
            badge: 'ENIGMA INK',
            accent: 'amber',
            icon: '🧬',
            title: 'Códigos Ocultos y LSB',
            desc: 'Oculta y lee firmas invisibles en píxeles (LSB) y revela micro-puntos de impresora.'
        },
        {
            id: 'rebuilder',
            badge: 'PHOENIX',
            accent: 'rose',
            icon: '🧩',
            title: 'Reconstructor de Hojas',
            desc: 'Recorta y auto-ensambla por bordes fragmentos o tiras de documentos rasgados en PDF.'
        },
        {
            id: 'diff',
            badge: 'BLOOD WASM',
            accent: 'emerald',
            icon: '⚖️',
            title: 'Comparador Cuántico',
            desc: 'Compara dos versiones píxel por píxel y texto vs texto con cortina Antes/Después.'
        },
        {
            id: 'spectral',
            badge: 'UV / TÉRMICO',
            accent: 'cyan',
            icon: '🧪',
            title: 'Laboratorio Espectral',
            desc: 'Rescata tickets térmicos borrados, firmas tenues, mapas de anomalías ELA y planos LSB.'
        },
        {
            id: 'redact',
            badge: 'IA LOCAL',
            accent: 'rose',
            icon: '🛡️',
            title: 'Censura Irreversible',
            desc: 'Detecta teléfonos, correos, CURP/RFC y cuentas vía OCR y destruye píxeles y texto.'
        },
        {
            id: 'seal',
            badge: 'SHA-256 + QR',
            accent: 'amber',
            icon: '🔏',
            title: 'Sello QR Verificable',
            desc: 'Estampa huella criptográfica SHA-256 + QR offline y verifica si alteraron el PDF.'
        }
    ];

    /* ── Utilidades Binarias, Criptográficas y de Imagen ── */
    function bytesToHex(u8) {
        var out = '';
        for (var i = 0; i < u8.length; i++) out += (u8[i] < 16 ? '0' : '') + u8[i].toString(16);
        return out.toUpperCase();
    }

    function sha256Bytes(u8) {
        if (window.crypto && window.crypto.subtle) {
            return window.crypto.subtle.digest('SHA-256', u8).then(function (buf) {
                return bytesToHex(new Uint8Array(buf));
            });
        }
        // Fallback FNV-1a extendido si WebView sin subtle (muy raro)
        var h1 = 0x811c9dc5, h2 = 0x9e3779b9;
        for (var i = 0; i < u8.length; i++) {
            h1 = Math.imul(h1 ^ u8[i], 0x01000193) >>> 0;
            h2 = Math.imul(h2 ^ ((u8[i] + i) & 255), 0x01000193) >>> 0;
        }
        return Promise.resolve(h1.toString(16).padStart(8, '0').toUpperCase() + h2.toString(16).padStart(8, '0').toUpperCase());
    }

    var CRC_TABLE = (function () {
        var t = new Uint32Array(256);
        for (var n = 0; n < 256; n++) {
            var c = n;
            for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            t[n] = c >>> 0;
        }
        return t;
    })();

    function crc32(u8) {
        var c = 0xFFFFFFFF;
        for (var i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
        return (c ^ 0xFFFFFFFF) >>> 0;
    }

    function loadImg(src) {
        return new Promise(function (resolve, reject) {
            var im = new Image();
            im.onload = function () { resolve(im); };
            im.onerror = function () { reject(new Error('No se pudo cargar imagen')); };
            im.src = src;
        });
    }

    function loadImgFromFile(file) {
        if (typeof URL !== 'undefined' && URL.createObjectURL) {
            var objUrl = URL.createObjectURL(file);
            return loadImg(objUrl).then(function (im) {
                try { URL.revokeObjectURL(objUrl); } catch (e) {}
                return im;
            }, function (err) {
                try { URL.revokeObjectURL(objUrl); } catch (e) {}
                throw err;
            });
        }
        return readFileAsDataUrl(file).then(loadImg);
    }

    function disposeCanvas(c) {
        if (!c) return;
        try { c.width = 0; c.height = 0; } catch (e) {}
    }

    function rafThrottle(fn) {
        var scheduled = false;
        return function () {
            if (scheduled) return;
            scheduled = true;
            var raf = window.requestAnimationFrame || function (cb) { return setTimeout(cb, 16); };
            raf(function () {
                scheduled = false;
                try { fn(); } catch (e) { console.error('[PhoEEnix Forense]', e); }
            });
        };
    }

    function ensurePdfJsReady() {
        if (typeof pdfjsLib === 'undefined' || !pdfjsLib.getDocument) {
            return Promise.reject(new Error('El motor PDF.js todavía no termina de cargar. Intenta de nuevo en un momento.'));
        }
        try {
            if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
                pdfjsLib.GlobalWorkerOptions.workerSrc = './lib/pdfjs/pdf.worker.min.js';
            }
        } catch (e) {}
        return Promise.resolve(pdfjsLib);
    }

    function hasPdfMagic(u8) {
        return !!(u8 && u8.length >= 4 && u8[0] === 0x25 && u8[1] === 0x50 && u8[2] === 0x44 && u8[3] === 0x46);
    }

    function readFileAsArrayBuffer(file) {
        return new Promise(function (resolve, reject) {
            if (!file) { reject(new Error('No se seleccionó ningún archivo')); return; }
            if (file.size > 60 * 1024 * 1024) {
                reject(new Error('El archivo supera 60 MB; usa un archivo más ligero para evitar cierre por memoria.'));
                return;
            }
            var fr = new FileReader();
            fr.onload = function () { resolve(fr.result); };
            fr.onerror = function () { reject(new Error('No se pudo leer el archivo del almacenamiento')); };
            fr.readAsArrayBuffer(file);
        });
    }

    function readFileAsDataUrl(file) {
        return new Promise(function (resolve, reject) {
            if (!file) { reject(new Error('No se seleccionó ningún archivo')); return; }
            var fr = new FileReader();
            fr.onload = function () { resolve(fr.result); };
            fr.onerror = function () { reject(new Error('No se pudo leer la imagen')); };
            fr.readAsDataURL(file);
        });
    }

    function dataUrlToBytes(dataUrl) {
        var b64 = String(dataUrl || '').split(',')[1] || '';
        var bin = atob(b64);
        var u8 = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        return u8;
    }

    function renderFileOrPdfFirstPageToCanvas(file, maxDim) {
        maxDim = maxDim || 1300;
        var looksPdf = file && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name || ''));
        var looksImg = file && ((file.type && file.type.indexOf('image/') === 0) || /\.(png|jpe?g|webp|bmp|gif)$/i.test(file.name || ''));

        if (looksImg && !looksPdf) {
            return loadImgFromFile(file).then(function (im) {
                var sc = Math.min(1, maxDim / Math.max(1, im.width, im.height));
                var c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(im.width * sc));
                c.height = Math.max(1, Math.round(im.height * sc));
                c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
                return { canvas: c, text: '' };
            });
        }

        return readFileAsArrayBuffer(file).then(function (ab) {
            var u8 = new Uint8Array(ab);
            if (!looksPdf && !hasPdfMagic(u8)) {
                return loadImgFromFile(file).then(function (im) {
                    var sc = Math.min(1, maxDim / Math.max(1, im.width, im.height));
                    var c = document.createElement('canvas');
                    c.width = Math.max(1, Math.round(im.width * sc));
                    c.height = Math.max(1, Math.round(im.height * sc));
                    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
                    return { canvas: c, text: '' };
                });
            }
            return ensurePdfJsReady().then(function () {
                return pdfjsLib.getDocument({ data: u8 }).promise;
            }).then(function (doc) {
                return doc.getPage(1).then(function (pg) {
                    var vp0 = pg.getViewport({ scale: 1 });
                    var sc = Math.min(2, maxDim / Math.max(1, vp0.width, vp0.height));
                    var vp = pg.getViewport({ scale: sc });
                    var c = document.createElement('canvas');
                    c.width = Math.max(1, Math.round(vp.width));
                    c.height = Math.max(1, Math.round(vp.height));
                    return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () {
                        return pg.getTextContent().then(function (tc) {
                            var txt = tc.items.map(function (it) { return it.str; }).join(' ');
                            try { doc.destroy(); } catch (e) {}
                            return { canvas: c, text: txt };
                        }).catch(function () {
                            try { doc.destroy(); } catch (e) {}
                            return { canvas: c, text: '' };
                        });
                    });
                }).catch(function (err) {
                    try { doc.destroy(); } catch (e) {}
                    throw err;
                });
            }).catch(function (err) {
                if (err && err.name === 'PasswordException') {
                    throw new Error('Este PDF está protegido con contraseña. Desbloquéalo primero en Bóveda Criptográfica.');
                }
                throw new Error((err && err.message) || 'No se pudo procesar el archivo PDF');
            });
        });
    }

    function renderAppPageToCanvas(pageIdx, maxDim) {
        var p = api().getPage ? api().getPage(pageIdx) : null;
        if (!p) return Promise.reject(new Error('No hay página disponible'));
        return loadImg(p.dataUrl).then(function (im) {
            var sc = maxDim ? Math.min(1, maxDim / Math.max(im.width, im.height)) : 1;
            var c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(im.width * sc));
            c.height = Math.max(1, Math.round(im.height * sc));
            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
            return c;
        });
    }

    /* ── Selector Universal de Alcance PDF (Todo el PDF vs. Páginas Individuales) ── */
    var activeScopeCancel = null;

    function formatScopeLabel(scope) {
        if (!scope || scope.mode === 'all') {
            return 'PDF completo (' + (scope ? scope.totalPages : 1) + ' pág' + ((scope && scope.totalPages === 1) ? '' : 's') + ')';
        }
        var nums = (scope.pageIndices || []).map(function (i) { return i + 1; });
        if (nums.length <= 5) return 'Págs. ' + nums.join(', ') + ' (' + nums.length + '/' + scope.totalPages + ')';
        return nums.length + ' págs. (' + nums.slice(0, 3).join(', ') + '…' + nums[nums.length - 1] + ')';
    }

    function parsePageRangeExpr(expr, total) {
        var set = {};
        String(expr || '').split(/[,;\s]+/).forEach(function (tok) {
            tok = tok.trim();
            if (!tok) return;
            var m = tok.match(/^(\d+)\s*[-–]\s*(\d+)$/);
            if (m) {
                var a = Math.max(1, Math.min(total, parseInt(m[1], 10)));
                var b = Math.max(1, Math.min(total, parseInt(m[2], 10)));
                var lo = Math.min(a, b), hi = Math.max(a, b);
                for (var k = lo; k <= hi; k++) set[k - 1] = true;
            } else if (/^\d+$/.test(tok)) {
                var n = parseInt(tok, 10);
                if (n >= 1 && n <= total) set[n - 1] = true;
            }
        });
        return set;
    }

    function promptPdfPageScope(source, opts) {
        opts = opts || {};
        var toolTitle = opts.toolTitle || 'Herramienta Forense';
        var docName = (source && source.name) || (api().getFilename ? api().getFilename() : 'Documento') + '.pdf';

        function openModalWithMeta(totalPages, getThumbFn, cleanupFn) {
            return new Promise(function (resolve) {
                var old = document.getElementById('fxScopeModal');
                if (old) old.remove();

                var modal = document.createElement('div');
                modal.id = 'fxScopeModal';
                modal.className = 'fx-scope-modal';

                var allIndices = [];
                for (var i = 0; i < totalPages; i++) allIndices.push(i);
                var selectedMap = {};
                var curIdx = (source && source.kind === 'workspace' && api().getCurrentPageIndex)
                    ? Math.max(0, Math.min(totalPages - 1, api().getCurrentPageIndex()))
                    : 0;
                selectedMap[curIdx] = true;
                var gridBuilt = false;
                var closed = false;

                modal.innerHTML =
                    '<div class="fx-scope-card" role="dialog" aria-modal="true">' +
                        '<div class="fx-scope-head">' +
                            '<div>' +
                                '<div class="fx-scope-eyebrow">⚡ ' + esc(toolTitle) + ' · ALCANCE DEL PDF</div>' +
                                '<div class="fx-scope-title">📄 ' + esc(docName) + '</div>' +
                                '<div class="fx-scope-sub">' + totalPages + ' página' + (totalPages === 1 ? '' : 's') + ' detectada' + (totalPages === 1 ? '' : 's') + ' · Elige qué deseas procesar</div>' +
                            '</div>' +
                            '<button type="button" class="fx-scope-close" id="fxScopeCloseBtn" aria-label="Cancelar">✕</button>' +
                        '</div>' +
                        '<div class="fx-scope-body">' +
                            '<div class="fx-scope-choices">' +
                                '<button type="button" class="fx-scope-choice primary" id="fxScopeAllBtn">' +
                                    '<span class="fx-scope-choice-ico">📚</span>' +
                                    '<span class="fx-scope-choice-ttl">Todo el PDF completo</span>' +
                                    '<span class="fx-scope-choice-desc">Procesar las ' + totalPages + ' página' + (totalPages === 1 ? '' : 's') + ' del documento íntegro.</span>' +
                                '</button>' +
                                '<button type="button" class="fx-scope-choice" id="fxScopeIndivBtn">' +
                                    '<span class="fx-scope-choice-ico">🎯</span>' +
                                    '<span class="fx-scope-choice-ttl">Páginas individuales</span>' +
                                    '<span class="fx-scope-choice-desc">Elegir visualmente cuáles páginas exactas procesar.</span>' +
                                '</button>' +
                            '</div>' +
                            '<div class="fx-scope-picker-wrap" id="fxScopePickerWrap" style="display:none;">' +
                                '<div class="fx-scope-toolbar">' +
                                    '<button type="button" class="fx-chip-btn" id="fxScopeSelAll">Todas</button>' +
                                    '<button type="button" class="fx-chip-btn" id="fxScopeSelNone">Ninguna</button>' +
                                    '<button type="button" class="fx-chip-btn" id="fxScopeSelOdd">Impares</button>' +
                                    '<button type="button" class="fx-chip-btn" id="fxScopeSelEven">Pares</button>' +
                                    '<input type="text" class="fx-scope-range" id="fxScopeRangeIn" placeholder="Ej: 1, 3-5">' +
                                '</div>' +
                                '<div class="fx-scope-grid" id="fxScopeGrid"></div>' +
                                '<div class="fx-scope-foot">' +
                                    '<span class="fx-scope-count" id="fxScopeCount">1 de ' + totalPages + ' seleccionada</span>' +
                                    '<button type="button" class="fx-btn primary" id="fxScopeConfirmBtn">🚀 Procesar seleccionadas</button>' +
                                '</div>' +
                            '</div>' +
                        '</div>' +
                    '</div>';

                document.body.appendChild(modal);

                function finish(result) {
                    if (closed) return;
                    closed = true;
                    if (activeScopeCancel === cancelNow) activeScopeCancel = null;
                    try { modal.remove(); } catch (e) {}
                    if (cleanupFn) { try { cleanupFn(); } catch (e) {} }
                    resolve(result);
                }

                function cancelNow() { finish({ cancelled: true }); }
                activeScopeCancel = cancelNow;

                function getSortedSelected() {
                    var arr = [];
                    for (var k = 0; k < totalPages; k++) if (selectedMap[k]) arr.push(k);
                    return arr;
                }

                function syncGridUI() {
                    var sel = getSortedSelected();
                    var cnt = modal.querySelector('#fxScopeCount');
                    var btn = modal.querySelector('#fxScopeConfirmBtn');
                    if (cnt) cnt.textContent = sel.length + ' de ' + totalPages + ' seleccionada' + (sel.length === 1 ? '' : 's');
                    if (btn) {
                        btn.disabled = sel.length === 0;
                        btn.textContent = sel.length ? ('🚀 Procesar ' + sel.length + ' pág' + (sel.length === 1 ? '' : 's')) : 'Elige al menos 1 pág.';
                    }
                    modal.querySelectorAll('.fx-scope-thumb').forEach(function (card) {
                        var idx = parseInt(card.getAttribute('data-pidx'), 10);
                        card.classList.toggle('selected', !!selectedMap[idx]);
                    });
                }

                function buildGrid() {
                    if (gridBuilt) return;
                    gridBuilt = true;
                    var grid = modal.querySelector('#fxScopeGrid');
                    var frag = document.createDocumentFragment();
                    for (var p = 0; p < totalPages; p++) {
                        (function (idx) {
                            var card = document.createElement('button');
                            card.type = 'button';
                            card.className = 'fx-scope-thumb' + (selectedMap[idx] ? ' selected' : '');
                            card.setAttribute('data-pidx', String(idx));
                            card.innerHTML =
                                '<img class="fx-scope-thumb-img" alt="Pág. ' + (idx + 1) + '">' +
                                '<span class="fx-scope-thumb-check">✓</span>' +
                                '<span class="fx-scope-thumb-lbl">Pág. ' + (idx + 1) + '</span>';
                            card.addEventListener('click', function () {
                                vib(8);
                                if (selectedMap[idx]) delete selectedMap[idx];
                                else selectedMap[idx] = true;
                                syncGridUI();
                            });
                            frag.appendChild(card);
                        })(p);
                    }
                    grid.appendChild(frag);
                    syncGridUI();

                    // Cargar miniaturas secuencialmente para mantener 60 fps y bajo uso de RAM
                    var thumbIdx = 0;
                    function loadNextThumb() {
                        if (closed || thumbIdx >= totalPages) return;
                        var cur = thumbIdx++;
                        var imgEl = grid.querySelector('.fx-scope-thumb[data-pidx="' + cur + '"] .fx-scope-thumb-img');
                        if (!imgEl) { loadNextThumb(); return; }
                        Promise.resolve().then(function () { return getThumbFn(cur); }).then(function (url) {
                            if (!closed && imgEl && url) imgEl.src = url;
                        }).catch(function () {}).then(function () {
                            if (!closed) setTimeout(loadNextThumb, 12);
                        });
                    }
                    loadNextThumb();
                }

                modal.addEventListener('click', function (ev) {
                    if (ev.target === modal) cancelNow();
                });
                modal.querySelector('#fxScopeCloseBtn').addEventListener('click', cancelNow);
                modal.querySelector('#fxScopeAllBtn').addEventListener('click', function () {
                    vib(12);
                    var scope = { cancelled: false, mode: 'all', pageIndices: allIndices, totalPages: totalPages };
                    scope.labelTag = formatScopeLabel(scope);
                    finish(scope);
                });
                modal.querySelector('#fxScopeIndivBtn').addEventListener('click', function () {
                    vib(10);
                    this.classList.add('active');
                    modal.querySelector('#fxScopeAllBtn').classList.remove('primary');
                    var wrap = modal.querySelector('#fxScopePickerWrap');
                    wrap.style.display = 'flex';
                    buildGrid();
                });
                modal.querySelector('#fxScopeSelAll').addEventListener('click', function () {
                    for (var k = 0; k < totalPages; k++) selectedMap[k] = true;
                    syncGridUI();
                });
                modal.querySelector('#fxScopeSelNone').addEventListener('click', function () {
                    selectedMap = {};
                    syncGridUI();
                });
                modal.querySelector('#fxScopeSelOdd').addEventListener('click', function () {
                    selectedMap = {};
                    for (var k = 0; k < totalPages; k += 2) selectedMap[k] = true;
                    syncGridUI();
                });
                modal.querySelector('#fxScopeSelEven').addEventListener('click', function () {
                    selectedMap = {};
                    for (var k = 1; k < totalPages; k += 2) selectedMap[k] = true;
                    syncGridUI();
                });
                modal.querySelector('#fxScopeRangeIn').addEventListener('input', function () {
                    var parsed = parsePageRangeExpr(this.value, totalPages);
                    if (Object.keys(parsed).length) {
                        selectedMap = parsed;
                        syncGridUI();
                    }
                });
                modal.querySelector('#fxScopeConfirmBtn').addEventListener('click', function () {
                    var sel = getSortedSelected();
                    if (!sel.length) { toast('Selecciona al menos una página', 'info'); return; }
                    vib(14);
                    var isAll = sel.length === totalPages;
                    var scope = { cancelled: false, mode: isAll ? 'all' : 'individual', pageIndices: sel, totalPages: totalPages };
                    scope.labelTag = formatScopeLabel(scope);
                    finish(scope);
                });
            });
        }

        if (source && source.kind === 'workspace') {
            var allP = api().getAllPages ? api().getAllPages() : [];
            if (!allP.length) return Promise.reject(new Error('No hay ningún PDF abierto actualmente'));
            return openModalWithMeta(allP.length, function (idx) {
                return allP[idx] ? allP[idx].dataUrl : '';
            }, null);
        }

        if (source && source.pdfDoc) {
            var extDoc = source.pdfDoc;
            return openModalWithMeta(extDoc.numPages, function (idx) {
                return extDoc.getPage(idx + 1).then(function (pg) {
                    var vp0 = pg.getViewport({ scale: 1 });
                    var sc = Math.min(0.55, 145 / Math.max(1, vp0.width, vp0.height));
                    var vp = pg.getViewport({ scale: sc });
                    var c = document.createElement('canvas');
                    c.width = Math.max(1, Math.round(vp.width));
                    c.height = Math.max(1, Math.round(vp.height));
                    return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () {
                        var u = c.toDataURL('image/jpeg', 0.65);
                        disposeCanvas(c);
                        return u;
                    }, function () { disposeCanvas(c); return ''; });
                });
            }, null);
        }

        if (source && source.bytes) {
            return ensurePdfJsReady().then(function () {
                var cfg = { data: source.bytes.slice() };
                if (source.password) cfg.password = source.password;
                return pdfjsLib.getDocument(cfg).promise;
            }).then(function (doc) {
                return openModalWithMeta(doc.numPages, function (idx) {
                    return doc.getPage(idx + 1).then(function (pg) {
                        var vp0 = pg.getViewport({ scale: 1 });
                        var sc = Math.min(0.55, 145 / Math.max(1, vp0.width, vp0.height));
                        var vp = pg.getViewport({ scale: sc });
                        var c = document.createElement('canvas');
                        c.width = Math.max(1, Math.round(vp.width));
                        c.height = Math.max(1, Math.round(vp.height));
                        return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () {
                            var u = c.toDataURL('image/jpeg', 0.65);
                            disposeCanvas(c);
                            return u;
                        }, function () { disposeCanvas(c); return ''; });
                    });
                }, function () { try { doc.destroy(); } catch (e) {} });
            }).catch(function (err) {
                if (err && err.name === 'PasswordException') {
                    throw new Error('Este PDF está protegido con contraseña. Desbloquéalo primero en Bóveda Criptográfica.');
                }
                throw err;
            });
        }

        return Promise.reject(new Error('Fuente PDF no válida'));
    }

    function showProg(msg) { if (api().showProgress) api().showProgress(msg); }
    function updProg(pct, msg) { if (api().updateProgress) api().updateProgress(pct, msg); }
    function hideProg() { if (api().hideProgress) api().hideProgress(); }

    function buildSubsetPdfBytes(source, scope, preferRawWorkspace) {
        var indices = (scope && scope.pageIndices && scope.pageIndices.length) ? scope.pageIndices : null;
        if (source.kind === 'workspace') {
            if (!scope || scope.mode === 'all') {
                if (preferRawWorkspace && api().getPrimarySourceBytes) {
                    var raw = api().getPrimarySourceBytes();
                    if (raw && raw.length) return Promise.resolve(raw);
                }
                showProg('Preparando PDF del documento...');
                updProg(35, 'Compilando estructura PDF...');
                return api().buildCurrentPdfBytes().then(function (b) {
                    updProg(100, '¡PDF listo!');
                    setTimeout(hideProg, 180);
                    return b;
                }, function (err) { hideProg(); throw err; });
            }
            showProg('Extrayendo ' + indices.length + ' página(s)...');
            updProg(30, 'Construyendo PDF con páginas seleccionadas...');
            var pWs = api().buildPagesPdfBytes ? api().buildPagesPdfBytes(indices) : api().buildCurrentPdfBytes();
            return pWs.then(function (b) {
                updProg(100, '¡Páginas listas!');
                setTimeout(hideProg, 180);
                return b;
            }, function (err) { hideProg(); throw err; });
        }
        // source.kind === 'file'
        if (!scope || scope.mode === 'all') return Promise.resolve(source.bytes);
        showProg('Extrayendo ' + indices.length + ' página(s) del PDF...');
        updProg(24, 'Copiando páginas seleccionadas...');
        return api().ensurePdfLib().then(function () {
            return PDFLib.PDFDocument.load(source.bytes, { ignoreEncryption: true }).then(function (srcDoc) {
                return PDFLib.PDFDocument.create().then(function (outDoc) {
                    updProg(64, 'Ensamblando subconjunto PDF...');
                    return outDoc.copyPages(srcDoc, indices).then(function (copied) {
                        copied.forEach(function (cp) { outDoc.addPage(cp); });
                        return outDoc.save();
                    });
                });
            });
        }).then(function (bytes) {
            updProg(100, '¡Subconjunto listo!');
            setTimeout(hideProg, 180);
            return bytes;
        }).catch(function () {
            hideProg();
            // Fallback por renderizado limpio si el PDF tiene XRef no estándar
            return renderScopedPdfPagesToCanvases(source, scope, 1200).then(function (items) {
                showProg('Reconstruyendo PDF limpio...');
                return api().ensurePdfLib().then(function () {
                    return PDFLib.PDFDocument.create();
                }).then(function (outPdf) {
                    var chain = Promise.resolve();
                    var doneI = 0;
                    items.forEach(function (it) {
                        chain = chain.then(function () {
                            var jpg = dataUrlToBytes(it.canvas.toDataURL('image/jpeg', 0.90));
                            var w = it.canvas.width, h = it.canvas.height;
                            disposeCanvas(it.canvas);
                            return outPdf.embedJpg(jpg).then(function (im) {
                                var p = outPdf.addPage([w * 0.6, h * 0.6]);
                                p.drawImage(im, { x: 0, y: 0, width: p.getWidth(), height: p.getHeight() });
                                doneI++;
                                updProg(15 + (doneI / Math.max(1, items.length)) * 80, 'Empaquetando ' + doneI + '/' + items.length + '...');
                            });
                        });
                    });
                    return chain.then(function () { return outPdf.save(); }).then(function (resB) {
                        updProg(100, '¡PDF listo!');
                        setTimeout(hideProg, 180);
                        return resB;
                    }, function (e) { hideProg(); throw e; });
                });
            });
        });
    }

    function renderScopedPdfPagesToCanvases(source, scope, maxDim) {
        var indices = (scope && scope.pageIndices && scope.pageIndices.length) ? scope.pageIndices : [0];
        // Ajuste automático de resolución en PDFs grandes (>10 páginas) para proteger RAM en Android
        var effMaxDim = maxDim || 1300;
        if (indices.length > 10) effMaxDim = Math.min(effMaxDim, 960);
        if (indices.length > 24) effMaxDim = Math.min(effMaxDim, 800);
        var total = indices.length;
        showProg('Cargando ' + total + ' página' + (total === 1 ? '' : 's') + '...');
        updProg(8, 'Iniciando motor de renderizado PDF...');

        if (source.kind === 'workspace') {
            var results = [];
            var doneWs = 0;
            var chain = Promise.resolve();
            indices.forEach(function (idx) {
                chain = chain.then(function () {
                    return renderAppPageToCanvas(idx, effMaxDim).then(function (c) {
                        var pg = api().getPage ? api().getPage(idx) : null;
                        var txt = (pg && pg.textBlocks) ? pg.textBlocks.map(function (b) { return b.text; }).join(' ') : '';
                        results.push({ pageIdx: idx, pageNum: idx + 1, canvas: c, text: txt, isWorkspace: true });
                        doneWs++;
                        updProg(10 + (doneWs / total) * 86, 'Preparando página ' + doneWs + ' de ' + total + '...');
                    });
                });
            });
            return chain.then(function () {
                updProg(100, '¡Páginas listas!');
                setTimeout(hideProg, 180);
                return results;
            }, function (err) {
                hideProg();
                throw err;
            });
        }
        return ensurePdfJsReady().then(function () {
            var cfg = { data: source.bytes.slice() };
            if (source.password) cfg.password = source.password;
            return pdfjsLib.getDocument(cfg).promise;
        }).then(function (doc) {
            var results = [];
            var doneExt = 0;
            var chain = Promise.resolve();
            indices.forEach(function (idx) {
                chain = chain.then(function () {
                    return doc.getPage(idx + 1).then(function (pg) {
                        var vp0 = pg.getViewport({ scale: 1 });
                        var sc = Math.min(2, effMaxDim / Math.max(1, vp0.width, vp0.height));
                        var vp = pg.getViewport({ scale: sc });
                        var c = document.createElement('canvas');
                        c.width = Math.max(1, Math.round(vp.width));
                        c.height = Math.max(1, Math.round(vp.height));
                        return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () {
                            return pg.getTextContent().then(function (tc) {
                                var txt = tc.items.map(function (it) { return it.str; }).join(' ');
                                results.push({ pageIdx: idx, pageNum: idx + 1, canvas: c, text: txt, isWorkspace: false });
                            }).catch(function () {
                                results.push({ pageIdx: idx, pageNum: idx + 1, canvas: c, text: '', isWorkspace: false });
                            });
                        }).then(function () {
                            doneExt++;
                            updProg(10 + (doneExt / total) * 86, 'Renderizando página ' + doneExt + ' de ' + total + '...');
                        });
                    });
                });
            });
            return chain.then(function () {
                try { doc.destroy(); } catch (e) {}
                updProg(100, '¡Renderizado completo!');
                setTimeout(hideProg, 180);
                return results;
            }, function (err) {
                try { doc.destroy(); } catch (e) {}
                hideProg();
                throw err;
            });
        }, function (err) {
            hideProg();
            throw err;
        });
    }

    function loadFileWithPdfScope(file, maxDim, toolTitle, preservePng1to1) {
        maxDim = maxDim || 1300;
        var looksPdf = file && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name || ''));
        var isPng = file && (file.type === 'image/png' || /\.png$/i.test(file.name || ''));
        var looksImg = file && ((file.type && file.type.indexOf('image/') === 0) || /\.(png|jpe?g|webp|bmp|gif)$/i.test(file.name || ''));

        if (looksImg && !looksPdf) {
            var imgMax = (preservePng1to1 && isPng) ? 2200 : maxDim;
            return loadImgFromFile(file).then(function (im) {
                var sc = Math.min(1, imgMax / Math.max(1, im.width, im.height));
                var c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(im.width * sc));
                c.height = Math.max(1, Math.round(im.height * sc));
                c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
                return { cancelled: false, isPdf: false, name: file.name || 'Imagen', items: [{ pageIdx: 0, pageNum: 1, canvas: c, text: '', isWorkspace: false }], scope: null };
            });
        }

        return readFileAsArrayBuffer(file).then(function (ab) {
            var u8 = new Uint8Array(ab);
            if (!looksPdf && !hasPdfMagic(u8)) {
                return loadImgFromFile(file).then(function (im) {
                    var sc = Math.min(1, maxDim / Math.max(1, im.width, im.height));
                    var c = document.createElement('canvas');
                    c.width = Math.max(1, Math.round(im.width * sc));
                    c.height = Math.max(1, Math.round(im.height * sc));
                    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
                    return { cancelled: false, isPdf: false, name: file.name || 'Imagen', items: [{ pageIdx: 0, pageNum: 1, canvas: c, text: '', isWorkspace: false }], scope: null };
                });
            }
            var src = { kind: 'file', bytes: u8, name: file.name || 'Documento.pdf' };
            return promptPdfPageScope(src, { toolTitle: toolTitle }).then(function (scope) {
                if (!scope || scope.cancelled) return { cancelled: true };
                return renderScopedPdfPagesToCanvases(src, scope, maxDim).then(function (items) {
                    return { cancelled: false, isPdf: true, name: src.name, bytes: u8, scope: scope, items: items };
                });
            });
        });
    }

    /* ── Visor Hacker en Vivo de Micro-Puntos y Micro-Elementos (Pre-Veredicto) ── */
    function formatHexMatrixHtml(u8, highlights) {
        if (!u8 || !u8.length) return '<span class="hx-hi">[STREAM VACÍO]</span>';
        var sample = u8.subarray(0, Math.min(u8.length, 96));
        var lines = [];
        for (var off = 0; off < sample.length; off += 12) {
            var addr = '0x' + off.toString(16).padStart(4, '0').toUpperCase();
            var hexPart = [], ascPart = '';
            for (var k = 0; k < 12 && off + k < sample.length; k++) {
                var v = sample[off + k];
                hexPart.push(v.toString(16).padStart(2, '0').toUpperCase());
                ascPart += (v >= 32 && v <= 126) ? String.fromCharCode(v) : '·';
            }
            var rowStr = addr + '  ' + hexPart.join(' ') + '   |' + esc(ascPart) + '|';
            if (off === 0) rowStr = '<span class="hx-hi">' + rowStr + '</span>';
            lines.push(rowStr);
        }
        if (highlights && highlights.length) {
            lines.push('<span class="hx-warn">TOKENS ▶ ' + esc(highlights.join(' · ')) + '</span>');
        }
        return lines.join('<br>');
    }

    function sampleHotReticlesFromCanvas(c, tagPrefix, count) {
        count = count || 5;
        var out = [];
        if (!c || c.width < 8 || c.height < 8) return out;
        try {
            var sw = Math.min(96, c.width), sh = Math.min(96, c.height);
            var tmp = document.createElement('canvas'); tmp.width = sw; tmp.height = sh;
            tmp.getContext('2d').drawImage(c, 0, 0, sw, sh);
            var d = tmp.getContext('2d').getImageData(0, 0, sw, sh).data;
            var cands = [];
            for (var y = 4; y < sh - 4; y += 6) {
                for (var x = 4; x < sw - 4; x += 6) {
                    var p = (y * sw + x) * 4;
                    var lum = (77 * d[p] + 150 * d[p + 1] + 29 * d[p + 2]) >> 8;
                    var pR = p + 4, pD = p + sw * 4;
                    var grad = Math.abs(d[p] - d[pR]) + Math.abs(d[p + 1] - d[pD + 1]) + Math.abs(d[p + 2] - d[pR + 2]);
                    var score = grad + (255 - lum) * 0.45;
                    cands.push({ xPct: (x / sw) * 100, yPct: (y / sh) * 100, score: score, rx: Math.round((x / sw) * c.width), ry: Math.round((y / sh) * c.height) });
                }
            }
            disposeCanvas(tmp);
            cands.sort(function (a, b) { return b.score - a.score; });
            for (var i = 0; i < cands.length && out.length < count; i++) {
                var cd = cands[i];
                var tooClose = out.some(function (o) { return Math.hypot(o.xPct - cd.xPct, o.yPct - cd.yPct) < 16; });
                if (tooClose) continue;
                out.push({
                    xPct: Math.max(12, Math.min(88, cd.xPct)),
                    yPct: Math.max(14, Math.min(86, cd.yPct)),
                    wPx: 26 + (out.length % 3) * 10,
                    hPx: 18 + (out.length % 2) * 8,
                    label: (tagPrefix || 'MIC') + ':' + cd.rx + ',' + cd.ry,
                    cls: out.length === 0 ? 'warn' : ''
                });
            }
        } catch (e) {}
        return out;
    }

    function runHackerScan(mountEl, opts) {
        if (!mountEl) return Promise.resolve();
        opts = opts || {};
        var title = opts.title || 'ASTRA.FORENSIC // BARRIDO DE MICRO-ELEMENTOS';
        var logs = (opts.logs && opts.logs.length) ? opts.logs : [
            '[01] INICIALIZANDO MOTOR PARALELO BLOOD.WASM + RUST.WASM...',
            '[02] ESCANEANDO MICRO-PUNTOS Y VECTORES DE INTEGRIDAD...',
            '[03] ANALIZANDO ENTROPÍA Y ANOMALÍAS ESTRUCTURALES...',
            '[04] COMPILANDO VEREDICTO CRIPTOGRÁFICO LOCAL...'
        ];
        var reticles = opts.reticles || (opts.canvas ? sampleHotReticlesFromCanvas(opts.canvas, opts.tagPrefix || 'MIC', 5) : []);
        var duration = opts.durationMs || 1250;

        mountEl.innerHTML =
            '<div class="fx-hack-scan">' +
                '<div class="fx-hack-head">' +
                    '<span>◉ ' + esc(title) + '</span>' +
                    '<button type="button" class="fx-hack-skip" id="fxHackSkipBtn">Saltar ⏭</button>' +
                '</div>' +
                '<div class="fx-hack-viewport" id="fxHackVp">' +
                    (opts.canvas
                        ? '<canvas id="fxHackPreviewCanvas"></canvas><div class="fx-hack-corners"></div><div class="fx-hack-reticles" id="fxHackReticles"></div><div class="fx-hack-laser"></div>'
                        : '<div class="fx-hack-hex">' + formatHexMatrixHtml(opts.hexBytes, opts.hexBadges) + '</div>') +
                '</div>' +
                '<div class="fx-hack-rail"><div class="fx-hack-rail-fill" id="fxHackRail"></div></div>' +
                '<div class="fx-hack-log" id="fxHackLog"></div>' +
            '</div>';

        if (opts.canvas) {
            var hc = mountEl.querySelector('#fxHackPreviewCanvas');
            if (hc) {
                var sc = Math.min(1, 520 / Math.max(1, opts.canvas.width, opts.canvas.height));
                hc.width = Math.max(1, Math.round(opts.canvas.width * sc));
                hc.height = Math.max(1, Math.round(opts.canvas.height * sc));
                hc.getContext('2d').drawImage(opts.canvas, 0, 0, hc.width, hc.height);
            }
        }

        var logEl = mountEl.querySelector('#fxHackLog');
        var railEl = mountEl.querySelector('#fxHackRail');
        var retWrap = mountEl.querySelector('#fxHackReticles');
        var skipBtn = mountEl.querySelector('#fxHackSkipBtn');

        return new Promise(function (resolve) {
            var done = false;
            var timers = [];
            function finish() {
                if (done) return;
                done = true;
                timers.forEach(clearTimeout);
                resolve();
            }
            if (skipBtn) skipBtn.onclick = finish;

            var stepMs = Math.max(150, Math.floor(duration / Math.max(1, logs.length + 1)));
            logs.forEach(function (line, idx) {
                timers.push(setTimeout(function () {
                    if (done) return;
                    if (logEl) {
                        var div = document.createElement('div');
                        div.className = 'fx-hack-line' + (idx === 0 ? ' hl' : (idx === logs.length - 1 ? ' ok' : (line.indexOf('⚠') >= 0 ? ' warn' : '')));
                        div.textContent = line;
                        logEl.appendChild(div);
                    }
                    if (railEl) {
                        railEl.style.width = Math.min(96, Math.round(((idx + 1) / logs.length) * 94)) + '%';
                    }
                    if (retWrap && reticles[idx]) {
                        var rt = reticles[idx];
                        var box = document.createElement('div');
                        box.className = 'fx-reticle' + (rt.cls ? (' ' + rt.cls) : '');
                        box.style.left = rt.xPct.toFixed(1) + '%';
                        box.style.top = rt.yPct.toFixed(1) + '%';
                        box.style.width = (rt.wPx || 30) + 'px';
                        box.style.height = (rt.hPx || 20) + 'px';
                        box.innerHTML = '<span class="fx-reticle-tag">' + esc(rt.label || 'MIC') + '</span>';
                        retWrap.appendChild(box);
                    }
                    vib(6);
                }, idx * stepMs));
            });

            timers.push(setTimeout(function () {
                if (railEl) railEl.style.width = '100%';
                finish();
            }, logs.length * stepMs + 180));
        });
    }

    /* ── Fallback JS para Espectral y Diff si Blood WASM aún no cargó ── */
    function spectralFallbackJs(rgba, w, h, mode, gainPct) {
        var gPct = Math.max(25, Math.min(500, gainPct || 160));
        var n = w * h;
        if (mode === 1) {
            for (var i = 0; i < n; i++) {
                var p = i * 4;
                var y = Math.max(0, ((rgba[p] + rgba[p + 1]) >> 1) - rgba[p + 2]);
                var v = Math.min(255, (y * gPct * 4) / 100);
                rgba[p] = v >> 2; rgba[p + 1] = v; rgba[p + 2] = v > 16 ? 255 : Math.min(255, 18 + v * 6); rgba[p + 3] = 255;
            }
        } else if (mode === 2) {
            var minL = 255, maxL = 0;
            for (var s = 0; s < n; s += 4) {
                var sp = s * 4;
                var sl = (54 * rgba[sp] + 112 * rgba[sp + 1] + 90 * rgba[sp + 2]) >> 8;
                if (sl < minL) minL = sl;
                if (sl > maxL) maxL = sl;
            }
            var span = Math.max(16, maxL - minL);
            for (var k = 0; k < n; k++) {
                var kp = k * 4;
                var kl = (54 * rgba[kp] + 112 * rgba[kp + 1] + 90 * rgba[kp + 2]) >> 8;
                var norm = Math.max(0, kl - minL) * 255 / span;
                var ink = (255 - norm) * gPct / 100;
                var ov = Math.max(0, Math.min(255, Math.round(255 - ink)));
                rgba[kp] = rgba[kp + 1] = rgba[kp + 2] = ov; rgba[kp + 3] = 255;
            }
        } else if (mode === 4) {
            for (var m = 0; m < n; m++) {
                var mp = m * 4;
                rgba[mp] = (rgba[mp] & 1) ? 255 : 0;
                rgba[mp + 1] = (rgba[mp + 1] & 1) ? 255 : 0;
                rgba[mp + 2] = (rgba[mp + 2] & 1) ? 255 : 0;
                rgba[mp + 3] = 255;
            }
        } else {
            for (var y0 = 0; y0 < h; y0++) {
                for (var x0 = 0; x0 < w; x0++) {
                    var idx = (y0 * w + x0) * 4, d = 0;
                    if (x0 + 1 < w) d += Math.abs(rgba[idx] - rgba[idx + 4]) + Math.abs(rgba[idx + 1] - rgba[idx + 5]) + Math.abs(rgba[idx + 2] - rgba[idx + 6]);
                    if (y0 + 1 < h) { var dn = idx + w * 4; d += Math.abs(rgba[idx] - rgba[dn]) + Math.abs(rgba[idx + 1] - rgba[dn + 1]) + Math.abs(rgba[idx + 2] - rgba[dn + 2]); }
                    var e = Math.min(255, Math.round(d * gPct / 140));
                    rgba[idx] = e < 64 ? 6 : (e < 160 ? (e - 64) * 2 : 255);
                    rgba[idx + 1] = e < 64 ? 12 + e * 2 : (e < 160 ? 180 : Math.max(20, 220 - (e - 160) * 2));
                    rgba[idx + 2] = e < 64 ? 28 + e * 3 : (e < 160 ? Math.max(0, 220 - (e - 64) * 2) : 35);
                    rgba[idx + 3] = 255;
                }
            }
        }
    }

    function runSpectral(rgba, w, h, mode, gainPct) {
        if (window.EEnigmaBlood && window.EEnigmaBlood.isReady() &&
            typeof window.EEnigmaBlood.spectralEnhance === 'function' &&
            window.EEnigmaBlood.spectralEnhance(rgba, w, h, mode, gainPct)) {
            return 'Blood WASM';
        }
        spectralFallbackJs(rgba, w, h, mode, gainPct);
        return 'JS Fallback';
    }

    function runVisualDiff(rgbaA, rgbaB, thr) {
        if (window.EEnigmaBlood && window.EEnigmaBlood.isReady() &&
            typeof window.EEnigmaBlood.visualDiff === 'function') {
            var res = window.EEnigmaBlood.visualDiff(rgbaA, rgbaB, thr);
            if (res) { res.engine = 'Blood WASM'; return res; }
        }
        var out = new Uint8ClampedArray(rgbaA.length);
        var changed = 0, total = rgbaA.length >>> 2;
        for (var i = 0; i < total; i++) {
            var p = i * 4;
            var md = Math.max(Math.abs(rgbaA[p] - rgbaB[p]), Math.abs(rgbaA[p + 1] - rgbaB[p + 1]), Math.abs(rgbaA[p + 2] - rgbaB[p + 2]));
            if (md > thr) {
                changed++;
                var la = (77 * rgbaA[p] + 150 * rgbaA[p + 1] + 29 * rgbaA[p + 2]) >> 8;
                var lb = (77 * rgbaB[p] + 150 * rgbaB[p + 1] + 29 * rgbaB[p + 2]) >> 8;
                if (lb + thr < la) { out[p] = 16; out[p + 1] = 185; out[p + 2] = 129; }
                else if (la + thr < lb) { out[p] = 244; out[p + 1] = 63; out[p + 2] = 94; }
                else { out[p] = 245; out[p + 1] = 158; out[p + 2] = 11; }
                out[p + 3] = 255;
            } else {
                var l = (77 * rgbaB[p] + 150 * rgbaB[p + 1] + 29 * rgbaB[p + 2]) >> 8;
                var s = Math.min(255, 180 + (l >> 2));
                out[p] = out[p + 1] = out[p + 2] = s; out[p + 3] = 255;
            }
        }
        return {
            changed: changed,
            total: total,
            similarityPct: total > 0 ? Math.max(0, Math.min(100, ((total - changed) / total) * 100)) : 100,
            diffRgba: out,
            engine: 'JS Fallback'
        };
    }

    /* ── Generador QR Offline Autónomo (Byte Mode, ECC Nivel L, Versión 2..5) ── */
    var QR_ENGINE = (function () {
        var EXP = new Uint8Array(512), LOG = new Uint8Array(256);
        var x = 1;
        for (var i = 0; i < 255; i++) {
            EXP[i] = x; LOG[x] = i;
            x <<= 1; if (x & 0x100) x ^= 0x11D;
        }
        for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];

        function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
        function rsGenPoly(deg) {
            var poly = [1];
            for (var i = 0; i < deg; i++) {
                var next = new Array(poly.length + 1).fill(0);
                for (var j = 0; j < poly.length; j++) {
                    next[j] ^= poly[j];
                    next[j + 1] ^= gfMul(poly[j], EXP[i]);
                }
                poly = next;
            }
            return poly;
        }
        function rsEncode(data, ecLen) {
            var gen = rsGenPoly(ecLen);
            var msg = data.slice();
            for (var k = 0; k < ecLen; k++) msg.push(0);
            for (var i = 0; i < data.length; i++) {
                var coef = msg[i];
                if (coef !== 0) {
                    for (var j = 0; j < gen.length; j++) msg[i + j] ^= gfMul(gen[j], coef);
                }
            }
            return msg.slice(data.length);
        }

        // Capacidad nivel L (single-block versions 1..5): [ver, size, dataCodewords, ecCodewords, alignCenters]
        var SPECS = [
            { v: 2, sz: 25, dc: 34, ec: 10, align: [6, 18] },
            { v: 3, sz: 29, dc: 55, ec: 15, align: [6, 22] },
            { v: 4, sz: 33, dc: 80, ec: 20, align: [6, 26] },
            { v: 5, sz: 37, dc: 108, ec: 26, align: [6, 30] }
        ];

        function encode(text) {
            var raw = new TextEncoder().encode(String(text || ''));
            var spec = null;
            for (var s = 0; s < SPECS.length; s++) {
                if (raw.length + 3 <= SPECS[s].dc) { spec = SPECS[s]; break; }
            }
            if (!spec) {
                raw = raw.slice(0, SPECS[SPECS.length - 1].dc - 3);
                spec = SPECS[SPECS.length - 1];
            }
            var bits = [];
            function pushBits(val, len) { for (var b = len - 1; b >= 0; b--) bits.push((val >>> b) & 1); }
            pushBits(4, 4); // Byte mode
            pushBits(raw.length, 8);
            for (var i = 0; i < raw.length; i++) pushBits(raw[i], 8);
            pushBits(0, Math.min(4, spec.dc * 8 - bits.length));
            while (bits.length % 8 !== 0) bits.push(0);
            var codewords = [];
            for (var bi = 0; bi < bits.length; bi += 8) {
                var by = 0; for (var k = 0; k < 8; k++) by = (by << 1) | bits[bi + k];
                codewords.push(by);
            }
            var pads = [0xEC, 0x11], pi = 0;
            while (codewords.length < spec.dc) codewords.push(pads[(pi++) & 1]);
            var ec = rsEncode(codewords, spec.ec);
            var all = codewords.concat(ec);

            var N = spec.sz;
            var mat = Array.from({ length: N }, function () { return new Int8Array(N).fill(-1); });
            var res = Array.from({ length: N }, function () { return new Uint8Array(N); });

            function setMod(r, c, v, isFunc) {
                if (r < 0 || c < 0 || r >= N || c >= N) return;
                mat[r][c] = v ? 1 : 0;
                if (isFunc) res[r][c] = 1;
            }
            function placeFinder(r0, c0) {
                for (var dr = -1; dr <= 7; dr++) {
                    for (var dc = -1; dc <= 7; dc++) {
                        var on = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
                            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
                        setMod(r0 + dr, c0 + dc, on, true);
                    }
                }
            }
            placeFinder(0, 0); placeFinder(0, N - 7); placeFinder(N - 7, 0);

            // Alignment pattern (single inner center for v2..5)
            var ac = spec.align[1];
            for (var ar = -2; ar <= 2; ar++) {
                for (var acl = -2; acl <= 2; acl++) {
                    setMod(ac + ar, ac + acl, Math.max(Math.abs(ar), Math.abs(acl)) !== 1, true);
                }
            }
            for (var t = 8; t < N - 8; t++) {
                setMod(6, t, (t & 1) === 0, true);
                setMod(t, 6, (t & 1) === 0, true);
            }
            setMod(N - 8, 8, 1, true); // dark module

            // Reserve format info (ECC L = 01, Mask 0 = 000 -> format bits 111011111000100)
            var fmt = 0x77C4;
            for (var f = 0; f < 15; f++) {
                var bit = (fmt >>> f) & 1;
                if (f < 6) setMod(f, 8, bit, true);
                else if (f < 8) setMod(f + 1, 8, bit, true);
                else setMod(N - 15 + f, 8, bit, true);

                if (f < 8) setMod(8, N - 1 - f, bit, true);
                else if (f < 9) setMod(8, 15 - f, bit, true);
                else setMod(8, 14 - f, bit, true);
            }

            // Place data bits with mask 0 ((r + c) % 2 === 0)
            var bitIdx = 0;
            for (var col = N - 1; col >= 1; col -= 2) {
                if (col === 6) col = 5;
                var up = (((N - 1 - col) >> 1) & 1) === 0;
                for (var rowStep = 0; rowStep < N; rowStep++) {
                    var row = up ? (N - 1 - rowStep) : rowStep;
                    for (var dc2 = 0; dc2 < 2; dc2++) {
                        var cc = col - dc2;
                        if (res[row][cc]) continue;
                        var bVal = 0;
                        if (bitIdx < all.length * 8) {
                            bVal = (all[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
                        }
                        bitIdx++;
                        if (((row + cc) & 1) === 0) bVal ^= 1;
                        mat[row][cc] = bVal;
                    }
                }
            }
            return mat;
        }

        function drawOnCanvas(canvas, text, fg, bg) {
            var mat = encode(text);
            var N = mat.length;
            var quiet = 3;
            var total = N + quiet * 2;
            var scale = Math.max(3, Math.floor(canvas.width / total));
            var sz = total * scale;
            canvas.width = sz; canvas.height = sz;
            var g = canvas.getContext('2d');
            g.fillStyle = bg || '#FFFFFF';
            g.fillRect(0, 0, sz, sz);
            g.fillStyle = fg || '#050811';
            for (var r = 0; r < N; r++) {
                for (var c = 0; c < N; c++) {
                    if (mat[r][c] === 1) g.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
                }
            }
            return sz;
        }

        return { encode: encode, drawOnCanvas: drawOnCanvas };
    })();

    /* ═══════════════════════════════════════════════════════════════════════════
       TOOL 1 · RAYOS X FORENSES DE METADATOS E INTEGRIDAD (PDF X-RAY)
       ═══════════════════════════════════════════════════════════════════════════ */
    function parsePdfBinaryForensics(u8) {
        var latin = '';
        // Leer en bloques para no desbordar pila en PDFs grandes (hasta 3 MB de estructura textual)
        var maxScan = Math.min(u8.length, 3 * 1024 * 1024);
        var chunks = [];
        for (var off = 0; off < maxScan; off += 32768) {
            chunks.push(String.fromCharCode.apply(null, u8.subarray(off, Math.min(maxScan, off + 32768))));
        }
        latin = chunks.join('');

        var verM = /%PDF-(\d+\.\d+)/.exec(latin.slice(0, 1024));
        var eofMatches = latin.match(/%%EOF/g) || [];
        var hasEncrypt = /\/Encrypt\b/.test(latin);
        var hasJs = /\/JavaScript\b|\/JS\s*\(|\/JS\s*</.test(latin);
        var hasOpenAction = /\/OpenAction\b|\/AA\b|\/Launch\b/.test(latin);
        var hasEmbedded = /\/EmbeddedFile\b/.test(latin);
        var hasXmp = /<x:xmpmeta\b/.test(latin);
        var annotsCount = (latin.match(/\/Subtype\s*\/(Text|Link|Widget|Highlight|Stamp|FreeText)/g) || []).length;

        function extractField(name) {
            var re = new RegExp('\\/' + name + '\\s*\\(([^)]{1,240})\\)');
            var m = re.exec(latin);
            if (m) return m[1].replace(/\\([()\\])/g, '$1').trim();
            var reHex = new RegExp('\\/' + name + '\\s*<([0-9A-Fa-f]{4,400})>');
            var mh = reHex.exec(latin);
            if (mh) {
                var hx = mh[1];
                if (hx.toUpperCase().indexOf('FEFF') === 0) {
                    var s = '';
                    for (var i = 4; i + 3 < hx.length; i += 4) s += String.fromCharCode(parseInt(hx.slice(i, i + 4), 16));
                    return s.trim();
                }
            }
            return '';
        }

        var uris = [];
        var uriRe = /\/URI\s*\(([^)]{3,220})\)/g, um;
        while ((um = uriRe.exec(latin)) && uris.length < 15) {
            if (uris.indexOf(um[1]) < 0) uris.push(um[1]);
        }

        var fonts = [];
        var fRe = /\/BaseFont\s*\/([A-Za-z0-9_+.-]{2,60})/g, fm;
        while ((fm = fRe.exec(latin)) && fonts.length < 18) {
            var fn = fm[1].replace(/^[A-Z]{6}\+/, '');
            if (fonts.indexOf(fn) < 0) fonts.push(fn);
        }

        return {
            sizeBytes: u8.length,
            pdfVersion: verM ? verM[1] : 'Desconocida',
            revisions: eofMatches.length,
            hasEncrypt: hasEncrypt,
            hasJs: hasJs,
            hasOpenAction: hasOpenAction,
            hasEmbedded: hasEmbedded,
            hasXmp: hasXmp,
            annotsCount: annotsCount,
            title: extractField('Title'),
            author: extractField('Author'),
            creator: extractField('Creator'),
            producer: extractField('Producer'),
            subject: extractField('Subject'),
            creationDate: extractField('CreationDate'),
            modDate: extractField('ModDate'),
            uris: uris,
            fonts: fonts
        };
    }

    function parseJpegExif(u8) {
        var out = { hasExif: false, hasGps: false, tags: {} };
        if (u8.length < 12 || u8[0] !== 0xFF || u8[1] !== 0xD8) return out;
        var pos = 2;
        while (pos + 4 < u8.length) {
            if (u8[pos] !== 0xFF) break;
            var marker = u8[pos + 1];
            var len = (u8[pos + 2] << 8) | u8[pos + 3];
            if (marker === 0xE1 && pos + 10 < u8.length) {
                var hdr = String.fromCharCode(u8[pos + 4], u8[pos + 5], u8[pos + 6], u8[pos + 7]);
                if (hdr === 'Exif') {
                    out.hasExif = true;
                    var tiff = pos + 10;
                    var le = (u8[tiff] === 0x49 && u8[tiff + 1] === 0x49);
                    function u16(o) { return le ? (u8[o] | (u8[o + 1] << 8)) : ((u8[o] << 8) | u8[o + 1]); }
                    function u32(o) { return le ? ((u8[o] | (u8[o + 1] << 8) | (u8[o + 2] << 16) | (u8[o + 3] << 24)) >>> 0) : (((u8[o] << 24) | (u8[o + 1] << 16) | (u8[o + 2] << 8) | u8[o + 3]) >>> 0); }
                    var ifd0 = tiff + u32(tiff + 4);
                    if (ifd0 + 2 < u8.length) {
                        var cnt = u16(ifd0);
                        var TAG_NAMES = { 0x010F: 'Fabricante', 0x0110: 'Modelo cámara', 0x0131: 'Software', 0x0132: 'Fecha/Hora', 0x013B: 'Autor' };
                        for (var i = 0; i < cnt && ifd0 + 2 + (i + 1) * 12 <= u8.length; i++) {
                            var eOff = ifd0 + 2 + i * 12;
                            var tag = u16(eOff), type = u16(eOff + 2), count = u32(eOff + 4);
                            if (tag === 0x8825) out.hasGps = true;
                            if (TAG_NAMES[tag] && type === 2 && count > 1 && count < 200) {
                                var valOff = count <= 4 ? (eOff + 8) : (tiff + u32(eOff + 8));
                                if (valOff + count <= u8.length) {
                                    var str = '';
                                    for (var c = 0; c < count - 1; c++) if (u8[valOff + c]) str += String.fromCharCode(u8[valOff + c]);
                                    if (str.trim()) out.tags[TAG_NAMES[tag]] = str.trim();
                                }
                            }
                        }
                    }
                    break;
                }
            }
            if (len < 2) break;
            pos += 2 + len;
        }
        return out;
    }

    function renderXrayTool() {
        var hasDoc = api().getPageCount && api().getPageCount() > 0;
        bodyEl.innerHTML =
            '<div class="fx-panel">' +
                '<div class="fx-hero-card">' +
                    '<div class="fx-hero-title">🕵️‍♂️ Rayos X Forenses de Metadatos e Integridad</div>' +
                    '<p class="fx-hero-sub">Inspecciona el archivo binario real para descubrir revisiones ocultas (<code>%%EOF</code>), software original, enlaces escondidos, scripts, texto microscópico y metadatos EXIF/GPS.</p>' +
                    '<div class="fx-btn-row">' +
                        (hasDoc ? '<button type="button" class="fx-btn primary" id="fxXrayCurBtn">⚡ Auditar documento abierto</button>' : '') +
                        '<label class="fx-btn secondary">📂 Adjuntar PDF / Foto<input type="file" id="fxXrayFile" accept="application/pdf,image/jpeg,image/png,image/webp" class="fx-file-input"></label>' +
                    '</div>' +
                '</div>' +
                '<div id="fxXrayOut" class="fx-result-area"></div>' +
            '</div>';

        var outEl = document.getElementById('fxXrayOut');

        function renderReport(name, u8, isPdf) {
            var preMeta = isPdf ? parsePdfBinaryForensics(u8) : null;
            var preExif = !isPdf ? parseJpegExif(u8) : null;
            var scanLogs = isPdf ? [
                '[01] LEYENDO FLUJO BINARIO: ' + name + ' (' + (u8.length / 1024).toFixed(1) + ' KB)',
                '[02] CABECERA DETECTADA: %PDF-' + preMeta.pdfVersion + ' · BLOQUES %%EOF: ' + preMeta.revisions,
                '[03] AUDITANDO /JavaScript · /OpenAction · /URI (' + preMeta.uris.length + ') · /BaseFont (' + preMeta.fonts.length + ')',
                '[04] ESCANEANDO XMP Y TEXTO MICROSCÓPICO (< 2.6pt)...',
                '[05] ✓ VEREDICTO RAYOS X LISTO · CALCULANDO SHA-256'
            ] : [
                '[01] LEYENDO SEGMENTOS BINARIOS JPEG/PNG: ' + name + ' (' + (u8.length / 1024).toFixed(1) + ' KB)',
                '[02] BUSCANDO MARCADOR APP1 EXIF/IFD0 · GPS=' + (preExif.hasGps ? 'DETECTADO' : 'AUSENTE'),
                '[03] VERIFICANDO ETIQUETAS DE CÁMARA, SOFTWARE Y FECHAS...',
                '[04] ✓ VEREDICTO EXIF LISTO · CALCULANDO SHA-256'
            ];
            var badges = isPdf
                ? ['%PDF-' + preMeta.pdfVersion, '%%EOF×' + preMeta.revisions, 'FONTS:' + preMeta.fonts.length, 'URIS:' + preMeta.uris.length]
                : ['EXIF:' + (preExif.hasExif ? 'ON' : 'NO'), 'GPS:' + (preExif.hasGps ? 'YES' : 'NO')];

            Promise.all([
                sha256Bytes(u8),
                runHackerScan(outEl, { title: 'RAYOS X // MICRO-ANÁLISIS BINARIO', hexBytes: u8, hexBadges: badges, logs: scanLogs })
            ]).then(function (pair) {
                var sha = pair[0];
                if (!isPdf) {
                    var ex = preExif;
                    var rows = Object.keys(ex.tags).map(function (k) {
                        return '<div class="fx-kv"><span>' + esc(k) + '</span><strong>' + esc(ex.tags[k]) + '</strong></div>';
                    }).join('') || '<div class="fx-empty-note">Sin etiquetas EXIF de texto visibles (imagen limpia o PNG).</div>';
                    outEl.innerHTML =
                        '<div class="fx-card">' +
                            '<div class="fx-card-head"><strong>📷 Escaneo EXIF · ' + esc(name) + '</strong><span class="fx-pill ' + (ex.hasGps ? 'danger' : (ex.hasExif ? 'warn' : 'ok')) + '">' + (ex.hasGps ? '⚠️ GPS DETECTADO' : (ex.hasExif ? 'EXIF Presente' : 'Limpio')) + '</span></div>' +
                            '<div class="fx-kv"><span>Tamaño binario</span><strong>' + (u8.length / 1024).toFixed(1) + ' KB</strong></div>' +
                            '<div class="fx-kv"><span>SHA-256</span><strong class="fx-mono">' + sha.slice(0, 24) + '…</strong></div>' +
                            rows +
                        '</div>';
                    return;
                }

                var f = preMeta;
                var alerts = [];
                if (f.revisions > 1) alerts.push('⚠️ ' + f.revisions + ' bloques %%EOF detectados: el PDF sufrió ediciones incrementales después de crearse.');
                if (f.hasJs || f.hasOpenAction) alerts.push('🚨 Scripts / acciones automáticas detectadas (/JavaScript o /OpenAction).');
                if (f.hasEmbedded) alerts.push('📎 Contiene archivos adjuntos ocultos (/EmbeddedFile).');
                if (f.creationDate && f.modDate && f.creationDate !== f.modDate) alerts.push('🕒 Fecha de modificación distinta a la de creación.');
                if (f.hasEncrypt) alerts.push('🔐 Estructura PDF cifrada (/Encrypt).');

                var alertHtml = alerts.length
                    ? '<div class="fx-alert-box warn">' + alerts.map(function (a) { return '<div>' + esc(a) + '</div>'; }).join('') + '</div>'
                    : '<div class="fx-alert-box ok">✅ Estructura PDF limpia: 1 sola revisión, sin scripts activos ni adjuntos sospechosos.</div>';

                var ghostBtn = hasDoc
                    ? '<button type="button" class="fx-btn accent full" id="fxGhostSanitizeBtn">👻 Modo Fantasma · Sanitizar y Exportar PDF Limpio</button>'
                    : '';

                outEl.innerHTML =
                    alertHtml +
                    '<div class="fx-card">' +
                        '<div class="fx-card-head"><strong>📄 Expediente Binario · ' + esc(name) + '</strong><span class="fx-pill cyan">PDF ' + esc(f.pdfVersion) + '</span></div>' +
                        '<div class="fx-kv"><span>Tamaño real</span><strong>' + (f.sizeBytes / 1024).toFixed(1) + ' KB</strong></div>' +
                        '<div class="fx-kv"><span>Revisiones (%%EOF)</span><strong class="' + (f.revisions > 1 ? 'fx-txt-warn' : 'fx-txt-ok') + '">' + f.revisions + '</strong></div>' +
                        '<div class="fx-kv"><span>Huella SHA-256</span><strong class="fx-mono">' + sha.slice(0, 28) + '…</strong></div>' +
                        '<div class="fx-kv"><span>Creador / App</span><strong>' + esc(f.creator || '—') + '</strong></div>' +
                        '<div class="fx-kv"><span>Productor PDF</span><strong>' + esc(f.producer || '—') + '</strong></div>' +
                        '<div class="fx-kv"><span>Autor declarado</span><strong>' + esc(f.author || '—') + '</strong></div>' +
                        '<div class="fx-kv"><span>Título</span><strong>' + esc(f.title || '—') + '</strong></div>' +
                        '<div class="fx-kv"><span>Creación / Modif.</span><strong>' + esc((f.creationDate || '—') + ' / ' + (f.modDate || '—')) + '</strong></div>' +
                        '<div class="fx-kv"><span>Paquete XMP / Anotaciones</span><strong>' + (f.hasXmp ? 'XMP Presente' : 'Sin XMP') + ' · ' + f.annotsCount + ' annots</strong></div>' +
                    '</div>' +
                    (f.fonts.length ? '<div class="fx-card"><div class="fx-card-head"><strong>🔤 Fuentes incrustadas (' + f.fonts.length + ')</strong></div><div class="fx-chips">' + f.fonts.map(function (fn) { return '<span class="fx-chip-tag">' + esc(fn) + '</span>'; }).join('') + '</div></div>' : '') +
                    (f.uris.length ? '<div class="fx-card"><div class="fx-card-head"><strong>🔗 Enlaces ocultos / URIs (' + f.uris.length + ')</strong></div><div class="fx-list">' + f.uris.map(function (u) { return '<div class="fx-mono-row">' + esc(u) + '</div>'; }).join('') + '</div></div>' : '') +
                    '<div id="fxInvisibleTxtBox"></div>' +
                    ghostBtn;

                // Detectar texto microscópico (< 2.5pt) usando PDF.js (solo si <= 25 MB para cuidar RAM)
                if (u8.length <= 25 * 1024 * 1024) {
                    ensurePdfJsReady().then(function () {
                        return pdfjsLib.getDocument({ data: u8.slice() }).promise;
                    }).then(function (doc) {
                        var checkN = Math.min(doc.numPages, 6);
                        var tinyFound = [];
                        var chain = Promise.resolve();
                        for (var pIdx = 1; pIdx <= checkN; pIdx++) {
                            (function (pn) {
                                chain = chain.then(function () {
                                    return doc.getPage(pn).then(function (pg) {
                                        return pg.getTextContent().then(function (tc) {
                                            tc.items.forEach(function (it) {
                                                var sz = Math.hypot(it.transform[0], it.transform[1]);
                                                if (it.str && it.str.trim() && sz > 0 && sz < 2.6 && tinyFound.length < 10) {
                                                    tinyFound.push('Pág. ' + pn + ' (' + sz.toFixed(1) + 'pt): "' + it.str.trim().slice(0, 48) + '"');
                                                }
                                            });
                                        });
                                    });
                                });
                            })(pIdx);
                        }
                        chain.then(function () {
                            try { doc.destroy(); } catch (e) {}
                            var box = document.getElementById('fxInvisibleTxtBox');
                            if (!box) return;
                            if (tinyFound.length) {
                                box.innerHTML = '<div class="fx-alert-box warn"><strong>👁️ Texto microscópico/oculto detectado:</strong>' + tinyFound.map(function (t) { return '<div>' + esc(t) + '</div>'; }).join('') + '</div>';
                            } else {
                                box.innerHTML = '<div class="fx-alert-box ok">👁️ Escaneo de texto oculto (primeras ' + checkN + ' págs.): 0 cadenas microscópicas sospechosas.</div>';
                            }
                        }).catch(function () { try { doc.destroy(); } catch (e) {} });
                    }).catch(function () {});
                }

                var gBtn = document.getElementById('fxGhostSanitizeBtn');
                if (gBtn) {
                    gBtn.addEventListener('click', function () {
                        vib(18);
                        if (!api().exportSanitizedPdf) { toast('Función de sanitización no disponible', 'error'); return; }
                        api().exportSanitizedPdf();
                    });
                }
            });
        }

        function analyzeCurrent() {
            var src = { kind: 'workspace', name: (api().getFilename ? api().getFilename() : 'Documento') + '.pdf' };
            promptPdfPageScope(src, { toolTitle: 'Rayos X Forenses' }).then(function (scope) {
                if (!scope || scope.cancelled) return;
                outEl.innerHTML = '<div class="fx-loading">⏳ Extrayendo estructura binaria (' + esc(scope.labelTag) + ')...</div>';
                return buildSubsetPdfBytes(src, scope, true).then(function (b) {
                    var label = src.name + (scope.mode === 'individual' ? (' · ' + scope.labelTag) : '');
                    renderReport(label, b, true);
                });
            }).catch(function (e) {
                outEl.innerHTML = '<div class="fx-alert-box warn">' + esc((e && e.message) || 'Error al analizar') + '</div>';
            });
        }

        var curBtn = document.getElementById('fxXrayCurBtn');
        if (curBtn) curBtn.addEventListener('click', function () { vib(14); analyzeCurrent(); });
        var fileIn = document.getElementById('fxXrayFile');
        if (fileIn) {
            fileIn.addEventListener('change', function () {
                var f = fileIn.files && fileIn.files[0];
                if (!f) return;
                outEl.innerHTML = '<div class="fx-loading">⏳ Leyendo archivo ' + esc(f.name) + '...</div>';
                readFileAsArrayBuffer(f).then(function (ab) {
                    var u8 = new Uint8Array(ab);
                    var isPdf = /\.pdf$/i.test(f.name || '') || f.type === 'application/pdf' || hasPdfMagic(u8);
                    if (!isPdf) {
                        renderReport(f.name || 'imagen.jpg', u8, false);
                        return;
                    }
                    var src = { kind: 'file', bytes: u8, name: f.name || 'archivo.pdf' };
                    return promptPdfPageScope(src, { toolTitle: 'Rayos X Forenses' }).then(function (scope) {
                        if (!scope || scope.cancelled) { outEl.innerHTML = ''; return; }
                        outEl.innerHTML = '<div class="fx-loading">⏳ Preparando ' + esc(scope.labelTag) + '...</div>';
                        return buildSubsetPdfBytes(src, scope, false).then(function (subBytes) {
                            var label = src.name + (scope.mode === 'individual' ? (' · ' + scope.labelTag) : '');
                            renderReport(label, subBytes, true);
                        });
                    });
                }).catch(function (e) {
                    outEl.innerHTML = '<div class="fx-alert-box warn">❌ ' + esc((e && e.message) || 'No se pudo analizar el archivo') + '</div>';
                    toast((e && e.message) || 'Error al abrir archivo', 'error');
                }).finally(function () {
                    try { fileIn.value = ''; } catch (e) {}
                });
            });
        }
        if (hasDoc) {
            outEl.innerHTML = '<div class="fx-alert-box info">📄 Toca <strong>⚡ Auditar documento abierto</strong> o adjunta un PDF para elegir si auditar <strong>todo el PDF completo</strong> o <strong>páginas individuales</strong>.</div>';
        }
    }

    /* ═══════════════════════════════════════════════════════════════════════════
       TOOL 2 · BÓVEDA CRIPTOGRÁFICA AES-256-GCM (ENCRIPTADOR / DESENCRIPTADOR)
       Formato binario .epdf: "EENV1" (5B) + metaLen (4B) + metaJSON + salt(16B) + iv(12B) + ciphertext
       ═══════════════════════════════════════════════════════════════════════════ */
    function deriveAesKey(password, salt) {
        var enc = new TextEncoder();
        return window.crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
            .then(function (baseKey) {
                return window.crypto.subtle.deriveKey(
                    { name: 'PBKDF2', salt: salt, iterations: 150000, hash: 'SHA-256' },
                    baseKey,
                    { name: 'AES-GCM', length: 256 },
                    false,
                    ['encrypt', 'decrypt']
                );
            });
    }

    function encryptVaultBytes(pdfBytes, password, filename, expiresAtMs) {
        if (!window.crypto || !window.crypto.subtle) return Promise.reject(new Error('Web Crypto no disponible en este entorno'));
        var salt = window.crypto.getRandomValues(new Uint8Array(16));
        var iv = window.crypto.getRandomValues(new Uint8Array(12));
        var meta = new TextEncoder().encode(JSON.stringify({
            v: 1,
            name: filename || 'Documento.pdf',
            createdAt: Date.now(),
            expiresAt: expiresAtMs || 0
        }));
        return deriveAesKey(password, salt).then(function (key) {
            return window.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: meta }, key, pdfBytes);
        }).then(function (cipherBuf) {
            var cipher = new Uint8Array(cipherBuf);
            var out = new Uint8Array(5 + 4 + meta.length + 16 + 12 + cipher.length);
            out.set([0x45, 0x45, 0x4E, 0x56, 0x31], 0); // "EENV1"
            new DataView(out.buffer).setUint32(5, meta.length, false);
            var off = 9;
            out.set(meta, off); off += meta.length;
            out.set(salt, off); off += 16;
            out.set(iv, off); off += 12;
            out.set(cipher, off);
            return out;
        });
    }

    function decryptVaultBytes(epdfBytes, password) {
        if (!window.crypto || !window.crypto.subtle) return Promise.reject(new Error('Web Crypto no disponible'));
        if (epdfBytes.length < 45 ||
            epdfBytes[0] !== 0x45 || epdfBytes[1] !== 0x45 || epdfBytes[2] !== 0x4E || epdfBytes[3] !== 0x56 || epdfBytes[4] !== 0x31) {
            return Promise.reject(new Error('No es un archivo válido de Bóveda EEnigma (.epdf)'));
        }
        var metaLen = new DataView(epdfBytes.buffer, epdfBytes.byteOffset, epdfBytes.byteLength).getUint32(5, false);
        if (metaLen === 0 || metaLen > 65536 || 9 + metaLen + 28 >= epdfBytes.length) {
            return Promise.reject(new Error('Archivo .epdf dañado o cabecera inválida'));
        }
        var metaBytes = epdfBytes.subarray(9, 9 + metaLen);
        var off = 9 + metaLen;
        var salt = epdfBytes.subarray(off, off + 16); off += 16;
        var iv = epdfBytes.subarray(off, off + 12); off += 12;
        var cipher = epdfBytes.subarray(off);
        // Autenticar primero con AES-256-GCM (AAD = metaBytes) antes de confiar/parsear metadatos
        return deriveAesKey(password, salt).then(function (key) {
            return window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv, additionalData: metaBytes }, key, cipher);
        }).catch(function () {
            throw new Error('Contraseña incorrecta o archivo manipulado (verificación AES-256-GCM rechazada).');
        }).then(function (plainBuf) {
            var meta;
            try {
                meta = JSON.parse(new TextDecoder().decode(metaBytes));
                if (!meta || typeof meta !== 'object') throw new Error('bad meta');
            } catch (e) {
                throw new Error('Metadatos de la bóveda .epdf corruptos.');
            }
            if (meta.expiresAt && isFinite(Number(meta.expiresAt)) && Date.now() > Number(meta.expiresAt)) {
                throw new Error('⏳ Este documento blindado expiró el ' + new Date(Number(meta.expiresAt)).toLocaleString('es-MX') + ' (autodestrucción lógica activa).');
            }
            return { bytes: new Uint8Array(plainBuf), meta: meta };
        });
    }

    function renderVaultTool() {
        var hasDoc = api().getPageCount && api().getPageCount() > 0;
        bodyEl.innerHTML =
            '<div class="fx-panel">' +
                '<div class="fx-tabs">' +
                    '<button type="button" class="fx-tab active" data-vtab="enc">🔐 Encriptar (AES-256)</button>' +
                    '<button type="button" class="fx-tab" data-vtab="dec">🔓 Desencriptar (.epdf / PDF)</button>' +
                '</div>' +
                '<div id="fxVaultEnc" class="fx-card">' +
                    '<div class="fx-card-head"><strong>🛡️ Blindar PDF con AES-256-GCM + PBKDF2</strong></div>' +
                    '<p class="fx-hero-sub">Cifrado militar real 100% local (150,000 iteraciones SHA-256). Genera una bóveda <code>.epdf</code> inmune a manipulación, con caducidad opcional.</p>' +
                    '<div class="fx-field"><label>Origen del PDF</label>' +
                        '<div class="fx-btn-row">' +
                            (hasDoc ? '<button type="button" class="fx-chip-btn active" id="fxEncUseCur">📄 Documento abierto</button>' : '') +
                            '<label class="fx-chip-btn">📂 Elegir archivo PDF<input type="file" id="fxEncFile" accept="application/pdf" class="fx-file-input"></label>' +
                        '</div>' +
                        '<div class="fx-small-note" id="fxEncFileLbl">' + (hasDoc ? ('Usando: ' + esc(api().getFilename ? api().getFilename() : 'Documento actual')) : 'Selecciona un archivo PDF') + '</div>' +
                    '</div>' +
                    '<div class="fx-field"><label for="fxEncPass">Contraseña maestra</label><input type="password" id="fxEncPass" class="fx-input" placeholder="Mínimo 6 caracteres..."></div>' +
                    '<div class="fx-field"><label for="fxEncPass2">Confirmar contraseña</label><input type="password" id="fxEncPass2" class="fx-input" placeholder="Repite tu contraseña..."></div>' +
                    '<div class="fx-field"><label for="fxEncExp">Fecha límite de lectura (opcional · autodestrucción)</label><input type="datetime-local" id="fxEncExp" class="fx-input"></div>' +
                    '<button type="button" class="fx-btn primary full" id="fxDoEncryptBtn">🔐 Cifrar y Guardar Bóveda .epdf</button>' +
                    '<div id="fxEncStatus" class="fx-result-area"></div>' +
                '</div>' +
                '<div id="fxVaultDec" class="fx-card" style="display:none;">' +
                    '<div class="fx-card-head"><strong>🔓 Desencriptar Bóveda .epdf o PDF con Contraseña</strong></div>' +
                    '<p class="fx-hero-sub">Abre bóvedas <code>.epdf</code> cifradas en EEnigmaPDF o desbloquea un <code>.pdf</code> protegido con clave (conociendo su contraseña) para editarlo libremente.</p>' +
                    '<div class="fx-field"><label class="fx-btn secondary full">📂 Seleccionar archivo .epdf o .pdf<input type="file" id="fxDecFile" accept="*/*" class="fx-file-input"></label>' +
                        '<div class="fx-small-note" id="fxDecFileLbl">Ningún archivo elegido</div></div>' +
                    '<div class="fx-field"><label for="fxDecPass">Contraseña del documento</label><input type="password" id="fxDecPass" class="fx-input" placeholder="Ingresa la clave para descifrar..."></div>' +
                    '<div class="fx-btn-row">' +
                        '<button type="button" class="fx-btn primary" id="fxDoDecryptOpenBtn">📂 Descifrar y Abrir aquí</button>' +
                        '<button type="button" class="fx-btn secondary" id="fxDoDecryptSaveBtn">💾 Descifrar y Guardar PDF</button>' +
                    '</div>' +
                    '<div id="fxDecStatus" class="fx-result-area"></div>' +
                '</div>' +
            '</div>';

        var encCustomFile = null;
        var encSelectedSource = null;
        var encSelectedScope = null;
        var decCustomFile = null;

        bodyEl.querySelectorAll('[data-vtab]').forEach(function (t) {
            t.addEventListener('click', function () {
                bodyEl.querySelectorAll('[data-vtab]').forEach(function (b) { b.classList.remove('active'); });
                t.classList.add('active');
                var w = t.getAttribute('data-vtab');
                document.getElementById('fxVaultEnc').style.display = w === 'enc' ? 'block' : 'none';
                document.getElementById('fxVaultDec').style.display = w === 'dec' ? 'block' : 'none';
            });
        });

        var useCurBtn = document.getElementById('fxEncUseCur');
        if (useCurBtn) {
            useCurBtn.addEventListener('click', function () {
                var src = { kind: 'workspace', name: (api().getFilename ? api().getFilename() : 'Documento') + '.pdf' };
                promptPdfPageScope(src, { toolTitle: 'Bóveda AES-256' }).then(function (scope) {
                    if (!scope || scope.cancelled) return;
                    encCustomFile = null;
                    encSelectedSource = src;
                    encSelectedScope = scope;
                    document.getElementById('fxEncFileLbl').textContent = 'Usando: ' + src.name + ' · ' + scope.labelTag;
                }).catch(function (e) { toast((e && e.message) || 'Error', 'error'); });
            });
        }
        var encFileIn = document.getElementById('fxEncFile');
        if (encFileIn) {
            encFileIn.addEventListener('change', function () {
                var f = encFileIn.files && encFileIn.files[0] ? encFileIn.files[0] : null;
                if (!f) return;
                readFileAsArrayBuffer(f).then(function (ab) {
                    var u8 = new Uint8Array(ab);
                    var src = { kind: 'file', bytes: u8, name: f.name || 'Documento.pdf' };
                    return promptPdfPageScope(src, { toolTitle: 'Bóveda AES-256' }).then(function (scope) {
                        if (!scope || scope.cancelled) return;
                        encCustomFile = f;
                        encSelectedSource = src;
                        encSelectedScope = scope;
                        document.getElementById('fxEncFileLbl').textContent = 'Archivo: ' + f.name + ' · ' + scope.labelTag;
                    });
                }).catch(function (e) {
                    toast((e && e.message) || 'No se pudo cargar el PDF', 'error');
                }).finally(function () {
                    try { encFileIn.value = ''; } catch (e) {}
                });
            });
        }
        var decFileIn = document.getElementById('fxDecFile');
        if (decFileIn) {
            decFileIn.addEventListener('change', function () {
                decCustomFile = decFileIn.files && decFileIn.files[0] ? decFileIn.files[0] : null;
                if (decCustomFile) document.getElementById('fxDecFileLbl').textContent = 'Archivo: ' + decCustomFile.name + ' (' + (decCustomFile.size / 1024).toFixed(1) + ' KB)';
            });
        }

        document.getElementById('fxDoEncryptBtn').addEventListener('click', function () {
            var p1 = document.getElementById('fxEncPass').value || '';
            var p2 = document.getElementById('fxEncPass2').value || '';
            var st = document.getElementById('fxEncStatus');
            if (p1.length < 6) { toast('La contraseña debe tener al menos 6 caracteres', 'error'); return; }
            if (p1 !== p2) { toast('Las contraseñas no coinciden', 'error'); return; }
            var expStr = document.getElementById('fxEncExp').value;
            var expMs = expStr ? new Date(expStr).getTime() : 0;

            var prepP = (encSelectedSource && encSelectedScope)
                ? Promise.resolve({ source: encSelectedSource, scope: encSelectedScope })
                : (hasDoc
                    ? (function () {
                        var wsSrc = { kind: 'workspace', name: (api().getFilename ? api().getFilename() : 'Documento') + '.pdf' };
                        return promptPdfPageScope(wsSrc, { toolTitle: 'Bóveda AES-256' }).then(function (sc) {
                            if (!sc || sc.cancelled) return null;
                            encSelectedSource = wsSrc;
                            encSelectedScope = sc;
                            document.getElementById('fxEncFileLbl').textContent = 'Usando: ' + wsSrc.name + ' · ' + sc.labelTag;
                            return { source: wsSrc, scope: sc };
                        });
                    })()
                    : Promise.reject(new Error('Selecciona un PDF primero')));

            prepP.then(function (chosen) {
                if (!chosen) return;
                st.innerHTML = '<div class="fx-loading">🔐 Preparando ' + esc(chosen.scope.labelTag) + ' y cifrando AES-256-GCM...</div>';
                return buildSubsetPdfBytes(chosen.source, chosen.scope, false).then(function (bytes) {
                    var src = { bytes: bytes, name: chosen.source.name };
                    return Promise.all([
                        encryptVaultBytes(src.bytes, p1, src.name, expMs),
                        runHackerScan(st, {
                            title: 'BÓVEDA AES-256-GCM // CIFRADO LOCAL',
                            hexBytes: src.bytes,
                            hexBadges: ['PBKDF2·150K', 'AES-256-GCM', chosen.scope.mode === 'all' ? 'FULL·PDF' : ('PAGS:' + chosen.scope.pageIndices.length)],
                            logs: [
                                '[01] ALCANCE SELECCIONADO: ' + chosen.scope.labelTag,
                                '[02] DERIVANDO CLAVE MAESTRA PBKDF2-SHA256 (150,000 RONDAS)...',
                                '[03] CIFRANDO BLOQUES BINARIOS (' + (src.bytes.length / 1024).toFixed(1) + ' KB) CON AES-256-GCM...',
                                '[04] SELLANDO CABECERA AUTENTICADA EENV1 + TAG INTEGRIDAD...',
                                '[05] ✓ BÓVEDA BLINDADA LISTA PARA GUARDAR'
                            ],
                            durationMs: 1150
                        })
                    ]).then(function (pair) {
                        var encBytes = pair[0];
                        var base = src.name.replace(/\.pdf$/i, '') + (chosen.scope.mode === 'individual' ? '_Seleccion' : '') + '_Blindado';
                        if (api().deliverBytes) api().deliverBytes(encBytes, base, 'epdf', 'application/octet-stream');
                        playFx('success'); vib(22);
                        st.innerHTML = '<div class="fx-alert-box ok">✅ Bóveda <strong>' + esc(base) + '.epdf</strong> cifrada (' + esc(chosen.scope.labelTag) + ' · ' + (encBytes.length / 1024).toFixed(1) + ' KB · AES-256-GCM)' + (expMs ? (' · Caduca: ' + new Date(expMs).toLocaleString('es-MX')) : '') + '</div>';
                    });
                });
            }).catch(function (err) {
                st.innerHTML = '<div class="fx-alert-box warn">❌ ' + esc(err.message || err) + '</div>';
            });
        });

        function handleDecrypt(openInApp) {
            var pass = document.getElementById('fxDecPass').value || '';
            var st = document.getElementById('fxDecStatus');
            if (!decCustomFile) { toast('Selecciona un archivo .epdf o .pdf', 'error'); return; }
            if (!pass) { toast('Ingresa la contraseña', 'error'); return; }
            st.innerHTML = '<div class="fx-loading">🔓 Descifrando documento 100% local...</div>';

            readFileAsArrayBuffer(decCustomFile).then(function (ab) {
                var u8 = new Uint8Array(ab);
                var isVault = u8.length > 8 && u8[0] === 0x45 && u8[1] === 0x45 && u8[2] === 0x4E && u8[3] === 0x56 && u8[4] === 0x31;
                return runHackerScan(st, {
                    title: isVault ? 'DESENCRIPTADOR EENV1 // AES-256-GCM' : 'DESBLOQUEO PDF // MOTOR LOCAL',
                    hexBytes: u8,
                    hexBadges: isVault ? ['MAGIC:EENV1', 'PBKDF2·150K', 'AUTH-TAG'] : ['%PDF', '/Encrypt', 'KEY.VERIFY'],
                    logs: isVault ? [
                        '[01] CABECERA EENV1 DETECTADA (' + (u8.length / 1024).toFixed(1) + ' KB)',
                        '[02] COMPROBANDO CADUCIDAD Y METADATOS AUTENTICADOS...',
                        '[03] DERIVANDO CLAVE PBKDF2-SHA256 Y VALIDANDO TAG GCM...',
                        '[04] ✓ DESCIFRANDO FLUJO PDF ORIGINAL...'
                    ] : [
                        '[01] ANALIZANDO DICCIONARIO /Encrypt DEL PDF (' + (u8.length / 1024).toFixed(1) + ' KB)',
                        '[02] VALIDANDO CONTRASEÑA EN MOTOR LOCAL PDF.JS...',
                        '[03] PREPARANDO RECONSTRUCCIÓN LIMPIA SIN RESTRICCIONES...'
                    ],
                    durationMs: 1050
                }).then(function () {
                    if (isVault) {
                        return decryptVaultBytes(u8, pass).then(function (res) {
                            var outName = (res.meta && res.meta.name ? res.meta.name : decCustomFile.name.replace(/\.epdf$/i, '.pdf'));
                            var srcDec = { kind: 'file', bytes: res.bytes, name: outName };
                            return promptPdfPageScope(srcDec, { toolTitle: 'Desencriptar Bóveda' }).then(function (sc) {
                                if (!sc || sc.cancelled) { st.innerHTML = ''; return; }
                                return buildSubsetPdfBytes(srcDec, sc, false).then(function (finalBytes) {
                                    if (openInApp && api().loadPdfBytesIntoApp) {
                                        close();
                                        return api().loadPdfBytesIntoApp(finalBytes, outName);
                                    }
                                    if (api().deliverBytes) api().deliverBytes(finalBytes, outName.replace(/\.pdf$/i, '') + '_Descifrado', 'pdf', 'application/pdf');
                                    playFx('success');
                                    st.innerHTML = '<div class="fx-alert-box ok">✅ Bóveda descifrada (' + esc(sc.labelTag) + ' · ' + (finalBytes.length / 1024).toFixed(1) + ' KB).</div>';
                                });
                            });
                        });
                    }
                    // PDF estándar con contraseña -> abrir con PDF.js usando la clave y elegir páginas
                    return ensurePdfJsReady().then(function () {
                        return pdfjsLib.getDocument({ data: u8, password: pass }).promise;
                    }).then(function (doc) {
                        return promptPdfPageScope({ kind: 'file', pdfDoc: doc, name: decCustomFile.name }, { toolTitle: 'Desbloquear PDF' }).then(function (sc) {
                            if (!sc || sc.cancelled) { try { doc.destroy(); } catch (e) {} st.innerHTML = ''; return; }
                            var chosenIndices = sc.pageIndices;
                            return api().ensurePdfLib().then(function () {
                                return PDFLib.PDFDocument.create();
                            }).then(function (outPdf) {
                                var pos = 0;
                                function step() {
                                    if (pos >= chosenIndices.length) return outPdf.save();
                                    var pNum = chosenIndices[pos] + 1;
                                    st.innerHTML = '<div class="fx-loading">🔓 Desbloqueando página ' + pNum + ' (' + (pos + 1) + '/' + chosenIndices.length + ')...</div>';
                                    return doc.getPage(pNum).then(function (pg) {
                                        var vp0 = pg.getViewport({ scale: 1 });
                                        var scScale = Math.min(1.65, 1600 / Math.max(1, vp0.width, vp0.height));
                                        var vp = pg.getViewport({ scale: scScale });
                                        var c = document.createElement('canvas');
                                        c.width = Math.max(1, Math.round(vp.width));
                                        c.height = Math.max(1, Math.round(vp.height));
                                        return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () {
                                            var jpg = dataUrlToBytes(c.toDataURL('image/jpeg', 0.90));
                                            disposeCanvas(c);
                                            return outPdf.embedJpg(jpg).then(function (im) {
                                                var p = outPdf.addPage([vp.width * 0.55, vp.height * 0.55]);
                                                p.drawImage(im, { x: 0, y: 0, width: p.getWidth(), height: p.getHeight() });
                                                pos++;
                                                return step();
                                            });
                                        }, function (rErr) {
                                            disposeCanvas(c);
                                            throw rErr;
                                        });
                                    });
                                }
                                return step().then(function (cleanBytes) {
                                    try { doc.destroy(); } catch (e) {}
                                    var cleanName = decCustomFile.name.replace(/\.pdf$/i, '') + '_Desbloqueado.pdf';
                                    if (openInApp && api().loadPdfBytesIntoApp) {
                                        close();
                                        return api().loadPdfBytesIntoApp(cleanBytes, cleanName);
                                    }
                                    if (api().deliverBytes) api().deliverBytes(cleanBytes, cleanName.replace(/\.pdf$/i, ''), 'pdf', 'application/pdf');
                                    playFx('success');
                                    st.innerHTML = '<div class="fx-alert-box ok">✅ PDF desbloqueado sin contraseña (' + esc(sc.labelTag) + ').</div>';
                                }, function (sErr) {
                                    try { doc.destroy(); } catch (e) {}
                                    throw sErr;
                                });
                            });
                        });
                    }).catch(function (err) {
                        throw new Error(err && err.name === 'PasswordException' ? 'Contraseña incorrecta para este PDF.' : (err && err.message ? err.message : 'No se pudo descifrar el PDF'));
                    });
                });
            }).catch(function (err) {
                playFx('error');
                st.innerHTML = '<div class="fx-alert-box warn">❌ ' + esc(err.message || err) + '</div>';
            });
        }

        document.getElementById('fxDoDecryptOpenBtn').addEventListener('click', function () { handleDecrypt(true); });
        document.getElementById('fxDoDecryptSaveBtn').addEventListener('click', function () { handleDecrypt(false); });
    }

    /* ═══════════════════════════════════════════════════════════════════════════
       TOOL 3 · ESTEGANOGRAFÍA Y LECTOR DE CÓDIGOS OCULTOS (ENIGMA INK)
       Payload LSB: "EINK1" (5B) + len (2B BE) + UTF-8 message + CRC32 (4B BE)
       ═══════════════════════════════════════════════════════════════════════════ */
    function encodeLsbIntoImageData(imgData, message) {
        var msgBytes = new TextEncoder().encode(String(message || ''));
        if (!msgBytes.length) throw new Error('Escribe un mensaje o firma oculta primero');
        if (msgBytes.length > 4096) throw new Error('Mensaje demasiado largo (máx. 4096 bytes)');
        var pkt = new Uint8Array(5 + 2 + msgBytes.length + 4);
        pkt.set([0x45, 0x49, 0x4E, 0x4B, 0x31], 0); // "EINK1"
        pkt[5] = (msgBytes.length >>> 8) & 0xFF;
        pkt[6] = msgBytes.length & 0xFF;
        pkt.set(msgBytes, 7);
        var cs = crc32(msgBytes);
        var co = 7 + msgBytes.length;
        pkt[co] = (cs >>> 24) & 0xFF; pkt[co + 1] = (cs >>> 16) & 0xFF;
        pkt[co + 2] = (cs >>> 8) & 0xFF; pkt[co + 3] = cs & 0xFF;

        var totalBits = pkt.length * 8;
        var d = imgData.data;
        var capBits = (d.length / 4) * 3;
        if (totalBits > capBits) throw new Error('Imagen muy pequeña para incrustar este mensaje');

        var bitIdx = 0;
        for (var i = 0; i < d.length && bitIdx < totalBits; i += 4) {
            for (var c = 0; c < 3 && bitIdx < totalBits; c++) {
                var b = (pkt[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
                d[i + c] = (d[i + c] & 0xFE) | b;
                bitIdx++;
            }
        }
        return pkt.length;
    }

    function decodeLsbFromImageData(imgData) {
        var d = imgData.data;
        function readBytes(startBit, count) {
            var out = new Uint8Array(count);
            for (var bi = 0; bi < count * 8; bi++) {
                var abs = startBit + bi;
                var px = Math.floor(abs / 3);
                var ch = abs % 3;
                var idx = px * 4 + ch;
                if (idx >= d.length) return null;
                var bit = d[idx] & 1;
                out[bi >>> 3] = (out[bi >>> 3] << 1) | bit;
            }
            return out;
        }
        var hdr = readBytes(0, 7);
        if (!hdr || hdr[0] !== 0x45 || hdr[1] !== 0x49 || hdr[2] !== 0x4E || hdr[3] !== 0x4B || hdr[4] !== 0x31) {
            return null;
        }
        var len = (hdr[5] << 8) | hdr[6];
        if (len === 0 || len > 4096) return null;
        var rest = readBytes(56, len + 4);
        if (!rest) return null;
        var payload = rest.subarray(0, len);
        var storedCrc = ((rest[len] << 24) | (rest[len + 1] << 16) | (rest[len + 2] << 8) | rest[len + 3]) >>> 0;
        var calcCrc = crc32(payload);
        return {
            text: new TextDecoder().decode(payload),
            crcOk: storedCrc === calcCrc,
            bytes: len
        };
    }

    function renderStegoTool() {
        var hasDoc = api().getPageCount && api().getPageCount() > 0;
        bodyEl.innerHTML =
            '<div class="fx-panel">' +
                '<div class="fx-tabs">' +
                    '<button type="button" class="fx-tab active" data-stab="read">🔎 Leer Códigos Ocultos</button>' +
                    '<button type="button" class="fx-tab" data-stab="write">🧬 Incrustar Sello Fantasma</button>' +
                '</div>' +
                '<div id="fxStegoRead" class="fx-card">' +
                    '<div class="fx-card-head"><strong>🧬 Escáner LSB + Detector de Micro-Puntos MIC</strong></div>' +
                    '<p class="fx-hero-sub">Decodifica mensajes invisibles <strong>Enigma Ink (LSB)</strong> y activa el filtro espectral de <strong>Blood WASM</strong> para revelar micro-puntos amarillos de impresora láser o planos de bits alterados.</p>' +
                    '<div class="fx-btn-row">' +
                        (hasDoc ? '<button type="button" class="fx-btn primary" id="fxStegoReadCur">📄 Analizar PDF abierto</button>' : '') +
                        '<label class="fx-btn secondary">📂 Adjuntar PDF / Imagen<input type="file" id="fxStegoReadFile" accept="application/pdf,image/png,image/jpeg,image/webp" class="fx-file-input"></label>' +
                    '</div>' +
                    '<div id="fxStegoPageStrip" class="fx-page-strip" style="display:none;"></div>' +
                    '<div class="fx-btn-row" style="margin-top:8px;">' +
                        '<button type="button" class="fx-chip-btn active" data-sview="mic">🔬 Micro-puntos MIC (Amarillo)</button>' +
                        '<button type="button" class="fx-chip-btn" data-sview="lsb">🧬 Plano Bits LSB</button>' +
                        '<button type="button" class="fx-chip-btn" data-sview="orig">👁️ Original</button>' +
                    '</div>' +
                    '<div id="fxStegoReadRes" class="fx-result-area"></div>' +
                    '<div class="fx-canvas-box"><canvas id="fxStegoCanvas"></canvas></div>' +
                '</div>' +
                '<div id="fxStegoWrite" class="fx-card" style="display:none;">' +
                    '<div class="fx-card-head"><strong>🧬 Incrustar Sello Fantasma Invisible (LSB Sin Pérdida)</strong></div>' +
                    '<p class="fx-hero-sub">Esconde tu firma digital, folio o mensaje secreto en los bits invisibles RGB (con verificación CRC32). Guarda en PNG sin pérdida o PDF sellado sin pérdida.</p>' +
                    '<div class="fx-field"><label for="fxStegoMsg">Mensaje o firma secreta a ocultar</label><textarea id="fxStegoMsg" class="fx-textarea" rows="3" placeholder="Ej: Documento original autorizado por Edwin · Folio #105-2026"></textarea></div>' +
                    '<div class="fx-btn-row">' +
                        (hasDoc ? '<button type="button" class="fx-btn primary" id="fxStegoEmbedCur">🧬 Incrustar en PDF abierto</button>' : '') +
                        '<label class="fx-btn secondary">📂 Elegir PDF / Imagen y Sellar<input type="file" id="fxStegoEmbedFile" accept="application/pdf,image/*" class="fx-file-input"></label>' +
                    '</div>' +
                    '<div id="fxStegoWriteRes" class="fx-result-area"></div>' +
                '</div>' +
            '</div>';

        var srcCanvas = null;
        var stegoItems = [];
        var activeStegoIdx = 0;
        var viewMode = 'mic';

        bodyEl.querySelectorAll('[data-stab]').forEach(function (t) {
            t.addEventListener('click', function () {
                bodyEl.querySelectorAll('[data-stab]').forEach(function (b) { b.classList.remove('active'); });
                t.classList.add('active');
                var w = t.getAttribute('data-stab');
                document.getElementById('fxStegoRead').style.display = w === 'read' ? 'block' : 'none';
                document.getElementById('fxStegoWrite').style.display = w === 'write' ? 'block' : 'none';
            });
        });

        function paintStegoView() {
            if (!srcCanvas) return;
            var outC = document.getElementById('fxStegoCanvas');
            outC.width = srcCanvas.width; outC.height = srcCanvas.height;
            var g = outC.getContext('2d');
            g.drawImage(srcCanvas, 0, 0);
            if (viewMode === 'mic' || viewMode === 'lsb') {
                var id = g.getImageData(0, 0, outC.width, outC.height);
                runSpectral(id.data, outC.width, outC.height, viewMode === 'mic' ? 1 : 4, 240);
                g.putImageData(id, 0, 0);
            }
        }

        function renderStegoVerdict(items, idx) {
            activeStegoIdx = idx;
            var cur = items[idx];
            if (!cur) return;
            srcCanvas = cur.canvas;
            var resEl = document.getElementById('fxStegoReadRes');
            var hits = items.filter(function (x) { return !!x.decoded; });
            var strip = document.getElementById('fxStegoPageStrip');
            if (strip) {
                if (items.length > 1) {
                    strip.style.display = 'flex';
                    strip.innerHTML = items.map(function (it, i) {
                        return '<button type="button" class="fx-chip-btn ' + (i === idx ? 'active' : '') + '" data-stpg="' + i + '">Pág. ' + it.pageNum + (it.decoded ? ' 🧬' : '') + '</button>';
                    }).join('');
                    strip.querySelectorAll('[data-stpg]').forEach(function (btn) {
                        btn.addEventListener('click', function () {
                            renderStegoVerdict(items, parseInt(btn.getAttribute('data-stpg'), 10));
                        });
                    });
                } else {
                    strip.style.display = 'none';
                    strip.innerHTML = '';
                }
            }
            if (cur.decoded) {
                resEl.innerHTML =
                    '<div class="fx-alert-box ok">' +
                        '<strong>🧬 ¡Código Oculto Enigma Ink en Pág. ' + cur.pageNum + '! (' + (cur.decoded.crcOk ? 'CRC32 Íntegro ✓' : 'CRC32 Alterado ⚠️') + ')</strong>' +
                        '<div class="fx-secret-reveal">' + esc(cur.decoded.text) + '</div>' +
                    '</div>';
            } else if (hits.length) {
                resEl.innerHTML = '<div class="fx-alert-box ok">🧬 Hallazgo detectado en ' + hits.length + ' de ' + items.length + ' página(s): ' + hits.map(function (h) { return 'Pág. ' + h.pageNum; }).join(', ') + '. Selecciona la página arriba para ver el mensaje.</div>';
            } else {
                resEl.innerHTML = '<div class="fx-alert-box info">ℹ️ Escaneada' + (items.length > 1 ? ('s ' + items.length + ' páginas') : ' 1 página') + ': sin firma LSB <code>EINK1</code> en Pág. ' + cur.pageNum + ' (usa la vista espectral <strong>MIC / Plano LSB</strong> abajo para inspección visual de micro-puntos).</div>';
            }
            paintStegoView();
        }

        function inspectItems(items, scopeLabel) {
            stegoItems.forEach(function (it) { if (it && it.canvas) disposeCanvas(it.canvas); });
            stegoItems = items || [];
            if (!stegoItems.length) return;
            stegoItems.forEach(function (it) {
                var id = it.canvas.getContext('2d').getImageData(0, 0, it.canvas.width, it.canvas.height);
                it.decoded = decodeLsbFromImageData(id);
            });
            var firstHitIdx = 0;
            for (var k = 0; k < stegoItems.length; k++) { if (stegoItems[k].decoded) { firstHitIdx = k; break; } }
            var c0 = stegoItems[firstHitIdx].canvas;
            var totalHits = stegoItems.filter(function (x) { return !!x.decoded; }).length;
            var resEl = document.getElementById('fxStegoReadRes');
            runHackerScan(resEl, {
                title: 'ENIGMA.INK // ESCANEO DE MICRO-PUNTOS Y BITS LSB',
                canvas: c0,
                tagPrefix: 'MIC',
                logs: [
                    '[01] ALCANCE: ' + (scopeLabel || (stegoItems.length + ' pág(s)')) + ' · MATRIZ ' + c0.width + '×' + c0.height,
                    '[02] EXTRACCIÓN DE PLANO BIT-0 (R/G/B) · BUSCANDO FIRMA EINK1...',
                    '[03] AISLANDO CANAL AMARILLO MIC ((R+G)/2 - B) EN BLOOD.WASM...',
                    '[04] ' + (totalHits ? ('⚡ ¡' + totalHits + ' CARGA(S) OCULTA(S) DETECTADA(S)! VERIFICANDO CRC32...') : 'VERIFICANDO PATRONES DE MICRO-PUNTOS ESPECTRALES...'),
                    '[05] ✓ BARRIDO COMPLETADO · RENDERIZANDO VISTA ESPECTRAL'
                ]
            }).then(function () {
                if (totalHits) { playFx('xp-levelup'); vib([18, 30, 22]); }
                renderStegoVerdict(stegoItems, firstHitIdx);
            });
        }

        bodyEl.querySelectorAll('[data-sview]').forEach(function (b) {
            b.addEventListener('click', function () {
                bodyEl.querySelectorAll('[data-sview]').forEach(function (x) { x.classList.remove('active'); });
                b.classList.add('active');
                viewMode = b.getAttribute('data-sview');
                paintStegoView();
            });
        });

        var curR = document.getElementById('fxStegoReadCur');
        if (curR) curR.addEventListener('click', function () {
            var src = { kind: 'workspace', name: (api().getFilename ? api().getFilename() : 'Documento') + '.pdf' };
            promptPdfPageScope(src, { toolTitle: 'Enigma Ink · Lector LSB' }).then(function (scope) {
                if (!scope || scope.cancelled) return;
                document.getElementById('fxStegoReadRes').innerHTML = '<div class="fx-loading">⏳ Renderizando ' + esc(scope.labelTag) + '...</div>';
                return renderScopedPdfPagesToCanvases(src, scope, 1400).then(function (items) {
                    inspectItems(items, scope.labelTag);
                });
            }).catch(function (e) { toast((e && e.message) || 'No se pudo cargar la página', 'error'); });
        });
        var fIn = document.getElementById('fxStegoReadFile');
        if (fIn) fIn.addEventListener('change', function () {
            var f = fIn.files && fIn.files[0]; if (!f) return;
            var resEl = document.getElementById('fxStegoReadRes');
            if (resEl) resEl.innerHTML = '<div class="fx-loading">⏳ Cargando ' + esc(f.name) + '...</div>';
            loadFileWithPdfScope(f, 1400, 'Enigma Ink · Lector LSB', true).then(function (res) {
                if (!res || res.cancelled) { if (resEl) resEl.innerHTML = ''; return; }
                inspectItems(res.items, res.scope ? res.scope.labelTag : f.name);
            }).catch(function (e) {
                if (resEl) resEl.innerHTML = '<div class="fx-alert-box warn">❌ ' + esc((e && e.message) || 'Error al analizar archivo') + '</div>';
                toast((e && e.message) || 'Error al cargar archivo', 'error');
            }).finally(function () {
                try { fIn.value = ''; } catch (e) {}
            });
        });

        function doEmbedItems(items, label, scopeLabel) {
            var msg = (document.getElementById('fxStegoMsg').value || '').trim();
            var resEl = document.getElementById('fxStegoWriteRes');
            if (!msg) { toast('Escribe primero el mensaje o firma secreta', 'info'); return; }
            try {
                if (items.length === 1) {
                    var c = items[0].canvas;
                    var g = c.getContext('2d');
                    var id = g.getImageData(0, 0, c.width, c.height);
                    var nBytes = encodeLsbIntoImageData(id, msg);
                    g.putImageData(id, 0, 0);
                    var pngBytes = dataUrlToBytes(c.toDataURL('image/png'));
                    disposeCanvas(c);
                    if (api().deliverBytes) api().deliverBytes(pngBytes, label + '_P' + items[0].pageNum + '_EnigmaInk', 'png', 'image/png');
                    playFx('success'); vib(20);
                    resEl.innerHTML = '<div class="fx-alert-box ok">✅ Sello Fantasma incrustado en Pág. ' + items[0].pageNum + ' (' + nBytes + ' bytes invisibles + CRC32). Guardado en PNG sin pérdida.</div>';
                    return;
                }
                // Múltiples páginas -> incrustar LSB sin pérdida (PNG) en cada página y generar PDF sellado sin pérdida
                resEl.innerHTML = '<div class="fx-loading">🧬 Incrustando sello LSB en ' + items.length + ' páginas...</div>';
                api().ensurePdfLib().then(function () {
                    return PDFLib.PDFDocument.create();
                }).then(function (outPdf) {
                    var chain = Promise.resolve();
                    var totalBytes = 0;
                    items.forEach(function (it) {
                        chain = chain.then(function () {
                            var c = it.canvas;
                            var g = c.getContext('2d');
                            var id = g.getImageData(0, 0, c.width, c.height);
                            totalBytes = encodeLsbIntoImageData(id, msg);
                            g.putImageData(id, 0, 0);
                            var png = dataUrlToBytes(c.toDataURL('image/png'));
                            var w = c.width, h = c.height;
                            disposeCanvas(c);
                            return outPdf.embedPng(png).then(function (im) {
                                var p = outPdf.addPage([w * 0.6, h * 0.6]);
                                p.drawImage(im, { x: 0, y: 0, width: p.getWidth(), height: p.getHeight() });
                            });
                        });
                    });
                    return chain.then(function () { return outPdf.save(); }).then(function (pdfBytes) {
                        if (api().deliverBytes) api().deliverBytes(pdfBytes, label + '_EnigmaInk_Sellado', 'pdf', 'application/pdf');
                        playFx('success'); vib(22);
                        resEl.innerHTML = '<div class="fx-alert-box ok">✅ Sello Fantasma incrustado sin pérdida en <strong>' + esc(scopeLabel || (items.length + ' páginas')) + '</strong> (' + totalBytes + ' B + CRC32 en cada hoja).</div>';
                    });
                }).catch(function (err) {
                    resEl.innerHTML = '<div class="fx-alert-box warn">❌ ' + esc(err.message || err) + '</div>';
                });
            } catch (err) {
                resEl.innerHTML = '<div class="fx-alert-box warn">❌ ' + esc(err.message) + '</div>';
            }
        }

        var embCur = document.getElementById('fxStegoEmbedCur');
        if (embCur) embCur.addEventListener('click', function () {
            var src = { kind: 'workspace', name: (api().getFilename ? api().getFilename() : 'Documento') + '.pdf' };
            promptPdfPageScope(src, { toolTitle: 'Enigma Ink · Sellar PDF' }).then(function (scope) {
                if (!scope || scope.cancelled) return;
                document.getElementById('fxStegoWriteRes').innerHTML = '<div class="fx-loading">⏳ Preparando ' + esc(scope.labelTag) + '...</div>';
                return renderScopedPdfPagesToCanvases(src, scope, 1280).then(function (items) {
                    doEmbedItems(items, (api().getFilename ? api().getFilename() : 'Documento'), scope.labelTag);
                });
            }).catch(function (e) { toast((e && e.message) || 'Error al procesar página', 'error'); });
        });
        var embFile = document.getElementById('fxStegoEmbedFile');
        if (embFile) embFile.addEventListener('change', function () {
            var f = embFile.files && embFile.files[0]; if (!f) return;
            var resEl = document.getElementById('fxStegoWriteRes');
            if (resEl) resEl.innerHTML = '<div class="fx-loading">⏳ Preparando ' + esc(f.name) + '...</div>';
            loadFileWithPdfScope(f, 1280, 'Enigma Ink · Sellar PDF', false).then(function (res) {
                if (!res || res.cancelled) { if (resEl) resEl.innerHTML = ''; return; }
                doEmbedItems(res.items, (f.name || 'Documento').replace(/\.[^.]+$/, ''), res.scope ? res.scope.labelTag : f.name);
            }).catch(function (e) {
                if (resEl) resEl.innerHTML = '<div class="fx-alert-box warn">❌ ' + esc((e && e.message) || 'No se pudo cargar el archivo') + '</div>';
                toast((e && e.message) || 'Error al cargar archivo', 'error');
            }).finally(function () {
                try { embFile.value = ''; } catch (e) {}
            });
        });
    }

    /* ═══════════════════════════════════════════════════════════════════════════
       TOOL 4 · RECONSTRUCTOR FORENSE DE HOJAS ROTAS / TRITURADAS (PHOENIX)
       ═══════════════════════════════════════════════════════════════════════════ */
    function renderRebuilderTool() {
        var hasDoc = api().getPageCount && api().getPageCount() > 0;
        var frags = []; // { id, name, canvas, rot, url }
        var layoutMode = 'vertical'; // 'vertical' (tiras) | 'horizontal' (cortes horiz) | 'grid2' (2 cols)
        var overlapPx = 2;

        bodyEl.innerHTML =
            '<div class="fx-panel">' +
                '<div class="fx-hero-card">' +
                    '<div class="fx-hero-title">🧩 Phoenix Rebuilder · Reconstructor de Hojas Rotas</div>' +
                    '<p class="fx-hero-sub">Carga 2 a 16 fotos o páginas de un PDF de hojas rasgadas/trituradas. Recortamos márgenes automáticamente con <strong>Blood WASM</strong> y calculamos la mejor unión por continuidad de bordes.</p>' +
                    '<div class="fx-btn-row">' +
                        '<label class="fx-btn primary">📷 Cargar fragmentos / PDF<input type="file" id="fxRebFiles" accept="image/*,application/pdf" multiple class="fx-file-input"></label>' +
                        (hasDoc ? '<button type="button" class="fx-btn secondary" id="fxRebFromDocBtn">📄 Importar del PDF abierto</button>' : '') +
                        '<button type="button" class="fx-btn accent" id="fxRebAutoBtn" disabled>⚡ Auto-Ensamblar</button>' +
                    '</div>' +
                    '<div class="fx-btn-row" style="margin-top:8px;">' +
                        '<button type="button" class="fx-chip-btn active" data-rmode="vertical">▮▮ Tiras Verticales</button>' +
                        '<button type="button" class="fx-chip-btn" data-rmode="horizontal">☰ Cortes Horizontales</button>' +
                        '<button type="button" class="fx-chip-btn" data-rmode="grid2">⊞ Cuadrícula 2×N</button>' +
                    '</div>' +
                '</div>' +
                '<div id="fxRebList" class="fx-frag-strip"></div>' +
                '<div id="fxRebScore" class="fx-result-area"></div>' +
                '<div class="fx-canvas-box"><canvas id="fxRebPreview"></canvas></div>' +
                '<div class="fx-btn-row">' +
                    '<button type="button" class="fx-btn primary full" id="fxRebCommitBtn" disabled>📄 Fusionar y Añadir Página Restaurada al PDF</button>' +
                '</div>' +
            '</div>';

        function trimFragmentCanvas(im) {
            var maxD = 900;
            var sc = Math.min(1, maxD / Math.max(im.width, im.height));
            var c = document.createElement('canvas');
            c.width = Math.max(16, Math.round(im.width * sc));
            c.height = Math.max(16, Math.round(im.height * sc));
            var g = c.getContext('2d');
            g.drawImage(im, 0, 0, c.width, c.height);
            var id = g.getImageData(0, 0, c.width, c.height);
            var box = (window.EEnigmaBlood && window.EEnigmaBlood.isReady() && window.EEnigmaBlood.autoCropBounds)
                ? window.EEnigmaBlood.autoCropBounds(id.data, c.width, c.height, 246)
                : null;
            if (box && (box.maxX - box.minX) > 20 && (box.maxY - box.minY) > 20) {
                var cw = box.maxX - box.minX + 1, ch = box.maxY - box.minY + 1;
                var out = document.createElement('canvas'); out.width = cw; out.height = ch;
                out.getContext('2d').drawImage(c, box.minX, box.minY, cw, ch, 0, 0, cw, ch);
                return out;
            }
            return c;
        }

        function getRotatedCanvas(fr) {
            var c = fr.canvas;
            var rot = ((fr.rot || 0) % 360 + 360) % 360;
            if (rot === 0) return c;
            var out = document.createElement('canvas');
            out.width = (rot === 90 || rot === 270) ? c.height : c.width;
            out.height = (rot === 90 || rot === 270) ? c.width : c.height;
            var g = out.getContext('2d');
            g.translate(out.width / 2, out.height / 2);
            g.rotate(rot * Math.PI / 180);
            g.drawImage(c, -c.width / 2, -c.height / 2);
            return out;
        }

        // Perfil de borde (64 muestras RGB) para emparejar bordes físicos
        function sampleEdgeProfile(c, side) {
            var SAMPLES = 64;
            var g = c.getContext('2d');
            var w = c.width, h = c.height;
            var prof = new Float32Array(SAMPLES * 3);
            var d = g.getImageData(0, 0, w, h).data;
            for (var i = 0; i < SAMPLES; i++) {
                var t = (i + 0.5) / SAMPLES;
                var x = side === 'left' ? 1 : (side === 'right' ? Math.max(0, w - 2) : Math.min(w - 1, Math.floor(t * w)));
                var y = side === 'top' ? 1 : (side === 'bottom' ? Math.max(0, h - 2) : Math.min(h - 1, Math.floor(t * h)));
                var p = (y * w + x) * 4;
                prof[i * 3] = d[p]; prof[i * 3 + 1] = d[p + 1]; prof[i * 3 + 2] = d[p + 2];
            }
            return prof;
        }

        function edgeDist(p1, p2) {
            var sum = 0;
            for (var i = 0; i < p1.length; i++) {
                var diff = p1[i] - p2[i];
                sum += diff * diff;
            }
            return Math.sqrt(sum / p1.length);
        }

        function autoAssembleByEdges() {
            if (frags.length < 2) return;
            var sideA = layoutMode === 'horizontal' ? 'bottom' : 'right';
            var sideB = layoutMode === 'horizontal' ? 'top' : 'left';
            var profA = frags.map(function (f) { return sampleEdgeProfile(getRotatedCanvas(f), sideA); });
            var profB = frags.map(function (f) { return sampleEdgeProfile(getRotatedCanvas(f), sideB); });

            var n = frags.length;
            var bestOrder = null, bestTotal = Infinity;
            for (var start = 0; start < n; start++) {
                var used = {}, order = [start], tot = 0;
                used[start] = true;
                while (order.length < n) {
                    var cur = order[order.length - 1], nxt = -1, bestD = Infinity;
                    for (var j = 0; j < n; j++) {
                        if (used[j]) continue;
                        var d = edgeDist(profA[cur], profB[j]);
                        if (d < bestD) { bestD = d; nxt = j; }
                    }
                    order.push(nxt); used[nxt] = true; tot += bestD;
                }
                if (tot < bestTotal) { bestTotal = tot; bestOrder = order; }
            }
            frags = bestOrder.map(function (i) { return frags[i]; });
            var avgErr = bestTotal / Math.max(1, n - 1);
            var conf = Math.max(12, Math.min(99, Math.round(100 - avgErr * 0.65)));
            renderStitchedPreview();
            var pvCanvas = document.getElementById('fxRebPreview');
            runHackerScan(document.getElementById('fxRebScore'), {
                title: 'PHOENIX.REBUILDER // CORRELACIÓN DE BORDES',
                canvas: pvCanvas,
                tagPrefix: 'EDGE',
                logs: [
                    '[01] ANALIZANDO ' + n + ' FRAGMENTOS RECORTADOS EN BLOOD.WASM...',
                    '[02] EXTRAYENDO PERFILES RGB DE 64 PUNTOS POR BORDE (' + (n * (n - 1)) + ' PARES)...',
                    '[03] RESOLVIENDO CADENA ÓPTIMA DE ENSAMBLAJE FÍSICO...',
                    '[04] ✓ COINCIDENCIA DE BORDES: ' + conf + '% · ALINEANDO PIEZAS'
                ]
            }).then(function () {
                document.getElementById('fxRebScore').innerHTML =
                    '<div class="fx-alert-box ok">⚡ Auto-ensamblado completado · Compatibilidad promedio de bordes: <strong>' + conf + '%</strong>. Puedes ajustar el orden o girar cualquier pieza abajo.</div>';
                playFx('xp-levelup'); vib(20);
                renderRebuilderUI();
            });
        }

        function renderStitchedPreview() {
            var pv = document.getElementById('fxRebPreview');
            if (!pv) return;
            if (!frags.length) { pv.width = 1; pv.height = 1; return; }
            var cList = frags.map(getRotatedCanvas);
            var g = pv.getContext('2d');
            var MAX_OUT = 2200;
            if (layoutMode === 'vertical') {
                var targetH = Math.min(1200, Math.round(cList.reduce(function (a, c) { return a + c.height; }, 0) / cList.length));
                var widths = cList.map(function (c) { return Math.max(10, Math.round(c.width * (targetH / Math.max(1, c.height)))); });
                var rawW = widths.reduce(function (a, w) { return a + w; }, 0) - overlapPx * Math.max(0, cList.length - 1);
                var fit = rawW > MAX_OUT ? (MAX_OUT / rawW) : 1;
                var drawH = Math.max(100, Math.round(targetH * fit));
                var drawW = Math.max(100, Math.round(rawW * fit));
                pv.width = drawW; pv.height = drawH;
                g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, pv.width, pv.height);
                var x = 0;
                cList.forEach(function (c, i) {
                    var dw = Math.max(4, Math.round(widths[i] * fit));
                    g.drawImage(c, x, 0, dw, drawH);
                    x += dw - Math.round(overlapPx * fit);
                });
            } else if (layoutMode === 'horizontal') {
                var targetW = Math.min(1200, Math.round(cList.reduce(function (a, c) { return a + c.width; }, 0) / cList.length));
                var heights = cList.map(function (c) { return Math.max(10, Math.round(c.height * (targetW / Math.max(1, c.width)))); });
                var rawH = heights.reduce(function (a, h) { return a + h; }, 0) - overlapPx * Math.max(0, cList.length - 1);
                var fitH = rawH > MAX_OUT ? (MAX_OUT / rawH) : 1;
                var drawW2 = Math.max(100, Math.round(targetW * fitH));
                var drawH2 = Math.max(100, Math.round(rawH * fitH));
                pv.width = drawW2; pv.height = drawH2;
                g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, pv.width, pv.height);
                var y = 0;
                cList.forEach(function (c, i) {
                    var dh = Math.max(4, Math.round(heights[i] * fitH));
                    g.drawImage(c, 0, y, drawW2, dh);
                    y += dh - Math.round(overlapPx * fitH);
                });
            } else {
                var rows = Math.ceil(cList.length / 2);
                var cellW = 540, cellH = Math.min(380, Math.max(140, Math.floor(MAX_OUT / Math.max(1, rows))));
                pv.width = cellW * 2; pv.height = cellH * rows;
                g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, pv.width, pv.height);
                cList.forEach(function (c, i) {
                    var col = i % 2, row = Math.floor(i / 2);
                    g.drawImage(c, col * cellW, row * cellH, cellW, cellH);
                });
            }
        }

        function renderRebuilderUI() {
            var listEl = document.getElementById('fxRebList');
            document.getElementById('fxRebAutoBtn').disabled = frags.length < 2;
            document.getElementById('fxRebCommitBtn').disabled = frags.length < 1;
            listEl.innerHTML = frags.map(function (fr, idx) {
                return '<div class="fx-frag-item">' +
                    '<img src="' + fr.url + '" alt="Pieza ' + (idx + 1) + '">' +
                    '<div class="fx-frag-num">#' + (idx + 1) + '</div>' +
                    '<div class="fx-frag-acts">' +
                        '<button type="button" data-fmove="-1" data-fidx="' + idx + '" title="Mover atrás">◀</button>' +
                        '<button type="button" data-frot="1" data-fidx="' + idx + '" title="Girar 90°">↻</button>' +
                        '<button type="button" data-fmove="1" data-fidx="' + idx + '" title="Mover adelante">▶</button>' +
                        '<button type="button" data-fdel="1" data-fidx="' + idx + '" title="Quitar">✕</button>' +
                    '</div>' +
                '</div>';
            }).join('');

            listEl.querySelectorAll('[data-fmove]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var idx = parseInt(b.getAttribute('data-fidx'), 10);
                    var dir = parseInt(b.getAttribute('data-fmove'), 10);
                    var tgt = idx + dir;
                    if (tgt < 0 || tgt >= frags.length) return;
                    var tmp = frags[idx]; frags[idx] = frags[tgt]; frags[tgt] = tmp;
                    vib(10); renderRebuilderUI();
                });
            });
            listEl.querySelectorAll('[data-frot]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var idx = parseInt(b.getAttribute('data-fidx'), 10);
                    frags[idx].rot = (frags[idx].rot + 90) % 360;
                    frags[idx].url = getRotatedCanvas(frags[idx]).toDataURL('image/jpeg', 0.72);
                    vib(10); renderRebuilderUI();
                });
            });
            listEl.querySelectorAll('[data-fdel]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var idx = parseInt(b.getAttribute('data-fidx'), 10);
                    frags.splice(idx, 1); renderRebuilderUI();
                });
            });
            renderStitchedPreview();
        }

        bodyEl.querySelectorAll('[data-rmode]').forEach(function (b) {
            b.addEventListener('click', function () {
                bodyEl.querySelectorAll('[data-rmode]').forEach(function (x) { x.classList.remove('active'); });
                b.classList.add('active');
                layoutMode = b.getAttribute('data-rmode');
                renderStitchedPreview();
            });
        });

        var fromDocBtn = document.getElementById('fxRebFromDocBtn');
        if (fromDocBtn) {
            fromDocBtn.addEventListener('click', function () {
                var src = { kind: 'workspace', name: (api().getFilename ? api().getFilename() : 'Documento') + '.pdf' };
                promptPdfPageScope(src, { toolTitle: 'Phoenix Rebuilder' }).then(function (scope) {
                    if (!scope || scope.cancelled) return;
                    var scoreEl = document.getElementById('fxRebScore');
                    if (scoreEl) scoreEl.innerHTML = '<div class="fx-loading">⏳ Importando ' + esc(scope.labelTag) + '...</div>';
                    return renderScopedPdfPagesToCanvases(src, scope, 900).then(function (items) {
                        var added = [];
                        items.forEach(function (it) {
                            var tc = trimFragmentCanvas(it.canvas);
                            disposeCanvas(it.canvas);
                            added.push({ id: Math.random(), name: 'Pág. ' + it.pageNum, canvas: tc, rot: 0, url: tc.toDataURL('image/jpeg', 0.72) });
                        });
                        if (scoreEl) scoreEl.innerHTML = '';
                        frags = frags.concat(added).slice(0, 16);
                        renderRebuilderUI();
                        toast(added.length + ' fragmento(s) importados del PDF', 'success');
                    });
                }).catch(function (e) { toast((e && e.message) || 'Error importando PDF', 'error'); });
            });
        }

        document.getElementById('fxRebFiles').addEventListener('change', function (e) {
            var inputEl = e.target;
            var files = Array.prototype.slice.call(inputEl.files || []).slice(0, 16);
            if (!files.length) return;
            var scoreEl = document.getElementById('fxRebScore');
            if (scoreEl) scoreEl.innerHTML = '<div class="fx-loading">⏳ Procesando ' + files.length + ' archivo(s)...</div>';
            var added = [];
            var chain = Promise.resolve();
            files.forEach(function (f) {
                chain = chain.then(function () {
                    var looksPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
                    if (looksPdf) {
                        return loadFileWithPdfScope(f, 900, 'Phoenix Rebuilder', false).then(function (res) {
                            if (!res || res.cancelled) return;
                            res.items.forEach(function (it) {
                                var tc = trimFragmentCanvas(it.canvas);
                                disposeCanvas(it.canvas);
                                added.push({ id: Math.random(), name: f.name + ' P' + it.pageNum, canvas: tc, rot: 0, url: tc.toDataURL('image/jpeg', 0.72) });
                            });
                        }).catch(function () {});
                    }
                    return loadImgFromFile(f).then(function (im) {
                        var tc = trimFragmentCanvas(im);
                        added.push({ id: Math.random(), name: f.name, canvas: tc, rot: 0, url: tc.toDataURL('image/jpeg', 0.72) });
                    }).catch(function () {});
                });
            });
            chain.then(function () {
                if (scoreEl) scoreEl.innerHTML = '';
                frags = frags.concat(added).slice(0, 16);
                renderRebuilderUI();
                if (added.length) toast(added.length + ' fragmento(s) recortados y listos', 'success');
                else toast('No se cargaron fragmentos nuevos', 'info');
            }).finally(function () {
                try { inputEl.value = ''; } catch (err) {}
            });
        });

        document.getElementById('fxRebAutoBtn').addEventListener('click', autoAssembleByEdges);
        document.getElementById('fxRebCommitBtn').addEventListener('click', function () {
            var pv = document.getElementById('fxRebPreview');
            if (!pv || pv.width < 10) return;
            if (api().appendDiagramPage) {
                api().appendDiagramPage({
                    dataUrl: pv.toDataURL('image/jpeg', 0.94),
                    baseDataUrl: pv.toDataURL('image/jpeg', 0.94),
                    width: pv.width,
                    height: pv.height,
                    rotation: 0
                }, 'Documento_Reconstruido');
                close();
            }
        });
    }

    /* ═══════════════════════════════════════════════════════════════════════════
       TOOL 5 · COMPARADOR CUÁNTICO DE VERSIONES (DIFF VISUAL + TEXTO)
       ═══════════════════════════════════════════════════════════════════════════ */
    function renderDiffTool() {
        var hasDoc = api().getPageCount && api().getPageCount() > 0;
        var docA = null, docB = null, diffCanvas = null;
        var itemsA = [], itemsB = [], pairIdx = 0;
        var viewStyle = 'diff'; // 'diff' | 'swipe'
        var thrVal = 24;

        bodyEl.innerHTML =
            '<div class="fx-panel">' +
                '<div class="fx-hero-card">' +
                    '<div class="fx-hero-title">⚖️ Comparador Cuántico de Versiones</div>' +
                    '<p class="fx-hero-sub">Detecta cualquier cifra, coma o firma alterada entre <strong>Versión A</strong> y <strong>Versión B</strong> con <strong>Blood WASM</strong>. <span class="fx-dot-g">● Añadido</span> · <span class="fx-dot-r">● Eliminado</span> · <span class="fx-dot-a">● Alterado</span></p>' +
                    '<div class="fx-btn-row">' +
                        (hasDoc ? '<button type="button" class="fx-chip-btn active" id="fxDiffUseA">A: PDF abierto</button>' : '') +
                        '<label class="fx-chip-btn">📂 Cargar A (PDF/Foto)<input type="file" id="fxDiffFileA" accept="application/pdf,image/*" class="fx-file-input"></label>' +
                        '<label class="fx-chip-btn primary">📂 Cargar B (Recibido)<input type="file" id="fxDiffFileB" accept="application/pdf,image/*" class="fx-file-input"></label>' +
                    '</div>' +
                    '<div id="fxDiffPairStrip" class="fx-page-strip" style="display:none;"></div>' +
                    '<div class="fx-slider-row">' +
                        '<label>Sensibilidad: <strong id="fxDiffThrVal">24</strong></label>' +
                        '<input type="range" id="fxDiffThr" min="8" max="60" value="24">' +
                    '</div>' +
                    '<div class="fx-btn-row">' +
                        '<button type="button" class="fx-chip-btn active" data-dmode="diff">🔥 Mapa Diff</button>' +
                        '<button type="button" class="fx-chip-btn" data-dmode="swipe">◫ Cortina A / B</button>' +
                    '</div>' +
                '</div>' +
                '<div id="fxDiffMetrics" class="fx-result-area"></div>' +
                '<div class="fx-swipe-wrap" id="fxDiffStage">' +
                    '<canvas id="fxDiffCanvas"></canvas>' +
                    '<input type="range" id="fxSwipeRange" class="fx-swipe-slider" min="0" max="100" value="50" style="display:none;">' +
                '</div>' +
                '<div id="fxDiffTextOut" class="fx-result-area"></div>' +
            '</div>';

        function syncDiffPairStrip() {
            var strip = document.getElementById('fxDiffPairStrip');
            var count = Math.max(itemsA.length, itemsB.length);
            if (!strip) return;
            if (itemsA.length && itemsB.length && count > 1) {
                strip.style.display = 'flex';
                strip.innerHTML = '';
                for (var i = 0; i < count; i++) {
                    var aIt = itemsA[Math.min(i, itemsA.length - 1)];
                    var bIt = itemsB[Math.min(i, itemsB.length - 1)];
                    var btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'fx-chip-btn' + (i === pairIdx ? ' active' : '');
                    btn.textContent = 'A:P' + aIt.pageNum + ' ↔ B:P' + bIt.pageNum;
                    (function (k) {
                        btn.addEventListener('click', function () {
                            pairIdx = k;
                            docA = itemsA[Math.min(k, itemsA.length - 1)];
                            docB = itemsB[Math.min(k, itemsB.length - 1)];
                            syncDiffPairStrip();
                            computeDiff();
                        });
                    })(i);
                    strip.appendChild(btn);
                }
            } else {
                strip.style.display = 'none';
                strip.innerHTML = '';
            }
        }

        function setSideItems(side, list, label) {
            if (side === 'A') {
                itemsA.forEach(function (it) { if (it && it.canvas) disposeCanvas(it.canvas); });
                itemsA = list || [];
            } else {
                itemsB.forEach(function (it) { if (it && it.canvas) disposeCanvas(it.canvas); });
                itemsB = list || [];
            }
            pairIdx = 0;
            docA = itemsA.length ? itemsA[0] : null;
            docB = itemsB.length ? itemsB[0] : null;
            syncDiffPairStrip();
            if (docA && docB) {
                computeDiff();
            } else {
                var box = document.getElementById('fxDiffMetrics');
                if (box) box.innerHTML = '<div class="fx-alert-box info">✅ Versión ' + side + ' cargada (' + esc(label) + '). Ahora elige la Versión ' + (side === 'A' ? 'B' : 'A') + '.</div>';
            }
        }

        function computeDiff() {
            if (!docA || !docB) return;
            var W = Math.min(1100, Math.max(docA.canvas.width, docB.canvas.width));
            var H = Math.round(W * (docA.canvas.height / Math.max(1, docA.canvas.width)));
            var cA = document.createElement('canvas'); cA.width = W; cA.height = H;
            cA.getContext('2d').drawImage(docA.canvas, 0, 0, W, H);
            var cB = document.createElement('canvas'); cB.width = W; cB.height = H;
            cB.getContext('2d').drawImage(docB.canvas, 0, 0, W, H);

            var dA = cA.getContext('2d').getImageData(0, 0, W, H).data;
            var dB = cB.getContext('2d').getImageData(0, 0, W, H).data;
            var res = runVisualDiff(dA, dB, thrVal);

            disposeCanvas(diffCanvas);
            diffCanvas = document.createElement('canvas'); diffCanvas.width = W; diffCanvas.height = H;
            diffCanvas.getContext('2d').putImageData(new ImageData(res.diffRgba, W, H), 0, 0);

            var metricBox = document.getElementById('fxDiffMetrics');
            var skipScan = !!computeDiff._silentSlider;
            computeDiff._silentSlider = false;

            function finishDiffRender() {
                metricBox.innerHTML =
                    '<div class="fx-alert-box ' + (res.similarityPct > 99.2 ? 'ok' : 'warn') + '">' +
                        'Similitud visual: <strong>' + res.similarityPct.toFixed(2) + '%</strong> · Píxeles alterados: <strong>' + res.changed.toLocaleString('es-MX') + '</strong> · Motor: <code>' + res.engine + '</code>' +
                    '</div>';
                paintDiffStage(cA, cB);
                disposeCanvas(cA);
                disposeCanvas(cB);
            }

            // Diff semántico de texto si ambos tienen texto
            var txtOut = document.getElementById('fxDiffTextOut');
            if (docA.text || docB.text) {
                var wA = (docA.text || '').split(/\s+/).filter(Boolean);
                var wB = (docB.text || '').split(/\s+/).filter(Boolean);
                var setA = {}, setB = {};
                wA.forEach(function (w) { setA[w] = (setA[w] || 0) + 1; });
                wB.forEach(function (w) { setB[w] = (setB[w] || 0) + 1; });
                var added = [], removed = [];
                Object.keys(setB).forEach(function (w) { if (!setA[w] && added.length < 24) added.push(w); });
                Object.keys(setA).forEach(function (w) { if (!setB[w] && removed.length < 24) removed.push(w); });
                if (added.length || removed.length) {
                    txtOut.innerHTML =
                        '<div class="fx-card">' +
                            '<div class="fx-card-head"><strong>📝 Diferencias textuales detectadas</strong></div>' +
                            (added.length ? '<div class="fx-diff-line add">+ Añadido: ' + esc(added.join(', ')) + '</div>' : '') +
                            (removed.length ? '<div class="fx-diff-line del">- Eliminado: ' + esc(removed.join(', ')) + '</div>' : '') +
                        '</div>';
                } else {
                    txtOut.innerHTML = '';
                }
            }

            if (skipScan) {
                finishDiffRender();
            } else {
                runHackerScan(metricBox, {
                    title: 'QUANTUM.DIFF // COMPARACIÓN PÍXEL A PÍXEL',
                    canvas: cB,
                    tagPrefix: 'ΔPX',
                    logs: [
                        '[01] ALINEANDO VERSIÓN A vs VERSIÓN B (' + W + '×' + H + ' px)...',
                        '[02] EJECUTANDO COMPARADOR VECTORIAL EN ' + res.engine.toUpperCase() + ' (UMBRAL=' + thrVal + ')...',
                        '[03] PÍXELES DIVERGENTES LOCALIZADOS: ' + res.changed.toLocaleString('es-MX'),
                        '[04] ✓ SIMILITUD CALCULADA: ' + res.similarityPct.toFixed(2) + '% · GENERANDO MAPA'
                    ]
                }).then(finishDiffRender);
            }
        }

        function paintDiffStage(cA, cB) {
            var out = document.getElementById('fxDiffCanvas');
            var sw = document.getElementById('fxSwipeRange');
            if (!out || !diffCanvas) return;
            out.width = diffCanvas.width; out.height = diffCanvas.height;
            var g = out.getContext('2d');
            if (viewStyle === 'diff' || !cA || !cB) {
                sw.style.display = 'none';
                g.drawImage(diffCanvas, 0, 0);
            } else {
                sw.style.display = 'block';
                var split = Math.round(out.width * (parseInt(sw.value, 10) / 100));
                g.drawImage(cA, 0, 0, out.width, out.height);
                g.save();
                g.beginPath(); g.rect(split, 0, out.width - split, out.height); g.clip();
                g.drawImage(cB, 0, 0, out.width, out.height);
                g.restore();
                g.strokeStyle = '#38BDF8'; g.lineWidth = 3;
                g.beginPath(); g.moveTo(split, 0); g.lineTo(split, out.height); g.stroke();
            }
        }

        function loadCurrentAsA() {
            var src = { kind: 'workspace', name: (api().getFilename ? api().getFilename() : 'Documento') + '.pdf' };
            promptPdfPageScope(src, { toolTitle: 'Comparador Cuántico · Versión A' }).then(function (scope) {
                if (!scope || scope.cancelled) return;
                document.getElementById('fxDiffMetrics').innerHTML = '<div class="fx-loading">⏳ Cargando Versión A (' + esc(scope.labelTag) + ')...</div>';
                return renderScopedPdfPagesToCanvases(src, scope, 1050).then(function (items) {
                    setSideItems('A', items, scope.labelTag);
                });
            }).catch(function (e) { toast((e && e.message) || 'Error cargando Versión A', 'error'); });
        }

        var scheduleDiff = rafThrottle(computeDiff);
        var scheduleSwipe = rafThrottle(function () {
            if (!docA || !docB) return;
            paintDiffStage(docA.canvas, docB.canvas);
        });

        var useA = document.getElementById('fxDiffUseA');
        if (useA) useA.addEventListener('click', loadCurrentAsA);
        document.getElementById('fxDiffFileA').addEventListener('change', function (e) {
            var inp = e.target;
            var f = inp.files && inp.files[0]; if (!f) return;
            document.getElementById('fxDiffMetrics').innerHTML = '<div class="fx-loading">⏳ Cargando Versión A (' + esc(f.name) + ')...</div>';
            loadFileWithPdfScope(f, 1000, 'Comparador Cuántico · Versión A', false).then(function (res) {
                if (!res || res.cancelled) { document.getElementById('fxDiffMetrics').innerHTML = ''; return; }
                setSideItems('A', res.items, res.scope ? (f.name + ' · ' + res.scope.labelTag) : f.name);
            }).catch(function (err) {
                document.getElementById('fxDiffMetrics').innerHTML = '<div class="fx-alert-box warn">❌ ' + esc((err && err.message) || 'Error cargando Versión A') + '</div>';
            }).finally(function () { try { inp.value = ''; } catch (err) {} });
        });
        document.getElementById('fxDiffFileB').addEventListener('change', function (e) {
            var inp = e.target;
            var f = inp.files && inp.files[0]; if (!f) return;
            document.getElementById('fxDiffMetrics').innerHTML = '<div class="fx-loading">⏳ Cargando Versión B (' + esc(f.name) + ')...</div>';
            loadFileWithPdfScope(f, 1000, 'Comparador Cuántico · Versión B', false).then(function (res) {
                if (!res || res.cancelled) { document.getElementById('fxDiffMetrics').innerHTML = ''; return; }
                setSideItems('B', res.items, res.scope ? (f.name + ' · ' + res.scope.labelTag) : f.name);
            }).catch(function (err) {
                document.getElementById('fxDiffMetrics').innerHTML = '<div class="fx-alert-box warn">❌ ' + esc((err && err.message) || 'Error cargando Versión B') + '</div>';
            }).finally(function () { try { inp.value = ''; } catch (err) {} });
        });
        document.getElementById('fxDiffThr').addEventListener('input', function (e) {
            thrVal = parseInt(e.target.value, 10) || 24;
            document.getElementById('fxDiffThrVal').textContent = String(thrVal);
            computeDiff._silentSlider = true;
            scheduleDiff();
        });
        document.getElementById('fxSwipeRange').addEventListener('input', scheduleSwipe);
        bodyEl.querySelectorAll('[data-dmode]').forEach(function (b) {
            b.addEventListener('click', function () {
                bodyEl.querySelectorAll('[data-dmode]').forEach(function (x) { x.classList.remove('active'); });
                b.classList.add('active');
                viewStyle = b.getAttribute('data-dmode');
                if (docA && docB) paintDiffStage(docA.canvas, docB.canvas);
            });
        });
        document.getElementById('fxDiffMetrics').innerHTML = '<div class="fx-alert-box info">⚖️ Elige <strong>Versión A</strong> y <strong>Versión B</strong> (al cargar un PDF podrás elegir procesar todo el PDF o páginas individuales).</div>';
    }

    /* ═══════════════════════════════════════════════════════════════════════════
       TOOL 6 · LABORATORIO ESPECTRAL PARA TINTA BORRADA (UV / TÉRMICO / ELA)
       ═══════════════════════════════════════════════════════════════════════════ */
    function renderSpectralTool() {
        var hasDoc = api().getPageCount && api().getPageCount() > 0;
        var specItems = [], activeSpecIdx = 0;
        var baseCanvas = null, mode = 2, gain = 180, sharp = true, showOrig = false;

        bodyEl.innerHTML =
            '<div class="fx-panel">' +
                '<div class="fx-hero-card">' +
                    '<div class="fx-hero-title">🧪 Laboratorio Espectral · Rescate de Tinta Borrada</div>' +
                    '<p class="fx-hero-sub">Recupera tickets térmicos desvanecidos, firmas tenues y copias viejas en tiempo real con <strong>Blood WASM + Rust Unsharp Mask</strong>.</p>' +
                    '<div class="fx-btn-row">' +
                        (hasDoc ? '<button type="button" class="fx-btn primary" id="fxSpecCurBtn">📄 Cargar PDF abierto</button>' : '') +
                        '<label class="fx-btn secondary">📂 Cargar PDF / Foto<input type="file" id="fxSpecFile" accept="application/pdf,image/*" class="fx-file-input"></label>' +
                    '</div>' +
                    '<div id="fxSpecPageStrip" class="fx-page-strip" style="display:none;"></div>' +
                    '<div class="fx-btn-row" style="margin-top:8px;">' +
                        '<button type="button" class="fx-chip-btn active" data-spmode="2">🧾 Rescate Térmico</button>' +
                        '<button type="button" class="fx-chip-btn" data-spmode="1">🔬 Canal MIC</button>' +
                        '<button type="button" class="fx-chip-btn" data-spmode="3">🔥 Mapa ELA</button>' +
                        '<button type="button" class="fx-chip-btn" data-spmode="4">🧬 Plano LSB</button>' +
                    '</div>' +
                    '<div class="fx-slider-row">' +
                        '<label>Ganancia espectral: <strong id="fxSpecGainVal">180%</strong></label>' +
                        '<input type="range" id="fxSpecGain" min="60" max="420" value="180">' +
                    '</div>' +
                    '<div class="fx-btn-row">' +
                        '<button type="button" class="fx-chip-btn active" id="fxSpecSharpBtn">✨ Nitidez Rust: ON</button>' +
                        '<button type="button" class="fx-chip-btn" id="fxSpecCompareBtn">👁️ Ver Original</button>' +
                    '</div>' +
                '</div>' +
                '<div id="fxSpecScanBox" class="fx-result-area"></div>' +
                '<div class="fx-canvas-box"><canvas id="fxSpecCanvas"></canvas></div>' +
                '<div class="fx-btn-row">' +
                    (hasDoc ? '<button type="button" class="fx-btn primary" id="fxSpecApplyCurBtn" disabled>✓ Aplicar a págs. seleccionadas</button>' : '') +
                    '<button type="button" class="fx-btn accent" id="fxSpecAppendBtn" disabled>➕ Añadir rescatadas al PDF</button>' +
                '</div>' +
            '</div>';

        function processCanvasToUrl(srcC) {
            var tmp = document.createElement('canvas');
            tmp.width = srcC.width; tmp.height = srcC.height;
            var g = tmp.getContext('2d');
            g.drawImage(srcC, 0, 0);
            if (!showOrig) {
                var id = g.getImageData(0, 0, tmp.width, tmp.height);
                runSpectral(id.data, tmp.width, tmp.height, mode, gain);
                if (sharp && mode === 2 && window.EEnigmaTurbo && window.EEnigmaTurbo.isReady() && window.EEnigmaTurbo.applyUnsharpMask) {
                    window.EEnigmaTurbo.applyUnsharpMask(id.data, tmp.width, tmp.height, 0.75, 4);
                }
                g.putImageData(id, 0, 0);
            }
            var url = tmp.toDataURL('image/jpeg', 0.94);
            var w = tmp.width, h = tmp.height;
            disposeCanvas(tmp);
            return { url: url, width: w, height: h };
        }

        function renderSpec() {
            var out = document.getElementById('fxSpecCanvas');
            if (!out || !baseCanvas) return;
            out.width = baseCanvas.width; out.height = baseCanvas.height;
            var g = out.getContext('2d');
            g.drawImage(baseCanvas, 0, 0);
            if (!showOrig) {
                var id = g.getImageData(0, 0, out.width, out.height);
                runSpectral(id.data, out.width, out.height, mode, gain);
                if (sharp && mode === 2 && window.EEnigmaTurbo && window.EEnigmaTurbo.isReady() && window.EEnigmaTurbo.applyUnsharpMask) {
                    window.EEnigmaTurbo.applyUnsharpMask(id.data, out.width, out.height, 0.75, 4);
                }
                g.putImageData(id, 0, 0);
            }
            var b1 = document.getElementById('fxSpecApplyCurBtn');
            if (b1) {
                var wsOnly = specItems.some(function (x) { return x.isWorkspace; });
                b1.disabled = !wsOnly;
                b1.textContent = specItems.length > 1 ? ('✓ Reemplazar ' + specItems.length + ' págs. elegidas') : '✓ Reemplazar página';
            }
            var b2 = document.getElementById('fxSpecAppendBtn');
            if (b2) {
                b2.disabled = false;
                b2.textContent = specItems.length > 1 ? ('➕ Añadir ' + specItems.length + ' págs. rescatadas') : '➕ Añadir como nueva página';
            }
        }

        function syncSpecStrip() {
            var strip = document.getElementById('fxSpecPageStrip');
            if (!strip) return;
            if (specItems.length > 1) {
                strip.style.display = 'flex';
                strip.innerHTML = specItems.map(function (it, i) {
                    return '<button type="button" class="fx-chip-btn ' + (i === activeSpecIdx ? 'active' : '') + '" data-sppg="' + i + '">Pág. ' + it.pageNum + '</button>';
                }).join('');
                strip.querySelectorAll('[data-sppg]').forEach(function (btn) {
                    btn.addEventListener('click', function () {
                        activeSpecIdx = parseInt(btn.getAttribute('data-sppg'), 10);
                        baseCanvas = specItems[activeSpecIdx].canvas;
                        syncSpecStrip();
                        renderSpec();
                    });
                });
            } else {
                strip.style.display = 'none';
                strip.innerHTML = '';
            }
        }

        var scheduleSpec = rafThrottle(renderSpec);

        bodyEl.querySelectorAll('[data-spmode]').forEach(function (b) {
            b.addEventListener('click', function () {
                bodyEl.querySelectorAll('[data-spmode]').forEach(function (x) { x.classList.remove('active'); });
                b.classList.add('active');
                mode = parseInt(b.getAttribute('data-spmode'), 10);
                scheduleSpec();
            });
        });
        document.getElementById('fxSpecGain').addEventListener('input', function (e) {
            gain = parseInt(e.target.value, 10) || 180;
            document.getElementById('fxSpecGainVal').textContent = gain + '%';
            scheduleSpec();
        });
        document.getElementById('fxSpecSharpBtn').addEventListener('click', function () {
            sharp = !sharp;
            this.classList.toggle('active', sharp);
            this.textContent = sharp ? '✨ Nitidez Rust: ON' : '✨ Nitidez Rust: OFF';
            scheduleSpec();
        });
        document.getElementById('fxSpecCompareBtn').addEventListener('click', function () {
            showOrig = !showOrig;
            this.classList.toggle('active', showOrig);
            this.textContent = showOrig ? '🧪 Ver Procesado' : '👁️ Ver Original';
            scheduleSpec();
        });

        function loadAndScanSpectralItems(items, srcLabel) {
            specItems.forEach(function (it) { if (it && it.canvas) disposeCanvas(it.canvas); });
            specItems = items || [];
            activeSpecIdx = 0;
            if (!specItems.length) return;
            baseCanvas = specItems[0].canvas;
            syncSpecStrip();
            var scanBox = document.getElementById('fxSpecScanBox');
            runHackerScan(scanBox, {
                title: 'SPECTRAL.LAB // ANÁLISIS MULTIESPECTRAL UV/TÉRMICO',
                canvas: baseCanvas,
                tagPrefix: 'UV',
                logs: [
                    '[01] FUENTE: ' + srcLabel + ' · ' + specItems.length + ' pág(s) (' + baseCanvas.width + '×' + baseCanvas.height + ')',
                    '[02] MIDIENDO RANGO DINÁMICO EN CANALES AZUL/VERDE (TINTA TÉRMICA)...',
                    '[03] CALIBRANDO GANANCIA ESPECTRAL (' + gain + '%) + UNSHARP RUST...',
                    '[04] ✓ PERFIL ESPECTRAL LISTO · CONTROLES EN VIVO ACTIVOS'
                ]
            }).then(function () {
                if (scanBox) scanBox.innerHTML = '';
                renderSpec();
            });
        }

        function loadCur() {
            var src = { kind: 'workspace', name: (api().getFilename ? api().getFilename() : 'Documento') + '.pdf' };
            promptPdfPageScope(src, { toolTitle: 'Laboratorio Espectral' }).then(function (scope) {
                if (!scope || scope.cancelled) return;
                document.getElementById('fxSpecScanBox').innerHTML = '<div class="fx-loading">⏳ Cargando ' + esc(scope.labelTag) + '...</div>';
                return renderScopedPdfPagesToCanvases(src, scope, 1300).then(function (items) {
                    loadAndScanSpectralItems(items, scope.labelTag);
                });
            }).catch(function (e) { toast((e && e.message) || 'Error cargando página', 'error'); });
        }
        var cBtn = document.getElementById('fxSpecCurBtn'); if (cBtn) cBtn.addEventListener('click', loadCur);
        document.getElementById('fxSpecFile').addEventListener('change', function (e) {
            var inp = e.target;
            var f = inp.files && inp.files[0]; if (!f) return;
            document.getElementById('fxSpecScanBox').innerHTML = '<div class="fx-loading">⏳ Procesando ' + esc(f.name) + '...</div>';
            loadFileWithPdfScope(f, 1300, 'Laboratorio Espectral', false).then(function (res) {
                if (!res || res.cancelled) { document.getElementById('fxSpecScanBox').innerHTML = ''; return; }
                loadAndScanSpectralItems(res.items, res.scope ? (f.name + ' · ' + res.scope.labelTag) : f.name);
            }).catch(function (err) {
                document.getElementById('fxSpecScanBox').innerHTML = '';
                toast((err && err.message) || 'No se pudo cargar el archivo', 'error');
            }).finally(function () {
                try { inp.value = ''; } catch (err) {}
            });
        });

        var appCur = document.getElementById('fxSpecApplyCurBtn');
        if (appCur) appCur.addEventListener('click', function () {
            var updatedCount = 0;
            specItems.forEach(function (it) {
                if (!it.isWorkspace) return;
                var orig = api().getPage(it.pageIdx);
                if (!orig) return;
                var res = processCanvasToUrl(it.canvas);
                api().updatePage(it.pageIdx, Object.assign({}, orig, { dataUrl: res.url, baseDataUrl: res.url, rasterDirty: true }));
                updatedCount++;
            });
            toast('Rescate espectral aplicado a ' + updatedCount + ' página(s)', 'success');
            close();
        });
        document.getElementById('fxSpecAppendBtn').addEventListener('click', function () {
            specItems.forEach(function (it) {
                var res = processCanvasToUrl(it.canvas);
                api().appendDiagramPage({ dataUrl: res.url, baseDataUrl: res.url, width: res.width, height: res.height, rotation: 0 }, 'Rescate_Espectral');
            });
            close();
        });
        document.getElementById('fxSpecScanBox').innerHTML = '<div class="fx-alert-box info">🧪 Toca <strong>Cargar PDF abierto</strong> o <strong>Cargar PDF / Foto</strong> para elegir todo el PDF o páginas individuales.</div>';
    }

    /* ═══════════════════════════════════════════════════════════════════════════
       TOOL 7 · CENSURA FORENSE IRREVERSIBLE CON IA LOCAL (ML KIT OCR)
       ═══════════════════════════════════════════════════════════════════════════ */
    function renderRedactTool() {
        var hasDoc = api().getPageCount && api().getPageCount() > 0;
        var redItems = []; // { pageIdx, pageNum, canvas, isWorkspace, matches: [] }
        var activeRedIdx = 0;
        var externalLabel = '', redactStyle = 'black'; // 'black' | 'pixel'

        bodyEl.innerHTML =
            '<div class="fx-panel">' +
                '<div class="fx-hero-card">' +
                    '<div class="fx-hero-title">🛡️ Censura Forense Irreversible (IA Local)</div>' +
                    '<p class="fx-hero-sub">Escanea todo el PDF o páginas individuales con <strong>ML Kit OCR offline</strong> para detectar teléfonos, correos, CURP/RFC, cuentas o palabras clave, y <strong>destruye realmente los píxeles y el texto subyacente</strong>.</p>' +
                    '<div class="fx-btn-row">' +
                        (hasDoc ? '<button type="button" class="fx-chip-btn active" id="fxRedUseCurBtn">📄 Cargar PDF abierto</button>' : '') +
                        '<label class="fx-chip-btn">📂 Adjuntar PDF / Foto<input type="file" id="fxRedFile" accept="application/pdf,image/*" class="fx-file-input"></label>' +
                    '</div>' +
                    '<div id="fxRedPageStrip" class="fx-page-strip" style="display:none;"></div>' +
                    '<div class="fx-field"><label for="fxRedKw">Palabra clave adicional a censurar (opcional)</label><input type="text" id="fxRedKw" class="fx-input" placeholder="Ej: Confidencial, Salario, Nombre..."></div>' +
                    '<div class="fx-btn-row">' +
                        '<button type="button" class="fx-btn primary" id="fxRedScanBtn" disabled>🔍 Detectar datos sensibles (OCR)</button>' +
                        '<button type="button" class="fx-chip-btn active" id="fxRedStyleBtn">⬛ Estilo: Negro Sólido</button>' +
                    '</div>' +
                '</div>' +
                '<div id="fxRedList" class="fx-result-area"><div class="fx-alert-box info">🛡️ Elige <strong>Cargar PDF abierto</strong> o <strong>Adjuntar PDF / Foto</strong> para seleccionar todo el PDF o páginas individuales a censurar.</div></div>' +
                '<div class="fx-canvas-box"><canvas id="fxRedCanvas"></canvas></div>' +
                '<button type="button" class="fx-btn danger full" id="fxRedBurnBtn" disabled>🔥 Destruir Datos Seleccionados Irreversiblemente</button>' +
            '</div>';

        /* ── Clasificador Inteligente PII y Numérico (Diferencia Teléfonos vs. Años, Fechas, Cuentas, Montos, Folios y C.P.) ── */
        function hasValidPhoneNumber(rawText) {
            // 1) Eliminar primero rangos de años (2024 - 2025, 2015-2018), fechas (13/06/1999) y códigos N°/No. + paréntesis
            var cleaned = String(rawText || '')
                .replace(/\b(?:19|20)\d{2}\s*[-–—\/a]\s*(?:(?:19|20)\d{2}|actual(?:idad)?|presente)\b/gi, ' ')
                .replace(/\b(?:0?[1-9]|[12]\d|3[01])[\/.\-](?:0?[1-9]|1[0-2])[\/.\-](?:19|20)\d{2}\b/g, ' ')
                .replace(/\b(?:19|20)\d{2}[\/.\-](?:0?[1-9]|1[0-2])[\/.\-](?:0?[1-9]|[12]\d|3[01])\b/g, ' ')
                .replace(/\b(?:n[°º\.]|no\.?)\s*\d{1,4}\b/gi, ' ')
                .replace(/\b(?:c\.?p\.?)\s*\d{5}\b/gi, ' ')
                .replace(/(?:\$|MXN|USD|EUR)\s*\d[\d.,]*/gi, ' ');

            // 2) Buscar candidatos reales de teléfono: +52 922 408 9064, (55) 1234-5678, 971-239-3350, 9712393350
            var candRe = /(?:\+\d{1,3}[\s\-.]?)?(?:\(\d{2,4}\)[\s\-.]?)?\d{2,4}(?:[\s\-.]\d{2,4}){1,3}|\+?\d{10,13}/g;
            var m;
            while ((m = candRe.exec(cleaned)) !== null) {
                var tok = m[0].trim();
                var digits = tok.replace(/\D/g, '');
                // Un teléfono válido tiene entre 10 y 13 dígitos reales (nunca 8 dígitos como 2024-2025)
                if (digits.length < 10 || digits.length > 13) continue;
                // Descartar si son 12-13 dígitos sin "+" que parecen cuenta/CLABE o secuencia repetida
                if (digits.length > 10 && tok.indexOf('+') !== 0 && !/^(?:52|1|34|57|54|51|56)/.test(digits)) continue;
                // Descartar números compuestos por dos años pegados (ej. 20152018)
                if (/^(?:19|20)\d{2}(?:19|20)\d{2}/.test(digits)) continue;
                // Descartar secuencias idénticas (0000000000)
                if (/^(\d)\1{9,}$/.test(digits)) continue;
                return tok;
            }
            return null;
        }

        function classifySensitiveBlock(rawText, customKw) {
            var t = String(rawText || '').trim();
            if (!t) return null;

            // 1) Palabra clave personalizada del usuario (máxima prioridad)
            if (customKw && t.toLowerCase().indexOf(customKw) >= 0) {
                return { tag: '🔎 Palabra clave', cat: 'kw', defaultOn: true };
            }
            // 2) Correo electrónico
            if (/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(t)) {
                return { tag: '📧 Correo', cat: 'email', defaultOn: true };
            }
            // 3) CURP exacta (18 caracteres oficiales de México con fecha válida y tolerancia OCR)
            if (/\b[A-Z]{4}\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[HM][A-Z]{5}[A-Z0-9]\d\b/i.test(t)) {
                return { tag: '🪪 CURP', cat: 'id', defaultOn: true };
            }
            // 4) RFC con fecha válida (12 o 13 caracteres)
            if (/\b[A-ZÑ&]{3,4}\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[A-Z0-9]{3}\b/i.test(t)) {
                return { tag: '🧾 RFC', cat: 'id', defaultOn: true };
            }
            // 5) CLABE (18 dígitos) o Tarjeta bancaria (16 dígitos / 4x4)
            if (/\b\d{18}\b/.test(t)) {
                return { tag: '💳 CLABE', cat: 'bank', defaultOn: true };
            }
            if (/\b(?:\d{4}[\s\-]){3}\d{4}\b/.test(t) || /\b(?:4\d{15}|5[1-5]\d{14}|3[47]\d{13})\b/.test(t)) {
                return { tag: '💳 Tarjeta', cat: 'bank', defaultOn: true };
            }
            // 6) Cuenta bancaria (12 a 17 dígitos puros o explícita con palabra clave bancaria)
            if (/\b\d{12,17}\b/.test(t) || (/\b(?:cuenta|cta\.?|clabe|iban|n\.?s\.?s\.?|imss)\b/i.test(t) && /\d{8,18}/.test(t))) {
                return { tag: '🏦 Cuenta/NSS', cat: 'bank', defaultOn: true };
            }
            // 7) Teléfono REAL (estricto: 10-13 dígitos reales, excluyendo años, fechas, N° y C.P.)
            if (hasValidPhoneNumber(t)) {
                return { tag: '📱 Teléfono', cat: 'phone', defaultOn: true };
            }
            // 8) Fecha exacta (dd/mm/aaaa, aaaa-mm-dd o "13 de junio de 1999")
            if (/\b(?:0?[1-9]|[12]\d|3[01])[\/.\-](?:0?[1-9]|1[0-2])[\/.\-](?:19|20)\d{2}\b/.test(t) ||
                /\b(?:19|20)\d{2}[\/.\-](?:0?[1-9]|1[0-2])[\/.\-](?:0?[1-9]|[12]\d|3[01])\b/.test(t) ||
                /\b(?:0?[1-9]|[12]\d|3[01])\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+(?:19|20)\d{2})?\b/i.test(t)) {
                return { tag: '📅 Fecha', cat: 'date', defaultOn: true };
            }
            // 9) Periodo o rango de años (2024 - 2025, 2015-2018, 2020 - Actual) -> DESMARCADO por defecto
            if (/\b(?:19|20)\d{2}\s*[-–—\/a]\s*(?:(?:19|20)\d{2}|actual(?:idad)?|presente)\b/i.test(t)) {
                return { tag: '🗓️ Periodo/Años', cat: 'year', defaultOn: false };
            }
            // 10) Montos económicos ($15,400.00, MXN, USD) -> DESMARCADO por defecto
            if (/(?:\$|MXN|USD|EUR)\s*\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})?\b/i.test(t)) {
                return { tag: '💰 Monto', cat: 'money', defaultOn: false };
            }
            // 11) Código Postal explícito (C.P. 70600) -> DESMARCADO por defecto
            if (/\b(?:c\.?p\.?)\s*\d{5}\b/i.test(t)) {
                return { tag: '📍 C.P.', cat: 'meta', defaultOn: false };
            }
            // 12) Folio / Matrícula / Cédula / Expediente explícito -> DESMARCADO por defecto
            if (/\b(?:folio|matr[ií]cula|c[eé]dula|expediente|licencia|pasaporte)\s*[:#\-]?\s*[A-Z0-9\-]{4,18}\b/i.test(t)) {
                return { tag: '🏷️ Folio/ID', cat: 'meta', defaultOn: false };
            }
            return null;
        }

        function totalActiveMatches() {
            var n = 0;
            redItems.forEach(function (it) {
                (it.matches || []).forEach(function (m) { if (m.on) n++; });
            });
            return n;
        }

        function syncRedStrip() {
            var strip = document.getElementById('fxRedPageStrip');
            if (!strip) return;
            if (redItems.length > 1) {
                strip.style.display = 'flex';
                strip.innerHTML = redItems.map(function (it, i) {
                    var cnt = (it.matches || []).filter(function (m) { return m.on; }).length;
                    return '<button type="button" class="fx-chip-btn ' + (i === activeRedIdx ? 'active' : '') + '" data-rdpg="' + i + '">Pág. ' + it.pageNum + (cnt ? (' (' + cnt + ')') : '') + '</button>';
                }).join('');
                strip.querySelectorAll('[data-rdpg]').forEach(function (btn) {
                    btn.addEventListener('click', function () {
                        activeRedIdx = parseInt(btn.getAttribute('data-rdpg'), 10);
                        syncRedStrip();
                        renderMatchChips();
                    });
                });
            } else {
                strip.style.display = 'none';
                strip.innerHTML = '';
            }
        }

        function drawPreview() {
            var c = document.getElementById('fxRedCanvas');
            var cur = redItems[activeRedIdx];
            if (!c || !cur || !cur.canvas) return;
            c.width = cur.canvas.width; c.height = cur.canvas.height;
            var g = c.getContext('2d');
            g.drawImage(cur.canvas, 0, 0);
            (cur.matches || []).forEach(function (m) {
                if (!m.on) return;
                var rx = Math.max(0, Math.floor(m.x * c.width) - 4);
                var ry = Math.max(0, Math.floor(m.y * c.height) - 3);
                var rw = Math.min(c.width - rx, Math.ceil(m.w * c.width) + 8);
                var rh = Math.min(c.height - ry, Math.ceil(m.h * c.height) + 6);
                if (redactStyle === 'pixel' && window.EEnigmaTurbo && window.EEnigmaTurbo.isReady() && window.EEnigmaTurbo.fastPixelateRegion) {
                    var id = g.getImageData(0, 0, c.width, c.height);
                    window.EEnigmaTurbo.fastPixelateRegion(id.data, c.width, c.height, rx, ry, rw, rh, 14);
                    g.putImageData(id, 0, 0);
                } else {
                    g.fillStyle = '#050811';
                    g.fillRect(rx, ry, rw, rh);
                }
                g.strokeStyle = '#F43F5E'; g.lineWidth = 2;
                g.strokeRect(rx, ry, rw, rh);
            });
            var tot = totalActiveMatches();
            var burnBtn = document.getElementById('fxRedBurnBtn');
            burnBtn.disabled = tot === 0;
            burnBtn.textContent = tot > 0 ? ('🔥 Destruir ' + tot + ' dato(s) irreversiblemente') : '🔥 Destruir Datos Seleccionados Irreversiblemente';
        }

        function renderMatchChips() {
            var box = document.getElementById('fxRedList');
            var cur = redItems[activeRedIdx];
            if (!cur) return;
            var matches = cur.matches || [];
            if (!matches.length) {
                box.innerHTML = '<div class="fx-alert-box ok">✅ Pág. ' + cur.pageNum + ': sin patrones sensibles automáticos. ' + (totalActiveMatches() ? ('Hay ' + totalActiveMatches() + ' hallazgo(s) en otras páginas seleccionadas.') : 'Prueba escribiendo una palabra clave arriba.') + '</div>';
                drawPreview(); return;
            }
            var activePageCnt = matches.filter(function (m) { return m.on; }).length;
            var catCounts = {};
            matches.forEach(function (m) { catCounts[m.cat] = (catCounts[m.cat] || 0) + 1; });
            var catLabels = { phone: '📱 Teléfonos', email: '📧 Correos', id: '🪪 CURP/RFC', bank: '💳 Cuentas', date: '📅 Fechas', year: '🗓️ Años', money: '💰 Montos', meta: '🏷️ Folios/C.P.', kw: '🔎 Clave' };
            var catBtns = Object.keys(catCounts).map(function (c) {
                var allOn = matches.filter(function (m) { return m.cat === c; }).every(function (m) { return m.on; });
                return '<button type="button" class="fx-chip-btn ' + (allOn ? 'active' : '') + '" data-rcat="' + c + '">' + (catLabels[c] || c) + ' (' + catCounts[c] + ')</button>';
            }).join('');

            box.innerHTML =
                '<div class="fx-card">' +
                    '<div class="fx-card-head"><strong>🎯 Pág. ' + cur.pageNum + ' · ' + activePageCnt + '/' + matches.length + ' marcados para censurar</strong></div>' +
                    '<div class="fx-small-note" style="margin-bottom:6px;">Los rangos de años, montos y folios se clasifican aparte (desmarcados por defecto) para no confundirlos con teléfonos.</div>' +
                    '<div class="fx-chips" style="margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid rgba(255,255,255,0.08);">' + catBtns + '</div>' +
                    '<div class="fx-chips">' +
                        matches.map(function (m, i) {
                            return '<button type="button" class="fx-chip-btn ' + (m.on ? 'active' : '') + '" data-rmatch="' + i + '">' + esc(m.tag) + ': ' + esc(m.text.slice(0, 28)) + '</button>';
                        }).join('') +
                    '</div>' +
                '</div>';
            box.querySelectorAll('[data-rcat]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var c = b.getAttribute('data-rcat');
                    var list = matches.filter(function (m) { return m.cat === c; });
                    var nextState = !list.every(function (m) { return m.on; });
                    list.forEach(function (m) { m.on = nextState; });
                    syncRedStrip();
                    renderMatchChips();
                });
            });
            box.querySelectorAll('[data-rmatch]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var i = parseInt(b.getAttribute('data-rmatch'), 10);
                    matches[i].on = !matches[i].on;
                    syncRedStrip();
                    renderMatchChips();
                });
            });
            drawPreview();
        }

        function setLoadedRedactItems(items, label) {
            redItems.forEach(function (it) { if (it && it.canvas) disposeCanvas(it.canvas); });
            redItems = (items || []).map(function (it) {
                return Object.assign({}, it, { matches: [] });
            });
            activeRedIdx = 0;
            externalLabel = label || 'Documento';
            document.getElementById('fxRedScanBtn').disabled = redItems.length === 0;
            syncRedStrip();
            document.getElementById('fxRedList').innerHTML = '<div class="fx-alert-box info">✅ Cargado: <strong>' + esc(label) + '</strong> (' + redItems.length + ' pág(s)). Toca <strong>🔍 Detectar datos sensibles (OCR)</strong>.</div>';
            drawPreview();
        }

        var useCurRedBtn = document.getElementById('fxRedUseCurBtn');
        if (useCurRedBtn) {
            useCurRedBtn.addEventListener('click', function () {
                var src = { kind: 'workspace', name: (api().getFilename ? api().getFilename() : 'Documento') + '.pdf' };
                promptPdfPageScope(src, { toolTitle: 'Censura Forense IA' }).then(function (scope) {
                    if (!scope || scope.cancelled) return;
                    document.getElementById('fxRedList').innerHTML = '<div class="fx-loading">⏳ Cargando ' + esc(scope.labelTag) + '...</div>';
                    return renderScopedPdfPagesToCanvases(src, scope, 1300).then(function (items) {
                        setLoadedRedactItems(items, src.name + ' · ' + scope.labelTag);
                    });
                }).catch(function (e) { toast((e && e.message) || 'Error cargando páginas', 'error'); });
            });
        }

        var redFileIn = document.getElementById('fxRedFile');
        if (redFileIn) {
            redFileIn.addEventListener('change', function () {
                var f = redFileIn.files && redFileIn.files[0]; if (!f) return;
                var listEl = document.getElementById('fxRedList');
                listEl.innerHTML = '<div class="fx-loading">⏳ Cargando ' + esc(f.name) + '...</div>';
                loadFileWithPdfScope(f, 1300, 'Censura Forense IA', false).then(function (res) {
                    if (!res || res.cancelled) { listEl.innerHTML = ''; return; }
                    setLoadedRedactItems(res.items, res.scope ? (f.name + ' · ' + res.scope.labelTag) : f.name);
                }).catch(function (err) {
                    listEl.innerHTML = '<div class="fx-alert-box warn">❌ ' + esc((err && err.message) || 'No se pudo cargar el archivo') + '</div>';
                }).finally(function () {
                    try { redFileIn.value = ''; } catch (err) {}
                });
            });
        }

        document.getElementById('fxRedStyleBtn').addEventListener('click', function () {
            redactStyle = redactStyle === 'black' ? 'pixel' : 'black';
            this.textContent = redactStyle === 'black' ? '⬛ Estilo: Negro Sólido' : '▦ Estilo: Mosaico Rust WASM';
            drawPreview();
        });

        document.getElementById('fxRedScanBtn').addEventListener('click', function () {
            if (!redItems.length) { toast('Carga un PDF o imagen primero', 'info'); return; }
            var listEl = document.getElementById('fxRedList');
            var kw = (document.getElementById('fxRedKw').value || '').trim().toLowerCase();
            listEl.innerHTML = '<div class="fx-loading">🔍 Ejecutando ML Kit OCR local en ' + redItems.length + ' página(s)...</div>';

            var totalBlocks = 0, totalHits = 0;
            var chain = Promise.resolve();
            redItems.forEach(function (it, idx) {
                chain = chain.then(function () {
                    var pg = it.isWorkspace ? api().getPage(it.pageIdx) : null;
                    var ocrSrcUrl = (pg && pg.dataUrl) ? pg.dataUrl : it.canvas.toDataURL('image/jpeg', 0.90);
                    var blocksP = (pg && pg.textBlocks && pg.textBlocks.length)
                        ? Promise.resolve(pg.textBlocks)
                        : (api().runOcr ? api().runOcr(ocrSrcUrl).then(function (r) { return r.blocks || []; }) : Promise.resolve([]));
                    return blocksP.then(function (blocks) {
                        totalBlocks += blocks.length;
                        it.matches = [];
                        blocks.forEach(function (b) {
                            var t = String(b.text || '').trim();
                            if (!t) return;
                            var cls = classifySensitiveBlock(t, kw);
                            if (cls) {
                                it.matches.push({ tag: cls.tag, cat: cls.cat, text: t, x: b.x, y: b.y, w: b.w, h: b.h, on: !!cls.defaultOn });
                                totalHits++;
                            }
                        });
                    });
                });
            });

            chain.then(function () {
                var firstWithHit = 0;
                for (var k = 0; k < redItems.length; k++) { if (redItems[k].matches.length) { firstWithHit = k; break; } }
                activeRedIdx = firstWithHit;
                var previewItem = redItems[activeRedIdx];
                var piiReticles = previewItem.matches.slice(0, 6).map(function (m) {
                    return {
                        xPct: Math.max(10, Math.min(90, (m.x + m.w * 0.5) * 100)),
                        yPct: Math.max(10, Math.min(90, (m.y + m.h * 0.5) * 100)),
                        wPx: Math.max(36, Math.min(110, Math.round(m.w * 320))),
                        hPx: Math.max(18, Math.min(40, Math.round(m.h * 320))),
                        label: m.tag.replace(/^[^\wÁÉÍÓÚÑ]+/i, '').slice(0, 10).toUpperCase(),
                        cls: 'danger'
                    };
                });
                return runHackerScan(listEl, {
                    title: 'IA.REDACT // LOCALIZADOR PII OFFLINE (ML KIT)',
                    canvas: previewItem.canvas,
                    reticles: piiReticles.length ? piiReticles : undefined,
                    tagPrefix: 'OCR',
                    logs: [
                        '[01] PÁGINAS ESCANEADAS: ' + redItems.length + ' · BLOQUES OCR: ' + totalBlocks,
                        '[02] EVALUANDO PATRONES: TEL · EMAIL · CURP · RFC · CLABE · FECHAS',
                        '[03] ' + (totalHits ? ('⚠️ ' + totalHits + ' ELEMENTOS SENSIBLES FIJADOS EN COORDENADAS') : 'SIN PATRONES CRÍTICOS DETECTADOS'),
                        '[04] ✓ LISTO PARA DESTRUCCIÓN IRREVERSIBLE DE PÍXELES'
                    ]
                }).then(function () {
                    syncRedStrip();
                    renderMatchChips();
                });
            }).catch(function (err) {
                listEl.innerHTML = '<div class="fx-alert-box warn">❌ ' + esc(err.message || err) + '</div>';
            });
        });

        document.getElementById('fxRedBurnBtn').addEventListener('click', function () {
            if (!redItems.length) return;
            var burnedPages = 0, burnedZones = 0;
            redItems.forEach(function (it) {
                var active = (it.matches || []).filter(function (m) { return m.on; });
                if (!active.length) return;
                var out = document.createElement('canvas');
                out.width = it.canvas.width; out.height = it.canvas.height;
                var g = out.getContext('2d');
                g.drawImage(it.canvas, 0, 0);
                active.forEach(function (m) {
                    var rx = Math.max(0, Math.floor(m.x * out.width) - 5);
                    var ry = Math.max(0, Math.floor(m.y * out.height) - 4);
                    var rw = Math.min(out.width - rx, Math.ceil(m.w * out.width) + 10);
                    var rh = Math.min(out.height - ry, Math.ceil(m.h * out.height) + 8);
                    if (redactStyle === 'pixel' && window.EEnigmaTurbo && window.EEnigmaTurbo.isReady() && window.EEnigmaTurbo.fastPixelateRegion) {
                        var id = g.getImageData(0, 0, out.width, out.height);
                        window.EEnigmaTurbo.fastPixelateRegion(id.data, out.width, out.height, rx, ry, rw, rh, 14);
                        g.putImageData(id, 0, 0);
                    } else {
                        g.fillStyle = '#000000';
                        g.fillRect(rx, ry, rw, rh);
                    }
                });
                var url = out.toDataURL('image/jpeg', 0.94);
                var outW = out.width, outH = out.height;
                disposeCanvas(out);
                if (it.isWorkspace && api().updatePage) {
                    var orig = api().getPage(it.pageIdx);
                    api().updatePage(it.pageIdx, Object.assign({}, orig, {
                        dataUrl: url,
                        baseDataUrl: url,
                        textBlocks: null,
                        architectItems: null,
                        architectModified: false,
                        rasterDirty: true
                    }));
                } else if (api().appendDiagramPage) {
                    api().appendDiagramPage({ dataUrl: url, baseDataUrl: url, width: outW, height: outH, rotation: 0 }, (externalLabel || 'Documento') + '_Censurado');
                }
                burnedPages++;
                burnedZones += active.length;
            });
            playFx('stamp'); vib([25, 35, 25]);
            toast('🔥 ' + burnedZones + ' zona(s) censuradas irreversiblemente en ' + burnedPages + ' página(s)', 'success');
            close();
        });
    }

    /* ═══════════════════════════════════════════════════════════════════════════
       TOOL 8 · SELLO DE AUTENTICIDAD VERIFICABLE CON QR + SHA-256 OFFLINE
       ═══════════════════════════════════════════════════════════════════════════ */
    function renderSealTool() {
        var hasDoc = api().getPageCount && api().getPageCount() > 0;
        var currentSha = '';
        var sealScope = null; // { mode, pageIndices, totalPages, labelTag }

        bodyEl.innerHTML =
            '<div class="fx-panel">' +
                '<div class="fx-tabs">' +
                    '<button type="button" class="fx-tab active" data-qtab="stamp">🔏 Sellar Documento</button>' +
                    '<button type="button" class="fx-tab" data-qtab="verify">✅ Verificar Autenticidad</button>' +
                '</div>' +
                '<div id="fxSealStamp" class="fx-card">' +
                    '<div class="fx-card-head"><strong>🔏 Sello Criptográfico SHA-256 + QR Verificable</strong></div>' +
                    '<p class="fx-hero-sub">Calcula la huella criptográfica real del PDF completo o de páginas individuales y estampa una insignia ejecutiva con <strong>código QR 100% offline</strong>.</p>' +
                    (hasDoc
                        ? '<div class="fx-btn-row" style="margin-bottom:8px;">' +
                              '<button type="button" class="fx-chip-btn active" id="fxSealScopeBtn">🎯 Elegir alcance (Todo / Páginas)</button>' +
                              '<label class="fx-chip-btn">📂 Otro PDF<input type="file" id="fxSealLoadPdf" accept="application/pdf" class="fx-file-input"></label>' +
                          '</div>' +
                          '<div class="fx-small-note" id="fxSealScopeLbl" style="margin-bottom:8px;">Alcance: PDF completo (' + api().getPageCount() + ' págs.)</div>' +
                          '<div class="fx-field"><label for="fxSealSigner">Firmante / Emisor</label><input type="text" id="fxSealSigner" class="fx-input" value="EEnigma06" maxlength="32"></div>' +
                          '<div class="fx-field"><label for="fxSealCorner">Ubicación del sello QR</label>' +
                              '<select id="fxSealCorner" class="fx-input">' +
                                  '<option value="br">Esquina inferior derecha</option>' +
                                  '<option value="bl">Esquina inferior izquierda</option>' +
                                  '<option value="tr">Esquina superior derecha</option>' +
                              '</select>' +
                          '</div>' +
                          '<div class="fx-qr-preview-wrap">' +
                              '<canvas id="fxQrCanvas" width="160" height="160"></canvas>' +
                              '<div class="fx-qr-meta" id="fxQrMeta">Calculando huella SHA-256...</div>' +
                          '</div>' +
                          '<div class="fx-btn-row">' +
                              '<button type="button" class="fx-btn primary" id="fxStampCurBtn">🔏 Estampar sello en alcance</button>' +
                              '<button type="button" class="fx-btn secondary" id="fxCopySealBtn">📋 Copiar código sello</button>' +
                          '</div>'
                        : '<div class="fx-alert-box info">📂 Adjunta un PDF directamente desde tu almacenamiento para elegir todo el PDF o páginas individuales y generar su sello verificable SHA-256 + QR.</div>' +
                          '<label class="fx-btn primary full">📂 Adjuntar PDF para Sellar<input type="file" id="fxSealLoadPdf" accept="application/pdf" class="fx-file-input"></label>') +
                '</div>' +
                '<div id="fxSealVerify" class="fx-card" style="display:none;">' +
                    '<div class="fx-card-head"><strong>✅ Verificador Forense de Integridad</strong></div>' +
                    '<p class="fx-hero-sub">Pega el código del sello QR (<code>EENIGMA-SEAL|...</code>) o compara un archivo recibido contra la huella SHA-256 original.</p>' +
                    '<div class="fx-field"><label for="fxVerCode">Código de sello / SHA-256 esperado</label><input type="text" id="fxVerCode" class="fx-input fx-mono" placeholder="Pega EENIGMA-SEAL|... o SHA-256"></div>' +
                    '<div class="fx-btn-row">' +
                        (hasDoc ? '<button type="button" class="fx-btn primary" id="fxVerCurBtn">🔍 Comparar contra PDF abierto</button>' : '') +
                        '<label class="fx-btn secondary">📂 Comparar con archivo<input type="file" id="fxVerFile" accept="application/pdf,image/*" class="fx-file-input"></label>' +
                    '</div>' +
                    '<div id="fxVerOut" class="fx-result-area"></div>' +
                '</div>' +
            '</div>';

        bodyEl.querySelectorAll('[data-qtab]').forEach(function (t) {
            t.addEventListener('click', function () {
                bodyEl.querySelectorAll('[data-qtab]').forEach(function (b) { b.classList.remove('active'); });
                t.classList.add('active');
                var w = t.getAttribute('data-qtab');
                document.getElementById('fxSealStamp').style.display = w === 'stamp' ? 'block' : 'none';
                document.getElementById('fxSealVerify').style.display = w === 'verify' ? 'block' : 'none';
            });
        });

        function computeDocFingerprint(pageIndices) {
            var allPages = api().getAllPages ? api().getAllPages() : [];
            var chosen = (pageIndices && pageIndices.length)
                ? pageIndices.map(function (i) { return allPages[i]; }).filter(Boolean)
                : allPages;
            // SHA-256 criptográfico íntegro página por página (sin truncar bytes: detecta cualquier alteración en cualquier zona de la hoja)
            var enc = new TextEncoder();
            return Promise.all(chosen.map(function (p) {
                var full = String(p.baseDataUrl || p.dataUrl || '') + '|' + p.width + 'x' + p.height + '|' + (p.rotation || 0);
                return sha256Bytes(enc.encode(full));
            })).then(function (pageHashes) {
                return sha256Bytes(enc.encode('EENIGMA-FULL-V2|' + pageHashes.join(':')));
            });
        }

        function buildSealPayload() {
            var signer = ((document.getElementById('fxSealSigner') && document.getElementById('fxSealSigner').value) || 'EEnigma06').replace(/[|\r\n]/g, '').slice(0, 24);
            var n = (sealScope && sealScope.pageIndices) ? sealScope.pageIndices.length : (api().getPageCount ? api().getPageCount() : 1);
            var dt = new Date().toISOString().slice(0, 10);
            return 'EENIGMA-SEAL|' + currentSha.slice(0, 20) + '|' + n + 'P|' + dt + '|' + signer;
        }

        function refreshQrPreview() {
            if (!currentSha) return;
            var payload = buildSealPayload();
            var qc = document.getElementById('fxQrCanvas');
            if (qc) QR_ENGINE.drawOnCanvas(qc, payload, '#050811', '#FFFFFF');
            var metaEl = document.getElementById('fxQrMeta');
            if (metaEl) {
                metaEl.innerHTML =
                    '<div><strong>Código QR Verificable</strong></div>' +
                    '<div class="fx-mono" style="font-size:0.72em;word-break:break-all;">' + esc(payload) + '</div>' +
                    '<div style="font-size:0.72em;color:var(--text-muted);margin-top:4px;">SHA-256: ' + currentSha.slice(0, 24) + '…</div>';
            }
        }

        function stampPagesWithSeal(targetIndices) {
            var corner = document.getElementById('fxSealCorner').value || 'br';
            var payload = buildSealPayload();
            var chain = Promise.resolve();
            targetIndices.forEach(function (idx) {
                chain = chain.then(function () {
                    return renderAppPageToCanvas(idx, 0).then(function (c) {
                        var g = c.getContext('2d');
                        var qrSize = Math.round(Math.max(84, Math.min(165, c.width * 0.125)));
                        var pad = Math.round(c.width * 0.025);
                        var cardW = qrSize + Math.round(qrSize * 1.48);
                        var cardH = qrSize + 18;
                        var x = corner === 'bl' ? pad : (c.width - cardW - pad);
                        var y = corner === 'tr' ? pad : (c.height - cardH - pad);

                        g.save();
                        g.fillStyle = 'rgba(6, 11, 23, 0.92)';
                        g.strokeStyle = '#38BDF8';
                        g.lineWidth = Math.max(1.5, c.width * 0.0018);
                        g.beginPath();
                        if (g.roundRect) g.roundRect(x, y, cardW, cardH, 10);
                        else g.rect(x, y, cardW, cardH);
                        g.fill(); g.stroke();

                        var tmpQr = document.createElement('canvas'); tmpQr.width = qrSize; tmpQr.height = qrSize;
                        QR_ENGINE.drawOnCanvas(tmpQr, payload, '#050811', '#FFFFFF');
                        g.drawImage(tmpQr, x + 9, y + 9, qrSize, qrSize);
                        disposeCanvas(tmpQr);

                        var tx = x + qrSize + 18;
                        g.fillStyle = '#38BDF8';
                        g.font = 'bold ' + Math.round(qrSize * 0.125) + 'px sans-serif';
                        g.fillText('SELLO VERIFICADO', tx, y + Math.round(cardH * 0.30));
                        g.fillStyle = '#F8FAFC';
                        g.font = 'bold ' + Math.round(qrSize * 0.105) + 'px monospace';
                        g.fillText(currentSha.slice(0, 12), tx, y + Math.round(cardH * 0.52));
                        g.fillStyle = '#FDE68A';
                        g.font = Math.round(qrSize * 0.095) + 'px sans-serif';
                        g.fillText('EEnigmaPDF · SHA-256', tx, y + Math.round(cardH * 0.72));
                        g.fillStyle = '#94A3B8';
                        g.font = Math.round(qrSize * 0.088) + 'px sans-serif';
                        g.fillText(new Date().toISOString().slice(0, 10), tx, y + Math.round(cardH * 0.88));
                        g.restore();

                        var orig = api().getPage(idx);
                        var url = c.toDataURL('image/jpeg', 0.94);
                        disposeCanvas(c);
                        api().updatePage(idx, Object.assign({}, orig, {
                            dataUrl: url,
                            baseDataUrl: orig.baseDataUrl || orig.dataUrl,
                            rasterDirty: true
                        }));
                    });
                });
            });
            return chain.then(function () {
                playFx('stamp'); vib(20);
                toast('🔏 Sello QR + SHA-256 estampado en ' + targetIndices.length + ' página(s)', 'success');
                close();
            });
        }

        if (hasDoc) {
            computeDocFingerprint(null).then(function (sha) {
                currentSha = sha;
                refreshQrPreview();
            });
            var sIn = document.getElementById('fxSealSigner');
            if (sIn) sIn.addEventListener('input', refreshQrPreview);

            var scopeBtn = document.getElementById('fxSealScopeBtn');
            if (scopeBtn) {
                scopeBtn.addEventListener('click', function () {
                    var src = { kind: 'workspace', name: (api().getFilename ? api().getFilename() : 'Documento') + '.pdf' };
                    promptPdfPageScope(src, { toolTitle: 'Sello Criptográfico QR' }).then(function (sc) {
                        if (!sc || sc.cancelled) return;
                        sealScope = sc;
                        var lbl = document.getElementById('fxSealScopeLbl');
                        if (lbl) lbl.textContent = 'Alcance: ' + sc.labelTag;
                        computeDocFingerprint(sc.pageIndices).then(function (sha) {
                            currentSha = sha;
                            refreshQrPreview();
                        });
                    });
                });
            }

            document.getElementById('fxCopySealBtn').addEventListener('click', function () {
                var txt = buildSealPayload();
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(txt).then(function () { toast('Código de sello copiado', 'success'); });
                } else toast(txt, 'info');
            });

            document.getElementById('fxStampCurBtn').addEventListener('click', function () {
                if (sealScope && sealScope.pageIndices && sealScope.pageIndices.length) {
                    stampPagesWithSeal(sealScope.pageIndices);
                    return;
                }
                var src = { kind: 'workspace', name: (api().getFilename ? api().getFilename() : 'Documento') + '.pdf' };
                promptPdfPageScope(src, { toolTitle: 'Sello Criptográfico QR' }).then(function (sc) {
                    if (!sc || sc.cancelled) return;
                    sealScope = sc;
                    return computeDocFingerprint(sc.pageIndices).then(function (sha) {
                        currentSha = sha;
                        refreshQrPreview();
                        return stampPagesWithSeal(sc.pageIndices);
                    });
                });
            });
        }

        function checkMatch(actualSha, label, rawBytes) {
            var expectedRaw = (document.getElementById('fxVerCode').value || '').trim().toUpperCase();
            var out = document.getElementById('fxVerOut');
            var targetHash = expectedRaw;
            if (expectedRaw.indexOf('EENIGMA-SEAL|') === 0) {
                targetHash = (expectedRaw.split('|')[1] || '').trim();
            }
            var sampleBytes = rawBytes || new TextEncoder().encode(actualSha + '|' + label);
            runHackerScan(out, {
                title: 'SHA-256 // VERIFICADOR CRIPTOGRÁFICO DE INTEGRIDAD',
                hexBytes: sampleBytes,
                hexBadges: ['SHA-256', 'QR.ECC', targetHash ? 'COMPARE' : 'DIGEST'],
                logs: [
                    '[01] CALCULANDO DIGEST SHA-256 DE: ' + label,
                    '[02] BLOQUE HASH ACTUAL: ' + actualSha.slice(0, 28) + '...',
                    targetHash ? ('[03] COTEJANDO CONTRA SELLO ESPERADO: ' + targetHash.slice(0, 24) + '...') : '[03] MODO EXTRACCIÓN DE HUELLA ÚNICA...',
                    '[04] ✓ EMITIENDO VEREDICTO DE AUTENTICIDAD'
                ],
                durationMs: 1050
            }).then(function () {
                if (!expectedRaw) {
                    out.innerHTML = '<div class="fx-alert-box info">Huella SHA-256 calculada de <strong>' + esc(label) + '</strong>:<div class="fx-mono" style="margin-top:4px;word-break:break-all;">' + actualSha + '</div></div>';
                    return;
                }
                var ok = targetHash.length >= 12 && actualSha.indexOf(targetHash) === 0;
                playFx(ok ? 'xp-levelup' : 'error');
                out.innerHTML = ok
                    ? '<div class="fx-alert-box ok">✅ <strong>DOCUMENTO AUTÉNTICO E ÍNTEGRO:</strong> la huella SHA-256 coincide exactamente con el sello original.</div>'
                    : '<div class="fx-alert-box warn">⚠️ <strong>ALERTA · DOCUMENTO ALTERADO:</strong> la huella actual (<code>' + actualSha.slice(0, 20) + '</code>) NO coincide con el sello esperado (<code>' + esc(targetHash.slice(0, 20)) + '</code>).</div>';
            });
        }

        var sealLoadIn = document.getElementById('fxSealLoadPdf');
        if (sealLoadIn) {
            sealLoadIn.addEventListener('change', function () {
                var f = sealLoadIn.files && sealLoadIn.files[0]; if (!f) return;
                readFileAsArrayBuffer(f).then(function (ab) {
                    var u8 = new Uint8Array(ab);
                    var src = { kind: 'file', bytes: u8, name: f.name || 'Documento.pdf' };
                    return promptPdfPageScope(src, { toolTitle: 'Sello Criptográfico QR' }).then(function (sc) {
                        if (!sc || sc.cancelled) return;
                        return buildSubsetPdfBytes(src, sc, false).then(function (subBytes) {
                            if (api().loadPdfBytesIntoApp) {
                                return api().loadPdfBytesIntoApp(subBytes, f.name).then(function () {
                                    renderSealTool();
                                });
                            }
                        });
                    });
                }).catch(function (err) {
                    toast((err && err.message) || 'No se pudo cargar el PDF', 'error');
                }).finally(function () {
                    try { sealLoadIn.value = ''; } catch (err) {}
                });
            });
        }

        var vcBtn = document.getElementById('fxVerCurBtn');
        if (vcBtn) vcBtn.addEventListener('click', function () {
            var src = { kind: 'workspace', name: (api().getFilename ? api().getFilename() : 'Documento') + '.pdf' };
            promptPdfPageScope(src, { toolTitle: 'Verificar Integridad SHA-256' }).then(function (sc) {
                if (!sc || sc.cancelled) return;
                return computeDocFingerprint(sc.pageIndices).then(function (sha) {
                    checkMatch(sha, src.name + ' · ' + sc.labelTag);
                });
            }).catch(function (e) { toast((e && e.message) || 'Error calculando huella', 'error'); });
        });
        document.getElementById('fxVerFile').addEventListener('change', function (e) {
            var inp = e.target;
            var f = inp.files && inp.files[0]; if (!f) return;
            readFileAsArrayBuffer(f).then(function (ab) {
                var u8 = new Uint8Array(ab);
                var isPdf = /\.pdf$/i.test(f.name || '') || f.type === 'application/pdf' || hasPdfMagic(u8);
                if (!isPdf) {
                    return sha256Bytes(u8).then(function (sha) { checkMatch(sha, f.name, u8); });
                }
                var src = { kind: 'file', bytes: u8, name: f.name || 'Documento.pdf' };
                return promptPdfPageScope(src, { toolTitle: 'Verificar Integridad SHA-256' }).then(function (sc) {
                    if (!sc || sc.cancelled) return;
                    return buildSubsetPdfBytes(src, sc, false).then(function (subBytes) {
                        return sha256Bytes(subBytes).then(function (sha) {
                            checkMatch(sha, f.name + ' · ' + sc.labelTag, subBytes);
                        });
                    });
                });
            }).catch(function (err) {
                var out = document.getElementById('fxVerOut');
                if (out) out.innerHTML = '<div class="fx-alert-box warn">❌ ' + esc((err && err.message) || 'No se pudo leer el archivo') + '</div>';
            }).finally(function () {
                try { inp.value = ''; } catch (err) {}
            });
        });
    }

    /* ── Render del Hub Principal de PhoEEnix Forense ── */
    function renderHub() {
        if (activeScopeCancel) activeScopeCancel();
        hideProg();
        activeToolId = null;
        if (headerTitleEl) headerTitleEl.textContent = '🔥 PhoEEnix Forense';
        if (backBtnEl) backBtnEl.style.display = 'none';

        var bloodReady = !!(window.EEnigmaBlood && window.EEnigmaBlood.isReady());
        var rustReady = !!(window.EEnigmaTurbo && window.EEnigmaTurbo.isReady());

        bodyEl.innerHTML =
            '<div class="fx-hub-banner">' +
                '<div class="fx-hub-eyebrow">🔥 PHOENIX FORENSE · 100% LOCAL & OFFLINE</div>' +
                '<p class="fx-hub-sub">Suite de inteligencia documental, criptografía AES-256 y análisis espectral impulsada por tus motores nativos.</p>' +
                '<div class="fx-engine-pills">' +
                    '<span class="fx-eng-pill ' + (rustReady ? 'on' : '') + '">● Rust WASM</span>' +
                    '<span class="fx-eng-pill ' + (bloodReady ? 'on' : '') + '">● Blood WASM</span>' +
                    '<span class="fx-eng-pill on">● Web Crypto AES-256</span>' +
                    '<span class="fx-eng-pill on">● ML Kit OCR</span>' +
                '</div>' +
            '</div>' +
            '<div class="fx-grid">' +
                TOOLS.map(function (t) {
                    return '<button type="button" class="fx-tool-card acc-' + t.accent + '" data-fxtool="' + t.id + '">' +
                        '<div class="fx-tool-top">' +
                            '<span class="fx-tool-ico">' + t.icon + '</span>' +
                            '<span class="fx-tool-badge">' + t.badge + '</span>' +
                        '</div>' +
                        '<div class="fx-tool-title">' + t.title + '</div>' +
                        '<div class="fx-tool-desc">' + t.desc + '</div>' +
                    '</button>';
                }).join('') +
            '</div>';

        bodyEl.querySelectorAll('[data-fxtool]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                vib(14); playFx('swatch');
                openTool(btn.getAttribute('data-fxtool'));
            });
        });
    }

    function openTool(toolId) {
        if (activeScopeCancel) activeScopeCancel();
        var meta = TOOLS.filter(function (t) { return t.id === toolId; })[0];
        if (!meta) { renderHub(); return; }
        activeToolId = toolId;
        if (headerTitleEl) headerTitleEl.textContent = meta.icon + ' ' + meta.title;
        if (backBtnEl) backBtnEl.style.display = 'inline-flex';
        bodyEl.scrollTop = 0;

        if (toolId === 'xray') renderXrayTool();
        else if (toolId === 'vault') renderVaultTool();
        else if (toolId === 'stego') renderStegoTool();
        else if (toolId === 'rebuilder') renderRebuilderTool();
        else if (toolId === 'diff') renderDiffTool();
        else if (toolId === 'spectral') renderSpectralTool();
        else if (toolId === 'redact') renderRedactTool();
        else if (toolId === 'seal') renderSealTool();
    }

    function ensureDom() {
        if (modalEl) return;
        modalEl = document.getElementById('forensicsModal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'forensicsModal';
            modalEl.className = 'fx-modal';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            modalEl.setAttribute('aria-label', 'PhoEEnix Forense');
            modalEl.innerHTML =
                '<div class="fx-header">' +
                    '<div class="fx-header-left">' +
                        '<button type="button" class="fx-icon-btn" id="fxBackBtn" aria-label="Volver a PhoEEnix Forense" style="display:none;">←</button>' +
                        '<span class="fx-header-title" id="fxHeaderTitle">🔥 PhoEEnix Forense</span>' +
                    '</div>' +
                    '<button type="button" class="fx-icon-btn" id="fxCloseBtn" aria-label="Cerrar">✕</button>' +
                '</div>' +
                '<div class="fx-body" id="fxBody"></div>';
            document.body.appendChild(modalEl);
        }
        headerTitleEl = document.getElementById('fxHeaderTitle');
        backBtnEl = document.getElementById('fxBackBtn');
        bodyEl = document.getElementById('fxBody');

        document.getElementById('fxCloseBtn').onclick = close;
        backBtnEl.onclick = function () { vib(10); renderHub(); };
    }

    function open(initialToolId) {
        ensureDom();
        isOpenFlag = true;
        modalEl.classList.add('active');
        vib(16);
        if (initialToolId) openTool(initialToolId);
        else renderHub();
    }

    function close() {
        if (activeScopeCancel) activeScopeCancel();
        hideProg();
        if (!modalEl) return;
        isOpenFlag = false;
        activeToolId = null;
        modalEl.classList.remove('active');
        if (bodyEl) {
            bodyEl.querySelectorAll('canvas').forEach(disposeCanvas);
            bodyEl.innerHTML = '';
        }
    }

    function handleScopeBack() {
        if (activeScopeCancel) { activeScopeCancel(); return true; }
        return false;
    }

    function handleBack() {
        if (activeScopeCancel) { activeScopeCancel(); return true; }
        if (!isOpenFlag) return false;
        if (activeToolId) { renderHub(); return true; }
        close();
        return true;
    }

    window.EEnigmaForensics = {
        open: open,
        close: close,
        isOpen: function () { return isOpenFlag; },
        handleScopeBack: handleScopeBack,
        handleBack: handleBack
    };
})();
