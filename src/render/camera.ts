// Damped orbit camera with mouse, touch and keyboard controls.
import { invert, lookAt, multiply, normalize, perspective, sub, transformPoint, type Mat4, type Ray, type Vec3 } from './math';

interface Pose {
  target: Vec3;
  yaw: number;
  pitch: number;
  distance: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export class OrbitCamera {
  readonly pose: Pose = { target: [0, 0, 0], yaw: 0.75, pitch: 0.62, distance: 1300 };
  private goal: Pose = { target: [0, 0, 0], yaw: 0.75, pitch: 0.62, distance: 1300 };
  autoRotate = true;
  minDistance = 20;
  maxDistance = 2600;
  view: Mat4 = new Float32Array(16);
  proj: Mat4 = new Float32Array(16);
  viewProj: Mat4 = new Float32Array(16);
  eye: Vec3 = [0, 0, 0];
  private aspect = 1;

  setAspect(aspect: number): void {
    this.aspect = aspect;
  }

  /** Smoothly move the camera. Unspecified fields keep their current goal. */
  flyTo(p: Partial<Pose>): void {
    this.goal = { ...this.goal, ...p, target: p.target ? [...p.target] : this.goal.target };
  }

  jumpTo(p: Partial<Pose>): void {
    this.flyTo(p);
    Object.assign(this.pose, { ...this.goal, target: [...this.goal.target] });
  }

  orbit(dYaw: number, dPitch: number): void {
    this.goal.yaw += dYaw;
    this.goal.pitch = clamp(this.goal.pitch + dPitch, 0.08, 1.52);
  }

  zoom(factor: number): void {
    this.goal.distance = clamp(this.goal.distance * factor, this.minDistance, this.maxDistance);
  }

  pan(dx: number, dy: number): void {
    const s = this.goal.distance * 0.0012;
    const cy = Math.cos(this.goal.yaw);
    const sy = Math.sin(this.goal.yaw);
    // right = (cos, 0, -sin); forward (towards the target, on the ground) = (-sin, 0, -cos)
    const t = this.goal.target;
    const x = t[0] - cy * dx * s - sy * dy * s;
    const z = t[2] + sy * dx * s - cy * dy * s;
    this.goal.target = [clamp(x, -700, 700), t[1], clamp(z, -700, 700)];
  }

  update(dt: number): void {
    if (this.autoRotate) this.goal.yaw += dt * 0.05;
    const k = 1 - Math.exp(-dt * 6);
    const p = this.pose;
    const g = this.goal;
    p.yaw += (g.yaw - p.yaw) * k;
    p.pitch += (g.pitch - p.pitch) * k;
    p.distance += (g.distance - p.distance) * k;
    for (let i = 0; i < 3; i++) p.target[i] = (p.target[i] ?? 0) + ((g.target[i] ?? 0) - (p.target[i] ?? 0)) * k;

    const cp = Math.cos(p.pitch);
    this.eye = [
      p.target[0] + Math.sin(p.yaw) * cp * p.distance,
      p.target[1] + Math.sin(p.pitch) * p.distance,
      p.target[2] + Math.cos(p.yaw) * cp * p.distance,
    ];
    this.view = lookAt(this.eye, p.target, [0, 1, 0]);
    this.proj = perspective(0.85, this.aspect, 1, 6000);
    this.viewProj = multiply(this.proj, this.view);
  }

  /** Ray through a point in normalised device coordinates (-1..1). */
  rayFromNdc(x: number, y: number): Ray | null {
    const inv = invert(this.viewProj);
    if (!inv) return null;
    const near = transformPoint(inv, [x, y, -1]);
    const far = transformPoint(inv, [x, y, 1]);
    const a: Vec3 = [near[0] / near[3], near[1] / near[3], near[2] / near[3]];
    const b: Vec3 = [far[0] / far[3], far[1] / far[3], far[2] / far[3]];
    return { origin: a, dir: normalize(sub(b, a)) };
  }

  /** Project a world point to CSS pixels; null when behind the camera. */
  project(p: Vec3, width: number, height: number): [number, number] | null {
    const c = transformPoint(this.viewProj, p);
    if (c[3] <= 0) return null;
    return [((c[0] / c[3]) * 0.5 + 0.5) * width, (1 - ((c[1] / c[3]) * 0.5 + 0.5)) * height];
  }
}

/** Wires pointer/touch/wheel/keyboard input to the camera. Returns a detach function. */
export function attachControls(el: HTMLElement, cam: OrbitCamera, onInteract: () => void): () => void {
  const pointers = new Map<number, { x: number; y: number }>();
  let lastPinch = 0;
  let mode: 'orbit' | 'pan' = 'orbit';

  const down = (e: PointerEvent): void => {
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    mode = e.button === 2 || e.shiftKey || e.ctrlKey ? 'pan' : 'orbit';
    cam.autoRotate = false;
    onInteract();
  };
  const move = (e: PointerEvent): void => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      if (a && b) {
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (lastPinch > 0) cam.zoom(lastPinch / dist);
        lastPinch = dist;
        cam.pan(dx * 0.5, dy * 0.5);
      }
      return;
    }
    if (mode === 'pan') cam.pan(dx, dy);
    else cam.orbit(-dx * 0.005, dy * 0.004);
  };
  const up = (e: PointerEvent): void => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinch = 0;
  };
  const wheel = (e: WheelEvent): void => {
    e.preventDefault();
    cam.autoRotate = false;
    cam.zoom(Math.exp(e.deltaY * 0.0012));
    onInteract();
  };
  const context = (e: Event): void => e.preventDefault();

  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', wheel, { passive: false });
  el.addEventListener('contextmenu', context);
  return () => {
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
    el.removeEventListener('wheel', wheel);
    el.removeEventListener('contextmenu', context);
  };
}
