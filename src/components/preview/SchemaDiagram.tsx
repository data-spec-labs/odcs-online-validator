import { useMemo } from 'react';
import dagre from '@dagrejs/dagre';
import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { buildSchemaGraph, type GraphEdge, type GraphNode, type PropRow } from '../../lib/schemaGraph';
import { getAt } from '../../lib/pointer';
import { useContract } from '../useContract';

type FlowData = {
  title: string;
  rows: PropRow[];
  index: number | null;
};

type ObjectNode = Node<FlowData, 'object'>;
type ExternalNode = Node<FlowData, 'external'>;

function ObjectNodeView({ data }: NodeProps<ObjectNode>) {
  return (
    <div className="rounded-lg border border-slate-300 bg-white shadow-sm text-xs min-w-[220px] max-w-[260px]">
      <Handle type="target" position={Position.Left} />
      <div className="px-2 py-1.5 font-semibold text-slate-900 bg-indigo-50 border-b border-slate-200 rounded-t-lg">{data.title}</div>
      <ul>
        {data.rows.length === 0 && <li className="px-2 py-1 text-slate-400">No properties</li>}
        {data.rows.map((row) => (
          <li key={row.name} className="px-2 py-0.5 flex items-center justify-between gap-3 border-b border-slate-100 last:border-0">
            <span className="text-slate-800 truncate">
              {row.pk && <span className="mr-1 rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-800">PK</span>}
              {row.name}
            </span>
            <span className="text-slate-400 shrink-0">{row.type}</span>
          </li>
        ))}
      </ul>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

function ExternalNodeView({ data }: NodeProps<ExternalNode>) {
  return (
    <div className="rounded-lg border border-dashed border-slate-400 bg-slate-50 px-3 py-2 text-xs text-slate-600 max-w-[220px]">
      <Handle type="target" position={Position.Left} />
      <div className="font-medium break-all">{data.title}</div>
      <div className="text-[10px] uppercase tracking-wide text-slate-400">External</div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const nodeTypes = { object: ObjectNodeView, external: ExternalNodeView };

function layout(model: { nodes: GraphNode[]; edges: GraphEdge[] }) {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', nodesep: 48, ranksep: 72 });
  const sized = model.nodes.map((node) => ({
    node,
    width: 240,
    height: node.external ? 56 : 40 + Math.max(node.rows.length, 1) * 22,
  }));
  for (const item of sized) g.setNode(item.node.id, { width: item.width, height: item.height });
  for (const edge of model.edges) {
    if (g.hasNode(edge.source) && g.hasNode(edge.target)) g.setEdge(edge.source, edge.target);
  }
  dagre.layout(g);
  return {
    nodes: sized.map((item) => {
      const pos = g.node(item.node.id);
      return {
        id: item.node.id,
        type: item.node.external ? 'external' : 'object',
        position: { x: (pos?.x ?? 0) - item.width / 2, y: (pos?.y ?? 0) - item.height / 2 },
        data: {
          title: item.node.title,
          rows: item.node.rows,
          index: item.node.index,
        },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
      } satisfies Node;
    }),
    edges: model.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: edge.label,
    })),
  };
}

export default function SchemaDiagram() {
  const { data, meta, navigate } = useContract();
  const schema = getAt(data, ['schema']);
  const model = useMemo(() => buildSchemaGraph(schema), [schema]);
  const flow = useMemo(() => layout(model), [model]);

  if (!meta.supports('relationships')) return null;
  if (!model.nodes.length) {
    return <p className="text-sm text-slate-500">Add a schema object to see the diagram.</p>;
  }

  return (
    <div className="h-[32rem] w-full rounded-xl border border-slate-200 bg-slate-50 no-print">
      <ReactFlow
        nodes={flow.nodes}
        edges={flow.edges}
        nodeTypes={nodeTypes}
        fitView
        nodesConnectable={false}
        onNodeClick={(_, node) => {
          const index = (node.data as FlowData).index;
          if (index != null) navigate('edit', `schema/${index}`);
        }}
        proOptions={{ hideAttribution: false }}
      >
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  );
}
