//! EEnigmaPDF · Módulo Acelerador Rust -> WebAssembly (v3.0.0)
//! Acelera detección de bordes del escáner, corrección de perspectiva (homografía bilineal),
//! filtros estilo Microsoft Lens y filtros de página por lote con cero dependencias externas.

use std::alloc::{alloc as std_alloc, dealloc as std_dealloc, Layout};
use std::slice;

// Sello forense cifrado (XOR con clave rotatoria · cero texto plano en el binario .wasm)
static CORE_SEAL_BYTES: [u8; 102] = [
    185, 156, 108, 6, 47, 216, 255, 171, 96, 71, 22, 24, 231, 211, 131, 113,
    54, 44, 22, 232, 209, 139, 14, 78, 48, 4, 251, 181, 132, 98, 54, 35,
    16, 248, 182, 142, 123, 53, 57, 20, 201, 164, 144, 75, 84, 56, 240, 185,
    169, 140, 92, 118, 31, 200, 239, 219, 226, 77, 85, 21, 233, 202, 191, 157,
    6, 84, 26, 130, 186, 197, 236, 13, 24, 18, 239, 214, 188, 231, 55, 83,
    121, 213, 193, 183, 153, 63, 93, 126, 130, 215, 185, 20, 52, 95, 111, 128,
    171, 205, 97, 56, 44, 16,
];

#[inline(always)]
fn seal_byte(i: usize) -> u8 {
    let k = ((i.wrapping_mul(37).wrapping_add(0x5A)) ^ 0xA6) as u8;
    CORE_SEAL_BYTES[i] ^ k
}

#[no_mangle]
pub extern "C" fn turbo_version() -> u32 {
    // Enlazado al sello forense para que el optimizador nunca descarte la tabla
    let check = (seal_byte(0) == b'E') as u32;
    299 + check
}

#[no_mangle]
pub extern "C" fn turbo_sig_len() -> usize {
    CORE_SEAL_BYTES.len()
}

#[no_mangle]
pub extern "C" fn turbo_sig_read(out_ptr: *mut u8, max_len: usize) -> usize {
    if out_ptr.is_null() || max_len == 0 {
        return 0;
    }
    let n = CORE_SEAL_BYTES.len().min(max_len);
    let out = unsafe { slice::from_raw_parts_mut(out_ptr, n) };
    for i in 0..n {
        out[i] = seal_byte(i);
    }
    n
}

#[no_mangle]
pub extern "C" fn wasm_alloc(size: usize) -> *mut u8 {
    if size == 0 {
        return std::ptr::null_mut();
    }
    let layout = match Layout::from_size_align(size, 8) {
        Ok(l) => l,
        Err(_) => return std::ptr::null_mut(),
    };
    unsafe { std_alloc(layout) }
}

#[no_mangle]
pub extern "C" fn wasm_dealloc(ptr: *mut u8, size: usize) {
    if ptr.is_null() || size == 0 {
        return;
    }
    if let Ok(layout) = Layout::from_size_align(size, 8) {
        unsafe { std_dealloc(ptr, layout) };
    }
}

#[inline(always)]
fn rgba_byte_len(w: usize, h: usize) -> Option<usize> {
    w.checked_mul(h)?.checked_mul(4)
}

#[inline(always)]
fn clamp_u8(v: f32) -> u8 {
    if v <= 0.0 {
        0
    } else if v >= 255.0 {
        255
    } else {
        v as u8
    }
}

/// Detección de 4 esquinas de hoja (Otsu + cierre morfológico + componente central + Hull convexo).
/// Escribe 8 floats [x0, y0, x1, y1, x2, y2, x3, y3] normalizados [0..1] en `out_f32_ptr`.
/// Devuelve 1 si detectó el cuadrilátero con confianza, 0 para usar el margen por defecto.
#[no_mangle]
pub extern "C" fn detect_document_corners(
    rgba_ptr: *const u8,
    w: usize,
    h: usize,
    out_f32_ptr: *mut f32,
) -> i32 {
    if rgba_ptr.is_null() || out_f32_ptr.is_null() || w < 24 || h < 24 {
        return 0;
    }
    let byte_len = match rgba_byte_len(w, h) {
        Some(len) => len,
        None => return 0,
    };
    let n = byte_len / 4;
    let data = unsafe { slice::from_raw_parts(rgba_ptr, byte_len) };
    let mut lum = vec![0u8; n];
    let mut sat = vec![0u8; n];
    let mut hist = [0u32; 256];

    for i in 0..n {
        let p = i * 4;
        let r = data[p] as u32;
        let g = data[p + 1] as u32;
        let b = data[p + 2] as u32;
        let l = ((77 * r + 150 * g + 29 * b) >> 8) as u8;
        let mx = r.max(g).max(b);
        let mn = r.min(g).min(b);
        lum[i] = l;
        sat[i] = if mx > 0 { (((mx - mn) * 255) / mx) as u8 } else { 0 };
        hist[l as usize] += 1;
    }

    // 1) Umbral de Otsu
    let mut sum_all: f64 = 0.0;
    for t in 0..256 {
        sum_all += (t as f64) * (hist[t] as f64);
    }
    let mut sum_b: f64 = 0.0;
    let mut w_b: u32 = 0;
    let mut max_var: f64 = -1.0;
    let mut otsu: f64 = 128.0;
    let n_u32 = n as u32;

    for t in 0..256 {
        w_b += hist[t];
        if w_b == 0 {
            continue;
        }
        let w_f = n_u32 - w_b;
        if w_f == 0 {
            break;
        }
        sum_b += (t as f64) * (hist[t] as f64);
        let m_b = sum_b / (w_b as f64);
        let m_f = (sum_all - sum_b) / (w_f as f64);
        let diff = m_b - m_f;
        let between = (w_b as f64) * (w_f as f64) * diff * diff;
        if between > max_var {
            max_var = between;
            otsu = t as f64;
        }
    }

    // 2) Luminancia promedio en borde exterior vs centro
    let mut border_sum: u64 = 0;
    let mut border_cnt: u64 = 0;
    let mut center_sum: u64 = 0;
    let mut center_cnt: u64 = 0;
    let cx0 = (w * 28) / 100;
    let cx1 = (w * 72) / 100;
    let cy0 = (h * 28) / 100;
    let cy1 = (h * 72) / 100;

    for y in 0..h {
        let row = y * w;
        for x in 0..w {
            let v = lum[row + x] as u64;
            if x < 6 || x >= w - 6 || y < 6 || y >= h - 6 {
                border_sum += v;
                border_cnt += 1;
            } else if x > cx0 && x < cx1 && y > cy0 && y < cy1 {
                center_sum += v;
                center_cnt += 1;
            }
        }
    }
    let border_avg = (border_sum as f64) / (border_cnt.max(1) as f64);
    let center_avg = (center_sum as f64) / (center_cnt.max(1) as f64);
    if center_avg <= border_avg + 14.0 {
        return 0;
    }

    let thr = (otsu * 0.92)
        .max(border_avg + (center_avg - border_avg) * 0.36)
        .round() as u8;

    let mut mask = vec![0u8; n];
    for i in 0..n {
        if lum[i] >= thr && sat[i] < 165 {
            mask[i] = 1;
        }
    }

    // 3) Cierre morfológico rápido (cruz de radio 2 para cerrar letras oscuras)
    let mut dil = vec![0u8; n];
    for y in 2..(h - 2) {
        let row = y * w;
        for x in 2..(w - 2) {
            let idx = row + x;
            if mask[idx] != 0
                || mask[idx - 1] != 0
                || mask[idx + 1] != 0
                || mask[idx - w] != 0
                || mask[idx + w] != 0
                || mask[idx - 2] != 0
                || mask[idx + 2] != 0
                || mask[idx - w * 2] != 0
                || mask[idx + w * 2] != 0
            {
                dil[idx] = 1;
            }
        }
    }

    // 4) Componente conectado más grande que toque el 50% central
    let mut visited = vec![0u8; n];
    let mut queue = vec![0usize; n];
    let mut best_pts: Vec<(i32, i32)> = Vec::new();
    let mut best_area: usize = 0;

    let c_min_x = w / 4;
    let c_max_x = (w * 3) / 4;
    let c_min_y = h / 4;
    let c_max_y = (h * 3) / 4;

    let mut sy = c_min_y;
    while sy < c_max_y {
        let mut sx = c_min_x;
        while sx < c_max_x {
            let start = sy * w + sx;
            if dil[start] != 0 && visited[start] == 0 {
                let mut q_head = 0usize;
                let mut q_tail = 0usize;
                queue[q_tail] = start;
                q_tail += 1;
                visited[start] = 1;

                let mut boundary: Vec<(i32, i32)> = Vec::with_capacity(512);
                let mut count = 0usize;

                while q_head < q_tail {
                    let cur = queue[q_head];
                    q_head += 1;
                    count += 1;
                    let cx = cur % w;
                    let cy = cur / w;
                    let mut is_edge = false;

                    if cx > 1 && dil[cur - 1] != 0 {
                        if visited[cur - 1] == 0 {
                            visited[cur - 1] = 1;
                            queue[q_tail] = cur - 1;
                            q_tail += 1;
                        }
                    } else {
                        is_edge = true;
                    }
                    if cx + 2 < w && dil[cur + 1] != 0 {
                        if visited[cur + 1] == 0 {
                            visited[cur + 1] = 1;
                            queue[q_tail] = cur + 1;
                            q_tail += 1;
                        }
                    } else {
                        is_edge = true;
                    }
                    if cy > 1 && dil[cur - w] != 0 {
                        if visited[cur - w] == 0 {
                            visited[cur - w] = 1;
                            queue[q_tail] = cur - w;
                            q_tail += 1;
                        }
                    } else {
                        is_edge = true;
                    }
                    if cy + 2 < h && dil[cur + w] != 0 {
                        if visited[cur + w] == 0 {
                            visited[cur + w] = 1;
                            queue[q_tail] = cur + w;
                            q_tail += 1;
                        }
                    } else {
                        is_edge = true;
                    }

                    if is_edge {
                        boundary.push((cx as i32, cy as i32));
                    }
                }
                if count > best_area {
                    best_area = count;
                    best_pts = boundary;
                }
            }
            sx += 3;
        }
        sy += 3;
    }

    let nf = n as f64;
    if best_pts.len() < 4 || (best_area as f64) <= nf * 0.14 || (best_area as f64) >= nf * 0.94 {
        return 0;
    }

    // 5) Hull convexo (Andrew's monotone chain)
    best_pts.sort_unstable_by(|a, b| a.0.cmp(&b.0).then(a.1.cmp(&b.1)));
    #[inline(always)]
    fn cross(o: (i32, i32), a: (i32, i32), b: (i32, i32)) -> i64 {
        (a.0 - o.0) as i64 * (b.1 - o.1) as i64 - (a.1 - o.1) as i64 * (b.0 - o.0) as i64
    }

    let mut lower: Vec<(i32, i32)> = Vec::with_capacity(64);
    for &pt in &best_pts {
        while lower.len() >= 2 && cross(lower[lower.len() - 2], lower[lower.len() - 1], pt) <= 0 {
            lower.pop();
        }
        lower.push(pt);
    }
    let mut upper: Vec<(i32, i32)> = Vec::with_capacity(64);
    for &pt in best_pts.iter().rev() {
        while upper.len() >= 2 && cross(upper[upper.len() - 2], upper[upper.len() - 1], pt) <= 0 {
            upper.pop();
        }
        upper.push(pt);
    }
    lower.pop();
    upper.pop();
    lower.extend_from_slice(&upper);
    if lower.len() < 4 {
        return 0;
    }

    // 6) 4 esquinas extremas
    let mut tl = lower[0];
    let mut tr = lower[0];
    let mut br = lower[0];
    let mut bl = lower[0];
    let mut min_s = i32::MAX;
    let mut max_s = i32::MIN;
    let mut max_d = i32::MIN;
    let mut min_d = i32::MAX;

    for &pt in &lower {
        let s = pt.0 + pt.1;
        let d = pt.0 - pt.1;
        if s < min_s { min_s = s; tl = pt; }
        if s > max_s { max_s = s; br = pt; }
        if d > max_d { max_d = d; tr = pt; }
        if d < min_d { min_d = d; bl = pt; }
    }

    let wf = w as f32;
    let hf = h as f32;
    let q = [
        ((tl.0 as f32) / wf).clamp(0.01, 0.99), ((tl.1 as f32) / hf).clamp(0.01, 0.99),
        ((tr.0 as f32) / wf).clamp(0.01, 0.99), ((tr.1 as f32) / hf).clamp(0.01, 0.99),
        ((br.0 as f32) / wf).clamp(0.01, 0.99), ((br.1 as f32) / hf).clamp(0.01, 0.99),
        ((bl.0 as f32) / wf).clamp(0.01, 0.99), ((bl.1 as f32) / hf).clamp(0.01, 0.99),
    ];

    let area = ((q[0] * q[3] - q[2] * q[1])
        + (q[2] * q[5] - q[4] * q[3])
        + (q[4] * q[7] - q[6] * q[5])
        + (q[6] * q[1] - q[0] * q[7]))
        .abs()
        * 0.5;

    if area <= 0.16 || area >= 0.96 {
        return 0;
    }

    let out = unsafe { slice::from_raw_parts_mut(out_f32_ptr, 8) };
    out.copy_from_slice(&q);
    1
}

/// Resuelve homografía proyectiva 8x8 por eliminación Gaussiana con pivoteo parcial.
fn solve_homography(dst: [(f64, f64); 4], src: [(f64, f64); 4]) -> [f64; 9] {
    let mut a = [[0.0f64; 8]; 8];
    let mut b = [0.0f64; 8];
    for i in 0..4 {
        let (x, y) = dst[i];
        let (u, v) = src[i];
        let r0 = i * 2;
        let r1 = r0 + 1;
        a[r0] = [x, y, 1.0, 0.0, 0.0, 0.0, -u * x, -u * y];
        b[r0] = u;
        a[r1] = [0.0, 0.0, 0.0, x, y, 1.0, -v * x, -v * y];
        b[r1] = v;
    }

    for col in 0..8 {
        let mut piv = col;
        let mut best = a[col][col].abs();
        for r in (col + 1)..8 {
            let v = a[r][col].abs();
            if v > best {
                best = v;
                piv = r;
            }
        }
        if piv != col {
            a.swap(col, piv);
            b.swap(col, piv);
        }
        let div = if a[col][col].abs() > 1e-12 { a[col][col] } else { 1e-12 };
        for c in col..8 {
            a[col][c] /= div;
        }
        b[col] /= div;
        for rr in 0..8 {
            if rr == col {
                continue;
            }
            let fac = a[rr][col];
            if fac == 0.0 {
                continue;
            }
            for cc in col..8 {
                a[rr][cc] -= fac * a[col][cc];
            }
            b[rr] -= fac * b[col];
        }
    }

    [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], 1.0]
}

/// Corrección de perspectiva real con interpolación bilineal a velocidad nativa WASM.
/// `corners_ptr` apunta a 8 floats normalizados [x0,y0, x1,y1, x2,y2, x3,y3].
#[no_mangle]
pub extern "C" fn warp_perspective(
    src_ptr: *const u8,
    sw: usize,
    sh: usize,
    dst_ptr: *mut u8,
    dw: usize,
    dh: usize,
    corners_ptr: *const f32,
) -> i32 {
    if src_ptr.is_null() || dst_ptr.is_null() || corners_ptr.is_null() || sw < 2 || sh < 2 || dw < 2 || dh < 2 {
        return 0;
    }
    let c = unsafe { slice::from_raw_parts(corners_ptr, 8) };
    let swf = sw as f64;
    let shf = sh as f64;
    let src_pts = [
        (c[0] as f64 * swf, c[1] as f64 * shf),
        (c[2] as f64 * swf, c[3] as f64 * shf),
        (c[4] as f64 * swf, c[5] as f64 * shf),
        (c[6] as f64 * swf, c[7] as f64 * shf),
    ];
    let dst_pts = [
        (0.0, 0.0),
        ((dw - 1) as f64, 0.0),
        ((dw - 1) as f64, (dh - 1) as f64),
        (0.0, (dh - 1) as f64),
    ];

    let h = solve_homography(dst_pts, src_pts);
    let h0 = h[0] as f32; let h1 = h[1] as f32; let h2 = h[2] as f32;
    let h3 = h[3] as f32; let h4 = h[4] as f32; let h5 = h[5] as f32;
    let h6 = h[6] as f32; let h7 = h[7] as f32; let h8 = h[8] as f32;

    let src_len = match rgba_byte_len(sw, sh) {
        Some(len) => len,
        None => return 0,
    };
    let dst_len = match rgba_byte_len(dw, dh) {
        Some(len) => len,
        None => return 0,
    };
    let s_data = unsafe { slice::from_raw_parts(src_ptr, src_len) };
    let o_data = unsafe { slice::from_raw_parts_mut(dst_ptr, dst_len) };
    let max_x = (sw - 1) as i32;
    let max_y = (sh - 1) as i32;
    let sw4 = sw * 4;

    for y in 0..dh {
        let yf = y as f32;
        let y1 = h1 * yf + h2;
        let y4 = h4 * yf + h5;
        let y7 = h7 * yf + h8;
        let row_off = y * dw * 4;

        for x in 0..dw {
            let xf = x as f32;
            let w_inv = 1.0 / (h6 * xf + y7);
            let sx = (h0 * xf + y1) * w_inv;
            let sy = (h3 * xf + y4) * w_inv;
            let di = row_off + x * 4;

            let x0 = sx.floor() as i32;
            let y0 = sy.floor() as i32;
            if x0 < 0 || y0 < 0 || x0 >= max_x || y0 >= max_y {
                o_data[di] = 255;
                o_data[di + 1] = 255;
                o_data[di + 2] = 255;
                o_data[di + 3] = 255;
                continue;
            }

            let fx = sx - (x0 as f32);
            let fy = sy - (y0 as f32);
            let omx = 1.0 - fx;
            let omy = 1.0 - fy;
            let w00 = omx * omy;
            let w10 = fx * omy;
            let w01 = omx * fy;
            let w11 = fx * fy;

            let i00 = (y0 as usize) * sw4 + (x0 as usize) * 4;
            let i10 = i00 + 4;
            let i01 = i00 + sw4;
            let i11 = i01 + 4;

            let r = (s_data[i00] as f32) * w00 + (s_data[i10] as f32) * w10 + (s_data[i01] as f32) * w01 + (s_data[i11] as f32) * w11;
            let g = (s_data[i00 + 1] as f32) * w00 + (s_data[i10 + 1] as f32) * w10 + (s_data[i01 + 1] as f32) * w01 + (s_data[i11 + 1] as f32) * w11;
            let b = (s_data[i00 + 2] as f32) * w00 + (s_data[i10 + 2] as f32) * w10 + (s_data[i01 + 2] as f32) * w01 + (s_data[i11 + 2] as f32) * w11;

            o_data[di] = clamp_u8(r);
            o_data[di + 1] = clamp_u8(g);
            o_data[di + 2] = clamp_u8(b);
            o_data[di + 3] = 255;
        }
    }
    1
}

/// Filtros del escáner estilo Microsoft Lens in-place (acelerado con LUT 256 para brillo/contraste).
/// `filter_code`: 0=original, 1=magic, 2=doc_bw, 3=grayscale, 4=whiteboard.
#[no_mangle]
pub extern "C" fn apply_lens_filter(
    rgba_ptr: *mut u8,
    bg_ptr: *const u8,
    w: usize,
    h: usize,
    filter_code: i32,
    bright: f32,
    contr: f32,
) -> i32 {
    if rgba_ptr.is_null() || w == 0 || h == 0 {
        return 0;
    }
    let len = match rgba_byte_len(w, h) {
        Some(v) => v,
        None => return 0,
    };
    let d = unsafe { slice::from_raw_parts_mut(rgba_ptr, len) };
    let has_bg = !bg_ptr.is_null();
    let bg = if has_bg {
        unsafe { slice::from_raw_parts(bg_ptr, len) }
    } else {
        &[]
    };

    let safe_contr = contr.clamp(-100.0, 100.0);
    let c_factor = (259.0 * (safe_contr * 2.2 + 255.0)) / (255.0 * (259.0 - safe_contr * 2.2));
    let b_off = bright.clamp(-100.0, 100.0) * 1.8;
    let adjust_bc = safe_contr != 0.0 || bright != 0.0;

    // LUT precalculada de brillo/contraste (elimina millones de multiplicaciones flotantes)
    let mut bc_lut = [0u8; 256];
    if adjust_bc {
        for v in 0..256 {
            bc_lut[v] = clamp_u8(c_factor * (v as f32 - 128.0) + 128.0 + b_off);
        }
    }

    // Ruta ultrarrápida para filtro 0 (original solo brillo/contraste)
    if filter_code == 0 {
        if adjust_bc {
            let mut i = 0;
            while i < len {
                d[i] = bc_lut[d[i] as usize];
                d[i + 1] = bc_lut[d[i + 1] as usize];
                d[i + 2] = bc_lut[d[i + 2] as usize];
                i += 4;
            }
        }
        return 1;
    }

    // Ruta ultrarrápida para grises nítidos (LUT directa)
    if filter_code == 3 {
        let mut g_lut = [0u8; 256];
        for v in 0..256 {
            let base = clamp_u8((v as f32 - 128.0) * 1.15 + 132.0);
            g_lut[v] = if adjust_bc { bc_lut[base as usize] } else { base };
        }
        let mut i = 0;
        while i < len {
            let lum = ((77 * (d[i] as u32) + 150 * (d[i + 1] as u32) + 29 * (d[i + 2] as u32)) >> 8) as usize;
            let v = g_lut[lum];
            d[i] = v;
            d[i + 1] = v;
            d[i + 2] = v;
            i += 4;
        }
        return 1;
    }

    let mut i = 0;
    while i < len {
        let mut r = d[i] as f32;
        let mut g = d[i + 1] as f32;
        let mut b = d[i + 2] as f32;

        if filter_code == 1 && has_bg {
            // Mágico: normalización de iluminación local + blanqueado de papel
            let br = (bg[i] as f32).max(60.0);
            let bgr = (bg[i + 1] as f32).max(60.0);
            let bb = (bg[i + 2] as f32).max(60.0);
            r = ((r / br) * 248.0).min(255.0);
            g = ((g / bgr) * 248.0).min(255.0);
            b = ((b / bb) * 248.0).min(255.0);
            let lum = 0.299 * r + 0.587 * g + 0.114 * b;
            if lum > 218.0 {
                r = 255.0; g = 255.0; b = 255.0;
            } else {
                r = (r - 128.0) * 1.18 + 128.0;
                g = (g - 128.0) * 1.18 + 128.0;
                b = (b - 128.0) * 1.18 + 128.0;
            }
        } else if filter_code == 2 && has_bg {
            // Doc B/N: contraste adaptativo de texto sobre blanco puro
            let bg_l = (0.299 * (bg[i] as f32) + 0.587 * (bg[i + 1] as f32) + 0.114 * (bg[i + 2] as f32)).max(55.0);
            let px_l = 0.299 * r + 0.587 * g + 0.114 * b;
            let norm = (px_l / bg_l) * 255.0;
            let val = if norm > 212.0 {
                255.0
            } else if norm < 135.0 {
                (norm * 0.45).max(0.0)
            } else {
                (norm - 135.0) * (255.0 / 77.0)
            };
            r = val; g = val; b = val;
        } else if filter_code == 4 && has_bg {
            // Pizarra: fondo blanco + marcadores saturados
            let wbr = (bg[i] as f32).max(65.0);
            let wbg = (bg[i + 1] as f32).max(65.0);
            let wbb = (bg[i + 2] as f32).max(65.0);
            r = ((r / wbr) * 252.0).min(255.0);
            g = ((g / wbg) * 252.0).min(255.0);
            b = ((b / wbb) * 252.0).min(255.0);
            let avg = (r + g + b) * (1.0 / 3.0);
            r = avg + (r - avg) * 1.45;
            g = avg + (g - avg) * 1.45;
            b = avg + (b - avg) * 1.45;
            let mx = r.max(g).max(b);
            let mn = r.min(g).min(b);
            if avg > 224.0 && (mx - mn) < 22.0 {
                r = 255.0; g = 255.0; b = 255.0;
            }
        }

        let ru = clamp_u8(r);
        let gu = clamp_u8(g);
        let bu = clamp_u8(b);
        if adjust_bc {
            d[i] = bc_lut[ru as usize];
            d[i + 1] = bc_lut[gu as usize];
            d[i + 2] = bc_lut[bu as usize];
        } else {
            d[i] = ru;
            d[i + 1] = gu;
            d[i + 2] = bu;
        }
        i += 4;
    }
    1
}

/// Filtros de página por lote (Filtros y Escaneo PRO en app.js) in-place con tablas LUT.
/// `filter_code`: 0=none, 1=scan, 2=grayscale, 3=bw, 4=invert, 5=sepia.
#[no_mangle]
pub extern "C" fn apply_page_filter(
    rgba_ptr: *mut u8,
    w: usize,
    h: usize,
    filter_code: i32,
    bright: f32,
    contr: f32,
    threshold: f32,
) -> i32 {
    if rgba_ptr.is_null() || w == 0 || h == 0 {
        return 0;
    }
    let len = match rgba_byte_len(w, h) {
        Some(v) => v,
        None => return 0,
    };
    let d = unsafe { slice::from_raw_parts_mut(rgba_ptr, len) };
    let safe_contr = contr.clamp(-200.0, 200.0);
    let c_factor = (259.0 * (safe_contr + 255.0)) / (255.0 * (259.0 - safe_contr));
    let b_off = bright.clamp(-100.0, 100.0) * 2.55;
    let has_b = bright != 0.0;
    let has_c = safe_contr != 0.0;

    // Precomputar LUT combinada brillo + contraste
    let mut bc_lut = [0u8; 256];
    for v in 0..256 {
        let mut f = v as f32;
        if has_b { f += b_off; }
        if has_c { f = c_factor * (f - 128.0) + 128.0; }
        bc_lut[v] = clamp_u8(f);
    }

    match filter_code {
        0 => {
            if has_b || has_c {
                let mut i = 0;
                while i < len {
                    d[i] = bc_lut[d[i] as usize];
                    d[i + 1] = bc_lut[d[i + 1] as usize];
                    d[i + 2] = bc_lut[d[i + 2] as usize];
                    i += 4;
                }
            }
        }
        1 => {
            // Escaneo nítido con LUT de luminancia
            let mut lut = [0u8; 256];
            for v in 0..256 {
                let boosted = (v as f32 - 128.0) * 1.45 + 150.0;
                let base = if boosted > 210.0 { 255.0 } else { (boosted * 0.92).max(0.0) };
                lut[v] = bc_lut[clamp_u8(base) as usize];
            }
            let mut i = 0;
            while i < len {
                let avg = ((77 * (d[i] as u32) + 150 * (d[i + 1] as u32) + 29 * (d[i + 2] as u32)) >> 8) as usize;
                let v = lut[avg];
                d[i] = v; d[i + 1] = v; d[i + 2] = v;
                i += 4;
            }
        }
        2 => {
            // Escala de grises con LUT
            let mut i = 0;
            while i < len {
                let avg = ((77 * (d[i] as u32) + 150 * (d[i + 1] as u32) + 29 * (d[i + 2] as u32)) >> 8) as usize;
                let v = bc_lut[avg];
                d[i] = v; d[i + 1] = v; d[i + 2] = v;
                i += 4;
            }
        }
        3 => {
            // Blanco y negro con umbral
            let thr_u = threshold.clamp(0.0, 255.0) as u32;
            let hi = bc_lut[255];
            let lo = bc_lut[0];
            let mut i = 0;
            while i < len {
                let avg = (77 * (d[i] as u32) + 150 * (d[i + 1] as u32) + 29 * (d[i + 2] as u32)) >> 8;
                let v = if avg >= thr_u { hi } else { lo };
                d[i] = v; d[i + 1] = v; d[i + 2] = v;
                i += 4;
            }
        }
        4 => {
            // Invertir con LUT combinada
            let mut inv_lut = [0u8; 256];
            for v in 0..256 {
                inv_lut[v] = bc_lut[255 - v];
            }
            let mut i = 0;
            while i < len {
                d[i] = inv_lut[d[i] as usize];
                d[i + 1] = inv_lut[d[i + 1] as usize];
                d[i + 2] = inv_lut[d[i + 2] as usize];
                i += 4;
            }
        }
        5 => {
            // Sepia acelerado en punto fijo 10-bit + LUT
            let mut i = 0;
            while i < len {
                let r = d[i] as u32;
                let g = d[i + 1] as u32;
                let b = d[i + 2] as u32;
                let nr = ((r * 402 + g * 787 + b * 194) >> 10).min(255) as usize;
                let ng = ((r * 357 + g * 702 + b * 172) >> 10).min(255) as usize;
                let nb = ((r * 279 + g * 547 + b * 134) >> 10).min(255) as usize;
                d[i] = bc_lut[nr];
                d[i + 1] = bc_lut[ng];
                d[i + 2] = bc_lut[nb];
                i += 4;
            }
        }
        _ => {}
    }
    1
}

/// Estima la iluminación de fondo (sombras) en Rust WASM sin crear canvases extra ni `ctx.filter`.
/// Reduce internamente a 64px de ancho, aplica 3 pasadas de box-blur separable O(1) y reescala bilinealmente.
#[no_mangle]
pub extern "C" fn build_bg_illumination(
    src_ptr: *const u8,
    sw: usize,
    sh: usize,
    out_ptr: *mut u8,
    blur_radius: usize,
) -> i32 {
    if src_ptr.is_null() || out_ptr.is_null() || sw < 4 || sh < 4 {
        return 0;
    }
    let src_len = match rgba_byte_len(sw, sh) {
        Some(v) => v,
        None => return 0,
    };
    let bw = 64usize.min(sw);
    let bh = ((sh * bw) / sw).max(16).min(sh);
    let s_data = unsafe { slice::from_raw_parts(src_ptr, src_len) };
    let o_data = unsafe { slice::from_raw_parts_mut(out_ptr, src_len) };

    // 1) Downsample por área (promedio de bloque para eliminar texto fino)
    let mut small = vec![0u8; bw * bh * 4];
    for by in 0..bh {
        let y0 = (by * sh) / bh;
        let y1 = (((by + 1) * sh) / bh).max(y0 + 1).min(sh);
        for bx in 0..bw {
            let x0 = (bx * sw) / bw;
            let x1 = (((bx + 1) * sw) / bw).max(x0 + 1).min(sw);
            let mut sr = 0u32;
            let mut sg = 0u32;
            let mut sb = 0u32;
            let mut cnt = 0u32;
            let step_y = ((y1 - y0) / 4).max(1);
            let step_x = ((x1 - x0) / 4).max(1);
            let mut y = y0;
            while y < y1 {
                let row = y * sw * 4;
                let mut x = x0;
                while x < x1 {
                    let p = row + x * 4;
                    sr += s_data[p] as u32;
                    sg += s_data[p + 1] as u32;
                    sb += s_data[p + 2] as u32;
                    cnt += 1;
                    x += step_x;
                }
                y += step_y;
            }
            let c = cnt.max(1);
            let di = (by * bw + bx) * 4;
            small[di] = (sr / c) as u8;
            small[di + 1] = (sg / c) as u8;
            small[di + 2] = (sb / c) as u8;
            small[di + 3] = 255;
        }
    }

    // 2) 2 pasadas de box-blur separable (horizontal + vertical)
    let rad = blur_radius.clamp(1, 12);
    let mut tmp = vec![0u8; bw * bh * 4];
    for _pass in 0..2 {
        // Horizontal
        for y in 0..bh {
            let row = y * bw * 4;
            for x in 0..bw {
                let x0 = x.saturating_sub(rad);
                let x1 = (x + rad).min(bw - 1);
                let mut sr = 0u32;
                let mut sg = 0u32;
                let mut sb = 0u32;
                let cnt = (x1 - x0 + 1) as u32;
                for kx in x0..=x1 {
                    let p = row + kx * 4;
                    sr += small[p] as u32;
                    sg += small[p + 1] as u32;
                    sb += small[p + 2] as u32;
                }
                let di = row + x * 4;
                tmp[di] = (sr / cnt) as u8;
                tmp[di + 1] = (sg / cnt) as u8;
                tmp[di + 2] = (sb / cnt) as u8;
                tmp[di + 3] = 255;
            }
        }
        // Vertical
        for y in 0..bh {
            let y0 = y.saturating_sub(rad);
            let y1 = (y + rad).min(bh - 1);
            let cnt = (y1 - y0 + 1) as u32;
            for x in 0..bw {
                let mut sr = 0u32;
                let mut sg = 0u32;
                let mut sb = 0u32;
                for ky in y0..=y1 {
                    let p = (ky * bw + x) * 4;
                    sr += tmp[p] as u32;
                    sg += tmp[p + 1] as u32;
                    sb += tmp[p + 2] as u32;
                }
                let di = (y * bw + x) * 4;
                small[di] = (sr / cnt) as u8;
                small[di + 1] = (sg / cnt) as u8;
                small[di + 2] = (sb / cnt) as u8;
                small[di + 3] = 255;
            }
        }
    }

    // 3) Reescalado bilineal ultrarrápido al tamaño original
    let sx_scale = ((bw - 1) as f32) / ((sw - 1) as f32);
    let sy_scale = ((bh - 1) as f32) / ((sh - 1) as f32);
    let max_bx = bw - 1;
    let max_by = bh - 1;

    for y in 0..sh {
        let fy_full = (y as f32) * sy_scale;
        let y0 = (fy_full as usize).min(max_by);
        let y1 = (y0 + 1).min(max_by);
        let fy = fy_full - (y0 as f32);
        let omy = 1.0 - fy;
        let row0 = y0 * bw * 4;
        let row1 = y1 * bw * 4;
        let out_row = y * sw * 4;

        for x in 0..sw {
            let fx_full = (x as f32) * sx_scale;
            let x0 = (fx_full as usize).min(max_bx);
            let x1 = (x0 + 1).min(max_bx);
            let fx = fx_full - (x0 as f32);
            let omx = 1.0 - fx;

            let w00 = omx * omy;
            let w10 = fx * omy;
            let w01 = omx * fy;
            let w11 = fx * fy;

            let i00 = row0 + x0 * 4;
            let i10 = row0 + x1 * 4;
            let i01 = row1 + x0 * 4;
            let i11 = row1 + x1 * 4;

            let di = out_row + x * 4;
            o_data[di] = clamp_u8(
                (small[i00] as f32) * w00 + (small[i10] as f32) * w10
                    + (small[i01] as f32) * w01 + (small[i11] as f32) * w11,
            );
            o_data[di + 1] = clamp_u8(
                (small[i00 + 1] as f32) * w00 + (small[i10 + 1] as f32) * w10
                    + (small[i01 + 1] as f32) * w01 + (small[i11 + 1] as f32) * w11,
            );
            o_data[di + 2] = clamp_u8(
                (small[i00 + 2] as f32) * w00 + (small[i10 + 2] as f32) * w10
                    + (small[i01 + 2] as f32) * w01 + (small[i11 + 2] as f32) * w11,
            );
            o_data[di + 3] = 255;
        }
    }
    1
}

/// Realce de nitidez (Unsharp Mask 3x3) in-place para texto escaneado y OCR.
/// `amount` típico: 0.35..0.90; `threshold` típico: 4..12 (evita amplificar ruido del papel).
#[no_mangle]
pub extern "C" fn apply_unsharp_mask(
    rgba_ptr: *mut u8,
    w: usize,
    h: usize,
    amount: f32,
    threshold: i32,
) -> i32 {
    if rgba_ptr.is_null() || w < 3 || h < 3 || amount <= 0.0 {
        return 0;
    }
    let len = match rgba_byte_len(w, h) {
        Some(v) => v,
        None => return 0,
    };
    let d = unsafe { slice::from_raw_parts_mut(rgba_ptr, len) };
    let copy = d.to_vec();
    let amt = amount.clamp(0.0, 2.0);
    let thr = threshold.max(0);
    let row_stride = w * 4;

    for y in 1..(h - 1) {
        let r_prev = (y - 1) * row_stride;
        let r_curr = y * row_stride;
        let r_next = (y + 1) * row_stride;
        for x in 1..(w - 1) {
            let cx = x * 4;
            let p = r_curr + cx;
            for c in 0..3 {
                let center = copy[p + c] as i32;
                let blur = (copy[r_prev + cx - 4 + c] as i32
                    + 2 * (copy[r_prev + cx + c] as i32)
                    + copy[r_prev + cx + 4 + c] as i32
                    + 2 * (copy[r_curr + cx - 4 + c] as i32)
                    + 4 * center
                    + 2 * (copy[r_curr + cx + 4 + c] as i32)
                    + copy[r_next + cx - 4 + c] as i32
                    + 2 * (copy[r_next + cx + c] as i32)
                    + copy[r_next + cx + 4 + c] as i32) >> 4;
                let diff = center - blur;
                if diff.abs() > thr {
                    let sharp = (center as f32) + (diff as f32) * amt;
                    d[p + c] = clamp_u8(sharp);
                }
            }
        }
    }
    1
}

/// Difuminado / censura pixelada rápida sobre una región rectangular [rx, ry, rw, rh].
#[no_mangle]
pub extern "C" fn fast_pixelate_region(
    rgba_ptr: *mut u8,
    w: usize,
    h: usize,
    rx: usize,
    ry: usize,
    rw: usize,
    rh: usize,
    block_size: usize,
) -> i32 {
    if rgba_ptr.is_null() || w == 0 || h == 0 || rw == 0 || rh == 0 {
        return 0;
    }
    let len = match rgba_byte_len(w, h) {
        Some(v) => v,
        None => return 0,
    };
    let x0 = rx.min(w);
    let y0 = ry.min(h);
    let x1 = rx.saturating_add(rw).min(w);
    let y1 = ry.saturating_add(rh).min(h);
    if x1 <= x0 || y1 <= y0 {
        return 0;
    }
    let bs = block_size.clamp(2, 64);
    let d = unsafe { slice::from_raw_parts_mut(rgba_ptr, len) };

    let mut by = y0;
    while by < y1 {
        let by_end = (by + bs).min(y1);
        let mut bx = x0;
        while bx < x1 {
            let bx_end = (bx + bs).min(x1);
            let mut sr = 0u32;
            let mut sg = 0u32;
            let mut sb = 0u32;
            let mut cnt = 0u32;
            for y in by..by_end {
                let row = y * w * 4;
                for x in bx..bx_end {
                    let p = row + x * 4;
                    sr += d[p] as u32;
                    sg += d[p + 1] as u32;
                    sb += d[p + 2] as u32;
                    cnt += 1;
                }
            }
            let c = cnt.max(1);
            let ar = (sr / c) as u8;
            let ag = (sg / c) as u8;
            let ab = (sb / c) as u8;
            for y in by..by_end {
                let row = y * w * 4;
                for x in bx..bx_end {
                    let p = row + x * 4;
                    d[p] = ar;
                    d[p + 1] = ag;
                    d[p + 2] = ab;
                }
            }
            bx += bs;
        }
        by += bs;
    }
    1
}

/* ═══════════════════════════════════════════════════════════════════════════
   ACELERADORES DUAL-ENGINE · MODO STUDIO, MODO ARQUITECTO Y MODO DIAGRAMA
   ═══════════════════════════════════════════════════════════════════════════ */

/// Simplificación Ramer-Douglas-Peucker iterativa + suavizado Chaikin para trazos de Studio.
/// `in_pts_ptr` y `out_pts_ptr` son arreglos planos [x0, y0, x1, y1, ...].
/// Devuelve la cantidad de puntos resultantes escritos en `out_pts_ptr`.
#[no_mangle]
pub extern "C" fn studio_simplify_smooth_path(
    in_pts_ptr: *const f32,
    in_count: usize,
    out_pts_ptr: *mut f32,
    out_cap: usize,
    epsilon: f32,
    smooth_passes: usize,
) -> usize {
    if in_pts_ptr.is_null() || out_pts_ptr.is_null() || in_count == 0 || out_cap == 0 {
        return 0;
    }
    let src = unsafe { slice::from_raw_parts(in_pts_ptr, in_count * 2) };
    let out = unsafe { slice::from_raw_parts_mut(out_pts_ptr, out_cap * 2) };

    if in_count <= 2 {
        let n = in_count.min(out_cap);
        out[..(n * 2)].copy_from_slice(&src[..(n * 2)]);
        return n;
    }

    // 1) Ramer-Douglas-Peucker iterativo (cero recursión -> cero desbordamiento de pila)
    let mut keep = vec![0u8; in_count];
    keep[0] = 1;
    keep[in_count - 1] = 1;

    if epsilon > 0.05 {
        let eps_sq = epsilon * epsilon;
        let mut stack: Vec<(usize, usize)> = Vec::with_capacity(64);
        stack.push((0, in_count - 1));

        while let Some((start, end)) = stack.pop() {
            if end <= start + 1 {
                continue;
            }
            let ax = src[start * 2];
            let ay = src[start * 2 + 1];
            let bx = src[end * 2];
            let by = src[end * 2 + 1];
            let abx = bx - ax;
            let aby = by - ay;
            let ab_len_sq = abx * abx + aby * aby;

            let mut max_d_sq = -1.0f32;
            let mut max_idx = start;

            for i in (start + 1)..end {
                let px = src[i * 2];
                let py = src[i * 2 + 1];
                let d_sq = if ab_len_sq > 1e-6 {
                    let t = (((px - ax) * abx + (py - ay) * aby) / ab_len_sq).clamp(0.0, 1.0);
                    let cx = ax + t * abx;
                    let cy = ay + t * aby;
                    let dx = px - cx;
                    let dy = py - cy;
                    dx * dx + dy * dy
                } else {
                    let dx = px - ax;
                    let dy = py - ay;
                    dx * dx + dy * dy
                };
                if d_sq > max_d_sq {
                    max_d_sq = d_sq;
                    max_idx = i;
                }
            }

            if max_d_sq > eps_sq && max_idx > start && max_idx < end {
                keep[max_idx] = 1;
                stack.push((start, max_idx));
                stack.push((max_idx, end));
            }
        }
    } else {
        for i in 1..(in_count - 1) {
            keep[i] = 1;
        }
    }

    let mut cur: Vec<(f32, f32)> = Vec::with_capacity(in_count);
    for i in 0..in_count {
        if keep[i] != 0 {
            cur.push((src[i * 2], src[i * 2 + 1]));
        }
    }

    // 2) Suavizado Chaikin (preserva exactamente el primer y último punto del trazo)
    let passes = smooth_passes.min(2);
    for _ in 0..passes {
        if cur.len() < 3 || cur.len() * 2 > out_cap {
            break;
        }
        let mut next: Vec<(f32, f32)> = Vec::with_capacity(cur.len() * 2);
        next.push(cur[0]);
        for i in 0..(cur.len() - 1) {
            let (x0, y0) = cur[i];
            let (x1, y1) = cur[i + 1];
            if i > 0 {
                next.push((0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1));
            }
            if i + 1 < cur.len() - 1 {
                next.push((0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1));
            }
        }
        next.push(*cur.last().unwrap());
        cur = next;
    }

    let final_n = cur.len().min(out_cap);
    for i in 0..final_n {
        out[i * 2] = cur[i].0;
        out[i * 2 + 1] = cur[i].1;
    }
    final_n
}

/// Transformación afín por lote para mover o escalar trazos de Studio sin asignaciones GC por frame.
/// `out_x = (in_x - ox) * sx + tx`, `out_y = (in_y - oy) * sy + ty`.
#[no_mangle]
pub extern "C" fn studio_transform_points(
    in_pts_ptr: *const f32,
    out_pts_ptr: *mut f32,
    count: usize,
    ox: f32,
    oy: f32,
    sx: f32,
    sy: f32,
    tx: f32,
    ty: f32,
) -> usize {
    if in_pts_ptr.is_null() || out_pts_ptr.is_null() || count == 0 {
        return 0;
    }
    let src = unsafe { slice::from_raw_parts(in_pts_ptr, count * 2) };
    let out = unsafe { slice::from_raw_parts_mut(out_pts_ptr, count * 2) };
    for i in 0..count {
        let p = i * 2;
        out[p] = (src[p] - ox) * sx + tx;
        out[p + 1] = (src[p + 1] - oy) * sy + ty;
    }
    count
}

/// Muestreo inteligente del color real del papel alrededor de una región [rx, ry, rw, rh]
/// para Modo Arquitecto (elimina por completo los bloqueos GPU de `ctx.getImageData` 4x).
/// Devuelve 0x00RRGGBB tomando el percentil 65 del perímetro (ignora trazos oscuros adyacentes).
#[no_mangle]
pub extern "C" fn arch_sample_paper_rgb(
    rgba_ptr: *const u8,
    w: usize,
    h: usize,
    rx: usize,
    ry: usize,
    rw: usize,
    rh: usize,
) -> u32 {
    if rgba_ptr.is_null() || w < 2 || h < 2 {
        return 0xFFFFFF;
    }
    let data = unsafe { slice::from_raw_parts(rgba_ptr, w * h * 4) };
    let max_x = w - 1;
    let max_y = h - 1;
    let x0 = rx.saturating_sub(3).min(max_x);
    let y0 = ry.saturating_sub(3).min(max_y);
    let x1 = (rx.saturating_add(rw).saturating_add(3)).min(max_x);
    let y1 = (ry.saturating_add(rh).saturating_add(3)).min(max_y);

    let mut rs = [255u8; 24];
    let mut gs = [255u8; 24];
    let mut bs = [255u8; 24];
    let mut cnt = 0usize;

    let mut push_px = |px: usize, py: usize| {
        if cnt < 24 {
            let off = (py * w + px) * 4;
            rs[cnt] = data[off];
            gs[cnt] = data[off + 1];
            bs[cnt] = data[off + 2];
            cnt += 1;
        }
    };

    // 4 esquinas exteriores
    push_px(x0, y0);
    push_px(x1, y0);
    push_px(x0, y1);
    push_px(x1, y1);

    // 5 puntos a lo largo del borde superior e inferior
    let span_x = x1.saturating_sub(x0);
    for k in 1..=5 {
        let sx = (x0 + (span_x * k) / 6).min(max_x);
        push_px(sx, y0);
        push_px(sx, y1);
    }

    // 5 puntos a lo largo del borde izquierdo y derecho
    let span_y = y1.saturating_sub(y0);
    for k in 1..=5 {
        let sy = (y0 + (span_y * k) / 6).min(max_y);
        push_px(x0, sy);
        push_px(x1, sy);
    }

    if cnt == 0 {
        return 0xFFFFFF;
    }
    rs[..cnt].sort_unstable();
    gs[..cnt].sort_unstable();
    bs[..cnt].sort_unstable();

    // Percentil 65: evita que letras cercanas oscurezcan el color del papel
    let pick = ((cnt * 65) / 100).min(cnt - 1);
    ((rs[pick] as u32) << 16) | ((gs[pick] as u32) << 8) | (bs[pick] as u32)
}

#[inline(always)]
fn diagram_anchor_pt(
    ax: f32, ay: f32, aw: f32, ah: f32, a_shape: f32,
    bx: f32, by: f32,
) -> (f32, f32) {
    let dx = bx - ax;
    let dy = by - ay;
    let hw = aw * 0.5;
    let hh = ah * 0.5;
    let adx = dx.abs();
    let ady = dy.abs();
    if adx < 0.001 && ady < 0.001 {
        return (ax, ay);
    }
    let shp = a_shape as i32;
    if shp == 1 {
        // Diamond
        let dn = adx / hw.max(0.001) + ady / hh.max(0.001);
        return (ax + dx / dn, ay + dy / dn);
    }
    if shp == 2 {
        // Circle / Ellipse
        let ang = dy.atan2(dx);
        return (ax + ang.cos() * hw, ay + ang.sin() * hh);
    }
    let sc = (hw / adx.max(0.001)).min(hh / ady.max(0.001));
    (ax + dx * sc, ay + dy * sc)
}

/// Calcula por lote la geometría exacta de todos los conectores de Modo Diagrama en Rust WASM.
/// `nodes_ptr`: [x, y, w, h, shapeCode] * node_count (shapeCode: 0=rect/other, 1=diamond, 2=circle).
/// `edges_ptr`: [fromIdx, toIdx, styleCode] * edge_count (styleCode: 0=curve, 1=ortho, 2=step, 3=straight, 4=arc).
/// `out_ptr`: 12 floats por conector:
///   [p1x, p1y, p2x, p2y, c1x, c1y, c2x, c2y, lx, ly, auxFlag, valid]
#[no_mangle]
pub extern "C" fn diagram_batch_edge_geom(
    nodes_ptr: *const f32,
    node_count: usize,
    edges_ptr: *const u32,
    edge_count: usize,
    out_ptr: *mut f32,
) -> usize {
    if nodes_ptr.is_null() || edges_ptr.is_null() || out_ptr.is_null() || node_count == 0 || edge_count == 0 {
        return 0;
    }
    let nd = unsafe { slice::from_raw_parts(nodes_ptr, node_count * 5) };
    let ed = unsafe { slice::from_raw_parts(edges_ptr, edge_count * 3) };
    let out = unsafe { slice::from_raw_parts_mut(out_ptr, edge_count * 12) };

    let mut computed = 0usize;
    for i in 0..edge_count {
        let eo = i * 3;
        let oo = i * 12;
        let fi = ed[eo] as usize;
        let ti = ed[eo + 1] as usize;
        let style = ed[eo + 2];
        if fi >= node_count || ti >= node_count {
            out[oo + 11] = 0.0;
            continue;
        }
        let fa = fi * 5;
        let fb = ti * 5;
        let (p1x, p1y) = diagram_anchor_pt(nd[fa], nd[fa + 1], nd[fa + 2], nd[fa + 3], nd[fa + 4], nd[fb], nd[fb + 1]);
        let (p2x, p2y) = diagram_anchor_pt(nd[fb], nd[fb + 1], nd[fb + 2], nd[fb + 3], nd[fb + 4], nd[fa], nd[fa + 1]);
        let dx = p2x - p1x;
        let dy = p2y - p1y;
        let mx = (p1x + p2x) * 0.5;
        let my = (p1y + p2y) * 0.5;

        out[oo] = p1x;
        out[oo + 1] = p1y;
        out[oo + 2] = p2x;
        out[oo + 3] = p2y;

        match style {
            3 => {
                // straight
                out[oo + 4] = mx; out[oo + 5] = my;
                out[oo + 6] = mx; out[oo + 7] = my;
                out[oo + 8] = mx; out[oo + 9] = my;
                out[oo + 10] = 0.0;
            }
            2 => {
                // step (L-corner)
                let horiz = dx.abs() >= dy.abs();
                let cx = if horiz { p2x } else { p1x };
                let cy = if horiz { p1y } else { p2y };
                out[oo + 4] = cx; out[oo + 5] = cy;
                out[oo + 6] = cx; out[oo + 7] = cy;
                out[oo + 8] = cx; out[oo + 9] = cy;
                out[oo + 10] = if horiz { 1.0 } else { 0.0 };
            }
            1 => {
                // ortho (90 deg 3-segment)
                if dy.abs() >= dx.abs() {
                    out[oo + 4] = p1x; out[oo + 5] = my;
                    out[oo + 6] = p2x; out[oo + 7] = my;
                    out[oo + 10] = 0.0;
                } else {
                    out[oo + 4] = mx; out[oo + 5] = p1y;
                    out[oo + 6] = mx; out[oo + 7] = p2y;
                    out[oo + 10] = 1.0;
                }
                out[oo + 8] = mx; out[oo + 9] = my;
            }
            4 => {
                // arc (quadratic perpendicular curve)
                let dist = (dx * dx + dy * dy).sqrt().max(1.0);
                let bend = (dist * 0.28).clamp(36.0, 150.0);
                let nx = -dy / dist;
                let ny = dx / dist;
                let qx = mx + nx * bend;
                let qy = my + ny * bend;
                out[oo + 4] = qx; out[oo + 5] = qy;
                out[oo + 6] = qx; out[oo + 7] = qy;
                out[oo + 8] = 0.25 * p1x + 0.5 * qx + 0.25 * p2x;
                out[oo + 9] = 0.25 * p1y + 0.5 * qy + 0.25 * p2y;
                out[oo + 10] = 0.0;
            }
            _ => {
                // curve (cubic bezier)
                let horiz = dx.abs() >= dy.abs();
                let c1x = if horiz { p1x + dx * 0.5 } else { p1x };
                let c1y = if horiz { p1y } else { p1y + dy * 0.5 };
                let c2x = if horiz { p2x - dx * 0.5 } else { p2x };
                let c2y = if horiz { p2y } else { p2y - dy * 0.5 };
                out[oo + 4] = c1x; out[oo + 5] = c1y;
                out[oo + 6] = c2x; out[oo + 7] = c2y;
                out[oo + 8] = mx; out[oo + 9] = my;
                out[oo + 10] = if horiz { 1.0 } else { 0.0 };
            }
        }
        out[oo + 11] = 1.0;
        computed += 1;
    }
    computed
}

/// Motor de guías láser magnéticas de alineación (Figma-like) en Rust WASM (cero GC por frame).
/// `box_ptr`: [minX, minY, maxX, maxY, cx, cy].
/// `others_ptr`: [x, y, w, h] * others_count.
/// `out_ptr`: [bestDx, bestDy, hasGuideX, guideX, hasGuideY, guideY].
#[no_mangle]
pub extern "C" fn diagram_smart_guides(
    box_ptr: *const f32,
    others_ptr: *const f32,
    others_count: usize,
    raw_dx: f32,
    raw_dy: f32,
    tol: f32,
    out_ptr: *mut f32,
) -> i32 {
    if box_ptr.is_null() || out_ptr.is_null() {
        return 0;
    }
    let bx = unsafe { slice::from_raw_parts(box_ptr, 6) };
    let out = unsafe { slice::from_raw_parts_mut(out_ptr, 6) };

    let mut best_dx = raw_dx;
    let mut best_dy = raw_dy;
    let mut min_err_x = tol + 1.0;
    let mut min_err_y = tol + 1.0;
    let mut has_gx = 0.0f32;
    let mut gx = 0.0f32;
    let mut has_gy = 0.0f32;
    let mut gy = 0.0f32;

    if !others_ptr.is_null() && others_count > 0 {
        let others = unsafe { slice::from_raw_parts(others_ptr, others_count * 4) };
        let m_l = bx[0] + raw_dx;
        let m_t = bx[1] + raw_dy;
        let m_r = bx[2] + raw_dx;
        let m_b = bx[3] + raw_dy;
        let m_cx = bx[4] + raw_dx;
        let m_cy = bx[5] + raw_dy;

        for i in 0..others_count {
            let p = i * 4;
            let ox = others[p];
            let oy = others[p + 1];
            let ohw = others[p + 2] * 0.5;
            let ohh = others[p + 3] * 0.5;
            let o_l = ox - ohw;
            let o_r = ox + ohw;
            let o_t = oy - ohh;
            let o_b = oy + ohh;

            let x_pairs = [(m_cx, ox), (m_l, o_l), (m_r, o_r)];
            for &(mv, ov) in &x_pairs {
                let ex = (mv - ov).abs();
                if ex < min_err_x {
                    min_err_x = ex;
                    best_dx = raw_dx + (ov - mv);
                    has_gx = 1.0;
                    gx = ov;
                }
            }

            let y_pairs = [(m_cy, oy), (m_t, o_t), (m_b, o_b)];
            for &(mv, ov) in &y_pairs {
                let ey = (mv - ov).abs();
                if ey < min_err_y {
                    min_err_y = ey;
                    best_dy = raw_dy + (ov - mv);
                    has_gy = 1.0;
                    gy = ov;
                }
            }
        }
    }

    out[0] = best_dx;
    out[1] = best_dy;
    out[2] = has_gx;
    out[3] = gx;
    out[4] = has_gy;
    out[5] = gy;
    1
}

/// Detección rápida AABB de selección por marco (Marquee) en Modo Diagrama.
/// `nodes_ptr`: [x, y, w, h] * node_count.
/// Escribe los índices coincidentes en `out_idx_ptr` y devuelve el total encontrado.
#[no_mangle]
pub extern "C" fn diagram_marquee_hit(
    nodes_ptr: *const f32,
    node_count: usize,
    rx0: f32,
    ry0: f32,
    rx1: f32,
    ry1: f32,
    out_idx_ptr: *mut u32,
) -> usize {
    if nodes_ptr.is_null() || out_idx_ptr.is_null() || node_count == 0 {
        return 0;
    }
    let nd = unsafe { slice::from_raw_parts(nodes_ptr, node_count * 4) };
    let out = unsafe { slice::from_raw_parts_mut(out_idx_ptr, node_count) };
    let min_x = rx0.min(rx1);
    let max_x = rx0.max(rx1);
    let min_y = ry0.min(ry1);
    let max_y = ry0.max(ry1);
    let mut hits = 0usize;
    for i in 0..node_count {
        let p = i * 4;
        let hw = nd[p + 2] * 0.5;
        let hh = nd[p + 3] * 0.5;
        let nl = nd[p] - hw;
        let nr = nd[p] + hw;
        let nt = nd[p + 1] - hh;
        let nb = nd[p + 1] + hh;
        if nr >= min_x && nl <= max_x && nb >= min_y && nt <= max_y {
            out[hits] = i as u32;
            hits += 1;
        }
    }
    hits
}
