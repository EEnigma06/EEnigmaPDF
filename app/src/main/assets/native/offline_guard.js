/* EEnigmaPDF · Guardián de Librerías 100% Offline v10 · Sin CDN ni eval · colofón de EEnigma06 */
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

    function pdfjsReady() { return !!(window.pdfjsLib && window.pdfjsLib.getDocument); }
    function pdflibReady() { return !!(window.PDFLib && window.PDFLib.PDFDocument); }

    function setLocalWorker() {
        if (pdfjsReady() && window.pdfjsLib.GlobalWorkerOptions) {
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIB.worker;
        }
    }

    function loadLocalScript(url) {
        return new Promise(function (resolve) {
            var s = document.createElement('script');
            s.src = url;
            s.async = false;
            s.onload = function () { resolve(true); };
            s.onerror = function () { resolve(false); };
            (document.head || document.documentElement).appendChild(s);
        });
    }

    function ensureLibraries() {
        if (pdfjsReady() && pdflibReady()) {
            setLocalWorker();
            console.log('[EEnigmaOffline] ✓ PDF.js y pdf-lib listos (100% local)');
            return;
        }

        // Recarga exclusivamente desde assets locales empaquetados (cero CDN / cero eval)
        var jobs = [];
        if (!pdfjsReady()) {
            jobs.push(loadLocalScript(LIB.pdfjs).then(function (ok) {
                if (ok) setLocalWorker();
            }));
        }
        if (!pdflibReady()) {
            jobs.push(loadLocalScript(LIB.pdflib));
        }

        Promise.all(jobs).then(function () {
            setLocalWorker();
            if (pdfjsReady() && pdflibReady()) {
                console.log('[EEnigmaOffline] ✓ Librerías recuperadas desde assets locales');
            } else {
                console.error('[EEnigmaOffline] Faltan librerías locales: pdfjs=' + pdfjsReady() + ' pdflib=' + pdflibReady());
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ensureLibraries);
    } else {
        ensureLibraries();
    }
})();
