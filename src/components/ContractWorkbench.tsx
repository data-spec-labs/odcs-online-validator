import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { EXAMPLES, blankContract } from './examples';
import ValidateView from './ValidateView';
import { ContractProvider, useContract, type Mode } from './useContract';

const EditorLayout = lazy(() => import('./editor/EditorLayout'));
const ContractPreview = lazy(() => import('./preview/ContractPreview'));

export default function ContractWorkbench() {
  return (
    <ContractProvider>
      <WorkbenchShell />
    </ContractProvider>
  );
}

function WorkbenchShell() {
  const {
    mode, navigate, input, result, validating, parseError, resolvedVersion,
    versionWarning, errorsOpen, setErrorsOpen, focusError, errorIndex,
    loadText, clear, format,
  } = useContract();
  const fileRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.headerHidden = headerHidden ? 'true' : 'false';
  }, [headerHidden]);

  const hideHeader = () => {
    if (!headerHidden) setHeaderHidden(true);
  };

  const status = !input.trim()
    ? { label: 'No contract', tone: 'slate' as const }
    : parseError
      ? { label: 'Syntax error', tone: 'amber' as const }
      : validating && !result
        ? { label: 'Checking…', tone: 'slate' as const }
        : result?.valid
          ? { label: `Valid · ${resolvedVersion}`, tone: 'green' as const }
          : result
            ? { label: `${result.errors.length} error${result.errors.length === 1 ? '' : 's'} · ${resolvedVersion}`, tone: 'red' as const }
            : { label: 'Checking…', tone: 'slate' as const };

  const toneClass = {
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    amber: 'bg-amber-50 text-amber-900 border-amber-200',
    green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    red: 'bg-red-50 text-red-800 border-red-200',
  }[status.tone];

  const download = () => {
    const ext = format === 'json' ? 'json' : 'yaml';
    const blob = new Blob([input], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `contract.odcs.${ext}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const copy = () => {
    navigator.clipboard.writeText(input).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="w-full flex-1 flex flex-col min-h-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Contract mode" className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
          {(['validate', 'edit', 'preview'] as Mode[]).map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={mode === item}
              className={`px-3 py-1.5 text-sm rounded-md capitalize ${mode === item ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
              onClick={() => {
                hideHeader();
                navigate(item);
              }}
            >
              {item === 'validate' ? 'Validate' : item === 'edit' ? 'Edit' : 'Preview'}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`text-xs px-3 py-1.5 rounded-lg border font-medium ${toneClass}`}
          onClick={() => setErrorsOpen(!errorsOpen)}
          aria-expanded={errorsOpen}
        >
          {status.label}
        </button>
        <div className="flex-1" />
        <ExamplesMenu onSelect={(value) => loadText(value, true)} />
        <button type="button" className={toolBtn} onClick={() => loadText(blankContract())}>New</button>
        <button type="button" className={toolBtn} onClick={() => fileRef.current?.click()}>Upload</button>
        <input
          ref={fileRef}
          type="file"
          accept=".yaml,.yml,.json,text/yaml,application/json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            file.text().then((text) => loadText(text, true));
            event.target.value = '';
          }}
        />
        <button type="button" className={toolBtn} disabled={!input} onClick={download}>Download</button>
        <button type="button" className={toolBtn} disabled={!input} onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        <button type="button" className={toolBtn} disabled={!input} onClick={clear}>Clear</button>
        <button
          type="button"
          className={toolBtn}
          onClick={() => setHeaderHidden((hidden) => !hidden)}
          title={headerHidden ? 'Show header' : 'Hide header'}
          aria-label={headerHidden ? 'Show header' : 'Hide header'}
        >
          {headerHidden ? 'Show header' : 'Hide header'}
        </button>
      </div>

      {errorsOpen && (
        <div className="rounded-xl border border-slate-200 bg-white max-h-64 overflow-auto">
          {versionWarning && <p className="px-4 py-2 text-xs text-amber-700 border-b border-slate-100">{versionWarning}</p>}
          {parseError && <p className="px-4 py-3 text-sm text-amber-800">{parseError}</p>}
          {!parseError && errorIndex.errors.length === 0 && (
            <p className="px-4 py-3 text-sm text-emerald-700">{input.trim() ? 'No validation errors.' : 'Paste a contract to validate it.'}</p>
          )}
          <ul className="divide-y divide-slate-100">
            {errorIndex.errors.map((error, index) => (
              <li key={index}>
                <button type="button" className="w-full text-left px-4 py-2.5 hover:bg-slate-50" onClick={() => focusError(error)}>
                  <span className="font-mono text-xs text-red-700">{error.path}</span>
                  <span className="block text-sm text-slate-700">{error.message}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div
        className="flex-1 min-h-[36rem] flex flex-col"
        onPointerDown={hideHeader}
        onFocus={hideHeader}
      >
        {mode === 'validate' && <ValidateView />}
        {mode === 'edit' && (
          <Suspense fallback={<p className="text-sm text-slate-500">Loading editor…</p>}>
            <EditorLayout />
          </Suspense>
        )}
        {mode === 'preview' && (
          <Suspense fallback={<p className="text-sm text-slate-500">Loading preview…</p>}>
            <ContractPreview />
          </Suspense>
        )}
      </div>
    </div>
  );
}

const toolBtn = 'text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed';

function ExamplesMenu({ onSelect }: { onSelect: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="text-xs px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 font-medium" onClick={() => setOpen((value) => !value)}>
        Load example
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-64 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
          {EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              className="block w-full text-left px-4 py-3 text-sm text-slate-700 hover:bg-indigo-50 border-b border-slate-100 last:border-0"
              onClick={() => { onSelect(example.value); setOpen(false); }}
            >
              {example.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
