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
    var scratchC = { ptr: 0, cap: 0 };
    var scratchSmall = { ptr: 0, cap: 0 };
    var scratchPage = { ptr: 0, cap: 0, w: 0, h: 0 };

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

    function buildBgIllumination(rgba, w, h, radius) {
        if (!ready || !wasm || !rgba || typeof wasm.build_bg_illumination !== 'function') return null;
        try {
            var t0 = performance.now();
            var bytes = w * h * 4;
            var srcPtr = ensureBuf(scratchA, bytes);
            var outPtr = ensureBuf(scratchB, bytes);
            if (!srcPtr || !outPtr) return null;

            new Uint8Array(wasm.memory.buffer, srcPtr, bytes).set(rgba);
            var ok = wasm.build_bg_illumination(srcPtr, w, h, outPtr, radius || 3);
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!ok) return null;

            var out = new Uint8ClampedArray(bytes);
            out.set(new Uint8Array(wasm.memory.buffer, outPtr, bytes));
            return out;
        } catch (e) {
            return null;
        }
    }

    function applyUnsharpMask(rgba, w, h, amount, threshold) {
        if (!ready || !wasm || !rgba || typeof wasm.apply_unsharp_mask !== 'function') return false;
        try {
            var t0 = performance.now();
            var bytes = w * h * 4;
            var ptr = ensureBuf(scratchA, bytes);
            if (!ptr) return false;

            new Uint8Array(wasm.memory.buffer, ptr, bytes).set(rgba);
            var ok = wasm.apply_unsharp_mask(ptr, w, h, amount || 0.45, threshold || 6);
            if (!ok) return false;

            rgba.set(new Uint8Array(wasm.memory.buffer, ptr, bytes));
            opsCount++;
            totalMs += (performance.now() - t0);
            return true;
        } catch (e) {
            return false;
        }
    }

    function fastPixelateRegion(rgba, w, h, rx, ry, rw, rh, blockSize) {
        if (!ready || !wasm || !rgba || typeof wasm.fast_pixelate_region !== 'function') return false;
        try {
            var t0 = performance.now();
            var bytes = w * h * 4;
            var ptr = ensureBuf(scratchA, bytes);
            if (!ptr) return false;

            new Uint8Array(wasm.memory.buffer, ptr, bytes).set(rgba);
            var ok = wasm.fast_pixelate_region(ptr, w, h, rx, ry, rw, rh, blockSize || 12);
            if (!ok) return false;

            rgba.set(new Uint8Array(wasm.memory.buffer, ptr, bytes));
            opsCount++;
            totalMs += (performance.now() - t0);
            return true;
        } catch (e) {
            return false;
        }
    }

    function version() {
        if (!ready || !wasm || typeof wasm.turbo_version !== 'function') return 0;
        try { return wasm.turbo_version() >>> 0; } catch (e) { return 0; }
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

    /**
     * Studio: simplifica (RDP) y suaviza (Chaikin) un trazo libre [{x, y}] en Rust WASM.
     */
    function simplifySmoothPath(points, epsilon, smoothPasses) {
        if (!ready || !wasm || !points || points.length < 3 || typeof wasm.studio_simplify_smooth_path !== 'function') return null;
        try {
            var t0 = performance.now();
            var n = points.length;
            var outCap = Math.min(4096, Math.max(64, n * 3));
            var inPtr = ensureBuf(scratchA, n * 8);
            var outPtr = ensureBuf(scratchB, outCap * 8);
            if (!inPtr || !outPtr) return null;

            var inView = new Float32Array(wasm.memory.buffer, inPtr, n * 2);
            for (var i = 0; i < n; i++) {
                inView[i * 2] = points[i].x;
                inView[i * 2 + 1] = points[i].y;
            }
            var resCount = wasm.studio_simplify_smooth_path(
                inPtr, n, outPtr, outCap,
                epsilon !== undefined ? epsilon : 1.35,
                smoothPasses !== undefined ? smoothPasses : 1
            ) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!resCount) return null;

            var outView = new Float32Array(wasm.memory.buffer, outPtr, resCount * 2);
            var res = new Array(resCount);
            for (var k = 0; k < resCount; k++) {
                res[k] = { x: outView[k * 2], y: outView[k * 2 + 1] };
            }
            return res;
        } catch (e) {
            return null;
        }
    }

    /**
     * Studio: transforma puntos in-place sin asignaciones GC por frame al mover/escalar trazos.
     */
    function transformPointsInPlace(origPoints, targetPoints, ox, oy, sx, sy, tx, ty) {
        if (!ready || !wasm || !origPoints || !origPoints.length || typeof wasm.studio_transform_points !== 'function') return false;
        try {
            var t0 = performance.now();
            var n = origPoints.length;
            var inPtr = ensureBuf(scratchA, n * 8);
            var outPtr = ensureBuf(scratchB, n * 8);
            if (!inPtr || !outPtr) return false;

            var inView = new Float32Array(wasm.memory.buffer, inPtr, n * 2);
            for (var i = 0; i < n; i++) {
                inView[i * 2] = origPoints[i].x;
                inView[i * 2 + 1] = origPoints[i].y;
            }
            var written = wasm.studio_transform_points(inPtr, outPtr, n, ox, oy, sx, sy, tx, ty) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            if (written !== n) return false;

            var outView = new Float32Array(wasm.memory.buffer, outPtr, n * 2);
            if (!targetPoints || targetPoints.length !== n) return false;
            for (var k = 0; k < n; k++) {
                targetPoints[k].x = outView[k * 2];
                targetPoints[k].y = outView[k * 2 + 1];
            }
            return true;
        } catch (e) {
            return false;
        }
    }

    /**
     * Arquitecto: sube una sola vez el buffer RGBA de la página activa para muestreo
     * instantáneo de color de papel (cero `getImageData` GPU stalls por cuadro).
     */
    function setArchPageBuffer(rgba, w, h) {
        if (!ready || !wasm || !rgba || !w || !h) {
            scratchPage.w = 0; scratchPage.h = 0;
            return false;
        }
        try {
            var bytes = w * h * 4;
            var ptr = ensureBuf(scratchPage, bytes);
            if (!ptr) { scratchPage.w = 0; scratchPage.h = 0; return false; }
            new Uint8Array(wasm.memory.buffer, ptr, bytes).set(rgba);
            scratchPage.w = w;
            scratchPage.h = h;
            return true;
        } catch (e) {
            scratchPage.w = 0; scratchPage.h = 0;
            return false;
        }
    }

    function clearArchPageBuffer() {
        scratchPage.w = 0;
        scratchPage.h = 0;
    }

    function rgbU32ToHex(v) {
        var r = ((v >>> 16) & 255).toString(16);
        var g = ((v >>> 8) & 255).toString(16);
        var b = (v & 255).toString(16);
        return '#' + (r.length < 2 ? '0' + r : r) + (g.length < 2 ? '0' + g : g) + (b.length < 2 ? '0' + b : b);
    }

    function sampleCachedPaperHex(rx, ry, rw, rh) {
        if (!ready || !wasm || !scratchPage.ptr || !scratchPage.w || !scratchPage.h || typeof wasm.arch_sample_paper_rgb !== 'function') {
            return null;
        }
        try {
            var t0 = performance.now();
            var rgb = wasm.arch_sample_paper_rgb(
                scratchPage.ptr, scratchPage.w, scratchPage.h,
                Math.max(0, rx | 0), Math.max(0, ry | 0),
                Math.max(1, rw | 0), Math.max(1, rh | 0)
            ) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            return rgbU32ToHex(rgb);
        } catch (e) {
            return null;
        }
    }

    function samplePaperHex(rgba, w, h, rx, ry, rw, rh) {
        if (!ready || !wasm || !rgba || !w || !h || typeof wasm.arch_sample_paper_rgb !== 'function') return null;
        try {
            var t0 = performance.now();
            var bytes = w * h * 4;
            var ptr = ensureBuf(scratchA, bytes);
            if (!ptr) return null;
            new Uint8Array(wasm.memory.buffer, ptr, bytes).set(rgba);
            var rgb = wasm.arch_sample_paper_rgb(
                ptr, w, h,
                Math.max(0, rx | 0), Math.max(0, ry | 0),
                Math.max(1, rw | 0), Math.max(1, rh | 0)
            ) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            return rgbU32ToHex(rgb);
        } catch (e) {
            return null;
        }
    }

    /**
     * Diagrama: calcula por lote anclajes y curvas de conectores en Rust WASM.
     * `nodesFlat`: Float32Array [x, y, w, h, shapeCode] * nodeCount.
     * `edgesFlat`: Uint32Array [fromIdx, toIdx, styleCode] * edgeCount.
     * Devuelve Float32Array de 12 floats por conector o null.
     */
    function computeDiagramEdgesBatch(nodesFlat, nodeCount, edgesFlat, edgeCount) {
        if (!ready || !wasm || !nodeCount || !edgeCount || typeof wasm.diagram_batch_edge_geom !== 'function') return null;
        try {
            var t0 = performance.now();
            var nPtr = ensureBuf(scratchA, nodeCount * 5 * 4);
            var ePtr = ensureBuf(scratchB, edgeCount * 3 * 4);
            var oPtr = ensureBuf(scratchC, edgeCount * 12 * 4);
            if (!nPtr || !ePtr || !oPtr) return null;

            new Float32Array(wasm.memory.buffer, nPtr, nodeCount * 5).set(nodesFlat);
            new Uint32Array(wasm.memory.buffer, ePtr, edgeCount * 3).set(edgesFlat);

            var ok = wasm.diagram_batch_edge_geom(nPtr, nodeCount, ePtr, edgeCount, oPtr) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!ok) return null;

            var out = new Float32Array(edgeCount * 12);
            out.set(new Float32Array(wasm.memory.buffer, oPtr, edgeCount * 12));
            return out;
        } catch (e) {
            return null;
        }
    }

    /**
     * Diagrama: guías inteligentes láser de alineación magnética en Rust WASM (cero GC).
     */
    function computeSmartGuides(box, othersFlat, othersCount, rawDx, rawDy, tol) {
        if (!ready || !wasm || !box || typeof wasm.diagram_smart_guides !== 'function') return null;
        try {
            var t0 = performance.now();
            var bPtr = ensureBuf(scratchSmall, 48); // 6 in + 6 out floats
            var oPtr = othersCount > 0 ? ensureBuf(scratchA, othersCount * 4 * 4) : 0;
            if (!bPtr || (othersCount > 0 && !oPtr)) return null;

            var bf = new Float32Array(wasm.memory.buffer, bPtr, 6);
            bf[0] = box.minX; bf[1] = box.minY;
            bf[2] = box.maxX; bf[3] = box.maxY;
            bf[4] = box.cx;   bf[5] = box.cy;
            if (othersCount > 0) {
                new Float32Array(wasm.memory.buffer, oPtr, othersCount * 4).set(othersFlat);
            }
            var outPtr = bPtr + 24;
            var ok = wasm.diagram_smart_guides(bPtr, oPtr, othersCount, rawDx, rawDy, tol, outPtr);
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!ok) return null;

            var res = new Float32Array(wasm.memory.buffer, outPtr, 6);
            var guides = [];
            if (res[2] > 0.5) guides.push({ type: 'v', pos: res[3] });
            if (res[4] > 0.5) guides.push({ type: 'h', pos: res[5] });
            return { dx: res[0], dy: res[1], guides: guides };
        } catch (e) {
            return null;
        }
    }

    /**
     * Diagrama: intersección AABB del marco de selección múltiple (marquee) en Rust WASM.
     */
    function marqueeHitTest(nodesFlat, nodeCount, rx0, ry0, rx1, ry1) {
        if (!ready || !wasm || !nodeCount || typeof wasm.diagram_marquee_hit !== 'function') return null;
        try {
            var t0 = performance.now();
            var nPtr = ensureBuf(scratchA, nodeCount * 4 * 4);
            var oPtr = ensureBuf(scratchB, nodeCount * 4);
            if (!nPtr || !oPtr) return null;
            new Float32Array(wasm.memory.buffer, nPtr, nodeCount * 4).set(nodesFlat);
            var hits = wasm.diagram_marquee_hit(nPtr, nodeCount, rx0, ry0, rx1, ry1, oPtr) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            var out = new Uint32Array(hits);
            if (hits > 0) out.set(new Uint32Array(wasm.memory.buffer, oPtr, hits));
            return out;
        } catch (e) {
            return null;
        }
    }

    window.EEnigmaTurbo = {
        isReady: function () { return ready; },
        version: version,
        detectDocumentCorners: detectDocumentCorners,
        warpPerspective: warpPerspective,
        applyLensFilter: applyLensFilter,
        applyPageFilter: applyPageFilter,
        buildBgIllumination: buildBgIllumination,
        applyUnsharpMask: applyUnsharpMask,
        fastPixelateRegion: fastPixelateRegion,
        simplifySmoothPath: simplifySmoothPath,
        transformPointsInPlace: transformPointsInPlace,
        setArchPageBuffer: setArchPageBuffer,
        clearArchPageBuffer: clearArchPageBuffer,
        sampleCachedPaperHex: sampleCachedPaperHex,
        samplePaperHex: samplePaperHex,
        computeDiagramEdgesBatch: computeDiagramEdgesBatch,
        computeSmartGuides: computeSmartGuides,
        marqueeHitTest: marqueeHitTest,
        readSeal: readSeal,
        stats: function () { return { ready: ready, ops: opsCount, totalMs: Math.round(totalMs) }; }
    };

    initWasm();
})();
