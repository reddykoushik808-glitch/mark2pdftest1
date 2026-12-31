import { create } from 'zustand';
import {
  createDocument,
  deleteDocument,
  duplicateDocument,
  ensureInitialDocument,
  getDocument,
  listDocuments,
  putDocument,
  putPreferences,
} from '../storage/database';
import {
  DEFAULT_PREFERENCES,
  extractDocumentName,
} from '../utils/markdown';
import type {
  LocalImage,
  PrintLayout,
  DocumentMeta,
  DocumentRecord,
  InspectorSection,
  PageSize,
  PanelTab,
  SaveStatus,
  ThemeId,
  TokenOverrides,
  WorkspacePreferences,
} from '../types/document';
import type { DocumentTokens } from '../types/document';

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let prefsTimer: ReturnType<typeof setTimeout> | null = null;

interface DocumentStore {
  hydrated: boolean;
  document: DocumentRecord;
  documents: DocumentMeta[];
  saveStatus: SaveStatus;
  preferences: WorkspacePreferences;
  notice: string | null;
  inspectorDrawerOpen: boolean;
  shortcutsOpen: boolean;

  hydrate: () => Promise<void>;
  notify: (message: string | null) => void;

  setContent: (content: string) => void;
  setLayout: (layout: Partial<PrintLayout>) => void;
  addImage: (path: string, image: LocalImage) => void;
  openProject: (doc: DocumentRecord) => Promise<void>;
  restoreVersion: (snapshot: DocumentRecord) => void;
  applyPreset: (themeId: ThemeId, overrides: TokenOverrides) => void;
  setName: (name: string) => void;
  setTheme: (themeId: ThemeId) => void;
  setTokenOverride: <K extends keyof DocumentTokens>(
    key: K,
    value: DocumentTokens[K]
  ) => void;
  resetToken: (key: keyof DocumentTokens) => void;
  resetTokenOverrides: () => void;
  setCustomCss: (css: string) => void;
  setPageSize: (size: PageSize) => void;

  createNewDocument: () => Promise<void>;
  selectDocument: (id: string) => Promise<void>;
  renameDocument: (id: string, name: string) => Promise<void>;
  deleteCurrentDocument: () => Promise<void>;
  duplicateCurrentDocument: () => Promise<void>;
  importMarkdown: (name: string, content: string, images?: DocumentRecord['images']) => Promise<void>;
  saveNow: () => Promise<void>;

  setAppTheme: (appTheme: WorkspacePreferences['appTheme']) => void;
  setTabOrder: (order: PanelTab[]) => void;
  setPanelSizes: (editorWidth: number, previewWidth: number) => void;
  setInspectorCollapsed: (collapsed: boolean) => void;
  setActiveMobileTab: (tab: PanelTab) => void;
  setActiveSection: (section: InspectorSection) => void;
  resetLayout: () => void;
  setInspectorDrawerOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
}

const initialDocument = createDocument({
  name: 'README.md',
  themeId: 'modern',
});

export const useDocumentStore = create<DocumentStore>((set, get) => {
  const persistDocument = async () => {
    try {
      const snapshot = get().document;
      await putDocument(snapshot);
      const documents = await listDocuments();
      set(state => state.document === snapshot ? { saveStatus: 'saved', documents } : { documents });
    } catch {
      set({ saveStatus: 'error' });
      get().notify('Local save failed. Export your document to keep a copy.');
    }
  };

  const flushDocumentSave = async () => {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    saveTimer = null;
    await persistDocument();
  };

  const scheduleDocumentSave = () => {
    if (!get().hydrated) return;
    set({ saveStatus: 'saving' });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      void persistDocument();
    }, 500);
  };

  const updateDocument = (updater: (doc: DocumentRecord) => DocumentRecord) => {
    const current = get().document;
    const next = { ...updater(current), updatedAt: Date.now() };
    set({ document: next });
    scheduleDocumentSave();
  };

  const schedulePrefsSave = () => {
    if (!get().hydrated) return;
    if (prefsTimer) clearTimeout(prefsTimer);
    prefsTimer = setTimeout(() => {
      prefsTimer = null;
      void putPreferences(get().preferences).catch(() => {
        get().notify('Could not save layout preferences.');
      });
    }, 200);
  };

  const updatePreferences = (
    updater: (prefs: WorkspacePreferences) => WorkspacePreferences
  ) => {
    set({ preferences: updater(get().preferences) });
    schedulePrefsSave();
  };

  return {
    hydrated: false,
    document: initialDocument,
    documents: [],
    saveStatus: 'saved',
    preferences: { ...DEFAULT_PREFERENCES },
    notice: null,
    inspectorDrawerOpen: false,
    shortcutsOpen: false,

    hydrate: async () => {
      if (get().hydrated) return;
      try {
        const { document: doc, documents, preferences } =
          await ensureInitialDocument();
        set({ document: doc, documents, preferences, hydrated: true, saveStatus: 'saved' });
      } catch {
        // Editing must remain usable even when IndexedDB is unavailable.
        set({ hydrated: true, saveStatus: 'error' });
        get().notify('Local storage is unavailable. You can still edit and export.');
      }
    },

    notify: (message) => set({ notice: message }),

    setContent: (content) => {
      if (content === get().document.content) return;
      updateDocument((doc) => ({ ...doc, content }));
    },

    setLayout: (layout) =>
      updateDocument(doc => ({ ...doc, layout: { ...doc.layout, ...layout } })),

    addImage: (path, image) =>
      updateDocument(doc => ({ ...doc, images: { ...doc.images, [path]: image } })),

    openProject: async (doc) => {
      await flushDocumentSave();
      set({ document: doc, documents: await listDocuments(), saveStatus: 'saved' });
    },

    restoreVersion: snapshot => updateDocument(doc => ({
      ...snapshot, id: doc.id, createdAt: doc.createdAt,
    })),

    applyPreset: (themeId, overrides) =>
      updateDocument(doc => ({ ...doc, themeId, overrides })),

    setName: (name) => {
      const clean = name.trim() || 'Untitled.md';
      if (clean === get().document.name) return;
      updateDocument((doc) => ({ ...doc, name: clean }));
    },

    setTheme: (themeId) =>
      updateDocument((doc) => ({ ...doc, themeId })),

    setTokenOverride: (key, value) =>
      updateDocument((doc) => ({
        ...doc,
        overrides: { ...doc.overrides, [key]: value },
      })),

    resetToken: (key) =>
      updateDocument((doc) => {
        const overrides: TokenOverrides = { ...doc.overrides };
        delete overrides[key];
        return { ...doc, overrides };
      }),

    resetTokenOverrides: () =>
      updateDocument((doc) => ({ ...doc, overrides: {} })),

    setCustomCss: (css) =>
      updateDocument((doc) => ({ ...doc, customCss: css })),

    setPageSize: (pageSize) =>
      updateDocument((doc) => ({ ...doc, pageSize })),

    createNewDocument: async () => {
      try {
        await flushDocumentSave();
        const doc = createDocument({
          name: 'Untitled.md',
          content: '# Untitled Document\n\nStart writing Markdown here.\n',
          themeId: get().document.themeId,
          pageSize: get().document.pageSize,
        });
        await putDocument(doc);
        set({
          document: doc,
          documents: await listDocuments(),
          saveStatus: 'saved',
        });
        get().notify('New document created.');
      } catch {
        get().notify('Could not create a new document.');
      }
    },

    selectDocument: async (id) => {
      try {
        if (id === get().document.id) return;
        await flushDocumentSave();
        const doc = await getDocument(id);
        if (doc) set({ document: doc, saveStatus: 'saved' });
      } catch {
        get().notify('Could not open this document.');
      }
    },

    renameDocument: async (id, name) => {
      try {
        const doc = await getDocument(id);
        if (!doc) return;
        const next = {
          ...doc,
          name: name.trim() || 'Untitled.md',
          updatedAt: Date.now(),
        };
        await putDocument(next);
        if (get().document.id === id) set({ document: next });
        set({ documents: await listDocuments() });
      } catch {
        get().notify('Could not rename this document.');
      }
    },

    deleteCurrentDocument: async () => {
      try {
        await flushDocumentSave();
        const id = get().document.id;
        await deleteDocument(id);
        let docs = await listDocuments();
        if (docs.length === 0) {
          const fresh = createDocument({
            name: 'Untitled.md',
            content: '# Untitled Document\n\n',
          });
          await putDocument(fresh);
          docs = await listDocuments();
        }
        const next = await getDocument(docs[0].id);
        set({
          document: next ?? get().document,
          documents: docs,
          saveStatus: 'saved',
        });
        get().notify('Document deleted.');
      } catch {
        get().notify('Could not delete this document.');
      }
    },

    duplicateCurrentDocument: async () => {
      try {
        await persistDocument();
        const copy = await duplicateDocument(get().document.id);
        if (!copy) return;
        set({ document: copy, documents: await listDocuments(), saveStatus: 'saved' });
        get().notify('Document duplicated.');
      } catch {
        get().notify('Could not duplicate this document.');
      }
    },

    importMarkdown: async (name, content, images) => {
      await flushDocumentSave();
      const derived = name
        ? name.replace(/\.(md|markdown)$/i, '') + '.md'
        : extractDocumentName(content);
      try {
        const doc = createDocument({
          name: derived,
          content,
          themeId: get().document.themeId,
          pageSize: get().document.pageSize,
          overrides: {},
          customCss: '',
          images,
        });
        await putDocument(doc);
        set({
          document: doc,
          documents: await listDocuments(),
          saveStatus: 'saved',
        });
        get().notify(`Imported ${derived}`);
      } catch {
        // Still load content into the current editor if storage fails.
        updateDocument((doc) => ({
          ...doc,
          name: derived,
          content,
          images,
        }));
        get().notify('Imported file into the editor (local save unavailable).');
      }
    },

    saveNow: async () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      await persistDocument();
      get().notify('Saved locally.');
    },

    setAppTheme: (appTheme) =>
      updatePreferences((p) => ({ ...p, appTheme })),

    setTabOrder: (tabOrder) =>
      updatePreferences((p) => ({ ...p, tabOrder })),

    setPanelSizes: (editorWidth, previewWidth) =>
      updatePreferences((p) => ({ ...p, editorWidth, previewWidth })),

    setInspectorCollapsed: (inspectorCollapsed) =>
      updatePreferences((p) => ({ ...p, inspectorCollapsed })),

    setActiveMobileTab: (activeMobileTab) =>
      updatePreferences((p) => ({ ...p, activeMobileTab })),

    setActiveSection: (activeSection) =>
      updatePreferences((p) => ({ ...p, activeSection })),

    resetLayout: () =>
      updatePreferences(() => ({ ...DEFAULT_PREFERENCES })),

    setInspectorDrawerOpen: (inspectorDrawerOpen) =>
      set({ inspectorDrawerOpen }),

    setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
  };
});
