/* ═══════════════════════════════════════════════════════════════════════════
   EEnigmaPDF · Puente Acelerador Rust WebAssembly (turbo_wasm.js)
   Carga `wasm/eenigma_turbo.wasm` en segundo plano sin bloquear el arranque.
   Si el módulo está listo, ejecuta detección de bordes, homografía bilineal
   y filtros de imagen a velocidad nativa Rust; si no, la app usa JS normal.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    var wasm = null;
    var ready = false;
    var opsCount = 0;
    var totalMs = 0;

    // Caché reutilizable de buffers en memoria lineal WASM (cero fragmentación)
    var scratchA = { ptr: 0, cap: 0 };
    var scratchB = { ptr: 0, cap: 0 };
    var scratchSmall = { ptr: 0, cap: 0 };

    function ensureBuf(slot, needed) {
        if (!wasm) return 0;
        if (slot.cap >= needed && slot.ptr !== 0) return slot.ptr;
        if (slot.ptr !== 0) {
            try { wasm.wasm_dealloc(slot.ptr, slot.cap); } catch (e) {}
            slot.ptr = 0;
            slot.cap = 0;
        }
        // Reservar un poco de holgura para evitar realocaciones seguidas
        var allocSize = Math.max(needed, Math.ceil(needed * 1.15));
        var p = wasm.wasm_alloc(allocSize);
        if (!p) return 0;
        slot.ptr = p;
        slot.cap = allocSize;
        return p;
    }

    function initWasm() {
        if (typeof WebAssembly === 'undefined') return;
        var url = './wasm/eenigma_turbo.wasm';
        fetch(url).then(function (resp) {
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            return resp.arrayBuffer();
        }).then(function (bytes) {
            return WebAssembly.instantiate(bytes, {});
        }).then(function (result) {
            wasm = result.instance.exports;
            if (wasm && typeof wasm.turbo_version === 'function') {
                ready = true;
                console.log('[EEnigmaTurbo] Motor Rust WASM activo v' + (wasm.turbo_version() / 100).toFixed(2));
            }
        }).catch(function (err) {
            console.warn('[EEnigmaTurbo] Fallback JS activo:', err && err.message ? err.message : err);
        });
    }

    function detectDocumentCorners(rgba, w, h) {
        if (!ready || !wasm || !rgba || w < 24 || h < 24) return null;
        try {
            var t0 = performance.now();
            var bytes = w * h * 4;
            var inPtr = ensureBuf(scratchA, bytes);
            var outPtr = ensureBuf(scratchSmall, 32); // 8 floats
            if (!inPtr || !outPtr) return null;

            new Uint8Array(wasm.memory.buffer, inPtr, bytes).set(rgba);
            var ok = wasm.detect_document_corners(inPtr, w, h, outPtr);
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!ok) return null;

            var f = new Float32Array(wasm.memory.buffer, outPtr, 8);
            return [
                { x: f[0], y: f[1] },
                { x: f[2], y: f[3] },
                { x: f[4], y: f[5] },
                { x: f[6], y: f[7] }
            ];
        } catch (e) {
            return null;
        }
    }

    function warpPerspective(srcRgba, sw, sh, dw, dh, corners) {
        if (!ready || !wasm || !srcRgba || !corners || corners.length !== 4) return null;
        try {
            var t0 = performance.now();
            var srcBytes = sw * sh * 4;
            var dstBytes = dw * dh * 4;
            var srcPtr = ensureBuf(scratchA, srcBytes);
            var dstPtr = ensureBuf(scratchB, dstBytes);
            var cPtr = ensureBuf(scratchSmall, 32);
            if (!srcPtr || !dstPtr || !cPtr) return null;

            new Uint8Array(wasm.memory.buffer, srcPtr, srcBytes).set(srcRgba);
            var cf = new Float32Array(wasm.memory.buffer, cPtr, 8);
            cf[0] = corners[0].x; cf[1] = corners[0].y;
            cf[2] = corners[1].x; cf[3] = corners[1].y;
            cf[4] = corners[2].x; cf[5] = corners[2].y;
            cf[6] = corners[3].x; cf[7] = corners[3].y;

            var ok = wasm.warp_perspective(srcPtr, sw, sh, dstPtr, dw, dh, cPtr);
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!ok) return null;

            var out = new Uint8ClampedArray(dstBytes);
            out.set(new Uint8Array(wasm.memory.buffer, dstPtr, dstBytes));
            return out;
        } catch (e) {
            return null;
        }
    }

    function applyLensFilter(rgba, bgRgba, w, h, filterId, bright, contr) {
        if (!ready || !wasm || !rgba) return false;
        try {
            var t0 = performance.now();
            var code = filterId === 'magic' ? 1
                : filterId === 'doc_bw' ? 2
                : filterId === 'grayscale' ? 3
                : filterId === 'whiteboard' ? 4
                : 0;
            var bytes = w * h * 4;
            var ptr = ensureBuf(scratchA, bytes);
            if (!ptr) return false;

            var bgPtr = 0;
            if (bgRgba && (code === 1 || code === 2 || code === 4)) {
                bgPtr = ensureBuf(scratchB, bytes);
                if (!bgPtr) return false;
                new Uint8Array(wasm.memory.buffer, bgPtr, bytes).set(bgRgba);
            }
            // Refrescar vista de memoria por si ensureBuf(scratchB) creció la memoria WASM
            new Uint8Array(wasm.memory.buffer, ptr, bytes).set(rgba);

            var ok = wasm.apply_lens_filter(ptr, bgPtr, w, h, code, bright || 0, contr || 0);
            if (!ok) return false;

            rgba.set(new Uint8Array(wasm.memory.buffer, ptr, bytes));
            opsCount++;
            totalMs += (performance.now() - t0);
            return true;
        } catch (e) {
            return false;
        }
    }

    function applyPageFilter(rgba, w, h, type, bright, contr, threshold) {
        if (!ready || !wasm || !rgba) return false;
        try {
            var t0 = performance.now();
            var code = type === 'scan' ? 1
                : type === 'grayscale' ? 2
                : type === 'bw' ? 3
                : type === 'invert' ? 4
                : type === 'sepia' ? 5
                : 0;
            var bytes = w * h * 4;
            var ptr = ensureBuf(scratchA, bytes);
            if (!ptr) return false;

            new Uint8Array(wasm.memory.buffer, ptr, bytes).set(rgba);
            var ok = wasm.apply_page_filter(ptr, w, h, code, bright || 0, contr || 0, threshold || 140);
            if (!ok) return false;

            rgba.set(new Uint8Array(wasm.memory.buffer, ptr, bytes));
            opsCount++;
            totalMs += (performance.now() - t0);
            return true;
        } catch (e) {
            return false;
        }
    }

    function readSeal() {
        if (!ready || !wasm || typeof wasm.turbo_sig_len !== 'function' || typeof wasm.turbo_sig_read !== 'function') {
            return null;
        }
        try {
            var n = wasm.turbo_sig_len();
            if (!n || n <= 0) return null;
            var ptr = ensureBuf(scratchSmall, n);
            if (!ptr) return null;
            var written = wasm.turbo_sig_read(ptr, n);
            if (!written) return null;
            var view = new Uint8Array(wasm.memory.buffer, ptr, written);
            if (typeof TextDecoder !== 'undefined') {
                return new TextDecoder('utf-8').decode(view);
            }
            var s = '';
            for (var i = 0; i < written; i++) s += String.fromCharCode(view[i]);
            return s;
        } catch (e) {
            return null;
        }
    }

    window.EEnigmaTurbo = {
        isReady: function () { return ready; },
        detectDocumentCorners: detectDocumentCorners,
        warpPerspective: warpPerspective,
        applyLensFilter: applyLensFilter,
        applyPageFilter: applyPageFilter,
        readSeal: readSeal,
        stats: function () { return { ready: ready, ops: opsCount, totalMs: Math.round(totalMs) }; }
    };

    initWasm();
})();
