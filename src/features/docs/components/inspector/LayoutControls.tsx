'use client';

import { useState } from 'react';
import { useDocumentStore } from '../../store/document-store';
import { PAGE_WIDTH_MM, resolveTokens } from '../../themes/tokens';
import { marginSides, PAGE_SIZES, resolvePrintLayout, type Margins } from '../../types/document';

const marginPresets = [['Narrow', 12], ['Standard', 18], ['Wide', 25]] as const;

export function LayoutControls({ onInsertBreak }: { onInsertBreak: () => void }) {
  const doc = useDocumentStore(s => s.document);
  const setPageSize = useDocumentStore(s => s.setPageSize);
  const setLayout = useDocumentStore(s => s.setLayout);
  const [linked, setLinked] = useState(true);
  const [units, setUnits] = useState<'mm' | 'in'>('mm');
  const layout = resolvePrintLayout(doc.layout, resolveTokens(doc.themeId, doc.overrides).pagePadding);
  const width = PAGE_WIDTH_MM[doc.pageSize];
  const height = doc.pageSize === 'A4' ? 297 : 279.4;
  const uniform = (size: number): Margins => ({ top: size, bottom: size, left: size, right: size });
  const scale = units === 'mm' ? 1 : 25.4;

  return <div className="publishing-stack">
    <label className="publishing-label">Paper size
      <select value={doc.pageSize} onChange={event => setPageSize(event.target.value as typeof doc.pageSize)}>
        {PAGE_SIZES.map(size => <option key={size}>{size}</option>)}
      </select>
    </label>
    <div className="publishing-filters" aria-label="Margin presets">{marginPresets.map(([label, value]) =>
      <button key={label} aria-pressed={marginSides.every(side => layout.margins[side] === value)} onClick={() => setLayout({ margins: uniform(value) })}>{label}</button>)}</div>
    <div className="margin-preview" aria-hidden="true">
      <div className="margin-paper" style={{ aspectRatio: width / height }}>
        <div className="margin-guides" style={{
          top: `${100 * layout.margins.top / height}%`, bottom: `${100 * layout.margins.bottom / height}%`,
          left: `${100 * layout.margins.left / width}%`, right: `${100 * layout.margins.right / width}%`,
        }}><i/><i/><i/><i/><span className="mini-table"/></div>
      </div>
    </div>
    <div className="publishing-field-grid">
      {(['top', 'bottom', 'left', 'right'] as const).map(side => <label className="margin-field" key={side}>
        {side[0].toUpperCase() + side.slice(1)}
        <input type="number" min={0} max={50 / scale} step={units === 'mm' ? 0.1 : 0.01}
          value={Number((layout.margins[side] / scale).toFixed(2))}
          onChange={event => {
            if (!Number.isFinite(event.target.valueAsNumber)) return;
            const mm = Math.max(0, Math.min(50, Number((event.target.valueAsNumber * scale).toFixed(2))));
            setLayout({ margins: linked ? uniform(mm) : { ...layout.margins, [side]: mm } });
          }}/>
      </label>)}
    </div>
    <div className="margin-options">
      <label><input type="checkbox" checked={linked} onChange={event => setLinked(event.target.checked)}/> Link margins</label>
      <select aria-label="Margin units" value={units} onChange={event => setUnits(event.target.value === 'in' ? 'in' : 'mm')}>
        <option value="mm">mm</option><option value="in">in</option>
      </select>
    </div>
    <div className="publishing-toggles">
      {([['pageNumbers', 'Page numbers'], ['showPageBreaks', 'Show page guides'], ['repeatTableHeaders', 'Repeat table headers']] as const).map(([key, label]) =>
        <label key={key}>{label}<input type="checkbox" role="switch" checked={layout[key]} onChange={event => setLayout({ [key]: event.target.checked })}/></label>)}
    </div>
    <button className="publishing-secondary" onClick={onInsertBreak}>Insert page break</button>
  </div>;
}
