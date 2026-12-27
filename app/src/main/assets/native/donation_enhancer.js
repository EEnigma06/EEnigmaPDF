/* EEnigmaPDF · Realce de Donaciones v1 · Mercado Pago · colofón de EEnigma06 */
(function () {
    if (window.__EENIGMA_DONATION_ENHANCER__) return;
    window.__EENIGMA_DONATION_ENHANCER__ = true;

    /* ── Datos del artesano ── */
    const ACCOUNT = {
        clabe: '722969017491235854',
        beneficiario: 'Edwin Eduardo Platas Gomez',
        institucion: 'Mercado Pago W'
    };

    /* ── 1. Construcción del panel de Mercado Pago ── */
    function buildMPPanel() {
        const panel = document.createElement('div');
        panel.id = 'eenigma-mp-panel';
        panel.style.cssText = `
            margin-top: 14px;
            padding: 14px;
            border-radius: 12px;
            background: linear-gradient(135deg, #009EE3 0%, #007BBF 100%);
            color: #fff;
            font-family: system-ui, -apple-system, sans-serif;
            box-shadow: 0 4px 14px rgba(0,0,0,0.25);
            display: none;
            animation: eenigmaFadeIn 0.3s ease;
        `;

        panel.innerHTML = `
            <div style="font-weight:700; font-size:15px; margin-bottom:10px; display:flex; align-items:center; gap:6px;">
                <span>💳</span> Transferencia Mercado Pago
            </div>
            <div style="font-size:13px; line-height:1.7;">
                <div style="margin-bottom:6px;"><b>CLABE:</b> <span id="eenigma-clabe">${ACCOUNT.clabe}</span>
                    <button id="eenigma-copy-btn" style="
                        margin-left:6px; padding:2px 8px; border:none; border-radius:6px;
                        background:rgba(255,255,255,0.25); color:#fff; font-size:11px; cursor:pointer;
                    ">📋 Copiar</button>
                </div>
                <div style="margin-bottom:4px;"><b>Beneficiario:</b> ${ACCOUNT.beneficiario}</div>
                <div><b>Institución:</b> ${ACCOUNT.institucion}</div>
            </div>
        `;

        /* Animación CSS inyectada una sola vez */
        if (!document.getElementById('eenigma-donation-style')) {
            const style = document.createElement('style');
            style.id = 'eenigma-donation-style';
            style.textContent = `@keyframes eenigmaFadeIn { from { opacity:0; transform:translateY(-6px); } to { opacity:1; transform:translateY(0); } }`;
            document.head.appendChild(style);
        }

        /* Botón copiar CLABE */
        panel.addEventListener('click', function(e) {
            if (e.target && e.target.id === 'eenigma-copy-btn') {
                e.stopPropagation();
                const copy = () => {
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        return navigator.clipboard.writeText(ACCOUNT.clabe);
                    }
                    const ta = document.createElement('textarea');
                    ta.value = ACCOUNT.clabe;
                    ta.style.position = 'fixed'; ta.style.opacity = '0';
                    document.body.appendChild(ta); ta.select();
                    document.execCommand('copy');
                    document.body.removeChild(ta);
                    return Promise.resolve();
                };
                copy().then(() => {
                    const btn = document.getElementById('eenigma-copy-btn');
                    if (btn) { btn.textContent = '✓ Copiado'; setTimeout(() => { btn.textContent = '📋 Copiar'; }, 1500); }
                    if (window.EEnigmaBridge) EEnigmaBridge.toast('CLABE copiada al portapapeles');
                }).catch(() => {
                    if (window.EEnigmaBridge) EEnigmaBridge.toast('No se pudo copiar');
                });
            }
        });

        return panel;
    }

    /* ── 2. Botón alternador "Mostrar/Ocultar Mercado Pago" ── */
    function buildToggleBtn(panel) {
        const btn = document.createElement('button');
        btn.id = 'eenigma-mp-toggle';
        btn.textContent = '💳 Mostrar datos Mercado Pago';
        btn.style.cssText = `
            display: block;
            width: 100%;
            max-width: 360px;
            margin: 12px auto 0;
            padding: 12px 16px;
            border: 2px solid #009EE3;
            border-radius: 30px;
            background: rgba(0, 158, 227, 0.14);
            color: var(--text-primary, #1F2937);
            font-size: 14px;
            font-weight: 700;
            cursor: pointer;
            font-family: system-ui, -apple-system, sans-serif;
            transition: background 0.2s ease, transform 0.2s ease;
        `;
        btn.addEventListener('mouseenter', () => { btn.style.background = 'rgba(0, 158, 227, 0.24)'; });
        btn.addEventListener('mouseleave', () => { btn.style.background = 'rgba(0, 158, 227, 0.14)'; });

        let visible = false;
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            visible = !visible;
            panel.style.display = visible ? 'block' : 'none';
            btn.textContent = visible ? '🙈 Ocultar datos Mercado Pago' : '💳 Mostrar datos Mercado Pago';
        });

        return btn;
    }

    /* ── 3. Inyección en el panel ☕ existente ── */
    function inject() {
        /* Buscar el enlace de PayPal (ya existe en el HTML) */
        const paypalLink = Array.from(document.querySelectorAll('a')).find(a =>
            a.href && a.href.includes('paypal.me')
        );
        if (!paypalLink) return false;

        /* El contenedor padre del enlace PayPal */
        const container = paypalLink.closest('div') || paypalLink.parentElement;
        if (!container) return false;

        /* Evitar inyección duplicada */
        if (document.getElementById('eenigma-mp-toggle')) return true;

        const mpPanel = buildMPPanel();
        const toggleBtn = buildToggleBtn(mpPanel);

        container.appendChild(toggleBtn);
        container.appendChild(mpPanel);

        console.log('[EEnigmaDonation] Panel Mercado Pago inyectado');
        return true;
    }

    /* ── 4. Esperar a que el DOM esté listo ── */
    function tryInstall() {
        if (inject()) return;
        let attempts = 0;
        const iv = setInterval(() => {
            if (inject() || ++attempts > 50) clearInterval(iv);
        }, 200);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', tryInstall);
    } else {
        tryInstall();
    }
})();