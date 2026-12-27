/* EEnigmaPDF · Guardián de Librerías Offline v9 · PDF.js + pdf-lib · colofón de EEnigma06 */
(function () {
    if (window.__EENIGMA_LIB_INTEGRATOR__) return;
    window.__EENIGMA_LIB_INTEGRATOR__ = true;

    var BASE = (function () {
        try { return new URL('./', location.href).href; } catch (e) { return '/assets/www/'; }
    })();

    var LIB = {
        pdfjs:  BASE + 'lib/pdfjs/pdf.min.js',
        worker: BASE + 'lib/pdfjs/pdf.worker.min.js',
        pdflib: BASE + 'lib/pdf-lib/pdf-lib.min.js'
    };

    var CDN = {
        pdfjs:  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
        worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
        pdflib: 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js'
    };

    function pdfjsReady() { return !!(window.pdfjsLib && window.pdfjsLib.getDocument); }
    function pdflibReady() { return !!(window.PDFLib && window.PDFLib.PDFDocument); }

    function setLocalWorker() {
        if (pdfjsReady() && window.pdfjsLib.GlobalWorkerOptions) {
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIB.worker;
        }
    }

    function readSync(url) {
        try {
            var x = new XMLHttpRequest();
            x.open('GET', url, false);
            x.send(null);
            return (x.status === 200 || x.status === 0) ? x.responseText : null;
        } catch (e) { return null; }
    }

    function isHTML(src) { return !!src && /^\s*<(!doctype|html)/i.test(src); }

    function execGlobal(src) {
        try { (0, eval)(src); return true; } catch (e) {
            try {
                var s = document.createElement('script');
                s.textContent = src;
                (document.head || document.documentElement).appendChild(s);
                s.remove();
                return true;
            } catch (e2) { return false; }
        }
    }

    function loadScriptAsync(url) {
        return new Promise(function (resolve) {
            var s = document.createElement('script');
            s.src = url;
            s.onload = function () { resolve(true); };
            s.onerror = function () { resolve(false); };
            (document.head || document.documentElement).appendChild(s);
        });
    }

    function ensureLibraries() {
        if (pdfjsReady() && pdflibReady()) {
            setLocalWorker();
            console.log('[EEnigmaOffline] ✓ PDF.js y pdf-lib listos (local)');
            return;
        }

        // Intento síncrono local si faltó alguno tras cargar el DOM
        if (!pdfjsReady()) {
            var p = readSync(LIB.pdfjs);
            if (p && !isHTML(p)) execGlobal(p);
        }
        if (!pdflibReady()) {
            var l = readSync(LIB.pdflib);
            if (l && !isHTML(l)) execGlobal(l);
        }
        setLocalWorker();

        if (pdfjsReady() && pdflibReady()) {
            console.log('[EEnigmaOffline] ✓ Librerías recuperadas desde assets locales');
            return;
        }

        // Último recurso: fallback CDN solo si el activo local no está disponible
        var jobs = [];
        if (!pdfjsReady()) {
            jobs.push(loadScriptAsync(CDN.pdfjs).then(function (ok) {
                if (ok && pdfjsReady() && window.pdfjsLib.GlobalWorkerOptions) {
                    window.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN.worker;
                }
            }));
        }
        if (!pdflibReady()) {
            jobs.push(loadScriptAsync(CDN.pdflib));
        }

        Promise.all(jobs).then(function () {
            if (pdfjsReady() && pdflibReady()) {
                console.log('[EEnigmaOffline] ✓ Librerías recuperadas vía CDN');
            } else {
                console.error('[EEnigmaOffline] Faltan librerías: pdfjs=' + pdfjsReady() + ' pdflib=' + pdflibReady());
            }
        });
    }

    // Esperar a que los <script src="./lib/..."> nativos de index.html terminen de cargarse
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ensureLibraries);
    } else {
        ensureLibraries();
    }
})();
