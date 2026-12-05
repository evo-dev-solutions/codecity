// City layout: nested squarified treemap. Directories become raised districts, files become buildings.
import { hierarchy, treemap, treemapSquarify, type HierarchyRectangularNode } from 'd3-hierarchy';
import type { DirNode, FileNode, TreeNode } from './model';

export const WORLD_SIZE = 1000;
export const DISTRICT_STEP = 1.6; // height of each nested district plate
export const MIN_HEIGHT = 1.5;
export const MAX_HEIGHT = 120; // reference; the actual ceiling scales with lot size

export type HeightMode = 'size' | 'flat';

export interface Building {
  readonly file: FileNode;
  readonly cx: number;
  readonly cz: number;
  readonly w: number;
  readonly d: number;
  readonly base: number;
  height: number;
}

export interface District {
  readonly dir: DirNode;
  readonly cx: number;
  readonly cz: number;
  readonly w: number;
  readonly d: number;
  readonly base: number;
}

export interface CityLayout {
  readonly buildings: Building[];
  readonly districts: District[];
  /** Reference size for heights (98th percentile of file sizes). */
  readonly maxSize: number;
  /** Tallest possible building for this city: proportional to the average lot so towers stay slender. */
  readonly maxHeight: number;
}

export function maxHeightFor(fileCount: number): number {
  const lot = WORLD_SIZE / Math.sqrt(Math.max(1, fileCount));
  return Math.min(300, Math.max(50, lot * 1.8));
}

/** Lot footprint weight: mostly uniform, gently growing with size so big files stand out without dominating. */
export function lotWeight(size: number): number {
  return 1 + Math.log2(1 + size) / 6;
}

/**
 * Height on a log scale. `refSize` is the 98th-percentile file size, so a few giant generated files
 * do not flatten the whole skyline; files above it keep growing, but slowly (capped at +30 %).
 */
export function heightFor(size: number, refSize: number, mode: HeightMode, maxHeight = MAX_HEIGHT): number {
  if (mode === 'flat') return MIN_HEIGHT;
  let t = Math.log(1 + Math.max(0, size)) / Math.log(1 + Math.max(2, refSize));
  if (t > 1) t = Math.min(1.3, 1 + (t - 1) * 0.3);
  return MIN_HEIGHT + (maxHeight - MIN_HEIGHT) * Math.pow(Math.max(0, t), 1.5);
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)))] ?? 0;
}

export function layoutCity(root: DirNode, mode: HeightMode = 'size'): CityLayout {
  const h = hierarchy<TreeNode>(root, (n) => (n.kind === 'dir' ? n.children : undefined))
    .sum((n) => (n.kind === 'file' ? lotWeight(n.size) : 0))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

  const count = root.fileCount;
  // Streets shrink a little for huge repositories so buildings keep some area.
  const street = count > 20_000 ? 0.6 : count > 3_000 ? 1.2 : 2.4;

  const laid = treemap<TreeNode>()
    .tile(treemapSquarify.ratio(1.15))
    .size([WORLD_SIZE, WORLD_SIZE])
    .paddingInner(street * 0.6)
    .paddingOuter((n) => (n.depth === 0 ? street * 2 : street))
    .round(false)(h);

  const sizes: number[] = [];
  for (const leaf of laid.leaves()) if (leaf.data.kind === 'file') sizes.push(leaf.data.size);
  const maxSize = Math.max(1, percentile(sizes, 0.98));

  const buildings: Building[] = [];
  const districts: District[] = [];
  const half = WORLD_SIZE / 2;
  const maxHeight = maxHeightFor(count);

  laid.each((node: HierarchyRectangularNode<TreeNode>) => {
    const w = node.x1 - node.x0;
    const d = node.y1 - node.y0;
    if (w <= 0 || d <= 0) return;
    const cx = node.x0 + w / 2 - half;
    const cz = node.y0 + d / 2 - half;
    if (node.data.kind === 'dir') {
      if (node.depth > 0) districts.push({ dir: node.data, cx, cz, w, d, base: (node.depth - 1) * DISTRICT_STEP });
    } else {
      const inset = Math.min(w, d) > 3 ? 0.78 : 0.88;
      const file = node.data;
      buildings.push({
        file,
        cx,
        cz,
        w: w * inset,
        d: d * inset,
        base: Math.max(0, node.depth - 1) * DISTRICT_STEP,
        height: heightFor(file.size, maxSize, mode, maxHeight),
      });
    }
  });

  return { buildings, districts, maxSize, maxHeight };
}

export function applyHeightMode(layout: CityLayout, mode: HeightMode): void {
  for (const b of layout.buildings) b.height = heightFor(b.file.size, layout.maxSize, mode, layout.maxHeight);
}
