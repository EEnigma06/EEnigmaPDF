/* EEnigmaPDF · Fix de Tooltips Nativos v3 · preserva aria-label para accesibilidad · colofón de EEnigma06 */
(function () {
    if (window.__EENIGMA_TOOLTIP_FIX__) return;
    window.__EENIGMA_TOOLTIP_FIX__ = true;

    function stripTooltips(root) {
        if (!root || root.nodeType !== 1) return;
        if (root.hasAttribute('title')) {
            if (!root.hasAttribute('aria-label')) {
                var t = root.getAttribute('title');
                if (t && t.trim()) root.setAttribute('aria-label', t.trim());
            }
            root.removeAttribute('title');
        }
        if (root.hasAttribute('data-title')) root.removeAttribute('data-title');

        root.querySelectorAll('[title]').forEach(function (el) {
            if (!el.hasAttribute('aria-label')) {
                var t = el.getAttribute('title');
                if (t && t.trim()) el.setAttribute('aria-label', t.trim());
            }
            el.removeAttribute('title');
        });
        root.querySelectorAll('[data-title]').forEach(function (el) {
            el.removeAttribute('data-title');
        });
    }

    function install() {
        stripTooltips(document.body);

        var observer = new MutationObserver(function (mutations) {
            mutations.forEach(function (mutation) {
                mutation.addedNodes.forEach(function (node) {
                    if (node.nodeType === 1) stripTooltips(node);
                });
                if (mutation.type === 'attributes' &&
                    (mutation.attributeName === 'title' || mutation.attributeName === 'data-title')) {
                    var el = mutation.target;
                    if (mutation.attributeName === 'title') {
                        if (!el.hasAttribute('aria-label')) {
                            var t = el.getAttribute('title');
                            if (t && t.trim()) el.setAttribute('aria-label', t.trim());
                        }
                        el.removeAttribute('title');
                    } else {
                        el.removeAttribute('data-title');
                    }
                }
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['title', 'data-title']
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', install);
    } else {
        install();
    }
})();
