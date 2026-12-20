// Unpacking a bild node's patch into the instrument's graph, before compiling (see audio/nodes/bild.js).
//
// node.patch = {
//   nodes: [{ id, type, params?, ports?, x?, y? }],                 // building blocks
//   connections: [['osc1.out', 'filt.in'], ['vca.out', 'out']],   // 'out' (no port) is the patch's output: the bild node's out
//   macros: [{ label: 'Cut', targets: [{ node: 'filt', param: 'cutoff', lo: 200, hi: 8000 }] }],   // macro k is the node's m(k+1)
// }
//
// The blocks become nodes "<bild>/<block>" (so their parameters live at instrument.<bild>/<block>.<param>); a wire from the bild node's
// out comes from what the patch sends to 'out'; the bild node becomes a bildmacros node with the same id (its m1..m8 keep their place),
// and each macro target is a range node "<bild>/~m<k>.<n>" from that macro into the block's parameter port, lo and hi in the parameter's
// units. A patch has no loops (the compiler refuses a cycle) and holds no bild node or instrument output of its own.
export const PATCH_OUT = 'out';
const FORBIDDEN = new Set(['bild', 'bildmacros', 'out', 'voices', 'tempo']);

export const blockId = (bild, block) => `${bild}/${block}`;

export function expandBuilders(desc, nodeTypes) {
  if (!desc.nodes.some(n => n.type === 'bild')) return desc;
  const nodes = [], connections = [];
  const outOf = new Map();   // bild id -> where its out comes from (inside the patch)
  for (const n of desc.nodes) {
    if (n.type !== 'bild') { nodes.push(n); continue; }
    const patch = n.patch ?? {}, id = n.id;
    const { patch: _patch, ...rest } = n;
    nodes.push({ ...rest, type: 'bildmacros' });   // (its parameters, and any ports given to them, stay)
    const blocks = patch.nodes ?? [];
    const ports = new Map(blocks.map(b => [b.id, [...(b.ports ?? [])]]));
    for (const b of blocks) {
      if (FORBIDDEN.has(b.type)) throw new Error(`a bild patch cannot hold a "${b.type}" node (in "${id}")`);
      if (!nodeTypes[b.type]) throw new Error(`unknown node type "${b.type}" in bild "${id}"`);
    }
    const sources = [];
    for (const [from, to] of patch.connections ?? []) {
      const [fromBlock, fromPort] = from.split('.');
      if (to === PATCH_OUT) { sources.push(`${blockId(id, fromBlock)}.${fromPort}`); continue; }
      const [toBlock, toPort] = to.split('.');
      connections.push([`${blockId(id, fromBlock)}.${fromPort}`, `${blockId(id, toBlock)}.${toPort}`]);
    }
    outOf.set(id, sources);
    (patch.macros ?? []).forEach((macro, k) => {
      if (k >= 8) return;
      (macro.targets ?? []).forEach((t, i) => {
        if (!ports.has(t.node)) throw new Error(`macro ${k + 1} of bild "${id}" names no block "${t.node}"`);
        const list = ports.get(t.node);
        if (!list.includes(t.param)) list.push(t.param);
        const range = `${blockId(id, `~m${k + 1}`)}-${i + 1}`;
        nodes.push({ id: range, type: 'range', params: { lo: t.lo, hi: t.hi } });
        connections.push([`${id}.m${k + 1}`, `${range}.in`], [`${range}.out`, `${blockId(id, t.node)}.@${t.param}`]);
      });
    });
    for (const b of blocks) {
      const list = ports.get(b.id);
      nodes.push({ ...b, id: blockId(id, b.id), ...(list.length ? { ports: list } : {}) });
    }
  }
  for (const [from, to] of desc.connections) {
    const fromId = from.split('.')[0];
    if (outOf.has(fromId) && from.endsWith('.out')) { for (const src of outOf.get(fromId)) connections.push([src, to]); continue; }
    connections.push([from, to]);
  }
  return { ...desc, nodes, connections };
}
