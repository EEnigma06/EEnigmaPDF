//! EEnigmaPDF · Módulo Acelerador Rust -> WebAssembly (v3.0.0)
//! Acelera detección de bordes del escáner, corrección de perspectiva (homografía bilineal),
//! filtros estilo Microsoft Lens y filtros de página por lote con cero dependencias externas.

use std::alloc::{alloc as std_alloc, dealloc as std_dealloc, Layout};
use std::slice;

// Sello forense cifrado (XOR con clave rotatoria · cero texto plano en el binario .wasm)
static CORE_SEAL_BYTES: [u8; 106] = [
    185, 156, 108, 6, 47, 216, 255, 171, 96, 71, 22, 24, 231, 211, 131, 113,
    54, 44, 22, 232, 209, 139, 14, 78, 48, 4, 251, 181, 132, 98, 54, 35,
    16, 248, 182, 142, 123, 53, 57, 20, 201, 164, 144, 75, 84, 56, 240, 185,
    169, 140, 92, 118, 31, 200, 239, 219, 226, 77, 85, 21, 233, 202, 191, 157,
    6, 84, 26, 130, 199, 180, 134, 22, 86, 113, 152, 161, 140, 142, 67, 34,
    0, 147, 163, 207, 237, 121, 61, 3, 245, 171, 201, 18, 54, 43, 21, 128,
    168, 203, 27, 60, 95, 97, 253, 172, 128, 100,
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
    let n = w * h;
    let data = unsafe { slice::from_raw_parts(rgba_ptr, n * 4) };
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

    let s_data = unsafe { slice::from_raw_parts(src_ptr, sw * sh * 4) };
    let o_data = unsafe { slice::from_raw_parts_mut(dst_ptr, dw * dh * 4) };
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

/// Filtros del escáner estilo Microsoft Lens in-place.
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
    let len = w * h * 4;
    let d = unsafe { slice::from_raw_parts_mut(rgba_ptr, len) };
    let has_bg = !bg_ptr.is_null();
    let bg = if has_bg {
        unsafe { slice::from_raw_parts(bg_ptr, len) }
    } else {
        &[]
    };

    let c_factor = (259.0 * (contr * 2.2 + 255.0)) / (255.0 * (259.0 - contr * 2.2));
    let b_off = bright * 1.8;
    let adjust_bc = contr != 0.0 || bright != 0.0;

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
        } else if filter_code == 3 {
            // Grises nítidos
            let gl = 0.299 * r + 0.587 * g + 0.114 * b;
            let val = (gl - 128.0) * 1.15 + 132.0;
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

        if adjust_bc {
            r = c_factor * (r - 128.0) + 128.0 + b_off;
            g = c_factor * (g - 128.0) + 128.0 + b_off;
            b = c_factor * (b - 128.0) + 128.0 + b_off;
        }

        d[i] = clamp_u8(r);
        d[i + 1] = clamp_u8(g);
        d[i + 2] = clamp_u8(b);
        i += 4;
    }
    1
}

/// Filtros de página por lote (Filtros y Escaneo PRO en app.js) in-place.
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
    let len = w * h * 4;
    let d = unsafe { slice::from_raw_parts_mut(rgba_ptr, len) };
    let c_factor = (259.0 * (contr + 255.0)) / (255.0 * (259.0 - contr));
    let b_off = bright * 2.55;
    let has_b = bright != 0.0;
    let has_c = contr != 0.0;

    let mut i = 0;
    while i < len {
        let mut r = d[i] as f32;
        let mut g = d[i + 1] as f32;
        let mut b = d[i + 2] as f32;

        match filter_code {
            1 => {
                // Escaneo nítido
                let avg = r * 0.299 + g * 0.587 + b * 0.114;
                let boosted = (avg - 128.0) * 1.45 + 150.0;
                let v = if boosted > 210.0 { 255.0 } else { (boosted * 0.92).max(0.0) };
                r = v; g = v; b = v;
            }
            2 => {
                let avg = r * 0.299 + g * 0.587 + b * 0.114;
                r = avg; g = avg; b = avg;
            }
            3 => {
                let avg = r * 0.299 + g * 0.587 + b * 0.114;
                let v = if avg >= threshold { 255.0 } else { 0.0 };
                r = v; g = v; b = v;
            }
            4 => {
                r = 255.0 - r; g = 255.0 - g; b = 255.0 - b;
            }
            5 => {
                let nr = r * 0.393 + g * 0.769 + b * 0.189;
                let ng = r * 0.349 + g * 0.686 + b * 0.168;
                let nb = r * 0.272 + g * 0.534 + b * 0.131;
                r = nr; g = ng; b = nb;
            }
            _ => {}
        }

        if has_b {
            r += b_off; g += b_off; b += b_off;
        }
        if has_c {
            r = c_factor * (r - 128.0) + 128.0;
            g = c_factor * (g - 128.0) + 128.0;
            b = c_factor * (b - 128.0) + 128.0;
        }

        d[i] = clamp_u8(r);
        d[i + 1] = clamp_u8(g);
        d[i + 2] = clamp_u8(b);
        i += 4;
    }
    1
}
