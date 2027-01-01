/* ═══════════════════════════════════════════════════════════════════════════
   EEnigmaPDF · Puente Acelerador Paralelo Blood WebAssembly (blood_wasm.js)
   Carga `wasm/eenigma_blood.wasm` (compilado con Blood -> wasm32 freestanding)
   en paralelo a `eenigma_turbo.wasm` (Rust) sin bloquear el arranque ni
   reemplazar ningún módulo existente. Incluye fallback automático a JS y
   expone la 5.ª capa del código de ADN forense.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    var wasm = null;
    var ready = false;
    var versionNum = 0;
    var opsCount = 0;
    var totalMs = 0;

    // Slots reutilizables en memoria lineal de Blood (cero fragmentación)
    var slotA = { ptr: 0, cap: 0 };
    var slotB = { ptr: 0, cap: 0 };
    var slotC = { ptr: 0, cap: 0 };
    var slotSmall = { ptr: 0, cap: 0 };

    function ensureBuf(slot, needed) {
        if (!wasm || needed <= 0) return 0;
        if (slot.cap >= needed && slot.ptr !== 0) return slot.ptr;
        if (slot.ptr !== 0) {
            try { wasm.blood_free(slot.ptr, slot.cap); } catch (e) {}
            slot.ptr = 0;
            slot.cap = 0;
        }
        var allocSize = Math.max(needed, Math.ceil(needed * 1.15));
        // Alinear a 16 bytes
        allocSize = (allocSize + 15) & ~15;
        var p = wasm.blood_alloc(allocSize, 16) >>> 0;
        if (!p) return 0;
        slot.ptr = p;
        slot.cap = allocSize;
        return p;
    }

    function initBloodWasm() {
        if (typeof WebAssembly === 'undefined') return;
        var url = './wasm/eenigma_blood.wasm';
        fetch(url).then(function (resp) {
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            return resp.arrayBuffer();
        }).then(function (bytes) {
            return WebAssembly.instantiate(bytes, {});
        }).then(function (result) {
            wasm = result.instance.exports;
            if (wasm && typeof wasm.__wasm_call_ctors === 'function') {
                try { wasm.__wasm_call_ctors(); } catch (e) {}
            }
            if (wasm && typeof wasm.blood_version === 'function') {
                versionNum = wasm.blood_version() >>> 0;
                ready = true;
                console.log('[EEnigmaBlood] Micro-módulo Blood WASM paralelo activo (sello v' + versionNum + ')');
            }
        }).catch(function (err) {
            console.warn('[EEnigmaBlood] Módulo opcional inactivo, fallback JS:', err && err.message ? err.message : err);
        });
    }

    function version() {
        if (!ready || !wasm || typeof wasm.blood_version !== 'function') return 0;
        try { return wasm.blood_version() >>> 0; } catch (e) { return 0; }
    }

    function readSeal() {
        if (!ready || !wasm || typeof wasm.blood_sig_len !== 'function' || typeof wasm.blood_sig_read !== 'function') {
            return null;
        }
        try {
            var n = wasm.blood_sig_len() >>> 0;
            if (!n) return null;
            var ptr = ensureBuf(slotSmall, n);
            if (!ptr) return null;
            var written = wasm.blood_sig_read(ptr, n) >>> 0;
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
     * Separador rápido de colisiones AABB en Blood WASM para Modo Diagrama Pro.
     * Modifica in-place las posiciones `nodes[i].x`, `nodes[i].y`.
     */
    function separateDiagram(nodeList, pad, passes) {
        if (!ready || !wasm || !nodeList || nodeList.length < 2) return false;
        try {
            var t0 = performance.now();
            var n = nodeList.length;
            var fCount = n * 2;
            var byteLen = fCount * 4;
            var cPtr = ensureBuf(slotA, byteLen);
            var sPtr = ensureBuf(slotB, byteLen);
            if (!cPtr || !sPtr) return false;

            var coords = new Float32Array(wasm.memory.buffer, cPtr, fCount);
            var sizes = new Float32Array(wasm.memory.buffer, sPtr, fCount);
            for (var i = 0; i < n; i++) {
                coords[i * 2] = Number(nodeList[i].x) || 0;
                coords[i * 2 + 1] = Number(nodeList[i].y) || 0;
                sizes[i * 2] = Number(nodeList[i].w) || 170;
                sizes[i * 2 + 1] = Number(nodeList[i].h) || 64;
            }

            wasm.blood_diagram_separate(cPtr, fCount, sPtr, fCount, pad || 26, passes || 10);

            var out = new Float32Array(wasm.memory.buffer, cPtr, fCount);
            for (var k = 0; k < n; k++) {
                if (isFinite(out[k * 2]) && isFinite(out[k * 2 + 1])) {
                    nodeList[k].x = out[k * 2];
                    nodeList[k].y = out[k * 2 + 1];
                }
            }
            opsCount++;
            totalMs += (performance.now() - t0);
            return true;
        } catch (e) {
            return false;
        }
    }

    /**
     * Motor físico Force-Directed + anti-solapamiento AABB en Blood WASM.
     * `nodeList[0]` se ancla como nodo raíz en (0, 0).
     * `edgePairs` es un arreglo plano de índices [fromIdx0, toIdx0, ...].
     */
    function relaxDiagram(nodeList, edgePairs, iterations, repulseK, springLen) {
        if (!ready || !wasm || !nodeList || nodeList.length < 2) return false;
        try {
            var t0 = performance.now();
            var n = nodeList.length;
            var fCount = n * 2;
            var byteLen = fCount * 4;
            var eLen = edgePairs ? edgePairs.length : 0;

            var cPtr = ensureBuf(slotA, byteLen);
            var sPtr = ensureBuf(slotB, byteLen);
            var ePtr = eLen > 0 ? ensureBuf(slotC, eLen * 4) : 0;
            if (!cPtr || !sPtr) return false;

            var coords = new Float32Array(wasm.memory.buffer, cPtr, fCount);
            var sizes = new Float32Array(wasm.memory.buffer, sPtr, fCount);
            for (var i = 0; i < n; i++) {
                coords[i * 2] = Number(nodeList[i].x) || 0;
                coords[i * 2 + 1] = Number(nodeList[i].y) || 0;
                sizes[i * 2] = Number(nodeList[i].w) || 170;
                sizes[i * 2 + 1] = Number(nodeList[i].h) || 64;
            }
            if (eLen > 0 && ePtr) {
                var eView = new Uint32Array(wasm.memory.buffer, ePtr, eLen);
                for (var e = 0; e < eLen; e++) eView[e] = edgePairs[e] >>> 0;
            }

            var ok = wasm.blood_diagram_relax(
                cPtr, fCount,
                sPtr, fCount,
                ePtr, eLen,
                iterations || 65,
                repulseK || 78000,
                springLen || 255
            ) >>> 0;
            if (!ok) return false;

            var out = new Float32Array(wasm.memory.buffer, cPtr, fCount);
            for (var k = 0; k < n; k++) {
                if (isFinite(out[k * 2]) && isFinite(out[k * 2 + 1])) {
                    nodeList[k].x = out[k * 2];
                    nodeList[k].y = out[k * 2 + 1];
                }
            }
            opsCount++;
            totalMs += (performance.now() - t0);
            return true;
        } catch (e) {
            return false;
        }
    }

    /**
     * Detecta el rectángulo de contenido no blanco [minX, minY, maxX, maxY] en Blood WASM.
     */
    function autoCropBounds(rgba, w, h, whiteThr) {
        if (!ready || !wasm || !rgba || !w || !h) return null;
        try {
            var t0 = performance.now();
            var bytes = w * h * 4;
            var inPtr = ensureBuf(slotA, bytes);
            var outPtr = ensureBuf(slotSmall, 16);
            if (!inPtr || !outPtr) return null;

            new Uint8Array(wasm.memory.buffer, inPtr, bytes).set(rgba);
            var ok = wasm.blood_auto_crop_bounds(inPtr, bytes, w >>> 0, h >>> 0, (whiteThr || 242) >>> 0, outPtr, 4) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!ok) return null;

            var r = new Uint32Array(wasm.memory.buffer, outPtr, 4);
            return { minX: r[0], minY: r[1], maxX: r[2], maxY: r[3] };
        } catch (e) {
            return null;
        }
    }

    /**
     * Métricas rápidas de luminancia, tinta y huella FNV-1a en una sola pasada Blood WASM.
     */
    function pageLumaStats(rgba) {
        if (!ready || !wasm || !rgba || rgba.length < 4) return null;
        try {
            var t0 = performance.now();
            var bytes = rgba.length;
            var inPtr = ensureBuf(slotA, bytes);
            var outPtr = ensureBuf(slotSmall, 16);
            if (!inPtr || !outPtr) return null;

            new Uint8Array(wasm.memory.buffer, inPtr, bytes).set(rgba);
            var ok = wasm.blood_page_luma_stats(inPtr, bytes, outPtr, 4) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!ok) return null;

            var st = new Uint32Array(wasm.memory.buffer, outPtr, 4);
            return {
                avgLuma: st[0],
                inkPermille: st[1],
                whitePermille: st[2],
                hash: st[3] >>> 0
            };
        } catch (e) {
            return null;
        }
    }

    function fnv1aHash(bytes, seed) {
        if (!ready || !wasm || !bytes) return 0;
        try {
            var n = bytes.length;
            if (!n) return 0;
            var ptr = ensureBuf(slotA, n);
            if (!ptr) return 0;
            new Uint8Array(wasm.memory.buffer, ptr, n).set(bytes);
            return wasm.blood_fnv1a_hash(ptr, n, (seed || 0) >>> 0) >>> 0;
        } catch (e) {
            return 0;
        }
    }

    /**
     * Studio: bounding box exacto [minX, minY, maxX, maxY] de un trazo libre en Blood WASM.
     */
    function studioPathBounds(points) {
        if (!ready || !wasm || !points || !points.length || typeof wasm.blood_studio_path_bounds !== 'function') return null;
        try {
            var t0 = performance.now();
            var n = points.length;
            var fCount = n * 2;
            var inPtr = ensureBuf(slotA, fCount * 4);
            var outPtr = ensureBuf(slotSmall, 16);
            if (!inPtr || !outPtr) return null;
            var view = new Float32Array(wasm.memory.buffer, inPtr, fCount);
            for (var i = 0; i < n; i++) {
                view[i * 2] = points[i].x;
                view[i * 2 + 1] = points[i].y;
            }
            var ok = wasm.blood_studio_path_bounds(inPtr, fCount, outPtr, 4) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!ok) return null;
            var r = new Float32Array(wasm.memory.buffer, outPtr, 4);
            return { minX: r[0], minY: r[1], maxX: r[2], maxY: r[3] };
        } catch (e) {
            return null;
        }
    }

    /**
     * Studio: hit-test en orden Z inverso sobre un arreglo plano [x, y, w, h, ...] en Blood WASM.
     * Devuelve el índice 0-based de la capa impactada o -1 si no hubo impacto.
     */
    function studioHitTest(rectsFlat, px, py, tol) {
        if (!ready || !wasm || !rectsFlat || rectsFlat.length < 4 || typeof wasm.blood_studio_hittest !== 'function') return -2;
        try {
            var t0 = performance.now();
            var fCount = rectsFlat.length;
            var inPtr = ensureBuf(slotA, fCount * 4);
            if (!inPtr) return -2;
            new Float32Array(wasm.memory.buffer, inPtr, fCount).set(rectsFlat);
            var hit1 = wasm.blood_studio_hittest(inPtr, fCount, px, py, tol || 8) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            return hit1 > 0 ? (hit1 - 1) : -1;
        } catch (e) {
            return -2;
        }
    }

    /**
     * Studio: guías magnéticas de alineación contra centro de página y capas hermanas.
     */
    function studioSnapAlign(bx, by, bw, bh, pageW, pageH, othersFlat, tol) {
        if (!ready || !wasm || typeof wasm.blood_studio_snap_align !== 'function') return null;
        try {
            var t0 = performance.now();
            var fCount = othersFlat ? othersFlat.length : 0;
            var inPtr = fCount > 0 ? ensureBuf(slotA, fCount * 4) : ensureBuf(slotA, 16);
            var outPtr = ensureBuf(slotSmall, 24);
            if (!inPtr || !outPtr) return null;
            if (fCount > 0) {
                new Float32Array(wasm.memory.buffer, inPtr, fCount).set(othersFlat);
            }
            var ok = wasm.blood_studio_snap_align(
                bx, by, bw, bh, pageW, pageH,
                inPtr, fCount, tol || 8,
                outPtr, 6
            ) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!ok) return null;
            var r = new Float32Array(wasm.memory.buffer, outPtr, 6);
            return {
                dx: r[0], dy: r[1],
                hasGx: r[2] > 0.5, gx: r[3],
                hasGy: r[4] > 0.5, gy: r[5]
            };
        } catch (e) {
            return null;
        }
    }

    /**
     * Arquitecto: agrupa fragmentos de texto ordenados en líneas limpias en Blood WASM.
     */
    function archMergeTextLines(sortedBlocks) {
        if (!ready || !wasm || !sortedBlocks || !sortedBlocks.length || typeof wasm.blood_arch_merge_lines !== 'function') return null;
        try {
            var t0 = performance.now();
            var n = sortedBlocks.length;
            var fCount = n * 4;
            var inPtr = ensureBuf(slotA, fCount * 4);
            var outBoxPtr = ensureBuf(slotB, fCount * 4);
            var outGrpPtr = ensureBuf(slotC, n * 4);
            if (!inPtr || !outBoxPtr || !outGrpPtr) return null;

            var inView = new Float32Array(wasm.memory.buffer, inPtr, fCount);
            for (var i = 0; i < n; i++) {
                var b = sortedBlocks[i];
                inView[i * 4] = b.x;
                inView[i * 4 + 1] = b.y;
                inView[i * 4 + 2] = b.w;
                inView[i * 4 + 3] = b.h;
            }

            var gCount = wasm.blood_arch_merge_lines(inPtr, fCount, outBoxPtr, fCount, outGrpPtr, n) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!gCount) return null;

            var boxView = new Float32Array(wasm.memory.buffer, outBoxPtr, gCount * 4);
            var grpView = new Uint32Array(wasm.memory.buffer, outGrpPtr, n);

            var merged = new Array(gCount);
            var lastRight = new Float32Array(gCount);
            for (var g = 0; g < gCount; g++) {
                merged[g] = {
                    text: '',
                    x: boxView[g * 4],
                    y: boxView[g * 4 + 1],
                    w: boxView[g * 4 + 2],
                    h: boxView[g * 4 + 3]
                };
                lastRight[g] = -999;
            }
            for (var k = 0; k < n; k++) {
                var gi = grpView[k];
                var blk = sortedBlocks[k];
                if (gi < gCount) {
                    if (merged[gi].text.length === 0) {
                        merged[gi].text = blk.text;
                    } else {
                        var gap = blk.x - lastRight[gi];
                        merged[gi].text += (gap > 0.003 ? ' ' : '') + blk.text;
                    }
                    lastRight[gi] = Math.max(lastRight[gi], blk.x + blk.w);
                }
            }
            return merged;
        } catch (e) {
            return null;
        }
    }

    /**
     * Arquitecto: alineación magnética normalizada [0..1] al arrastrar elementos.
     */
    function archSnapDrag(ix, iy, iw, ih, othersFlat, tol) {
        if (!ready || !wasm || typeof wasm.blood_arch_snap_drag !== 'function') return null;
        try {
            var t0 = performance.now();
            var fCount = othersFlat ? othersFlat.length : 0;
            var inPtr = fCount > 0 ? ensureBuf(slotA, fCount * 4) : ensureBuf(slotA, 16);
            var outPtr = ensureBuf(slotSmall, 24);
            if (!inPtr || !outPtr) return null;
            if (fCount > 0) {
                new Float32Array(wasm.memory.buffer, inPtr, fCount).set(othersFlat);
            }
            var ok = wasm.blood_arch_snap_drag(
                ix, iy, iw, ih,
                inPtr, fCount, tol || 0.008,
                outPtr, 6
            ) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!ok) return null;
            var r = new Float32Array(wasm.memory.buffer, outPtr, 6);
            return {
                x: r[0], y: r[1],
                hasVx: r[2] > 0.5, vx: r[3],
                hasHy: r[4] > 0.5, hy: r[5]
            };
        } catch (e) {
            return null;
        }
    }

    /**
     * Diagrama: bounding box + encuadre óptimo de cámara en una pasada Blood WASM.
     */
    function diagramBoundsFit(nodeList, viewW, viewH, pad, minSc, maxSc) {
        if (!ready || !wasm || !nodeList || !nodeList.length || typeof wasm.blood_diagram_bounds_fit !== 'function') return null;
        try {
            var t0 = performance.now();
            var n = nodeList.length;
            var fCount = n * 4;
            var inPtr = ensureBuf(slotA, fCount * 4);
            var outPtr = ensureBuf(slotSmall, 28);
            if (!inPtr || !outPtr) return null;
            var view = new Float32Array(wasm.memory.buffer, inPtr, fCount);
            for (var i = 0; i < n; i++) {
                var nd = nodeList[i];
                view[i * 4] = nd.x;
                view[i * 4 + 1] = nd.y;
                view[i * 4 + 2] = nd.w;
                view[i * 4 + 3] = nd.h;
            }
            var ok = wasm.blood_diagram_bounds_fit(
                inPtr, fCount,
                viewW || 800, viewH || 600,
                pad !== undefined ? pad : 72,
                minSc !== undefined ? minSc : 0.30,
                maxSc !== undefined ? maxSc : 1.45,
                outPtr, 7
            ) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            if (!ok) return null;
            var r = new Float32Array(wasm.memory.buffer, outPtr, 7);
            return {
                minX: r[0], minY: r[1], maxX: r[2], maxY: r[3],
                scale: r[4], camX: r[5], camY: r[6]
            };
        } catch (e) {
            return null;
        }
    }

    /**
     * Diagrama: culling de viewport en Blood WASM para fluidez en diagramas grandes.
     */
    function diagramViewportCull(nodeList, vx0, vy0, vx1, vy1, margin) {
        if (!ready || !wasm || !nodeList || !nodeList.length || typeof wasm.blood_diagram_viewport_cull !== 'function') return null;
        try {
            var t0 = performance.now();
            var n = nodeList.length;
            var fCount = n * 4;
            var inPtr = ensureBuf(slotA, fCount * 4);
            var outPtr = ensureBuf(slotB, n * 4);
            if (!inPtr || !outPtr) return null;
            var view = new Float32Array(wasm.memory.buffer, inPtr, fCount);
            for (var i = 0; i < n; i++) {
                var nd = nodeList[i];
                view[i * 4] = nd.x;
                view[i * 4 + 1] = nd.y;
                view[i * 4 + 2] = nd.w;
                view[i * 4 + 3] = nd.h;
            }
            var visCount = wasm.blood_diagram_viewport_cull(
                inPtr, fCount, vx0, vy0, vx1, vy1, margin || 160, outPtr, n
            ) >>> 0;
            opsCount++;
            totalMs += (performance.now() - t0);
            var mask = new Uint32Array(n);
            mask.set(new Uint32Array(wasm.memory.buffer, outPtr, n));
            return { visibleCount: visCount, mask: mask };
        } catch (e) {
            return null;
        }
    }

    /**
     * Laboratorio Espectral Forense en Blood WASM:
     * mode: 1=mic_yellow, 2=thermal_rescue, 3=ela_anomalies, 4=lsb_plane
     */
    function spectralEnhance(rgba, w, h, mode, gainPct) {
        if (!ready || !wasm || !rgba || !w || !h || typeof wasm.blood_spectral_enhance !== 'function') return false;
        try {
            var t0 = performance.now();
            var bytes = w * h * 4;
            var ptr = ensureBuf(slotA, bytes);
            if (!ptr) return false;
            new Uint8Array(wasm.memory.buffer, ptr, bytes).set(rgba);
            var ok = wasm.blood_spectral_enhance(ptr, bytes, w >>> 0, h >>> 0, (mode || 2) >>> 0, (gainPct || 160) >>> 0) >>> 0;
            if (!ok) return false;
            rgba.set(new Uint8Array(wasm.memory.buffer, ptr, bytes));
            opsCount++;
            totalMs += (performance.now() - t0);
            return true;
        } catch (e) {
            return false;
        }
    }

    /**
     * Comparador visual píxel a píxel entre dos imágenes RGBA del mismo tamaño en Blood WASM.
     * Devuelve { changed, total, similarityPct, diffRgba }.
     */
    function visualDiff(rgbaA, rgbaB, threshold) {
        if (!ready || !wasm || !rgbaA || !rgbaB || rgbaA.length !== rgbaB.length || typeof wasm.blood_visual_diff !== 'function') return null;
        try {
            var t0 = performance.now();
            var bytes = rgbaA.length;
            var pA = ensureBuf(slotA, bytes);
            var pB = ensureBuf(slotB, bytes);
            var pOut = ensureBuf(slotC, bytes);
            if (!pA || !pB || !pOut) return null;
            new Uint8Array(wasm.memory.buffer, pA, bytes).set(rgbaA);
            new Uint8Array(wasm.memory.buffer, pB, bytes).set(rgbaB);
            var changed = wasm.blood_visual_diff(pA, bytes, pB, bytes, pOut, bytes, (threshold || 22) >>> 0) >>> 0;
            var diffRgba = new Uint8ClampedArray(bytes);
            diffRgba.set(new Uint8Array(wasm.memory.buffer, pOut, bytes));
            var total = bytes >>> 2;
            opsCount++;
            totalMs += (performance.now() - t0);
            return {
                changed: changed,
                total: total,
                similarityPct: total > 0 ? Math.max(0, Math.min(100, ((total - changed) / total) * 100)) : 100,
                diffRgba: diffRgba
            };
        } catch (e) {
            return null;
        }
    }

    window.EEnigmaBlood = {
        isReady: function () { return ready; },
        version: version,
        readSeal: readSeal,
        separateDiagram: separateDiagram,
        relaxDiagram: relaxDiagram,
        autoCropBounds: autoCropBounds,
        pageLumaStats: pageLumaStats,
        fnv1aHash: fnv1aHash,
        studioPathBounds: studioPathBounds,
        studioHitTest: studioHitTest,
        studioSnapAlign: studioSnapAlign,
        archMergeTextLines: archMergeTextLines,
        archSnapDrag: archSnapDrag,
        diagramBoundsFit: diagramBoundsFit,
        diagramViewportCull: diagramViewportCull,
        spectralEnhance: spectralEnhance,
        visualDiff: visualDiff,
        stats: function () {
            return { ready: ready, version: versionNum, ops: opsCount, totalMs: Math.round(totalMs) };
        }
    };

    initBloodWasm();
})();
