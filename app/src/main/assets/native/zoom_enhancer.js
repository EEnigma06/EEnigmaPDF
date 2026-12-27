/* EEnigmaPDF · Realce de Zoom v1 · capa sobre setupViewerGestures · colofón de EEnigma06 */
(function () {
    if (window.__EENIGMA_ZOOM_ENHANCER__ || window.__EENIGMA_BUILTIN_GESTURES__) return;
    window.__EENIGMA_ZOOM_ENHANCER__ = true;

    /* ── Configuración de oro ── */
    const CONF = {
        min: 25,           // zoom mínimo (%)
        max: 1200,         // zoom máximo (%)
        smoothing: 0.35,   // 0..1 · mayor = más nervio · menor = más seda
        doubleTap: 250,    // zoom del doble toque (%)
        doubleTapWindow: 300,  // ventana temporal (ms)
        doubleTapRadius: 30    // radio de tolerancia (px)
    };

    /* ── 1. Parche a setZoom: suavizado exponencial + límites ── */
    let smoothedZoom = 100;
    let rafZoom = 0;
    let suppressSetZoom = false;

    function applySmoothedZoom(zoom, x, y) {
        rafZoom = 0;
        suppressSetZoom = true;
        try {
            window.setZoom(zoom, x, y);
        } finally {
            suppressSetZoom = false;
        }
    }

    function scheduleSmoothed() {
        if (!rafZoom) {
            rafZoom = requestAnimationFrame(() => {
                applySmoothedZoom(smoothedZoom, lastZoomX, lastZoomY);
            });
        }
    }

    let lastZoomX = 0, lastZoomY = 0;

    // Guardamos la setZoom original
    const originalSetZoom = window.setZoom;
    if (originalSetZoom && typeof originalSetZoom === 'function') {
        window.setZoom = function(zoom, x, y) {
            // Si el llamado viene de nuestro propio suavizado, dejarlo pasar
            if (suppressSetZoom) {
                return originalSetZoom.call(this, zoom, x, y);
            }
            // Aplicar límites
            const clamped = Math.min(CONF.max, Math.max(CONF.min, zoom));
            // Suavizado exponencial hacia el objetivo
            smoothedZoom += (clamped - smoothedZoom) * CONF.smoothing;
            lastZoomX = x || 0;
            lastZoomY = y || 0;
            scheduleSmoothed();
        };
        console.log('[EEnigmaZoomEnhancer] setZoom parchado con suavizado');
    }

    /* ── 2. Doble toque en el visor ── */
    let lastTapTime = 0;
    let lastTapX = 0, lastTapY = 0;

    function onViewerReady() {
        const viewerBody = document.getElementById('viewerBody') || document.getElementById('viewer-body');
        if (!viewerBody) return false;

        viewerBody.addEventListener('touchstart', function(e) {
            if (e.touches.length !== 1) return;
            const touch = e.touches[0];
            const x = touch.clientX;
            const y = touch.clientY;
            const now = Date.now();

            const isDouble = (now - lastTapTime < CONF.doubleTapWindow) &&
                             (Math.abs(x - lastTapX) < CONF.doubleTapRadius) &&
                             (Math.abs(y - lastTapY) < CONF.doubleTapRadius);

            if (isDouble) {
                e.preventDefault();
                e.stopPropagation();
                // Si ya está ampliado, volver a 100%; si no, ir al doubleTap
                const currentZoom = (typeof viewerZoom !== 'undefined') ? viewerZoom : 100;
                const target = currentZoom > 105 ? 100 : CONF.doubleTap;
                // Llamar directamente a la original para evitar bucle de suavizado
                suppressSetZoom = true;
                try {
                    originalSetZoom(target, x, y);
                } finally {
                    suppressSetZoom = false;
                }
                smoothedZoom = target;
                lastTapTime = 0;
            } else {
                lastTapTime = now;
                lastTapX = x;
                lastTapY = y;
            }
        }, { passive: false, capture: true });

        console.log('[EEnigmaZoomEnhancer] doble toque activado en viewer-body');
        return true;
    }

    /* ── 3. Esperar a que el visor esté listo ── */
    function tryInstall() {
        if (onViewerReady()) return;
        // Reintentar hasta 50 veces (10 segundos)
        let attempts = 0;
        const iv = setInterval(() => {
            if (onViewerReady() || ++attempts > 50) clearInterval(iv);
        }, 200);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', tryInstall);
    } else {
        tryInstall();
    }
})();