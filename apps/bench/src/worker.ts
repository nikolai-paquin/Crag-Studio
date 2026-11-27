// Builds one piece of a recipe off the page's thread and hands it back.
import { build, type Recipe, type Rock } from '@crag/core';

const scope = self as unknown as { postMessage(message: { id: string; rock?: Rock; error?: string }, transfer: Transferable[]): void; onmessage: ((e: MessageEvent<{ recipe: Recipe; piece: string }>) => void) | null };
scope.onmessage = (e) => {
  try {
    const rock = build(e.data.recipe, { piece: e.data.piece }), transfer: Transferable[] = [];
    for (const p of rock.pieces) for (const l of p.levels) for (const a of [l.positions, l.normals, l.tangents, l.uvs, l.indices, l.weld, l.maps?.colour, l.maps?.normal, l.maps?.orm, l.maps?.height]) if (a) transfer.push(a.buffer as ArrayBuffer);
    scope.postMessage({ id: e.data.recipe.id, rock }, transfer);
  } catch (err) { scope.postMessage({ id: e.data.recipe.id, error: String(err) }, []); }
};
