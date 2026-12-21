import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { editContract, prepareLoadedContract, type EditOp } from '../lib/contractDoc';
import { buildErrorIndex, effectivePointer, type ErrorIndex } from '../lib/errorIndex';
import { detectFormat, extractApiVersion, parseContract, type ContractFormat } from '../lib/parse';
import { isLegacyContract, pointerKey, sectionForPointer, type Pointer } from '../lib/pointer';
import { getSchemaMeta, type SchemaMeta } from '../lib/schemaMeta';
import { LATEST_VERSION, resolveSchema } from '../lib/schemaBundle';
import { validateContract, type ValidationResult, type ValidationError } from '../lib/validate';
import { rangeForPointer } from '../lib/yamlPosition';
import type { ContractEditorHandle } from './ContractEditor';

const STORAGE_KEY = 'odcs-validator-draft';
const MAX_DRAFT = 500_000;

export type Mode = 'validate' | 'edit' | 'preview';

export type ContractContextValue = {
  input: string;
  setInput: (value: string) => void;
  loadText: (text: string, pretty?: boolean) => void;
  format: ContractFormat;
  data: unknown;
  parseError: string | null;
  parseFormat: ContractFormat;
  result: ValidationResult | null;
  validating: boolean;
  errorIndex: ErrorIndex;
  apiVersion: string | undefined;
  resolvedVersion: string;
  versionWarning?: string;
  meta: SchemaMeta;
  legacy: boolean;
  edit: (op: EditOp) => void;
  mode: Mode;
  section: string;
  navigate: (mode: Mode, section?: string) => void;
  activePointer: Pointer | null;
  setActivePointer: (pointer: Pointer | null) => void;
  pendingPointer: string | null;
  setPendingPointer: (key: string | null) => void;
  focusError: (error: ValidationError) => void;
  errorsOpen: boolean;
  setErrorsOpen: (open: boolean) => void;
  editorRef: RefObject<ContractEditorHandle | null>;
  clear: () => void;
};

const ContractContext = createContext<ContractContextValue | null>(null);

function readHash(): { mode: Mode; section: string } {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('edit')) {
    const rest = hash.replace(/^edit\/?/, '');
    return { mode: 'edit', section: rest || 'fundamentals' };
  }
  if (hash.startsWith('preview')) return { mode: 'preview', section: 'fundamentals' };
  return { mode: 'validate', section: 'fundamentals' };
}

export function ContractProvider({ children }: { children: ReactNode }) {
  const [input, setInput] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [validating, setValidating] = useState(false);
  const [mode, setMode] = useState<Mode>('validate');
  const [section, setSection] = useState('fundamentals');
  const [activePointer, setActivePointer] = useState<Pointer | null>(null);
  const [pendingPointer, setPendingPointer] = useState<string | null>(null);
  const [errorsOpen, setErrorsOpen] = useState(false);
  const editorRef = useRef<ContractEditorHandle>(null);
  const sectionRef = useRef(section);
  sectionRef.current = section;

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setInput(saved);
    const fromHash = readHash();
    setMode(fromHash.mode);
    setSection(fromHash.section);
    setHydrated(true);
    const onHash = () => {
      const next = readHash();
      setMode(next.mode);
      setSection(next.section);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (!input) localStorage.removeItem(STORAGE_KEY);
    else if (input.length <= MAX_DRAFT) localStorage.setItem(STORAGE_KEY, input);
  }, [input, hydrated]);

  const parsed = useMemo(() => (input.trim() ? parseContract(input) : null), [input]);
  const data = parsed?.ok ? parsed.data : undefined;
  const format: ContractFormat = parsed?.ok ? parsed.format : detectFormat(input);
  const parseError = parsed && !parsed.ok ? parsed.error : null;
  const parseFormat: ContractFormat = parsed ? parsed.format : 'unknown';
  const apiVersion = data ? extractApiVersion(data) : undefined;
  const resolved = useMemo(() => resolveSchema(apiVersion), [apiVersion]);
  const meta = useMemo(() => getSchemaMeta(resolved.resolvedVersion), [resolved.resolvedVersion]);
  const legacy = isLegacyContract(data, apiVersion);

  useEffect(() => {
    if (!parsed?.ok) {
      setResult(null);
      setValidating(false);
      return;
    }
    setValidating(true);
    const handle = setTimeout(() => {
      setResult(validateContract(parsed.data, extractApiVersion(parsed.data)));
      setValidating(false);
    }, 600);
    return () => clearTimeout(handle);
  }, [parsed]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && parsed?.ok) {
        setResult(validateContract(parsed.data, extractApiVersion(parsed.data)));
        setValidating(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [parsed]);

  const errorIndex = useMemo(() => buildErrorIndex(result?.errors ?? []), [result]);

  const loadText = useCallback((text: string, pretty = false) => {
    setInput(pretty ? prepareLoadedContract(text) : text);
  }, []);

  const edit = useCallback((op: EditOp) => {
    setInput((prev) => {
      const fmt = detectFormat(prev);
      if (fmt !== 'yaml' && fmt !== 'json') return prev;
      try {
        return editContract(prev, fmt, op);
      } catch {
        return prev;
      }
    });
  }, []);

  const navigate = useCallback((nextMode: Mode, nextSection?: string) => {
    const sec = nextSection ?? sectionRef.current;
    if (nextSection !== undefined) setSection(nextSection);
    setMode(nextMode);
    const hash = nextMode === 'edit'
      ? `#edit/${sec || 'fundamentals'}`
      : nextMode === 'preview'
        ? '#preview'
        : '#validate';
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${hash}`);
  }, []);

  const clear = useCallback(() => {
    setInput('');
    setResult(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const focusError = useCallback((error: ValidationError) => {
    const pointer = effectivePointer(error);
    if (mode === 'validate' && format === 'yaml') {
      const range = rangeForPointer(input, pointer);
      if (range) editorRef.current?.reveal(range.from);
      setErrorsOpen(false);
      return;
    }
    const sec = sectionForPointer(pointer);
    const hashSection = sec === 'schema' && typeof pointer[1] === 'number' ? `schema/${pointer[1]}` : sec;
    navigate('edit', hashSection);
    setPendingPointer(pointerKey(pointer));
    setErrorsOpen(false);
  }, [format, input, mode, navigate]);

  const value: ContractContextValue = {
    input,
    setInput,
    loadText,
    format,
    data,
    parseError,
    parseFormat,
    result,
    validating,
    errorIndex,
    apiVersion,
    resolvedVersion: result?.resolvedVersion ?? resolved.resolvedVersion ?? LATEST_VERSION,
    versionWarning: result?.versionWarning ?? resolved.warning,
    meta,
    legacy,
    edit,
    mode,
    section,
    navigate,
    activePointer,
    setActivePointer,
    pendingPointer,
    setPendingPointer,
    focusError,
    errorsOpen,
    setErrorsOpen,
    editorRef,
    clear,
  };

  return <ContractContext.Provider value={value}>{children}</ContractContext.Provider>;
}

export function useContract(): ContractContextValue {
  const ctx = useContext(ContractContext);
  if (!ctx) throw new Error('useContract must be used within ContractProvider');
  return ctx;
}
