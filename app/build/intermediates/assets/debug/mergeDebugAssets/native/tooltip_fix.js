/* EEnigmaPDF · Fix de Tooltips Nativos v2 · eliminación agresiva · colofón de EEnigma06 */
(function () {
    if (window.__EENIGMA_TOOLTIP_FIX__) return;
    window.__EENIGMA_TOOLTIP_FIX__ = true;

    /* ── Eliminación agresiva de todos los títulos ── */
    function removeAllTitles() {
        let count = 0;
        
        // Eliminar TODOS los atributos title del documento
        document.querySelectorAll('[title]').forEach(el => {
            el.removeAttribute('title');
            count++;
        });
        
        // También eliminar data-title y aria-label (por si acaso)
        document.querySelectorAll('[data-title]').forEach(el => {
            el.removeAttribute('data-title');
            count++;
        });
        
        document.querySelectorAll('[aria-label]').forEach(el => {
            el.removeAttribute('aria-label');
            count++;
        });
        
        if (count > 0) {
            console.log('[EEnigmaTooltipFix] ' + count + ' atributos eliminados (title/data-title/aria-label)');
        }
        return count;
    }

    /* ── Observador para elementos creados dinámicamente ── */
    function setupObserver() {
        const observer = new MutationObserver(function(mutations) {
            mutations.forEach(function(mutation) {
                // Verificar nodos añadidos
                mutation.addedNodes.forEach(function(node) {
                    if (node.nodeType === 1) { // Elemento
                        if (node.hasAttribute('title')) node.removeAttribute('title');
                        if (node.hasAttribute('data-title')) node.removeAttribute('data-title');
                        if (node.hasAttribute('aria-label')) node.removeAttribute('aria-label');
                        
                        // También buscar en hijos
                        node.querySelectorAll('[title]').forEach(el => el.removeAttribute('title'));
                        node.querySelectorAll('[data-title]').forEach(el => el.removeAttribute('data-title'));
                        node.querySelectorAll('[aria-label]').forEach(el => el.removeAttribute('aria-label'));
                    }
                });
                
                // Verificar cambios de atributos
                if (mutation.type === 'attributes' && mutation.attributeName) {
                    const el = mutation.target;
                    if (mutation.attributeName === 'title' || 
                        mutation.attributeName === 'data-title' || 
                        mutation.attributeName === 'aria-label') {
                        el.removeAttribute(mutation.attributeName);
                    }
                }
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['title', 'data-title', 'aria-label']
        });

        console.log('[EEnigmaTooltipFix] Observador activo · monitoreando cambios en el DOM');
    }

    /* ── Instalación ── */
    function install() {
        const removed = removeAllTitles();
        setupObserver();
        
        if (removed === 0) {
            console.warn('[EEnigmaTooltipFix] No se encontraron títulos al iniciar · el observador los capturará dinámicamente');
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', install);
    } else {
        install();
    }
})();