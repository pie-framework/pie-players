<script lang="ts">
	import {
		createToolsConfig,
		type ToolkitCoordinatorApi
	} from '@pie-players/pie-assessment-toolkit';
	import SectionDemoShell from '#lib/demo-runtime/components/SectionDemoShell.svelte';
	import { demoAssessmentFor } from '#lib/demo-runtime/demo-page-helpers.js';
	import { SECTION_DEMOS_POLLY_TTS_TOOL_PROVIDER } from '#lib/demo-runtime/section-demos-default-tts.js';
	import { createSectionDemoToolRegistry } from '#lib/demo-runtime/default-tool-registry.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const toolRegistry = createSectionDemoToolRegistry();
	const toolsConfigResult = createToolsConfig({
		source: 'section-demos.tts-generated-ssml',
		strictness: 'error',
		toolRegistry,
		tools: {
			providers: {
				textToSpeech: {
					...SECTION_DEMOS_POLLY_TTS_TOOL_PROVIDER,
					mathSpeech: {
						style: 'ImpliedTimes_MoreImpliedTimes:Paren_Silent'
					}
				},
				annotationToolbar: {
					enabled: true
				}
			},
			placement: {
				section: ['theme', 'lineReader'],
				item: ['textToSpeech', 'annotationToolbar'],
				passage: ['textToSpeech', 'annotationToolbar']
			}
		}
	});
	if (toolsConfigResult.diagnostics.length > 0) {
		console.warn('[tts-generated-ssml demo] tools config diagnostics:', toolsConfigResult.diagnostics);
	}
	const toolkitToolsConfig = toolsConfigResult.config;
	// The player builds the coordinator and reports it in `toolkit-ready`, and
	// forwards the `assessment` it is given to that coordinator.
	const demoAssessment = $derived(demoAssessmentFor(data.section as any));
	let toolkitCoordinator = $state<ToolkitCoordinatorApi | null>(null);

	function handleToolkitReady(event: Event) {
		const detail = (event as CustomEvent<{ coordinator?: ToolkitCoordinatorApi }>).detail;
		toolkitCoordinator = detail?.coordinator ?? null;
	}
</script>

<SectionDemoShell {data} coordinator={toolkitCoordinator}>
	{#snippet player(demo)}
		{#if demo.layoutType === 'vertical'}
			<pie-section-player-vertical
				{@attach demo.attach}
				section-id={demo.sectionId}
				attempt-id={demo.attemptId}
				runtime={{ ...demo.runtime, tools: toolkitToolsConfig }}
				section={demo.section}
				assessment={demoAssessment}
				{toolRegistry}
				toolbar-position="right"
				show-toolbar={true}
				ontoolkit-ready={handleToolkitReady}
			></pie-section-player-vertical>
		{:else}
			<pie-section-player-splitpane
				{@attach demo.attach}
				section-id={demo.sectionId}
				attempt-id={demo.attemptId}
				runtime={{ ...demo.runtime, tools: toolkitToolsConfig }}
				section={demo.section}
				assessment={demoAssessment}
				{toolRegistry}
				toolbar-position="right"
				show-toolbar={true}
				ontoolkit-ready={handleToolkitReady}
			></pie-section-player-splitpane>
		{/if}
	{/snippet}
</SectionDemoShell>
