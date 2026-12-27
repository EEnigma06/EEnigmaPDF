/* EEnigmaPDF · Gobernador de Pellizco v2 · mando total del visor · colofón de EEnigma06 */
(function () {
    if (window.__EENIGMA_ZOOM__ || window.__EENIGMA_BUILTIN_GESTURES__) return;
    window.__EENIGMA_ZOOM__ = true;

    /* ── Constantes de sensibilidad ── */
    const CONF = window.__EENIGMA_ZOOM_CONF__ = {
        min: 0.25,         // contracción máxima
        max: 12.0,         // expansión máxima
        smoothing: 0.35,   // 0..1 · mayor = más nervio · menor = más seda
        doubleTap: 2.5     // escala del doble toque
    };

    /* ── 1. Continuidad táctil sobre escenario y página ── */
    const css = document.createElement('style');
    css.textContent = `
      html { -webkit-text-size-adjust: 100%; }
      [data-eenigma-stage], [data-eenigma-stage] canvas, [data-eenigma-stage] img,
      [data-eenigma-page] {
        touch-action: none !important;
        -webkit-user-select: none; user-select: none;
        -webkit-touch-callout: none;
      }
    `;
    (document.head || document.documentElement).appendChild(css);

    /* ── 2. Detección por hechura: escenario ajedrezado, página blanca, etiqueta % ── */
    let stage = null, pageEl = null, labelEl = null;

    function detect() {
        const vw = window.innerWidth, vh = window.innerHeight;

        /* Escenario: fondo ajedrezado (gradientes) o, en su defecto, el mayor contenedor de lienzo */
        let bestStage = null, bestScore = 0;
        document.querySelectorAll('div, section, main').forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.width < vw * 0.6 || r.height < vh * 0.4) return;
            const bg = getComputedStyle(el).backgroundImage || '';
            const checker = /gradient/i.test(bg) ? 40 : 0;
            const media = el.querySelectorAll('canvas, img').length;
            const score = checker + media * 5 + (r.width * r.height) / (vw * vh) * 10;
            if (score > bestScore) { bestScore = score; bestStage = el; }
        });
        if (bestStage && bestStage !== stage) {
            stage = bestStage;
            stage.setAttribute('data-eenigma-stage', '1');
            stage.style.touchAction = 'none';
            console.log('[EEnigmaZoom] escenario detectado');
        }
        if (!stage) { console.error('[EEnigmaZoom] escenario NO detectado'); return; }

        /* Página: el mayor canvas/img (o div blanco) dentro del escenario */
        let bestPage = null, bestArea = 0;
        stage.querySelectorAll('canvas, img').forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.width * r.height > bestArea) { bestArea = r.width * r.height; bestPage = el; }
        });
        if (!bestPage) {
            stage.querySelectorAll('div').forEach(el => {
                const bgc = getComputedStyle(el).backgroundColor;
                const r = el.getBoundingClientRect();
                if (/rgb\(2(4|5)\d, 2(4|5)\d, 2(4|5)\d\)|rgb\(255, 255, 255\)/.test(bgc) &&
                    r.width * r.height > bestArea) { bestArea = r.width * r.height; bestPage = el; }
            });
        }
        if (bestPage && bestPage !== pageEl) {
            pageEl = bestPage;
            pageEl.setAttribute('data-eenigma-page', '1');
            pageEl.style.transformOrigin = '0 0';
            pageEl.style.willChange = 'transform';
            console.log('[EEnigmaZoom] página detectada');
        }

        /* Etiqueta de porcentaje: hoja "NNN%" cuyo entorno tenga + y − */
        const leaves = Array.from(document.querySelectorAll('*')).filter(el =>
            el.children.length === 0 && /^\d{1,4}\s*%$/.test((el.textContent || '').trim()));
        labelEl = leaves.find(el => {
            const p = el.parentElement; const gp = p && p.parentElement;
            const ctx = ((gp && gp.textContent) || (p && p.textContent) || '');
            return ctx.includes('+') && (ctx.includes('−') || ctx.includes('-'));
        }) || leaves[0] || null;
        if (labelEl) {
            console.log('[EEnigmaZoom] etiqueta detectada: ' + labelEl.textContent.trim());
            new MutationObserver(onLabelMutated).observe(labelEl, { childList: true, characterData: true, subtree: true });
        }
    }
    detect();
    new MutationObserver(() => setTimeout(detect, 200)).observe(document.body, { childList: true, subtree: true });

    /* ── 3. Estado y matemática de oro ── */
    const S = { s: 1, tx: 0, ty: 0 };
    let g = null, lastTap = 0, lastTapXY = null, suppressLabel = false, raf = 0;

    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const cent = t => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    function readMatrix() {
        /* Continuidad: hereda la transformación que ya exista, venga de quien viniere */
        try {
            const m = new DOMMatrix(getComputedStyle(pageEl).transform);
            return { s: Math.hypot(m.a, m.b) || 1, tx: m.e || 0, ty: m.f || 0 };
        } catch (e) { return { s: 1, tx: 0, ty: 0 }; }
    }

    function write() {
        raf = 0;
        if (!pageEl) return;
        pageEl.style.transform = `translate(${S.tx}px, ${S.ty}px) scale(${S.s})`;
        if (labelEl) {
            suppressLabel = true;
            labelEl.textContent = Math.round(S.s * 100) + '%';
            setTimeout(() => { suppressLabel = false; }, 0);
        }
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(write); };

    /* Sus botones − + ⟲ siguen mandando cuando usted no pellizca: nos sincronizamos */
    function onLabelMutated() {
        if (suppressLabel || g || !labelEl) return;
        const p = parseInt((labelEl.textContent || '').trim(), 10);
        if (!isNaN(p) && p > 0) {
            const ns = clamp(p / 100, CONF.min, CONF.max);
            if (Math.abs(ns - S.s) > 0.005) { S.s = ns; S.tx = 0; S.ty = 0; }
        }
    }

    /* ── 4. Mando del pellizco: captura y sin testigos ── */
    function seize(e) {
        if (!stage || !pageEl || e.touches.length !== 2) return false;
        if (!stage.contains(e.target)) return false;
        e.stopPropagation();          // el gesto ya no llega a manejadores ajenos
        return true;
    }

    document.addEventListener('touchstart', e => {
        if (e.touches.length === 1) {
            const now = Date.now();
            lastTapXY = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            if (lastTap && now - lastTap < 300) { doDoubleTap(lastTapXY); lastTap = 0; }
            else lastTap = now;
            return;
        }
        if (!seize(e)) return;
        const m = readMatrix();
        g = { d0: dist(e.touches), c0: cent(e.touches), s0: m.s, t0: { x: m.tx, y: m.ty }, sema: m.s };
        S.s = m.s; S.tx = m.tx; S.ty = m.ty;
    }, true);

    document.addEventListener('touchmove', e => {
        if (!g || e.touches.length !== 2) return;
        e.stopPropagation();
        e.preventDefault();
        const d1 = dist(e.touches), c1 = cent(e.touches);
        const raw = clamp(g.s0 * (d1 / Math.max(1, g.d0)), CONF.min, CONF.max);
        g.sema += (raw - g.sema) * CONF.smoothing;   // suavizado exponencial: seda sin latigazos
        S.s = g.sema;
        const k = S.s / g.s0;
        /* anclaje centroeidal: el punto bajo sus dedos permanece bajo sus dedos */
        S.tx = c1.x - k * (g.c0.x - g.t0.x);
        S.ty = c1.y - k * (g.c0.y - g.t0.y);
        schedule();
    }, { passive: false, capture: true });

    document.addEventListener('touchend', e => {
        if (g && e.touches.length < 2) { g = null; }
    }, true);

    function doDoubleTap(p) {
        if (!stage || !pageEl || !stage.contains(document.elementFromPoint(p.x, p.y) || stage)) return;
        const m = readMatrix();
        S.s = m.s; S.tx = m.tx; S.ty = m.ty;
        const target = S.s > 1.05 ? 1 : CONF.doubleTap;
        const k = target / S.s;
        S.tx = p.x - k * (p.x - S.tx);
        S.ty = p.y - k * (p.y - S.ty);
        S.s = target;
        schedule();
    }
})();