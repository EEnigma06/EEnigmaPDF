/* ============================================================================
   EEnigmaPDF — Visor Sofisticado de Lectura Pro (solo para PDFs compartidos)
   Lectura continua / página única · Zoom táctil + doble toque · Filtros
   Original / Sepia / Nocturno · Miniaturas + Ir a página · Texto/OCR ·
   Impresión Wi-Fi · Compartir · Botón principal "Editar" a pantalla principal.
   ============================================================================ */
(function () {
    'use strict';

    var root = null;
    var headerEl = null;
    var titleEl = null;
    var subtitleEl = null;
    var progressBarEl = null;
    var stageEl = null;
    var pagesWrapEl = null;
    var floatingPillEl = null;
    var dockEl = null;
    var thumbsDrawerEl = null;
    var thumbsTrackEl = null;
    var jumpInputEl = null;
    var zoomLabelEl = null;
    var modeBtnEl = null;
    var filterBtnEl = null;
    var prevBtnEl = null;
    var nextBtnEl = null;

    var isOpen = false;
    var readMode = 'scroll';        // 'scroll' | 'single'
    var colorFilter = 'original';   // 'original' | 'sepia' | 'night'
    var zoomLevel = 1.0;            // 0.65 .. 3.0
    var currentIdx = 0;
    var chromeHidden = false;
    var thumbsOpen = false;
    var scrollRaf = null;
    var renderedCount = 0;

    var ZOOM_MIN = 0.65;
    var ZOOM_MAX = 3.0;
    var ZOOM_STEP = 0.25;

    function api() {
        return window.__EENIGMA_APP_API__ || null;
    }

    function playFx(name) {
        try {
            var a = api();
            if (a && typeof a.playSound === 'function') a.playSound(name);
            else if (window.EEnigmaSound && typeof window.EEnigmaSound.play === 'function') window.EEnigmaSound.play(name);
        } catch (e) {}
    }

    function vib(ms) {
        try {
            var a = api();
            if (a && typeof a.vibrate === 'function') a.vibrate(ms);
        } catch (e) {}
    }

    function toast(msg, type) {
        var a = api();
        if (a && typeof a.toast === 'function') a.toast(msg, type || 'info');
    }

    function getPages() {
        var a = api();
        return (a && typeof a.getAllPages === 'function') ? a.getAllPages() : [];
    }

    function getFilename() {
        var a = api();
        return (a && typeof a.getFilename === 'function') ? (a.getFilename() || 'Documento PDF') : 'Documento PDF';
    }

    function clamp(v, lo, hi) {
        return Math.max(lo, Math.min(hi, v));
    }

    function initDom() {
        if (root) return true;
        root = document.getElementById('sophisticatedReader');
        if (!root) return false;

        headerEl = document.getElementById('srHeader');
        titleEl = document.getElementById('srDocTitle');
        subtitleEl = document.getElementById('srDocSub');
        progressBarEl = document.getElementById('srReadProgressBar');
        stageEl = document.getElementById('srStage');
        pagesWrapEl = document.getElementById('srPagesWrap');
        floatingPillEl = document.getElementById('srFloatingPill');
        dockEl = document.getElementById('srDock');
        thumbsDrawerEl = document.getElementById('srThumbsDrawer');
        thumbsTrackEl = document.getElementById('srThumbsTrack');
        jumpInputEl = document.getElementById('srJumpInput');
        zoomLabelEl = document.getElementById('srZoomLabel');
        modeBtnEl = document.getElementById('srModeBtn');
        filterBtnEl = document.getElementById('srFilterBtn');
        prevBtnEl = document.getElementById('srSinglePrev');
        nextBtnEl = document.getElementById('srSingleNext');

        bindEvents();
        return true;
    }

    function updateMetaLabels() {
        var list = getPages();
        var total = list.length;
        if (total === 0) return;
        currentIdx = clamp(currentIdx, 0, total - 1);

        if (titleEl) titleEl.textContent = getFilename() + '.pdf';
        if (subtitleEl) {
            var modeTxt = readMode === 'scroll' ? 'Lectura continua' : 'Página individual';
            subtitleEl.textContent = modeTxt + ' · Pág. ' + (currentIdx + 1) + ' de ' + total;
        }
        if (floatingPillEl) {
            floatingPillEl.textContent = (currentIdx + 1) + ' / ' + total;
        }
        if (progressBarEl) {
            var pct = total <= 1 ? 100 : ((currentIdx + 1) / total) * 100;
            progressBarEl.style.width = pct.toFixed(1) + '%';
        }
        if (prevBtnEl) prevBtnEl.disabled = currentIdx <= 0;
        if (nextBtnEl) nextBtnEl.disabled = currentIdx >= total - 1;
        if (jumpInputEl) {
            jumpInputEl.max = String(total);
            jumpInputEl.placeholder = '1–' + total;
        }
        highlightActiveThumb();
    }

    function highlightActiveThumb() {
        if (!thumbsTrackEl) return;
        var cards = thumbsTrackEl.querySelectorAll('.sr-thumb-item');
        for (var i = 0; i < cards.length; i++) {
            var active = i === currentIdx;
            cards[i].classList.toggle('active', active);
            if (active && thumbsOpen) {
                try { cards[i].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch (e) {}
            }
        }
    }

    function applyFilterClass() {
        if (!root) return;
        root.classList.remove('sr-filter-original', 'sr-filter-sepia', 'sr-filter-night');
        root.classList.add('sr-filter-' + colorFilter);
        if (filterBtnEl) {
            var lbl = filterBtnEl.querySelector('span');
            if (lbl) {
                lbl.textContent = colorFilter === 'original' ? 'Papel' : (colorFilter === 'sepia' ? 'Sepia' : 'Noche');
            }
            filterBtnEl.classList.toggle('active', colorFilter !== 'original');
        }
    }

    function applyModeClass() {
        if (!root) return;
        root.classList.toggle('sr-mode-single', readMode === 'single');
        root.classList.toggle('sr-mode-scroll', readMode === 'scroll');
        if (modeBtnEl) {
            var lbl = modeBtnEl.querySelector('span');
            if (lbl) lbl.textContent = readMode === 'scroll' ? 'Continuo' : '1 Página';
            modeBtnEl.classList.toggle('active', readMode === 'single');
        }
    }

    function applyZoom() {
        zoomLevel = clamp(Math.round(zoomLevel * 100) / 100, ZOOM_MIN, ZOOM_MAX);
        if (zoomLabelEl) zoomLabelEl.textContent = Math.round(zoomLevel * 100) + '%';
        if (!pagesWrapEl) return;
        var sheets = pagesWrapEl.querySelectorAll('.sr-sheet');
        var pctWidth = Math.round(zoomLevel * 100) + '%';
        for (var i = 0; i < sheets.length; i++) {
            sheets[i].style.width = pctWidth;
            sheets[i].style.maxWidth = zoomLevel > 1.01 ? 'none' : '860px';
        }
    }

    function renderSheets() {
        if (!pagesWrapEl) return;
        var list = getPages();
        renderedCount = list.length;
        pagesWrapEl.innerHTML = '';

        if (list.length === 0) return;

        if (readMode === 'single') {
            var p = list[currentIdx];
            if (!p) return;
            pagesWrapEl.appendChild(createSheetEl(p, currentIdx, list.length));
        } else {
            var frag = document.createDocumentFragment();
            for (var i = 0; i < list.length; i++) {
                frag.appendChild(createSheetEl(list[i], i, list.length));
            }
            pagesWrapEl.appendChild(frag);
        }
        applyZoom();
        updateMetaLabels();
    }

    var EMPTY_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    var WINDOW_BEFORE = 4;
    var WINDOW_AFTER = 5;

    function updateVisibleSheetWindow() {
        if (!pagesWrapEl || readMode !== 'scroll') return;
        var sheets = pagesWrapEl.querySelectorAll('.sr-sheet');
        if (sheets.length <= 12) return;
        var lo = Math.max(0, currentIdx - WINDOW_BEFORE);
        var hi = Math.min(sheets.length - 1, currentIdx + WINDOW_AFTER);
        for (var i = 0; i < sheets.length; i++) {
            var sh = sheets[i];
            var im = sh.querySelector('.sr-sheet-img');
            if (!im) continue;
            var realSrc = im.dataset.realSrc;
            if (!realSrc) continue;
            var inWindow = (i >= lo && i <= hi);
            if (inWindow) {
                if (im.dataset.loaded !== '1') {
                    im.src = realSrc;
                    im.dataset.loaded = '1';
                }
            } else if (im.dataset.loaded === '1') {
                // Conserva la altura exacta antes de liberar la textura GPU para evitar saltos de scroll
                var h = sh.offsetHeight;
                if (h > 120) sh.style.minHeight = h + 'px';
                im.src = EMPTY_PIXEL;
                im.dataset.loaded = '0';
            }
        }
    }

    function createSheetEl(pageObj, idx, total) {
        var sheet = document.createElement('article');
        sheet.className = 'sr-sheet';
        sheet.dataset.pageIndex = String(idx);

        var badge = document.createElement('div');
        badge.className = 'sr-sheet-badge';
        badge.textContent = 'Página ' + (idx + 1) + ' de ' + total;

        var img = document.createElement('img');
        img.className = 'sr-sheet-img';
        img.alt = 'Página ' + (idx + 1);
        img.draggable = false;
        img.decoding = 'async';
        img.dataset.realSrc = pageObj.dataUrl;

        var useWindow = (readMode === 'scroll' && total > 12);
        var inInitialWindow = !useWindow || (idx >= currentIdx - WINDOW_BEFORE && idx <= currentIdx + WINDOW_AFTER);
        if (inInitialWindow) {
            if (idx > 2 && readMode === 'scroll') img.loading = 'lazy';
            img.src = pageObj.dataUrl;
            img.dataset.loaded = '1';
        } else {
            sheet.style.minHeight = '460px';
            img.src = EMPTY_PIXEL;
            img.dataset.loaded = '0';
        }

        sheet.appendChild(img);
        sheet.appendChild(badge);
        return sheet;
    }

    function renderThumbs() {
        if (!thumbsTrackEl) return;
        var list = getPages();
        thumbsTrackEl.innerHTML = '';
        var frag = document.createDocumentFragment();
        for (var i = 0; i < list.length; i++) {
            (function (index, pObj) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'sr-thumb-item' + (index === currentIdx ? ' active' : '');
                btn.setAttribute('aria-label', 'Ir a página ' + (index + 1));

                var im = document.createElement('img');
                im.src = pObj.dataUrl;
                im.alt = '';
                im.loading = 'lazy';
                im.decoding = 'async';

                var num = document.createElement('span');
                num.className = 'sr-thumb-num';
                num.textContent = String(index + 1);

                btn.appendChild(im);
                btn.appendChild(num);
                btn.addEventListener('click', function () {
                    playFx('select');
                    vib(10);
                    goToPage(index, true);
                    setThumbsOpen(false);
                });
                frag.appendChild(btn);
            })(i, list[i]);
        }
        thumbsTrackEl.appendChild(frag);
    }

    function goToPage(idx, smooth) {
        var list = getPages();
        if (!list.length) return;
        currentIdx = clamp(idx, 0, list.length - 1);

        if (readMode === 'single') {
            renderSheets();
            if (stageEl) { stageEl.scrollTop = 0; stageEl.scrollLeft = 0; }
        } else {
            updateVisibleSheetWindow();
            var target = pagesWrapEl && pagesWrapEl.querySelector('.sr-sheet[data-page-index="' + currentIdx + '"]');
            if (target) {
                try {
                    target.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
                } catch (e) {
                    if (stageEl) stageEl.scrollTop = Math.max(0, target.offsetTop - 16);
                }
            }
            updateMetaLabels();
        }
    }

    function detectVisiblePageOnScroll() {
        if (!isOpen || readMode !== 'scroll' || !stageEl || !pagesWrapEl) return;
        var sheets = pagesWrapEl.querySelectorAll('.sr-sheet');
        if (!sheets.length) return;

        var stRect = stageEl.getBoundingClientRect();
        var midY = stRect.top + stRect.height * 0.42;
        var bestIdx = currentIdx;
        var bestDist = Infinity;

        for (var i = 0; i < sheets.length; i++) {
            var r = sheets[i].getBoundingClientRect();
            if (r.top <= midY && r.bottom >= midY) {
                bestIdx = i;
                break;
            }
            var d = Math.abs((r.top + r.bottom) * 0.5 - midY);
            if (d < bestDist) {
                bestDist = d;
                bestIdx = i;
            }
        }
        if (bestIdx !== currentIdx) {
            currentIdx = bestIdx;
            updateVisibleSheetWindow();
            updateMetaLabels();
        }
        if (progressBarEl && stageEl.scrollHeight > stageEl.clientHeight) {
            var ratio = stageEl.scrollTop / Math.max(1, stageEl.scrollHeight - stageEl.clientHeight);
            progressBarEl.style.width = clamp(ratio * 100, 3, 100).toFixed(1) + '%';
        }
    }

    function setChromeHidden(hidden) {
        chromeHidden = !!hidden;
        if (root) root.classList.toggle('sr-chrome-hidden', chromeHidden);
        if (chromeHidden && thumbsOpen) setThumbsOpen(false);
    }

    function setThumbsOpen(open) {
        thumbsOpen = !!open;
        if (thumbsDrawerEl) thumbsDrawerEl.classList.toggle('open', thumbsOpen);
        var btn = document.getElementById('srThumbsBtn');
        if (btn) btn.classList.toggle('active', thumbsOpen);
        if (thumbsOpen) {
            if (chromeHidden) setChromeHidden(false);
            highlightActiveThumb();
        }
    }

    function extractPageTextOrOcr() {
        var a = api();
        var list = getPages();
        var p = list[currentIdx];
        if (!a || !p) return;

        var nativeText = '';
        if (p.textBlocks && p.textBlocks.length) {
            nativeText = p.textBlocks.map(function (b) { return b.str || b.text || ''; }).join(' ').replace(/\s+/g, ' ').trim();
        }

        function showTextModal(text, sourceLabel) {
            var safe = a.escapeHtml ? a.escapeHtml(text) : text.replace(/</g, '&lt;');
            var html =
                '<div class="sr-text-meta">' + sourceLabel + ' · Página ' + (currentIdx + 1) + '</div>' +
                '<textarea class="sr-text-box" id="srExtractedText" readonly rows="10">' + safe + '</textarea>';
            a.openToolModal('🔍 Texto de la página ' + (currentIdx + 1), html, [
                { label: 'Cerrar', class: 'btn-secondary', action: 'close', handler: a.closeToolModal },
                {
                    label: 'Copiar texto',
                    class: 'btn-primary',
                    action: 'copy',
                    handler: function () {
                        var ta = document.getElementById('srExtractedText');
                        var val = ta ? ta.value : text;
                        if (navigator.clipboard && navigator.clipboard.writeText) {
                            navigator.clipboard.writeText(val).then(function () {
                                playFx('success');
                                toast('Texto copiado al portapapeles', 'success');
                                a.closeToolModal();
                            }).catch(function () {
                                if (ta) { ta.select(); document.execCommand('copy'); }
                                toast('Texto copiado', 'success');
                                a.closeToolModal();
                            });
                        } else {
                            if (ta) { ta.select(); document.execCommand('copy'); }
                            playFx('success');
                            toast('Texto copiado al portapapeles', 'success');
                            a.closeToolModal();
                        }
                    }
                }
            ]);
        }

        if (nativeText.length >= 6) {
            playFx('open');
            showTextModal(nativeText, 'Texto incrustado del PDF');
            return;
        }

        if (typeof a.runOcr === 'function') {
            toast('Analizando texto con OCR sin conexión...', 'info');
            playFx('tap');
            a.runOcr(p.dataUrl).then(function (res) {
                var txt = (res && res.fullText ? res.fullText : '').trim();
                if (!txt) {
                    toast('No se detectó texto legible en esta página', 'info');
                    return;
                }
                playFx('success');
                showTextModal(txt, 'OCR local sin conexión (ML Kit)');
            }).catch(function (err) {
                toast('No se pudo leer texto: ' + (err && err.message ? err.message : 'OCR no disponible'), 'error');
            });
        } else {
            toast('Esta página no contiene texto seleccionable', 'info');
        }
    }

    function enterEditWorkspace() {
        playFx('open');
        vib(18);
        close(true);
        toast('Modo de edición listo · Todas las herramientas disponibles', 'success');
    }

    function bindEvents() {
        var editBtn = document.getElementById('srEditModeBtn');
        var closeBtn = document.getElementById('srCloseBtn');
        var thumbsBtn = document.getElementById('srThumbsBtn');
        var thumbsCloseBtn = document.getElementById('srThumbsCloseBtn');
        var jumpGoBtn = document.getElementById('srJumpGoBtn');
        var zoomOutBtn = document.getElementById('srZoomOutBtn');
        var zoomInBtn = document.getElementById('srZoomInBtn');
        var zoomResetBtn = document.getElementById('srZoomResetBtn');
        var textBtn = document.getElementById('srTextBtn');
        var printBtn = document.getElementById('srPrintBtn');
        var shareBtn = document.getElementById('srShareBtn');

        if (editBtn) editBtn.addEventListener('click', enterEditWorkspace);
        if (closeBtn) closeBtn.addEventListener('click', enterEditWorkspace);

        if (thumbsBtn) thumbsBtn.addEventListener('click', function () {
            playFx('tap');
            vib(10);
            setThumbsOpen(!thumbsOpen);
        });
        if (thumbsCloseBtn) thumbsCloseBtn.addEventListener('click', function () {
            playFx('close');
            setThumbsOpen(false);
        });

        function handleJump() {
            if (!jumpInputEl) return;
            var n = parseInt(jumpInputEl.value, 10);
            var total = getPages().length;
            if (!n || n < 1 || n > total) {
                toast('Ingresa un número entre 1 y ' + total, 'error');
                return;
            }
            playFx('select');
            vib(12);
            goToPage(n - 1, true);
            jumpInputEl.value = '';
            setThumbsOpen(false);
        }
        if (jumpGoBtn) jumpGoBtn.addEventListener('click', handleJump);
        if (jumpInputEl) jumpInputEl.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') handleJump();
        });

        if (modeBtnEl) modeBtnEl.addEventListener('click', function () {
            readMode = readMode === 'scroll' ? 'single' : 'scroll';
            playFx('swatch');
            vib(12);
            applyModeClass();
            renderSheets();
            if (readMode === 'scroll') {
                setTimeout(function () { goToPage(currentIdx, false); }, 30);
            }
            toast(readMode === 'scroll' ? 'Modo lectura continua' : 'Modo página individual', 'info');
        });

        if (filterBtnEl) filterBtnEl.addEventListener('click', function () {
            colorFilter = colorFilter === 'original' ? 'sepia' : (colorFilter === 'sepia' ? 'night' : 'original');
            playFx('swatch');
            vib(10);
            applyFilterClass();
            var label = colorFilter === 'original' ? 'Papel original' : (colorFilter === 'sepia' ? 'Lectura cálida (Sepia)' : 'Modo nocturno');
            toast('Filtro visual: ' + label, 'info');
        });

        if (zoomOutBtn) zoomOutBtn.addEventListener('click', function () {
            playFx('tap');
            zoomLevel = clamp(zoomLevel - ZOOM_STEP, ZOOM_MIN, ZOOM_MAX);
            applyZoom();
        });
        if (zoomInBtn) zoomInBtn.addEventListener('click', function () {
            playFx('tap');
            zoomLevel = clamp(zoomLevel + ZOOM_STEP, ZOOM_MIN, ZOOM_MAX);
            applyZoom();
        });
        if (zoomResetBtn) zoomResetBtn.addEventListener('click', function () {
            playFx('tap');
            zoomLevel = 1.0;
            applyZoom();
        });

        if (prevBtnEl) prevBtnEl.addEventListener('click', function () {
            if (currentIdx > 0) { playFx('tap'); vib(10); goToPage(currentIdx - 1, false); }
        });
        if (nextBtnEl) nextBtnEl.addEventListener('click', function () {
            if (currentIdx < getPages().length - 1) { playFx('tap'); vib(10); goToPage(currentIdx + 1, false); }
        });

        if (textBtn) textBtn.addEventListener('click', extractPageTextOrOcr);

        if (printBtn) printBtn.addEventListener('click', function () {
            playFx('open');
            vib(14);
            var a = api();
            if (a && typeof a.openPrint === 'function') a.openPrint(currentIdx);
            else if (window.EEnigmaPrinter && typeof window.EEnigmaPrinter.open === 'function') window.EEnigmaPrinter.open(currentIdx);
        });

        if (shareBtn) shareBtn.addEventListener('click', function () {
            playFx('tap');
            vib(14);
            var a = api();
            if (a && typeof a.shareDocument === 'function') a.shareDocument();
        });

        // Scroll tracking fluido con RAF
        if (stageEl) {
            stageEl.addEventListener('scroll', function () {
                if (scrollRaf) return;
                scrollRaf = requestAnimationFrame(function () {
                    scrollRaf = null;
                    detectVisiblePageOnScroll();
                });
            }, { passive: true });

            // Gestos táctiles: toque simple (inmersivo), doble toque (zoom 2x), pinch-to-zoom y swipe en modo 1 página
            var lastTapAt = 0, lastTapX = 0, lastTapY = 0;
            var tapTimer = null;
            var touchStartX = 0, touchStartY = 0, touchMoved = false;
            var pinchDist0 = 0, pinchZoom0 = 1.0;

            stageEl.addEventListener('touchstart', function (e) {
                if (e.target.closest('button, input')) return;
                if (e.touches.length === 2) {
                    pinchDist0 = Math.max(1, Math.hypot(
                        e.touches[0].clientX - e.touches[1].clientX,
                        e.touches[0].clientY - e.touches[1].clientY
                    ));
                    pinchZoom0 = zoomLevel;
                    touchMoved = true;
                    return;
                }
                if (e.touches.length === 1) {
                    touchStartX = e.touches[0].clientX;
                    touchStartY = e.touches[0].clientY;
                    touchMoved = false;
                }
            }, { passive: true });

            stageEl.addEventListener('touchmove', function (e) {
                if (e.touches.length === 2 && pinchDist0 > 0) {
                    var d1 = Math.hypot(
                        e.touches[0].clientX - e.touches[1].clientX,
                        e.touches[0].clientY - e.touches[1].clientY
                    );
                    zoomLevel = clamp(pinchZoom0 * (d1 / pinchDist0), ZOOM_MIN, ZOOM_MAX);
                    applyZoom();
                    touchMoved = true;
                    return;
                }
                if (e.touches.length === 1) {
                    if (Math.abs(e.touches[0].clientX - touchStartX) > 10 || Math.abs(e.touches[0].clientY - touchStartY) > 10) {
                        touchMoved = true;
                    }
                }
            }, { passive: true });

            stageEl.addEventListener('touchend', function (e) {
                if (e.touches.length < 2) pinchDist0 = 0;
                if (e.touches.length > 0) return;
                if (e.target.closest('button, input')) return;

                var ct = e.changedTouches[0];
                if (!ct) return;

                // Swipe horizontal en modo 1 página cuando zoom <= 1.05
                if (readMode === 'single' && zoomLevel <= 1.05 && touchMoved) {
                    var dx = ct.clientX - touchStartX;
                    var dy = ct.clientY - touchStartY;
                    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.35) {
                        if (dx < 0 && currentIdx < getPages().length - 1) { playFx('tap'); vib(10); goToPage(currentIdx + 1, false); }
                        else if (dx > 0 && currentIdx > 0) { playFx('tap'); vib(10); goToPage(currentIdx - 1, false); }
                        return;
                    }
                }

                if (touchMoved) return;

                var now = Date.now();
                if (now - lastTapAt < 280 && Math.abs(ct.clientX - lastTapX) < 36 && Math.abs(ct.clientY - lastTapY) < 36) {
                    if (tapTimer) { clearTimeout(tapTimer); tapTimer = null; }
                    lastTapAt = 0;
                    zoomLevel = zoomLevel > 1.25 ? 1.0 : 1.95;
                    applyZoom();
                    playFx('tap');
                    vib(14);
                    return;
                }
                lastTapAt = now;
                lastTapX = ct.clientX;
                lastTapY = ct.clientY;
                if (tapTimer) clearTimeout(tapTimer);
                tapTimer = setTimeout(function () {
                    tapTimer = null;
                    if (thumbsOpen) setThumbsOpen(false);
                    else setChromeHidden(!chromeHidden);
                }, 260);
            }, { passive: true });
        }
    }

    function open(startIdx) {
        if (!initDom()) return false;
        var list = getPages();
        if (!list.length) return false;

        currentIdx = clamp(typeof startIdx === 'number' ? startIdx : 0, 0, list.length - 1);
        readMode = 'scroll';
        zoomLevel = 1.0;
        chromeHidden = false;
        thumbsOpen = false;

        applyModeClass();
        applyFilterClass();
        setChromeHidden(false);
        setThumbsOpen(false);
        renderSheets();
        renderThumbs();

        root.classList.add('active');
        root.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        isOpen = true;

        setTimeout(function () {
            goToPage(currentIdx, false);
        }, 40);

        playFx('open');
        vib(16);
        return true;
    }

    function close(silent) {
        if (!isOpen || !root) return;
        setThumbsOpen(false);
        setChromeHidden(false);
        root.classList.remove('active');
        root.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        if (pagesWrapEl) pagesWrapEl.innerHTML = '';
        if (thumbsTrackEl) thumbsTrackEl.innerHTML = '';
        isOpen = false;
        if (!silent) playFx('close');
    }

    function refresh() {
        if (!isOpen) return;
        var list = getPages();
        if (!list.length) { close(true); return; }
        renderSheets();
        renderThumbs();
    }

    function handleBack() {
        if (!isOpen) return false;
        if (thumbsOpen) {
            setThumbsOpen(false);
            playFx('close');
            return true;
        }
        enterEditWorkspace();
        return true;
    }

    window.EEnigmaReader = {
        open: open,
        close: close,
        refresh: refresh,
        isOpen: function () { return isOpen; },
        handleBack: handleBack
    };
})();
