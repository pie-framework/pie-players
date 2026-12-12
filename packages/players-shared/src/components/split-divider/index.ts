/**
 * The drag and keyboard behaviour the players' split dividers share. Svelte
 * source, resolved through `svelte-source-aliases.ts`, so each player compiles
 * it into its own bundle.
 */
export type { SplitDividerPane } from "./split-divider-math.js";
export {
	type SplitDivider,
	type SplitDividerOptions,
	useSplitDivider,
} from "./use-split-divider.svelte.js";
