declare module 'pngjs' {
  export class PNG {
    static sync: { read(data: Buffer): { width: number; height: number; data: Buffer }; write(png: { width: number; height: number; data: Buffer | Uint8Array }): Buffer };
    constructor(options?: { width?: number; height?: number });
    width: number; height: number; data: Buffer;
  }
}
