'use client';

import { useEffect, useRef, useState } from 'react';

interface Props {
  title?: string;
  mutater?: (value: string) => void | Promise<void>;
}

export default function DocumentTitle({ title = 'Untitled Document', mutater }: Props) {
  const [draft, setDraft] = useState(title);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(96);
  useEffect(() => {
    if (measureRef.current) setWidth(Math.min(240, Math.max(92, measureRef.current.scrollWidth + 10)));
  }, [draft]);
  return <div className="relative max-w-60">
    <span ref={measureRef} className="invisible absolute whitespace-pre px-2 text-[13px] font-medium" aria-hidden="true">{draft || ' '}</span>
    <input value={draft} aria-label="Document name" title={draft} spellCheck={false} autoComplete="off" style={{width}}
      className="block rounded-md border border-transparent bg-transparent px-2 py-1 text-[13px] font-medium outline-none focus:border-[var(--gs-primary)]"
      onChange={e => setDraft(e.target.value)}
      onBlur={() => { const name = draft.trim() || 'Untitled.md'; setDraft(name); void mutater?.(name); }}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}/>
  </div>;
}
