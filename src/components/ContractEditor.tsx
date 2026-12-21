import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import CodeMirror, { type ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { json } from '@codemirror/lang-json';
import { yaml } from '@codemirror/lang-yaml';
import { bracketMatching, foldGutter, foldKeymap, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { forceLinting, lintGutter, linter, type Diagnostic } from '@codemirror/lint';
import { defaultKeymap, indentWithTab } from '@codemirror/commands';
import { EditorState } from '@codemirror/state';
import { EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import type { ContractFormat } from '../lib/parse';

export type ContractEditorHandle = {
  focus: () => void;
  reveal: (offset: number, focus?: boolean) => void;
};

export type LintMark = { from: number; to: number; message: string };

type ContractEditorProps = {
  value: string;
  onChange: (value: string) => void;
  format: ContractFormat;
  placeholder?: string;
  className?: string;
  readOnly?: boolean;
  /** When provided, YAML validation errors are marked in the gutter. */
  diagnostics?: LintMark[];
  /** Called when a paste replaces an empty document. */
  onPasteDocument?: (text: string) => void;
};

const contractHighlightStyle = HighlightStyle.define([
  { tag: [t.propertyName, t.attributeName, t.definition(t.propertyName)], color: '#4338ca', fontWeight: '500' },
  { tag: [t.string, t.special(t.string)], color: '#047857' },
  { tag: [t.number, t.integer, t.float], color: '#b45309' },
  { tag: [t.bool, t.null, t.atom, t.keyword], color: '#7c3aed', fontWeight: '500' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#64748b', fontStyle: 'italic' },
  { tag: [t.punctuation, t.separator, t.brace, t.squareBracket, t.operator], color: '#64748b' },
  { tag: [t.labelName, t.typeName, t.meta], color: '#0369a1' },
]);

const editorTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: '#ffffff',
    fontSize: '0.875rem',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-scroller': {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    lineHeight: '1.625',
  },
  '.cm-content': {
    padding: '0.75rem 0',
    color: '#0f172a',
    caretColor: '#4f46e5',
  },
  '.cm-line': {
    padding: '0 0.75rem',
  },
  '.cm-activeLine': {
    backgroundColor: '#f8fafc',
  },
  '&.cm-focused .cm-matchingBracket': {
    backgroundColor: '#e0e7ff',
    color: '#3730a3',
    borderRadius: '2px',
  },
  '.cm-gutters': {
    backgroundColor: '#f1f5f9',
    color: '#64748b',
    border: 'none',
    borderRight: '1px solid #e2e8f0',
  },
  '.cm-activeLineGutter': {
    backgroundColor: '#e2e8f0',
    color: '#475569',
  },
  '.cm-foldGutter span': {
    color: '#94a3b8',
    cursor: 'pointer',
  },
  '.cm-foldGutter span:hover': {
    color: '#4f46e5',
  },
  '.cm-placeholder': {
    color: '#94a3b8',
  },
});

const ContractEditor = forwardRef<ContractEditorHandle, ContractEditorProps>(
  function ContractEditor(
    { value, onChange, format, placeholder: placeholderText, className, readOnly, diagnostics, onPasteDocument },
    ref,
  ) {
    const cmRef = useRef<ReactCodeMirrorRef>(null);
    const diagRef = useRef<LintMark[]>(diagnostics ?? []);
    diagRef.current = diagnostics ?? [];
    const pasteRef = useRef(onPasteDocument);
    pasteRef.current = onPasteDocument;
    const lintEnabled = diagnostics !== undefined;

    useImperativeHandle(ref, () => ({
      focus: () => cmRef.current?.view?.focus(),
      reveal: (offset: number, focus = true) => {
        const view = cmRef.current?.view;
        if (!view) return;
        const pos = Math.max(0, Math.min(offset, view.state.doc.length));
        view.dispatch({
          selection: { anchor: pos },
          scrollIntoView: true,
        });
        if (focus) view.focus();
      },
    }));

    useEffect(() => {
      if (!lintEnabled) return;
      const view = cmRef.current?.view;
      if (view) forceLinting(view);
    }, [diagnostics, lintEnabled]);

    const extensions = useMemo(() => {
      const lang =
        format === 'json' ? json() :
        format === 'yaml' ? yaml() :
        yaml();

      const exts = [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        foldGutter(),
        bracketMatching(),
        EditorView.lineWrapping,
        keymap.of([...defaultKeymap, ...foldKeymap, indentWithTab]),
        lang,
        syntaxHighlighting(contractHighlightStyle),
        editorTheme,
        EditorView.domEventHandlers({
          paste(event, view) {
            const load = pasteRef.current;
            if (!load) return false;
            if (view.state.doc.toString().trim()) return false;
            const text = event.clipboardData?.getData('text/plain');
            if (!text) return false;
            event.preventDefault();
            load(text);
            return true;
          },
        }),
      ];

      if (placeholderText) exts.push(placeholder(placeholderText));

      if (readOnly) {
        exts.push(EditorState.readOnly.of(true), EditorView.editable.of(false));
      }

      if (lintEnabled) {
        exts.push(
          lintGutter(),
          linter((view) => {
            const len = view.state.doc.length;
            return diagRef.current.flatMap((mark): Diagnostic[] => {
              if (mark.from < 0 || mark.from > len) return [];
              const to = Math.min(len, Math.max(mark.to, mark.from + 1));
              return [{ from: mark.from, to, severity: 'error', message: mark.message }];
            });
          }),
        );
      }

      return exts;
    }, [format, placeholderText, readOnly, lintEnabled]);

    return (
      <div className={`h-full overflow-hidden rounded-xl border border-slate-300 focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-400 ${className ?? ''}`}>
        <CodeMirror
          ref={cmRef}
          value={value}
          height="100%"
          extensions={extensions}
          onChange={onChange}
          editable={!readOnly}
          basicSetup={false}
          className="h-full [&_.cm-editor]:h-full"
        />
      </div>
    );
  },
);

export default ContractEditor;
