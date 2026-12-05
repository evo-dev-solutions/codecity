// Minimal typed i18n: English by default, French on demand (?lang=fr, remembered in localStorage).
export type Lang = 'en' | 'fr';

const en = {
  'meta.title': 'CodeCity — explore any GitHub repository as a 3D city',
  'brand.home': 'CodeCity, home',
  'form.label': 'Public GitHub repository',
  'form.placeholder': 'owner/repo or GitHub URL',
  'form.submit': 'Build the city',
  'action.share': 'Copy a link to this view',
  'action.shot': 'Export a screenshot (S)',
  'action.help': 'Help and shortcuts (?)',
  'action.lang': 'Passer en français',
  'gallery.label': 'Famous repositories',
  'gallery.self': '✦ CodeCity itself',
  'stats.label': 'Repository statistics',
  'stats.toggle': 'Statistics',
  'stats.files': 'files · towers',
  'stats.dirs': 'folders · districts',
  'stats.size': 'total size',
  'stats.depth': 'levels deep',
  'stats.languages': 'Languages',
  'stats.sourceGithub': 'source: GitHub',
  'stats.sourceExt': 'estimated from extensions',
  'stats.largest': 'Largest files',
  'stats.roles': 'Roles',
  'stats.branch': 'branch {branch}',
  'stats.truncated': 'Tree truncated by GitHub',
  'stats.truncatedTitle': 'GitHub caps the response at 100,000 entries',
  'stats.toggleLang': 'Show or dim this language',
  'snapshot.description': 'CodeCity seen by itself: the source code of this very app, generated at build time.',
  'snapshot.note': 'Snapshot from {date}',
  'insp.label': 'Selected file',
  'insp.close': 'Close the file',
  'insp.github': 'Open on GitHub ↗',
  'insp.imports': 'Imports',
  'insp.preview': 'Preview',
  'insp.size': 'Size',
  'insp.bytes': '{n} bytes',
  'insp.role': 'Role',
  'insp.depth': 'Depth',
  'insp.depthValue': 'level {n}',
  'insp.height': 'Height',
  'insp.noImports': 'No analysable imports for this file type.',
  'insp.binary': 'Binary file: no text preview.',
  'insp.empty': 'Empty file.',
  'insp.tooBig': 'File too large for the preview.',
  'insp.analysing': 'Analysing imports…',
  'insp.unsupported': 'Import analysis is not supported for this language.',
  'insp.loading': 'Loading preview…',
  'insp.noneFound': 'No imports found.',
  'insp.goTo': 'Go to {path}',
  'insp.external': 'external',
  'insp.unresolved': 'not in the tree',
  'insp.unavailable': 'Preview unavailable: {reason}',
  'insp.depsUnavailable': 'Imports unavailable without the file contents.',
  'insp.linked': '{n} local import(s) linked',
  'bar.color': 'Colour',
  'bar.colorLabel': 'Building colour',
  'bar.language': 'Language',
  'bar.role': 'Role',
  'bar.depth': 'Depth',
  'bar.height': 'Height',
  'bar.heightLabel': 'Building height',
  'bar.size': 'Size',
  'bar.flat': 'Flat',
  'bar.search': 'Search a file  /',
  'bar.searchLabel': 'Search a file',
  'bar.reset': 'Recenter the view (R)',
  'search.none': 'No file matches.',
  'loader.title': 'Building the city…',
  'loader.building': 'Building {repo}…',
  'loader.step.meta': 'Reading repository metadata',
  'loader.step.tree': 'Downloading the file tree',
  'loader.step.langs': 'Analysing languages',
  'loader.step.plan': 'City planning: placing {n} towers',
  'error.title': 'This city could not be built',
  'error.notFound': 'Repository not found',
  'error.invalidTitle': 'Invalid repository address',
  'error.unexpected': 'Unexpected error',
  'error.retry': 'Try again',
  'error.demo': 'See the demo',
  'error.invalid': 'Expected format: owner/repo or a github.com URL.',
  'error.empty': 'This repository contains no files.',
  'error.not-found': 'Repository not found. Check the name — it may also be private.',
  'error.rate-limit': 'GitHub API limit reached (60 requests per hour without an account).',
  'error.rateReset': 'New requests available at {time}. Cities you already visited stay available thanks to the cache.',
  'error.network': 'Could not reach the GitHub API. Check your connection.',
  'error.unknown': 'Unexpected GitHub error.',
  'error.webgl': 'WebGL2 is not available',
  'error.webglMsg':
    'Your browser or graphics card does not support WebGL2. Try a recent browser (Chrome, Edge, Firefox, Safari 15+).',
  'fallback.toast': 'GitHub is not answering right now: here is CodeCity seen by itself',
  'toast.copied': 'Link copied: it recreates this exact view',
  'toast.shot': 'Screenshot exported',
  'shot.summary': '{files} files · {dirs} folders · {size}',
  'help.title': 'Reading the city',
  'help.districts': '<b>Districts</b>: folders. The higher a district, the deeper it sits in the tree.',
  'help.towers': '<b>Towers</b>: files. Height follows file size (log scale), colour follows the language.',
  'help.streams': '<b>Light streams</b>: the local imports of the selected file (JS/TS, CSS, Python, Rust, C/C++).',
  'help.nav': 'Navigation',
  'help.k.drag': '<kbd>Drag</kbd> orbit',
  'help.k.pan': '<kbd>Right click</kbd> / <kbd>Shift</kbd> + drag: pan',
  'help.k.zoom': '<kbd>Wheel</kbd> / pinch: zoom',
  'help.k.click': '<kbd>Click</kbd> inspect a file',
  'help.k.search': '<kbd>/</kbd> search',
  'help.k.reset': '<kbd>R</kbd> recenter',
  'help.k.shot': '<kbd>S</kbd> screenshot',
  'help.k.esc': '<kbd>Esc</kbd> deselect',
  'help.k.arrows': '<kbd>← → ↑ ↓</kbd> orbit',
  'help.k.plus': '<kbd>+</kbd> <kbd>−</kbd> zoom',
  'help.data':
    'Data: public GitHub API (60 requests/hour without an account, cached for one hour in your browser). File contents come from raw.githubusercontent.com. Nothing is sent anywhere else.',
  'help.close': 'Close help',
  'canvas.label': '3D city of the repository. Use search to navigate with the keyboard.',
  'role.code': 'Code',
  'role.test': 'Tests',
  'role.docs': 'Documentation',
  'role.config': 'Configuration',
  'role.asset': 'Assets',
  'role.other': 'Other',
  noscript: 'CodeCity needs JavaScript and WebGL2.',
};

type Key = keyof typeof en;

const fr: Record<Key, string> = {
  'meta.title': 'CodeCity — explore n’importe quel dépôt GitHub comme une ville 3D',
  'brand.home': 'CodeCity, accueil',
  'form.label': 'Dépôt GitHub public',
  'form.placeholder': 'propriétaire/dépôt ou URL GitHub',
  'form.submit': 'Construire la ville',
  'action.share': 'Copier le lien de cette vue',
  'action.shot': 'Exporter une capture (S)',
  'action.help': 'Aide et raccourcis (?)',
  'action.lang': 'Switch to English',
  'gallery.label': 'Dépôts célèbres',
  'gallery.self': '✦ CodeCity elle-même',
  'stats.label': 'Statistiques du dépôt',
  'stats.toggle': 'Statistiques',
  'stats.files': 'fichiers · immeubles',
  'stats.dirs': 'dossiers · quartiers',
  'stats.size': 'taille totale',
  'stats.depth': 'niveaux de profondeur',
  'stats.languages': 'Langages',
  'stats.sourceGithub': 'source : GitHub',
  'stats.sourceExt': 'estimés via les extensions',
  'stats.largest': 'Plus gros fichiers',
  'stats.roles': 'Rôles',
  'stats.branch': 'branche {branch}',
  'stats.truncated': 'Arborescence tronquée par GitHub',
  'stats.truncatedTitle': 'GitHub limite la réponse à 100 000 entrées',
  'stats.toggleLang': 'Afficher ou atténuer ce langage',
  'snapshot.description': 'CodeCity vue par elle-même : le code source de cette application, généré au build.',
  'snapshot.note': 'Instantané du {date}',
  'insp.label': 'Fichier sélectionné',
  'insp.close': 'Fermer le fichier',
  'insp.github': 'Ouvrir sur GitHub ↗',
  'insp.imports': 'Imports',
  'insp.preview': 'Aperçu',
  'insp.size': 'Taille',
  'insp.bytes': '{n} octets',
  'insp.role': 'Rôle',
  'insp.depth': 'Profondeur',
  'insp.depthValue': 'niveau {n}',
  'insp.height': 'Hauteur',
  'insp.noImports': 'Aucun import analysable pour ce type de fichier.',
  'insp.binary': 'Fichier binaire : pas d’aperçu texte.',
  'insp.empty': 'Fichier vide.',
  'insp.tooBig': 'Fichier trop volumineux pour l’aperçu.',
  'insp.analysing': 'Analyse des imports…',
  'insp.unsupported': 'Analyse des imports non prise en charge pour ce langage.',
  'insp.loading': 'Chargement de l’aperçu…',
  'insp.noneFound': 'Aucun import trouvé.',
  'insp.goTo': 'Aller à {path}',
  'insp.external': 'externe',
  'insp.unresolved': 'absent de l’arborescence',
  'insp.unavailable': 'Aperçu indisponible : {reason}',
  'insp.depsUnavailable': 'Imports indisponibles sans le contenu du fichier.',
  'insp.linked': '{n} import(s) local(aux) relié(s)',
  'bar.color': 'Couleur',
  'bar.colorLabel': 'Couleur des immeubles',
  'bar.language': 'Langage',
  'bar.role': 'Rôle',
  'bar.depth': 'Profondeur',
  'bar.height': 'Hauteur',
  'bar.heightLabel': 'Hauteur des immeubles',
  'bar.size': 'Taille',
  'bar.flat': 'Plan',
  'bar.search': 'Rechercher un fichier  /',
  'bar.searchLabel': 'Rechercher un fichier',
  'bar.reset': 'Recentrer la vue (R)',
  'search.none': 'Aucun fichier ne correspond.',
  'loader.title': 'Construction de la ville…',
  'loader.building': 'Construction de {repo}…',
  'loader.step.meta': 'Lecture des métadonnées du dépôt',
  'loader.step.tree': 'Téléchargement de l’arborescence',
  'loader.step.langs': 'Analyse des langages',
  'loader.step.plan': 'Urbanisme : placement de {n} immeubles',
  'error.title': 'Impossible de construire cette ville',
  'error.notFound': 'Dépôt introuvable',
  'error.invalidTitle': 'Adresse de dépôt invalide',
  'error.unexpected': 'Erreur inattendue',
  'error.retry': 'Réessayer',
  'error.demo': 'Voir la démo',
  'error.invalid': 'Format attendu : propriétaire/dépôt ou une URL github.com.',
  'error.empty': 'Ce dépôt ne contient aucun fichier.',
  'error.not-found': 'Dépôt introuvable. Vérifie le nom, ou il est peut-être privé.',
  'error.rate-limit': 'Limite de l’API GitHub atteinte (60 requêtes par heure sans compte).',
  'error.rateReset': 'Nouvelles requêtes disponibles à {time}. Les villes déjà visitées restent disponibles grâce au cache.',
  'error.network': 'Connexion à l’API GitHub impossible. Vérifie ta connexion.',
  'error.unknown': 'Erreur GitHub inattendue.',
  'error.webgl': 'WebGL2 n’est pas disponible',
  'error.webglMsg':
    'Ton navigateur ou ta carte graphique ne prend pas en charge WebGL2. Essaie un navigateur récent (Chrome, Edge, Firefox, Safari 15+).',
  'fallback.toast': 'GitHub ne répond pas pour l’instant : voici CodeCity vue par elle-même',
  'toast.copied': 'Lien copié : il recrée exactement cette vue',
  'toast.shot': 'Capture exportée',
  'shot.summary': '{files} fichiers · {dirs} dossiers · {size}',
  'help.title': 'Lire la ville',
  'help.districts': '<b>Quartiers</b> : les dossiers. Plus un quartier est surélevé, plus il est profond dans l’arborescence.',
  'help.towers':
    '<b>Immeubles</b> : les fichiers. La hauteur suit la taille du fichier (échelle logarithmique), la couleur le langage.',
  'help.streams': '<b>Flux lumineux</b> : les imports locaux du fichier sélectionné (JS/TS, CSS, Python, Rust, C/C++).',
  'help.nav': 'Navigation',
  'help.k.drag': '<kbd>Glisser</kbd> tourner',
  'help.k.pan': '<kbd>Clic droit</kbd> / <kbd>Maj</kbd> + glisser : déplacer',
  'help.k.zoom': '<kbd>Molette</kbd> / pincer : zoomer',
  'help.k.click': '<kbd>Clic</kbd> inspecter un fichier',
  'help.k.search': '<kbd>/</kbd> rechercher',
  'help.k.reset': '<kbd>R</kbd> recentrer',
  'help.k.shot': '<kbd>S</kbd> capture',
  'help.k.esc': '<kbd>Échap</kbd> désélectionner',
  'help.k.arrows': '<kbd>← → ↑ ↓</kbd> tourner',
  'help.k.plus': '<kbd>+</kbd> <kbd>−</kbd> zoomer',
  'help.data':
    'Données : API publique GitHub (60 requêtes/heure sans compte, mises en cache une heure dans ton navigateur). Le contenu des fichiers vient de raw.githubusercontent.com. Rien n’est envoyé ailleurs.',
  'help.close': 'Fermer l’aide',
  'canvas.label': 'Ville 3D du dépôt. Utilise la recherche pour naviguer au clavier.',
  'role.code': 'Code',
  'role.test': 'Tests',
  'role.docs': 'Documentation',
  'role.config': 'Configuration',
  'role.asset': 'Ressources',
  'role.other': 'Autres',
  noscript: 'CodeCity a besoin de JavaScript et de WebGL2.',
};

export const DICTS: Readonly<Record<Lang, Record<Key, string>>> = { en, fr };
export type I18nKey = Key;

let current: Lang = 'en';

export function getLang(): Lang {
  return current;
}

export function locale(): string {
  return current === 'fr' ? 'fr-FR' : 'en-US';
}

/** Reads ?lang=, then the saved choice; English otherwise. */
export function detectLang(search = typeof location === 'undefined' ? '' : location.search): Lang {
  const q = new URLSearchParams(search).get('lang');
  if (q === 'en' || q === 'fr') return q;
  try {
    const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem('evo:lang');
    if (saved === 'en' || saved === 'fr') return saved;
  } catch {
    /* storage disabled */
  }
  return 'en';
}

export function setLang(lang: Lang, persist = true): void {
  current = lang;
  if (persist) {
    try {
      localStorage.setItem('evo:lang', lang);
    } catch {
      /* preference not persisted */
    }
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}

export function t(key: Key, vars: Record<string, string | number> = {}): string {
  const s = DICTS[current][key] ?? DICTS.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

/**
 * Translates static markup: data-i18n="key" sets textContent, data-i18n-html="key" sets trusted innerHTML
 * (dictionary strings only), data-i18n-attr="placeholder:key;aria-label:key" sets attributes.
 */
export function applyStatic(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n as Key);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml as Key);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-attr]').forEach((el) => {
    for (const pair of (el.dataset.i18nAttr ?? '').split(';')) {
      const [attr, key] = pair.split(':');
      if (attr && key) el.setAttribute(attr.trim(), t(key.trim() as Key));
    }
  });
}
