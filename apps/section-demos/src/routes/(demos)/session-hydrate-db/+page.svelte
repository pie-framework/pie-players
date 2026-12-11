<script lang="ts">
	import { applyOverridesToSection } from '@pie-players/demo-ui/element-versions';
	import {
		createToolsConfig,
		type SectionControllerHandle,
		ToolkitCoordinator
	} from '@pie-players/pie-assessment-toolkit';
	import { SECTION_PLAYER_PREFERRED_TOOL_PLACEMENT } from '@pie-players/pie-default-tool-loaders';
	import SectionDemoShell from '#lib/demo-runtime/components/SectionDemoShell.svelte';
	import {
		deleteSnapshotFromSessionDb,
		loadSessionDemoActivity,
		loadSnapshotFromSessionDb,
		saveSnapshotToSessionDb
	} from '#lib/demo-runtime/session-demo-db-client.js';
	import {
		bindDemoAssessment,
		DEMO_ASSESSMENT_ID,
		getOrCreateAttemptId
	} from '#lib/demo-runtime/demo-page-helpers.js';
	import { SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER } from '#lib/demo-runtime/section-demos-default-tts.js';
	import {
		createSectionDemoToolRegistry,
		sectionDemoCalculatorProvider
	} from '#lib/demo-runtime/default-tool-registry.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const toolRegistry = createSectionDemoToolRegistry();

	// Level 5: route-owned session hydration, save, and reset strategy.
	const sessionDbApi = {
		bootstrap: loadSessionDemoActivity,
		loadSnapshot: loadSnapshotFromSessionDb,
		saveSnapshot: saveSnapshotToSessionDb,
		deleteSnapshot: deleteSnapshotFromSessionDb
	};
	const bootstrap = (() => {
		try {
			const toolsConfigResult = createToolsConfig({
				source: 'section-demos.session-hydrate-db',
				strictness: 'error',
				toolRegistry,
				tools: {
					providers: {
						textToSpeech: SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER,
						calculator: sectionDemoCalculatorProvider(),
						annotationToolbar: {
							enabled: true
						}
					},
					placement: SECTION_PLAYER_PREFERRED_TOOL_PLACEMENT
				}
			});
			if (toolsConfigResult.diagnostics.length > 0) {
				console.warn(
					'[session-hydrate-db demo] tools config diagnostics:',
					toolsConfigResult.diagnostics
				);
			}
			return {
				bootstrapErrorMessage: null as string | null,
				toolkitToolsConfig: toolsConfigResult.config,
				coordinator: new ToolkitCoordinator({
					assessmentId: DEMO_ASSESSMENT_ID,
					toolRegistry,
					toolConfigStrictness: 'error',
					tools: toolsConfigResult.config,
					hooks: {
						async createSectionSessionPersistence(context) {
							const targetSectionId = context.key.sectionId;
							return {
								async loadSession() {
									if (!dbHydrateEnabled) return null;
									return await loadSnapshotFromDb(targetSectionId);
								},
								async saveSession(_ctx, session) {
									if (!dbHydrateEnabled || isDemoDbAutoPersistSuppressed()) return;
									await saveSnapshotToDb(targetSectionId, (session || { itemSessions: {} }) as any);
								},
								async clearSession() {
									await deleteSnapshotFromDb(targetSectionId);
								}
							};
						}
					}
				})
			};
		} catch (error) {
			console.error('[session-hydrate-db demo] config/coordinator bootstrap failed', error);
			return {
				bootstrapErrorMessage: error instanceof Error ? error.message : String(error),
				toolkitToolsConfig: {},
				coordinator: null as ToolkitCoordinator | null
			};
		}
	})();
	const { bootstrapErrorMessage, toolkitToolsConfig, coordinator } = bootstrap;

	let shell = $state<ReturnType<typeof SectionDemoShell>>();
	// The attempt keys the session database, so the page holds it.
	let attemptId = $state(getOrCreateAttemptId());

	let dbHydrateEnabled = $state(false);
	let dbErrorMessage = $state<string | null>(null);
	let suppressDemoDbAutoPersist = $state(false);
	let suppressDemoDbAutoPersistUntilMs = $state(0);
	let lastPersistedSnapshotFingerprint = $state<string | null>(null);
	let serverLoadedSection = $state<any>(null);

	let resolvedSectionForPlayer = $derived.by(() => {
		const routeSection = data.section as any;
		const routeSectionId = String(routeSection?.identifier || routeSection?.id || '');
		const serverSectionId = String(serverLoadedSection?.identifier || serverLoadedSection?.id || '');
		const canUseServerSection =
			Boolean(serverLoadedSection) && Boolean(routeSectionId) && serverSectionId === routeSectionId;
		const section = (canUseServerSection ? serverLoadedSection : routeSection) || routeSection;
		return section;
	});

	// The player forwards `assessment` only to a coordinator it owns, so a
	// demo-built coordinator gets the assessment directly.
	$effect(() => {
		bindDemoAssessment(coordinator, resolvedSectionForPlayer as any);
	});
	let routeSectionId = $derived(
		String((data.section as any)?.identifier || (data.section as any)?.id || '')
	);

	function buildSnapshotFingerprint(snapshot: unknown): string {
		try {
			return JSON.stringify(snapshot || {});
		} catch {
			return String(Date.now());
		}
	}

	function isDemoDbAutoPersistSuppressed(): boolean {
		return suppressDemoDbAutoPersist || Date.now() < suppressDemoDbAutoPersistUntilMs;
	}

	// Persist a session change only when the snapshot differs from the last one
	// written, and not while a DB reset is settling.
	function shouldPersist(controller: SectionControllerHandle): boolean {
		if (isDemoDbAutoPersistSuppressed()) return false;
		const nextFingerprint = buildSnapshotFingerprint(controller.getSession?.());
		if (nextFingerprint === lastPersistedSnapshotFingerprint) return false;
		lastPersistedSnapshotFingerprint = nextFingerprint;
		return true;
	}

	async function bootstrapSessionDemoDb(reset = true) {
		const response = await sessionDbApi.bootstrap({
			assessmentId: DEMO_ASSESSMENT_ID,
			attemptId,
			sectionId: routeSectionId,
			reset
		});
		// The server returns the authored section, whose elements name `@latest`,
		// which the esm strategy refuses: load it at the route section's versions.
		serverLoadedSection =
			applyOverridesToSection(response.section as any, data.elementVersions) || data.section;
	}

	async function loadSnapshotFromDb(sectionId: string) {
		return await sessionDbApi.loadSnapshot({
			assessmentId: DEMO_ASSESSMENT_ID,
			sectionId,
			attemptId
		});
	}

	async function saveSnapshotToDb(sectionId: string, snapshot: any) {
		await sessionDbApi.saveSnapshot({
			assessmentId: DEMO_ASSESSMENT_ID,
			sectionId,
			attemptId,
			snapshot
		});
	}

	async function deleteSnapshotFromDb(sectionId: string) {
		await sessionDbApi.deleteSnapshot({
			assessmentId: DEMO_ASSESSMENT_ID,
			sectionId,
			attemptId
		});
	}

	async function disposeActiveSectionControllerForDbReset() {
		try {
			await coordinator?.disposeSectionController?.({
				sectionId: routeSectionId,
				attemptId,
				persistBeforeDispose: false,
				clearPersistence: true
			});
		} catch (error) {
			console.warn('[Demo] Failed to dispose section controller before DB reset:', error);
		}
	}

	$effect(() => {
		void attemptId;
		void routeSectionId;
		dbHydrateEnabled = true;
		dbErrorMessage = null;
		let cancelled = false;
		// Never force a DB reset on cold mount: the Student/Scorer toggle (and any
		// other navigation) is a full page reload, so any in-memory "already
		// bootstrapped this attempt" flag is wiped before this effect runs and a
		// reset would clobber the student's saved answers. The server's
		// seedIfNeeded(reset=false) path already seeds empty snapshots when the
		// attempt is new and leaves existing snapshots alone. Explicit reset paths
		// (resetServerDb / resetSessions) pass reset=true themselves.
		void bootstrapSessionDemoDb(false)
			.catch((error) => {
				if (cancelled) return;
				dbErrorMessage = error instanceof Error ? error.message : String(error);
			});
		return () => {
			cancelled = true;
		};
	});

	async function resetServerDb() {
		dbErrorMessage = null;
		suppressDemoDbAutoPersist = true;
		suppressDemoDbAutoPersistUntilMs = Date.now() + 1200;
		try {
			await disposeActiveSectionControllerForDbReset();
			await bootstrapSessionDemoDb(true);
			lastPersistedSnapshotFingerprint = null;
			shell?.remountPlayer();
		} catch (error) {
			dbErrorMessage = error instanceof Error ? error.message : String(error);
		} finally {
			setTimeout(() => {
				suppressDemoDbAutoPersist = false;
			}, 1250);
		}
	}
</script>

{#if bootstrapErrorMessage}
	<div class="bootstrap-error" role="alert" data-testid="demo-bootstrap-error">
		<strong>Demo bootstrap failed before toolkit mount.</strong>
		<pre>{bootstrapErrorMessage}</pre>
	</div>
{:else}
	<SectionDemoShell
		bind:this={shell}
		{data}
		{coordinator}
		section={resolvedSectionForPlayer}
		bind:attemptId
		{shouldPersist}
		isSessionHydrateDbDemo={true}
		{dbErrorMessage}
		onResetDb={() => void resetServerDb()}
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
{/if}

<style>
	.bootstrap-error {
		padding: 0.75rem 1rem;
		color: var(--color-error);
	}
</style>
