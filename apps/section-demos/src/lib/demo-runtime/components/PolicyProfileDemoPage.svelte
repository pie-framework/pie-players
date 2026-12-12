<script lang="ts">
	/*
	 * A tool-policy demo: the demo's name and description, a link per profile
	 * when it has more than one, the page's policy readout, and one splitpane
	 * player on the packaged tool set plus whatever the page registers.
	 *
	 * Policy takes the learner's profile from a bound `AssessmentEntity`, so the
	 * page hands one in and this binds it on the coordinator the player reports,
	 * with `ToolkitCoordinator.updateAssessment(...)`, and again whenever the
	 * page hands in another (`?page=` swaps the section, and with it the
	 * profile). `onPolicyChange` runs after each binding and on each policy
	 * change, for the page to read back the decision it shows.
	 */
	import '@pie-players/pie-section-player/components/section-player-splitpane-element';
	import { type Snippet, untrack } from 'svelte';
	import type {
		ToolkitCoordinatorApi,
		ToolRegistration
	} from '@pie-players/pie-assessment-toolkit';
	import { createPackagedToolRegistry } from '@pie-players/pie-default-tool-loaders';
	import type { AssessmentEntity } from '@pie-players/pie-players-shared/types';
	import { DEFAULT_PLAYER, getUrlEnumParam, PLAYER_OPTIONS } from '#lib/demo-runtime/demo-page-helpers.js';
	import type { DemoRouteData } from '#lib/content/demo-load.js';

	interface Props {
		data: DemoRouteData;
		/** Prefixes the readout's and the player's test ids. */
		slug: string;
		/** The heading and title when the demo registry names none. */
		name: string;
		placement: { section: string[]; item: string[]; passage: string[] };
		/** Capabilities the host adds to the packaged set. */
		registrations?: ToolRegistration[];
		sectionId: string;
		attemptId: string;
		assessment: AssessmentEntity;
		onPolicyChange: (coordinator: ToolkitCoordinatorApi) => void;
		readout: Snippet;
		/** The note under the readout. */
		help: Snippet;
	}

	let {
		data,
		slug,
		name,
		placement,
		registrations = [],
		sectionId,
		attemptId,
		assessment,
		onPolicyChange,
		readout,
		help
	}: Props = $props();

	const playerType = getUrlEnumParam('player', PLAYER_OPTIONS, DEFAULT_PLAYER);

	// The deployment's capability set, plus any the host chose to add.
	const toolRegistry = createPackagedToolRegistry();
	for (const registration of untrack(() => registrations)) {
		toolRegistry.register(registration);
	}

	let toolkitCoordinator = $state<ToolkitCoordinatorApi | null>(null);
	// What is bound where, so each assessment is bound once per coordinator.
	let bound: { coordinator: ToolkitCoordinatorApi; assessment: AssessmentEntity } | null = null;

	function bindAssessment(coordinator: ToolkitCoordinatorApi, entity: AssessmentEntity) {
		if (bound?.coordinator === coordinator && bound.assessment === entity) return;
		bound = { coordinator, assessment: entity };
		coordinator.updateAssessment(entity);
		onPolicyChange(coordinator);
	}

	// Bound as soon as the player reports its coordinator; the effect below
	// binds the next assessment the page hands in.
	function handleToolkitReady(event: Event) {
		const detail = (event as CustomEvent<{ coordinator?: ToolkitCoordinatorApi }>).detail;
		const coordinator = detail?.coordinator ?? null;
		toolkitCoordinator = coordinator;
		if (!coordinator) return;
		bindAssessment(coordinator, assessment);
		coordinator.onPolicyChange(() => onPolicyChange(coordinator));
	}

	$effect(() => {
		const coordinator = toolkitCoordinator;
		const entity = assessment;
		if (coordinator) untrack(() => bindAssessment(coordinator, entity));
	});
</script>

<svelte:head>
	<title>{data.demo?.name || name} - PIE Section Demos</title>
</svelte:head>

<main class="policy-demo-page">
	<section class="policy-demo-card">
		<h1>{data.demo?.name || name}</h1>
		<p>{data.demo?.description || ''}</p>

		{#if data.demoPages.length > 1}
			<nav class="policy-demo-pages" aria-label="Profiles">
				{#each data.demoPages as demoPage (demoPage.id)}
					<a
						class:active={demoPage.id === data.activeDemoPageId}
						href={`?page=${demoPage.id}`}
						aria-current={demoPage.id === data.activeDemoPageId ? 'page' : undefined}
					>
						{demoPage.name}
					</a>
				{/each}
			</nav>
		{/if}

		<div class="policy-snapshot" data-testid={`${slug}-policy-snapshot`}>
			{@render readout()}
			<p class="policy-snapshot-help">
				{@render help()}
			</p>
		</div>

		<pie-section-player-splitpane
			runtime={{ assessmentId: assessment.id, playerType, tools: { placement } }}
			{toolRegistry}
			{sectionId}
			{attemptId}
			section={data.section}
			show-toolbar={true}
			data-testid={`${slug}-player`}
			ontoolkit-ready={handleToolkitReady}
		></pie-section-player-splitpane>
	</section>
</main>

<style>
	.policy-demo-page {
		height: 100dvh;
		display: flex;
		flex-direction: column;
		padding: 1.5rem;
		background: var(--pie-background-dark, #ecedf1);
		gap: 1rem;
	}

	.policy-demo-card {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		flex: 1;
		min-height: 0;
		background: var(--color-base-100);
		border-radius: 0.75rem;
		padding: 1rem;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
	}

	.policy-demo-pages {
		display: flex;
		gap: 0.5rem;
	}

	.policy-demo-pages a {
		padding: 0.25rem 0.75rem;
		border-radius: 999px;
		border: 1px solid color-mix(in srgb, currentColor 25%, transparent);
		text-decoration: none;
	}

	.policy-demo-pages a.active {
		background: color-mix(in srgb, currentColor 12%, transparent);
		font-weight: 600;
	}

	.policy-snapshot {
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
		border: 1px solid color-mix(in srgb, currentColor 20%, transparent);
		background: color-mix(in srgb, currentColor 6%, transparent);
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.policy-snapshot-help {
		margin: 0.5rem 0 0;
		font-size: 0.875rem;
		opacity: 0.85;
	}

	:global(pie-section-player-splitpane) {
		display: flex;
		flex: 1;
		min-height: 0;
		overflow: hidden;
		background: var(--pie-background-dark, #ecedf1);
	}
</style>
