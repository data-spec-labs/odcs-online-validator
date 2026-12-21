export const EXAMPLE_MINIMAL = `apiVersion: v3.2.0
kind: DataContract
id: 53581432-6c55-4ba2-a65f-72344a91553a
name: orders_v1
version: 1.0.0
status: active
domain: commerce
tenant: AcmeCorp
description:
  purpose: Core order data for analytics.
  limitations: No PII included.
`;

export const EXAMPLE_FULL = `apiVersion: v3.2.0
kind: DataContract
id: 7a1b2c3d-4e5f-6789-abcd-ef0123456789
name: payments_v2
version: 2.1.0
status: active
domain: finance
tenant: ClimateQuantumInc

context:
  instructions: Treat amounts as settlement currency. Do not infer a currency when it is missing.
  constraints:
    - constraint: Do not use this contract to reconstruct cardholder identity.

description:
  purpose: Views built on top of the seller payment tables.
  limitations: Cannot be used in conjunction with days with full moons.
  usage: Twice a day, preferable before meals.

servers:
  - server: prod-postgres
    type: postgres
    host: db.example.com
    port: 5432
    database: payments_db
    schema: pp_access_views
    environment: prod

schema:
  - id: payments_tbl
    name: payments
    physicalName: tbl_payments
    physicalType: table
    description: Core payment transactions
    tags: [finance, payments]
    properties:
      - id: payment_id_prop
        name: payment_id
        primaryKey: true
        primaryKeyPosition: 1
        logicalType: string
        physicalType: varchar(36)
        required: true
        description: Unique payment identifier
        classification: restricted
      - id: amount_prop
        name: amount
        logicalType: number
        physicalType: decimal(18,2)
        required: true
        description: Payment amount
        classification: public
        quality:
          - metric: nullValues
            mustBe: 0
            description: Amount must not be null
      - id: currency_prop
        name: currency
        logicalType: string
        physicalType: varchar(3)
        required: true
        description: ISO 4217 currency code
        classification: public
        enum:
          - value: USD
            label: US Dollar
          - value: EUR
            label: Euro
    relationships:
      - type: foreignKey
        from: payments.currency
        to: currencies.code
    quality:
      - metric: rowCount
        mustBeGreaterThan: 1000
        description: Table must have data
  - id: currencies_tbl
    name: currencies
    physicalType: table
    description: ISO currency reference
    properties:
      - id: code_prop
        name: code
        logicalType: string
        primaryKey: true
        required: true

price:
  priceAmount: 9.95
  priceCurrency: USD
  priceUnit: megabyte

team:
  name: payments-team
  members:
    - username: jsmith
      role: Owner
      dateIn: "2024-01-01"
    - username: alee
      role: Data Steward
      dateIn: "2024-03-15"

roles:
  - role: analyst_read
    access: read
    firstLevelApprovers: Team Lead
    secondLevelApprovers: Data Owner

slaProperties:
  - property: latency
    value: 4
    unit: d
  - property: retention
    value: 3
    unit: y
  - property: generalAvailability
    value: "2024-01-01T00:00:00Z"

support:
  - channel: "#payments-help"
    tool: slack
    scope: interactive

tags:
  - finance
  - payments

contractCreatedTs: "2024-09-17T11:58:08Z"
`;

export const EXAMPLE_INVALID = `apiVersion: v3.2.0
kind: DataContract
# Missing required fields: id, version
name: broken_contract
unknownTopLevelField: this will fail strict validation
`;

export const EXAMPLES = [
  { label: 'Minimal valid contract', value: EXAMPLE_MINIMAL },
  { label: 'Full contract (schema + quality + SLA)', value: EXAMPLE_FULL },
  { label: 'Invalid contract (to see errors)', value: EXAMPLE_INVALID },
];

export function blankContract(): string {
  const id = globalThis.crypto?.randomUUID?.() ?? '00000000-0000-4000-8000-000000000000';
  return `apiVersion: v3.2.0
kind: DataContract
id: ${id}
version: 1.0.0
status: draft
`;
}
