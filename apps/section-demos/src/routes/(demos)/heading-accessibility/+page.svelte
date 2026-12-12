<script lang="ts">
	import type { ToolkitCoordinatorApi } from '@pie-players/pie-assessment-toolkit';
	import SectionDemoShell from '#lib/demo-runtime/components/SectionDemoShell.svelte';
	import { demoAssessmentFor } from '#lib/demo-runtime/demo-page-helpers.js';
	import { SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER } from '#lib/demo-runtime/section-demos-default-tts.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// ── Heading-accessibility controls ────────────────────────────────────────
	// baseHeadingLevel: rewrite data-heading paragraphs to real heading elements.
	// includeSrHeading: toggle the visually-hidden SR heading at the top of the player.
	let baseHeadingLevel = $state<1 | 2 | 3 | 4 | 5 | 6>(2);
	let includeSrHeading = $state(true);

	const toolkitToolsConfig = {
		providers: {
			textToSpeech: SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER
		},
		placement: {
			section: ['theme'],
			item: ['textToSpeech'],
			passage: []
		}
	};
	const demoAssessment = $derived(demoAssessmentFor(data.section as any));
	let toolkitCoordinator = $state<ToolkitCoordinatorApi | null>(null);

	function handleToolkitReady(event: Event) {
		const detail = (event as CustomEvent<{ coordinator?: ToolkitCoordinatorApi }>).detail;
		toolkitCoordinator = detail?.coordinator ?? null;
	}
</script>

<!-- Demo-specific controls for baseHeadingLevel and includeSrHeading -->
<div class="a11y-controls" data-testid="heading-a11y-controls">
	<label class="a11y-control-label">
		<span>baseHeadingLevel</span>
		<select
			data-testid="base-heading-level-select"
			bind:value={baseHeadingLevel}
		>
			{#each [1, 2, 3, 4, 5, 6] as level}
				<option value={level}>h{level}</option>
			{/each}
		</select>
	</label>
	<label class="a11y-control-label">
		<input
			type="checkbox"
			data-testid="include-sr-heading-checkbox"
			bind:checked={includeSrHeading}
		/>
		<span>includeSrHeading</span>
	</label>
</div>

<!--
	`baseHeadingLevel` goes on the section player itself: it is the level the
	player's own card headings occupy, and every descendant derives its outline
	from it, so driving it here moves the cards, the passages and the items
	together. `includeSrHeading` stays a per-player override, which is what this
	demo is for — a host that furnishes no question headings of its own asks the
	element to keep furnishing them.
-->
<SectionDemoShell
	{data}
	coordinator={toolkitCoordinator}
	title={data.demo?.name || 'Heading Accessibility Demo'}
	playerConfig={{ includeSrHeading }}
>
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
				show-toolbar={true}
				base-heading-level={baseHeadingLevel}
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
				show-toolbar={true}
				base-heading-level={baseHeadingLevel}
				ontoolkit-ready={handleToolkitReady}
			></pie-section-player-splitpane>
		{/if}
	{/snippet}
</SectionDemoShell>

<style>
	.a11y-controls {
		display: flex;
		gap: 1.5rem;
		align-items: center;
		padding: 0.5rem 1rem;
		background: var(--color-base-200, #f3f4f6);
		border-bottom: 1px solid var(--color-base-300, #e5e7eb);
		font-size: 0.875rem;
		flex-shrink: 0;
		z-index: 10;
	}

	.a11y-control-label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		cursor: pointer;
	}

	.a11y-control-label select {
		border: 1px solid var(--color-base-300, #d1d5db);
		border-radius: 0.25rem;
		padding: 0.125rem 0.25rem;
		background: var(--color-base-100, #fff);
		font-size: inherit;
	}
</style>
