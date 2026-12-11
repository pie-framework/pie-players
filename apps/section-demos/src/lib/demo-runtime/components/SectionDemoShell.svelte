<script lang="ts" module>
	import type { Attachment } from 'svelte/attachments';
	import type { I18nServiceApi } from '@pie-players/pie-players-shared/i18n';
	import { CARD_TOOLBAR_OPTIONS, PLAYER_OPTIONS } from '#lib/demo-runtime/demo-page-helpers.js';

	/**
	 * What a page's `player` snippet renders its layout element from. Reading a
	 * field tracks it, so the element follows the menu bar's choices.
	 */
	export interface SectionDemoPlayer {
		/** `splitpane` or `vertical`, as the menu bar sets it. */
		readonly layoutType: 'splitpane' | 'vertical';
		readonly sectionId: string;
		readonly attemptId: string;
		/** The section the shell resolved: the page's `section`, else the route's. */
		readonly section: any;
		/**
		 * The layout's `runtime`, less what the page decides: `tools`, and
		 * `coordinator` when the page builds its own.
		 */
		readonly runtime: {
			assessmentId: string;
			playerType: (typeof PLAYER_OPTIONS)[number];
			lazyInit: true;
			player: Record<string, unknown>;
			env: { mode: 'gather' | 'evaluate'; role: 'student' | 'instructor' };
			i18n: I18nServiceApi | undefined;
		};
		/** The layout's `locale`: the switcher's choice, else empty. */
		readonly locale: string;
		/**
		 * The layout's `card-toolbar-position`: where the item and passage cards lay
		 * out their toolbars, from `?cardToolbar=` (`right` puts them in a rail along
		 * each card's trailing edge), else `top`.
		 */
		readonly cardToolbarPosition: (typeof CARD_TOOLBAR_OPTIONS)[number];
		/** Attach to the layout element; the shell persists on its `session-changed`. */
		readonly attach: Attachment<HTMLElement>;
	}
</script>

<script lang="ts">
	/*
	 * Everything a section demo page shares: the chrome and its debugger panels,
	 * the player type, mode, layout and theme the menu bar picks, the attempt and
	 * its URL, Reset, persisting the section session on each change, preloading
	 * for the `preloaded` player type, instrumentation, and the interface-locale
	 * provider. A page keeps what its integration demonstrates: how it gets the
	 * coordinator, the tools it configures, and the layout element it renders in
	 * its `player` snippet.
	 */
	import { browser } from '$app/env';
	import { afterNavigate, goto } from '$app/navigation';
	import { type Snippet, untrack } from 'svelte';
	import {
		CompositeInstrumentationProvider,
		DebugPanelInstrumentationProvider,
		NewRelicInstrumentationProvider
	} from '@pie-players/pie-players-shared';
	import type {
		SectionControllerHandle,
		ToolkitCoordinatorApi,
		ToolkitCoordinatorHooks
	} from '@pie-players/pie-assessment-toolkit';
	import '@pie-players/pie-section-player/components/section-player-splitpane-element';
	import '@pie-players/pie-section-player';
	import DemoRuntimeChrome from './DemoRuntimeChrome.svelte';
	import { demoLocale } from '#lib/demo-locale.svelte.js';
	import {
		applyDaisyTheme,
		applyToolkitScheme,
		ATTEMPT_QUERY_PARAM,
		ATTEMPT_STORAGE_KEY,
		createAttemptId,
		DAISY_THEME_STORAGE_KEY,
		DEFAULT_DAISY_THEME,
		DEFAULT_PLAYER,
		DEMO_ASSESSMENT_ID,
		getOrCreateAttemptId,
		getUrlEnumParam,
		LAYOUT_OPTIONS,
		MODE_OPTIONS,
		onSectionSessionChanged
	} from '#lib/demo-runtime/demo-page-helpers.js';
	import { withDemoLoaderOptions } from '#lib/demo-runtime/demo-player-config.js';
	import { createDemoInterfaceI18n } from '#lib/demo-runtime/demo-interface-i18n.js';
	import { preloadSectionElements } from '#lib/demo-runtime/preload-utils.js';
	import type { DemoRouteData } from '#lib/content/demo-load.js';

	interface Props {
		data: DemoRouteData;
		/**
		 * The coordinator the layout runs on: the one the page builds and passes
		 * in `runtime.coordinator`, or the one the player reports in
		 * `toolkit-ready`, null until then. The debuggers, Reset and persistence
		 * act on it.
		 */
		coordinator: ToolkitCoordinatorApi | null;
		/** The section the layout renders, when it is not the route's. */
		section?: unknown;
		/** The document title; the demo's name and "Direct Layout" when unset. */
		title?: string;
		/**
		 * Opt into the interface-locale switcher.
		 *
		 * One flag rather than two, because the selector and the `locale` the player
		 * receives cannot usefully disagree: a demo showing the control has to act on
		 * it, and a demo passing a locale with no control cannot be switched back.
		 * Left off, the layout gets the English a host that supplies no locale gets.
		 */
		localeSwitcher?: boolean;
		/** `runtime.player` fields beside the shell's instrumentation `loaderConfig`. */
		playerConfig?: Record<string, unknown>;
		/**
		 * Pins the player type instead of reading `?player=`. A page that pins
		 * `preloaded` registers its own elements, so the shell preloads nothing.
		 */
		playerType?: (typeof PLAYER_OPTIONS)[number];
		/** The attempt, bound by a page that keys its own storage by it. */
		attemptId?: string;
		/** Every section Reset clears, when the page mounts more than one. */
		resetSectionIds?: string[];
		/** Decides whether a session change is persisted; every change is, when unset. */
		shouldPersist?: (controller: SectionControllerHandle) => boolean;
		isSessionHydrateDbDemo?: boolean;
		dbErrorMessage?: string | null;
		onResetDb?: () => void | Promise<void>;
		/** Rendered above the player, inside the chrome. */
		beforePlayer?: Snippet;
		player: Snippet<[SectionDemoPlayer]>;
	}

	let {
		data,
		coordinator,
		section,
		title,
		localeSwitcher = false,
		playerConfig,
		playerType,
		attemptId = $bindable(getOrCreateAttemptId()),
		resetSectionIds,
		shouldPersist,
		isSessionHydrateDbDemo = false,
		dbErrorMessage = null,
		onResetDb,
		beforePlayer,
		player
	}: Props = $props();

	const demoId = untrack(() => data.demo?.id ?? 'section-demo');
	const playerTypeIsPinned = untrack(() => playerType !== undefined);

	// The `locale` the player is driven by. For the switcher demo the provider is
	// always supplied through `runtime.i18n`, and a supplied provider is driven
	// only by the attribute — so "no choice" names `en-US` explicitly rather than
	// unset, which would leave the provider at whichever locale it last held.
	// Every other demo passes no locale: unset is what a host most often sends,
	// and the players resolve it to `en-US` without consulting the browser.
	const playerLocale = $derived(localeSwitcher ? demoLocale() || 'en-US' : '');
	// The provider handed to the player through `runtime.i18n`: bundled catalogs
	// first, the generated tier behind them, and the pseudo-locales as host
	// messages. Built once, asynchronously, because the pseudo-localized catalog
	// derives from the bundled English one. Until it is resident the player
	// builds its own, which renders the same English.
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

	const instrumentationProvider = new CompositeInstrumentationProvider([
		new NewRelicInstrumentationProvider(),
		new DebugPanelInstrumentationProvider()
	]);
	void instrumentationProvider
		.initialize()
		.then(() => {
			instrumentationProvider.trackMetric('demo.instrumentation.bootstrap', 1, {
				app: 'section-demos',
				demo: demoId,
				category: 'demo'
			});
		})
		.catch(() => {});
	const sectionPlayerConfig = $derived(
		withDemoLoaderOptions({
			...playerConfig,
			loaderConfig: {
				trackPageActions: true,
				instrumentationProvider
			}
		})
	);

	let selectedPlayerType = $state(
		untrack(() => playerType) ?? getUrlEnumParam('player', PLAYER_OPTIONS, DEFAULT_PLAYER)
	);
	let roleType = $state<'candidate' | 'scorer'>(getUrlEnumParam('mode', MODE_OPTIONS, 'candidate'));
	let layoutType = $state<'splitpane' | 'vertical'>(
		getUrlEnumParam('layout', LAYOUT_OPTIONS, 'splitpane')
	);
	// Where the item and passage cards lay out their toolbars: `?cardToolbar=right`.
	const cardToolbarPosition = getUrlEnumParam('cardToolbar', CARD_TOOLBAR_OPTIONS, 'top');
	let selectedDaisyTheme = $state<string>(DEFAULT_DAISY_THEME);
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
	const resolvedSection = $derived((section ?? data.section) as any);
	const sectionId = $derived(
		String(resolvedSection?.identifier || `section-${String(data.demo?.id || 'default')}`)
	);
	const sourcePanelJson = $derived(JSON.stringify(resolvedSection, null, 2));
	const pieEnv = $derived<SectionDemoPlayer['runtime']['env']>({
		mode: roleType === 'candidate' ? 'gather' : 'evaluate',
		role: roleType === 'candidate' ? 'student' : 'instructor'
	});
	const runtime = $derived<SectionDemoPlayer['runtime']>({
		assessmentId: DEMO_ASSESSMENT_ID,
		playerType: selectedPlayerType,
		lazyInit: true,
		player: sectionPlayerConfig,
		env: pieEnv,
		i18n: demoInterfaceI18n ?? undefined
	});

	const attachPlayer: Attachment<HTMLElement> = (element) => {
		playerHostElement = element;
		return () => {
			if (playerHostElement === element) playerHostElement = null;
		};
	};
	const playerContext: SectionDemoPlayer = {
		get layoutType() {
			return layoutType;
		},
		get sectionId() {
			return sectionId;
		},
		get attemptId() {
			return attemptId;
		},
		get section() {
			return resolvedSection;
		},
		get runtime() {
			return runtime;
		},
		get locale() {
			return playerLocale;
		},
		cardToolbarPosition,
		attach: attachPlayer
	};

	function handleDaisyThemeSelection(theme: string) {
		if (!browser) return;
		applyDaisyTheme(theme, (nextTheme) => {
			selectedDaisyTheme = nextTheme;
		});
		applyToolkitScheme('default');
	}

	$effect(() => {
		coordinator?.setHooks({
			onFrameworkError: (model) => {
				console.error('[Demo] Toolkit framework error:', model);
			}
		} satisfies ToolkitCoordinatorHooks);
	});

	const needsPreload = $derived(selectedPlayerType === 'preloaded' && !playerTypeIsPinned);
	$effect(() => {
		preloadedReady = !needsPreload;
		preloadedError = null;
		if (!needsPreload) return;
		return preloadSectionElements(resolvedSection, {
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
		sessionDebuggerElement.sectionId = sectionId;
		sessionDebuggerElement.attemptId = attemptId;
	});

	$effect(() => {
		if (!pnpDebuggerElement) return;
		pnpDebuggerElement.sectionData = resolvedSection;
		pnpDebuggerElement.roleType = roleType;
		pnpDebuggerElement.toolkitCoordinator = coordinator;
		pnpDebuggerElement.editable = true;
	});

	// A panel's own close button dispatches `close` and leaves unmounting to
	// the host, which here means clearing the flag that renders it.
	for (const [getPanel, close] of [
		[() => sessionDebuggerElement, () => (showSessionPanel = false)],
		[() => pnpDebuggerElement, () => (showPnpPanel = false)],
		[() => eventDebuggerElement, () => (showEventPanel = false)],
		[() => instrumentationDebuggerElement, () => (showInstrumentationPanel = false)]
	] as const) {
		$effect(() => {
			const panel = getPanel();
			if (!panel) return;
			panel.addEventListener('close', close);
			return () => panel.removeEventListener('close', close);
		});
	}

	let warnedQuotaExceeded = false;
	function persistSectionSession() {
		const controller = coordinator?.getSectionController({ sectionId, attemptId });
		if (!controller?.persist) return;
		if (shouldPersist && !shouldPersist(controller)) return;
		void Promise.resolve(controller.persist()).catch((error: unknown) => {
			const isQuotaError = error instanceof DOMException && error.name === 'QuotaExceededError';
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

	/** Mount a fresh player for the same section and attempt. */
	export function remountPlayer() {
		playerInstanceKey += 1;
		sessionDebuggerElement?.refreshFromHost?.();
	}

	async function resetSessions() {
		for (const id of resetSectionIds ?? [sectionId]) {
			try {
				await coordinator?.disposeSectionController({
					sectionId: id,
					attemptId,
					clearPersistence: true,
					persistBeforeDispose: false
				});
			} catch (e) {
				console.warn('[Demo] Failed to clear section-controller persistence during reset:', e);
			}
		}
		if (!browser) return;
		const keysToRemove: string[] = [];
		for (let index = 0; index < window.localStorage.length; index += 1) {
			const key = window.localStorage.key(index);
			if (key?.startsWith(DEMO_PERSISTENCE_STORAGE_PREFIX)) keysToRemove.push(key);
		}
		for (const key of keysToRemove) window.localStorage.removeItem(key);
		window.localStorage.removeItem(ATTEMPT_STORAGE_KEY);
		const nextAttemptId = createAttemptId();
		window.localStorage.setItem(ATTEMPT_STORAGE_KEY, nextAttemptId);
		attemptId = nextAttemptId;
		window.location.reload();
	}
</script>

<svelte:head>
	<title>{title ?? `${data.demo?.name || 'Demo'} - Direct Layout`}</title>
</svelte:head>

<DemoRuntimeChrome
	{data}
	{roleType}
	{layoutType}
	{selectedPlayerType}
	{attemptId}
	{selectedDaisyTheme}
	{sectionId}
	{sourcePanelJson}
	toolkitCoordinator={coordinator}
	showLocaleSelect={localeSwitcher}
	{isSessionHydrateDbDemo}
	{dbErrorMessage}
	onReset={() => void resetSessions()}
	onSetSplitpaneLayout={() => (layoutType = 'splitpane')}
	onSetVerticalLayout={() => (layoutType = 'vertical')}
	onSelectDaisyTheme={handleDaisyThemeSelection}
	{onResetDb}
	{beforePlayer}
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
	{#key `${sectionId}:${attemptId}:${playerInstanceKey}`}
		{#if preloadedError}
			<div class="preload-status error">Preloading elements failed: {preloadedError}</div>
		{:else if needsPreload && !preloadedReady}
			<div class="preload-status">Preloading section item bundles...</div>
		{:else}
			{@render player(playerContext)}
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
