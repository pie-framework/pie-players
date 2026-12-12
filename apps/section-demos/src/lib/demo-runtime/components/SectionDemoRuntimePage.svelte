<script lang="ts">
	import { untrack } from 'svelte';
	import { createToolsConfig, ToolkitCoordinator } from '@pie-players/pie-assessment-toolkit';
	import SectionDemoShell from '#lib/demo-runtime/components/SectionDemoShell.svelte';
	import { bindDemoAssessment, DEMO_ASSESSMENT_ID } from '#lib/demo-runtime/demo-page-helpers.js';
	import { SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER } from '#lib/demo-runtime/section-demos-default-tts.js';
	import {
		createSectionDemoToolRegistry,
		sectionDemoCalculatorProvider,
		type SectionDemoCalculatorProvider
	} from '#lib/demo-runtime/default-tool-registry.js';
	import { createItemDataCalculatorIntegration } from '#lib/demo-runtime/item-data-calculator-tools.js';
	import type { DemoRouteData } from '#lib/content/demo-load.js';

	let {
		data,
		/** Opt into the interface-locale switcher; see `SectionDemoShell`. */
		localeSwitcher = false,
		/**
		 * Select the calculator implementation for provider-composition demos.
		 * Unset, the page uses Desmos, the default calculator.
		 */
		calculatorProvider = 'desmos',
		/**
		 * Per-instance calculator configuration this demo asks for on top of the
		 * provider selection: `restrictedMode` and the vendor-neutral `settings` bag
		 * every adapter fills.
		 *
		 * Passed by the route rather than keyed by provider here, because Desmos is
		 * what every other demo gets by default — a lockdown keyed on `'desmos'` would
		 * silently reconfigure the calculator in a dozen demos that are about
		 * something else.
		 */
		calculatorConfig
	}: {
		data: DemoRouteData;
		localeSwitcher?: boolean;
		calculatorProvider?: SectionDemoCalculatorProvider;
		calculatorConfig?: {
			restrictedMode?: boolean;
			settings?: Record<string, unknown>;
		};
	} = $props();
	const demoRuntimeId = untrack(() => data.demo?.id ?? 'section-demo');
	const itemDataCalculatorEnabled = untrack(
		() =>
			data.demo?.id === 'tool-visibility' ||
			data.demo?.id === 'calculator-desmos' ||
			data.demo?.id === 'calculator-geogebra' ||
			data.demo?.id === 'calculator-cortex',
	);
	const itemDataCalculatorIntegration = itemDataCalculatorEnabled
		? createItemDataCalculatorIntegration(untrack(() => data.section))
		: null;
	const toolRegistry = createSectionDemoToolRegistry();

	// Level 3: explicit host-managed coordinator initialization.
	const toolsConfigResult = createToolsConfig({
		source: `section-demos.${demoRuntimeId}`,
		strictness: 'error',
		toolRegistry,
		tools: {
			providers: {
				textToSpeech: SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER,
				calculator: sectionDemoCalculatorProvider(
					untrack(() => calculatorProvider),
					untrack(() => calculatorConfig)
				),
				annotationToolbar: {
					enabled: true
				}
			},
			placement: {
				section: ['theme', 'graph', 'periodicTable'],
				item: ['calculator', 'textToSpeech', 'annotationToolbar'],
				passage: ['textToSpeech', 'annotationToolbar']
			}
		}
	});
	const toolkitToolsConfig = toolsConfigResult.config;
	if (toolsConfigResult.diagnostics.length > 0) {
		console.warn('[section-demo runtime] tools config diagnostics:', toolsConfigResult.diagnostics);
	}
	const coordinator = new ToolkitCoordinator({
		assessmentId: DEMO_ASSESSMENT_ID,
		toolRegistry,
		toolConfigStrictness: 'error',
		tools: toolkitToolsConfig,
		toolContextResolvers: itemDataCalculatorIntegration?.toolContextResolvers
	});

	// Re-runs only when the section changes, which is what keeps the binding
	// off the engine's change feed — see `bindDemoAssessment`.
	$effect(() => {
		bindDemoAssessment(coordinator, data.section as any);
	});
</script>

<SectionDemoShell {data} {coordinator} {localeSwitcher}>
	{#snippet player(demo)}
		{#if demo.layoutType === 'vertical'}
			<pie-section-player-vertical
				{@attach demo.attach}
				section-id={demo.sectionId}
				attempt-id={demo.attemptId}
				runtime={{ ...demo.runtime, tools: toolkitToolsConfig, coordinator }}
				section={demo.section}
				{toolRegistry}
				toolbar-position="right"
				card-toolbar-position={demo.cardToolbarPosition}
				show-toolbar={true}
				locale={demo.locale}
			></pie-section-player-vertical>
		{:else}
			<pie-section-player-splitpane
				{@attach demo.attach}
				section-id={demo.sectionId}
				attempt-id={demo.attemptId}
				runtime={{ ...demo.runtime, tools: toolkitToolsConfig, coordinator }}
				section={demo.section}
				{toolRegistry}
				toolbar-position="right"
				card-toolbar-position={demo.cardToolbarPosition}
				show-toolbar={true}
				locale={demo.locale}
			></pie-section-player-splitpane>
		{/if}
	{/snippet}
</SectionDemoShell>
