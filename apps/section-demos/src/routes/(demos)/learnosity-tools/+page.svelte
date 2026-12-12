<script lang="ts">
	/*
	 * PIE's tools set up to look and behave like Learnosity's, each through an
	 * option a host sets: the answer eliminator's masking interaction and hatch
	 * strategy, the line reader's frame tokens, and an accessibility panel the
	 * host writes itself and adds through the section toolbar's `hostButtons`.
	 * The toolkit is composed around a scope per item, with a section toolbar on
	 * the right where Learnosity's tool strip sits.
	 */
	import '@pie-players/pie-theme';
	import '@pie-players/pie-theme/font-sizes.css';
	import '@pie-players/pie-assessment-toolkit/components/pie-assessment-toolkit-element';
	import '@pie-players/pie-assessment-toolkit/components/item-scope-element';
	import '@pie-players/pie-assessment-toolkit/components/item-toolbar-element';
	import '@pie-players/pie-assessment-toolkit/components/section-toolbar-element';
	import '@pie-players/pie-item-player';
	import type { ToolbarItem } from '@pie-players/pie-assessment-toolkit';
	import type { AssessmentEntity, ItemEntity } from '@pie-players/pie-players-shared/types';
	import LearnosityAccessibilityPanel from '#lib/demo-runtime/components/LearnosityAccessibilityPanel.svelte';
	import { createSectionDemoToolRegistry } from '#lib/demo-runtime/default-tool-registry.js';
	import { withDemoLoaderOptions } from '#lib/demo-runtime/demo-player-config.js';
	import {
		DEFAULT_PLAYER,
		getUrlEnumParam,
		PLAYER_OPTIONS
	} from '#lib/demo-runtime/demo-page-helpers.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const playerType = getUrlEnumParam('player', PLAYER_OPTIONS, DEFAULT_PLAYER);

	const items = $derived(
		((data.section as any)?.assessmentItemRefs ?? []).map(
			(ref: { item: ItemEntity }) => ref.item
		) as ItemEntity[]
	);
	const sectionId = 'demo-learnosity-tools';
	const toolRegistry = createSectionDemoToolRegistry();
	const tools = {
		placement: { section: ['lineReader'], item: ['answerEliminator'] }
	} as const;
	const assessment: AssessmentEntity = {
		id: 'section-demos.learnosity-tools',
		name: 'Learnosity-style tools',
		personalNeedsProfile: { supports: ['answerEliminator', 'lineReader'] },
		settings: {
			toolParameters: { answerEliminator: { strategy: 'hatch', interaction: 'masking' } }
		}
	} as AssessmentEntity;

	let panel: LearnosityAccessibilityPanel | null = $state(null);
	// Learnosity's accessibility glyph: a figure in a circle.
	const ACCESSIBILITY_ICON = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="7.3" r="1.5" fill="currentColor"/><path d="M7.5 10h9M12 10v4.2M12 14.2l-2.3 3.8M12 14.2l2.3 3.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
	const hostButtons: ToolbarItem[] = [
		{
			id: 'learnosity-accessibility',
			label: 'Accessibility tools',
			ariaLabel: 'Accessibility tools',
			tooltip: 'Accessibility tools',
			icon: ACCESSIBILITY_ICON,
			onClick: () => panel?.open()
		}
	];

	const playerConfig = withDemoLoaderOptions<{ loaderOptions?: Record<string, unknown> }>({});
	const env = { mode: 'gather', role: 'student' } as const;
	const sessions = new Map<string, { id: string; data: unknown[] }>();
	const sessionFor = (item: ItemEntity) => {
		const id = item.id ?? '';
		let session = sessions.get(id);
		if (!session) {
			session = { id: `${id}-session`, data: [] };
			sessions.set(id, session);
		}
		return session;
	};
</script>

<svelte:head>
	<title>{data.demo?.name || 'Learnosity-style tools'} - PIE Section Demos</title>
</svelte:head>

<!-- svelte-ignore a11y_misplaced_scope -->
<pie-theme scope="document" theme="light">
	<main class="learnosity-tools-page">
		<h1>{data.demo?.name || 'Learnosity-style tools'}</h1>
		<p>{data.demo?.description}</p>

		<pie-assessment-toolkit assessment-id={assessment.id} {assessment} {tools} {toolRegistry}>
			<div class="learnosity-tools-activity" data-pie-tool-overlay-boundary>
				<div class="learnosity-tools-items">
					{#each items as item (item.id)}
						<pie-item-scope item-id={item.id} {item}>
							<article class="learnosity-tools-item" data-testid={item.id}>
								<header class="learnosity-tools-item-header">
									<h2>{item.name}</h2>
									<pie-item-toolbar></pie-item-toolbar>
								</header>
								<div data-region="content">
									<pie-item-player
										config={item.config}
										{env}
										session={sessionFor(item)}
										loaderOptions={playerConfig.loaderOptions}
										strategy={playerType}
									></pie-item-player>
								</div>
							</article>
						</pie-item-scope>
					{/each}
				</div>
				<pie-section-toolbar
					class="learnosity-tools-strip"
					section-id={sectionId}
					enabled-tools="lineReader"
					position="right"
					{toolRegistry}
					{hostButtons}
				></pie-section-toolbar>
			</div>
		</pie-assessment-toolkit>

		<LearnosityAccessibilityPanel bind:this={panel} />
	</main>
</pie-theme>

<style>
	/* Learnosity's line reader fill; its geometry and controls are PIE's own. */
	.learnosity-tools-page {
		--pie-tool-line-reader-frame-color: #1a1a1a;
		--pie-tool-line-reader-frame-opacity: 0.88;
		display: flex;
		flex-direction: column;
		gap: 1rem;
		max-width: 64rem;
		margin: 0 auto;
		padding: 1.5rem 1rem;
	}

	.learnosity-tools-activity {
		position: relative;
		display: flex;
		align-items: flex-start;
		gap: 1rem;
	}

	.learnosity-tools-items {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 1rem;
		min-width: 0;
	}

	.learnosity-tools-strip {
		position: sticky;
		top: 1rem;
	}

	.learnosity-tools-item {
		padding: 1rem;
		border-radius: 0.75rem;
		background: var(--pie-white, #fff);
		color: var(--pie-text, #111827);
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
	}

	.learnosity-tools-item-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.learnosity-tools-item-header h2 {
		margin: 0;
		font-size: 1.125rem;
	}
</style>
