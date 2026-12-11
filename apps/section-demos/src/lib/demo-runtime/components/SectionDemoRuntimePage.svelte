<script lang="ts">
	import { browser } from '$app/env';
	import { afterNavigate, goto } from '$app/navigation';
	import { untrack } from 'svelte';
	import {
		CompositeInstrumentationProvider,
		DebugPanelInstrumentationProvider,
		NewRelicInstrumentationProvider
	} from '@pie-players/pie-players-shared';
	import {
		createToolsConfig,
		ToolkitCoordinator,
		type ToolkitCoordinatorHooks
	} from '@pie-players/pie-assessment-toolkit';
	import '@pie-players/pie-section-player/components/section-player-splitpane-element';
	import '@pie-players/pie-section-player';
	import DemoRuntimeChrome from '#lib/demo-runtime/components/DemoRuntimeChrome.svelte';
	import { demoLocale } from '#lib/demo-locale.svelte.js';
	import {
		applyDaisyTheme,
		applyToolkitScheme,
		ATTEMPT_QUERY_PARAM,
		ATTEMPT_STORAGE_KEY,
		bindDemoAssessment,
		createAttemptId,
		CARD_TOOLBAR_OPTIONS,
		DAISY_THEME_STORAGE_KEY,
		DEFAULT_DAISY_THEME,
		DEMO_ASSESSMENT_ID,
		getOrCreateAttemptId,
		getUrlEnumParam,
		LAYOUT_OPTIONS,
		MODE_OPTIONS,
		onSectionSessionChanged,
		DEFAULT_PLAYER,
		PLAYER_OPTIONS
	} from '#lib/demo-runtime/demo-page-helpers.js';
	import { withDemoLoaderOptions } from '#lib/demo-runtime/demo-player-config.js';
	import { createDemoInterfaceI18n } from '#lib/demo-runtime/demo-interface-i18n.js';
	import { SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER } from '#lib/demo-runtime/section-demos-default-tts.js';
	import {
		createSectionDemoToolRegistry,
		type SectionDemoCalculatorProvider
	} from '#lib/demo-runtime/default-tool-registry.js';
	import { preloadSectionElements } from '#lib/demo-runtime/preload-utils.js';
	import { createItemDataCalculatorIntegration } from '#lib/demo-runtime/item-data-calculator-tools.js';
	import type { DemoRouteData } from '#lib/content/demo-load.js';
	import type { I18nServiceApi } from '@pie-players/pie-players-shared/i18n';

	let {
		data,
		/**
		 * Opt into the interface-locale switcher.
		 *
		 * One flag rather than two, because the selector and the `locale` the player
		 * receives cannot usefully disagree: a demo showing the control has to act on
		 * it, and a demo passing a locale with no control cannot be switched back.
		 * Left off, this page renders the English a host that supplies no locale gets.
		 */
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
	// The `locale` the player is driven by. For the switcher demo the provider is
	// always supplied through `runtime.i18n`, and a supplied provider is driven
	// only by the attribute — so "no choice" names `en-US` explicitly rather than
	// unset, which would leave the provider at whichever locale it last held.
	// Every other demo passes neither a provider nor a locale: unset is what a
	// host most often sends, and the players resolve it to `en-US` without
	// consulting the browser.
	const playerLocale = $derived(
		localeSwitcher ? (demoLocale() || 'en-US') : ''
	);
	// The provider handed to the player through `runtime.i18n`: bundled catalogs
	// first, the generated tier behind them, and the pseudo-locales as host
	// messages. Built once for every demo, asynchronously, because the
	// pseudo-localized catalog derives from the bundled English one. Until it is
	// resident the player builds its own, which renders the same English.
	//
	// Every demo supplies it since the bundled set narrowed to `en-US`: a demo
	// that passes no locale resolves `en-US` exactly as before (the provider
	// idles at its default), while a locale named on a layout — the way a host
	// opts in — reaches Dutch and the rest of the tier through this provider.
	let demoInterfaceI18n = $state<I18nServiceApi | null>(null);
	$effect(() => {
		if (demoInterfaceI18n) return;
		void createDemoInterfaceI18n()
			.then((provider) => {
				demoInterfaceI18n = provider;
			})
			.catch(() => {});
	});
	const runtimeI18n = $derived(demoInterfaceI18n ?? undefined);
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
	const calculatorProviderAtInit = untrack(() => calculatorProvider);
	const toolRegistry = createSectionDemoToolRegistry();
	/*
	 * The provider selection, plus whatever configuration the route asked for. The
	 * two are separate seams: `provider.id` picks the adapter, and `restrictedMode`
	 * and `settings` sit beside it as vendor-neutral fields the adapter reads.
	 */
	const calculatorToolProvider = {
		provider:
			calculatorProviderAtInit === 'cortex'
				? { id: 'calculator-cortex' }
				: calculatorProviderAtInit === 'geogebra'
					? { id: 'calculator-geogebra' }
					: {
							id: 'calculator-desmos',
							runtime: { authFetcher: fetchDesmosAuthConfig }
						},
		...untrack(() => calculatorConfig)
	};

	// Level 3: explicit host-managed coordinator initialization.
	const toolsConfigResult = createToolsConfig({
		source: `section-demos.${demoRuntimeId}`,
		strictness: 'error',
		toolRegistry,
		tools: {
			providers: {
				textToSpeech: SECTION_DEMOS_DEFAULT_TTS_TOOL_PROVIDER,
				calculator: calculatorToolProvider,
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
	const sectionInstrumentationProvider = new CompositeInstrumentationProvider([
		new NewRelicInstrumentationProvider(),
		new DebugPanelInstrumentationProvider()
	]);
	void sectionInstrumentationProvider
		.initialize()
		.then(() => {
			sectionInstrumentationProvider.trackMetric('demo.instrumentation.bootstrap', 1, {
				app: 'section-demos',
				demo: demoRuntimeId,
				category: 'demo'
			});
		})
		.catch(() => {});
	const sectionPlayerConfig = withDemoLoaderOptions({
		loaderConfig: {
			trackPageActions: true,
			instrumentationProvider: sectionInstrumentationProvider
		}
	});
	const coordinator = new ToolkitCoordinator({
		assessmentId: DEMO_ASSESSMENT_ID,
		toolRegistry,
		toolConfigStrictness: 'error',
		tools: toolkitToolsConfig,
		toolContextResolvers: itemDataCalculatorIntegration?.toolContextResolvers
	});

	let selectedPlayerType = $state(getUrlEnumParam('player', PLAYER_OPTIONS, DEFAULT_PLAYER));
	let roleType = $state<'candidate' | 'scorer'>(getUrlEnumParam('mode', MODE_OPTIONS, 'candidate'));
	let layoutType = $state<'splitpane' | 'vertical'>(
		getUrlEnumParam('layout', LAYOUT_OPTIONS, 'splitpane')
	);
	// Where the item and passage cards lay out their toolbars: `?cardToolbar=right`.
	const cardToolbarPosition = getUrlEnumParam('cardToolbar', CARD_TOOLBAR_OPTIONS, 'top');
	let selectedDaisyTheme = $state<string>(DEFAULT_DAISY_THEME);
	let attemptId = $state(getOrCreateAttemptId());
	let routerReady = $state(false);
	afterNavigate(({ shallow, type }) => {
		if (shallow && type === 'goto') return;
		routerReady = true;
	});
	let playerInstanceKey = $state(0);
	let preloadedReady = $state(false);
	let preloadedError = $state<string | null>(null);
	let playerHostElement: HTMLElement | null = $state(null);

	let showSessionPanel = $state(false);
	let showEventPanel = $state(false);
	let showInstrumentationPanel = $state(false);
	let showSourcePanel = $state(false);
	let showPnpPanel = $state(false);
	let showTtsPanel = $state(false);
	let showSessionDbPanel = $state(false);
	let sessionDebuggerElement: any = $state(null);
	let eventDebuggerElement: any = $state(null);
	let instrumentationDebuggerElement: any = $state(null);
	let pnpDebuggerElement: any = $state(null);

	const DEMO_PERSISTENCE_STORAGE_PREFIX = `pie:section-controller:v1:${DEMO_ASSESSMENT_ID}:`;
	let resolvedSectionForPlayer = $derived(data.section as any);
	// Re-runs only when `resolvedSectionForPlayer` recomputes, which is what keeps
	// the binding off the engine's change feed — see `bindDemoAssessment`.
	$effect(() => {
		bindDemoAssessment(coordinator, resolvedSectionForPlayer as any);
	});

	let sessionPanelSectionId = $derived(
		String(
			(resolvedSectionForPlayer as any)?.identifier ||
				`section-${String((data?.demo as any)?.id || 'default')}`
		)
	);
	let sourcePanelJson = $derived(JSON.stringify(resolvedSectionForPlayer, null, 2));
	let pieEnv = $derived<{ mode: 'gather' | 'view' | 'evaluate'; role: 'student' | 'instructor' }>({
		mode: roleType === 'candidate' ? 'gather' : 'evaluate',
		role: roleType === 'candidate' ? 'student' : 'instructor'
	});

	function handleDaisyThemeSelection(theme: string) {
		if (!browser) return;
		applyDaisyTheme(theme, (nextTheme) => {
			selectedDaisyTheme = nextTheme;
		});
		applyToolkitScheme('default');
	}

	coordinator.setHooks({
		onFrameworkError: (model) => {
			console.error('[Demo] Toolkit framework error:', model);
		}
	} satisfies ToolkitCoordinatorHooks);

	function wireCloseListener(target: any, onClose: () => void) {
		if (!target) return;
		target.addEventListener('close', onClose as EventListener);
		return () => {
			target.removeEventListener('close', onClose as EventListener);
		};
	}

	$effect(() => {
		preloadedReady = selectedPlayerType !== 'preloaded';
		preloadedError = null;
		if (selectedPlayerType !== 'preloaded') return;
		return preloadSectionElements(resolvedSectionForPlayer, {
			ready: () => (preloadedReady = true),
			failed: (error) => (preloadedError = error.message)
		});
	});

	$effect(() => {
		if (!browser || !routerReady || !attemptId) return;
		const url = new URL(window.location.href);
		const existingAttemptId = url.searchParams.get(ATTEMPT_QUERY_PARAM);
		const existingLayout = url.searchParams.get('layout');
		if (existingAttemptId === attemptId && existingLayout === layoutType) return;
		url.searchParams.set(ATTEMPT_QUERY_PARAM, attemptId);
		url.searchParams.set('layout', layoutType);
		goto(url, { shallow: true, replace: true });
	});

	$effect(() => {
		if (!browser) return;
		const storedDaisyTheme =
			window.localStorage.getItem(DAISY_THEME_STORAGE_KEY) || DEFAULT_DAISY_THEME;
		applyDaisyTheme(storedDaisyTheme, (nextTheme) => {
			selectedDaisyTheme = nextTheme;
		});
	});

	$effect(() => {
		if (!sessionDebuggerElement) return;
		sessionDebuggerElement.toolkitCoordinator = coordinator;
		sessionDebuggerElement.sectionId = sessionPanelSectionId;
		sessionDebuggerElement.attemptId = attemptId;
	});

	$effect(() => {
		if (!pnpDebuggerElement) return;
		pnpDebuggerElement.sectionData = resolvedSectionForPlayer;
		pnpDebuggerElement.roleType = roleType;
		pnpDebuggerElement.toolkitCoordinator = coordinator;
		pnpDebuggerElement.editable = true;
	});

	$effect(() => {
		if (!sessionDebuggerElement) return;
		return wireCloseListener(sessionDebuggerElement, () => {
			showSessionPanel = false;
		});
	});

	$effect(() => {
		if (!pnpDebuggerElement) return;
		return wireCloseListener(pnpDebuggerElement, () => {
			showPnpPanel = false;
		});
	});

	$effect(() => {
		if (!eventDebuggerElement) return;
		return wireCloseListener(eventDebuggerElement, () => {
			showEventPanel = false;
		});
	});

	$effect(() => {
		if (!instrumentationDebuggerElement) return;
		return wireCloseListener(instrumentationDebuggerElement, () => {
			showInstrumentationPanel = false;
		});
	});

	let warnedQuotaExceeded = false;
	function persistSectionSession() {
		const controller = coordinator?.getSectionController?.({
			sectionId: sessionPanelSectionId,
			attemptId
		});
		if (!controller?.persist) return;
		void Promise.resolve(controller.persist()).catch((error: unknown) => {
			const isQuotaError =
				error instanceof DOMException && error.name === 'QuotaExceededError';
			if (isQuotaError) {
				if (!warnedQuotaExceeded) {
					warnedQuotaExceeded = true;
					console.warn(
						'[section-demo runtime] Storage quota exceeded while persisting section session; persistence is skipped until storage is cleared.'
					);
				}
				return;
			}
			console.error('[section-demo runtime] Failed to persist section session:', error);
		});
	}

	$effect(() =>
		onSectionSessionChanged(playerHostElement, () => {
			sessionDebuggerElement?.refreshFromHost?.();
			persistSectionSession();
		})
	);

	async function fetchDesmosAuthConfig() {
		const response = await fetch('/api/tools/desmos/auth');
		if (!response.ok) {
			throw new Error(`Desmos auth request failed (${response.status})`);
		}
		const payload = await response.json();
		return payload?.apiKey ? { apiKey: payload.apiKey } : {};
	}

	async function resetSessions() {
		try {
			await coordinator?.disposeSectionController?.({
				sectionId: sessionPanelSectionId,
				attemptId,
				clearPersistence: true,
				persistBeforeDispose: false
			});
		} catch (e) {
			console.warn('[Demo] Failed to clear section-controller persistence during reset:', e);
		}
		if (browser) {
			const keysToRemove: string[] = [];
			for (let index = 0; index < window.localStorage.length; index += 1) {
				const key = window.localStorage.key(index);
				if (!key) continue;
				if (key.startsWith(DEMO_PERSISTENCE_STORAGE_PREFIX)) {
					keysToRemove.push(key);
				}
			}
			for (const key of keysToRemove) {
				window.localStorage.removeItem(key);
			}
			window.localStorage.removeItem(ATTEMPT_STORAGE_KEY);
			const nextAttemptId = createAttemptId();
			window.localStorage.setItem(ATTEMPT_STORAGE_KEY, nextAttemptId);
			attemptId = nextAttemptId;
			window.location.reload();
		}
	}
</script>

<svelte:head>
	<title>{data.demo?.name || 'Demo'} - Direct Layout</title>
</svelte:head>

<DemoRuntimeChrome
	{data}
	{roleType}
	{layoutType}
	{selectedPlayerType}
	{attemptId}
	{selectedDaisyTheme}
	sectionId={sessionPanelSectionId}
	{sourcePanelJson}
	toolkitCoordinator={coordinator}
	showLocaleSelect={localeSwitcher}
	onReset={() => void resetSessions()}
	onSetSplitpaneLayout={() => (layoutType = 'splitpane')}
	onSetVerticalLayout={() => (layoutType = 'vertical')}
	onSelectDaisyTheme={handleDaisyThemeSelection}
	bind:showSessionPanel
	bind:showEventPanel
	bind:showInstrumentationPanel
	bind:showSourcePanel
	bind:showPnpPanel
	bind:showTtsPanel
	bind:showSessionDbPanel
	bind:sessionDebuggerElement
	bind:eventDebuggerElement
	bind:instrumentationDebuggerElement
	bind:pnpDebuggerElement
>
	{#key `${sessionPanelSectionId}:${attemptId}:${playerInstanceKey}`}
		{#if preloadedError}
			<div class="preload-status error">Preloading elements failed: {preloadedError}</div>
		{:else if selectedPlayerType === 'preloaded' && !preloadedReady}
			<div class="preload-status">Preloading section item bundles...</div>
		{:else if layoutType === 'vertical'}
			<pie-section-player-vertical
				bind:this={playerHostElement}
				section-id={sessionPanelSectionId}
				attempt-id={attemptId}
				runtime={ {
					assessmentId: DEMO_ASSESSMENT_ID,
					playerType: selectedPlayerType,
					lazyInit: true,
					tools: toolkitToolsConfig,
					player: sectionPlayerConfig,
					env: pieEnv,
					coordinator: coordinator,
					i18n: runtimeI18n
				} }
				section={resolvedSectionForPlayer}
				{toolRegistry}
				toolbar-position="right"
				card-toolbar-position={cardToolbarPosition}
				show-toolbar={true}
				locale={playerLocale}
			></pie-section-player-vertical>
		{:else}
			<pie-section-player-splitpane
				bind:this={playerHostElement}
				section-id={sessionPanelSectionId}
				attempt-id={attemptId}
				runtime={ {
					assessmentId: DEMO_ASSESSMENT_ID,
					playerType: selectedPlayerType,
					lazyInit: true,
					tools: toolkitToolsConfig,
					player: sectionPlayerConfig,
					env: pieEnv,
					coordinator: coordinator,
					i18n: runtimeI18n
				} }
				section={resolvedSectionForPlayer}
				{toolRegistry}
				toolbar-position="right"
				card-toolbar-position={cardToolbarPosition}
				show-toolbar={true}
				locale={playerLocale}
			></pie-section-player-splitpane>
		{/if}
	{/key}
</DemoRuntimeChrome>

<style>
	:global(pie-section-player-splitpane),
	:global(pie-section-player-vertical) {
		display: flex;
		flex: 1;
		height: 100%;
		min-height: 0;
		overflow: hidden;
		background: var(--pie-background-dark, #ecedf1);
	}

	.preload-status {
		padding: 0.75rem 1rem;
		color: var(--color-base-content);
		opacity: 0.8;
	}

	.preload-status.error {
		color: var(--color-error);
		opacity: 1;
	}
</style>
