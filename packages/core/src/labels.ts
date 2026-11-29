// What the studio shows for each field: its label, slider step, unit and one line of help. Kept out of the schema so
// the schema stays what a recipe may hold and nothing more. The pattern is Foliage's labels.ts (same author, MIT).
import type { FieldSpec, Kind } from './recipe';

interface Ui { label: string; step?: number; unit?: string; help: string }
const UI: Record<string, Ui> = {
  width: { label: 'Width', step: 0.05, unit: 'm', help: 'How wide the piece is. It is built of whole blocks, so it comes out within about a block of this.' },
  height: { label: 'Height', step: 0.05, unit: 'm', help: 'How far the piece stands above the ground line.' },
  depth: { label: 'Depth', step: 0.05, unit: 'm', help: 'How far the piece runs front to back.' },
  bury: { label: 'Bury', step: 0.01, unit: 'm', help: 'How far the piece reaches below the ground line, so no edge shows when it is stood on land.' },
  batter: { label: 'Batter', step: 1, unit: '°', help: 'How far the cliff\'s face leans back from upright.' },
  variants: { label: 'Variants', step: 1, help: 'How many different wall pieces the recipe gives. With more than one it is a kit: walls that stand in a row, and a nose to end a row.' },
  relief: { label: 'Relief', step: 0.01, help: 'How much the face stands forward and back in broad swells: buttresses and bays a few metres across.' },
  chips: { label: 'Broken faces', step: 1, help: 'How many faces the piece is broken to, all the way round a boulder: with a dozen or more nothing of the block it was cut from is left.' },
  chipDepth: { label: 'Break depth', step: 0.01, help: 'How deep the cuts that break the corners go.' },
  recess: { label: 'Bed recess', step: 0.01, help: 'How far the softer beds have weathered back, leaving the harder ones as ledges.' },
  bands: { label: 'Banding', step: 0.01, help: 'How strong the fine colour bands along the beds are.' },
  stain: { label: 'Staining', step: 0.01, help: 'How much dark staining runs down the steep faces.' },
  beds: { label: 'Bed thickness', step: 0.01, unit: 'm', help: 'The thickness of the rock\'s layers.' },
  bedVary: { label: 'Bed variation', step: 0.01, help: 'How unequal the beds are: 0 all the same, 1 some thin and some thick.' },
  dip: { label: 'Dip', step: 1, unit: '°', help: 'How far the beds are tilted from level.' },
  strike: { label: 'Strike', step: 1, unit: '°', help: 'The compass line the beds tilt about; the joints turn with it.' },
  jointA: { label: 'Joint spacing A', step: 0.01, unit: 'm', help: 'The spacing of the first set of steep joints.' },
  jointB: { label: 'Joint spacing B', step: 0.01, unit: 'm', help: 'The spacing of the second set of steep joints.' },
  jointAngle: { label: 'Joint angle', step: 1, unit: '°', help: 'The angle between the two joint sets: 90 gives square blocks, less gives lozenges.' },
  jointVary: { label: 'Joint variation', step: 0.01, help: 'How irregular the joint spacing is.' },
  wander: { label: 'Wander', step: 0.01, help: 'How far the beds and joints wander from flat planes: 0 ruled straight, 1 wavering.' },
  persist: { label: 'Joint persistence', step: 0.01, help: 'How often a joint is really there between two blocks: 1 every joint runs through, lower and blocks join into larger pieces of many shapes.' },
  lean: { label: 'Joint lean', step: 1, unit: '°', help: 'How far the steep joints lean from upright, each set its own way: 0 gives upright, square-cut blocks.' },
  corestone: { label: 'Corestones', step: 0.01, help: 'How far each block has weathered into a rounded stone of its own, as granite\'s do in a tor: 0 plain blocks, 1 rounded stones joined by smooth hollows, with no cracks between.' },
  group: { label: 'Growths together', step: 1, help: 'Dripstone: 1 gives single growths (a stalagmite, a stalactite, a column); 2 to 4 gives a cluster and a fringe of that many, held to a block\'s budgets.' },
  taper: { label: 'Taper', step: 0.01, help: 'How much narrower an outcrop is at its top than at the ground: 0 a straight-sided stack, 1 a point.' },
  solution: { label: 'Solution', step: 0.01, help: 'How far water has dissolved the rock, as it does limestone: joints widened into clefts, and runnels cut down a cliff\'s face.' },
  speckle: { label: 'Speckle', step: 0.01, help: 'How speckled with crystals the rock is, as granite is: dark and pale grains about a centimetre across.' },
  sheen: { label: 'Sheen', step: 0.01, help: 'How much smoother than plain stone the surface is, as slate\'s cleaved faces are.' },
  pits: { label: 'Pitting', step: 0.01, help: 'How pitted the surface is with small hollows, as limestone and bubbly basalt are.' },
  columns: { label: 'Column width', step: 0.01, unit: 'm', help: 'For columnar rock (basalt): how wide its columns are. 0 is rock without columns. With columns, bed thickness is how far apart they break across, dip tilts them, and the joint sets are not used.' },
  columnVary: { label: 'Column variation', step: 0.01, help: 'How far from a perfect honeycomb the columns are.' },
  lichen: { label: 'Lichen', step: 0.01, help: 'How much lichen grows on the rock: patches and streaks of yellow-green and pale grey.' },
  loss: { label: 'Loss', step: 0.01, help: 'The share of outer blocks that have fallen away.' },
  depth_break: { label: 'Loss depth', step: 1, help: 'How many blocks deep the loss may reach.' },
  rough: { label: 'Roughness', step: 0.01, help: 'How rough a broken face is.' },
  round: { label: 'Rounding', step: 0.01, help: 'How far the outer edges and corners have weathered round. Corners go first.' },
  open: { label: 'Joint opening', step: 0.01, help: 'How far the joints have opened into cracks.' },
  colour: { label: 'Colour', help: 'The rock\'s lighter colour.' },
  colourDark: { label: 'Dark colour', help: 'The rock\'s darker colour, mottled with the lighter one.' },
  tintVary: { label: 'Tint variation', step: 0.01, help: 'How much one bed or block differs in colour from the next.' },
};

/** The label, step, unit and help line of one field. `layer` tells apart fields that share a key. */
export function fieldUi(_kind: Kind, layer: string, f: Pick<FieldSpec, 'key' | 'type'>): Ui {
  return UI[`${f.key}_${layer}`] ?? UI[f.key] ?? { label: f.key, step: f.type === 'int' ? 1 : 0.01, help: '' };
}
