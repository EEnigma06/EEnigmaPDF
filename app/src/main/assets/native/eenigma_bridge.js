/* EEnigmaPDF · puente nativo de guardado v3 · colofón de EEnigma06 */
(function () {
    if (window.__EENIGMA_BRIDGE__) return;
    window.__EENIGMA_BRIDGE__ = true;

    const toB64 = blob => new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result).split(',')[1]);
        r.onerror = rej;
        r.readAsDataURL(blob);
    });

    const KNOWN_EXT_RE = /\.(pdf|epdf|png|jpe?g|webp|svg|json|txt)$/i;

    const enviar = (b64, name) => {
        if (!window.EEnigmaBridge || !b64) return false;
        let finalName = (name && String(name).trim()) ? String(name).trim() : 'EEnigmaPDF_documento.pdf';
        if (!KNOWN_EXT_RE.test(finalName)) finalName += '.pdf';
        EEnigmaBridge.saveBase64Pdf(b64, finalName);
        return true;
    };

    const enviarBlob = (blob, name) => {
        toB64(blob).then(b64 => enviar(b64, name))
                   .catch(e => console.error('[EEnigmaBridge] blob:', e));
    };

    const enviarHref = (href, name) => {
        if (!href) return false;
        if (href.startsWith('data:')) return enviar(href.split(',')[1], name);
        if (href.startsWith('blob:')) {
            fetch(href).then(r => r.blob()).then(b => enviarBlob(b, name))
                       .catch(e => console.error('[EEnigmaBridge] fetch blob:', e));
            return true;
        }
        return false;
    };

    /* ── Mecanismo 1: clics reales de usuario sobre anclas del DOM ── */
    document.addEventListener('click', function (e) {
        const a = e.target && e.target.closest ? e.target.closest('a[download]') : null;
        if (!a || !window.EEnigmaBridge) return;
        if (enviarHref(a.href, a.getAttribute('download'))) {
            e.preventDefault(); e.stopPropagation();
        }
    }, true);

    /* ── Mecanismo 2: clics programáticos sobre anclas DESCONECTADAS del DOM
         (jspdf / FileSaver crean el <a> en el vacío: el evento nunca burbujea) ── */
    const origAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
        if (window.EEnigmaBridge &&
            this.hasAttribute && this.hasAttribute('download') &&
            (String(this.href).startsWith('blob:') || String(this.href).startsWith('data:'))) {
            enviarHref(String(this.href), this.getAttribute('download'));
            return;                       // el ancla fantasma ya no grita en el vacío
        }
        return origAnchorClick.apply(this, arguments);
    };

    /* ── Mecanismo 3: intercepción directa de jspdf.save() ── */
    function patchJspdf() {
        const J = window.jspdf && window.jspdf.jsPDF;
        if (!J || !J.prototype || J.prototype.__EENIGMA_SAVE_PATCHED__) return false;
        const origSave = J.prototype.save;
        J.prototype.save = function (filename) {
            if (window.EEnigmaBridge) {
                try {
                    const dataUri = this.output('dataurlstring');   // data:application/pdf;base64,…
                    const b64 = String(dataUri).split(',')[1];
                    if (b64 && enviar(b64, filename)) return this;
                } catch (err) { console.error('[EEnigmaBridge] save:', err); }
            }
            return origSave.apply(this, arguments);
        };
        J.prototype.__EENIGMA_SAVE_PATCHED__ = true;
        console.log('[EEnigmaBridge] jspdf.save parchado');
        return true;
    }
    patchJspdpGuard();
    function patchJspdpGuard() {
        let tries = 0;
        const iv = setInterval(function () {
            if (patchJspdf() || ++tries > 100) clearInterval(iv);
        }, 200);
        document.addEventListener('DOMContentLoaded', patchJspdf);
        window.addEventListener('load', patchJspdf);
    }
})();