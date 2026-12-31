'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, FilePlus2, FolderOpen, History, Package, Search, X } from 'lucide-react';
import { z } from 'zod';
import { useDocumentStore } from '../../store/document-store';
import { addSnapshot, createDocument, getDocument, importProject, listVersions, type DocumentVersion } from '../../storage/database';
import { documentRecordSchema, localImagesSchema, type DocumentRecord } from '../../types/document';
import { download } from '../../export/docx';
import { toSafeFilename } from '../../utils/markdown';
import { fillTemplate, templateFields } from '../../utils/publishing';
import { templates, type Template } from '../../utils/templates';

export type PublishingView = 'Templates' | 'History' | 'Backups' | 'Batch export';

const backupSchema = z.object({
  format: z.literal('mark2pdf-project'),
  version: z.literal(1),
  document: documentRecordSchema,
  versions: z.array(z.object({ savedAt: z.number(), snapshot: documentRecordSchema })),
});

const templateKey = 'mark2pdf-templates';
const templateSchema = z.array(z.object({ name: z.string(), category: z.literal('Saved'), source: z.string(), images: localImagesSchema.optional() }));

function readSavedTemplates(): Template[] {
  try {
    return templateSchema.parse(JSON.parse(localStorage.getItem(templateKey) ?? '[]'));
  } catch {
    return [];
  }
}

function Templates({ onCreated }: { onCreated: () => void }) {
  const [saved, setSaved] = useState(readSavedTemplates);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [selected, setSelected] = useState(templates[0]);
  const [values, setValues] = useState<Record<string, string>>({});
  const doc = useDocumentStore(s => s.document);
  const importMarkdown = useDocumentStore(s => s.importMarkdown);
  const notify = useDocumentStore(s => s.notify);
  const visible = [...templates, ...saved].filter(item =>
    (category === 'All' || item.category === category) && item.name.toLowerCase().includes(query.trim().toLowerCase()));
  function saveCurrent() {
    const name = doc.name.replace(/\.(md|markdown)$/i, '');
    const next: Template[] = [...saved.filter(template => template.name !== name), { name, category: 'Saved', source: doc.content, images: doc.images }];
    try {
      localStorage.setItem(templateKey, JSON.stringify(next.filter(item => item.category === 'Saved')));
      setSaved(next);
      setCategory('Saved');
      setQuery('');
      setSelected(next[next.length - 1]);
      setValues({});
      notify('Template saved.');
    } catch {
      notify('Could not save the template locally.');
    }
  }
  return <div className="publishing-stack">
    <label className="publishing-search"><Search size={16}/><input aria-label="Find a template" placeholder="Find a template" value={query} onChange={event => setQuery(event.target.value)}/></label>
    <div className="publishing-filters">{['All', 'Work', 'Reports', 'Saved'].map(item =>
      <button key={item} aria-pressed={item === category} onClick={() => setCategory(item)}>{item}</button>)}</div>
    <div className="template-grid">
      {visible.map(item => <button key={item.category + item.name} className="template-card" aria-pressed={selected === item} onClick={() => { setSelected(item); setValues({}); }}>
        <span className="template-paper" aria-hidden="true">
          {item.source && <><strong>{item.name}</strong><i/><i/><i/><span className="mini-table"/></>}
        </span>
        <span>{item.name}</span>
        {selected === item && <Check className="template-selected" size={16}/>}
      </button>)}
    </div>
    {visible.length === 0 && <p>No templates match.</p>}
    <div className="publishing-field-grid">{templateFields(selected.source).map(field =>
      <label key={field}>{field}<input value={values[field] ?? ''} onChange={event => setValues({ ...values, [field]: event.target.value })}/></label>)}</div>
    <div className="publishing-actions">
      <button onClick={saveCurrent}>Save current as template</button>
      <button className="publishing-primary" onClick={() => void importMarkdown(values['Project title'] || selected.name, fillTemplate(selected.source, values), selected.images).then(onCreated)}><FilePlus2 size={16}/> Create document</button>
    </div>
  </div>;
}

function HistoryPanel() {
  const doc = useDocumentStore(s => s.document);
  const restore = useDocumentStore(s => s.restoreVersion);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let current = true;
    void listVersions(doc.id).then(items => { if (current) setVersions(items); }).catch(() => { if (current) setMessage('Version history is unavailable.'); });
    return () => { current = false; };
  }, [doc.id]);

  async function snapshot(version?: DocumentVersion) {
    try {
      await addSnapshot(doc);
      if (version) restore(version.snapshot);
      setVersions(await listVersions(doc.id));
      setMessage(version ? 'Version restored. Your previous draft was saved.' : 'Version saved.');
    } catch {
      setMessage('Could not save the version.');
    }
  }

  return <div className="publishing-stack">
    <button className="publishing-primary" onClick={() => void snapshot()}><History size={16}/> Save a version</button>
    {message && <p role="status">{message}</p>}
    {versions.length === 0 && <p>Saved versions will appear here.</p>}
    <ul className="publishing-list">{versions.map(version => <li key={version.id}>
      <span><strong>{new Date(version.savedAt).toLocaleString()}</strong><small>{version.snapshot.content.trim().slice(0, 90) || 'Blank document'}</small></span>
      <button onClick={() => void snapshot(version)}>Restore</button>
    </li>)}</ul>
  </div>;
}

function Backups() {
  const doc = useDocumentStore(s => s.document);
  const open = useDocumentStore(s => s.openProject);
  const [message, setMessage] = useState('');
  async function exportBackup() {
    try {
      const versions = await listVersions(doc.id);
      const data = { format: 'mark2pdf-project', version: 1, document: doc, versions };
      download(new Blob([JSON.stringify(data)], { type: 'application/json' }), toSafeFilename(doc.name, 'mark2pdf.json'));
      setMessage('Project backup downloaded.');
    } catch {
      setMessage('Could not export the project backup.');
    }
  }
  async function restoreBackup(file: File) {
    try {
      const data = backupSchema.parse(JSON.parse(await file.text()));
      const project = await importProject(data.document, data.versions.map(version => ({ ...version, id: '', documentId: '' })));
      await open(project);
      setMessage('Backup opened as a new document.');
    } catch {
      setMessage('Could not open this MARK2PDF project backup.');
    }
  }
  return <div className="publishing-stack">
    <p>Back up this document with its images, design settings, and saved versions.</p>
    <button className="publishing-primary" onClick={() => void exportBackup()}><Package size={16}/> Download project backup</button>
    <label className="publishing-file"><FolderOpen size={16}/> Open project backup<input type="file" accept=".json" onChange={event => {
      const file = event.target.files?.[0];
      if (file) void restoreBackup(file);
      event.target.value = '';
    }}/></label>
    {message && <p role="status">{message}</p>}
  </div>;
}

function BatchExport({ onBatch }: { onBatch: (docs: DocumentRecord[]) => Promise<void> }) {
  const docs = useDocumentStore(s => s.documents);
  const current = useDocumentStore(s => s.document);
  const [selected, setSelected] = useState<string[]>([current.id]);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function run() {
    setBusy(true);
    setMessage('Preparing documents…');
    try {
      const sources = [
        ...selected.map(id => ({ name: docs.find(doc => doc.id === id)?.name ?? current.name, read: async () => {
          const document = id === current.id ? current : await getDocument(id);
          if (!document) throw new Error('Document unavailable');
          return document;
        } })),
        ...files.map(file => ({ name: file.webkitRelativePath || file.name, read: async () => createDocument({ name: file.name, content: await file.text() }) })),
      ];
      const output: DocumentRecord[] = [];
      const failed: string[] = [];
      for (const [index, source] of sources.entries()) {
        setMessage(`Preparing ${index + 1} of ${sources.length} · ${source.name}`);
        try {
          output.push(await source.read());
        } catch {
          failed.push(source.name);
        }
      }
      if (output.length) await onBatch(output);
      setMessage(failed.length ? `Could not prepare: ${failed.join(', ')}.` : 'Print job opened. Choose Save as PDF to save the batch.');
    } catch {
      setMessage('Could not open batch printing.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="publishing-stack">
    <p>Print the selected documents together as one PDF using the current document’s style and page settings.</p>
    <ul className="publishing-list">{docs.map(doc => <li key={doc.id}><label><input type="checkbox" checked={selected.includes(doc.id)} onChange={event => setSelected(event.target.checked ? [...selected, doc.id] : selected.filter(id => id !== doc.id))}/> {doc.name}</label></li>)}</ul>
    <label className="publishing-file"><FolderOpen size={16}/> Add a Markdown folder
      <input type="file" multiple ref={input => { input?.setAttribute('webkitdirectory', ''); }} onChange={event => {
        setFiles(Array.from(event.target.files ?? []).filter(file => /\.(md|markdown)$/i.test(file.name)));
      }}/></label>
    {files.length > 0 && <p>{files.length} Markdown files selected</p>}
    <button className="publishing-primary" disabled={busy || (!selected.length && !files.length)} onClick={() => void run()}>Print batch</button>
    {message && <p role="status">{message}</p>}
  </div>;
}

export function PublishingDialogs({ view, onClose, onBatch }: {
  view: PublishingView;
  onClose: () => void;
  onBatch: (docs: DocumentRecord[]) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  return <dialog className="publishing-dialog" ref={dialog} onClose={onClose} aria-labelledby="publishing-title">
    <header><h2 id="publishing-title">{view}</h2><button aria-label="Close" onClick={() => dialog.current?.close()}><X size={18}/></button></header>
    {view === 'Templates' && <Templates onCreated={() => dialog.current?.close()}/>}
    {view === 'History' && <HistoryPanel/>}
    {view === 'Backups' && <Backups/>}
    {view === 'Batch export' && <BatchExport onBatch={onBatch}/>}
  </dialog>;
}
