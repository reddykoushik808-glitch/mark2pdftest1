'use client';

import { useState } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { useDocumentStore } from '../../store/document-store';
import type { Finding } from '../../utils/publishing';
import { ThemeSelector } from './ThemeSelector';
import { ColorControls } from './ColorControls';
import { TypographyControls } from './TypographyControls';
import { LayoutControls } from './LayoutControls';
import { CustomCssEditor } from './CustomCssEditor';

export function DesignInspector({ findings, onGoTo, onInsertBreak }: {
  findings: Finding[];
  onGoTo: (line: number) => void;
  onInsertBreak: () => void;
}) {
  const [tab, setTab] = useState<'Design' | 'Checks'>('Design');
  const [design, setDesign] = useState<'Themes' | 'Margins'>('Themes');
  const reset = useDocumentStore(s => s.resetTokenOverrides);
  return <aside className="inspector" aria-label="Design inspector">
    <div className="inspector-head">
      <div className="inspector-tabs" role="group" aria-label="Inspector view">
        {(['Design', 'Checks'] as const).map(item =>
          <button key={item} aria-pressed={tab === item} onClick={() => setTab(item)}>{item}{item === 'Checks' && findings.length > 0 && <span className="check-count">{findings.length}</span>}</button>
        )}
      </div>
    </div>
    <div className="inspector-sections publishing-stack">
      {tab === 'Design' && <>
        <div className="publishing-filters" role="group" aria-label="Design settings">
          {(['Themes', 'Margins'] as const).map(item => <button key={item} aria-pressed={design === item} onClick={() => setDesign(item)}>{item}</button>)}
        </div>
        {design === 'Themes' ? <ThemeSelector/> : <LayoutControls onInsertBreak={onInsertBreak}/>}
        <details className="publishing-advanced">
          <summary>Advanced styling</summary>
          <TypographyControls/><ColorControls/><CustomCssEditor/>
          <button className="publishing-secondary" onClick={reset}>Reset style overrides</button>
        </details>
      </>}
      {tab === 'Checks' && <div className="publishing-stack">
        <h2>Export checks</h2>
        {findings.length === 0 && <p className="checks-clear"><CheckCircle2 size={16}/> No issues found</p>}
        <ul className="check-list">{findings.map(({ message, line }, index) => <li key={index}>
          {line ? <button onClick={() => onGoTo(line)}><span>{message}<small>Line {line}</small></span><ChevronRight size={16}/></button> : <span>{message}</span>}
        </li>)}</ul>
        <small>Layout checks use the live preview. Check the print dialog for final page breaks.</small>
      </div>}
    </div>
  </aside>;
}
