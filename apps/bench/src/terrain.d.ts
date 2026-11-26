// The parts of Terrain the bench calls, as it calls them. Terrain's own source is read at run time through the
// aliases in vite.config.ts; it is not type-checked from here (it is another repo, with its own gate).
declare module '@terrain/first-canyon' { const recipe: Record<string, unknown>; export default recipe; }
declare module '@terrain/core' {
  export interface TerrainData { size: number; extent: number; height: Float32Array }
  export type Recipe = Record<string, unknown>;
  export function normalise(input: unknown): Recipe;
  export function build(recipe: Recipe, options?: { size?: number }): TerrainData;
  export function cliffShare(data: TerrainData): Uint8Array;
  export function rocksIn(data: TerrainData, recipe: Recipe, x0: number, z0: number, x1: number, z1: number): Float32Array;
  export function colourMap(data: TerrainData, recipe: Recipe): Uint8Array;
  export function normalMap(data: TerrainData): Uint8Array;
  export function packsWorn(data: TerrainData): readonly string[];
}
declare module '@terrain/three' {
  import type * as THREE from 'three';
  export interface Terrain extends THREE.Object3D {
    extent: number; low: number; high: number;
    heightAt(x: number, z: number): number; floorAt(x: number, z: number): number; standAt(x: number, z: number): [number, number];
    prepare(camera: THREE.Camera): void; advance(dt: number): boolean; setSun(azimuth: number, elevation: number, spread?: number): void;
    setGround(packs: unknown): void;
  }
  export interface Stage {
    setSubject(subject: unknown): void; setView(view: string): void; setLighting(lighting: string): void; setTime(hour: number | null): void;
    look(view: { zoom?: number; distance?: number; turn?: number; tilt?: number; x?: number; z?: number; lift?: number }): void;
    eye(): { x: number; y: number; z: number }; render(): void; setIdleTurn(on: boolean): void; onFrame(fn: (dt: number) => void): () => void;
    stats(): Record<string, unknown>;
    readonly renderer: THREE.WebGLRenderer; readonly scene: THREE.Scene; readonly camera: THREE.PerspectiveCamera;
  }
  export function createStage(container: HTMLElement, options?: Record<string, unknown>): Stage | null;
  export function createTerrain(data: unknown, recipe: unknown, maps: { colour: Uint8Array; normal: Uint8Array }, options?: Record<string, unknown>): Terrain;
  export function loadGroundPacks(base: string, names: readonly string[], options?: Record<string, unknown>): Promise<unknown>;
}
