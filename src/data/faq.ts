export interface FaqItem {
  q: string;
  a: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    q: 'What is the Open Data Contract Standard (ODCS)?',
    a: 'ODCS is an open specification (Apache 2.0 license) maintained by the Bitol / LF AI & Data Foundation. It defines a machine-readable YAML or JSON format for formalising the agreement between data producers and consumers — covering schema, quality rules, SLA, team ownership, IAM roles, pricing, and server infrastructure.',
  },
  {
    q: 'What ODCS versions does this validator support?',
    a: 'v3.2.0 (latest), v3.1.0, v3.0.2, v3.0.1, v3.0.0, and v2.2.2/v2.2.1/v2.2.0 (legacy). The validator reads the apiVersion field from your contract and automatically selects the matching bundled JSON Schema.',
  },
  {
    q: 'Why does my contract fail with "additional properties" errors?',
    a: 'ODCS v3.1.0 introduced strict JSON Schema validation — additionalProperties: false at the root level and most nested objects. Any field not defined in the standard will be rejected. Move custom fields into a customProperties array. For example: customProperties: [{property: myField, value: myValue}].',
  },
  {
    q: 'Can I use JSON instead of YAML for my ODCS contract?',
    a: 'Yes — ODCS supports both formats equally. The validator auto-detects JSON or YAML. JSON is useful for programmatic generation or API transport; YAML is the more popular choice for human-authored contracts.',
  },
  {
    q: 'Is my contract data sent to a server?',
    a: 'Validation runs entirely in your browser. The contract is not uploaded. A draft may be kept in this browser’s local storage so a refresh does not discard it. Clear removes that draft. The validator does not log the contract.',
  },
  {
    q: 'Can I edit a contract without writing YAML?',
    a: 'Yes. Switch to Edit to change fundamentals, description, schema, quality, servers, team, roles, SLA, support, pricing, and custom properties in forms. The YAML or JSON text stays the source of truth, and validation keeps running. Visual editing supports ODCS v3. v2.2 contracts stay in the text editor.',
  },
  {
    q: 'Can I preview a contract before sharing it?',
    a: 'Preview shows a read-only document: identity, description, schema tables, quality, servers, SLA, team, roles, support, and pricing. For v3.1 and later, a schema diagram draws foreign-key relationships. You can print that view to PDF. Sections with validation errors are marked.',
  },
  {
    q: 'The validator shows a version warning. What does that mean?',
    a: 'If your contract\'s apiVersion is not in the supported list (or is missing), the validator falls back to the latest schema (v3.2.0) and shows a soft warning. Your contract is still validated — the warning just informs you that an exact schema match was not found.',
  },
  {
    q: 'What is the difference between apiVersion and version in ODCS?',
    a: 'apiVersion is the ODCS standard version — it identifies which version of the specification your contract follows (e.g. v3.2.0). version is the contract\'s own semver version, tracking how the contract itself has changed over time (e.g. 1.3.0). They are completely independent fields.',
  },
  {
    q: 'Where can I learn more about writing ODCS contracts?',
    a: 'The official documentation is at https://bitol-io.github.io/open-data-contract-standard/v3.2.0/. The specification is split into sections for Fundamentals, Schema, References, Data Quality, SLA, Servers, Team, Roles, Support, Pricing, and Custom Properties. The GitHub repository at https://github.com/bitol-io/open-data-contract-standard also has many example contracts.',
  },
];
