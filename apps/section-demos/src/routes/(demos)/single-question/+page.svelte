<script lang="ts">
	import type { ToolkitCoordinatorApi } from '@pie-players/pie-assessment-toolkit';
	import SectionDemoShell from '#lib/demo-runtime/components/SectionDemoShell.svelte';
	import { demoAssessmentFor } from '#lib/demo-runtime/demo-page-helpers.js';
	import { SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER } from '#lib/demo-runtime/section-demos-default-tts.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// Level 1: CE-first setup with direct custom-element props/attrs.
	const toolkitToolsConfig = {
		providers: {
			textToSpeech: SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER
		},
		placement: {
			section: ['theme', 'graph', 'periodicTable', 'lineReader', 'ruler', 'protractor'],
			item: ['textToSpeech'],
			passage: []
		}
	};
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
				toolbar-position="right"
				card-toolbar-position={demo.cardToolbarPosition}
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
				toolbar-position="right"
				card-toolbar-position={demo.cardToolbarPosition}
				show-toolbar={true}
				ontoolkit-ready={handleToolkitReady}
			></pie-section-player-splitpane>
		{/if}
	{/snippet}
</SectionDemoShell>
