"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { FileCode2, FileText, FolderOpen, ImagePlus, LayoutTemplate, ListTree, Palette, X } from "lucide-react";
import { flushSync } from 'react-dom';
import { PublishingDialogs, type PublishingView } from './PublishingDialogs';
import { makeId } from '../../storage/database';
import { inspectDocument, parseMarkdownAst, readLocalImage, type Finding } from '../../utils/publishing';
import { useDocumentStore } from "../../store/document-store";
import { DocThemeProvider, useDocTheme } from "../../themes/theme-provider";
import { EditorToolbar, EditorStats } from "../editor/EditorToolbar";
import { MarkdownEditor } from "../editor/MarkdownEditor";
import { DocumentPreview } from "../preview/DocumentPreview";
import { DesignInspector } from "../inspector/DesignInspector";
import { WorkspaceToolbar } from "./WorkspaceToolbar";
import { buildPageCss, exportPdf, PRINT_HINT } from "../../export/pdf";
import type { EditorCommands } from "../codemirror_editor";
import { PAGE_BREAK, resolvePrintLayout, type DocumentRecord, type ExportKind, type PanelTab } from "../../types/document";

const TAB_META: Record<PanelTab, { label: string; icon: typeof FileCode2 }> = {
  editor: { label: "Editor", icon: FileCode2 },
  preview: { label: "Preview", icon: FileText },
  design: { label: "Design", icon: Palette },
};

function WorkspaceInner() {
  const hydrate = useDocumentStore((s) => s.hydrate);
  const doc = useDocumentStore((s) => s.document);
  const preferences = useDocumentStore((s) => s.preferences);
  const notice = useDocumentStore((s) => s.notice);
  const notify = useDocumentStore((s) => s.notify);
  const inspectorDrawerOpen = useDocumentStore((s) => s.inspectorDrawerOpen);
  const shortcutsOpen = useDocumentStore((s) => s.shortcutsOpen);
  const setInspectorDrawerOpen = useDocumentStore(
    (s) => s.setInspectorDrawerOpen,
  );
  const setShortcutsOpen = useDocumentStore((s) => s.setShortcutsOpen);
  const setTabOrder = useDocumentStore((s) => s.setTabOrder);
  const setPanelSizes = useDocumentStore((s) => s.setPanelSizes);
  const setInspectorCollapsed = useDocumentStore(
    (s) => s.setInspectorCollapsed,
  );
  const setActiveMobileTab = useDocumentStore((s) => s.setActiveMobileTab);
  const importMarkdown = useDocumentStore((s) => s.importMarkdown);
  const saveNow = useDocumentStore((s) => s.saveNow);
  const setContent = useDocumentStore((s) => s.setContent);

  const { tokens, cssVariables, scopedCss } = useDocTheme();
  const layout = useMemo(() => resolvePrintLayout(doc.layout, tokens.pagePadding), [doc.layout, tokens.pagePadding]);
  const parsed = useMemo(() => parseMarkdownAst(doc.content), [doc.content]);
  const outline = useMemo(() => parsed.children.flatMap(node => node.type === 'heading' ? [{
    line: node.position?.start.line ?? 1,
    depth: node.depth,
    title: node.children.map(child => 'value' in child ? child.value : '').join('') || 'Heading',
  }] : []), [parsed]);
  const [visualFindings, setVisualFindings] = useState<Finding[]>([]);
  const findings = useMemo(() => [...inspectDocument(doc, tokens, parsed), ...visualFindings], [doc, tokens, parsed, visualFindings]);
  const [publishingView, setPublishingView] = useState<PublishingView | null>(null);
  const [navigation, setNavigation] = useState<'Files' | 'Outline'>('Outline');
  const [batch, setBatch] = useState<DocumentRecord[]>([]);
  const [zoom, setZoom] = useState(100);
  const batchRef = useRef<HTMLDivElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const documents = useDocumentStore(s => s.documents);
  const selectDocument = useDocumentStore(s => s.selectDocument);

  const commandsRef = useRef<EditorCommands | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [draggedTab, setDraggedTab] = useState<PanelTab | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [dragOverFile, setDragOverFile] = useState(false);
  // Start with the desktop layout for SSR/hydration parity, then adapt on mount.
  const [viewportWidth, setViewportWidth] = useState<number>(1280);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const isMobile = viewportWidth < 680;
  const isTablet = viewportWidth >= 680 && viewportWidth < 1024;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(null), 3600);
    return () => clearTimeout(timer);
  }, [notice, notify]);

  // Keep dynamic @page rules synchronized with document tokens for browser printing.
  useEffect(() => {
    const styleId = "make2pdf-live-page-rules";
    let style = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement("style");
      style.id = styleId;
      document.head.appendChild(style);
    }
    style.textContent = buildPageCss(doc.pageSize, tokens, layout);
  }, [doc.pageSize, layout, tokens]);

  const handleExport = useCallback(
    async (kind: ExportKind) => {
      try {
        if (kind === "pdf") {
          await waitForPrintAssets(document.querySelector('.ide-preview'));
          notify(PRINT_HINT);
          await exportPdf(doc.pageSize, tokens, layout);
          return;
        }
        if (kind === "md") {
          const { exportMarkdownFile } = await import("../../export/docx");
          exportMarkdownFile(doc.name, doc.content);
          return;
        }
        const { exportDocx } = await import("../../export/docx");
        await exportDocx(doc.content, doc.name, tokens, doc.pageSize, doc);
        notify("Word document exported.");
      } catch {
        notify("Export failed. Please try again.");
      }
    },
    [doc, layout, tokens, notify],
  );

  const goToLine = (line: number) => {
    setInspectorDrawerOpen(false);
    setActiveMobileTab('editor');
    requestAnimationFrame(() => commandsRef.current?.goToLine(line));
  };

  const insertMarkdown = (markdown: string) => {
    if (commandsRef.current) commandsRef.current.insert(markdown);
    else setContent(doc.content + markdown);
    setInspectorDrawerOpen(false);
    setActiveMobileTab('editor');
  };

  async function importImage(file: File) {
    const documentId = doc.id;
    try {
      const image = await readLocalImage(file);
      const store = useDocumentStore.getState();
      if (store.document.id !== documentId) {
        notify('Reopen the original document to insert this image.');
        return;
      }
      const path = `mark2pdf-images/${makeId()}`;
      store.addImage(path, image);
      const alt = file.name.replace(/\.[^.]+$/, '').replace(/[[\]\\]/g, ' ').replace(/[-_]/g, ' ');
      insertMarkdown(`\n\n![${alt}](${path})\n\n`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not insert the image.');
    }
  }

  async function printBatch(documents: DocumentRecord[]) {
    flushSync(() => setBatch(documents));
    try {
      await waitForPrintAssets(batchRef.current);
      await exportPdf(doc.pageSize, tokens, layout, true);
    } finally {
      setBatch([]);
    }
  }

  // Global keyboard shortcuts.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveNow();
      } else if (mod && e.key.toLowerCase() === "p") {
        e.preventDefault();
        void handleExport("pdf");
      } else if (mod && e.key.toLowerCase() === "f") {
        e.preventDefault();
        commandsRef.current?.find();
      } else if (mod && e.key.toLowerCase() === "z" && !inEditable) {
        e.preventDefault();
        if (e.shiftKey) commandsRef.current?.redo();
        else commandsRef.current?.undo();
      } else if (mod && e.key.toLowerCase() === "y" && !inEditable) {
        e.preventDefault();
        commandsRef.current?.redo();
      } else if (e.key === "Escape") {
        setInspectorDrawerOpen(false);
        setShortcutsOpen(false);
      }
    };
    const onUndo = () => commandsRef.current?.undo();
    const onRedo = () => commandsRef.current?.redo();
    const onFind = () => commandsRef.current?.find();
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("make2pdf:undo", onUndo);
    document.addEventListener("make2pdf:redo", onRedo);
    document.addEventListener("make2pdf:find", onFind);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("make2pdf:undo", onUndo);
      document.removeEventListener("make2pdf:redo", onRedo);
      document.removeEventListener("make2pdf:find", onFind);
    };
  }, [handleExport, saveNow, setInspectorDrawerOpen, setShortcutsOpen]);

  const importFile = useCallback(
    async (file?: File) => {
      if (!file) return;
      if (!/\.(md|markdown|txt)$/i.test(file.name)) {
        notify("Choose a .md or .markdown file.");
        return;
      }
      try {
        const text = await file.text();
        await importMarkdown(file.name, text);
      } catch {
        notify("Could not read this file.");
      }
    },
    [importMarkdown, notify],
  );

  const onDropFile = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOverFile(false);
    const file = e.dataTransfer.files[0];
    if (file?.type.startsWith('image/')) void importImage(file);
    else void importFile(file);
  };

  const onTabDrop = (target: PanelTab) => {
    if (!draggedTab || draggedTab === target) return;
    const next = preferences.tabOrder.filter((t) => t !== draggedTab);
    next.splice(next.indexOf(target), 0, draggedTab);
    setTabOrder(next);
    setDraggedTab(null);
  };

  const panelWidths = useMemo(() => {
    const inspector = Math.max(
      18,
      100 - preferences.editorWidth - preferences.previewWidth,
    );
    return {
      editor: preferences.editorWidth,
      preview: preferences.previewWidth,
      design: inspector,
    } satisfies Record<PanelTab, number>;
  }, [preferences.editorWidth, preferences.previewWidth]);

  // Desktop: three resizable panels. Tablet: editor + preview (design drawer).
  // Mobile: editor + preview stacked (never hidden), design drawer.
  const visibleTabs = isMobile
    ? preferences.tabOrder.filter((tab) => tab !== "design")
    : preferences.tabOrder.filter(
        (tab) =>
          (tab !== "design" || !preferences.inspectorCollapsed) &&
          !(isTablet && tab === "design"),
      );

  const visiblePanelWidth = visibleTabs.reduce(
    (total, tab) => total + panelWidths[tab],
    0,
  );
  const trackWidth = (tab: PanelTab) =>
    isTablet
      ? 100 / visibleTabs.length
      : (panelWidths[tab] / visiblePanelWidth) * 100;

  const gridColumns = isMobile
    ? "minmax(0, 1fr)"
    : visibleTabs
        .map(
          (tab) =>
              `calc((100% - ${visibleTabs.length - 1}px) * ${trackWidth(tab) / 100})`,
        )
        .join(" ");

  const startResize = (
    e: ReactPointerEvent<HTMLDivElement>,
    left: PanelTab,
    right: PanelTab,
  ) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset.left = left;
    e.currentTarget.dataset.right = right;
    e.currentTarget.dataset.startX = String(e.clientX);
    e.currentTarget.dataset.startEditor = String(preferences.editorWidth);
    e.currentTarget.dataset.startPreview = String(preferences.previewWidth);
  };

  const moveResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (!el.hasPointerCapture(e.pointerId) || !gridRef.current) return;
    const left = el.dataset.left as PanelTab;
    const right = el.dataset.right as PanelTab;
    const deltaPercent =
      ((e.clientX - Number(el.dataset.startX)) / gridRef.current.clientWidth) *
      100;
    let editor = Number(el.dataset.startEditor);
    let preview = Number(el.dataset.startPreview);
    const adjust = (tab: PanelTab, delta: number) => {
      if (tab === "editor") editor += delta;
      if (tab === "preview") preview += delta;
    };
    adjust(left, deltaPercent);
    adjust(right, -deltaPercent);
    const inspector = 100 - editor - preview;
    const MIN = 18;
    if (editor < MIN || preview < MIN || inspector < MIN) return;
    setPanelSizes(Math.round(editor * 10) / 10, Math.round(preview * 10) / 10);
  };

  const renderPanel = (tab: PanelTab) => {
    if (tab === "editor") {
      return (
        <section
          className="ide-panel ide-editor"
          aria-label="Markdown editor panel"
        >
          <EditorToolbar commandsRef={commandsRef} onImportClick={() => fileInputRef.current?.click()} />
          <div className="editor-view-bar"><span>Markdown</span><button onClick={() => imageInput.current?.click()}><ImagePlus size={15}/> Add image</button></div>
          <div className="ide-editor-body">
            <MarkdownEditor
              value={doc.content}
              onChange={setContent}
              commandsRef={commandsRef}
            />
          </div>
          <EditorStats />
        </section>
      );
    }
    if (tab === "preview") {
      return (
        <section
          className="ide-panel ide-preview"
          aria-label="Document preview panel"
        >
          <div className="preview-bar">
            <strong>Print preview</strong>
            <span className="preview-bar-meta">{doc.pageSize} · {pageCount} est.</span>
            <div className="preview-zoom" aria-label="Preview zoom">
              <button aria-label="Zoom out" disabled={zoom <= 60} onClick={() => setZoom(zoom - 10)}>−</button>
              <button aria-label="Reset zoom" onClick={() => setZoom(100)}>{zoom}%</button>
              <button aria-label="Zoom in" disabled={zoom >= 150} onClick={() => setZoom(zoom + 10)}>+</button>
            </div>
          </div>
          <div className="preview-scroll">
            <div className="preview-sheet" style={{ width: `${zoom}%` }}>
            <DocumentPreview
              content={doc.content}
              cssVariables={cssVariables}
              scopedCss={scopedCss}
              pageSize={doc.pageSize}
              onPageCountChange={setPageCount}
              onFindings={setVisualFindings}
              layout={layout}
              images={doc.images}
            />
            </div>
          </div>
        </section>
      );
    }
    return <DesignInspector findings={findings} onGoTo={goToLine} onInsertBreak={() => insertMarkdown(`\n\n${PAGE_BREAK}\n\n`)} />;
  };

  return (
    <div
      className="studio-shell"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragOverFile(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOverFile(false);
      }}
      onDrop={onDropFile}
      onPasteCapture={event => {
        const file = Array.from(event.clipboardData.files).find(item => item.type.startsWith('image/'));
        if (file) {
          event.preventDefault();
          event.stopPropagation();
          void importImage(file);
        }
      }}
    >
      <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/gif,image/bmp" hidden aria-label="Insert local image" onChange={event => {
        const file = event.target.files?.[0];
        if (file) void importImage(file);
        event.target.value = '';
      }}/>
      <input
        ref={fileInputRef}
        type="file"
        accept=".md,.markdown,.txt"
        hidden
        aria-label="Upload Markdown file"
        onChange={(e) => {
          void importFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <WorkspaceToolbar
        onImportClick={() => fileInputRef.current?.click()}
        onExport={(kind) => void handleExport(kind)}
        onPublishing={setPublishingView}
        onToggleInspector={() => {
          if (isTablet || isMobile) {
            setActiveMobileTab("design");
            setInspectorDrawerOpen(!inspectorDrawerOpen);
          } else if (preferences.inspectorCollapsed) {
            setInspectorCollapsed(false);
          } else {
            setInspectorCollapsed(true);
          }
        }}
      />

      <nav className="panel-tabs" role="tablist" aria-label="Workspace panels">
        {preferences.tabOrder.map((tab, index) => {
          const Icon = TAB_META[tab].icon;
          const active = preferences.activeMobileTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              draggable
              tabIndex={active ? 0 : -1}
              onDragStart={() => setDraggedTab(tab)}
              onDragEnd={() => setDraggedTab(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => onTabDrop(tab)}
              onClick={() => {

                if (tab !== "design") setActiveMobileTab(tab);
                if ((isTablet || isMobile) && tab === "design") {
                  setInspectorDrawerOpen(true);
                } else if (tab !== "design") {
                  setInspectorDrawerOpen(false);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                  e.preventDefault();
                  const dir = e.key === "ArrowRight" ? 1 : -1;
                  const next =
                    preferences.tabOrder[
                      (index + dir + preferences.tabOrder.length) %
                        preferences.tabOrder.length
                    ];
                  if (next === "design") setInspectorDrawerOpen(true);
                  else {
                    setActiveMobileTab(next);
                    setInspectorDrawerOpen(false);
                  }
                  (
                    e.currentTarget.parentElement?.children[
                      preferences.tabOrder.indexOf(next)
                    ] as HTMLElement | undefined
                  )?.focus();
                }
              }}
              className={`panel-tab ${active ? "panel-tab-active" : ""} ${draggedTab === tab ? "is-dragging" : ""}`}
              title={`${TAB_META[tab].label} — drag to reorder`}
            >
              <Icon size={14} />
              <span>{TAB_META[tab].label}</span>
            </button>
          );
        })}
        <div className="ml-auto flex items-center gap-2 pr-2 text-[11px] opacity-60">
          {preferences.inspectorCollapsed && (
            <button
              type="button"
              className="underline"
              onClick={() => setInspectorCollapsed(false)}
            >
              Restore inspector
            </button>
          )}
        </div>
      </nav>

      <div className="workspace-body">
      <aside className="studio-navigation" aria-label="Document navigation">
        <div className="navigation-actions">
          <button aria-pressed={navigation === 'Files'} onClick={() => setNavigation('Files')}><FolderOpen size={17}/> Files</button>
          <button aria-pressed={navigation === 'Outline'} onClick={() => setNavigation('Outline')}><ListTree size={17}/> Outline</button>
          <button onClick={() => setPublishingView('Templates')}><LayoutTemplate size={17}/> Templates</button>
        </div>
        {navigation === 'Outline' ? <div className="navigation-list">
          <h2>Document outline</h2>
          {outline.map(heading => <button key={heading.line} style={{ paddingLeft: 8 + Math.min(heading.depth - 1, 3) * 8 }} onClick={() => goToLine(heading.line)}>{heading.title}</button>)}
          {!outline.length && <p>No headings yet</p>}
        </div> : <div className="navigation-list">
          <h2>Local documents</h2>
          {documents.map(item => <button key={item.id} aria-current={item.id === doc.id ? 'true' : undefined} onClick={() => void selectDocument(item.id)}>{item.name}</button>)}
        </div>}
      </aside>
      <div
        className="workspace-grid"
        ref={gridRef}
        style={{ gridTemplateColumns: gridColumns }}
      >
        {visibleTabs.map((tab, index) => (
          <div className="workspace-slot" key={tab}>
            <div
              className={`workspace-panel-mobile-toggle ${
                preferences.activeMobileTab === tab ? "is-active" : ""
              }`}
            >
              {renderPanel(tab)}
            </div>
            {!isMobile && !isTablet && index < visibleTabs.length - 1 && (
              <div
                className="resize-handle"
                role="separator"
                tabIndex={0}
                aria-orientation="vertical"
                aria-label={`Resize ${TAB_META[tab].label} and ${TAB_META[visibleTabs[index + 1]].label} panels`}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                  e.preventDefault();
                  const delta = e.key === "ArrowRight" ? 1 : -1;
                  const left = tab, right = visibleTabs[index + 1];
                  const editor = preferences.editorWidth + (left === "editor" ? delta : right === "editor" ? -delta : 0);
                  const preview = preferences.previewWidth + (left === "preview" ? delta : right === "preview" ? -delta : 0);
                  if (editor >= 18 && preview >= 18 && 100 - editor - preview >= 18) setPanelSizes(editor, preview);
                }}
                onPointerDown={(e) =>
                  startResize(e, tab, visibleTabs[index + 1])
                }
                onPointerMove={moveResize}
              >
                <span />
              </div>
            )}
          </div>
        ))}
      </div>

      </div>
      {publishingView && <PublishingDialogs view={publishingView} onClose={() => setPublishingView(null)} onBatch={printBatch}/>}
      {batch.length > 0 && <div className="batch-print" ref={batchRef} aria-hidden="true">{batch.map((item, index) =>
        <section className="batch-paper" key={index}>
          <DocumentPreview content={item.content} cssVariables={cssVariables} images={item.images} pageSize={doc.pageSize} scopedCss={scopedCss} layout={layout}/>
        </section>)}</div>}

      {inspectorDrawerOpen && (
        <div
          className="inspector-overlay"
          onMouseDown={() => setInspectorDrawerOpen(false)}
        >
          <div
            className="inspector-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Design inspector"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end px-2 pt-2">
              <button
                type="button"
                aria-label="Close design inspector"
                onClick={() => setInspectorDrawerOpen(false)}
                className="inspector-icon-btn"
              >
                <X size={16} />
              </button>
            </div>
            <DesignInspector findings={findings} onGoTo={goToLine} onInsertBreak={() => insertMarkdown(`\n\n${PAGE_BREAK}\n\n`)} />
          </div>
        </div>
      )}

      {shortcutsOpen && (
        <div
          className="inspector-overlay items-center justify-center"
          onMouseDown={() => setShortcutsOpen(false)}
        >
          <div
            className="shortcuts-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard shortcuts"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Keyboard shortcuts</h2>
              <button
                type="button"
                aria-label="Close shortcuts"
                onClick={() => setShortcutsOpen(false)}
                className="inspector-icon-btn"
              >
                <X size={16} />
              </button>
            </div>
            <dl className="shortcuts-list">
              {[
                ["Save locally", "Ctrl / Cmd + S"],
                ["Undo", "Ctrl / Cmd + Z"],
                ["Redo", "Ctrl / Cmd + Shift + Z"],
                ["Find in document", "Ctrl / Cmd + F"],
                ["Print / Export PDF", "Ctrl / Cmd + P"],
              ].map(([label, keys]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    <kbd>{keys}</kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}

      {dragOverFile && (
        <div className="drop-overlay">
          <div className="drop-card">
            <FileText size={28} />
            <p className="text-sm font-medium">
              Drop Markdown or an image
            </p>
            <p className="text-xs opacity-70">
              .md, .markdown, PNG, JPEG, GIF, BMP
            </p>
          </div>
        </div>
      )}

      {notice && (
        <div className="studio-toast" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}

async function waitForPrintAssets(container: Element | null) {
  const assets = Array.from(container?.querySelectorAll('img') ?? []).map(image => image.decode().catch(() => undefined));
  const ready = Promise.allSettled([...assets, document.fonts.ready]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([ready, new Promise(resolve => { timer = setTimeout(resolve, 4000); })]);
  if (timer) clearTimeout(timer);
}

export function DocsWorkspace() {
  return (
    <DocThemeProvider>
      <WorkspaceInner />
    </DocThemeProvider>
  );
}
