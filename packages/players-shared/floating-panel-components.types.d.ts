/**
 * The types the packages that compile the floating panel check
 * `src/components/floating-panel/index.ts` against. Their `rootDir` stops at
 * their own package, so they cannot compile this package's Svelte source.
 */
import type { Component, Snippet } from "svelte";
import type { I18nProvider } from "@pie-players/pie-players-shared/i18n/types";

export type FloatingPanelViewportSizing = {
	widthRatio: number;
	heightRatio: number;
	minWidth: number;
	maxWidth: number;
	minHeight: number;
	maxHeight: number;
	alignX: "left" | "center" | "right";
	alignY: "top" | "center" | "bottom";
	paddingX?: number;
	paddingY?: number;
};

export declare const SharedFloatingPanel: Component<
	{
		title: string;
		ariaLabel?: string;
		i18n?: I18nProvider;
		initialSizing: FloatingPanelViewportSizing;
		minWidth?: number;
		minHeight?: number;
		defaultMinimized?: boolean;
		persistenceScope?: string;
		persistencePanelId?: string;
		onClose?: () => void;
		className?: string;
		bodyClass?: string;
		headerClass?: string;
		children?: Snippet;
		icon?: Snippet;
		headerActions?: Snippet;
	},
	{}
>;
