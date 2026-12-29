/* EEnigmaPDF · Realce de Donaciones v3 · Botón "Apoya Mi Proyecto" expandible · PayPal QR + Mercado Pago QR */
(function () {
    if (window.__EENIGMA_DONATION_ENHANCER__) return;
    window.__EENIGMA_DONATION_ENHANCER__ = true;

    const PAYPAL = {
        url: 'https://paypal.me/EEnigmaCeroseis',
        displayUrl: 'paypal.me/EEnigmaCeroseis',
        beneficiario: 'Edwin Eduardo Platas',
        qrSrc: './img/paypal_qr.jpg'
    };

    const MP = {
        url: 'https://mpago.li/11P8o6i',
        displayUrl: 'mpago.li/11P8o6i',
        clabe: '722969017491235854',
        beneficiario: 'Edwin Eduardo Platas Gomez',
        institucion: 'Mercado Pago W',
        concepto: 'Invitame una Coquita',
        referencia: '130699',
        qrSrc: './img/mercadopago_qr.png'
    };

    function copyText(text, btn, defaultLabel, toastMsg) {
        const doCopy = () => {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                return navigator.clipboard.writeText(text);
            }
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            return Promise.resolve();
        };
        doCopy().then(() => {
            if (btn) {
                btn.textContent = '✓ Copiado';
                setTimeout(() => { btn.textContent = defaultLabel; }, 1500);
            }
            if (window.EEnigmaBridge) EEnigmaBridge.toast(toastMsg);
        }).catch(() => {
            if (window.EEnigmaBridge) EEnigmaBridge.toast('No se pudo copiar');
        });
    }

    function ensureStyle() {
        if (document.getElementById('eenigma-donation-style')) return;
        const style = document.createElement('style');
        style.id = 'eenigma-donation-style';
        style.textContent = `@keyframes eenigmaFadeIn { from { opacity:0; transform:translateY(-6px); } to { opacity:1; transform:translateY(0); } }`;
        document.head.appendChild(style);
    }

    function buildPayPalPanel() {
        const panel = document.createElement('div');
        panel.id = 'eenigma-pp-panel';
        panel.style.cssText = `
            margin: 12px auto 0;
            max-width: 380px;
            padding: 16px;
            border-radius: 14px;
            background: linear-gradient(145deg, #0070BA 0%, #003087 100%);
            color: #fff;
            font-family: system-ui, -apple-system, sans-serif;
            box-shadow: 0 8px 24px rgba(0, 48, 135, 0.38);
            display: none;
            text-align: center;
            animation: eenigmaFadeIn 0.25s ease;
        `;

        panel.innerHTML = `
            <div style="font-weight:800; font-size:15px; margin-bottom:12px; display:flex; align-items:center; justify-content:center; gap:7px;">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3h-3M14 20h6"/></svg>
                <span>PayPal · Código QR y Enlace</span>
            </div>
            <div style="background:#fff; border-radius:12px; padding:12px; display:flex; flex-direction:column; align-items:center; justify-content:center; width:fit-content; max-width:100%; margin:0 auto 12px; box-shadow:0 4px 14px rgba(0,0,0,0.22);">
                <img src="${PAYPAL.qrSrc}" alt="Código QR PayPal" style="display:block; width:200px; height:auto; margin:0 auto; border-radius:8px;" />
                <div style="color:#0D0F14; font-size:11px; font-weight:700; margin-top:6px; text-align:center;">Escanea desde PayPal o tu cámara</div>
            </div>
            <div style="font-size:13px; line-height:1.65; text-align:left; background:rgba(0,0,0,0.18); padding:10px 12px; border-radius:10px;">
                <div style="margin-bottom:6px; display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap;">
                    <span><b>Enlace:</b> <span style="font-family:ui-monospace,monospace;">${PAYPAL.displayUrl}</span></span>
                    <button id="eenigma-pp-copy-btn" type="button" style="
                        padding:3px 9px; border:1px solid rgba(255,255,255,0.4); border-radius:7px;
                        background:rgba(255,255,255,0.2); color:#fff; font-size:11px; font-weight:700; cursor:pointer;
                    ">Copiar</button>
                </div>
                <div style="margin-bottom:10px;"><b>Titular:</b> ${PAYPAL.beneficiario}</div>
                <button id="eenigma-pp-open-btn" type="button" style="
                    width:100%; padding:9px 12px; border:none; border-radius:9px;
                    background:#fff; color:#003087; font-size:13px; font-weight:800; cursor:pointer;
                ">Abrir enlace de PayPal →</button>
            </div>
        `;

        panel.addEventListener('click', function (e) {
            if (!e.target) return;
            if (e.target.id === 'eenigma-pp-copy-btn') {
                e.stopPropagation();
                copyText(PAYPAL.url, e.target, 'Copiar', 'Enlace de PayPal copiado');
            } else if (e.target.id === 'eenigma-pp-open-btn') {
                e.stopPropagation();
                if (window.EEnigmaBridge && typeof window.EEnigmaBridge.openDonation === 'function') {
                    window.EEnigmaBridge.openDonation();
                } else {
                    window.open(PAYPAL.url, '_blank', 'noopener');
                }
            }
        });

        return panel;
    }

    function buildMPPanel() {
        const panel = document.createElement('div');
        panel.id = 'eenigma-mp-panel';
        panel.style.cssText = `
            margin: 12px auto 0;
            max-width: 380px;
            padding: 16px;
            border-radius: 14px;
            background: linear-gradient(145deg, #009EE3 0%, #006DAA 100%);
            color: #fff;
            font-family: system-ui, -apple-system, sans-serif;
            box-shadow: 0 8px 24px rgba(0, 110, 170, 0.35);
            display: none;
            text-align: center;
            animation: eenigmaFadeIn 0.25s ease;
        `;

        panel.innerHTML = `
            <div style="font-weight:800; font-size:15px; margin-bottom:12px; display:flex; align-items:center; justify-content:center; gap:7px;">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3h-3M14 20h6"/></svg>
                <span>Mercado Pago · QR y Transferencia</span>
            </div>
            <div style="background:#fff; border-radius:12px; padding:12px; display:flex; flex-direction:column; align-items:center; justify-content:center; width:fit-content; max-width:100%; margin:0 auto 12px; box-shadow:0 4px 14px rgba(0,0,0,0.22);">
                <img src="${MP.qrSrc}" alt="Código QR Mercado Pago" style="display:block; width:200px; height:200px; margin:0 auto; border-radius:6px; image-rendering:pixelated;" />
                <div style="color:#0D0F14; font-size:11px; font-weight:700; margin-top:6px; text-align:center;">Escanea desde Mercado Pago o tu app bancaria</div>
            </div>
            <div style="font-size:13px; line-height:1.65; text-align:left; background:rgba(0,0,0,0.16); padding:10px 12px; border-radius:10px;">
                <div style="margin-bottom:5px; display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap;">
                    <span><b>CLABE:</b> <span id="eenigma-clabe" style="font-family:ui-monospace,monospace;">${MP.clabe}</span></span>
                    <button id="eenigma-copy-btn" type="button" style="
                        padding:3px 9px; border:1px solid rgba(255,255,255,0.4); border-radius:7px;
                        background:rgba(255,255,255,0.2); color:#fff; font-size:11px; font-weight:700; cursor:pointer;
                    ">Copiar</button>
                </div>
                <div style="margin-bottom:3px;"><b>Beneficiario:</b> ${MP.beneficiario}</div>
                <div style="margin-bottom:3px;"><b>Institución:</b> ${MP.institucion}</div>
                <div style="margin-bottom:3px;"><b>Concepto:</b> ${MP.concepto}</div>
                <div style="margin-bottom:8px;"><b>Referencia:</b> ${MP.referencia}</div>
                <div style="border-top:1px solid rgba(255,255,255,0.22); padding-top:8px; margin-top:4px;">
                    <div style="font-size:12px; opacity:0.95; margin-bottom:6px;">También puedes aportar directamente desde este enlace:</div>
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:8px; flex-wrap:wrap;">
                        <span style="font-family:ui-monospace,monospace; font-size:12.5px;">${MP.displayUrl}</span>
                        <button id="eenigma-mp-copy-link-btn" type="button" style="
                            padding:3px 9px; border:1px solid rgba(255,255,255,0.4); border-radius:7px;
                            background:rgba(255,255,255,0.2); color:#fff; font-size:11px; font-weight:700; cursor:pointer;
                        ">Copiar enlace</button>
                    </div>
                    <a href="${MP.url}" style="
                        display:block; width:100%; text-align:center; text-decoration:none;
                        padding:9px 12px; border-radius:9px;
                        background:#fff; color:#006DAA; font-size:13px; font-weight:800; box-sizing:border-box;
                    ">Aportar en Mercado Pago →</a>
                </div>
            </div>
        `;

        panel.addEventListener('click', function (e) {
            if (!e.target) return;
            if (e.target.id === 'eenigma-copy-btn') {
                e.stopPropagation();
                copyText(MP.clabe, e.target, 'Copiar', 'CLABE copiada al portapapeles');
            } else if (e.target.id === 'eenigma-mp-copy-link-btn') {
                e.stopPropagation();
                copyText(MP.url, e.target, 'Copiar enlace', 'Enlace de Mercado Pago copiado');
            }
        });

        return panel;
    }

    function makeToggleBtn(id, label, accentHex, bgRgba) {
        const btn = document.createElement('button');
        btn.id = id;
        btn.type = 'button';
        btn.textContent = label;
        btn.style.cssText = `
            display: block;
            width: 100%;
            max-width: 360px;
            margin: 10px auto 0;
            padding: 11px 16px;
            border: 1.8px solid ${accentHex};
            border-radius: 30px;
            background: ${bgRgba};
            color: var(--text-primary, #F1F5F9);
            font-size: 13.5px;
            font-weight: 700;
            cursor: pointer;
            font-family: system-ui, -apple-system, sans-serif;
            transition: background 0.2s ease, transform 0.2s ease;
        `;
        return btn;
    }

    function inject() {
        const mainBtn = document.getElementById('donationLink') || Array.from(document.querySelectorAll('a')).find(a =>
            a.href && a.href.includes('paypal.me')
        );
        if (!mainBtn) return false;

        const container = mainBtn.closest('div') || mainBtn.parentElement;
        if (!container) return false;
        if (document.getElementById('eenigma-support-drawer')) return true;

        ensureStyle();

        // Convertir el botón azul en "Apoya Mi Proyecto" expandible/retraíble
        mainBtn.textContent = 'Apoya Mi Proyecto ▾';
        mainBtn.setAttribute('aria-expanded', 'false');

        const drawer = document.createElement('div');
        drawer.id = 'eenigma-support-drawer';
        drawer.style.cssText = `
            display: none;
            margin-top: 6px;
            animation: eenigmaFadeIn 0.24s ease;
        `;

        const ppPanel = buildPayPalPanel();
        const mpPanel = buildMPPanel();

        const ppBtn = makeToggleBtn('eenigma-pp-toggle', 'Mostrar QR de PayPal', '#0070BA', 'rgba(0, 112, 186, 0.16)');
        const mpBtn = makeToggleBtn('eenigma-mp-toggle', 'Mostrar QR y datos Mercado Pago', '#009EE3', 'rgba(0, 158, 227, 0.14)');

        let drawerOpen = false;
        let activeQR = null; // 'pp' | 'mp' | null

        function sync() {
            drawer.style.display = drawerOpen ? 'block' : 'none';
            mainBtn.textContent = drawerOpen ? 'Apoya Mi Proyecto ▴' : 'Apoya Mi Proyecto ▾';
            mainBtn.setAttribute('aria-expanded', drawerOpen ? 'true' : 'false');

            ppPanel.style.display = (drawerOpen && activeQR === 'pp') ? 'block' : 'none';
            mpPanel.style.display = (drawerOpen && activeQR === 'mp') ? 'block' : 'none';
            ppBtn.textContent = activeQR === 'pp' ? 'Ocultar QR de PayPal' : 'Mostrar QR de PayPal';
            mpBtn.textContent = activeQR === 'mp' ? 'Ocultar Mercado Pago' : 'Mostrar QR y datos Mercado Pago';
        }

        mainBtn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            drawerOpen = !drawerOpen;
            if (!drawerOpen) activeQR = null;
            sync();
        });

        ppBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            activeQR = activeQR === 'pp' ? null : 'pp';
            sync();
        });

        mpBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            activeQR = activeQR === 'mp' ? null : 'mp';
            sync();
        });

        drawer.appendChild(ppBtn);
        drawer.appendChild(ppPanel);
        drawer.appendChild(mpBtn);
        drawer.appendChild(mpPanel);

        // Botón "Envíame tus sugerencias" conectado directo al correo del autor
        const suggestBtn = document.createElement('button');
        suggestBtn.id = 'eenigma-suggest-btn';
        suggestBtn.type = 'button';
        suggestBtn.innerHTML =
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>' +
            '<span>Envíame tus sugerencias</span>';
        suggestBtn.style.cssText = `
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            width: 100%;
            max-width: 320px;
            margin: 12px auto 0;
            padding: 11px 18px;
            border: 1.6px solid rgba(245, 158, 11, 0.58);
            border-radius: 30px;
            background: linear-gradient(135deg, rgba(245, 158, 11, 0.16) 0%, rgba(217, 119, 6, 0.10) 100%);
            color: var(--text-primary, #F8FAFC);
            font-size: 13.5px;
            font-weight: 700;
            cursor: pointer;
            font-family: system-ui, -apple-system, sans-serif;
            box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
            transition: transform 0.16s ease, background 0.2s ease, border-color 0.2s ease;
        `;
        suggestBtn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            const email = 'eded13000@gmail.com';
            const subject = 'Recomendaciones y Agradecimientos';
            if (window.EEnigmaBridge && typeof window.EEnigmaBridge.sendSuggestionEmail === 'function') {
                window.EEnigmaBridge.sendSuggestionEmail(email, subject);
            } else {
                window.location.href = 'mailto:' + email + '?subject=' + encodeURIComponent(subject);
            }
        });

        // Insertar el cajón de QR y el botón de sugerencias justo debajo de "Apoya Mi Proyecto"
        if (mainBtn.nextSibling) {
            container.insertBefore(drawer, mainBtn.nextSibling);
            container.insertBefore(suggestBtn, drawer.nextSibling);
        } else {
            container.appendChild(drawer);
            container.appendChild(suggestBtn);
        }
        console.log('[EEnigmaDonation] Botón "Apoya Mi Proyecto" + "Envíame tus sugerencias" listos');
        return true;
    }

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
