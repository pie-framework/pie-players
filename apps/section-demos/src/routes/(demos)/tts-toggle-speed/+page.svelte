<script lang="ts">
	import {
		createToolsConfig,
		ToolkitCoordinator,
	} from "@pie-players/pie-assessment-toolkit";
	import SectionDemoShell from "#lib/demo-runtime/components/SectionDemoShell.svelte";
	import { createToggleSpeedTtsToolRegistry } from "#lib/demo-runtime/custom-tools/tts-toggle-speed.js";
	import {
		bindDemoAssessment,
		DEMO_ASSESSMENT_ID,
	} from "#lib/demo-runtime/demo-page-helpers.js";
	import { SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER } from "#lib/demo-runtime/section-demos-default-tts.js";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();
	const toolRegistry = createToggleSpeedTtsToolRegistry();

	const toolsConfigResult = createToolsConfig({
		source: "section-demos.tts-toggle-speed",
		strictness: "error",
		toolRegistry,
		tools: {
			providers: {
				textToSpeech: SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER,
			},
			placement: {
				section: ["theme"],
				item: ["textToSpeech"],
				passage: ["textToSpeech"],
			},
		},
	});
	const toolkitToolsConfig = toolsConfigResult.config;
	if (toolsConfigResult.diagnostics.length > 0) {
		console.warn(
			"[tts-toggle-speed demo] tools config diagnostics:",
			toolsConfigResult.diagnostics,
		);
	}
	const coordinator = new ToolkitCoordinator({
		assessmentId: DEMO_ASSESSMENT_ID,
		toolRegistry,
		toolConfigStrictness: "error",
		tools: toolkitToolsConfig,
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
	title={`${data.demo?.name || "Demo"} - TTS Toggle Speed Customization`}
>
	{#snippet player(demo)}
		{#if demo.layoutType === "vertical"}
			<pie-section-player-vertical
				{@attach demo.attach}
				section-id={demo.sectionId}
				attempt-id={demo.attemptId}
				runtime={{ ...demo.runtime, tools: toolkitToolsConfig, coordinator }}
				section={demo.section}
				toolbar-position="right"
				show-toolbar={true}
				{toolRegistry}
			></pie-section-player-vertical>
		{:else}
			<pie-section-player-splitpane
				{@attach demo.attach}
				section-id={demo.sectionId}
				attempt-id={demo.attemptId}
				runtime={{ ...demo.runtime, tools: toolkitToolsConfig, coordinator }}
				section={demo.section}
				toolbar-position="right"
				show-toolbar={true}
				{toolRegistry}
			></pie-section-player-splitpane>
		{/if}
	{/snippet}
</SectionDemoShell>
