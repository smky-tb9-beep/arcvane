// The plain WebGL build of three.js, aliased in astro.config.mjs (plain 'three' points at the WebGPU build).
declare module 'three-classic' {
  export * from 'three';
}
