// WebGL2 renderer: one instanced unit cube drives buildings, districts and dependency particles.
import type { OrbitCamera } from './camera';

export const FLOATS_PER_BOX = 12; // box(cx,cz,w,d) params(h,base,delay,flag) color(r,g,b,emissive)

export const Flag = {
  Normal: 0,
  Dimmed: 1,
  Selected: 2,
  Hovered: 3,
  Highlighted: 4,
} as const;
export type Flag = (typeof Flag)[keyof typeof Flag];

const BOX_VS = /* glsl */ `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec4 iBox;
layout(location=3) in vec4 iParams;
layout(location=4) in vec4 iColor;
uniform mat4 uViewProj;
uniform float uGrow;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vLocal;
out vec3 vSize;
out vec4 vColor;
flat out float vFlag;
void main() {
  float g = clamp(uGrow * 1.6 - iParams.z, 0.0, 1.0);
  g = 1.0 - pow(1.0 - g, 3.0);
  float h = max(iParams.x * g, 0.02);
  vec3 world = vec3(iBox.x + aPos.x * iBox.z, iParams.y + aPos.y * h, iBox.y + aPos.z * iBox.w);
  vWorld = world;
  vNormal = aNormal;
  vLocal = aPos;
  vSize = vec3(iBox.z, h, iBox.w);
  vColor = iColor;
  vFlag = iParams.w;
  gl_Position = uViewProj * vec4(world, 1.0);
}`;

const BOX_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vLocal;
in vec3 vSize;
in vec4 vColor;
flat in float vFlag;
uniform vec3 uEye;
uniform vec3 uSun;
uniform vec3 uHorizon;
uniform float uWindows;
uniform float uTime;
uniform float uFog;
out vec4 outColor;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec3 n = normalize(vNormal);
  vec3 base = vColor.rgb;
  bool dimmed = vFlag > 0.5 && vFlag < 1.5;
  if (dimmed) base = mix(vec3(dot(base, vec3(0.3, 0.59, 0.11))), base, 0.12) * 0.38;

  if (vColor.a > 0.5) { // emissive particles
    float d = length(vWorld - uEye);
    outColor = vec4(mix(base * 1.15, uHorizon, 1.0 - exp(-d * uFog * 0.5)), 1.0);
    return;
  }

  float diffuse = max(dot(n, uSun), 0.0);
  float hemi = 0.5 + 0.5 * n.y;
  vec3 col = base * (0.30 + 0.25 * hemi + 0.62 * diffuse);

  // Edge lines give every box a crisp silhouette.
  vec3 sz = max(vSize, vec3(0.001));
  vec3 lp = vLocal + vec3(0.5, 0.0, 0.5);
  vec3 distEdge = min(lp, 1.0 - lp) * sz;
  float e;
  if (abs(n.y) > 0.5) e = min(distEdge.x, distEdge.z);
  else if (abs(n.x) > 0.5) e = min(distEdge.y, distEdge.z);
  else e = min(distEdge.x, distEdge.y);
  float edge = 1.0 - smoothstep(0.05, 0.35, e);
  col = mix(col, col * 1.45 + 0.04, edge * 0.6);

  // Procedural lit windows on building facades.
  if (uWindows > 0.5 && abs(n.y) < 0.5 && !dimmed && vSize.y > 4.0) {
    vec2 facade = vec2(abs(n.x) > 0.5 ? vWorld.z : vWorld.x, vWorld.y);
    float unit = max(2.2, min(vSize.x, vSize.z) / 10.0);
    vec2 cellSize = vec2(unit, unit * 1.25);
    vec2 cell = floor(facade / cellSize);
    vec2 f = fract(facade / cellSize);
    // Fade windows out when they get smaller than a few pixels (avoids shimmering).
    float aa = clamp(1.6 - max(fwidth(facade.x / cellSize.x), fwidth(facade.y / cellSize.y)) * 6.0, 0.0, 1.0);
    float win = step(0.25, f.x) * step(f.x, 0.75) * step(0.3, f.y) * step(f.y, 0.75);
    float lit = step(0.62, hash(cell + floor(vWorld.xz * 0.01)));
    float flicker = 0.85 + 0.15 * sin(uTime * 0.7 + hash(cell) * 40.0);
    col += win * lit * vec3(1.0, 0.82, 0.5) * 0.22 * flicker * aa;
    col *= 1.0 - win * (1.0 - lit) * 0.35 * aa;
  }

  if (n.y > 0.5 && !dimmed) col += base * 0.12; // roofs catch more light

  if (vFlag > 1.5 && vFlag < 2.5) { // selected: glowing edges + gentle pulse
    float pulse = 0.5 + 0.5 * sin(uTime * 3.0);
    col = col * (1.15 + 0.15 * pulse) + edge * vec3(1.0, 0.85, 0.45) * (0.6 + 0.4 * pulse);
  } else if (vFlag > 2.5 && vFlag < 3.5) { // hovered
    col = col * 1.35 + 0.08;
  } else if (vFlag > 3.5) { // highlighted
    col += base * 0.55 + 0.06;
  }

  float d = length(vWorld - uEye);
  float fog = 1.0 - exp(-pow(d * uFog, 2.0));
  col = mix(col, uHorizon, clamp(fog, 0.0, 0.92));
  outColor = vec4(pow(col, vec3(0.92)), 1.0);
}`;

const SKY_VS = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.9999, 1.0);
}`;

const SKY_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform float uTime;
out vec4 outColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float t = smoothstep(0.0, 1.0, vUv.y);
  vec3 col = mix(uHorizon, uTop, pow(t, 0.7));
  vec2 g = floor(gl_FragCoord.xy / 3.0);
  float s = step(0.9975, hash(g)) * smoothstep(0.45, 1.0, vUv.y);
  col += s * (0.5 + 0.5 * sin(uTime * 2.0 + hash(g) * 30.0)) * 0.6;
  outColor = vec4(col, 1.0);
}`;

// Unit cube: x,z in [-0.5,0.5], y in [0,1]. 6 faces x 4 vertices, with normals.
function cubeGeometry(): { vertices: Float32Array; indices: Uint16Array } {
  const faces: [number[], number[][]][] = [
    [
      [0, 1, 0],
      [
        [-0.5, 1, -0.5],
        [-0.5, 1, 0.5],
        [0.5, 1, 0.5],
        [0.5, 1, -0.5],
      ],
    ],
    [
      [0, -1, 0],
      [
        [-0.5, 0, -0.5],
        [0.5, 0, -0.5],
        [0.5, 0, 0.5],
        [-0.5, 0, 0.5],
      ],
    ],
    [
      [1, 0, 0],
      [
        [0.5, 0, -0.5],
        [0.5, 1, -0.5],
        [0.5, 1, 0.5],
        [0.5, 0, 0.5],
      ],
    ],
    [
      [-1, 0, 0],
      [
        [-0.5, 0, -0.5],
        [-0.5, 0, 0.5],
        [-0.5, 1, 0.5],
        [-0.5, 1, -0.5],
      ],
    ],
    [
      [0, 0, 1],
      [
        [-0.5, 0, 0.5],
        [0.5, 0, 0.5],
        [0.5, 1, 0.5],
        [-0.5, 1, 0.5],
      ],
    ],
    [
      [0, 0, -1],
      [
        [-0.5, 0, -0.5],
        [-0.5, 1, -0.5],
        [0.5, 1, -0.5],
        [0.5, 0, -0.5],
      ],
    ],
  ];
  const v: number[] = [];
  const idx: number[] = [];
  faces.forEach(([n, quad], f) => {
    for (const p of quad) v.push(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, n[0] ?? 0, n[1] ?? 0, n[2] ?? 0);
    const o = f * 4;
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  return { vertices: new Float32Array(v), indices: new Uint16Array(idx) };
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new Error('createShader failed');
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader error');
  return sh;
}

function link(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link error');
  return p;
}

type Layer = 'districts' | 'buildings' | 'particles';

interface InstanceSet {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  count: number;
  capacity: number;
}

export interface Theme {
  readonly top: [number, number, number];
  readonly horizon: [number, number, number];
}

export const DUSK: Theme = { top: [0.03, 0.04, 0.12], horizon: [0.32, 0.2, 0.3] };

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  private readonly boxProgram: WebGLProgram;
  private readonly skyProgram: WebGLProgram;
  private readonly sets: Record<Layer, InstanceSet>;
  private readonly uniforms: Record<string, WebGLUniformLocation | null> = {};
  private readonly skyUniforms: Record<string, WebGLUniformLocation | null> = {};
  private readonly emptyVao: WebGLVertexArrayObject;
  theme: Theme = DUSK;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 indisponible');
    this.gl = gl;
    this.boxProgram = link(gl, BOX_VS, BOX_FS);
    this.skyProgram = link(gl, SKY_VS, SKY_FS);
    for (const n of ['uViewProj', 'uGrow', 'uEye', 'uSun', 'uHorizon', 'uWindows', 'uTime', 'uFog']) {
      this.uniforms[n] = gl.getUniformLocation(this.boxProgram, n);
    }
    for (const n of ['uTop', 'uHorizon', 'uTime']) this.skyUniforms[n] = gl.getUniformLocation(this.skyProgram, n);

    const geo = cubeGeometry();
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, geo.vertices, gl.STATIC_DRAW);
    const ibo = gl.createBuffer();

    const makeSet = (): InstanceSet => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.indices, gl.STATIC_DRAW);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      const stride = FLOATS_PER_BOX * 4;
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(2 + i);
        gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, stride, i * 16);
        gl.vertexAttribDivisor(2 + i, 1);
      }
      gl.bindVertexArray(null);
      return { vao, buffer, count: 0, capacity: 0 };
    };
    this.sets = { districts: makeSet(), buildings: makeSet(), particles: makeSet() };
    this.emptyVao = gl.createVertexArray();

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
  }

  setInstances(layer: Layer, data: Float32Array, count: number): void {
    const gl = this.gl;
    const set = this.sets[layer];
    gl.bindBuffer(gl.ARRAY_BUFFER, set.buffer);
    if (data.byteLength > set.capacity) {
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      set.capacity = data.byteLength;
    } else {
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * FLOATS_PER_BOX);
    }
    set.count = count;
  }

  /** Update a single instance in place (cheap hover/selection changes). */
  updateInstance(layer: Layer, index: number, data: Float32Array, offset: number): void {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sets[layer].buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, index * FLOATS_PER_BOX * 4, data, offset, FLOATS_PER_BOX);
  }

  resize(): boolean {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width === w && this.canvas.height === h) return false;
    this.canvas.width = w;
    this.canvas.height = h;
    return true;
  }

  render(cam: OrbitCamera, time: number, grow: number): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(this.skyProgram);
    gl.depthMask(false);
    gl.uniform3fv(this.skyUniforms.uTop ?? null, this.theme.top);
    gl.uniform3fv(this.skyUniforms.uHorizon ?? null, this.theme.horizon);
    gl.uniform1f(this.skyUniforms.uTime ?? null, time);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);

    gl.useProgram(this.boxProgram);
    const u = this.uniforms;
    gl.uniformMatrix4fv(u.uViewProj ?? null, false, cam.viewProj);
    gl.uniform3fv(u.uEye ?? null, cam.eye);
    gl.uniform3fv(u.uSun ?? null, [0.45, 0.78, 0.43]);
    gl.uniform3fv(u.uHorizon ?? null, this.theme.horizon);
    gl.uniform1f(u.uTime ?? null, time);
    gl.uniform1f(u.uFog ?? null, 1 / 2600);

    const draw = (layer: Layer, windows: number, g: number): void => {
      const set = this.sets[layer];
      if (set.count === 0) return;
      gl.uniform1f(u.uWindows ?? null, windows);
      gl.uniform1f(u.uGrow ?? null, g);
      gl.bindVertexArray(set.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, set.count);
    };
    draw('districts', 0, 1);
    draw('buildings', 1, grow);
    draw('particles', 0, 1);
    gl.bindVertexArray(null);
  }
}
