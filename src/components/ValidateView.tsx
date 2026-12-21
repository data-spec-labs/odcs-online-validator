import { useMemo } from 'react';
import { repairYamlWhitespace } from '../lib/yamlRepair';
import { effectivePointer } from '../lib/errorIndex';
import { rangeForPointer } from '../lib/yamlPosition';
import ContractEditor, { type LintMark } from './ContractEditor';
import ResultsPanel, { type UIState } from './ResultsPanel';
import { useContract } from './useContract';

export default function ValidateView() {
  const {
    input,
    setInput,
    loadText,
    format,
    parseError,
    parseFormat,
    result,
    editorRef,
  } = useContract();

  const diagnostics = useMemo<LintMark[]>(() => {
    if (format !== 'yaml' || !result) return [];
    return result.errors.flatMap((error) => {
      const range = rangeForPointer(input, effectivePointer(error));
      if (!range) return [];
      return [{ ...range, message: `${error.path}: ${error.message}` }];
    });
  }, [format, input, result]);

  const uiState: UIState = !input.trim()
    ? { kind: 'empty' }
    : parseError
      ? { kind: 'parsing-error', message: parseError, format: parseFormat }
      : !result
        ? { kind: 'checking' }
        : result.valid
          ? { kind: 'valid', result, format: parseFormat }
          : { kind: 'invalid', result, format: parseFormat };

  const badgeFormat = uiState.kind === 'parsing-error' || uiState.kind === 'valid' || uiState.kind === 'invalid'
    ? uiState.format
    : 'unknown';

  const handleFixYamlWhitespace = () => {
    const { text, changed } = repairYamlWhitespace(input);
    if (!changed) return;
    setInput(text);
  };

  const panelHeight = 'h-72 md:h-full md:min-h-[12rem]';

  return (
    <div className="grid grid-cols-1 md:grid-cols-[3fr_2fr] gap-3 md:gap-4 flex-1 min-h-0 md:items-stretch h-full">
      <div className="flex flex-col gap-2 min-h-0 md:h-full">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-sm font-semibold text-slate-700">Your Contract</span>
          {badgeFormat !== 'unknown' && (
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
              {badgeFormat.toUpperCase()}
            </span>
          )}
          {uiState.kind === 'parsing-error' && uiState.format === 'yaml' && (
            <button
              type="button"
              onClick={handleFixYamlWhitespace}
              className="text-xs px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 transition-colors font-medium"
              title="Normalize tabs, trailing spaces, and line endings"
            >
              Fix whitespace
            </button>
          )}
        </div>
        <div className={`relative flex-1 min-h-0 ${panelHeight}`}>
          <ContractEditor
            ref={editorRef}
            value={input}
            onChange={setInput}
            format={format}
            diagnostics={diagnostics}
            onPasteDocument={(text) => loadText(text, true)}
            placeholder={'Paste your ODCS contract here…\n\napiVersion: v3.2.0\nkind: DataContract\nid: your-uuid\nversion: 1.0.0\nstatus: active'}
            className="h-full"
          />
        </div>
        <p className="text-[11px] text-slate-400 shrink-0 hidden md:block">
          Auto-validates · Cmd/Ctrl+Enter
        </p>
      </div>
      <div className="flex flex-col gap-2 min-h-0 md:h-full">
        <span className="text-sm font-semibold text-slate-700 shrink-0">Validation Results</span>
        <div className={`flex-1 min-h-0 ${panelHeight}`}>
          <ResultsPanel state={uiState} onFixYamlWhitespace={handleFixYamlWhitespace} />
        </div>
      </div>
    </div>
  );
}
