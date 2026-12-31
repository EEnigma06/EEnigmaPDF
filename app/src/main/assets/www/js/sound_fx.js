/* ═══════════════════════════════════════════════════════════════════════════
   EEnigmaPDF · Motor Psicoacústico de Sonidos Táctiles (sound_fx.js)
   100% sintetizado en tiempo real con Web Audio API (0 KB de MP3, <5 ms latencia).
   Diseñado con armónicos cálidos, envolventes orgánicas tipo marimba/cristal/gota
   y compresión suave para producir micro-recompensas agradables y cero fatiga.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    var ctx = null;
    var masterBus = null;
    var enabled = true;
    try {
        if (localStorage.getItem('eenigmapdf-sfx') === '0') enabled = false;
    } catch (e) {}

    var xpStepIdx = 0;
    var xpLevelUpAt = 0;
    var lastTapAt = 0;
    var lastAnyAt = 0;
    var tapStreak = 0;

    function getBus() {
        if (!enabled) return null;
        try {
            if (!ctx) {
                var AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                ctx = new AC();

                // Cadena de masterización cálida: Filtro suave (sin frecuencias chillonas) + Compresor
                var lp = ctx.createBiquadFilter();
                lp.type = 'lowpass';
                lp.frequency.value = 5400;
                lp.Q.value = 0.65;

                var comp = ctx.createDynamicsCompressor();
                comp.threshold.value = -16;
                comp.knee.value = 18;
                comp.ratio.value = 4;
                comp.attack.value = 0.003;
                comp.release.value = 0.12;

                var gain = ctx.createGain();
                gain.gain.value = 0.92;

                lp.connect(comp);
                comp.connect(gain);
                gain.connect(ctx.destination);
                masterBus = lp;
            }
            if (ctx.state === 'suspended') {
                ctx.resume().catch(function () {});
            }
            return masterBus;
        } catch (e) {
            return null;
        }
    }

    // Desbloqueo silencioso en el primer toque
    (function unlockOnGesture() {
        function unlock() {
            getBus();
            document.removeEventListener('pointerdown', unlock, true);
            document.removeEventListener('touchstart', unlock, true);
            document.removeEventListener('click', unlock, true);
        }
        document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
        document.addEventListener('touchstart', unlock, { capture: true, passive: true });
        document.addEventListener('click', unlock, true);
    })();

    /* ── Primitivas Psicoacústicas ── */

    // 1. Nota cristalina/marimba con armónico vítreo ligeramente desafinado (efecto mágico adictivo)
    function crystalNote(t0, freq, dur, vol, pitchLift) {
        var bus = getBus();
        if (!bus || !ctx) return;
        dur = dur || 0.19;
        vol = vol || 0.11;
        var lift = pitchLift !== undefined ? pitchLift : 1.008;

        var env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.exponentialRampToValueAtTime(vol, t0 + 0.004);
        env.gain.exponentialRampToValueAtTime(vol * 0.42, t0 + dur * 0.34);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        env.connect(bus);

        // Fundamental cálido
        var o1 = ctx.createOscillator();
        o1.type = 'sine';
        o1.frequency.setValueAtTime(freq * 0.994, t0);
        o1.frequency.exponentialRampToValueAtTime(freq * lift, t0 + Math.min(0.035, dur * 0.4));
        o1.connect(env);

        // 2do armónico vítreo (ligero coro +0.35% que acaricia el oído)
        var o2 = ctx.createOscillator();
        var g2 = ctx.createGain();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(freq * 2.0035, t0);
        g2.gain.setValueAtTime(0.28, t0);
        g2.gain.exponentialRampToValueAtTime(0.001, t0 + dur * 0.68);
        o2.connect(g2); g2.connect(env);

        // Destello agudo efímero (3er armónico muy suave)
        var o3 = ctx.createOscillator();
        var g3 = ctx.createGain();
        o3.type = 'triangle';
        o3.frequency.setValueAtTime(freq * 3.0, t0);
        g3.gain.setValueAtTime(0.075, t0);
        g3.gain.exponentialRampToValueAtTime(0.001, t0 + Math.min(0.055, dur * 0.3));
        o3.connect(g3); g3.connect(env);

        o1.start(t0); o1.stop(t0 + dur + 0.02);
        o2.start(t0); o2.stop(t0 + dur + 0.02);
        o3.start(t0); o3.stop(t0 + dur + 0.02);
    }

    // 2. Pulso táctil tipo madera/burbuja (como interruptor mecánico premium o Switch Joy-Con)
    function tactilePop(t0, fStart, fEnd, dur, vol) {
        var bus = getBus();
        if (!bus || !ctx) return;
        dur = dur || 0.042;
        vol = vol || 0.095;

        var env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.exponentialRampToValueAtTime(vol, t0 + 0.0025);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        env.connect(bus);

        var o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(fStart, t0);
        o.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur * 0.82);
        o.connect(env);

        // Mini-armónico agudo de definición táctil
        var oHi = ctx.createOscillator();
        var gHi = ctx.createGain();
        oHi.type = 'triangle';
        oHi.frequency.setValueAtTime(fEnd * 2.5, t0);
        gHi.gain.setValueAtTime(0.16, t0);
        gHi.gain.exponentialRampToValueAtTime(0.001, t0 + dur * 0.45);
        oHi.connect(gHi); gHi.connect(env);

        o.start(t0); o.stop(t0 + dur + 0.015);
        oHi.start(t0); oHi.stop(t0 + dur + 0.015);
    }

    // 3. Disparo breve de ruido filtrado (obturador de cámara / sello táctil)
    function noiseBurst(t0, dur, filterFreq, vol) {
        var bus = getBus();
        if (!bus || !ctx) return;
        var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        var buf = ctx.createBuffer(1, len, ctx.sampleRate);
        var ch = buf.getChannelData(0);
        for (var i = 0; i < len; i++) {
            ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.32));
        }
        var src = ctx.createBufferSource();
        src.buffer = buf;

        var bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = filterFreq || 1800;
        bp.Q.value = 1.4;

        var g = ctx.createGain();
        g.gain.setValueAtTime(vol || 0.08, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        src.connect(bp); bp.connect(g); g.connect(bus);
        src.start(t0);
    }

    /* ── Catálogo de Sonidos Adictivos ── */

    // Orbe de experiencia cristalino (progreso ascendente tipo Minecraft + cálida escala pentatónica)
    function playXpOrb(pct) {
        var bus = getBus();
        if (!bus || !ctx) return;
        var scale = [659.25, 739.99, 830.61, 987.77, 1108.73, 1244.51, 1318.51, 1479.98];
        var ratio = Math.max(0, Math.min(1, (pct || 0) / 100));
        var idx = Math.min(scale.length - 1, Math.floor(ratio * (scale.length - 1) + (xpStepIdx % 2) * 0.45));
        var jitter = 0.97 + Math.random() * 0.065;
        var freq = scale[idx] * jitter;
        xpStepIdx++;
        crystalNote(ctx.currentTime, freq, 0.21, 0.11, 1.012);
    }

    // Subida de nivel al 100% (acorde dorado Maj9 con brillo de dopamina)
    function playXpLevelUp() {
        var bus = getBus();
        if (!bus || !ctx) return;
        var now = ctx.currentTime;
        var notes = [783.99, 987.77, 1174.66, 1479.98, 1567.98]; // G5 B5 D6 F#6 G6
        for (var i = 0; i < notes.length; i++) {
            var isLast = i === notes.length - 1;
            crystalNote(now + i * 0.048, notes[i], isLast ? 0.42 : 0.20, isLast ? 0.125 : 0.082, 1.006);
        }
        xpLevelUpAt = Date.now();
    }

    function play(type, opts) {
        if (!enabled) return;
        try {
            if (type === 'xp') { playXpOrb(opts && opts.pct !== undefined ? opts.pct : 50); return; }
            if (type === 'xp-levelup') { playXpLevelUp(); return; }
            if (type === 'success' && (Date.now() - xpLevelUpAt) < 700) return;

            var bus = getBus();
            if (!bus || !ctx) return;
            var now = ctx.currentTime;

            switch (type) {
                case 'tap': {
                    // Micro-pop orgánico con ligera subida de tono en rachas rápidas (ultra adictivo)
                    var tNow = Date.now();
                    if (tNow - lastTapAt < 420) tapStreak = Math.min(6, tapStreak + 1);
                    else tapStreak = 0;
                    lastTapAt = tNow;
                    var mul = 1 + tapStreak * 0.032;
                    tactilePop(now, 310 * mul, 560 * mul, 0.036, 0.068);
                    break;
                }
                case 'select':
                case 'toggle': {
                    // Gota de agua / burbuja luminosa ascendente
                    tactilePop(now, 440, 740, 0.052, 0.082);
                    crystalNote(now + 0.014, 880, 0.11, 0.045, 1.015);
                    break;
                }
                case 'swatch': {
                    // Micro-tintineo de cristal al tocar colores o puntas
                    var pitch = (opts && opts.pitch) || (760 + Math.random() * 280);
                    crystalNote(now, pitch, 0.10, 0.062, 1.014);
                    break;
                }
                case 'open': {
                    // Quinta cálida ascendente al abrir herramientas/modos
                    crystalNote(now, 523.25, 0.14, 0.065, 1.01);
                    crystalNote(now + 0.042, 783.99, 0.20, 0.078, 1.012);
                    break;
                }
                case 'close': {
                    // Aterrizaje suave descendente (sensación de cierre limpio)
                    tactilePop(now, 520, 320, 0.055, 0.065);
                    break;
                }
                case 'undo': {
                    // Rebobinado suave tipo kalimba
                    crystalNote(now, 698.46, 0.10, 0.068, 0.985);
                    crystalNote(now + 0.042, 523.25, 0.14, 0.065, 0.985);
                    break;
                }
                case 'redo': {
                    // Avance suave ascendente
                    crystalNote(now, 523.25, 0.10, 0.065, 1.012);
                    crystalNote(now + 0.042, 698.46, 0.14, 0.072, 1.012);
                    break;
                }
                case 'delete': {
                    // Burbuja descendente limpia y satisfactoria
                    tactilePop(now, 580, 210, 0.075, 0.085);
                    break;
                }
                case 'stamp': {
                    // Golpe aterciopelado + chispazo dorado (firmar / estampar / fijar)
                    tactilePop(now, 240, 110, 0.065, 0.11);
                    crystalNote(now + 0.028, 1046.5, 0.18, 0.072, 1.012);
                    crystalNote(now + 0.075, 1318.51, 0.24, 0.075, 1.01);
                    break;
                }
                case 'camera': {
                    // Obturador mecánico elegante de dos etapas
                    noiseBurst(now, 0.028, 2200, 0.11);
                    tactilePop(now + 0.004, 620, 260, 0.032, 0.075);
                    noiseBurst(now + 0.045, 0.032, 1650, 0.085);
                    break;
                }
                case 'phoenix-fanfare': {
                    // Fanfarria legendaria exclusiva del Huevo de Pascua #5 (8 notas cristalinas + acorde final)
                    var fanfare = [
                        { t: 0.00, f: 523.25, d: 0.16, v: 0.085 }, // C5
                        { t: 0.07, f: 659.25, d: 0.16, v: 0.090 }, // E5
                        { t: 0.14, f: 783.99, d: 0.18, v: 0.095 }, // G5
                        { t: 0.22, f: 1046.50, d: 0.24, v: 0.105 }, // C6
                        { t: 0.34, f: 987.77, d: 0.16, v: 0.085 }, // B5
                        { t: 0.42, f: 1174.66, d: 0.20, v: 0.095 }, // D6
                        { t: 0.52, f: 1318.51, d: 0.26, v: 0.105 }, // E6
                        { t: 0.64, f: 1567.98, d: 0.55, v: 0.125 }  // G6 (brillo final)
                    ];
                    for (var fi = 0; fi < fanfare.length; fi++) {
                        crystalNote(now + fanfare[fi].t, fanfare[fi].f, fanfare[fi].d, fanfare[fi].v, 1.008);
                    }
                    // Acorde dorado de sustento final
                    crystalNote(now + 0.64, 1046.50, 0.52, 0.075, 1.004);
                    crystalNote(now + 0.64, 1318.51, 0.52, 0.072, 1.004);
                    break;
                }
                case 'success': {
                    // Recompensa armónica cálida (triada brillante estilo Nintendo/Duolingo)
                    crystalNote(now, 659.25, 0.14, 0.075, 1.008);       // E5
                    crystalNote(now + 0.052, 830.61, 0.16, 0.082, 1.008); // G#5
                    crystalNote(now + 0.104, 987.77, 0.20, 0.088, 1.008); // B5
                    crystalNote(now + 0.158, 1318.51, 0.34, 0.10, 1.005); // E6
                    break;
                }
                case 'error': {
                    // Doble toque de madera suave (nunca estridente ni molesto)
                    tactilePop(now, 300, 220, 0.075, 0.085);
                    tactilePop(now + 0.095, 245, 175, 0.10, 0.08);
                    break;
                }
                default: {
                    tactilePop(now, 380, 620, 0.04, 0.065);
                    break;
                }
            }
        } catch (e) {}
    }

    /* ── Feedback Táctil-Sonoro Global Automático en Toda la App ── */
    document.addEventListener('click', function (e) {
        if (!enabled) return;
        var t = e.target;
        if (!t || !t.closest) return;
        var now = Date.now();
        if (now - lastAnyAt < 45) return;

        var hit = t.closest(
            'button, .page-checkbox, .sp-swatch, .sp-chip, .sp-tool-btn, .studio-tool, .arch-tool, .empty-pro-card, .side-btn, .side-menu-item, .preset-chip, .ink-swatch, .lens-filter-btn, .vp-qbtn'
        );
        if (!hit || hit.disabled) return;
        lastAnyAt = now;

        var id = (hit.id || '').toLowerCase();
        var cls = typeof hit.className === 'string' ? hit.className : '';

        if (id.indexOf('undo') >= 0) { play('undo'); return; }
        if (id.indexOf('redo') >= 0) { play('redo'); return; }
        if (cls.indexOf('danger') >= 0 || id.indexOf('delete') >= 0 || id.indexOf('clear') >= 0 || id.indexOf('erase') >= 0) {
            play('delete'); return;
        }
        if (id === 'donationclose') return;
        if (cls.indexOf('tm-close-btn') >= 0 || cls.indexOf('vp-btn-back') >= 0 || id.indexOf('close') >= 0 || id.indexOf('cancel') >= 0) {
            play('close'); return;
        }
        if (cls.indexOf('sp-swatch') >= 0 || cls.indexOf('ink-swatch') >= 0) {
            play('swatch'); return;
        }
        if (cls.indexOf('page-checkbox') >= 0 || cls.indexOf('sp-chip') >= 0 || cls.indexOf('preset-chip') >= 0 || cls.indexOf('studio-tool') >= 0 || cls.indexOf('arch-tool') >= 0 || cls.indexOf('lens-filter-btn') >= 0) {
            play('select'); return;
        }
        if (cls.indexOf('empty-pro-card') >= 0 || cls.indexOf('side-menu-item') >= 0 || cls.indexOf('side-btn') >= 0) {
            play('open'); return;
        }
        if (cls.indexOf('vp-btn-confirm') >= 0) {
            play('stamp'); return;
        }
        play('tap');
    }, true);

    window.EEnigmaAudio = {
        play: play,
        playXpOrb: playXpOrb,
        playXpLevelUp: playXpLevelUp,
        resetXpStreak: function () { xpStepIdx = 0; },
        setEnabled: function (on) {
            enabled = !!on;
            try { localStorage.setItem('eenigmapdf-sfx', enabled ? '1' : '0'); } catch (e) {}
        },
        isEnabled: function () { return enabled; }
    };
})();
