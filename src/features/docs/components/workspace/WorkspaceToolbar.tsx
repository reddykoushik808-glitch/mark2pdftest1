'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, CircleHelp, CloudOff, Copy, FilePlus2, Files, Loader2, Moon, PanelRight, Sun, Trash2, Upload } from 'lucide-react';
import type { PublishingView } from './PublishingDialogs';
import DocumentTitle from '../document_title';
import { useDocumentStore } from '../../store/document-store';
import type { ExportKind } from '../../types/document';

interface Props {
  onImportClick: () => void;
  onExport: (kind: ExportKind) => void;
  onToggleInspector: () => void;
  onPublishing: (view: PublishingView) => void;
}

export function WorkspaceToolbar({ onImportClick, onExport, onToggleInspector, onPublishing }: Props) {
  const doc = useDocumentStore(s => s.document);
  const documents = useDocumentStore(s => s.documents);
  const status = useDocumentStore(s => s.saveStatus);
  const theme = useDocumentStore(s => s.preferences.appTheme);
  const setName = useDocumentStore(s => s.setName);
  const setTheme = useDocumentStore(s => s.setAppTheme);
  const create = useDocumentStore(s => s.createNewDocument);
  const duplicate = useDocumentStore(s => s.duplicateCurrentDocument);
  const remove = useDocumentStore(s => s.deleteCurrentDocument);
  const select = useDocumentStore(s => s.selectDocument);
  const shortcuts = useDocumentStore(s => s.setShortcutsOpen);
  const [menu, setMenu] = useState<'docs' | 'export' | null>(null);
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setMenu(null); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape); };
  }, []);
  const run = (action: () => void) => { setMenu(null); action(); };
  return <header className="studio-header" ref={root}>
    <div className="header-identity">
      <span className="studio-mark" aria-hidden="true">M</span>
      <span className="brand-wordmark">MARK2PDF</span>
      <span className="header-divider"/>
      <div className="document-chip"><DocumentTitle key={doc.id + ':' + doc.name} title={doc.name} mutater={setName}/></div>
      <span className="save-pill" aria-live="polite">
        {status === 'saving' ? <Loader2 size={12} className="animate-spin"/> : status === 'error' ? <CloudOff size={12}/> : <Check size={12}/>}
        {status === 'saving' ? 'Saving' : status === 'error' ? 'Save failed' : 'Saved locally'}
      </span>
    </div>
    <div className="header-actions">
      <div className="relative">
        <button className="shell-button" aria-label="Local documents" aria-expanded={menu === 'docs'} onClick={() => setMenu(menu === 'docs' ? null : 'docs')}><Files size={16}/><span>Documents</span><ChevronDown size={13}/></button>
        {menu === 'docs' && <div className="header-menu header-menu-docs">
          <div className="header-menu-title">Local documents</div>
          <button onClick={() => run(() => void create())}><FilePlus2 size={15}/> New document</button>
          <button onClick={() => run(onImportClick)}><Upload size={15}/> Import Markdown</button>
          <button onClick={() => run(() => onPublishing('Templates'))}>Templates</button>
          <button onClick={() => run(() => onPublishing('History'))}>Version history</button>
          <button onClick={() => run(() => onPublishing('Backups'))}>Project backups</button>
          <button onClick={() => run(() => void duplicate())}><Copy size={15}/> Duplicate current</button>
          <button className="danger" onClick={() => run(() => { if (window.confirm('Delete the current local document?')) void remove(); })}><Trash2 size={15}/> Delete current</button>
          <ul className="doc-list">{documents.map(item => <li key={item.id}><button aria-current={item.id === doc.id ? 'true' : undefined} onClick={() => run(() => void select(item.id))}>{item.name}</button></li>)}</ul>
        </div>}
      </div>
      <button className="shell-icon" title="Toggle light or dark theme" aria-label="Toggle application theme" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon size={16}/> : <Sun size={16}/>}</button>
      <button className="shell-icon" title="Keyboard shortcuts" aria-label="Keyboard shortcuts" onClick={() => shortcuts(true)}><CircleHelp size={16}/></button>
      <button className="shell-icon" title="Toggle design inspector" aria-label="Toggle design inspector" onClick={onToggleInspector}><PanelRight size={16}/></button>
      <div className="relative">
        <div className="export-split">
          <button onClick={() => run(() => onExport('pdf'))}>Export PDF</button>
          <button aria-label="More export formats" aria-expanded={menu === 'export'} onClick={() => setMenu(menu === 'export' ? null : 'export')}><ChevronDown size={15}/></button>
        </div>
        {menu === 'export' && <div className="header-menu">
          <button onClick={() => run(() => onExport('pdf'))}>Export PDF</button>
          <button onClick={() => run(() => onExport('docx'))}>Export Word (.docx)</button>
          <button onClick={() => run(() => onExport('md'))}>Download Markdown (.md)</button>
          <button onClick={() => run(() => onPublishing('Batch export'))}>Batch export</button>
        </div>}
      </div>
    </div>
  </header>;
}
