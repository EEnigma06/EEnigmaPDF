/* EEnigmaPDF · Áreas Seguras v1 · respeta barras del sistema · colofón de EEnigma06 */
(function () {
    if (window.__EENIGMA_SAFE_AREA__) return;
    window.__EENIGMA_SAFE_AREA__ = true;

    /* ── 1. Detección de alturas de barras del sistema ── */
    function getSystemBars() {
        var top = 0, bottom = 0;
        
        // Método 1: CSS env() (iOS y Android moderno)
        try {
            var style = getComputedStyle(document.documentElement);
            var topEnv = style.getPropertyValue('--sat');
            var bottomEnv = style.getPropertyValue('--sab');
            if (topEnv && topEnv !== '0px') top = parseFloat(topEnv);
            if (bottomEnv && bottomEnv !== '0px') bottom = parseFloat(bottomEnv);
        } catch (e) {}

        // Método 2: window.visualViewport (Android Chrome)
        if (window.visualViewport) {
            var vp = window.visualViewport;
            var screenHeight = window.screen.height;
            var vpHeight = vp.height;
            var vpOffsetTop = vp.offsetTop;
            
            // Barra de estado = offset del viewport
            if (vpOffsetTop > 0 && top === 0) top = vpOffsetTop;
            
            // Barra de navegación = diferencia entre pantalla y viewport
            var navBar = screenHeight - vpHeight - vpOffsetTop;
            if (navBar > 0 && bottom === 0) bottom = navBar;
        }

        // Método 3: Fallback por diferencia de altura
        if (top === 0 && bottom === 0) {
            var docHeight = document.documentElement.clientHeight;
            var winHeight = window.innerHeight;
            if (docHeight < winHeight) {
                var diff = winHeight - docHeight;
                top = Math.floor(diff / 2);
                bottom = Math.ceil(diff / 2);
            }
        }

        return { top: Math.round(top), bottom: Math.round(bottom) };
    }

    /* ── 2. Aplicar padding al contenedor principal ── */
    function applySafeArea() {
        var bars = getSystemBars();
        if (bars.top === 0 && bars.bottom === 0) return;

        // Variables CSS para uso global
        document.documentElement.style.setProperty('--safe-top', bars.top + 'px');
        document.documentElement.style.setProperty('--safe-bottom', bars.bottom + 'px');

        // Ajustar contenedor principal (body o #app)
        var main = document.body;
        if (bars.top > 0) {
            main.style.paddingTop = bars.top + 'px';
        }
        if (bars.bottom > 0) {
            main.style.paddingBottom = bars.bottom + 'px';
        }

        // Ajustar elementos fixed (menús laterales, header, footer)
        document.querySelectorAll('[style*="position: fixed"], [style*="position:fixed"]').forEach(function (el) {
            var style = el.getAttribute('style') || '';
            if (style.indexOf('top: 0') !== -1 || style.indexOf('top:0') !== -1) {
                el.style.top = bars.top + 'px';
            }
            if (style.indexOf('bottom: 0') !== -1 || style.indexOf('bottom:0') !== -1) {
                el.style.bottom = bars.bottom + 'px';
            }
        });

        console.log('[EEnigmaSafeArea] barras detectadas · top: ' + bars.top + 'px · bottom: ' + bars.bottom + 'px');
    }

    /* ── 3. Inyectar CSS base para safe areas ── */
    function injectCSS() {
        if (document.getElementById('eenigma-safe-style')) return;
        var css = document.createElement('style');
        css.id = 'eenigma-safe-style';
        css.textContent = `
            /* Variables de áreas seguras */
            :root {
                --safe-top: env(safe-area-inset-top, 0px);
                --safe-bottom: env(safe-area-inset-bottom, 0px);
                --safe-left: env(safe-area-inset-left, 0px);
                --safe-right: env(safe-area-inset-right, 0px);
            }
            
            /* Altura dinámica del viewport */
            html, body {
                height: 100dvh;
                min-height: 100dvh;
                overflow-x: hidden;
            }
            
            /* Contenedor principal centrado */
            #app, .app-container, main {
                max-height: calc(100dvh - var(--safe-top) - var(--safe-bottom));
                margin-top: var(--safe-top);
                margin-bottom: var(--safe-bottom);
            }
            
            /* Elementos fixed respetan las barras */
            .header, .top-bar, [class*="header"] {
                top: var(--safe-top) !important;
            }
            .footer, .bottom-bar, [class*="footer"] {
                bottom: var(--safe-bottom) !important;
            }
        `;
        document.head.appendChild(css);
    }

    /* ── 4. Escuchar cambios de orientación y redimensionamiento ── */
    function setupListeners() {
        var resizeTimer = null;
        window.addEventListener('resize', function () {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(applySafeArea, 200);
        });

        if (screen.orientation) {
            screen.orientation.addEventListener('change', function () {
                setTimeout(applySafeArea, 300);
            });
        }

        // VisualViewport API (Android Chrome)
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', function () {
                setTimeout(applySafeArea, 100);
            });
        }
    }

    /* ── 5. Instalación ── */
    function install() {
        injectCSS();
        applySafeArea();
        setupListeners();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', install);
    } else {
        install();
    }
})();