import type { ValidationResult } from '../lib/validate';

export type UIState =
  | { kind: 'empty' }
  | { kind: 'checking' }
  | { kind: 'parsing-error'; message: string; format: string }
  | { kind: 'valid'; result: ValidationResult; format: string }
  | { kind: 'invalid'; result: ValidationResult; format: string };

export default function ResultsPanel({
  state,
  onFixYamlWhitespace,
}: {
  state: UIState;
  onFixYamlWhitespace: () => void;
}) {
  const panelClass = 'h-full min-h-[12rem] rounded-xl overflow-auto';

  if (state.kind === 'empty') {
    return (
      <div className={`${panelClass} border-2 border-dashed border-slate-300 bg-slate-100 flex flex-col items-center justify-center gap-3 text-slate-600`}>
        <svg className="w-12 h-12 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <p className="text-sm text-slate-700 text-center px-6">Paste an ODCS contract on the left to see validation results here.</p>
      </div>
    );
  }

  if (state.kind === 'checking') {
    return (
      <div className={`${panelClass} border-2 border-dashed border-slate-300 bg-slate-100 flex items-center justify-center`}>
        <p className="text-sm text-slate-600">Checking the contract…</p>
      </div>
    );
  }

  if (state.kind === 'parsing-error') {
    const isYaml = state.format === 'yaml';
    return (
      <div className={`${panelClass} border border-amber-200 bg-amber-50 p-5`}>
        <div className="flex items-start gap-3">
          <span className="text-amber-500 text-xl mt-0.5 shrink-0">⚠</span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-amber-800 text-sm">Syntax Error</p>
            <p className="text-amber-700 text-sm mt-1">Could not parse as {state.format !== 'unknown' ? state.format.toUpperCase() : 'YAML or JSON'}.</p>
            <pre className="mt-3 text-xs font-mono text-amber-800 bg-amber-100 rounded-lg p-3 whitespace-pre-wrap break-all">{state.message}</pre>
            {isYaml && (
              <div className="mt-4 space-y-2">
                <button
                  type="button"
                  onClick={onFixYamlWhitespace}
                  className="text-xs px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-amber-900 hover:bg-amber-100 transition-colors font-medium"
                >
                  Normalize YAML whitespace
                </button>
                <p className="text-xs text-amber-700 leading-relaxed">
                  Normalizes tabs, trailing spaces, line endings, and inconsistent indent under the same key (e.g. 3 vs 2 spaces). Does not change ODCS fields or invent missing keys.
                  If it still fails, check nesting under <code className="font-mono bg-amber-100 px-1 rounded">schema</code> / <code className="font-mono bg-amber-100 px-1 rounded">properties</code>.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (state.kind === 'valid') {
    const { result } = state;
    return (
      <div className={`${panelClass} border border-emerald-200 bg-emerald-50 p-5 flex flex-col gap-4`}>
        {result.versionWarning && (
          <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            <span className="text-amber-500 text-sm shrink-0">⚠</span>
            <p className="text-xs text-amber-700">{result.versionWarning}</p>
          </div>
        )}
        <div className="flex items-start gap-3">
          <span className="text-emerald-500 text-2xl shrink-0">✓</span>
          <div>
            <p className="font-bold text-emerald-800 text-base">Valid ODCS Contract!</p>
            <p className="text-emerald-700 text-sm mt-0.5">Your contract passes all schema checks.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-1">
          <ContractStat label="Standard version" value={result.resolvedVersion} />
          <ContractStat label="Format" value={state.format.toUpperCase()} />
        </div>
      </div>
    );
  }

  const { result } = state;
  return (
    <div className={`${panelClass} border border-red-200 bg-red-50 flex flex-col`}>
      <div className="sticky top-0 bg-red-50 border-b border-red-200 px-5 py-4 flex items-center gap-3">
        <span className="text-red-500 text-2xl shrink-0">✗</span>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-red-800 text-base">
            {result.errors.length} error{result.errors.length !== 1 ? 's' : ''} found
          </p>
          <p className="text-red-600 text-xs mt-0.5">
            Schema: {result.resolvedVersion}
            {result.versionWarning ? ' · ' + result.versionWarning : ''}
          </p>
        </div>
      </div>
      <ul className="divide-y divide-red-100 flex-1 overflow-auto">
        {result.errors.map((err, i) => (
          <li key={i} className="px-5 py-3">
            <div className="flex items-start gap-2">
              <span className="text-red-400 mt-0.5 shrink-0 text-xs font-bold">{String(i + 1).padStart(2, '0')}</span>
              <div className="min-w-0">
                <p className="font-mono text-xs text-red-700 bg-red-100 inline-block px-1.5 py-0.5 rounded mb-1 break-all">
                  {err.path}
                </p>
                <p className="text-sm text-red-800">{err.message}</p>
                <p className="text-xs text-red-500 mt-0.5 font-mono">rule: {err.keyword}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ContractStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white rounded-lg border border-emerald-100 px-3 py-2">
      <p className="text-xs text-emerald-600 font-medium">{label}</p>
      <p className="text-sm font-semibold text-emerald-800 font-mono mt-0.5">{value}</p>
    </div>
  );
}
