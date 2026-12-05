// Small column-major 4x4 matrix and ray utilities (no dependencies).
export type Vec3 = [number, number, number];
export type Mat4 = Float32Array;

export function perspective(fovY: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovY / 2);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

export function lookAt(eye: Vec3, target: Vec3, up: Vec3): Mat4 {
  const z = normalize(sub(eye, target));
  const x = normalize(cross(up, z));
  const y = cross(z, x);
  const m = new Float32Array(16);
  m[0] = x[0];
  m[4] = x[1];
  m[8] = x[2];
  m[1] = y[0];
  m[5] = y[1];
  m[9] = y[2];
  m[2] = z[0];
  m[6] = z[1];
  m[10] = z[2];
  m[12] = -dot(x, eye);
  m[13] = -dot(y, eye);
  m[14] = -dot(z, eye);
  m[15] = 1;
  return m;
}

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += (a[k * 4 + r] ?? 0) * (b[c * 4 + k] ?? 0);
      out[c * 4 + r] = s;
    }
  }
  return out;
}

export function invert(m: Mat4): Mat4 | null {
  const a = Array.from(m);
  const inv = new Float32Array(16);
  const g = (i: number): number => a[i] ?? 0;
  inv[0] =
    g(5) * g(10) * g(15) -
    g(5) * g(11) * g(14) -
    g(9) * g(6) * g(15) +
    g(9) * g(7) * g(14) +
    g(13) * g(6) * g(11) -
    g(13) * g(7) * g(10);
  inv[4] =
    -g(4) * g(10) * g(15) +
    g(4) * g(11) * g(14) +
    g(8) * g(6) * g(15) -
    g(8) * g(7) * g(14) -
    g(12) * g(6) * g(11) +
    g(12) * g(7) * g(10);
  inv[8] =
    g(4) * g(9) * g(15) -
    g(4) * g(11) * g(13) -
    g(8) * g(5) * g(15) +
    g(8) * g(7) * g(13) +
    g(12) * g(5) * g(11) -
    g(12) * g(7) * g(9);
  inv[12] =
    -g(4) * g(9) * g(14) +
    g(4) * g(10) * g(13) +
    g(8) * g(5) * g(14) -
    g(8) * g(6) * g(13) -
    g(12) * g(5) * g(10) +
    g(12) * g(6) * g(9);
  inv[1] =
    -g(1) * g(10) * g(15) +
    g(1) * g(11) * g(14) +
    g(9) * g(2) * g(15) -
    g(9) * g(3) * g(14) -
    g(13) * g(2) * g(11) +
    g(13) * g(3) * g(10);
  inv[5] =
    g(0) * g(10) * g(15) -
    g(0) * g(11) * g(14) -
    g(8) * g(2) * g(15) +
    g(8) * g(3) * g(14) +
    g(12) * g(2) * g(11) -
    g(12) * g(3) * g(10);
  inv[9] =
    -g(0) * g(9) * g(15) +
    g(0) * g(11) * g(13) +
    g(8) * g(1) * g(15) -
    g(8) * g(3) * g(13) -
    g(12) * g(1) * g(11) +
    g(12) * g(3) * g(9);
  inv[13] =
    g(0) * g(9) * g(14) -
    g(0) * g(10) * g(13) -
    g(8) * g(1) * g(14) +
    g(8) * g(2) * g(13) +
    g(12) * g(1) * g(10) -
    g(12) * g(2) * g(9);
  inv[2] =
    g(1) * g(6) * g(15) -
    g(1) * g(7) * g(14) -
    g(5) * g(2) * g(15) +
    g(5) * g(3) * g(14) +
    g(13) * g(2) * g(7) -
    g(13) * g(3) * g(6);
  inv[6] =
    -g(0) * g(6) * g(15) +
    g(0) * g(7) * g(14) +
    g(4) * g(2) * g(15) -
    g(4) * g(3) * g(14) -
    g(12) * g(2) * g(7) +
    g(12) * g(3) * g(6);
  inv[10] =
    g(0) * g(5) * g(15) -
    g(0) * g(7) * g(13) -
    g(4) * g(1) * g(15) +
    g(4) * g(3) * g(13) +
    g(12) * g(1) * g(7) -
    g(12) * g(3) * g(5);
  inv[14] =
    -g(0) * g(5) * g(14) +
    g(0) * g(6) * g(13) +
    g(4) * g(1) * g(14) -
    g(4) * g(2) * g(13) -
    g(12) * g(1) * g(6) +
    g(12) * g(2) * g(5);
  inv[3] =
    -g(1) * g(6) * g(11) +
    g(1) * g(7) * g(10) +
    g(5) * g(2) * g(11) -
    g(5) * g(3) * g(10) -
    g(9) * g(2) * g(7) +
    g(9) * g(3) * g(6);
  inv[7] =
    g(0) * g(6) * g(11) -
    g(0) * g(7) * g(10) -
    g(4) * g(2) * g(11) +
    g(4) * g(3) * g(10) +
    g(8) * g(2) * g(7) -
    g(8) * g(3) * g(6);
  inv[11] =
    -g(0) * g(5) * g(11) +
    g(0) * g(7) * g(9) +
    g(4) * g(1) * g(11) -
    g(4) * g(3) * g(9) -
    g(8) * g(1) * g(7) +
    g(8) * g(3) * g(5);
  inv[15] =
    g(0) * g(5) * g(10) - g(0) * g(6) * g(9) - g(4) * g(1) * g(10) + g(4) * g(2) * g(9) + g(8) * g(1) * g(6) - g(8) * g(2) * g(5);
  const det = g(0) * (inv[0] ?? 0) + g(1) * (inv[4] ?? 0) + g(2) * (inv[8] ?? 0) + g(3) * (inv[12] ?? 0);
  if (Math.abs(det) < 1e-12) return null;
  for (let i = 0; i < 16; i++) inv[i] = (inv[i] ?? 0) / det;
  return inv;
}

export function transformPoint(m: Mat4, p: Vec3, w = 1): [number, number, number, number] {
  const g = (i: number): number => m[i] ?? 0;
  return [
    g(0) * p[0] + g(4) * p[1] + g(8) * p[2] + g(12) * w,
    g(1) * p[0] + g(5) * p[1] + g(9) * p[2] + g(13) * w,
    g(2) * p[0] + g(6) * p[1] + g(10) * p[2] + g(14) * w,
    g(3) * p[0] + g(7) * p[1] + g(11) * p[2] + g(15) * w,
  ];
}

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export function normalize(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

export interface Ray {
  readonly origin: Vec3;
  readonly dir: Vec3;
}

/** Slab test. Returns the entry distance along the ray or null. */
export function rayBox(ray: Ray, min: Vec3, max: Vec3): number | null {
  let tmin = -Infinity;
  let tmax = Infinity;
  for (let i = 0; i < 3; i++) {
    const o = ray.origin[i] ?? 0;
    const d = ray.dir[i] ?? 0;
    const lo = min[i] ?? 0;
    const hi = max[i] ?? 0;
    if (Math.abs(d) < 1e-12) {
      if (o < lo || o > hi) return null;
      continue;
    }
    let t1 = (lo - o) / d;
    let t2 = (hi - o) / d;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  if (tmax < 0) return null;
  return tmin >= 0 ? tmin : tmax;
}
