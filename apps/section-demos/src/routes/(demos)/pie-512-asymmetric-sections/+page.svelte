<script lang="ts">
	import { createToolsConfig, ToolkitCoordinator } from '@pie-players/pie-assessment-toolkit';
	import SectionDemoShell from '#lib/demo-runtime/components/SectionDemoShell.svelte';
	import { bindDemoAssessment, DEMO_ASSESSMENT_ID } from '#lib/demo-runtime/demo-page-helpers.js';
	import { createSectionDemoToolRegistry } from '#lib/demo-runtime/default-tool-registry.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const toolRegistry = createSectionDemoToolRegistry();

	// Minimal coordinator + tools config: the PIE-512 fixture only needs
	// section-level reflow + cohort transitions to reproduce the regression.
	const toolsConfigResult = createToolsConfig({
		source: 'section-demos.pie-512-asymmetric-sections',
		strictness: 'error',
		toolRegistry,
		tools: {
			placement: {
				section: ['theme'],
				item: [],
				passage: []
			}
		}
	});
	const toolkitToolsConfig = toolsConfigResult.config;
	if (toolsConfigResult.diagnostics.length > 0) {
		console.warn(
			'[pie-512-asymmetric-sections demo] tools config diagnostics:',
			toolsConfigResult.diagnostics
		);
	}
	const coordinator = new ToolkitCoordinator({
		assessmentId: DEMO_ASSESSMENT_ID,
		toolRegistry,
		toolConfigStrictness: 'error',
		tools: toolkitToolsConfig
	});

	// The player forwards `assessment` only to a coordinator it owns, so a
	// demo-built coordinator gets the assessment directly.
	$effect(() => {
		bindDemoAssessment(coordinator, data.section as any);
	});
</script>

<SectionDemoShell
	{data}
	{coordinator}
	title={`${data.demo?.name || 'Demo'} - PIE-512 Regression Fixture`}
>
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
				show-toolbar={true}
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
				show-toolbar={true}
			></pie-section-player-splitpane>
		{/if}
	{/snippet}
</SectionDemoShell>
