// Building off the page's own thread, so a slider never stalls: a recipe comes in, the built rock goes back (its
// arrays handed over, not copied). A full build also writes the GLB and the rock's checks, since both are wanted
// for the label and neither should hold up a frame.
import { build, closed, fingerprint, kitOf, normalise, silhouette, type Recipe, type Rock } from '@crag/core';
import { exportGLB } from '@crag/export';

export interface BuildRequest { id: number; recipe: Recipe; quality: 'preview' | 'full';
  /** Which piece of the recipe's kit to build (the first if not given), or '*' for every piece, to show as a row. */
  piece?: string }
export interface BuildReply {
  id: number; error?: string; rock?: Rock; ms?: number;
  /** With every piece asked for: the pieces after the first, and where each of them all stands along the row, metres. */
  others?: Rock[]; places?: number[];
  /** A full build only: the GLB, the rock's fingerprint, and for each level whether it is closed and how well it keeps level 0's outline. */
  glb?: Uint8Array; fingerprint?: string; closed?: boolean[]; outline?: number[];
}

const scope = self as unknown as { postMessage(message: BuildReply, transfer: Transferable[]): void; onmessage: ((e: MessageEvent<BuildRequest>) => void) | null };
scope.onmessage = async (e) => {
  const { id, recipe, quality, piece } = e.data;
  try {
    const started = performance.now(), kit = kitOf(normalise(recipe)), row = piece === '*' && kit.length > 1;
    const rock = build(recipe, { quality, piece: row || piece === '*' ? undefined : piece });
    const reply: BuildReply = { id, rock, ms: performance.now() - started };
    if (row) {
      // (walls and the cap where they were cut from the formation, so each joins the next; the nose against the
      // cap's end; the corner by itself, a little apart)
      reply.others = kit.slice(1).map((k) => build(recipe, { quality, piece: k.name }));
      const joined = kit.filter((k) => !k.turned), width = normalise(recipe).form.width, end = joined[joined.length - 1].at;
      reply.places = kit.map((k) => (k.role === 'corner' ? end + 2.6 * width : k.turned ? end + 0.94 * width : k.at));
    }
    const transfer: Transferable[] = [];
    if (quality === 'full') {
      const levels = rock.pieces[0].levels;
      reply.fingerprint = fingerprint(rock);
      reply.closed = levels.map((l) => closed(l).ok);
      reply.outline = levels.map((l) => silhouette(levels[0], l));
      reply.glb = (await exportGLB(rock, recipe)).glb;
      transfer.push(reply.glb.buffer as ArrayBuffer);
    }
    for (const one of [rock, ...(reply.others ?? [])]) for (const p of one.pieces) for (const l of p.levels) {
      for (const a of [l.positions, l.normals, l.tangents, l.uvs, l.indices, l.weld, l.colours, l.maps?.colour, l.maps?.normal, l.maps?.orm, l.maps?.height]) if (a) transfer.push(a.buffer as ArrayBuffer);
    }
    scope.postMessage(reply, transfer);
  } catch (err) {
    scope.postMessage({ id, error: err instanceof Error ? err.message : String(err) }, []);
  }
};
