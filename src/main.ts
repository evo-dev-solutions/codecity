import { analyzeImports, familyOf } from './deps';
import { GitHubClient, GitHubError, parseRepoInput, type RepoRef } from './github';
import { CATEGORY_LABELS } from './languages';
import { applyHeightMode, layoutCity, WORLD_SIZE } from './layout';
import {
  buildTree,
  computeStats,
  formatBytes,
  formatCount,
  type DirNode,
  type FileEntry,
  type RepoInfo,
  type RepoStats,
} from './model';
import { attachControls, OrbitCamera } from './render/camera';
import { Renderer } from './render/renderer';
import { Scene } from './scene';
import { decodeView, encodeView, type ViewState } from './share';
import { $, el, escapeHtml, toast } from './ui/dom';
import selfSnapshot from './data/self.json';

interface Snapshot {
  readonly generatedAt: string;
  readonly entries: readonly [string, number][];
}

export const FAMOUS: readonly string[] = [
  'facebook/react',
  'vuejs/core',
  'sveltejs/svelte',
  'vitejs/vite',
  'expressjs/express',
  'denoland/deno',
  'microsoft/vscode',
  'torvalds/linux',
  'python/cpython',
  'rust-lang/rust',
];

const canvas = $<HTMLCanvasElement>('#scene');
const client = new GitHubClient();
const camera = new OrbitCamera();

let renderer: Renderer;
let scene: Scene;
try {
  renderer = new Renderer(canvas);
  scene = new Scene(renderer);
} catch (err) {
  showError(
    "WebGL2 n'est pas disponible",
    'Ton navigateur ou ta carte graphique ne prend pas en charge WebGL2. Essaie un navigateur récent (Chrome, Edge, Firefox, Safari 15+).',
    null,
  );
  throw err;
}

const view: ViewState = decodeView(location.search);
const hiddenLanguages = new Set<string>();
let info: RepoInfo | null = null;
let root: DirNode | null = null;
let stats: RepoStats | null = null;
let selected: number | null = null;
let highlighted = new Set<number>();
let growStart = performance.now();
let shotRequested = false;
let loadToken = 0;
let lastRetry: (() => void) | null = null;

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------
function loadSnapshot(): void {
  const snap = selfSnapshot as unknown as Snapshot;
  const entries: FileEntry[] = snap.entries.map(([path, size]) => ({ path, size }));
  buildCity(
    {
      owner: 'evo-dev-solutions',
      name: 'codecity',
      branch: 'main',
      description: 'CodeCity vue par elle-même : le code source de cette application, généré au build.',
      stars: null,
      forks: null,
      htmlUrl: 'https://github.com/evo-dev-solutions/codecity',
      languages: null,
      truncated: false,
      snapshotNote: `Instantané du ${new Date(snap.generatedAt).toLocaleDateString('fr-FR')}`,
    },
    entries,
  );
  view.repo = null;
  syncUrl();
}

const DEFAULT_REPO = 'facebook/react';

async function loadRepo(ref: RepoRef, opts: { silentFallback?: boolean } = {}): Promise<void> {
  const token = ++loadToken;
  const steps: string[] = [];
  const stepsEl = $('#loader-steps');
  stepsEl.replaceChildren();
  $('#loader-title').textContent = `Construction de ${ref.owner}/${ref.name}…`;
  $('#loader').hidden = false;
  hideError();
  lastRetry = () => void loadRepo(ref);
  try {
    const loaded = await client.loadRepo(ref, (step) => {
      steps.push(step);
      stepsEl.querySelectorAll('li').forEach((li) => li.classList.add('done'));
      stepsEl.append(el('li', {}, step));
    });
    if (token !== loadToken) return;
    stepsEl.append(el('li', {}, 'Urbanisme : placement de ' + formatCount(loaded.entries.length) + ' immeubles'));
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    buildCity(loaded.info, loaded.entries);
    view.repo = `${ref.owner}/${ref.name}${ref.branch ? '@' + ref.branch : ''}`;
    syncUrl();
  } catch (err) {
    if (token !== loadToken) return;
    if (opts.silentFallback) {
      // First visit without a repo in the URL: never greet people with an error dialog.
      loadSnapshot();
      toast("GitHub ne répond pas pour l'instant : voici CodeCity vue par elle-même");
      return;
    }
    if (err instanceof GitHubError) {
      let msg = err.message;
      if (err.kind === 'rate-limit' && err.resetAt) {
        msg += ` Nouvelles requêtes disponibles à ${err.resetAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}. Les villes déjà visitées restent disponibles grâce au cache.`;
      }
      showError(
        err.kind === 'not-found' ? 'Dépôt introuvable' : 'Impossible de construire cette ville',
        msg,
        err.kind === 'invalid' ? null : lastRetry,
      );
    } else {
      showError('Erreur inattendue', String(err), lastRetry);
    }
  } finally {
    if (token === loadToken) $('#loader').hidden = true;
  }
}

function buildCity(repo: RepoInfo, entries: FileEntry[]): void {
  info = repo;
  root = buildTree(entries);
  stats = computeStats(root, repo.languages);
  const layout = layoutCity(root, view.height);
  scene.setCity(layout);
  selected = null;
  highlighted = new Set();
  hiddenLanguages.clear();
  closeInspector(false);
  refreshView();
  renderStats();
  updateGallery();
  ($('#repo-input') as HTMLInputElement).value = repo.snapshotNote ? '' : `${repo.owner}/${repo.name}`;
  document.title = `${repo.owner}/${repo.name} — CodeCity`;

  // Cinematic intro: start far and high, glide in while the city grows.
  growStart = performance.now();
  camera.jumpTo({ target: [0, 0, 0], distance: WORLD_SIZE * 2.1, pitch: 1.1, yaw: camera.pose.yaw });
  camera.flyTo({ distance: WORLD_SIZE * 1.15, pitch: 0.62 });
  camera.autoRotate = true;

  if (view.file) {
    const idx = layout.buildings.findIndex((b) => b.file.path === view.file);
    if (idx >= 0) setTimeout(() => select(idx), 900);
  }
}

// ---------------------------------------------------------------------------
// View
// ---------------------------------------------------------------------------
function refreshView(): void {
  scene.applyView({ color: view.color, query: view.query, hiddenLanguages, selected, highlighted });
  document
    .querySelectorAll<HTMLButtonElement>('#seg-color button')
    .forEach((b) => b.setAttribute('aria-checked', String(b.dataset.value === view.color)));
  document
    .querySelectorAll<HTMLButtonElement>('#seg-height button')
    .forEach((b) => b.setAttribute('aria-checked', String(b.dataset.value === view.height)));
}

function syncUrl(): void {
  history.replaceState(null, '', location.pathname + encodeView(view));
}

function renderStats(): void {
  if (!info || !stats) return;
  const s = stats;
  const body = $('#stats-body');
  const title = `${info.owner}/${info.name}`;
  const badges: string[] = [];
  if (info.snapshotNote) badges.push(`<span class="badge">${escapeHtml(info.snapshotNote)}</span>`);
  if (info.stars !== null) badges.push(`<span class="badge">★ ${formatCount(info.stars)}</span>`);
  if (info.forks !== null) badges.push(`<span class="badge">⑂ ${formatCount(info.forks)}</span>`);
  badges.push(`<span class="badge">branche ${escapeHtml(info.branch)}</span>`);
  if (info.truncated)
    badges.push(
      '<span class="badge warn" title="GitHub limite la réponse à 100 000 entrées">Arborescence tronquée par GitHub</span>',
    );

  const max = s.languages[0]?.bytes ?? 1;
  body.innerHTML = `
    <h2 class="repo-title"><a href="${escapeHtml(info.htmlUrl)}" target="_blank" rel="noopener">${escapeHtml(title)}</a></h2>
    ${info.description ? `<p class="repo-desc">${escapeHtml(info.description)}</p>` : ''}
    <div class="badges">${badges.join('')}</div>
    <div class="metrics">
      <div class="metric"><b>${formatCount(s.files)}</b><span>fichiers · immeubles</span></div>
      <div class="metric"><b>${formatCount(s.directories)}</b><span>dossiers · quartiers</span></div>
      <div class="metric"><b>${formatBytes(s.bytes)}</b><span>taille totale</span></div>
      <div class="metric"><b>${s.maxDepth}</b><span>niveaux de profondeur</span></div>
    </div>
    <p class="section-title">Langages <em>${s.languagesSource === 'github' ? 'source : GitHub' : 'estimés via les extensions'}</em></p>
    <div class="langbar">${s.languages
      .slice(0, 12)
      .map((l) => `<i style="width:${(l.share * 100).toFixed(2)}%;background:${l.color}" title="${escapeHtml(l.name)}"></i>`)
      .join('')}</div>
    <ul class="legend-list" id="lang-legend"></ul>
    <p class="section-title">Plus gros fichiers</p>
    <ul class="file-list" id="largest"></ul>
    <p class="section-title">Rôles</p>
    <ul class="legend-list" id="roles"></ul>`;

  const legend = $('#lang-legend');
  for (const l of s.languages.slice(0, 10)) {
    const btn = el('button', {
      type: 'button',
      'aria-pressed': String(!hiddenLanguages.has(l.name)),
      title: 'Afficher ou atténuer ce langage',
    });
    btn.innerHTML = `<span class="dot" style="background:${l.color}"></span>${escapeHtml(l.name)}<span class="val">${(l.share * 100).toFixed(1).replace('.', ',')} %</span>`;
    btn.addEventListener('click', () => {
      if (hiddenLanguages.has(l.name)) hiddenLanguages.delete(l.name);
      else hiddenLanguages.add(l.name);
      btn.setAttribute('aria-pressed', String(!hiddenLanguages.has(l.name)));
      refreshView();
    });
    legend.append(el('li', {}, btn));
  }
  void max;

  const largest = $('#largest');
  for (const f of s.largest) {
    const btn = el('button', { type: 'button', title: f.path });
    btn.innerHTML = `<span class="name">${escapeHtml(f.path)}</span><span class="val">${formatBytes(f.size)}</span>`;
    btn.addEventListener('click', () => selectPath(f.path));
    largest.append(el('li', {}, btn));
  }

  const roles = $('#roles');
  for (const [key, label] of Object.entries(CATEGORY_LABELS)) {
    const n = s.categories[key as keyof typeof s.categories];
    if (!n) continue;
    const row = el('button', { type: 'button', disabled: '' });
    row.innerHTML = `${escapeHtml(label)}<span class="val">${formatCount(n)}</span>`;
    roles.append(el('li', {}, row));
  }
}

function updateGallery(): void {
  const current = info ? `${info.owner}/${info.name}`.toLowerCase() : '';
  document.querySelectorAll<HTMLButtonElement>('#gallery button').forEach((b) => {
    b.setAttribute('aria-current', String((b.dataset.repo ?? '').toLowerCase() === current && !info?.snapshotNote));
  });
}

// ---------------------------------------------------------------------------
// Selection & inspector
// ---------------------------------------------------------------------------
function selectPath(path: string): void {
  const idx = scene.layout?.buildings.findIndex((b) => b.file.path === path) ?? -1;
  if (idx >= 0) select(idx);
}

function select(index: number): void {
  const b = scene.layout?.buildings[index];
  if (!b || !info) return;
  selected = index;
  highlighted = new Set();
  scene.setArcs(null, []);
  refreshView();
  view.file = b.file.path;
  syncUrl();
  camera.autoRotate = false;
  camera.flyTo({
    target: [b.cx, b.base + b.height * 0.4, b.cz],
    distance: Math.max(140, b.height * 2.6 + 90, Math.max(b.w, b.d) * 3.2),
  });
  openInspector(index);
}

let inspectToken = 0;
async function openInspector(index: number): Promise<void> {
  const b = scene.layout?.buildings[index];
  const repo = info;
  if (!b || !repo || !root) return;
  const f = b.file;
  const panel = $('#inspector');
  panel.hidden = false;
  const lang = $('#insp-lang');
  lang.textContent = f.language;
  lang.style.color = f.color;
  $('#insp-name').textContent = f.name;
  $('#insp-path').textContent = f.path;
  $('#insp-facts').innerHTML = `
    <dt>Taille</dt><dd>${formatBytes(f.size)} (${formatCount(f.size)} octets)</dd>
    <dt>Rôle</dt><dd>${CATEGORY_LABELS[f.category]}</dd>
    <dt>Profondeur</dt><dd>niveau ${f.depth}</dd>
    <dt>Hauteur</dt><dd>${b.height.toFixed(1).replace('.', ',')} m</dd>`;
  const gh = $<HTMLAnchorElement>('#insp-github');
  const enc = (x: string): string => x.split('/').map(encodeURIComponent).join('/');
  gh.href = `${repo.htmlUrl}/blob/${enc(repo.branch)}/${enc(f.path)}`;

  const deps = $('#insp-deps');
  const code = $('#insp-code');
  const token = ++inspectToken;
  const textual = f.category !== 'asset' && f.size > 0 && f.size < 400_000;
  if (!textual) {
    deps.innerHTML = '<p class="note">Aucun import analysable pour ce type de fichier.</p>';
    code.textContent =
      f.category === 'asset'
        ? "Fichier binaire : pas d'aperçu texte."
        : f.size === 0
          ? 'Fichier vide.'
          : "Fichier trop volumineux pour l'aperçu.";
    return;
  }
  deps.innerHTML = familyOf(f.path)
    ? '<p class="note">Analyse des imports…</p>'
    : '<p class="note">Analyse des imports non prise en charge pour ce langage.</p>';
  code.textContent = "Chargement de l'aperçu…";
  try {
    const source = await client.loadFile(repo, f.path);
    if (token !== inspectToken) return;
    const lines = source.split('\n').slice(0, 400);
    code.innerHTML =
      lines.map((l, i) => `<span class="ln">${i + 1}</span>${escapeHtml(l)}`).join('\n') +
      (source.split('\n').length > 400 ? '\n<span class="ln">…</span>' : '');

    if (familyOf(f.path)) {
      const files = new Set<string>(scene.layout?.buildings.map((x) => x.file.path));
      const refs = analyzeImports(source, f.path, files);
      const targets: number[] = [];
      deps.replaceChildren();
      if (refs.length === 0) deps.innerHTML = '<p class="note">Aucun import trouvé.</p>';
      for (const r of refs) {
        if (r.target) {
          const t = r.target;
          const idx = scene.layout?.buildings.findIndex((x) => x.file.path === t) ?? -1;
          if (idx >= 0) targets.push(idx);
          const btn = el('button', { type: 'button', title: `Aller à ${t}` }, `→ ${t}`);
          btn.addEventListener('click', () => select(idx));
          deps.append(btn);
        } else {
          deps.append(el('span', {}, `${r.spec}  (externe)`));
        }
      }
      highlighted = new Set(targets);
      refreshView();
      scene.setArcs(index, targets);
      if (targets.length)
        toast(
          `${targets.length} import${targets.length > 1 ? 's' : ''} local${targets.length > 1 ? 'aux' : ''} relié${targets.length > 1 ? 's' : ''}`,
        );
    }
  } catch (err) {
    if (token !== inspectToken) return;
    code.textContent = err instanceof Error ? `Aperçu indisponible : ${err.message}` : 'Aperçu indisponible.';
    deps.innerHTML = '<p class="note">Imports indisponibles sans le contenu du fichier.</p>';
  }
}

function closeInspector(sync = true): void {
  $('#inspector').hidden = true;
  if (selected === null && highlighted.size === 0) return;
  selected = null;
  highlighted = new Set();
  inspectToken++;
  scene.setArcs(null, []);
  refreshView();
  if (sync) {
    view.file = null;
    syncUrl();
  }
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------
const searchInput = $<HTMLInputElement>('#search-input');
const results = $('#search-results');
let activeResult = -1;

function renderResults(): void {
  const layout = scene.layout;
  results.replaceChildren();
  activeResult = -1;
  if (!view.query.trim() || !layout) {
    results.hidden = true;
    return;
  }
  results.hidden = false;
  const matches = scene.matches.slice(0, 60);
  if (matches.length === 0) {
    results.append(el('li', { class: 'empty' }, 'Aucun fichier ne correspond.'));
    return;
  }
  matches.forEach((i, n) => {
    const f = layout.buildings[i]?.file;
    if (!f) return;
    const li = el('li', { role: 'option', id: `res-${n}`, 'aria-selected': 'false' });
    li.innerHTML = `<span class="name">${escapeHtml(f.path)}</span><span class="val">${formatBytes(f.size)}</span>`;
    li.addEventListener('mousedown', (e) => {
      e.preventDefault();
      select(i);
    });
    results.append(li);
  });
}

searchInput.addEventListener('input', () => {
  view.query = searchInput.value.slice(0, 120);
  refreshView();
  renderResults();
  syncUrl();
});
searchInput.addEventListener('keydown', (e) => {
  const items = [...results.querySelectorAll<HTMLLIElement>('li[role="option"]')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!items.length) return;
    activeResult = (activeResult + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((li, i) => li.setAttribute('aria-selected', String(i === activeResult)));
    items[activeResult]?.scrollIntoView({ block: 'nearest' });
    searchInput.setAttribute('aria-activedescendant', items[activeResult]?.id ?? '');
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const pick = scene.matches[Math.max(0, activeResult)];
    if (pick !== undefined) select(pick);
  } else if (e.key === 'Escape') {
    searchInput.value = '';
    view.query = '';
    refreshView();
    renderResults();
    searchInput.blur();
  }
});
searchInput.addEventListener('blur', () =>
  setTimeout(() => {
    results.hidden = true;
  }, 120),
);
searchInput.addEventListener('focus', renderResults);

// ---------------------------------------------------------------------------
// Pointer picking
// ---------------------------------------------------------------------------
const tooltip = $('#tooltip');
let downAt: { x: number; y: number } | null = null;

function pickAt(clientX: number, clientY: number): number | null {
  const r = canvas.getBoundingClientRect();
  const ray = camera.rayFromNdc(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1));
  return ray ? scene.pick(ray) : null;
}

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || e.buttons) {
    tooltip.hidden = true;
    return;
  }
  const idx = pickAt(e.clientX, e.clientY);
  scene.setHover(idx);
  canvas.classList.toggle('pointing', idx !== null);
  const f = idx === null ? null : scene.layout?.buildings[idx]?.file;
  if (f) {
    tooltip.hidden = false;
    tooltip.innerHTML = `<b>${escapeHtml(f.name)}</b>${escapeHtml(f.path)}<br><span>${escapeHtml(f.language)} · ${formatBytes(f.size)}</span>`;
    tooltip.style.left = `${Math.min(e.clientX, innerWidth - 300)}px`;
    tooltip.style.top = `${Math.min(e.clientY, innerHeight - 80)}px`;
  } else tooltip.hidden = true;
});
canvas.addEventListener('pointerleave', () => {
  scene.setHover(null);
  tooltip.hidden = true;
});
canvas.addEventListener('pointerdown', (e) => {
  downAt = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6 || e.button !== 0) return;
  const idx = pickAt(e.clientX, e.clientY);
  if (idx !== null) select(idx);
  else closeInspector();
});

attachControls(canvas, camera, () => {
  tooltip.hidden = true;
});

// ---------------------------------------------------------------------------
// Toolbar, keyboard, share, screenshot
// ---------------------------------------------------------------------------
function resetCamera(): void {
  camera.flyTo({ target: [0, 0, 0], distance: WORLD_SIZE * 1.15, pitch: 0.62 });
}

document.querySelectorAll<HTMLButtonElement>('#seg-color button').forEach((b) =>
  b.addEventListener('click', () => {
    view.color = b.dataset.value as ViewState['color'];
    refreshView();
    syncUrl();
  }),
);
document.querySelectorAll<HTMLButtonElement>('#seg-height button').forEach((b) =>
  b.addEventListener('click', () => {
    if (!scene.layout) return;
    view.height = b.dataset.value as ViewState['height'];
    applyHeightMode(scene.layout, view.height);
    refreshView();
    syncUrl();
  }),
);

$('#repo-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const value = ($('#repo-input') as HTMLInputElement).value;
  try {
    view.file = null;
    void loadRepo(parseRepoInput(value));
  } catch (err) {
    showError('Adresse de dépôt invalide', err instanceof Error ? err.message : String(err), null);
  }
});

const gallery = $('#gallery');
gallery.append(
  Object.assign(el('button', { type: 'button', 'data-repo': '' }, '✦ CodeCity elle-même'), {
    onclick: () => {
      view.file = null;
      loadSnapshot();
    },
  }),
);
for (const repo of FAMOUS) {
  const b = el('button', { type: 'button', 'data-repo': repo }, repo);
  b.addEventListener('click', () => {
    view.file = null;
    void loadRepo(parseRepoInput(repo));
  });
  gallery.append(b);
}

$('#btn-reset').addEventListener('click', resetCamera);
$('#btn-share').addEventListener('click', () => void share());
$('#btn-shot').addEventListener('click', () => {
  shotRequested = true;
});
$('#btn-help').addEventListener('click', () => $<HTMLDialogElement>('#help').showModal());
$('#help-close').addEventListener('click', () => $<HTMLDialogElement>('#help').close());
$('#insp-close').addEventListener('click', () => closeInspector());
$('#error-retry').addEventListener('click', () => {
  hideError();
  lastRetry?.();
});
$('#error-demo').addEventListener('click', () => {
  hideError();
  loadSnapshot();
});
$('#stats-toggle').addEventListener('click', () => {
  const open = $('#stats').classList.toggle('open');
  $('#stats-toggle').setAttribute('aria-expanded', String(open));
});

addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement;
  if (target.closest('input, textarea, dialog') || e.metaKey || e.ctrlKey || e.altKey) return;
  switch (e.key) {
    case '/':
      e.preventDefault();
      searchInput.focus();
      break;
    case 'Escape':
      closeInspector();
      break;
    case 'r':
    case 'R':
      resetCamera();
      break;
    case 's':
    case 'S':
      shotRequested = true;
      break;
    case '?':
      $<HTMLDialogElement>('#help').showModal();
      break;
    case 'ArrowLeft':
      camera.autoRotate = false;
      camera.orbit(0.12, 0);
      break;
    case 'ArrowRight':
      camera.autoRotate = false;
      camera.orbit(-0.12, 0);
      break;
    case 'ArrowUp':
      camera.orbit(0, 0.08);
      break;
    case 'ArrowDown':
      camera.orbit(0, -0.08);
      break;
    case '+':
    case '=':
      camera.zoom(0.85);
      break;
    case '-':
      camera.zoom(1.18);
      break;
    default:
      return;
  }
});

async function share(): Promise<void> {
  const url = location.href;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ title: document.title, url });
    } else {
      await navigator.clipboard.writeText(url);
      toast('Lien copié : il recrée exactement cette vue');
    }
  } catch {
    /* share sheet dismissed */
  }
}

function exportScreenshot(): void {
  const w = canvas.width;
  const h = canvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx || !info) return;
  ctx.drawImage(canvas, 0, 0);
  const s = Math.max(1, w / 1400);
  const grad = ctx.createLinearGradient(0, h - 120 * s, 0, h);
  grad.addColorStop(0, 'rgba(7,10,26,0)');
  grad.addColorStop(1, 'rgba(7,10,26,0.85)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, h - 120 * s, w, 120 * s);
  ctx.fillStyle = '#eef1ff';
  ctx.font = `700 ${28 * s}px system-ui, sans-serif`;
  ctx.fillText(`${info.owner}/${info.name}`, 28 * s, h - 46 * s);
  ctx.fillStyle = '#9aa3c7';
  ctx.font = `${15 * s}px system-ui, sans-serif`;
  const summary = stats
    ? `${formatCount(stats.files)} fichiers · ${formatCount(stats.directories)} dossiers · ${formatBytes(stats.bytes)}`
    : '';
  ctx.fillText(`${summary}   ·   CodeCity by Evo Dev Solutions`, 28 * s, h - 20 * s);
  out.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `codecity-${info?.owner ?? 'repo'}-${info?.name ?? ''}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Capture exportée');
  }, 'image/png');
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------
function showError(title: string, message: string, retry: (() => void) | null): void {
  $('#error-title').textContent = title;
  $('#error-msg').textContent = message;
  $('#error-retry').hidden = retry === null;
  $('#error').hidden = false;
  $<HTMLButtonElement>(retry ? '#error-retry' : '#error-demo').focus();
}
function hideError(): void {
  $('#error').hidden = true;
}

// ---------------------------------------------------------------------------
// Frame loop
// ---------------------------------------------------------------------------
let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (renderer.resize()) camera.setAspect(canvas.clientWidth / Math.max(1, canvas.clientHeight));
  camera.update(dt);
  scene.updateParticles(now / 1000);
  const grow = Math.min(1, (now - growStart) / 2200);
  renderer.render(camera, now / 1000, grow);
  if (shotRequested) {
    shotRequested = false;
    exportScreenshot();
  }
  requestAnimationFrame(frame);
}

camera.setAspect(canvas.clientWidth / Math.max(1, canvas.clientHeight));
if (view.repo) {
  try {
    const [repoPart, branch] = view.repo.split('@');
    const ref = parseRepoInput(repoPart ?? '');
    void loadRepo(branch ? { ...ref, branch } : ref);
  } catch {
    loadSnapshot();
  }
} else {
  void loadRepo(parseRepoInput(DEFAULT_REPO), { silentFallback: true });
}
{
  const open = matchMedia('(min-width: 761px)').matches;
  $('#stats').classList.toggle('open', open);
  $('#stats-toggle').setAttribute('aria-expanded', String(open));
}
searchInput.value = view.query;
requestAnimationFrame(frame);

// Test and debugging hook (read-only view of the scene).
declare global {
  interface Window {
    __codecity?: { scene: Scene; camera: OrbitCamera; view: ViewState; project: (i: number) => [number, number] | null };
  }
}
window.__codecity = {
  scene,
  camera,
  view,
  project: (i) => {
    const p = scene.roofOf(i);
    return p ? camera.project([p[0], p[1] - 0.5, p[2]], canvas.clientWidth, canvas.clientHeight) : null;
  },
};
