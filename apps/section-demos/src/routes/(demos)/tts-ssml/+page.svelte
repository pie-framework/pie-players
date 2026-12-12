<script lang="ts">
	import { browser } from '$app/env';
	import { onDestroy } from 'svelte';
	import { createToolsConfig, ToolkitCoordinator } from '@pie-players/pie-assessment-toolkit';
	import { SECTION_PLAYER_PREFERRED_TOOL_PLACEMENT } from '@pie-players/pie-default-tool-loaders';
	import SectionDemoShell from '#lib/demo-runtime/components/SectionDemoShell.svelte';
	import { bindDemoAssessment, DEMO_ASSESSMENT_ID } from '#lib/demo-runtime/demo-page-helpers.js';
	import { SECTION_DEMOS_POLLY_TTS_TOOL_PROVIDER } from '#lib/demo-runtime/section-demos-default-tts.js';
	import {
		createSectionDemoToolRegistry,
		sectionDemoCalculatorProvider
	} from '#lib/demo-runtime/default-tool-registry.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const toolRegistry = createSectionDemoToolRegistry();

	// Level 4: CE setup plus controller JS API subscriptions.
	const bootstrap = (() => {
		try {
			const toolsConfigResult = createToolsConfig({
				source: 'section-demos.tts-ssml',
				strictness: 'error',
				toolRegistry,
				tools: {
					providers: {
						textToSpeech: SECTION_DEMOS_POLLY_TTS_TOOL_PROVIDER,
						calculator: sectionDemoCalculatorProvider(),
						annotationToolbar: {
							enabled: true
						}
					},
					placement: SECTION_PLAYER_PREFERRED_TOOL_PLACEMENT
				}
			});
			if (toolsConfigResult.diagnostics.length > 0) {
				console.warn('[tts-ssml demo] tools config diagnostics:', toolsConfigResult.diagnostics);
			}
			return {
				bootstrapErrorMessage: null as string | null,
				toolkitToolsConfig: toolsConfigResult.config,
				coordinator: new ToolkitCoordinator({
					assessmentId: DEMO_ASSESSMENT_ID,
					toolRegistry,
					toolConfigStrictness: 'error',
					tools: toolsConfigResult.config
				})
			};
		} catch (error) {
			console.error('[tts-ssml demo] config/coordinator bootstrap failed', error);
			return {
				bootstrapErrorMessage: error instanceof Error ? error.message : String(error),
				toolkitToolsConfig: {},
				coordinator: null as ToolkitCoordinator | null
			};
		}
	})();
	const { bootstrapErrorMessage, toolkitToolsConfig, coordinator } = bootstrap;

	let playerHostElement: HTMLElement | null = $state(null);
	// Untracked, since the effect that binds the subscription also writes it.
	let unsubscribeController: (() => void) | null = null;

	// `?customTitles=1` renames every card; `?customTitles=hidden` hides item titles.
	let customTitlesMode = $state<'' | '1' | 'hidden'>('');

	const demoCardTitleFormatter = (context: any) => {
		if (context?.kind === 'item') {
			if (customTitlesMode === 'hidden') return { visible: false as const };
			return `Custom question ${Number(context.itemIndex) + 1}`;
		}
		if (context?.kind === 'passage') {
			return 'Custom passage';
		}
		return context?.defaultTitle;
	};
	const sectionPlayerHooks = $derived.by(() =>
		customTitlesMode ? { cardTitleFormatter: demoCardTitleFormatter } : undefined
	);

	function handleToolkitReady(event: Event) {
		const detail = (event as CustomEvent<{ coordinator?: unknown }>).detail;
		if (!coordinator) return;
		if (detail?.coordinator !== coordinator) return;
		// The player forwards `assessment` only to a coordinator it owns, so a
		// demo-built coordinator gets the assessment directly.
		bindDemoAssessment(coordinator, data.section as any);
	}

	function bindControllerSubscription(host: HTMLElement | null) {
		unsubscribeController?.();
		unsubscribeController = null;
		if (!host) return;
		void (async () => {
			const controller = await (host as any).waitForSectionController?.(5000);
			unsubscribeController =
				controller?.subscribe?.((event: any) => {
					if (event?.type === 'section-items-complete-changed') {
						console.debug('[tts-ssml demo] section completion changed:', event.complete);
					}
				}) || null;
		})();
	}

	$effect(() => {
		bindControllerSubscription(playerHostElement);
	});

	onDestroy(() => {
		unsubscribeController?.();
	});

	$effect(() => {
		if (!browser) return;
		const url = new URL(window.location.href);
		const customTitles = url.searchParams.get('customTitles');
		customTitlesMode = customTitles === '1' || customTitles === 'hidden' ? customTitles : '';
	});
</script>

{#if bootstrapErrorMessage}
	<div class="bootstrap-error" role="alert" data-testid="demo-bootstrap-error">
		<strong>Demo bootstrap failed before toolkit mount.</strong>
		<pre>{bootstrapErrorMessage}</pre>
	</div>
{:else}
	<SectionDemoShell {data} {coordinator}>
		{#snippet player(demo)}
			{#if demo.layoutType === 'vertical'}
				<pie-section-player-vertical
					bind:this={playerHostElement}
					{@attach demo.attach}
					section-id={demo.sectionId}
					attempt-id={demo.attemptId}
					runtime={{ ...demo.runtime, tools: toolkitToolsConfig, coordinator }}
					section={demo.section}
					{toolRegistry}
					toolbar-position="right"
					show-toolbar={true}
					hooks={sectionPlayerHooks}
					ontoolkit-ready={handleToolkitReady}
				></pie-section-player-vertical>
			{:else}
				<pie-section-player-splitpane
					bind:this={playerHostElement}
					{@attach demo.attach}
					section-id={demo.sectionId}
					attempt-id={demo.attemptId}
					runtime={{ ...demo.runtime, tools: toolkitToolsConfig, coordinator }}
					section={demo.section}
					{toolRegistry}
					toolbar-position="right"
					show-toolbar={true}
					hooks={sectionPlayerHooks}
					ontoolkit-ready={handleToolkitReady}
				></pie-section-player-splitpane>
			{/if}
		{/snippet}
	</SectionDemoShell>
{/if}

<style>
	.bootstrap-error {
		padding: 0.75rem 1rem;
		color: var(--color-error);
	}
</style>
