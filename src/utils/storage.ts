import type {
  AbntDocument,
  ReferenceItem,
  SavedProfile,
  Section,
  WorkTemplate,
  WorkspaceState,
} from '../types/document';

const PROFILE_KEY = 'formatta_profile_v1';
const FAVORITE_REFS_KEY = 'formatta_favorite_refs_v1';
const ONBOARDING_KEY = 'formatta_onboarding_seen_v1';
const WORKSPACE_FALLBACK_KEY = 'formatta_workspace_v1';
const LEGACY_DOC_KEY = 'formatta_document_v1';
const IDB_NAME = 'formatta_db';
const IDB_STORE = 'documents';
const IDB_WORKSPACE_KEY = 'workspace';
const IDB_LEGACY_KEY = 'current';

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getDefaultWorkNature(
  template: WorkTemplate,
  course: string,
  institution: string,
): string {
  const cleanCourse = course.trim();
  const cleanInst = institution.trim();

  const coursePart = cleanCourse
    ? `na disciplina/curso de ${cleanCourse}`
    : 'como requisito parcial de avaliação';
  const instPart = cleanInst ? ` da ${cleanInst}` : '';

  if (template === 'relatorio') {
    return cleanCourse
      ? `Relatório técnico de aula prática apresentado como requisito parcial de avaliação na disciplina/curso de ${cleanCourse}${instPart}.`
      : `Relatório técnico de aula prática apresentado${instPart ? ` à ${cleanInst}` : ''} como requisito parcial de avaliação.`;
  }

  if (template === 'resenha') {
    return cleanCourse
      ? `Resenha / fichamento acadêmico apresentado como requisito parcial de avaliação ${coursePart}${instPart}.`
      : `Resenha / fichamento acadêmico apresentado${instPart ? ` à ${cleanInst}` : ''} como requisito parcial de avaliação.`;
  }

  return cleanCourse
    ? `Trabalho acadêmico apresentado à disciplina/curso de ${cleanCourse}${instPart}, como requisito parcial de avaliação.`
    : `Trabalho acadêmico apresentado${instPart ? ` à ${cleanInst}` : ''}, como requisito parcial de avaliação.`;
}

export function createDefaultSections(
  template: WorkTemplate = 'relatorio',
): Section[] {
  if (template === 'resenha') {
    return [
      {
        id: 'sec_intro',
        title: 'Identificação e Contexto da Obra',
        content: '',
        blocks: [],
        subsections: [],
        isDefault: true,
      },
      {
        id: 'sec_metodologia',
        title: 'Síntese das Ideias Principais',
        content: '',
        blocks: [],
        subsections: [],
        isDefault: true,
      },
      {
        id: 'sec_resultados',
        title: 'Análise Crítica',
        content: '',
        blocks: [],
        subsections: [],
        isDefault: true,
      },
      {
        id: 'sec_conclusao',
        title: 'Considerações Finais',
        content: '',
        blocks: [],
        subsections: [],
        isDefault: true,
      },
    ];
  }

  return [
    {
      id: 'sec_intro',
      title: 'Introdução',
      content: '',
      blocks: [],
      subsections: [],
      isDefault: true,
    },
    {
      id: 'sec_metodologia',
      title: 'Metodologia',
      content: '',
      blocks: [],
      subsections: [],
      isDefault: true,
    },
    {
      id: 'sec_resultados',
      title: 'Resultados e Discussão',
      content: '',
      blocks: [],
      subsections: [],
      isDefault: true,
    },
    {
      id: 'sec_conclusao',
      title: 'Conclusão',
      content: '',
      blocks: [],
      subsections: [],
      isDefault: true,
    },
  ];
}

export function loadSavedProfile(): SavedProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) {
      return { institution: '', course: '', author: '', authors: [''], city: '' };
    }
    const parsed = JSON.parse(raw) as Partial<SavedProfile>;
    const author = parsed.author ?? '';
    const authors =
      Array.isArray(parsed.authors) && parsed.authors.length > 0
        ? parsed.authors
        : [author];
    return {
      institution: parsed.institution ?? '',
      course: parsed.course ?? '',
      author,
      authors,
      city: parsed.city ?? '',
    };
  } catch {
    return { institution: '', course: '', author: '', authors: [''], city: '' };
  }
}

export function saveProfile(profile: SavedProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignorar falha silenciosamente em navegação privada restrita
  }
}

export function createDefaultDocument(
  profile?: SavedProfile,
  template: WorkTemplate = 'relatorio',
): AbntDocument {
  const saved = profile ?? loadSavedProfile();
  const authors =
    Array.isArray(saved.authors) && saved.authors.length > 0
      ? [...saved.authors]
      : [saved.author || ''];
  return {
    id: createId('doc'),
    cover: {
      template,
      institution: saved.institution,
      course: saved.course,
      title: '',
      subtitle: '',
      author: authors[0] ?? '',
      authors,
      city: saved.city,
      year: String(new Date().getFullYear()),
      workNature: getDefaultWorkNature(
        template,
        saved.course,
        saved.institution,
      ),
    },
    abstract: { enabled: false, text: '', keywords: '' },
    sections: createDefaultSections(template),
    references: [],
    annexes: [],
    goal: { type: 'none', value: 0 },
    includeLists: false,
    font: 'sans',
    updatedAt: Date.now(),
  };
}

export function duplicateDocument(source: AbntDocument): AbntDocument {
  const clone = JSON.parse(JSON.stringify(source)) as AbntDocument;
  const baseTitle = clone.cover.title.trim();
  clone.id = createId('doc');
  clone.cover.title = baseTitle ? `${baseTitle} (Cópia)` : 'Cópia do Trabalho';
  clone.updatedAt = Date.now();
  return clone;
}

function hydrateDocument(
  stored: Partial<AbntDocument>,
  profile: SavedProfile,
): AbntDocument {
  const template: WorkTemplate =
    stored.cover?.template === 'trabalho' ||
    stored.cover?.template === 'resenha' ||
    stored.cover?.template === 'relatorio'
      ? stored.cover.template
      : 'relatorio';

  const institution = stored.cover?.institution || profile.institution;
  const course = stored.cover?.course || profile.course;
  const fallbackAuthor = stored.cover?.author || profile.author;
  const authors =
    Array.isArray(stored.cover?.authors) && stored.cover.authors.length > 0
      ? stored.cover.authors
      : [fallbackAuthor || ''];

  return {
    id: stored.id || createId('doc'),
    cover: {
      template,
      institution,
      course,
      title: stored.cover?.title ?? '',
      subtitle: stored.cover?.subtitle ?? '',
      author: authors[0] ?? fallbackAuthor,
      authors,
      city: stored.cover?.city || profile.city,
      year: stored.cover?.year || String(new Date().getFullYear()),
      workNature:
        stored.cover?.workNature ??
        getDefaultWorkNature(template, course, institution),
    },
    abstract: {
      enabled: Boolean(stored.abstract?.enabled),
      text: stored.abstract?.text ?? '',
      keywords: stored.abstract?.keywords ?? '',
    },
    sections:
      Array.isArray(stored.sections) && stored.sections.length > 0
        ? stored.sections
        : createDefaultSections(template),
    references: Array.isArray(stored.references) ? stored.references : [],
    annexes: Array.isArray(stored.annexes) ? stored.annexes : [],
    goal: stored.goal ?? { type: 'none', value: 0 },
    includeLists: Boolean(stored.includeLists),
    font: stored.font === 'serif' ? 'serif' : 'sans',
    updatedAt: stored.updatedAt ?? Date.now(),
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Erro ao abrir IndexedDB'));
  });
}

export async function saveWorkspace(workspace: WorkspaceState): Promise<void> {
  const activeDoc =
    workspace.documents.find((d) => d.id === workspace.activeId) ??
    workspace.documents[0];

  if (activeDoc) {
    saveProfile({
      institution: activeDoc.cover.institution,
      course: activeDoc.cover.course,
      author: activeDoc.cover.author,
      authors: activeDoc.cover.authors,
      city: activeDoc.cover.city,
    });
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(workspace, IDB_WORKSPACE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      localStorage.setItem(WORKSPACE_FALLBACK_KEY, JSON.stringify(workspace));
    } catch {
      // Quota excedida
    }
  }
}

export async function loadWorkspace(): Promise<WorkspaceState> {
  const profile = loadSavedProfile();

  try {
    const db = await openDatabase();
    const storedWorkspace = await new Promise<WorkspaceState | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(IDB_WORKSPACE_KEY);
        req.onsuccess = () =>
          resolve(req.result as WorkspaceState | undefined);
        req.onerror = () => reject(req.error);
      },
    );

    if (
      storedWorkspace &&
      Array.isArray(storedWorkspace.documents) &&
      storedWorkspace.documents.length > 0
    ) {
      db.close();
      const docs = storedWorkspace.documents.map((d) =>
        hydrateDocument(d, profile),
      );
      const activeId = docs.some((d) => d.id === storedWorkspace.activeId)
        ? storedWorkspace.activeId
        : docs[0].id;
      return { activeId, documents: docs };
    }

    // Migração de documento único legado, se existir
    const legacyDoc = await new Promise<Partial<AbntDocument> | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(IDB_LEGACY_KEY);
        req.onsuccess = () =>
          resolve(req.result as Partial<AbntDocument> | undefined);
        req.onerror = () => reject(req.error);
      },
    );
    db.close();

    if (legacyDoc && legacyDoc.cover) {
      const migrated = hydrateDocument(legacyDoc, profile);
      return { activeId: migrated.id, documents: [migrated] };
    }
  } catch {
    // Tentar localStorage
  }

  try {
    const rawWorkspace = localStorage.getItem(WORKSPACE_FALLBACK_KEY);
    if (rawWorkspace) {
      const parsed = JSON.parse(rawWorkspace) as WorkspaceState;
      if (parsed && Array.isArray(parsed.documents) && parsed.documents.length > 0) {
        const docs = parsed.documents.map((d) => hydrateDocument(d, profile));
        const activeId = docs.some((d) => d.id === parsed.activeId)
          ? parsed.activeId
          : docs[0].id;
        return { activeId, documents: docs };
      }
    }

    const rawLegacy = localStorage.getItem(LEGACY_DOC_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy) as Partial<AbntDocument>;
      if (parsed && parsed.cover) {
        const migrated = hydrateDocument(parsed, profile);
        return { activeId: migrated.id, documents: [migrated] };
      }
    }
  } catch {
    // Ignorar JSON inválido
  }

  const initialDoc = createDefaultDocument(profile);
  return { activeId: initialDoc.id, documents: [initialDoc] };
}

/* ==================== REFERÊNCIAS FAVORITAS ==================== */

export function loadFavoriteReferences(): ReferenceItem[] {
  try {
    const raw = localStorage.getItem(FAVORITE_REFS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ReferenceItem[]) : [];
  } catch {
    return [];
  }
}

export function saveFavoriteReference(ref: ReferenceItem): ReferenceItem[] {
  const current = loadFavoriteReferences();
  const exists = current.some(
    (item) =>
      item.author.trim().toLowerCase() === ref.author.trim().toLowerCase() &&
      item.title.trim().toLowerCase() === ref.title.trim().toLowerCase(),
  );
  if (exists) return current;
  const next = [{ ...ref, id: createId('fav') }, ...current];
  try {
    localStorage.setItem(FAVORITE_REFS_KEY, JSON.stringify(next));
  } catch {
    // Ignorar falha
  }
  return next;
}

export function removeFavoriteReference(id: string): ReferenceItem[] {
  const next = loadFavoriteReferences().filter((r) => r.id !== id);
  try {
    localStorage.setItem(FAVORITE_REFS_KEY, JSON.stringify(next));
  } catch {
    // Ignorar falha
  }
  return next;
}

export type ThemeChoice = 'cotton' | 'pastel' | 'lilac';
const THEME_KEY = 'formatta_theme_v1';

export function loadTheme(): ThemeChoice {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (val === 'pastel' || val === 'lilac' || val === 'cotton') return val;
    return 'cotton';
  } catch {
    return 'cotton';
  }
}

export function saveTheme(theme: ThemeChoice): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignorar
  }
}

/* ==================== ONBOARDING ==================== */

export function hasSeenOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === '1';
  } catch {
    return true;
  }
}

export function markOnboardingSeen(): void {
  try {
    localStorage.setItem(ONBOARDING_KEY, '1');
  } catch {
    // Ignorar
  }
}

/* ==================== BACKUP .FORMATTA ==================== */

export interface FormattaBackupPayload {
  app: 'Formatta';
  version: 1;
  exportedAt: number;
  workspace: WorkspaceState;
  favoriteReferences: ReferenceItem[];
}

export function buildBackupBlob(workspace: WorkspaceState): {
  blob: Blob;
  filename: string;
} {
  const payload: FormattaBackupPayload = {
    app: 'Formatta',
    version: 1,
    exportedAt: Date.now(),
    workspace,
    favoriteReferences: loadFavoriteReferences(),
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return {
    blob,
    filename: `Formatta_Backup_${day}-${month}.formatta`,
  };
}

export function parseBackupText(rawText: string): {
  documents: AbntDocument[];
  favoriteReferences: ReferenceItem[];
} {
  const parsed = JSON.parse(rawText) as Partial<FormattaBackupPayload>;
  if (
    !parsed ||
    parsed.app !== 'Formatta' ||
    !parsed.workspace ||
    !Array.isArray(parsed.workspace.documents)
  ) {
    throw new Error(
      'Arquivo inválido. Selecione um backup gerado pelo Formatta (.formatta).',
    );
  }
  const profile = loadSavedProfile();
  const documents = parsed.workspace.documents.map((doc) =>
    hydrateDocument(doc, profile),
  );
  const favoriteReferences = Array.isArray(parsed.favoriteReferences)
    ? parsed.favoriteReferences
    : [];
  return { documents, favoriteReferences };
}

