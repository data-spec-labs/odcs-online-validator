import type { ReactNode } from 'react';
import { getAt } from '../../lib/pointer';
import { useContract } from '../useContract';
import SchemaDiagram from './SchemaDiagram';

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function text(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

export default function ContractPreview() {
  const { data, parseError, legacy, input, meta, navigate } = useContract();

  if (!input.trim()) {
    return <Empty title="Nothing to preview" body="Paste a contract or load an example, then open Preview." />;
  }
  if (parseError) {
    return <Empty title="Cannot preview this text" body="The contract does not parse as YAML or JSON. Fix it in Validate mode." />;
  }
  if (legacy || !isRecord(data)) {
    return <Empty title="Preview is for ODCS v3" body="v2.2 contracts stay in Validate mode. v3 contracts render here as a read-only document." />;
  }

  const name = text(data.name) || text(data.id) || 'Untitled contract';
  const team = data.team;
  const teamName = isRecord(team) ? text(team.name) : Array.isArray(team) ? 'Member list' : '';
  const description = isRecord(data.description) ? data.description : null;
  const schema = Array.isArray(data.schema) ? data.schema.filter(isRecord) : [];

  return (
    <div className="space-y-4">
      <article data-print-root className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <header className="px-5 py-5 bg-slate-900 text-white">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-slate-300">{text(data.apiVersion) || 'ODCS'} · {text(data.kind) || 'DataContract'}</p>
              <h2 className="text-xl font-semibold mt-1">{name}</h2>
              <p className="text-sm text-slate-300 mt-1 font-mono">{text(data.id)}</p>
            </div>
            <button type="button" className="no-print text-xs px-3 py-1.5 rounded-lg bg-white text-slate-800" onClick={() => window.print()}>
              Print
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {text(data.version) && <Pill>{text(data.version)}</Pill>}
            {text(data.status) && <Pill>{text(data.status)}</Pill>}
            {text(data.domain) && <Pill>Domain {text(data.domain)}</Pill>}
            {text(data.tenant) && <Pill>Tenant {text(data.tenant)}</Pill>}
            {teamName && <Pill>Team {teamName}</Pill>}
          </div>
        </header>

        {description && (text(description.purpose) || text(description.limitations) || text(description.usage)) && (
          <Block title="Description" section="description">
            {text(description.purpose) && <p><span className="font-medium text-slate-700">Purpose. </span>{text(description.purpose)}</p>}
            {text(description.limitations) && <p><span className="font-medium text-slate-700">Limitations. </span>{text(description.limitations)}</p>}
            {text(description.usage) && <p><span className="font-medium text-slate-700">Usage. </span>{text(description.usage)}</p>}
          </Block>
        )}

        {isRecord(data.context) || typeof data.context === 'string' ? (
          <Block title="Context" section="context">
            <p className="whitespace-pre-wrap">{typeof data.context === 'string' ? data.context : text(data.context.instructions)}</p>
          </Block>
        ) : null}

        {schema.length > 0 && (
          <Block title="Schema" section="schema">
            <div className="space-y-4">
              {schema.map((obj, index) => (
                <div key={index}>
                  <button type="button" className="no-print text-sm font-semibold text-indigo-800 hover:underline" onClick={() => navigate('edit', `schema/${index}`)}>
                    {text(obj.name) || `Object ${index + 1}`}
                  </button>
                  <span className="ml-2 text-xs text-slate-400">{text(obj.physicalType)}</span>
                  {text(obj.description) && <p className="text-sm text-slate-600 mt-1">{text(obj.description)}</p>}
                  <PropertyTable properties={obj.properties} />
                  <QualityList quality={obj.quality} />
                </div>
              ))}
            </div>
          </Block>
        )}

        {Array.isArray(data.servers) && data.servers.length > 0 && (
          <Block title="Servers" section="servers">
            <ul className="space-y-2">
              {data.servers.filter(isRecord).map((server, index) => (
                <li key={index} className="text-sm">
                  <span className="font-medium">{text(server.server)}</span>
                  <span className="text-slate-500"> · {text(server.type)}</span>
                  {text(server.host) && <span className="text-slate-500"> · {text(server.host)}{server.port != null ? `:${text(server.port)}` : ''}</span>}
                  {text(server.environment) && <span className="ml-2 text-xs rounded bg-slate-100 px-1.5 py-0.5">{text(server.environment)}</span>}
                </li>
              ))}
            </ul>
          </Block>
        )}

        {Array.isArray(data.slaProperties) && data.slaProperties.length > 0 && (
          <Block title="SLA" section="sla">
            <ul className="text-sm space-y-1">
              {data.slaProperties.filter(isRecord).map((item, index) => (
                <li key={index}>{text(item.property)}: {text(item.value)} {text(item.unit)}</li>
              ))}
            </ul>
          </Block>
        )}

        {(isRecord(team) || Array.isArray(team)) && (
          <Block title="Team" section="team">
            {isRecord(team) && text(team.description) && <p className="mb-2">{text(team.description)}</p>}
            <MemberList members={isRecord(team) ? team.members : team} />
          </Block>
        )}

        {Array.isArray(data.roles) && data.roles.length > 0 && (
          <Block title="Roles" section="roles">
            <ul className="text-sm space-y-1">
              {data.roles.filter(isRecord).map((role, index) => (
                <li key={index}><span className="font-medium">{text(role.role)}</span>{text(role.access) && <span className="text-slate-500"> · {text(role.access)}</span>}</li>
              ))}
            </ul>
          </Block>
        )}

        {Array.isArray(data.support) && data.support.length > 0 && (
          <Block title="Support" section="support">
            <ul className="text-sm space-y-1">
              {data.support.filter(isRecord).map((item, index) => (
                <li key={index}>{text(item.channel)}{text(item.tool) && ` · ${text(item.tool)}`}{text(item.scope) && ` · ${text(item.scope)}`}</li>
              ))}
            </ul>
          </Block>
        )}

        {isRecord(data.price) && (data.price.priceAmount != null || text(data.price.priceCurrency)) && (
          <Block title="Pricing" section="pricing">
            <p className="text-sm">{text(data.price.priceAmount)} {text(data.price.priceCurrency)} {text(data.price.priceUnit) && `/ ${text(data.price.priceUnit)}`}</p>
          </Block>
        )}

        {Array.isArray(data.customProperties) && data.customProperties.length > 0 && (
          <Block title="Custom properties" section="custom">
            <ul className="text-sm space-y-1">
              {data.customProperties.filter(isRecord).map((item, index) => (
                <li key={index}><span className="font-medium">{text(item.property)}</span>: {text(item.value) || JSON.stringify(item.value)}</li>
              ))}
            </ul>
          </Block>
        )}
      </article>

      {meta.supports('relationships') && schema.length > 0 && (
        <section className="no-print space-y-2">
          <h3 className="text-sm font-semibold text-slate-800">Schema diagram</h3>
          <SchemaDiagram />
        </section>
      )}
    </div>
  );
}

function Block({ title, section, children }: { title: string; section: string; children: ReactNode }) {
  const { errorIndex, navigate } = useContract();
  const count = errorIndex.countForSection(section);
  return (
    <section className="border-t border-slate-100 px-5 py-4 space-y-2 text-sm text-slate-700">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {count > 0 && (
          <button type="button" className="no-print text-[11px] rounded-full bg-red-100 text-red-700 px-2 py-0.5" onClick={() => navigate('edit', section)}>
            {count} error{count === 1 ? '' : 's'}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function PropertyTable({ properties }: { properties: unknown }) {
  if (!Array.isArray(properties) || properties.length === 0) return null;
  const rows = properties.filter(isRecord);
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full text-sm border border-slate-200">
        <thead className="bg-slate-50 text-left text-xs text-slate-500">
          <tr>
            <th className="px-2 py-1.5 font-medium">Property</th>
            <th className="px-2 py-1.5 font-medium">Type</th>
            <th className="px-2 py-1.5 font-medium">Flags</th>
            <th className="px-2 py-1.5 font-medium">Classification</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((prop, index) => (
            <tr key={index} className="border-t border-slate-100 align-top">
              <td className="px-2 py-1.5">
                <div className="font-medium text-slate-800">{text(prop.name)}</div>
                {text(prop.description) && <div className="text-xs text-slate-500">{text(prop.description)}</div>}
                <QualityList quality={prop.quality} />
              </td>
              <td className="px-2 py-1.5 text-slate-600">{text(prop.logicalType)}{text(prop.physicalType) && <span className="block text-xs text-slate-400">{text(prop.physicalType)}</span>}</td>
              <td className="px-2 py-1.5 space-x-1">
                {prop.primaryKey === true && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">PK</span>}
                {prop.required === true && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">Required</span>}
              </td>
              <td className="px-2 py-1.5">{text(prop.classification)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function QualityList({ quality }: { quality: unknown }) {
  if (!Array.isArray(quality) || quality.length === 0) return null;
  return (
    <ul className="mt-1 text-xs text-slate-500 list-disc pl-4">
      {quality.filter(isRecord).map((rule, index) => (
        <li key={index}>{text(rule.description) || text(rule.metric) || text(rule.type) || 'Quality rule'}</li>
      ))}
    </ul>
  );
}

function MemberList({ members }: { members: unknown }) {
  if (!Array.isArray(members)) return null;
  return (
    <ul className="text-sm space-y-1">
      {members.filter(isRecord).map((member, index) => (
        <li key={index}>{text(member.username) || text(member.name)}{text(member.role) && <span className="text-slate-500"> · {text(member.role)}</span>}</li>
      ))}
    </ul>
  );
}

function Pill({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-white/10 px-2 py-0.5">{children}</span>;
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <p className="text-sm text-slate-600 mt-2">{body}</p>
    </div>
  );
}
