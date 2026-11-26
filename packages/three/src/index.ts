// @crag/three: built rocks as three.js objects, and the stage they are shown on. three.js is a peer dependency.
export { createRock, standRock, SHOWS, type RockObject, type Show } from './rock';
export { createStage, LIGHTINGS, type Lighting, type Stage, type StageOptions, type View } from './stage';
export { disposeObject, disposeMaterial } from './dispose';
