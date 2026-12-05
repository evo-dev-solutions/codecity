// Scene state: turns a city layout + view options into GPU instance data, and answers picking queries.
import { CATEGORY_COLORS, hexToRgb } from './languages';
import type { CityLayout } from './layout';
import { WORLD_SIZE } from './layout';
import type { ColorMode } from './share';
import { rayBox, type Ray } from './render/math';
import { Flag, FLOATS_PER_BOX, type Renderer } from './render/renderer';

export interface ViewOptions {
  readonly color: ColorMode;
  readonly query: string;
  readonly hiddenLanguages: ReadonlySet<string>;
  readonly selected: number | null;
  readonly highlighted: ReadonlySet<number>;
}

const DEPTH_STOPS: readonly [number, number, number][] = [
  [0.27, 0.85, 0.95],
  [0.38, 0.55, 1.0],
  [0.62, 0.42, 0.98],
  [0.95, 0.4, 0.75],
  [1.0, 0.62, 0.35],
  [1.0, 0.86, 0.4],
];

function depthColor(depth: number, maxDepth: number): [number, number, number] {
  const t = maxDepth <= 1 ? 0 : (depth - 1) / (maxDepth - 1);
  const x = t * (DEPTH_STOPS.length - 1);
  const i = Math.min(DEPTH_STOPS.length - 2, Math.floor(x));
  const f = x - i;
  const a = DEPTH_STOPS[i] ?? [1, 1, 1];
  const b = DEPTH_STOPS[i + 1] ?? [1, 1, 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

interface Arc {
  from: [number, number, number];
  to: [number, number, number];
  lift: number;
}

const PARTICLES_PER_ARC = 36;

export class Scene {
  layout: CityLayout | null = null;
  private buildingData = new Float32Array(0);
  private hovered: number | null = null;
  private hoveredPrevFlag: Flag = Flag.Normal;
  private arcs: Arc[] = [];
  private particleData = new Float32Array(0);
  private maxDepth = 1;
  private particleScale = 1.2;
  matches: number[] = [];

  constructor(private readonly renderer: Renderer) {}

  setCity(layout: CityLayout): void {
    this.layout = layout;
    this.hovered = null;
    this.arcs = [];
    this.renderer.setInstances('particles', new Float32Array(0), 0);
    this.maxDepth = layout.buildings.reduce((m, b) => Math.max(m, b.file.depth), 1);
    this.particleScale = Math.min(6, Math.max(1.1, WORLD_SIZE / Math.sqrt(Math.max(1, layout.buildings.length)) / 22));

    // Districts, with a ground slab underneath everything.
    const n = layout.districts.length + 1;
    const d = new Float32Array(n * FLOATS_PER_BOX);
    const put = (i: number, v: number[]): void => d.set(v, i * FLOATS_PER_BOX);
    put(0, [0, 0, WORLD_SIZE * 1.08, WORLD_SIZE * 1.08, 0.8, -0.8, 0, 0, 0.07, 0.075, 0.11, 0]);
    layout.districts.forEach((dist, i) => {
      const depth = dist.dir.depth;
      const tone = 0.12 + Math.min(depth, 8) * 0.028;
      put(i + 1, [dist.cx, dist.cz, dist.w, dist.d, 1.6 * 0.9, dist.base, 0, 0, tone * 0.92, tone * 0.95, tone * 1.25, 0]);
    });
    this.renderer.setInstances('districts', d, n);

    this.buildingData = new Float32Array(layout.buildings.length * FLOATS_PER_BOX);
    const maxR = WORLD_SIZE * 0.72;
    layout.buildings.forEach((b, i) => {
      const o = i * FLOATS_PER_BOX;
      // Staggered growth from the centre outwards for the intro animation.
      this.buildingData[o + 6] = (Math.hypot(b.cx, b.cz) / maxR) * 0.55;
    });
  }

  applyView(v: ViewOptions): void {
    const layout = this.layout;
    if (!layout) return;
    const q = v.query.trim().toLowerCase();
    this.matches = [];
    const data = this.buildingData;
    layout.buildings.forEach((b, i) => {
      const o = i * FLOATS_PER_BOX;
      const f = b.file;
      let rgb: [number, number, number];
      if (v.color === 'language') rgb = hexToRgb(f.color);
      else if (v.color === 'category') rgb = hexToRgb(CATEGORY_COLORS[f.category]);
      else rgb = depthColor(f.depth, this.maxDepth);

      const matchesQuery = q === '' || f.path.toLowerCase().includes(q);
      if (q !== '' && matchesQuery) this.matches.push(i);
      let flag: Flag = Flag.Normal;
      if (!matchesQuery || v.hiddenLanguages.has(f.language)) flag = Flag.Dimmed;
      if (v.highlighted.has(i)) flag = Flag.Highlighted;
      if (q !== '' && matchesQuery) flag = Flag.Highlighted;
      if (v.selected === i) flag = Flag.Selected;

      data[o] = b.cx;
      data[o + 1] = b.cz;
      data[o + 2] = b.w;
      data[o + 3] = b.d;
      data[o + 4] = b.height;
      data[o + 5] = b.base;
      data[o + 7] = flag;
      data[o + 8] = rgb[0];
      data[o + 9] = rgb[1];
      data[o + 10] = rgb[2];
      data[o + 11] = 0;
    });
    this.matches.sort((a, b) => (layout.buildings[b]?.file.size ?? 0) - (layout.buildings[a]?.file.size ?? 0));
    if (this.hovered !== null) this.hoveredPrevFlag = (data[this.hovered * FLOATS_PER_BOX + 7] ?? 0) as Flag;
    this.renderer.setInstances('buildings', data, layout.buildings.length);
    if (this.hovered !== null) this.setHover(this.hovered, true);
  }

  setHover(index: number | null, force = false): void {
    if (index === this.hovered && !force) return;
    const data = this.buildingData;
    if (this.hovered !== null && !force) {
      data[this.hovered * FLOATS_PER_BOX + 7] = this.hoveredPrevFlag;
      this.renderer.updateInstance('buildings', this.hovered, data, this.hovered * FLOATS_PER_BOX);
    }
    this.hovered = index;
    if (index !== null) {
      const o = index * FLOATS_PER_BOX + 7;
      if (!force) this.hoveredPrevFlag = (data[o] ?? 0) as Flag;
      if (this.hoveredPrevFlag !== Flag.Selected) {
        data[o] = Flag.Hovered;
        this.renderer.updateInstance('buildings', index, data, index * FLOATS_PER_BOX);
      }
    }
  }

  /** Nearest building hit by the ray (CPU slab tests; fast enough for 100k+ boxes). */
  pick(ray: Ray): number | null {
    const layout = this.layout;
    if (!layout) return null;
    let best = Infinity;
    let hit: number | null = null;
    layout.buildings.forEach((b, i) => {
      const t = rayBox(ray, [b.cx - b.w / 2, b.base, b.cz - b.d / 2], [b.cx + b.w / 2, b.base + b.height, b.cz + b.d / 2]);
      if (t !== null && t < best) {
        best = t;
        hit = i;
      }
    });
    return hit;
  }

  roofOf(index: number): [number, number, number] | null {
    const b = this.layout?.buildings[index];
    return b ? [b.cx, b.base + b.height, b.cz] : null;
  }

  setArcs(from: number | null, targets: readonly number[]): void {
    this.arcs = [];
    const a = from === null ? null : this.roofOf(from);
    if (a) {
      for (const t of targets.slice(0, 60)) {
        const b = this.roofOf(t);
        if (!b || t === from) continue;
        const dist = Math.hypot(a[0] - b[0], a[2] - b[2]);
        this.arcs.push({ from: a, to: b, lift: 12 + dist * 0.35 + this.particleScale * 4 });
      }
    }
    this.particleData = new Float32Array(this.arcs.length * PARTICLES_PER_ARC * FLOATS_PER_BOX);
    if (this.arcs.length === 0) this.renderer.setInstances('particles', this.particleData, 0);
  }

  updateParticles(time: number): void {
    if (this.arcs.length === 0) return;
    const data = this.particleData;
    let k = 0;
    for (const arc of this.arcs) {
      for (let j = 0; j < PARTICLES_PER_ARC; j++) {
        const t = (j / PARTICLES_PER_ARC + time * 0.25) % 1;
        const x = arc.from[0] + (arc.to[0] - arc.from[0]) * t;
        const z = arc.from[2] + (arc.to[2] - arc.from[2]) * t;
        const y = arc.from[1] + (arc.to[1] - arc.from[1]) * t + Math.sin(Math.PI * t) * arc.lift;
        const s = this.particleScale * (1 + 0.8 * Math.sin(Math.PI * t));
        data.set([x, z, s, s, s, y - s / 2, 0, 0, 1.0, 0.62 + 0.25 * t, 0.18 + 0.45 * t, 1], k * FLOATS_PER_BOX);
        k++;
      }
    }
    this.renderer.setInstances('particles', data, k);
  }
}
