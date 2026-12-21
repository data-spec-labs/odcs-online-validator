import { Fragment, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { getAt, pointerKey, type Pointer } from '../../lib/pointer';
import {
  ACCESS_SUGGESTIONS,
  PRICE_UNITS,
  QUALITY_UNITS,
  SLA_UNITS,
  STATUS_SUGGESTIONS,
  SUPPORT_SCOPES,
  SUPPORT_TOOLS,
} from '../../lib/schemaMeta';
import { useContract } from '../useContract';
import {
  AnyValueField,
  ArrayEditor,
  BooleanField,
  ExamplesField,
  FieldErrors,
  KeyValueList,
  NumberField,
  SelectField,
  TagsField,
  TextArea,
  TextField,
  labelize,
} from './fields';

const card = 'space-y-3';

function two(children: ReactNode) {
  return <div className="grid sm:grid-cols-2 gap-3">{children}</div>;
}

export function FundamentalsSection() {
  const { meta, edit } = useContract();
  return (
    <div className={card}>
      <h2 className="text-base font-semibold text-slate-900">Fundamentals</h2>
      {two(
        <>
          {meta.apiVersions.length > 0 ? (
            <SelectField pointer={['apiVersion']} label="API version" options={meta.apiVersions} required />
          ) : (
            <TextField pointer={['apiVersion']} label="API version" required />
          )}
          {meta.kinds.length > 0 ? (
            <SelectField pointer={['kind']} label="Kind" options={meta.kinds} required />
          ) : (
            <TextField pointer={['kind']} label="Kind" required />
          )}
          <TextField
            pointer={['id']}
            label="ID"
            required
            action={
              <button
                type="button"
                className="text-[11px] text-indigo-700 hover:underline"
                onClick={() => edit({
                  op: 'set',
                  path: ['id'],
                  value: globalThis.crypto?.randomUUID?.() ?? '00000000-0000-4000-8000-000000000000',
                  deleteIfEmpty: false,
                })}
              >
                Generate
              </button>
            }
          />
          <TextField pointer={['name']} label="Name" />
          <TextField pointer={['version']} label="Version" required />
          <TextField
            pointer={['status']}
            label="Status"
            required={meta.statusRequired}
            suggestions={STATUS_SUGGESTIONS}
          />
          <TextField pointer={['domain']} label="Domain" />
          <TextField pointer={['tenant']} label="Tenant" />
          <TextField pointer={['contractCreatedTs']} label="Created" hint="ISO 8601 UTC timestamp." />
          <TextField pointer={['dataProduct']} label="Data product" hint="Deprecated since v3.1.0." />
        </>,
      )}
      <TagsField pointer={['tags']} label="Tags" />
    </div>
  );
}

function AuthList({ pointer, label }: { pointer: Pointer; label: string }) {
  return (
    <ArrayEditor pointer={pointer} label={label} emptyItem={{ url: '', type: 'businessDefinition' }} addLabel="Add link">
      {(index) => two(
        <>
          <TextField pointer={[...pointer, index, 'url']} label="URL" />
          <TextField pointer={[...pointer, index, 'type']} label="Type" />
          <TextField pointer={[...pointer, index, 'description']} label="Description" />
        </>,
      )}
    </ArrayEditor>
  );
}

export function DescriptionSection() {
  const { data, meta } = useContract();
  const showRootLinks = meta.supports('authoritativeDefinitions') || getAt(data, ['authoritativeDefinitions']) != null;
  return (
    <div className={card}>
      <h2 className="text-base font-semibold text-slate-900">Description</h2>
      <TextArea pointer={['description', 'purpose']} label="Purpose" />
      <TextArea pointer={['description', 'limitations']} label="Limitations" />
      <TextArea pointer={['description', 'usage']} label="Usage" />
      {showRootLinks && <AuthList pointer={['authoritativeDefinitions']} label="Authoritative definitions" />}
      {getAt(data, ['description', 'authoritativeDefinitions']) != null && (
        <AuthList pointer={['description', 'authoritativeDefinitions']} label="Description links" />
      )}
    </div>
  );
}

export function ContextSection() {
  const { data, edit } = useContract();
  const value = getAt(data, ['context']);
  const structured = !!value && typeof value === 'object';
  return (
    <div className={card}>
      <h2 className="text-base font-semibold text-slate-900">Context</h2>
      <p className="text-xs text-slate-500">Guidance for AI tools and semantic layers. A string is shorthand for instructions.</p>
      {structured ? (
        <>
          <TextArea pointer={['context', 'instructions']} label="Instructions" />
          <ArrayEditor pointer={['context', 'constraints']} label="Constraints" emptyItem={{ constraint: '' }}>
            {(index) => <TextArea pointer={['context', 'constraints', index, 'constraint']} label="Constraint" />}
          </ArrayEditor>
          <ArrayEditor pointer={['context', 'verifiedStatements']} label="Verified statements" emptyItem={{ question: '' }}>
            {(index) => (
              <>
                <TextField pointer={['context', 'verifiedStatements', index, 'question']} label="Question" required />
                <TextArea pointer={['context', 'verifiedStatements', index, 'answer']} label="Answer" />
              </>
            )}
          </ArrayEditor>
          <button
            type="button"
            className="text-xs text-slate-600 underline"
            onClick={() => {
              const instructions = isRecord(value) && typeof value.instructions === 'string' ? value.instructions : '';
              edit({ op: 'set', path: ['context'], value: instructions, deleteIfEmpty: true });
            }}
          >
            Replace with instructions string
          </button>
        </>
      ) : (
        <>
          <TextArea pointer={['context']} label="Instructions" />
          <button
            type="button"
            className="text-xs text-indigo-700 underline"
            onClick={() => edit({
              op: 'set',
              path: ['context'],
              value: { instructions: typeof value === 'string' ? value : '' },
              deleteIfEmpty: false,
            })}
          >
            Use structured context
          </button>
        </>
      )}
    </div>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function ElementContext({ pointer }: { pointer: Pointer }) {
  const { data, meta } = useContract();
  if (!meta.supports('context')) return null;
  const value = getAt(data, pointer);
  if (isRecord(value)) return <TextArea pointer={[...pointer, 'instructions']} label="Context instructions" />;
  return <TextArea pointer={pointer} label="Context" />;
}

function RefField({ pointer, label, required }: { pointer: Pointer; label: string; required?: boolean }) {
  const { data, edit } = useContract();
  const current = getAt(data, pointer);
  const remote = Array.isArray(current) ? current.filter((item) => typeof item === 'string').join(', ') : typeof current === 'string' ? current : '';
  const [local, setLocal] = useState(remote);
  useEffect(() => { setLocal(remote); }, [remote]);
  return (
    <TextFieldLike
      label={label}
      required={required}
      pointer={pointer}
      value={local}
      hint="Shorthand (orders.id) or schema/id/properties/id. Commas make a composite key."
      onChange={setLocal}
      onBlur={() => {
        if (local === remote) return;
        const parts = local.split(',').map((part) => part.trim()).filter(Boolean);
        const value = parts.length > 1 ? parts : (parts[0] ?? '');
        edit({ op: 'set', path: pointer, value, deleteIfEmpty: !required });
      }}
    />
  );
}

function TextFieldLike({
  label, pointer, value, onChange, onBlur, hint, required,
}: {
  label: string;
  pointer: Pointer;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  hint?: string;
  required?: boolean;
}) {
  const { setActivePointer } = useContract();
  return (
    <label className="block" data-pointer={pointerKey(pointer)} onFocus={() => setActivePointer(pointer)}>
      <span className="text-xs font-medium text-slate-600">{label}{required ? ' *' : ''}</span>
      <input
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      />
      {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
      <FieldErrors pointer={pointer} />
    </label>
  );
}

function OperatorFields({ pointer }: { pointer: Pointer }) {
  const { data, edit, meta } = useContract();
  const current = meta.qualityOperators.find((name) => getAt(data, [...pointer, name]) !== undefined) ?? '';
  const between = current.toLowerCase().includes('between');
  return (
    <>
      <label className="block">
        <span className="text-xs font-medium text-slate-600">Operator</span>
        <select
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
          value={current}
          onChange={(event) => {
            const next = event.target.value;
            for (const name of meta.qualityOperators) {
              if (name !== next) edit({ op: 'delete', path: [...pointer, name] });
            }
            if (!next) return;
            const isBetween = next.toLowerCase().includes('between');
            edit({ op: 'set', path: [...pointer, next], value: isBetween ? [0, 1] : 0, deleteIfEmpty: false });
          }}
        >
          <option value="">—</option>
          {meta.qualityOperators.map((name) => <option key={name} value={name}>{labelize(name)}</option>)}
        </select>
      </label>
      {current && !between && <AnyValueField pointer={[...pointer, current]} label="Expected value" />}
      {current && between && <BetweenField pointer={[...pointer, current]} />}
    </>
  );
}

function BetweenField({ pointer }: { pointer: Pointer }) {
  const { data, edit } = useContract();
  const current = getAt(data, pointer);
  const remote = Array.isArray(current) ? current.join(', ') : asDisplay(current);
  const [local, setLocal] = useState(remote);
  useEffect(() => { setLocal(remote); }, [remote]);
  return (
    <TextFieldLike
      label="Range"
      pointer={pointer}
      value={local}
      hint="Two values, separated by a comma."
      onChange={setLocal}
      onBlur={() => {
        const nums = local.split(',').map((part) => Number(part.trim())).filter((n) => !Number.isNaN(n));
        edit({ op: 'set', path: pointer, value: nums.length ? nums : local, deleteIfEmpty: false });
      }}
    />
  );
}

function asDisplay(value: unknown): string {
  if (value == null) return '';
  return typeof value === 'string' ? value : JSON.stringify(value);
}

function QualityEditor({ pointer }: { pointer: Pointer }) {
  const { data, edit, meta } = useContract();
  const type = typeof getAt(data, [...pointer, 'type']) === 'string'
    ? (getAt(data, [...pointer, 'type']) as string)
    : (getAt(data, [...pointer, 'metric']) != null ? 'library' : 'text');
  return (
    <div className="space-y-3">
      {two(
        <>
          <SelectField
            pointer={[...pointer, 'type']}
            label="Type"
            options={meta.qualityTypes.length ? meta.qualityTypes : ['text', 'library', 'sql', 'custom']}
          />
          <TextField pointer={[...pointer, 'name']} label="Name" />
          {meta.qualityDimensions.length > 0 && (
            <SelectField pointer={[...pointer, 'dimension']} label="Dimension" options={meta.qualityDimensions} />
          )}
          <TextField pointer={[...pointer, 'unit']} label="Unit" suggestions={QUALITY_UNITS} />
          <TextField pointer={[...pointer, 'severity']} label="Severity" />
        </>,
      )}
      <TextArea pointer={[...pointer, 'description']} label="Description" />
      {(type === 'library' || getAt(data, [...pointer, 'metric']) != null) && (
        <>
          <SelectField pointer={[...pointer, 'metric']} label="Metric" options={meta.qualityMetrics} required />
          <OperatorFields pointer={pointer} />
        </>
      )}
      {type === 'sql' && <TextArea pointer={[...pointer, 'query']} label="Query" hint="Use {object} and {property} placeholders." />}
      {type === 'custom' && two(
        <>
          <TextField pointer={[...pointer, 'engine']} label="Engine" required />
          <TextArea pointer={[...pointer, 'implementation']} label="Implementation" required />
        </>,
      )}
      {type !== 'library' && type !== 'text' && type !== 'sql' && type !== 'custom' && (
        <button type="button" className="text-xs text-indigo-700" onClick={() => edit({ op: 'set', path: [...pointer, 'type'], value: 'library', deleteIfEmpty: false })}>
          Mark as library check
        </button>
      )}
    </div>
  );
}

function QualityList({ pointer }: { pointer: Pointer }) {
  return (
    <ArrayEditor pointer={pointer} label="Quality" emptyItem={{ type: 'library', metric: 'rowCount', mustBeGreaterThan: 0 }}>
      {(index) => <QualityEditor pointer={[...pointer, index]} />}
    </ArrayEditor>
  );
}

function RelationshipEditor({ pointer, propertyLevel }: { pointer: Pointer; propertyLevel: boolean }) {
  const { meta } = useContract();
  const types = meta.relationshipTypes.length ? meta.relationshipTypes : ['foreignKey'];
  return (
    <div className="space-y-3">
      <SelectField pointer={[...pointer, 'type']} label="Type" options={types} />
      {!propertyLevel && <RefField pointer={[...pointer, 'from']} label="From" required />}
      <RefField pointer={[...pointer, 'to']} label="To" required />
    </div>
  );
}

function RelationshipList({ pointer, propertyLevel }: { pointer: Pointer; propertyLevel: boolean }) {
  const { meta } = useContract();
  if (!meta.supports('relationships')) return null;
  return (
    <ArrayEditor
      pointer={pointer}
      label="Relationships"
      emptyItem={propertyLevel ? { type: 'foreignKey', to: '' } : { type: 'foreignKey', from: '', to: '' }}
    >
      {(index) => <RelationshipEditor pointer={[...pointer, index]} propertyLevel={propertyLevel} />}
    </ArrayEditor>
  );
}

function LogicalOptions({ pointer, logicalType }: { pointer: Pointer; logicalType: string }) {
  const { meta } = useContract();
  const fields = meta.logicalTypeOptions(logicalType);
  if (!fields.length) return null;
  return (
    <div className="space-y-3">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Type options</h4>
      {two(<>
        {fields.map((field) => {
          const path: Pointer = [...pointer, 'logicalTypeOptions', field.name];
          if (field.enumValues?.length) {
            return <SelectField key={field.name} pointer={path} label={labelize(field.name)} options={field.enumValues} />;
          }
          if (field.kind === 'number') return <NumberField key={field.name} pointer={path} label={labelize(field.name)} />;
          if (field.kind === 'boolean') return <BooleanField key={field.name} pointer={path} label={labelize(field.name)} />;
          if (field.kind === 'array') return <TagsField key={field.name} pointer={path} label={labelize(field.name)} />;
          return <TextField key={field.name} pointer={path} label={labelize(field.name)} />;
        })}
      </>)}
      <KeyValueList pointer={[...pointer, 'logicalTypeOptions']} label="Other type options" omit={fields.map((field) => field.name)} />
    </div>
  );
}

function PropertyEditor({ pointer, nested }: { pointer: Pointer; nested?: boolean }) {
  const { data, meta } = useContract();
  const logicalType = typeof getAt(data, [...pointer, 'logicalType']) === 'string'
    ? (getAt(data, [...pointer, 'logicalType']) as string)
    : '';
  return (
    <div className="space-y-3">
      {two(
        <>
          <TextField pointer={[...pointer, 'name']} label="Name" required />
          <TextField pointer={[...pointer, 'id']} label="ID" hint="Stable id used by references." />
          <SelectField pointer={[...pointer, 'logicalType']} label="Logical type" options={meta.logicalTypes} />
          <TextField pointer={[...pointer, 'physicalType']} label="Physical type" />
          <TextField pointer={[...pointer, 'physicalName']} label="Physical name" />
          <TextField pointer={[...pointer, 'businessName']} label="Business name" />
          <TextField pointer={[...pointer, 'classification']} label="Classification" />
          {meta.semanticTypes.length > 0 && (
            <SelectField pointer={[...pointer, 'semanticType']} label="Semantic type" options={meta.semanticTypes} />
          )}
          <NumberField pointer={[...pointer, 'primaryKeyPosition']} label="Primary key position" integer />
        </>,
      )}
      <TextArea pointer={[...pointer, 'description']} label="Description" />
      <div className="flex flex-wrap gap-4">
        <BooleanField pointer={[...pointer, 'required']} label="Required" />
        <BooleanField pointer={[...pointer, 'primaryKey']} label="Primary key" />
        <BooleanField pointer={[...pointer, 'unique']} label="Unique" />
        <BooleanField pointer={[...pointer, 'partitioned']} label="Partitioned" />
        <BooleanField pointer={[...pointer, 'criticalDataElement']} label="Critical data element" />
        <BooleanField pointer={[...pointer, 'deprecated']} label="Deprecated" />
      </div>
      <TagsField pointer={[...pointer, 'tags']} label="Tags" />
      <ExamplesField pointer={[...pointer, 'examples']} />
      <LogicalOptions pointer={pointer} logicalType={logicalType} />
      {meta.supports('propertyEnum') && (
        <ArrayEditor pointer={[...pointer, 'enum']} label="Enum" emptyItem={{ value: '' }}>
          {(index) => two(
            <>
              <AnyValueField pointer={[...pointer, 'enum', index, 'value']} label="Value" required />
              <TextField pointer={[...pointer, 'enum', index, 'label']} label="Label" />
            </>,
          )}
        </ArrayEditor>
      )}
      {meta.supports('synonyms') && (
        <ArrayEditor pointer={[...pointer, 'synonyms']} label="Synonyms" emptyItem={{ synonym: '' }}>
          {(index) => two(
            <>
              <TextField pointer={[...pointer, 'synonyms', index, 'synonym']} label="Synonym" required />
              <TextField pointer={[...pointer, 'synonyms', index, 'description']} label="Description" />
            </>,
          )}
        </ArrayEditor>
      )}
      <ElementContext pointer={[...pointer, 'context']} />
      <QualityList pointer={[...pointer, 'quality']} />
      <RelationshipList pointer={[...pointer, 'relationships']} propertyLevel />
      {logicalType === 'object' && <PropertyList pointer={[...pointer, 'properties']} nested />}
      {logicalType === 'array' && <ItemsEditor pointer={[...pointer, 'items']} />}
      {nested && null}
    </div>
  );
}

function ItemsEditor({ pointer }: { pointer: Pointer }) {
  const { data, edit } = useContract();
  const items = getAt(data, pointer);
  if (items == null) {
    return (
      <button
        type="button"
        className="text-xs text-indigo-700 underline"
        onClick={() => edit({ op: 'set', path: pointer, value: { logicalType: 'string' }, deleteIfEmpty: false })}
      >
        Define item schema
      </button>
    );
  }
  return (
    <div className="border-l-2 border-indigo-100 pl-3 space-y-2">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Array items</h4>
      <PropertyEditor pointer={pointer} nested />
    </div>
  );
}

function PropertyList({ pointer, nested }: { pointer: Pointer; nested?: boolean }) {
  const { data, edit, pendingPointer } = useContract();
  const items = Array.isArray(getAt(data, pointer)) ? (getAt(data, pointer) as Record<string, unknown>[]) : [];
  const [open, setOpen] = useState<number | null>(nested ? 0 : null);
  const key = pointerKey(pointer);

  useEffect(() => {
    if (!pendingPointer?.startsWith(`${key}/`)) return;
    const index = Number(pendingPointer.slice(key.length + 1).split('/')[0]);
    if (!Number.isNaN(index)) setOpen(index);
  }, [pendingPointer, key]);

  return (
    <div className="space-y-2" data-pointer={key}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-800">{nested ? 'Nested properties' : 'Properties'}</h3>
        <button
          type="button"
          className="text-xs px-2.5 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
          onClick={() => {
            edit({ op: 'append', path: pointer, value: { name: 'new_property', logicalType: 'string' } });
            setOpen(items.length);
          }}
        >
          Add property
        </button>
      </div>
      <FieldErrors pointer={pointer} />
      {items.length === 0 && <p className="text-xs text-slate-400">No properties yet.</p>}
      {nested ? (
        items.map((item, index) => (
          <div key={index} className="border-l-2 border-slate-200 pl-3 space-y-2">
            <div className="flex justify-between">
              <span className="text-xs font-medium text-slate-600">{String(item.name ?? `Property ${index + 1}`)}</span>
              <button type="button" className="text-[11px] text-slate-500" onClick={() => edit({ op: 'delete', path: [...pointer, index] })}>Remove</button>
            </div>
            <PropertyEditor pointer={[...pointer, index]} nested />
          </div>
        ))
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Required</th>
                <th className="px-3 py-2 font-medium">Key</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <Fragment key={index}>
                  <tr
                    className="border-t border-slate-100 cursor-pointer hover:bg-indigo-50/50"
                    onClick={() => setOpen(open === index ? null : index)}
                  >
                    <td className="px-3 py-2 font-medium text-slate-800">{String(item.name ?? '')}</td>
                    <td className="px-3 py-2 text-slate-600">{String(item.logicalType ?? '')}</td>
                    <td className="px-3 py-2">{item.required === true ? 'Yes' : ''}</td>
                    <td className="px-3 py-2">{item.primaryKey === true ? 'PK' : ''}</td>
                  </tr>
                  {open === index && (
                    <tr key={`open-${index}`} className="border-t border-slate-100">
                      <td colSpan={4} className="px-3 py-3 bg-slate-50">
                        <div className="flex justify-end mb-2">
                          <button type="button" className="text-[11px] text-slate-500" onClick={() => edit({ op: 'delete', path: [...pointer, index] })}>Remove property</button>
                        </div>
                        <PropertyEditor pointer={[...pointer, index]} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ObjectEditor({ index, onBack }: { index: number; onBack: () => void }) {
  const pointer: Pointer = ['schema', index];
  const { meta } = useContract();
  return (
    <div className={card}>
      <button type="button" className="text-xs text-indigo-700 hover:underline" onClick={onBack}>All objects</button>
      <h2 className="text-base font-semibold text-slate-900">Schema object {index + 1}</h2>
      {two(
        <>
          <TextField pointer={[...pointer, 'name']} label="Name" required />
          <TextField pointer={[...pointer, 'id']} label="ID" />
          <TextField pointer={[...pointer, 'physicalName']} label="Physical name" />
          <TextField pointer={[...pointer, 'physicalType']} label="Physical type" />
          <TextField pointer={[...pointer, 'businessName']} label="Business name" />
        </>,
      )}
      <TextArea pointer={[...pointer, 'description']} label="Description" />
      <TextArea pointer={[...pointer, 'dataGranularityDescription']} label="Data granularity" />
      <TagsField pointer={[...pointer, 'tags']} label="Tags" />
      <ElementContext pointer={[...pointer, 'context']} />
      {meta.supports('synonyms') && (
        <ArrayEditor pointer={[...pointer, 'synonyms']} label="Synonyms" emptyItem={{ synonym: '' }}>
          {(i) => <TextField pointer={[...pointer, 'synonyms', i, 'synonym']} label="Synonym" required />}
        </ArrayEditor>
      )}
      <PropertyList pointer={[...pointer, 'properties']} />
      <QualityList pointer={[...pointer, 'quality']} />
      <RelationshipList pointer={[...pointer, 'relationships']} propertyLevel={false} />
    </div>
  );
}

export function SchemaSection() {
  const { data, edit, section, navigate, meta } = useContract();
  const objects = Array.isArray(getAt(data, ['schema'])) ? (getAt(data, ['schema']) as Record<string, unknown>[]) : [];
  const parts = section.split('/');
  const requested = parts[0] === 'schema' && parts[1] !== undefined && parts[1] !== '' ? Number(parts[1]) : null;
  const stale = requested != null && (Number.isNaN(requested) || requested < 0 || requested >= objects.length);
  const [tab, setTab] = useState<'list' | 'diagram'>('list');

  if (requested != null && !stale) {
    return <ObjectEditor index={requested} onBack={() => navigate('edit', 'schema')} />;
  }

  return (
    <div className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">Schema</h2>
        <div className="flex items-center gap-2">
          {meta.supports('relationships') && (
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs">
              <button type="button" className={tab === 'list' ? 'px-2 py-1 rounded-md bg-slate-900 text-white' : 'px-2 py-1 text-slate-600'} onClick={() => setTab('list')}>List</button>
              <button type="button" className={tab === 'diagram' ? 'px-2 py-1 rounded-md bg-slate-900 text-white' : 'px-2 py-1 text-slate-600'} onClick={() => setTab('diagram')}>Diagram</button>
            </div>
          )}
          <button
            type="button"
            className="text-xs px-2.5 py-1 rounded-lg bg-indigo-600 text-white"
            onClick={() => {
              edit({ op: 'append', path: ['schema'], value: { name: 'new_object' } });
              navigate('edit', `schema/${objects.length}`);
            }}
          >
            Add object
          </button>
        </div>
      </div>
      {stale && <p className="text-xs text-amber-700">That object is no longer in the contract.</p>}
      <FieldErrors pointer={['schema']} />
      {tab === 'diagram' && meta.supports('relationships') ? (
        <DiagramSlot />
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {objects.length === 0 && <li className="px-3 py-4 text-sm text-slate-400">No schema objects yet.</li>}
          {objects.map((obj, index) => (
            <li key={index}>
              <button
                type="button"
                className="w-full text-left px-3 py-3 hover:bg-indigo-50"
                onClick={() => navigate('edit', `schema/${index}`)}
              >
                <span className="font-medium text-slate-800">{String(obj.name ?? `Object ${index + 1}`)}</span>
                <span className="ml-2 text-xs text-slate-400">{Array.isArray(obj.properties) ? `${obj.properties.length} properties` : 'no properties'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DiagramSlot() {
  const [Diagram, setDiagram] = useState<ComponentType | null>(null);
  useEffect(() => {
    let cancelled = false;
    import('../preview/SchemaDiagram').then((mod) => {
      if (!cancelled) setDiagram(() => mod.default);
    });
    return () => { cancelled = true; };
  }, []);
  if (!Diagram) return <p className="text-sm text-slate-500">Loading diagram…</p>;
  return <Diagram />;
}

const SERVER_BASE = new Set(['id', 'server', 'type', 'description', 'environment', 'roles', 'customProperties']);

export function ServersSection() {
  const { data, meta } = useContract();
  return (
    <ArrayEditor pointer={['servers']} label="Servers" emptyItem={{ server: 'server', type: meta.serverTypes[0] ?? 'custom' }}>
      {(index) => {
        const pointer: Pointer = ['servers', index];
        const type = typeof getAt(data, [...pointer, 'type']) === 'string' ? (getAt(data, [...pointer, 'type']) as string) : '';
        const fields = meta.serverFields(type);
        const known = new Set([...SERVER_BASE, ...fields.map((field) => field.name)]);
        const obj = getAt(data, pointer);
        const extras = isRecord(obj)
          ? Object.keys(obj).filter((key) => !known.has(key) && (typeof obj[key] === 'string' || typeof obj[key] === 'number' || typeof obj[key] === 'boolean'))
          : [];
        return (
          <div className="space-y-3">
            {two(
              <>
                <TextField pointer={[...pointer, 'server']} label="Server" required />
                <SelectField pointer={[...pointer, 'type']} label="Type" options={meta.serverTypes} required />
                <TextField pointer={[...pointer, 'description']} label="Description" />
                <TextField pointer={[...pointer, 'environment']} label="Environment" />
                <TextField pointer={[...pointer, 'id']} label="ID" />
                {fields.map((field) => (
                  field.type === 'integer' || field.type === 'number' ? (
                    <NumberField
                      key={field.name}
                      pointer={[...pointer, field.name]}
                      label={labelize(field.name)}
                      required={field.required}
                      integer={field.type === 'integer'}
                    />
                  ) : field.type === 'boolean' ? (
                    <BooleanField key={field.name} pointer={[...pointer, field.name]} label={labelize(field.name)} />
                  ) : field.enumValues?.length ? (
                    <SelectField key={field.name} pointer={[...pointer, field.name]} label={labelize(field.name)} options={field.enumValues} required={field.required} />
                  ) : (
                    <TextField key={field.name} pointer={[...pointer, field.name]} label={labelize(field.name)} required={field.required} />
                  )
                ))}
                {extras.map((key) => <TextField key={key} pointer={[...pointer, key]} label={labelize(key)} />)}
              </>,
            )}
            {isRecord(obj) && obj.roles != null && (
              <p className="text-[11px] text-slate-400">Role bindings on this server stay in the contract text.</p>
            )}
          </div>
        );
      }}
    </ArrayEditor>
  );
}

function MemberList({ pointer }: { pointer: Pointer }) {
  return (
    <ArrayEditor pointer={pointer} label="Members" emptyItem={{ username: 'user' }}>
      {(index) => two(
        <>
          <TextField pointer={[...pointer, index, 'username']} label="Username" required />
          <TextField pointer={[...pointer, index, 'name']} label="Name" />
          <TextField pointer={[...pointer, index, 'role']} label="Role" />
          <TextField pointer={[...pointer, index, 'description']} label="Description" />
          <TextField pointer={[...pointer, index, 'dateIn']} label="Date in" />
          <TextField pointer={[...pointer, index, 'dateOut']} label="Date out" />
        </>,
      )}
    </ArrayEditor>
  );
}

export function TeamSection() {
  const { data, edit, meta } = useContract();
  const team = getAt(data, ['team']);
  if (team == null) {
    return (
      <div className={card}>
        <h2 className="text-base font-semibold text-slate-900">Team</h2>
        <button
          type="button"
          className="text-xs px-2.5 py-1 rounded-lg bg-indigo-600 text-white"
          onClick={() => edit({
            op: 'set',
            path: ['team'],
            value: meta.supports('teamObject') ? { name: '', members: [] } : [],
            deleteIfEmpty: false,
          })}
        >
          Add team
        </button>
      </div>
    );
  }
  if (Array.isArray(team)) {
    return (
      <div className={card}>
        <h2 className="text-base font-semibold text-slate-900">Team</h2>
        <p className="text-xs text-amber-700">This contract uses the deprecated member array.</p>
        {meta.supports('teamObject') && (
          <button
            type="button"
            className="text-xs px-2.5 py-1 rounded-lg border border-indigo-200 text-indigo-800"
            onClick={() => edit({ op: 'set', path: ['team'], value: { members: team }, deleteIfEmpty: false })}
          >
            Convert to team object
          </button>
        )}
        <MemberList pointer={['team']} />
      </div>
    );
  }
  return (
    <div className={card}>
      <h2 className="text-base font-semibold text-slate-900">Team</h2>
      {two(
        <>
          <TextField pointer={['team', 'name']} label="Name" />
          <TextField pointer={['team', 'id']} label="ID" />
        </>,
      )}
      <TextArea pointer={['team', 'description']} label="Description" />
      <MemberList pointer={['team', 'members']} />
    </div>
  );
}

export function RolesSection() {
  return (
    <ArrayEditor pointer={['roles']} label="Roles" emptyItem={{ role: 'reader', access: 'read' }}>
      {(index) => two(
        <>
          <TextField pointer={['roles', index, 'role']} label="Role" required />
          <TextField pointer={['roles', index, 'access']} label="Access" suggestions={ACCESS_SUGGESTIONS} />
          <TextField pointer={['roles', index, 'description']} label="Description" />
          <TextField pointer={['roles', index, 'firstLevelApprovers']} label="First approvers" />
          <TextField pointer={['roles', index, 'secondLevelApprovers']} label="Second approvers" />
        </>,
      )}
    </ArrayEditor>
  );
}

export function SlaSection() {
  const { data } = useContract();
  return (
    <div className={card}>
      <ArrayEditor pointer={['slaProperties']} label="SLA properties" emptyItem={{ property: 'latency', value: 1, unit: 'd' }}>
        {(index) => {
          const pointer: Pointer = ['slaProperties', index];
          return (
            <div className="space-y-3">
              {two(
                <>
                  <TextField pointer={[...pointer, 'property']} label="Property" required />
                  <AnyValueField pointer={[...pointer, 'value']} label="Value" required />
                  <TextField pointer={[...pointer, 'unit']} label="Unit" suggestions={SLA_UNITS} />
                  <TextField pointer={[...pointer, 'element']} label="Element" />
                  <TextField pointer={[...pointer, 'driver']} label="Driver" />
                </>,
              )}
              <TextArea pointer={[...pointer, 'description']} label="Description" />
              {getAt(data, [...pointer, 'valueExt']) != null && (
                <AnyValueField pointer={[...pointer, 'valueExt']} label="Extended value" />
              )}
            </div>
          );
        }}
      </ArrayEditor>
      <TextField pointer={['slaDefaultElement']} label="Default element" hint="Deprecated. Removed in v4." />
    </div>
  );
}

export function SupportSection() {
  return (
    <ArrayEditor pointer={['support']} label="Support" emptyItem={{ channel: '#help', tool: 'slack', scope: 'interactive' }}>
      {(index) => two(
        <>
          <TextField pointer={['support', index, 'channel']} label="Channel" required />
          <TextField pointer={['support', index, 'tool']} label="Tool" suggestions={SUPPORT_TOOLS} />
          <TextField pointer={['support', index, 'scope']} label="Scope" suggestions={SUPPORT_SCOPES} />
          <TextField pointer={['support', index, 'url']} label="URL" />
          <TextField pointer={['support', index, 'description']} label="Description" />
        </>,
      )}
    </ArrayEditor>
  );
}

export function PricingSection() {
  return (
    <div className={card}>
      <h2 className="text-base font-semibold text-slate-900">Pricing</h2>
      {two(
        <>
          <NumberField pointer={['price', 'priceAmount']} label="Amount" />
          <TextField pointer={['price', 'priceCurrency']} label="Currency" />
          <TextField pointer={['price', 'priceUnit']} label="Unit" suggestions={PRICE_UNITS} />
        </>,
      )}
    </div>
  );
}

export function CustomSection() {
  return (
    <ArrayEditor pointer={['customProperties']} label="Custom properties" emptyItem={{ property: 'key', value: '' }}>
      {(index) => two(
        <>
          <TextField pointer={['customProperties', index, 'property']} label="Property" required />
          <AnyValueField pointer={['customProperties', index, 'value']} label="Value" required />
          <TextField pointer={['customProperties', index, 'description']} label="Description" />
          <TextField pointer={['customProperties', index, 'vendor']} label="Vendor" />
        </>,
      )}
    </ArrayEditor>
  );
}
