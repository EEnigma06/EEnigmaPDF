/* EEnigmaPDF · Realce de Donaciones v1 · Mercado Pago · colofón de EEnigma06 */
(function () {
    if (window.__EENIGMA_DONATION_ENHANCER__) return;
    window.__EENIGMA_DONATION_ENHANCER__ = true;

    /* ── Datos del artesano ── */
    const ACCOUNT = {
        clabe: '722969017491235854',
        beneficiario: 'Edwin Eduardo Platas Gomez',
        institucion: 'Mercado Pago W',
        concepto: 'Invitame una Coquita',
        referencia: '130699',
        qrSrc: './img/mercadopago_qr.png'
    };

    /* ── 1. Construcción del panel de Mercado Pago ── */
    function buildMPPanel() {
        const panel = document.createElement('div');
        panel.id = 'eenigma-mp-panel';
        panel.style.cssText = `
            margin: 14px auto 0;
            max-width: 380px;
            padding: 16px;
            border-radius: 14px;
            background: linear-gradient(145deg, #009EE3 0%, #006DAA 100%);
            color: #fff;
            font-family: system-ui, -apple-system, sans-serif;
            box-shadow: 0 8px 24px rgba(0, 110, 170, 0.35);
            display: none;
            text-align: center;
            animation: eenigmaFadeIn 0.28s ease;
        `;

        panel.innerHTML = `
            <div style="font-weight:800; font-size:15px; margin-bottom:12px; display:flex; align-items:center; justify-content:center; gap:7px;">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3h-3M14 20h6"/></svg>
                <span>Mercado Pago · QR y Transferencia</span>
            </div>
            <div style="background:#fff; border-radius:12px; padding:10px; display:inline-block; box-shadow:0 4px 14px rgba(0,0,0,0.22); margin-bottom:12px;">
                <img src="${ACCOUNT.qrSrc}" alt="Código QR Mercado Pago" style="display:block; width:190px; height:190px; border-radius:6px; image-rendering:pixelated;" />
                <div style="color:#0D0F14; font-size:11px; font-weight:700; margin-top:6px;">Escanea desde Mercado Pago o tu app bancaria</div>
            </div>
            <div style="font-size:13px; line-height:1.65; text-align:left; background:rgba(0,0,0,0.16); padding:10px 12px; border-radius:10px;">
                <div style="margin-bottom:5px; display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap;">
                    <span><b>CLABE:</b> <span id="eenigma-clabe" style="font-family:ui-monospace,monospace;">${ACCOUNT.clabe}</span></span>
                    <button id="eenigma-copy-btn" type="button" style="
                        padding:3px 9px; border:1px solid rgba(255,255,255,0.4); border-radius:7px;
                        background:rgba(255,255,255,0.2); color:#fff; font-size:11px; font-weight:700; cursor:pointer;
                    ">Copiar</button>
                </div>
                <div style="margin-bottom:3px;"><b>Beneficiario:</b> ${ACCOUNT.beneficiario}</div>
                <div style="margin-bottom:3px;"><b>Institución:</b> ${ACCOUNT.institucion}</div>
                <div style="margin-bottom:3px;"><b>Concepto:</b> ${ACCOUNT.concepto}</div>
                <div><b>Referencia:</b> ${ACCOUNT.referencia}</div>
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
        btn.textContent = '💙 Mostrar QR y datos Mercado Pago';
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
            btn.textContent = visible ? 'Ocultar Mercado Pago' : '💙 Mostrar QR y datos Mercado Pago';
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