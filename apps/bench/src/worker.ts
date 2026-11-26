// Builds a rock off the page's thread and hands it back.
import { build, type Recipe, type Rock } from '@crag/core';

const scope = self as unknown as { postMessage(message: { id: string; rock?: Rock; error?: string }, transfer: Transferable[]): void; onmessage: ((e: MessageEvent<Recipe>) => void) | null };
scope.onmessage = (e) => {
  try {
    const rock = build(e.data), transfer: Transferable[] = [];
    for (const p of rock.pieces) for (const l of p.levels) for (const a of [l.positions, l.normals, l.tangents, l.uvs, l.indices, l.weld, l.maps?.colour, l.maps?.normal, l.maps?.orm, l.maps?.height]) if (a) transfer.push(a.buffer as ArrayBuffer);
    scope.postMessage({ id: e.data.id, rock }, transfer);
  } catch (err) { scope.postMessage({ id: e.data.id, error: String(err) }, []); }
};
