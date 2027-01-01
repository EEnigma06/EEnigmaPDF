/* EEnigmaPDF · Fix de Tooltips Nativos v4 · batching por frame + preserva aria-label · colofón de EEnigma06 */
(function () {
    if (window.__EENIGMA_TOOLTIP_FIX__) return;
    window.__EENIGMA_TOOLTIP_FIX__ = true;

    function cleanOne(el) {
        if (!el || el.nodeType !== 1) return;
        if (el.hasAttribute('title')) {
            if (!el.hasAttribute('aria-label')) {
                var t = el.getAttribute('title');
                if (t && t.trim()) el.setAttribute('aria-label', t.trim());
            }
            el.removeAttribute('title');
        }
        if (el.hasAttribute('data-title')) {
            el.removeAttribute('data-title');
        }
    }

    function stripTooltips(root) {
        if (!root || root.nodeType !== 1) return;
        cleanOne(root);
        if (!root.firstElementChild) return;
        var list = root.querySelectorAll('[title],[data-title]');
        for (var i = 0; i < list.length; i++) {
            cleanOne(list[i]);
        }
    }

    function install() {
        stripTooltips(document.body);

        var pending = [];
        var rafId = 0;

        function flush() {
            rafId = 0;
            var batch = pending;
            pending = [];
            for (var i = 0; i < batch.length; i++) {
                var node = batch[i];
                if (node && node.isConnected) stripTooltips(node);
            }
        }

        function enqueue(el) {
            if (!el || el.nodeType !== 1) return;
            pending.push(el);
            if (!rafId) rafId = requestAnimationFrame(flush);
        }

        var observer = new MutationObserver(function (mutations) {
            for (var m = 0; m < mutations.length; m++) {
                var mut = mutations[m];
                if (mut.type === 'attributes') {
                    cleanOne(mut.target);
                    continue;
                }
                var added = mut.addedNodes;
                for (var j = 0; j < added.length; j++) {
                    var n = added[j];
                    if (n.nodeType === 1) {
                        if (n.hasAttribute('title') || n.hasAttribute('data-title') || n.firstElementChild) {
                            enqueue(n);
                        }
                    }
                }
            }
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
