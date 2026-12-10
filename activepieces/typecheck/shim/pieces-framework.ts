// The framework on npm (0.32.0) is older than the monorepo's main (0.44.0),
// which re-exports PieceCategory itself. This shim gives the same surface.
export * from '../node_modules/@activepieces/pieces-framework/src/index';
export { PieceCategory } from '../node_modules/@activepieces/shared/src/index';
