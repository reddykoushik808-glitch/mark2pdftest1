'use client';

import dynamic from 'next/dynamic';
import type { MutableRefObject } from 'react';
import type { EditorCommands } from '../codemirror_editor';

// CodeMirror evaluates browser-only APIs at module load; never include it in SSR.
const CodeMirrorEditor = dynamic(() => import('../codemirror_editor'), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-full items-center justify-center bg-[var(--gs-surface)] text-xs text-[var(--gs-text-secondary)]"
      role="status"
    >
      Loading editor…
    </div>
  ),
});

interface Props {
  value: string;
  onChange: (value: string) => void;
  commandsRef?: MutableRefObject<EditorCommands | null>;
}

export function MarkdownEditor(props: Props) {
  return <CodeMirrorEditor {...props} />;
}
