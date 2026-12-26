/* EEnigmaPDF · Integrador de Librerías v8 · local + fallback CDN · colofón de EEnigma06 */
(function () {
    if (window.__EENIGMA_LIB_INTEGRATOR__) return;
    window.__EENIGMA_LIB_INTEGRATOR__ = true;

    /* ═══════════════ 1. Rutas: local primero, CDN como red de seguridad ═══════════════ */
    var BASE = (function () {
        try { return new URL('./', location.href).href; } catch (e) { return '/assets/www/'; }
    })();
    var LIB = {
        pdfjs:  BASE + 'lib/pdfjs/pdf.min.js',
        worker: BASE + 'lib/pdfjs/pdf.worker.min.js',
        jspdf:  BASE + 'lib/jspdf/jspdf.umd.min.js'
    };
    var CDN = {
        pdfjs:  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
        worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
        jspdf:  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
    };

    /* ═══════════════ 2. Lectura síncrona (XHR) ═══════════════ */
    function readSync(url) {
        try {
            var x = new XMLHttpRequest();
            x.open('GET', url, false);
            x.send(null);
            return (x.status === 200 || x.status === 0) ? x.responseText : null;
        } catch (e) { return null; }
    }

    /* ═══════════════ 3. Clasificación ═══════════════ */
    function isES(src) { return !!src && /\bexport\s+(default|const|let|var|function|class)/.test(src); }
    function isHTML(src) { return !!src && /^\s*<(!doctype|html)/i.test(src); }

    /* Ejecutar UMD en contexto global */
    function execGlobal(src) {
        try { (0, eval)(src); return true; } catch (e) {
            try { var s = document.createElement('script'); s.textContent = src;
                  document.documentElement.appendChild(s); s.remove(); return true; }
            catch (e2) { return false; }
        }
    }

    /* ═══════════════ 4. Estado de globales ═══════════════ */
    function pdfjsReady() { return !!(window.pdfjsLib && window.pdfjsLib.getDocument); }
    function jspdfReady() { return !!(window.jspdf && (window.jspdf.jsPDF || typeof window.jspdf === 'function')); }

    /* ═══════════════ 5. INGESTA LOCAL (UMD síncrono) ═══════════════ */
    function ingestLocal() {
        var log = [];
        if (!pdfjsReady()) {
            var p = readSync(LIB.pdfjs);
            if (p && !isHTML(p) && !isES(p)) { execGlobal(p); log.push('pdfjs:local'); }
            else log.push('pdfjs:' + (p ? (isHTML(p) ? 'HTML' : 'ES') : 'MISSING'));
        }
        if (!jspdfReady()) {
            var j = readSync(LIB.jspdf);
            if (j && !isHTML(j) && !isES(j)) { execGlobal(j); log.push('jspdf:local'); }
            else log.push('jspdf:' + (j ? (isHTML(j) ? 'HTML' : 'ES') : 'MISSING'));
        }
        if (pdfjsReady() && window.pdfjsLib.GlobalWorkerOptions) {
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIB.worker;
        }
        return log;
    }

    /* ═══════════════ 6. INGESTA CDN (fallback asíncrono) ═══════════════ */
    function ingestCDN() {
        var jobs = [];
        if (!pdfjsReady()) {
            jobs.push(new Promise(function (resolve) {
                var s = document.createElement('script');
                s.src = CDN.pdfjs;
                s.onload = function () {
                    if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
                        window.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN.worker;
                    }
                    resolve('pdfjs:cdn');
                };
                s.onerror = function () { resolve('pdfjs:cdn-fail'); };
                document.head.appendChild(s);
            }));
        }
        if (!jspdfReady()) {
            jobs.push(new Promise(function (resolve) {
                var s = document.createElement('script');
                s.src = CDN.jspdf;
                s.onload = function () {
                    if (window.jspdf) {
                        // jsPDF CDN ya define window.jspdf
                    } else if (window.jsPDF) {
                        window.jspdf = { jsPDF: window.jsPDF };
                    }
                    resolve('jspdf:cdn');
                };
                s.onerror = function () { resolve('jspdf:cdn-fail'); };
                document.head.appendChild(s);
            }));
        }
        return Promise.all(jobs);
    }

    /* ═══════════════ 7. Guardián visual minimalista ═══════════════ */
    var toastBox = null;
    function toast(msg, ms, ok) {
        ms = ms || 3200;
        if (!toastBox) {
            toastBox = document.createElement('div');
            toastBox.style.cssText = 'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);' +
                'z-index:2147483646;max-width:92%;padding:11px 16px;border-radius:12px;font:600 13px/1.4 system-ui,sans-serif;' +
                'color:#e8eefc;background:#141821;border:1px solid #0070BA;box-shadow:0 6px 22px rgba(0,0,0,.5);' +
                'opacity:0;transition:opacity .25s;pointer-events:none;text-align:center;';
            document.documentElement.appendChild(toastBox);
        }
        toastBox.textContent = msg;
        toastBox.style.borderColor = ok ? '#00e07a' : '#f0a500';
        toastBox.style.opacity = '1';
        clearTimeout(toastBox.__t);
        toastBox.__t = setTimeout(function () { toastBox.style.opacity = '0'; }, ms);
    }

    function bannerCompact(cause) {
        var b = document.createElement('div');
        b.style.cssText = 'position:fixed;top:10px;left:10px;right:10px;z-index:2147483647;' +
            'background:#141821;color:#e8eefc;border:1px solid #ff5c5c;border-radius:12px;padding:12px 14px;' +
            'font:600 12.5px/1.5 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.5);';
        b.innerHTML = '⚠ ' + cause +
            '<div style="margin-top:8px;display:flex;gap:8px;">' +
            '<button id="eg-r" style="flex:1;border:none;border-radius:8px;padding:9px;font:700 12px system-ui;background:#0070BA;color:#fff;cursor:pointer;">🔄 Reintentar</button>' +
            '<button id="eg-c" style="flex:1;border:1px solid rgba(255,255,255,.15);border-radius:8px;padding:9px;font:600 12px system-ui;background:transparent;color:#e8eefc;cursor:pointer;">Cerrar</button></div>';
        document.documentElement.appendChild(b);
        document.getElementById('eg-r').onclick = function () { location.reload(); };
        document.getElementById('eg-c').onclick = function () { b.remove(); };
    }

    /* ═══════════════ 8. Neutralización del alert ═══════════════ */
    window.alert = function (msg) {
        var t = String(msg || '');
        if (/PDFLib no se carg|Verifica tu conexi|no se carg/i.test(t)) {
            if (pdfjsReady() && jspdfReady()) { toast('✓ Librerías integradas', 1500, true); setTimeout(function(){ location.reload(); }, 600); }
            else { toast('Integrando librerías…', 2500); }
            return;
        }
        if (t.trim()) toast(t);
    };

    /* ═══════════════ 9. Orquestación: local → CDN → banner ═══════════════ */
    var reloads = parseInt(sessionStorage.getItem('eg_reload') || '0', 10);

    function finalize(source) {
        if (pdfjsReady() && jspdfReady()) {
            sessionStorage.removeItem('eg_reload');
            toast('✓ EEnigmaPDF listo · ' + source, 2200, true);
            console.log('[EEnigmaIntegrator] ✓✓ pdfjs=' + pdfjsReady() + ' jspdf=' + jspdfReady() + ' source=' + source);
            return true;
        }
        return false;
    }

    function run() {
        var localLog = ingestLocal();
        if (finalize('local')) return;

        // Fallback CDN
        ingestCDN().then(function (results) {
            if (finalize('cdn')) return;
            // Irreparable
            if (reloads < 2) { reloads++; sessionStorage.setItem('eg_reload', String(reloads)); setTimeout(function(){ location.reload(); }, 400); }
            else {
                var j = localLog.filter(function (x) { return x.indexOf('jspdf') === 0; })[0] || 'jspdf:MISSING';
                var cause = j.indexOf('HTML') !== -1 ? 'jspdf.umd.min.js es HTML (error), no la librería.'
                          : j.indexOf('MISSING') !== -1 ? 'No se encontró jspdf.umd.min.js en assets.'
                          : 'Las librerías no se inicializaron (local ni CDN).';
                bannerCompact(cause);
            }
        });
    }

    setInterval(function () { if (!pdfjsReady() || !jspdfReady()) ingestLocal(); }, 700);
    run();
})();