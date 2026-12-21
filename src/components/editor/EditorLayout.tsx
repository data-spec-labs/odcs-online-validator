import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { blankContract } from '../examples';
import ContractEditor, { type ContractEditorHandle } from '../ContractEditor';
import ResizeHandle from '../ResizeHandle';
import { useContract } from '../useContract';
import { getAt } from '../../lib/pointer';
import { rangeForPointer } from '../../lib/yamlPosition';
import {
  ContextSection,
  CustomSection,
  DescriptionSection,
  FundamentalsSection,
  PricingSection,
  RolesSection,
  SchemaSection,
  ServersSection,
  SlaSection,
  SupportSection,
  TeamSection,
} from './sections';

const SECTIONS: { id: string; label: string; feature?: 'context' }[] = [
  { id: 'fundamentals', label: 'Fundamentals' },
  { id: 'description', label: 'Description' },
  { id: 'context', label: 'Context', feature: 'context' },
  { id: 'schema', label: 'Schema' },
  { id: 'servers', label: 'Servers' },
  { id: 'team', label: 'Team' },
  { id: 'roles', label: 'Roles' },
  { id: 'sla', label: 'SLA' },
  { id: 'support', label: 'Support' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'custom', label: 'Custom properties' },
];

const FORMS: Record<string, () => ReactElement> = {
  fundamentals: FundamentalsSection,
  description: DescriptionSection,
  context: ContextSection,
  schema: SchemaSection,
  servers: ServersSection,
  team: TeamSection,
  roles: RolesSection,
  sla: SlaSection,
  support: SupportSection,
  pricing: PricingSection,
  custom: CustomSection,
};

const DEFAULT_YAML_WIDTH = 352;
const MIN_YAML_WIDTH = 220;
const MAX_YAML_WIDTH = 720;

export default function EditorLayout() {
  const {
    input, data, parseError, legacy, meta, navigate, loadText, section,
    errorIndex, pendingPointer, setPendingPointer, format, activePointer,
  } = useContract();
  const [showYaml, setShowYaml] = useState(true);
  const [yamlWidth, setYamlWidth] = useState(DEFAULT_YAML_WIDTH);
  const layoutRef = useRef<HTMLDivElement>(null);
  const sectionId = section.split('/')[0] || 'fundamentals';

  const clampYamlWidth = (value: number) => {
    const containerWidth = layoutRef.current?.getBoundingClientRect().width;
    const max = containerWidth ? Math.min(MAX_YAML_WIDTH, Math.max(MIN_YAML_WIDTH, containerWidth * 0.55)) : MAX_YAML_WIDTH;
    return Math.min(max, Math.max(MIN_YAML_WIDTH, value));
  };

  useEffect(() => {
    if (!pendingPointer) return;
    const handle = window.setTimeout(() => {
      const el = document.querySelector(`[data-pointer="${CSS.escape(pendingPointer)}"]`);
      if (el instanceof HTMLElement) {
        el.scrollIntoView({ block: 'center' });
        const focusable = el.querySelector('input, textarea, select');
        if (focusable instanceof HTMLElement) focusable.focus();
      }
      setPendingPointer(null);
    }, 60);
    return () => window.clearTimeout(handle);
  }, [pendingPointer, section, setPendingPointer]);

  if (!input.trim() || data == null) {
    return (
      <Notice
        title="No contract to edit"
        body="Start a blank ODCS v3.2.0 contract, or load an example from the toolbar."
        action="New contract"
        onAction={() => loadText(blankContract())}
      />
    );
  }
  if (parseError) {
    return (
      <Notice
        title="This contract does not parse"
        body="Visual editing needs valid YAML or JSON. Fix the syntax in Validate mode, then come back."
        action="Open Validate"
        onAction={() => navigate('validate')}
      />
    );
  }
  if (legacy) {
    return (
      <Notice
        title="Visual editing supports ODCS v3"
        body="v2.2 contracts use a different document. Validate mode still checks them against the legacy schema."
        action="Open Validate"
        onAction={() => navigate('validate')}
      />
    );
  }
  if (typeof data !== 'object' || Array.isArray(data)) {
    return (
      <Notice
        title="Not an ODCS object"
        body="The document parsed, but it is not a contract object."
        action="Open Validate"
        onAction={() => navigate('validate')}
      />
    );
  }

  const visible = SECTIONS.filter((item) => {
    if (!item.feature) return true;
    if (meta.supports(item.feature)) return true;
    return getAt(data, [item.id]) != null;
  });
  const active = visible.some((item) => item.id === sectionId) ? sectionId : 'fundamentals';
  const Form = FORMS[active] ?? FundamentalsSection;
  const extras = errorIndex.errorsForSection(active).filter((error) =>
    error.keyword === 'additionalProperties' || error.keyword === 'unevaluatedProperties',
  );

  return (
    <div
      ref={layoutRef}
      style={{ '--yaml-width': `${yamlWidth}px` } as CSSProperties}
      className={`grid grid-cols-1 gap-3 xl:items-start ${showYaml ? 'xl:grid-cols-[13rem_minmax(0,1fr)_auto_var(--yaml-width)]' : 'xl:grid-cols-[13rem_minmax(0,1fr)]'}`}
    >
      <nav className="flex xl:flex-col gap-1 overflow-x-auto xl:overflow-visible xl:sticky xl:top-24" aria-label="Contract sections">
        {visible.map((item) => {
          const count = errorIndex.countForSection(item.id);
          const selected = item.id === active;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate('edit', item.id)}
              className={`shrink-0 text-left text-sm px-3 py-2 rounded-lg border flex items-center justify-between gap-2 ${selected ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
            >
              <span>{item.label}</span>
              {count > 0 && (
                <span className={`text-[10px] min-w-4 text-center rounded-full px-1.5 py-0.5 ${selected ? 'bg-white/20' : 'bg-red-100 text-red-700'}`}>{count}</span>
              )}
            </button>
          );
        })}
        <button
          type="button"
          className="shrink-0 text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-600"
          onClick={() => setShowYaml((open) => !open)}
        >
          {showYaml ? 'Hide YAML' : 'Show YAML'}
        </button>
      </nav>

      <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        {extras.length > 0 && (
          <ul className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 space-y-1">
            {extras.map((error, index) => (
              <li key={index}><span className="font-mono">{error.path}</span> — {error.message}</li>
            ))}
          </ul>
        )}
        <Form />
      </div>

      {showYaml && (
        <>
          <ResizeHandle
            label="Resize contract text width"
            className="hidden xl:flex xl:sticky xl:top-24 xl:h-[36rem] -mx-1.5"
            onDragStart={() => yamlWidth}
            onDrag={(startWidth, deltaX) => setYamlWidth(clampYamlWidth(startWidth - deltaX))}
            onReset={() => setYamlWidth(DEFAULT_YAML_WIDTH)}
            onStep={(dir) => setYamlWidth((w) => clampYamlWidth(w - dir * 24))}
          />
          <YamlPane input={input} format={format} activePointer={activePointer} />
        </>
      )}
    </div>
  );
}

function YamlPane({
  input,
  format,
  activePointer,
}: {
  input: string;
  format: 'yaml' | 'json' | 'unknown';
  activePointer: (string | number)[] | null;
}) {
  const ref = useRef<ContractEditorHandle>(null);
  useEffect(() => {
    if (!activePointer || format !== 'yaml') return;
    const range = rangeForPointer(input, activePointer);
    if (range) ref.current?.reveal(range.from, false);
  }, [activePointer, input, format]);

  return (
    <aside className="xl:sticky xl:top-24 h-80 xl:h-[36rem] min-h-0">
      <p className="text-xs font-semibold text-slate-500 mb-1">Contract text</p>
      <ContractEditor ref={ref} value={input} onChange={() => {}} format={format} readOnly className="h-[calc(100%-1.25rem)]" />
    </aside>
  );
}

function Notice({ title, body, action, onAction }: { title: string; body: string; action: string; onAction: () => void }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <p className="text-sm text-slate-600 max-w-md mx-auto">{body}</p>
      <button type="button" className="text-sm px-3 py-1.5 rounded-lg bg-indigo-600 text-white" onClick={onAction}>{action}</button>
    </div>
  );
}
