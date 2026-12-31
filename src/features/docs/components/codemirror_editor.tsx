"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import { EditorState } from "@codemirror/state";
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  redo,
  undo,
} from "@codemirror/commands";
import {
  highlightSelectionMatches,
  openSearchPanel,
  searchKeymap,
} from "@codemirror/search";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import {
  HighlightStyle,
  bracketMatching,
  foldGutter,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { cleanMarkdown } from "@/lib/cleaner";
import type { CleanOptions } from "@/types/workspace";

export interface EditorCommands {
  undo: () => void;
  redo: () => void;
  find: () => void;
  insert: (text: string) => void;
  goToLine: (line: number) => void;
  format: (before: string, after?: string, linePrefix?: boolean) => void;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  autoClean?: boolean;
  cleanOptions?: CleanOptions;
  commandsRef?: MutableRefObject<EditorCommands | null>;
}

const editorSyntax = HighlightStyle.define([
  { tag: tags.heading, color: "#376a4d", fontWeight: "600" },
  { tag: tags.heading1, color: "#145332", fontWeight: "700" },
  { tag: tags.heading2, color: "#376a4d", fontWeight: "700" },
  { tag: tags.strong, color: "#263b30", fontWeight: "700" },
  { tag: tags.emphasis, color: "#685945", fontStyle: "italic" },
  { tag: tags.link, color: "#176741", textDecoration: "underline" },
  { tag: tags.url, color: "#28775b" },
  { tag: tags.monospace, color: "#547644" },
  { tag: tags.quote, color: "#718174", fontStyle: "italic" },
  { tag: tags.list, color: "#376a4d" },
  { tag: tags.processingInstruction, color: "#718174" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
]);

const lightEditorTheme = EditorView.theme(
  {
    "&": { backgroundColor: "#ffffff", color: "#263b30", height: "100%" },
    ".cm-scroller": {
      fontFamily: 'var(--font-code)',
      lineHeight: "1.65",
      overflow: "auto",
    },
    ".cm-content": { padding: "16px 12px 48px 8px", caretColor: "#376a4d" },
    ".cm-gutters": {
      backgroundColor: "#ffffff",
      color: "#87958a",
      borderRight: "1px solid #dce3d9",
    },
    ".cm-activeLine": { backgroundColor: "#edf3e9" },
    ".cm-activeLineGutter": { backgroundColor: "#edf3e9", color: "#526455" },
    ".cm-foldGutter .cm-gutterElement": { color: "#87958a", padding: "0 4px" },
    ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": {
      backgroundColor: "#9bc9aa66",
    },
    ".cm-cursor": { borderLeftColor: "#376a4d" },
    ".cm-panels": {
      backgroundColor: "#edf3e9",
      color: "#263b30",
      borderBottom: "1px solid #dce3d9",
    },
    ".cm-textfield, .cm-button": {
      backgroundColor: "#f3f6ef",
      color: "#263b30",
      border: "1px solid #cbd5c8",
      borderRadius: "6px",
    },
    "&.cm-focused": { outline: "none" },
  },
  { dark: false },
);

export default function CodeMirrorEditor({
  value,
  onChange,
  autoClean = false,
  cleanOptions,
  commandsRef,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const pasteRef = useRef({ autoClean, cleanOptions });

  useEffect(() => {
    onChangeRef.current = onChange;
    pasteRef.current = { autoClean, cleanOptions };
  }, [onChange, autoClean, cleanOptions]);

  useEffect(() => {
    if (!host.current) return;

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        foldGutter(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        drawSelection(),
        bracketMatching(),
        indentOnInput(),
        indentUnit.of("  "),
        highlightSelectionMatches(),
        keymap.of([
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
          indentWithTab,
        ]),
        markdown({ base: markdownLanguage, codeLanguages: languages }),
        syntaxHighlighting(editorSyntax),
        lightEditorTheme,
        EditorView.lineWrapping,
        EditorView.domEventHandlers({
          paste: (event, editor) => {
            const { autoClean: enabled, cleanOptions: options } =
              pasteRef.current;
            if (!enabled || !options) return false;
            const raw = event.clipboardData?.getData("text/plain");
            if (!raw) return false;
            const cleaned = cleanMarkdown(raw, options);
            if (cleaned === raw) return false;
            event.preventDefault();
            const { from, to } = editor.state.selection.main;
            editor.dispatch({
              changes: { from, to, insert: cleaned },
              selection: { anchor: from + cleaned.length },
            });
            return true;
          },
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged)
            onChangeRef.current(update.state.doc.toString());
        }),
      ],
    });

    const instance = new EditorView({ state, parent: host.current });
    view.current = instance;
    if (commandsRef) {
      commandsRef.current = {
        undo: () => {
          if (view.current) undo(view.current);
        },
        redo: () => {
          if (view.current) redo(view.current);
        },
        find: () => {
          if (view.current) openSearchPanel(view.current);
        },
        insert: (text) => {
          const editor = view.current;
          editor?.dispatch(editor.state.replaceSelection(text));
          editor?.focus();
        },
        goToLine: (line) => {
          const editor = view.current;
          if (!editor) return;
          const anchor = editor.state.doc.line(Math.max(1, Math.min(line, editor.state.doc.lines))).from;
          editor.dispatch({ selection: { anchor }, scrollIntoView: true });
          editor.focus();
        },
        format: (before, after = "", linePrefix = false) => {
          const editor = view.current;
          if (!editor) return;
          const { from, to } = editor.state.selection.main;
          const selected = editor.state.sliceDoc(from, to);
          if (linePrefix) {
            const start = editor.state.doc.lineAt(from).from;
            const end = editor.state.doc.lineAt(to).to;
            const original = editor.state.sliceDoc(start, end);
            const next = original.split("\n").map(line => before + line).join("\n");
            editor.dispatch({ changes: { from: start, to: end, insert: next }, selection: { anchor: start, head: start + next.length } });
          } else {
            const text = selected || "text";
            editor.dispatch({ changes: { from, to, insert: before + text + after }, selection: { anchor: from + before.length, head: from + before.length + text.length } });
          }
          editor.focus();
        },
      };
    }
    return () => {
      if (commandsRef) commandsRef.current = null;
      instance.destroy();
      view.current = null;
    };
    // The editor instance is created once; external value changes are synced below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const editor = view.current;
    if (!editor || editor.state.doc.toString() === value) return;
    editor.dispatch({
      changes: { from: 0, to: editor.state.doc.length, insert: value },
    });
  }, [value]);

  return (
    <div
      ref={host}
      className="cm-editor-host"
      aria-label="Markdown source editor"
    />
  );
}
