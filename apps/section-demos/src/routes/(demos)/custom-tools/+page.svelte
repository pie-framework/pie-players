<script lang="ts">
	import {
		createToolsConfig,
		ToolkitCoordinator,
	} from "@pie-players/pie-assessment-toolkit";
	import SectionDemoShell from "#lib/demo-runtime/components/SectionDemoShell.svelte";
	import {
		bindDemoAssessment,
		DEMO_ASSESSMENT_ID,
	} from "#lib/demo-runtime/demo-page-helpers.js";
	import { sectionDemoCalculatorProvider } from "#lib/demo-runtime/default-tool-registry.js";
	import { SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER } from "#lib/demo-runtime/section-demos-default-tts.js";
	import { createDemoCustomToolsIntegration } from "#lib/demo-runtime/custom-tools/index.js";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();
	const customTools = createDemoCustomToolsIntegration();

	// Safe host config pattern:
	// 1) Build tools config via createToolsConfig so runtime + diagnostics contract is shared.
	// 2) Provide the same registry used by custom tools so placement and `providers` keys validate against its tool ids.
	const toolsConfigResult = createToolsConfig({
		source: "section-demos.custom-tools",
		strictness: "error",
		toolRegistry: customTools.toolRegistry,
		tools: {
			providers: {
				textToSpeech: SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER,
				calculator: sectionDemoCalculatorProvider(),
			},
			placement: {
				section: ["sectionMetaInfo", "theme"],
				item: ["wordCounter", "calculator"],
				passage: ["wordCounter", "textToSpeech"],
			},
		},
	});
	const toolkitToolsConfig = toolsConfigResult.config;
	if (toolsConfigResult.diagnostics.length > 0) {
		console.warn(
			"[custom-tools demo] tools config diagnostics:",
			toolsConfigResult.diagnostics,
		);
	}
	const coordinator = new ToolkitCoordinator({
		assessmentId: DEMO_ASSESSMENT_ID,
		toolRegistry: customTools.toolRegistry,
		toolConfigStrictness: "error",
		tools: toolkitToolsConfig,
	});

	// Host integration pattern: register callbacks under section-player `hooks`
	// as a JS property on the custom element. This keeps callback wiring in a
	// single, extensible object while preserving rich title context.
	const customCardTitleFormatter = (context: any) => {
		if (context?.kind === "item") {
			return `Custom question ${Number(context.itemIndex) + 1}`;
		}
		if (context?.kind === "passage") {
			return "Custom passage";
		}
		return context?.defaultTitle;
	};
	const sectionPlayerHooks = {
		cardTitleFormatter: customCardTitleFormatter,
	};

	// The player forwards `assessment` only to a coordinator it owns, so a
	// demo-built coordinator gets the assessment directly.
	$effect(() => {
		bindDemoAssessment(coordinator, data.section as any);
	});
</script>

<SectionDemoShell
	{data}
	{coordinator}
	title={`${data.demo?.name || "Demo"} - Custom Tools`}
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
				toolRegistry={customTools.toolRegistry}
				sectionHostButtons={customTools.sectionHostButtons}
				itemHostButtons={customTools.itemHostButtons}
				passageHostButtons={customTools.passageHostButtons}
				hooks={sectionPlayerHooks}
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
				toolRegistry={customTools.toolRegistry}
				sectionHostButtons={customTools.sectionHostButtons}
				itemHostButtons={customTools.itemHostButtons}
				passageHostButtons={customTools.passageHostButtons}
				hooks={sectionPlayerHooks}
			></pie-section-player-splitpane>
		{/if}
	{/snippet}
</SectionDemoShell>
