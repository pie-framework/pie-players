<svelte:options
	customElement={{
		tag: 'pie-tool-tts-inline',
		shadow: 'open',
		props: {
			catalogId: { type: 'String', attribute: 'catalog-id' },
			size: { type: 'String', attribute: 'size' },
			speedOptions: { type: 'Array', attribute: 'speed-options' },
			showSingleSpeedOption: { type: 'Boolean', attribute: 'show-single-speed-option' },
			layoutMode: { type: 'String', attribute: 'layout-mode' },
			baseRate: { type: 'Number', attribute: 'base-rate' },
			pitch: { type: 'Number', attribute: 'pitch' },
			volume: { type: 'Number', attribute: 'volume' }
		},
		extend: coerceBooleanAttributes,
	}}
/>

<!--
@component
Read-aloud trigger for an item or passage header inside `<pie-item-scope>` or
`<pie-passage-shell>`: play/pause opens a panel of speed, rewind, fast-forward
and stop controls. It reads the shell's content region through the TTS service
in the toolkit runtime context, passing `catalog-id` so the service can speak
authored SSML from the accessibility catalogs. Its controls stay disabled until
the runtime context supplies a TTS service.

@fires {CustomEvent<{ active: boolean }>} pie-tool-active-change - When its panel opens or closes.
-->

<script lang="ts">
	import type { TtsInlineProps } from "./element-props.js";
	import { coerceBooleanAttributes } from '@pie-players/pie-players-shared/ui/attribute-coercion';
	import {
		connectToolRegionScopeContext,
		connectToolRuntimeContext,
		connectToolShellContext,
		normalizeTTSSpeedControlOptions,
		TOOL_ACTIVE_CHANGE_EVENT,
		type AssessmentToolkitRegionScopeContext,
		type AssessmentToolkitRuntimeContext,
		type AssessmentToolkitShellContext,
		type CatalogLookupContext,
		type HighlightCoordinatorApi,
		type NormalizedTTSSpeedOption,
		type TtsServiceApi,
	} from '@pie-players/pie-assessment-toolkit/tools/registration';
	import {
		catalogContextForShell,
		isTTSStartFailure,
		reportToolFailure,
		resolveContentRegion
	} from '@pie-players/pie-assessment-toolkit/tools/registration';
	import { resolveInterfaceI18n } from '@pie-players/pie-players-shared/i18n/provider';
	import {
		applyNdsGlyphVariant,
		ensureFontAwesome,
		installFontAwesomeInShadow,
	} from '@pie-players/pie-players-shared/ui/fontawesome';
	import { createPieLogger, isTtsDebugEnabled } from '@pie-players/pie-players-shared/pie';

	const logger = createPieLogger('tts-inline', isTtsDebugEnabled);

	let {
		catalogId = '', // Explicit catalog ID
		size = 'md',
		speedOptions = undefined,
		showSingleSpeedOption = false,
		layoutMode = 'left-aligned',
		baseRate = 1,
		pitch = undefined,
		volume = undefined
	}: TtsInlineProps = $props();

	const isBrowser = typeof window !== 'undefined';

	// ── FontAwesome wiring for <pie-nds-icon-button> ──────────────────────────────
	// Every glyph here is FA Solid, which FA Free carries. Where FontAwesome
	// comes from: see players-shared `ui/fontawesome`.
	//
	// The CDN FA Free comes from is known once the runtime context arrives, which
	// can be after the plain trigger mounts, so a node mounted before it waits.
	const nodesAwaitingFa = new Set<HTMLElement>();
	const installFaAssets = (node: HTMLElement) => {
		if (!runtimeContext) {
			nodesAwaitingFa.add(node);
			return;
		}
		ensureFontAwesome(runtimeContext.itemPlayer?.loaderOptions);
		installFontAwesomeInShadow(node);
	};
	$effect(() => {
		if (!runtimeContext || nodesAwaitingFa.size === 0) return;
		const nodes = [...nodesAwaitingFa];
		nodesAwaitingFa.clear();
		for (const node of nodes) installFaAssets(node);
	});
	// Svelte action applied to every <pie-nds-icon-button>: install the FA assets its
	// glyphs need, and render them in Solid whether or not the page links Pro:
	// play/pause read as media-control icons in Solid.
	const ndsIconButtonAction = (node: HTMLElement) => {
		installFaAssets(node);
		const disconnect = applyNdsGlyphVariant(node, 'fa-solid');
		return {
			destroy() {
				nodesAwaitingFa.delete(node);
				disconnect();
			},
		};
	};

	// <pie-nds-icon-button> copies `expanded`, `controls` and `button-aria-pressed`
	// onto its inner light-DOM <button>, but not `aria-busy` or `title`. Reflect
	// what it does not forward onto that inner button. The button is created by Lit after the
	// element's first update, so we watch for it and re-apply on re-render.
	const reflectToInnerButton = (node: HTMLElement, attrs: Record<string, string | null>) => {
		let current = attrs;
		const apply = () => {
			const inner = node.querySelector('button');
			if (!inner) return;
			for (const [name, value] of Object.entries(current)) {
				if (value == null) inner.removeAttribute(name);
				else inner.setAttribute(name, value);
			}
		};
		apply();
		// childList/subtree only — attribute writes above don't retrigger this.
		const observer = new MutationObserver(apply);
		observer.observe(node, { childList: true, subtree: true });
		return {
			update(next: Record<string, string | null>) {
				current = next;
				apply();
			},
			destroy() {
				observer.disconnect();
			},
		};
	};

	// Lightweight sibling of `ndsIconButtonAction` for the non-NDS fallback
	// trigger: still install the FA assets the panel's `<i class="fa-…">`
	// glyphs depend on (normally installed as a side effect of rendering the
	// NDS trigger), but skip the fa-light→fa-solid swap since the fallback
	// authors its glyphs as `fa-solid` directly.
	const faAssetsAction = (node: HTMLElement) => {
		installFaAssets(node);
		return {
			destroy() {
				nodesAwaitingFa.delete(node);
			},
		};
	};

	let containerEl = $state<HTMLDivElement | undefined>();
	let toolbarEl = $state<HTMLDivElement | undefined>();
	let runtimeContext = $state<AssessmentToolkitRuntimeContext | null>(null);
	// Presentation gate from the host runtime. The trigger renders as an
	// <pie-nds-icon-button> only when the host explicitly opts in
	// (`ndsIcons === true`); otherwise it is a plain <button>.
	const useNdsIcons = $derived(runtimeContext?.ndsIcons === true);
	// Registers <pie-nds-icon-button> the first time the trigger renders as one, so
	// a page that never sets `ndsIcons` does not load the bundle or take its tag.
	// The vendored source of truth lives in players-shared (Lit inlined,
	// self-contained); see players-shared/src/components/vendor/nds/README.md.
	// players-shared is external to this package's Vite build, so the import stays
	// a bare specifier in the published artifact.
	//
	// The trigger renders as one only once the tag is defined. Created before
	// registration, the element would take `disabled={false}` as the attribute
	// `disabled="false"`, which upgrades to `disabled === true`, and the button
	// would swallow every click. Until then, and if the load fails, it is the
	// plain-button fallback.
	let ndsIconButtonReady = $state(
		typeof customElements !== 'undefined' && !!customElements.get('pie-nds-icon-button')
	);
	$effect(() => {
		if (!useNdsIcons || ndsIconButtonReady) return;
		import('@pie-players/pie-players-shared/nds-icon-button').then(
			() => {
				ndsIconButtonReady = true;
			},
			(error) => {
				logger.warn('<pie-nds-icon-button> failed to load; the trigger stays a plain button', error);
			}
		);
	});
	// Interface locale, re-derived on every context republish.
	const interfaceI18n = $derived(resolveInterfaceI18n(runtimeContext));
	let shellContext = $state<AssessmentToolkitShellContext | null>(null);
	let regionScopeContext = $state<AssessmentToolkitRegionScopeContext | null>(null);
	const ttsService = $derived(runtimeContext?.ttsService as TtsServiceApi | undefined);
	const highlightCoordinator = $derived(
		runtimeContext?.highlightCoordinator as HighlightCoordinatorApi | undefined,
	);
	const targetContainer = $derived(
		regionScopeContext?.scopeElement || shellContext?.scopeElement || null,
	);
	let controlsVisible = $state(false);
	let leftAlignedCompact = $state(false);
	let speaking = $state(false);
	let paused = $state(false);
	let statusMessage = $state('');
	let requestedPlaybackRate = $state<number | null>(null);
	let requestedPlaybackChoicesKey = $state<string | null>(null);
	let playbackStartInFlight = $state(false);
	// A read that found nothing to read leaves the panel open on a notice saying
	// so, in place of the controls, until it times out or the trigger is pressed.
	let nothingToRead = $state(false);
	let handoffInProgress = $state(false);
	// Between a Play press and the read it starts, another tool's run may still
	// change state; that change is not a handoff.
	let claimingRun = false;
	// Bumped when this tool ends a start itself, so the start's settle leaves
	// the panel as that ending left it.
	let startAttempt = 0;
	let highlightTargetResolverProviderDisposer: (() => void) | null = null;
	let lastSyncedPlaybackRateTarget: {
		service: TtsServiceApi;
		choicesKey: string;
	} | null = null;
	const speedChoices = $derived.by(() => normalizeTTSSpeedControlOptions(speedOptions));
	const speedChoicesKey = $derived.by(() => getSpeedChoicesKey(speedChoices));
	const visibleSpeedChoices = $derived.by(() =>
		speedChoices.length > 1 || showSingleSpeedOption ? speedChoices : [],
	);
	const playbackRate = $derived.by(() => {
		if (
			requestedPlaybackRate !== null &&
			requestedPlaybackChoicesKey === speedChoicesKey &&
			speedChoices.some((option) => option.rate === requestedPlaybackRate)
		) {
			return requestedPlaybackRate;
		}
		return resolveDefaultPlaybackRate(speedChoices);
	});
	const rateScale = $derived(
		typeof baseRate === 'number' && Number.isFinite(baseRate) && baseRate > 0 ? baseRate : 1,
	);
	const speechRate = $derived(playbackRate * rateScale);
	// What the service's rate follows: the speed choices and the rate scaling them.
	const rateSyncKey = $derived(`${speedChoicesKey}@${rateScale}`);
	const speechPitch = $derived(clampOrUndefined(pitch, 0, 2));
	const speechVolume = $derived(clampOrUndefined(volume, 0, 1));

	const instanceId = `pie-tts-inline-instance-${Math.random().toString(36).slice(2)}`;
	const panelId = `${instanceId}-controls`;

	// The service's current run decides ownership: one service, one owner.
	function ownsRun(): boolean {
		return ttsService?.getRunOwner() === instanceId;
	}

	function resetLocalPlaybackUi(status = '', keepControlsVisible = false): void {
		playbackStartInFlight = false;
		speaking = false;
		paused = false;
		nothingToRead = false;
		controlsVisible = keepControlsVisible;
		statusMessage = status;
	}

	// The notice is seen as well as announced: closing the panel silently left a
	// sighted student pressing a Play that did nothing.
	const NOTHING_TO_READ_NOTICE_MS = 4000;

	// The notice replaces the controls, so focus on one of them would drop to
	// <body>: it goes to the trigger first, as it does when the panel closes.
	function showNothingToRead(): void {
		const hadPanelFocus = panelHasFocus();
		resetLocalPlaybackUi(
			interfaceI18n.t('tools.textToSpeech.inline.nothingToRead'),
			true,
		);
		nothingToRead = true;
		focusTriggerIfPanelHadFocus(hadPanelFocus);
	}

	$effect(() => {
		if (!nothingToRead) return;
		const timer = setTimeout(() => {
			if (!nothingToRead) return;
			const hadPanelFocus = panelHasFocus();
			resetLocalPlaybackUi();
			focusTriggerIfPanelHadFocus(hadPanelFocus);
		}, NOTHING_TO_READ_NOTICE_MS);
		return () => clearTimeout(timer);
	});

	function getSpeedChoicesKey(choices: NormalizedTTSSpeedOption[]): string {
		return choices
			.map(
				(option) =>
					`${option.rate}:${option.label}:${option.ariaLabel}:${option.isDefault ? '1' : '0'}`,
			)
			.join('|');
	}

	function clampOrUndefined(value: unknown, min: number, max: number): number | undefined {
		return typeof value === 'number' && Number.isFinite(value)
			? Math.min(max, Math.max(min, value))
			: undefined;
	}

	function resolveDefaultPlaybackRate(choices: NormalizedTTSSpeedOption[]): number {
		return (
			choices.find((option) => option.isDefault)?.rate ??
			choices.find((option) => option.rate === 1)?.rate ??
			choices[0]?.rate ??
			1
		);
	}

	function panelHasFocus(): boolean {
		if (!containerEl || !toolbarEl) return false;
		const root = containerEl.getRootNode();
		if (!(root instanceof ShadowRoot)) return false;
		const activeElement = root.activeElement as HTMLElement | null;
		return Boolean(activeElement && toolbarEl.contains(activeElement));
	}

	function isSeekControlFocused(): boolean {
		if (!toolbarEl) return false;
		const root = toolbarEl.getRootNode();
		if (!(root instanceof ShadowRoot)) return false;
		const active = root.activeElement as HTMLElement | null;
		if (!active || !toolbarEl.contains(active)) return false;
		return active.matches(SEEK_BUTTON_SELECTOR);
	}

	// Rewind / fast-forward go inactive the moment reading ends, and a disabled
	// element cannot keep focus — the browser would drop it to <body>. Hand focus
	// to Stop, which stays active, falling back to the play/pause trigger if the
	// panel has closed in the meantime.
	function moveFocusOffDisabledSeekControl(): void {
		const stop = toolbarEl?.querySelector<HTMLButtonElement>(STOP_BUTTON_SELECTOR);
		if (stop && !stop.disabled) {
			stop.focus();
			return;
		}
		focusTriggerIfPanelHadFocus(true);
	}

	function focusTriggerIfPanelHadFocus(hadPanelFocus: boolean): void {
		if (!hadPanelFocus) return;
		// The trigger is an <pie-nds-icon-button> host whose real focusable control is
		// its inner light-DOM <button>; fall back to the host for any non-nds
		// rendering.
		const trigger = getTriggerElement();
		const focusTarget = trigger?.querySelector('button') ?? trigger;
		focusTarget?.focus();
	}

	function handleProgrammaticControlHandoff(
		status = interfaceI18n.t('tools.textToSpeech.inline.switchedSection'),
		restoreFocus = false,
	): void {
		if (handoffInProgress || !controlsVisible) return;
		handoffInProgress = true;
		try {
			const hadPanelFocus = panelHasFocus();
			startAttempt += 1;
			resetLocalPlaybackUi(status);
			clearHighlightTargetResolverProvider();
			if (restoreFocus) {
				queueMicrotask(() => {
					focusTriggerIfPanelHadFocus(hadPanelFocus);
				});
			}
		} finally {
			handoffInProgress = false;
		}
	}

	$effect(() => {
		if (!containerEl) return;
		return connectToolRuntimeContext(containerEl, (value: AssessmentToolkitRuntimeContext) => {
			runtimeContext = value;
		});
	});

	$effect(() => {
		if (!containerEl) return;
		const cleanupShell = connectToolShellContext(
			containerEl,
			(value: AssessmentToolkitShellContext) => {
				shellContext = value;
			},
		);
		const cleanupRegion = connectToolRegionScopeContext(
			containerEl,
			(value: AssessmentToolkitRegionScopeContext) => {
				regionScopeContext = value;
			},
		);
		return () => {
			cleanupRegion();
			cleanupShell();
		};
	});

	$effect(() => {
		const service = ttsService;
		if (!service) return;
		const syncFromState = (state: string) => {
			// Only the tool whose run it is, with its panel open, reflects the state.
			if (!controlsVisible || !ownsRun()) {
				speaking = false;
				paused = false;
				return;
			}
			// A seek or speed change restarts the run through 'loading'. That is
			// still the same read, so `speaking` holds across it: dropping it would
			// disable rewind / fast-forward and push focus off the one just pressed.
			speaking =
				state === 'playing' ||
				state === 'paused' ||
				(state === 'loading' && speaking);
			paused = state === 'paused';
		};
		const stateListener = (state: unknown) => {
			const playbackState = String(state);
			// Read the focused control BEFORE the flags change: the moment `speaking`
			// flips false (reading finished, or was stopped elsewhere), Svelte marks
			// rewind / fast-forward disabled and the browser blurs whichever one held
			// focus — so this is the last point at which it can be identified.
			const wasSeekControlFocused = isSeekControlFocused();
			const runActive =
				playbackState === 'loading' ||
				playbackState === 'playing' ||
				playbackState === 'paused';
			if (runActive && !claimingRun && !ownsRun()) {
				handleProgrammaticControlHandoff();
			}
			// A stop releases the run's owner; a read that ends on its own keeps it,
			// so the panel stays open for a replay.
			if (
				playbackState === 'idle' &&
				!claimingRun &&
				service.getRunOwner() === null
			) {
				handleProgrammaticControlHandoff(
					interfaceI18n.t('tools.textToSpeech.inline.stopped'),
					true,
				);
			}
			syncFromState(playbackState);
			if (playbackState === 'playing') {
				// Upgraded off the in-flight flag rather than off `statusMessage`:
				// the announcement is rendered prose, so comparing it against the
				// "starting" lookup drops the announcement whenever the locale
				// changes between the two reads.
				if (playbackStartInFlight && ownsRun()) {
					statusMessage = interfaceI18n.t(
						'tools.textToSpeech.inline.started',
					);
				}
				playbackStartInFlight = false;
			}
			if (playbackState === 'error' || playbackState === 'idle') {
				playbackStartInFlight = false;
			}
			if (wasSeekControlFocused && !speaking) {
				queueMicrotask(moveFocusOffDisabledSeekControl);
			}
		};
		const unsubscribe = service.onStateChange(stateListener);
		syncFromState(service.getState() as unknown as string);
		return unsubscribe;
	});

	$effect(() => {
		return () => {
			clearHighlightTargetResolverProvider();
		};
	});

	// Every panel control is a real Tab stop, so Shift+Tab off the play/pause
	// trigger walks backwards through stop → fast-forward → rewind → speeds. The
	// speed radios are the one exception: as a radiogroup they share a single Tab
	// stop, which — per the ARIA radiogroup pattern — sits on the CHECKED option.
	// Arrow keys inside the group both move focus and select (see
	// focusClusterControlAt), so the focused radio is always the checked one and
	// no separate roving index is needed.
	//
	// Arrow keys stay inside the cluster they started in — the speed radiogroup,
	// or the media buttons (rewind / fast-forward / stop). Tab is what crosses
	// between clusters, so an arrow key never traverses the radiogroup boundary.
	const SPEED_RADIO_SELECTOR = '[data-pie-tts-speed-rate]';
	const MEDIA_BUTTON_SELECTOR = '[data-pie-tts-media]';
	const SEEK_BUTTON_SELECTOR = '[data-pie-tts-seek]';
	const STOP_BUTTON_SELECTOR = '[data-pie-tts-stop]';

	// Disabled controls are skipped: `.focus()` is a no-op on them, so leaving
	// them in would strand focus on the current control (the media buttons are
	// disabled while nothing is being read).
	function getClusterControls(selector: string): HTMLButtonElement[] {
		if (!toolbarEl) return [];
		return Array.from(
			toolbarEl.querySelectorAll<HTMLButtonElement>(selector),
		).filter(
			(control) =>
				!control.disabled &&
				window.getComputedStyle(control).display !== 'none',
		);
	}

	function focusClusterControlAt(selector: string, position: number): void {
		const controls = getClusterControls(selector);
		if (!controls.length) return;
		const target = controls[(position + controls.length) % controls.length];
		target.focus();
		if (selector !== SPEED_RADIO_SELECTOR) return;
		// Radiogroup semantics: arrowing onto a speed option also SELECTS it, the
		// same way a native radio group (and an answer-choice group) behaves, so no
		// Spacebar/Enter is needed to apply it.
		const rate = Number(target.dataset.pieTtsSpeedRate);
		const option = visibleSpeedChoices.find((choice) => choice.rate === rate);
		if (option) void handlePlaybackRate(option);
	}

	// Resolve the caret from the element that actually holds focus: the cluster
	// list omits disabled/hidden controls, so no external index can track it.
	function moveClusterFocus(selector: string, delta: number): void {
		const controls = getClusterControls(selector);
		if (!controls.length) return;
		const root = toolbarEl?.getRootNode();
		const active = root instanceof ShadowRoot ? root.activeElement : null;
		const current = active ? controls.indexOf(active as HTMLButtonElement) : -1;
		focusClusterControlAt(selector, current === -1 ? 0 : current + delta);
	}

	function handleClusterKeydown(selector: string, event: KeyboardEvent): void {
		switch (event.key) {
			case 'ArrowDown':
			case 'ArrowRight':
				event.preventDefault();
				moveClusterFocus(selector, 1);
				break;
			case 'ArrowUp':
			case 'ArrowLeft':
				event.preventDefault();
				moveClusterFocus(selector, -1);
				break;
			case 'Home':
				event.preventDefault();
				focusClusterControlAt(selector, 0);
				break;
			case 'End':
				event.preventDefault();
				focusClusterControlAt(selector, -1);
				break;
		}
	}

	function resolveReadingTarget(): Element | null {
		return targetContainer ? resolveContentRegion(targetContainer as Element) : null;
	}

	function resolveCatalogContext(): CatalogLookupContext | undefined {
		return shellContext ? catalogContextForShell(shellContext, runtimeContext) : undefined;
	}

	function syncHighlightTargetResolverProvider(
		service: TtsServiceApi,
		readingTarget: Element,
	): () => void {
		clearHighlightTargetResolverProvider();
		const provider = () => ({
			context: {
				scopeElement:
					regionScopeContext?.scopeElement || (readingTarget as HTMLElement) || null,
				kind: shellContext?.kind,
				itemId: shellContext?.itemId,
				canonicalItemId: shellContext?.canonicalItemId,
				contentKind: shellContext?.contentKind,
				regionPolicy: shellContext?.regionPolicy,
			},
			resolver: regionScopeContext?.ttsHighlightTargetResolver || null,
		});
		const disposer = service.setHighlightTargetResolverProvider(provider);
		highlightTargetResolverProviderDisposer = disposer;
		return disposer;
	}

	function clearHighlightTargetResolverProvider(
		disposer = highlightTargetResolverProviderDisposer,
	): void {
		disposer?.();
		if (disposer === highlightTargetResolverProviderDisposer) {
			highlightTargetResolverProviderDisposer = null;
		}
	}

	function shouldRetainHighlightTargetResolverProvider(service: TtsServiceApi): boolean {
		if (service.getRunOwner() !== instanceId) return false;
		const state = String(service.getState());
		return state === 'playing' || state === 'paused' || state === 'loading';
	}

	function handlePlaybackStartFailure(
		error: unknown,
		resolverDisposer: () => void,
	): void {
		const hadPanelFocus = panelHasFocus();
		resetLocalPlaybackUi(
			interfaceI18n.t(
				isTTSStartFailure(error)
					? 'tools.textToSpeech.initFailed'
					: 'tools.textToSpeech.inline.startFailed',
			),
		);
		if (highlightCoordinator) {
			highlightCoordinator.clearTTS();
		}
		clearHighlightTargetResolverProvider(resolverDisposer);
		if (hadPanelFocus) {
			queueMicrotask(() => {
				focusTriggerIfPanelHadFocus(true);
			});
		}
	}

	// A start failure is reported by the toolkit's text-to-speech start.
	function reportPlaybackFailure(error: unknown): void {
		if (isTTSStartFailure(error)) return;
		reportToolFailure(runtimeContext?.toolkitCoordinator, 'textToSpeech', 'tool-playback', error);
	}

	// The service decides what is read and whether anything is: a start that
	// settles idle without playing read nothing, and the panel says so.
	function startSpeaking(): void {
		const service = ttsService;
		if (!service) return;
		const readingTarget = resolveReadingTarget();
		if (!readingTarget) {
			logger.debug('No target container found from shell scope context');
			return;
		}
		const attempt = ++startAttempt;
		let played = false;
		const unsubscribe = service.onStateChange((state) => {
			if (String(state) === 'playing') played = true;
		});
		controlsVisible = true;
		playbackStartInFlight = true;
		statusMessage = interfaceI18n.t('tools.textToSpeech.inline.starting');
		const resolverDisposer = syncHighlightTargetResolverProvider(service, readingTarget);
		let read: Promise<void>;
		try {
			read = service.speak(readingTarget, {
				ownerId: instanceId,
				rate: speechRate,
				pitch: speechPitch,
				volume: speechVolume,
				catalogId: catalogId || undefined,
				catalogContext: resolveCatalogContext(),
				language: runtimeContext?.contentLanguage || undefined,
			});
		} catch (error) {
			read = Promise.reject(error);
		}
		lastSyncedPlaybackRateTarget = { service, choicesKey: rateSyncKey };
		void read
			.then(() => {
				// A read that supersedes this one bumps the attempt through the
				// handoff; one that read nothing starts no run, so owns none.
				if (attempt !== startAttempt || played) return;
				if (String(service.getState()) !== 'idle') return;
				showNothingToRead();
			})
			.catch((error) => {
				if (attempt !== startAttempt) return;
				reportPlaybackFailure(error);
				handlePlaybackStartFailure(error, resolverDisposer);
			})
			.finally(() => {
				unsubscribe();
				if (!shouldRetainHighlightTargetResolverProvider(service)) {
					clearHighlightTargetResolverProvider(resolverDisposer);
				}
			});
	}

	function handlePlayPause() {
		const service = ttsService;
		if (!service) return;
		const owned = ownsRun();
		// This guard, rather than a `disabled` trigger, stops a second activation
		// while the first is starting: a disabled trigger would blur, so a keyboard
		// user would lose their place on every Play press. aria-busy carries the
		// pending state instead.
		if (playbackStartInFlight || (owned && String(service.getState()) === 'loading')) {
			return;
		}
		// The trigger closes the notice, as it would close a finished read: reading
		// again would only say the same.
		if (nothingToRead) {
			resetLocalPlaybackUi();
			return;
		}
		if (owned && paused) {
			service.resume();
			statusMessage = interfaceI18n.t('tools.textToSpeech.inline.resumed');
			return;
		}
		if (owned && speaking && !paused) {
			service.pause();
			statusMessage = interfaceI18n.t('tools.textToSpeech.inline.pausedAnnouncement');
			return;
		}
		claimingRun = true;
		try {
			startSpeaking();
		} finally {
			claimingRun = false;
		}
	}

	function handleStop() {
		if (!ttsService) return;
		// Stopping unmounts the whole panel, including the Stop button that was just
		// activated. Hand focus back to the play/pause trigger so a keyboard user
		// keeps their place instead of being dropped to the top of the document.
		const hadPanelFocus = panelHasFocus();
		startAttempt += 1;
		ttsService.stop();
		resetLocalPlaybackUi(interfaceI18n.t('tools.textToSpeech.inline.stopped'));
		if (highlightCoordinator) {
			highlightCoordinator.clearTTS();
		}
		clearHighlightTargetResolverProvider();
		if (hadPanelFocus) {
			queueMicrotask(() => {
				focusTriggerIfPanelHadFocus(true);
			});
		}
	}

	async function handleSeekForward() {
		if (!ttsService || !speaking) return;
		try {
			await ttsService.seekForward(1);
			statusMessage = interfaceI18n.t('tools.textToSpeech.inline.skippedForward');
		} catch (error) {
			reportPlaybackFailure(error);
			statusMessage = interfaceI18n.t('tools.textToSpeech.inline.skipForwardFailed');
		}
	}

	async function handleSeekBackward() {
		if (!ttsService || !speaking) return;
		try {
			await ttsService.seekBackward(1);
			statusMessage = interfaceI18n.t('tools.textToSpeech.inline.skippedBackward');
		} catch (error) {
			reportPlaybackFailure(error);
			statusMessage = interfaceI18n.t('tools.textToSpeech.inline.skipBackwardFailed');
		}
	}

	async function handlePlaybackRate(option: NormalizedTTSSpeedOption) {
		const service = ttsService;
		if (!service) return;
		if (playbackRate === option.rate) {
			statusMessage = interfaceI18n.t('tools.textToSpeech.inline.speedAnnounce', { label: option.label });
			return;
		}
		const previousRequestedRate = requestedPlaybackRate;
		const previousRequestedChoicesKey = requestedPlaybackChoicesKey;
		requestedPlaybackRate = option.rate;
		requestedPlaybackChoicesKey = speedChoicesKey;
		statusMessage = interfaceI18n.t('tools.textToSpeech.inline.speedAnnounce', { label: option.label });
		const syncTarget = {
			service,
			choicesKey: rateSyncKey,
		};
		lastSyncedPlaybackRateTarget = syncTarget;
		try {
			await service.setPlaybackRate(option.rate * rateScale);
		} catch (error) {
			if (lastSyncedPlaybackRateTarget === syncTarget) {
				lastSyncedPlaybackRateTarget = null;
			}
			reportPlaybackFailure(error);
			requestedPlaybackRate = previousRequestedRate;
			requestedPlaybackChoicesKey = previousRequestedChoicesKey;
			statusMessage = interfaceI18n.t('tools.textToSpeech.inline.speedChangeFailed');
		}
	}

	const sizeClass = $derived(
		size === 'sm'
			? 'pie-tool-tts-inline__trigger--sm'
			: size === 'lg'
				? 'pie-tool-tts-inline__trigger--lg'
				: 'pie-tool-tts-inline__trigger--md',
	);
	const triggerLabelKey = $derived(
		speaking && !paused
			? 'tools.textToSpeech.inline.pauseA11y'
			: paused
				? 'tools.textToSpeech.inline.resumeA11y'
				: 'tools.textToSpeech.inline.playA11y',
	);
	const isControlsRowLayout = $derived(
		layoutMode === 'reserved-row' || layoutMode === 'expanding-row'
	);
	const isFloatingLayout = $derived(
		layoutMode === 'floating-overlay'
	);
	const isLeftAlignedFloatingLayout = $derived(layoutMode === 'left-aligned');
	// Keyboard order must follow visual order. In the overlay layouts the panel
	// opens toward the content's inline start, the side before the play/pause
	// trigger in reading order, so it has to precede the
	// trigger in the DOM — Shift+Tab (backwards) then moves from Play/Pause into
	// the additional controls, and Tab leaves the tool. The row layouts drop the
	// panel BELOW the trigger, where trigger-then-panel is already the reading
	// order. Safe to reorder either way: the panel is out of flow in every layout
	// (absolute / fixed), so DOM position has no effect on where it paints.
	const isPanelBeforeTrigger = $derived(isFloatingLayout || isLeftAlignedFloatingLayout);

	// Moving the panel to the other side of the trigger re-creates both, so focus
	// inside them would fall to the document; it returns to the trigger.
	let refocusTriggerAfterReorder = false;
	$effect.pre(() => {
		void isPanelBeforeTrigger;
		const root = containerEl?.getRootNode();
		const focused = root instanceof ShadowRoot ? root.activeElement : null;
		refocusTriggerAfterReorder = Boolean(focused && containerEl?.contains(focused));
	});
	$effect(() => {
		void isPanelBeforeTrigger;
		if (!refocusTriggerAfterReorder) return;
		refocusTriggerAfterReorder = false;
		// An NDS trigger renders its inner button on its own update, after this.
		requestAnimationFrame(() => focusTriggerIfPanelHadFocus(true));
	});

	const OVERLAY_GUTTER_PX = 8;
	// Host-declared boundary (panel's horizontal container) and protected
	// sibling (e.g. a heading) the panel must not crowd.
	const OVERLAY_BOUNDARY_SELECTOR = '[data-pie-tool-overlay-boundary]';
	const OVERLAY_PROTECTED_SELECTOR = '[data-pie-tool-overlay-protect]';
	let leftAlignedOverlayStyle = $state('');
	// Only refreshed while non-compact; measuring while compact excludes
	// hidden secondary controls and would prevent re-expansion.
	let leftAlignedNaturalWidthPx = $state(0);

	$effect(() => {
		const service = ttsService;
		const choicesKey = rateSyncKey;
		const active = speaking || paused;
		if (!service || !active || !ownsRun()) return;
		if (
			lastSyncedPlaybackRateTarget?.service === service &&
			lastSyncedPlaybackRateTarget.choicesKey === choicesKey
		) {
			return;
		}
		const syncTarget = { service, choicesKey };
		lastSyncedPlaybackRateTarget = syncTarget;
		let cancelled = false;
		queueMicrotask(() => {
			if (cancelled || lastSyncedPlaybackRateTarget !== syncTarget) return;
			// Reading this derived value outside the effect's tracked body keeps user
			// speed selections on the explicit handler path. This effect owns only
			// external speed-options/service changes while playback is active.
			const rate = speechRate;
			void service.setPlaybackRate(rate).catch((error) => {
				if (lastSyncedPlaybackRateTarget === syncTarget) {
					lastSyncedPlaybackRateTarget = null;
				}
				reportPlaybackFailure(error);
			});
		});
		return () => {
			cancelled = true;
		};
	});

	function findComposedAncestor(
		start: Element | null,
		selector: string,
	): HTMLElement | null {
		let cursor: Element | null = start;
		while (cursor) {
			if ((cursor as HTMLElement).matches?.(selector)) return cursor as HTMLElement;
			cursor = cursor.parentElement ??
				(cursor.getRootNode() instanceof ShadowRoot
					? ((cursor.getRootNode() as ShadowRoot).host as Element)
					: null);
		}
		return null;
	}

	function getTriggerElement(): HTMLElement | null {
		const root = containerEl?.getRootNode();
		if (!(root instanceof ShadowRoot)) return null;
		return root.querySelector('.pie-tool-tts-inline__trigger');
	}

	// Independent of wrap state, unlike scrollWidth on flex-wrap:wrap.
	function measureNaturalWidth(panel: HTMLElement): number {
		const style = window.getComputedStyle(panel);
		const gap = parseFloat(style.columnGap || style.gap) || 0;
		const chrome =
			(parseFloat(style.paddingLeft) || 0) +
			(parseFloat(style.paddingRight) || 0) +
			(parseFloat(style.borderLeftWidth) || 0) +
			(parseFloat(style.borderRightWidth) || 0);
		const visible = Array.from(panel.children).filter(
			(c) => window.getComputedStyle(c as HTMLElement).display !== 'none',
		) as HTMLElement[];
		if (!visible.length) return 0;
		return (
			visible.reduce((sum, c) => sum + c.offsetWidth, 0) +
			(visible.length - 1) * gap +
			chrome
		);
	}

	/**
	 * Whether other buttons in the shadow tree this element is mounted in share
	 * the trigger's row, as in a toolbar bar. A column of tools has none.
	 */
	function hasNeighbouringToolsInRow(trigger: HTMLElement): boolean {
		const host = resolveHostElement();
		const root = host?.getRootNode();
		if (!host || !(root instanceof ShadowRoot)) return false;
		const triggerRect = trigger.getBoundingClientRect();
		for (const button of root.querySelectorAll('button, [role="button"]')) {
			if (host.contains(button)) continue;
			const rect = button.getBoundingClientRect();
			if (rect.width === 0 || rect.bottom <= triggerRect.top || rect.top >= triggerRect.bottom) {
				continue;
			}
			if (rect.left >= triggerRect.right || rect.right <= triggerRect.left) return true;
		}
		return false;
	}

	function measureLeftAlignedOverlay(): void {
		const trigger = getTriggerElement();
		if (!trigger || !toolbarEl) return;
		const triggerRect = trigger.getBoundingClientRect();
		const boundary = findComposedAncestor(trigger, OVERLAY_BOUNDARY_SELECTOR);
		const boundaryRect = boundary?.getBoundingClientRect();
		// In a row of tools the panel opens toward the toolbar's inline start.
		// A trigger alone in its row, as in a column beside the content, opens
		// toward the overlay boundary's inline start instead: the boundary's
		// direction is the one that placed the column on its trailing edge.
		const directionSource = hasNeighbouringToolsInRow(trigger) ? trigger : (boundary ?? trigger);
		const towardRight = window.getComputedStyle(directionSource).direction === 'rtl';
		// The panel is allowed to sit on top of the header title, so it can extend
		// all the way to the card/boundary edge. Compact only kicks in once even
		// that full width isn't enough — not merely when it reaches the heading.
		// (The heading is still observed for re-measure on resize.)
		const availableWidth = Math.max(
			0,
			towardRight
				? (boundaryRect?.right ?? window.innerWidth) - triggerRect.right - OVERLAY_GUTTER_PX * 2
				: triggerRect.left - (boundaryRect?.left ?? 0) - OVERLAY_GUTTER_PX * 2,
		);
		if (!leftAlignedCompact) {
			const natural = measureNaturalWidth(toolbarEl);
			if (natural > 0) leftAlignedNaturalWidthPx = natural;
		}
		leftAlignedCompact =
			leftAlignedNaturalWidthPx > 0 &&
			availableWidth < leftAlignedNaturalWidthPx;
		const minPanelWidth = parseFloat(window.getComputedStyle(toolbarEl).minWidth) || 0;
		const triggerVisible = triggerRect.bottom > 0 && triggerRect.top < window.innerHeight;
		if (leftAlignedCompact && availableWidth < minPanelWidth) {
			// Enlarged text can make even the compact panel wider than the space
			// beside the trigger, so it spans the visible card instead.
			const leftEdge = Math.max(0, boundaryRect?.left ?? 0) + OVERLAY_GUTTER_PX;
			const rightEdge = Math.min(window.innerWidth, boundaryRect?.right ?? window.innerWidth) - OVERLAY_GUTTER_PX;
			const fullWidth = Math.max(0, rightEdge - leftEdge);
			const panelWidth = Math.min(toolbarEl.offsetWidth, fullWidth);
			const anchoredLeft = towardRight ? triggerRect.left : triggerRect.right - panelWidth;
			const left = Math.max(leftEdge, Math.min(anchoredLeft, rightEdge - panelWidth));
			// Below the trigger, else above it, within the visible part of the
			// boundary. When neither holds the panel it is pinned to the viewport's
			// bottom over the trigger: every control it carries stays reachable.
			const stackedHeight = toolbarEl.offsetHeight;
			const below = triggerRect.bottom + OVERLAY_GUTTER_PX;
			const above = triggerRect.top - OVERLAY_GUTTER_PX - stackedHeight;
			const topLimit = Math.max(0, boundaryRect?.top ?? 0) + OVERLAY_GUTTER_PX;
			const bottomLimit = Math.min(window.innerHeight, boundaryRect?.bottom ?? window.innerHeight) - OVERLAY_GUTTER_PX;
			const stackedTop = !triggerVisible || below + stackedHeight <= bottomLimit
				? below
				: above >= topLimit
					? above
					: Math.max(OVERLAY_GUTTER_PX, window.innerHeight - OVERLAY_GUTTER_PX - stackedHeight);
			leftAlignedOverlayStyle =
				`top: ${stackedTop}px; left: ${left}px; right: auto; min-width: min(7.5rem, ${fullWidth}px); max-width: min(${fullWidth}px, var(--pie-tts-left-aligned-panel-width, ${fullWidth}px));`;
			return;
		}
		const panelHeight = toolbarEl.offsetHeight || triggerRect.height;
		// Keep every control reachable in a short, magnified viewport while the
		// trigger is visible. Once the trigger scrolls out, retain its position
		// rather than leaving a detached panel pinned to the viewport edge.
		const anchoredTop = leftAlignedCompact
			? triggerRect.top
			: triggerRect.top + triggerRect.height / 2 - panelHeight / 2;
		const top = triggerVisible
			? Math.max(OVERLAY_GUTTER_PX, Math.min(anchoredTop, window.innerHeight - panelHeight - OVERLAY_GUTTER_PX))
			: anchoredTop;
		// CSS min() lets the browser resolve the host's optional
		// --pie-tts-left-aligned-panel-width (rem/px/calc) at paint time.
		const inlineStart = towardRight
			? `left: ${triggerRect.right + OVERLAY_GUTTER_PX}px; right: auto;`
			: `right: ${window.innerWidth - triggerRect.left + OVERLAY_GUTTER_PX}px; left: auto;`;
		leftAlignedOverlayStyle =
			`top: ${top}px; ${inlineStart} max-width: min(${availableWidth}px, var(--pie-tts-left-aligned-panel-width, ${availableWidth}px));`;
	}

	$effect(() => {
		const enabled = isLeftAlignedFloatingLayout && controlsVisible;
		if (!enabled) {
			let cancelled = false;
			queueMicrotask(() => {
				if (cancelled) return;
				leftAlignedOverlayStyle = '';
				leftAlignedCompact = false;
				leftAlignedNaturalWidthPx = 0;
			});
			return () => { cancelled = true; };
		}
		if (typeof window === 'undefined') return;
		let frame = 0;
		const schedule = () => {
			if (frame) return;
			frame = window.requestAnimationFrame(() => {
				frame = 0;
				measureLeftAlignedOverlay();
			});
		};
		// The effect only wires observation; measurement and reactive writes
		// share the deferred callback, outside its tracked setup body.
		schedule();
		window.addEventListener('resize', schedule);
		window.addEventListener('scroll', schedule, true);
		const trigger = getTriggerElement();
		const observer = new ResizeObserver(schedule);
		if (trigger) observer.observe(trigger);
		if (toolbarEl) observer.observe(toolbarEl);
		const boundary = trigger
			? findComposedAncestor(trigger, OVERLAY_BOUNDARY_SELECTOR)
			: null;
		if (boundary) observer.observe(boundary);
		const protectedEl = boundary?.querySelector(OVERLAY_PROTECTED_SELECTOR);
		if (protectedEl) observer.observe(protectedEl);
		return () => {
			if (frame) window.cancelAnimationFrame(frame);
			window.removeEventListener('resize', schedule);
			window.removeEventListener('scroll', schedule, true);
			observer.disconnect();
		};
	});

	function resolveHostElement(): HTMLElement | null {
		if (!containerEl) return null;
		const root = containerEl.getRootNode();
		if (root instanceof ShadowRoot) {
			return root.host as HTMLElement;
		}
		return null;
	}

	$effect(() => {
		const host = resolveHostElement();
		if (!host) return;
		const active = controlsVisible === true;
		// `data-active` is the state last announced from this host; absent reads as
		// inactive, which is what a subscriber assumes before any event. Only a
		// change is announced. The record lives on the host, so a remount compares
		// against what the previous instance announced, and it is written with the
		// event, so a cancelled announcement leaves it unchanged.
		if ((host.getAttribute('data-active') === 'true') === active) return;
		// Defer the broadcast so listeners (e.g. the parent toolbar's
		// `subscribeActive` callback) never run inside our own mount /
		// update flush. Without this, a parent that synchronously creates
		// or reconnects this element during its template/derivation pass
		// — which happens when the section player layout collapses on
		// resize — would receive the event re-entrantly and fail with
		// `state_unsafe_mutation`. The microtask boundary still fires
		// before paint, so consumers see the active state in the same
		// frame.
		let cancelled = false;
		queueMicrotask(() => {
			if (cancelled) return;
			host.setAttribute('data-active', active ? 'true' : 'false');
			host.dispatchEvent(
				new CustomEvent(TOOL_ACTIVE_CHANGE_EVENT, {
					detail: { active },
					bubbles: true,
					composed: true
				})
			);
		});
		return () => {
			cancelled = true;
		};
	});
</script>

{#if isBrowser}
	<div
		bind:this={containerEl}
		class="pie-tool-tts-inline"
		class:pie-tool-tts-inline--controls-row={isControlsRowLayout}
		class:pie-tool-tts-inline--floating={isFloatingLayout}
		class:pie-tool-tts-inline--left-aligned={isLeftAlignedFloatingLayout}
		lang={interfaceI18n.getLocale()}
		dir={interfaceI18n.getDirection?.() ?? 'ltr'}
	>
		{#snippet triggerButton()}
			<span class="pie-tool-tts-inline__trigger-zoom">
				{#if useNdsIcons && ndsIconButtonReady}
				<!-- NDS circular icon button. The native click bubbles out of the
					     component's inner <button>, so `onclick` still runs
					     handlePlayPause. NDS copies `expanded`, `controls` and
					     `button-aria-pressed` onto that inner button;
					     `reflectToInnerButton` adds `aria-busy` and the hover `title`,
					     which it does not forward. -->
					<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
					<pie-nds-icon-button
						use:ndsIconButtonAction
						use:reflectToInnerButton={{
							'aria-busy': playbackStartInFlight ? 'true' : null,
							title: interfaceI18n.t(triggerLabelKey),
						}}
						expanded={controlsVisible ? 'true' : 'false'}
						controls={controlsVisible ? panelId : ''}
						button-aria-pressed={controlsVisible ? 'true' : 'false'}
						class="pie-tool-tts-inline__trigger {sizeClass}"
						type="circle"
						size="small"
						variant="tertiary"
						icon-name={speaking && !paused ? 'pause' : 'play'}
						button-aria-label={interfaceI18n.t(triggerLabelKey)}
						disabled={!ttsService}
						onclick={handlePlayPause}
					></pie-nds-icon-button>
			{:else}
				<!-- Non-NDS fallback: plain <button> with the same play/pause FA
				     glyph the panel controls use. Keeps the `__trigger` class so
				     the focus-restore helpers still find it, and the `__control`
				     styling so it matches the other plain controls. -->
				<button
					use:faAssetsAction
					type="button"
					class="pie-tool-tts-inline__control pie-tool-tts-inline__trigger pie-tool-tts-inline__trigger--plain {sizeClass}"
					aria-expanded={controlsVisible ? 'true' : 'false'}
					aria-controls={controlsVisible ? panelId : undefined}
					aria-pressed={controlsVisible ? 'true' : 'false'}
					aria-label={interfaceI18n.t(triggerLabelKey)}
					title={interfaceI18n.t(triggerLabelKey)}
					aria-busy={playbackStartInFlight ? 'true' : undefined}
					disabled={!ttsService}
					onclick={handlePlayPause}
				>
					<i
						class={`fa-solid ${speaking && !paused ? 'fa-pause' : 'fa-play'} pie-tool-tts-inline__icon`}
						aria-hidden="true"
					></i>
				</button>
			{/if}
			</span>
		{/snippet}

		{#snippet controlsPanel()}
			{#if controlsVisible}
				<div
					id={panelId}
					bind:this={toolbarEl}
					class="pie-tool-tts-inline__panel"
					class:pie-tool-tts-inline__panel--floating={isFloatingLayout}
					class:pie-tool-tts-inline__panel--row={isControlsRowLayout}
					class:pie-tool-tts-inline__panel--left-aligned-inline={isLeftAlignedFloatingLayout}
					class:pie-tool-tts-inline__panel--compact={isLeftAlignedFloatingLayout && leftAlignedCompact}
					style={isLeftAlignedFloatingLayout ? leftAlignedOverlayStyle : ''}
					role={nothingToRead ? undefined : 'toolbar'}
					aria-label={nothingToRead
						? undefined
						: interfaceI18n.t('tools.textToSpeech.inline.controlsA11y')}
					tabindex="-1"
				>
					{#if nothingToRead}
						<p class="pie-tool-tts-inline__notice">
							{interfaceI18n.t('tools.textToSpeech.inline.nothingToRead')}
						</p>
					{:else}
					{#if visibleSpeedChoices.length > 0}
						<!-- Speed radios. Roomy: inline row before the media controls.
						     Compact left-aligned overlay: stacked vertically in a card
						     that sits below the media row (the media controls stay on the
						     top line). Same radiogroup in both layouts; only the
						     arrangement changes (see the --stacked CSS).
						     The group is a single Tab stop on the checked radio; Left/Right
						     (and Up/Down) move between options and select as they go, so it
						     behaves like an answer-choice radio group. -->
						<div
							class="pie-tool-tts-inline__speed-group"
							class:pie-tool-tts-inline__speed-group--stacked={leftAlignedCompact}
							role="radiogroup"
							aria-label={interfaceI18n.t('tools.textToSpeech.inline.playbackSpeedA11y')}
						>
							{#each visibleSpeedChoices as option (option.rate)}
								<button
									type="button"
									role="radio"
									data-pie-tts-control
									data-pie-tts-speed-rate={option.rate}
									class="pie-tool-tts-inline__control pie-tool-tts-inline__control--speed"
									onclick={() => handlePlaybackRate(option)}
									onkeydown={(event) => handleClusterKeydown(SPEED_RADIO_SELECTOR, event)}
									tabindex={playbackRate === option.rate ? 0 : -1}
									aria-label={option.ariaLabel}
									title={option.ariaLabel}
									aria-checked={playbackRate === option.rate}
									disabled={!ttsService}
								>
									<span class="pie-tool-tts-inline__speed-label" data-label={option.label}>{option.label}</span>
								</button>
							{/each}
						</div>
					{/if}

					<button
						type="button"
						data-pie-tts-control
						data-pie-tts-media
						data-pie-tts-seek
						class="pie-tool-tts-inline__control pie-tool-tts-inline__control--secondary"
						onclick={handleSeekBackward}
						onkeydown={(event) => handleClusterKeydown(MEDIA_BUTTON_SELECTOR, event)}
						aria-label={interfaceI18n.t('tools.textToSpeech.inline.rewindA11y')}
						title={interfaceI18n.t('tools.textToSpeech.inline.rewindA11y')}
						disabled={!ttsService || !speaking}
					>
						<i class="fa-solid fa-backward pie-tool-tts-inline__icon" aria-hidden="true"></i>
					</button>

					<button
						type="button"
						data-pie-tts-control
						data-pie-tts-media
						data-pie-tts-seek
						class="pie-tool-tts-inline__control pie-tool-tts-inline__control--secondary"
						onclick={handleSeekForward}
						onkeydown={(event) => handleClusterKeydown(MEDIA_BUTTON_SELECTOR, event)}
						aria-label={interfaceI18n.t('tools.textToSpeech.inline.fastForwardA11y')}
						title={interfaceI18n.t('tools.textToSpeech.inline.fastForwardA11y')}
						disabled={!ttsService || !speaking}
					>
						<i class="fa-solid fa-forward pie-tool-tts-inline__icon" aria-hidden="true"></i>
					</button>

					<!-- Stop stays active for as long as the panel is open — including
					     after reading finishes on its own, when rewind / fast-forward go
					     inactive. It always has work to do (halt playback, dismiss the
					     controls), and staying enabled means it never loses focus it
					     already had. -->
					<button
						type="button"
						data-pie-tts-control
						data-pie-tts-media
						data-pie-tts-stop
						class="pie-tool-tts-inline__control pie-tool-tts-inline__control--secondary"
						onclick={handleStop}
						onkeydown={(event) => handleClusterKeydown(MEDIA_BUTTON_SELECTOR, event)}
						aria-label={interfaceI18n.t('tools.textToSpeech.inline.stopA11y')}
						title={interfaceI18n.t('tools.textToSpeech.inline.stopA11y')}
						disabled={!ttsService}
					>
						<i class="fa-solid fa-stop pie-tool-tts-inline__icon" aria-hidden="true"></i>
					</button>
					{/if}
				</div>
			{/if}
		{/snippet}

		{#if isPanelBeforeTrigger}
			{@render controlsPanel()}
			{@render triggerButton()}
		{:else}
			{@render triggerButton()}
			{@render controlsPanel()}
		{/if}

		<div class="pie-sr-only" role="status" aria-live="polite" aria-atomic="true">
			{statusMessage}
		</div>
	</div>
{/if}

<style>
	/* Lay the component out as a flex box, not the default inline custom element.
	   As `display: inline` the host is blockified into a block flex item that
	   wraps its content in a line box, so the inline-flex root sits on the text
	   baseline — a play button then rides that baseline and drifts
	   LOW versus the calculator button (whose flex-item wrapper has no line box).
	   inline-flex + center removes the line box and keeps the trigger centered. */
	:host {
		display: inline-flex;
		align-items: center;
	}

	.pie-tool-tts-inline {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
	}

	.pie-tool-tts-inline--controls-row {
		width: 100%;
		justify-content: flex-end;
	}

	/* The play/pause trigger is an <pie-nds-icon-button> host; the NDS component
	   owns its shape, colours and hover/active/focus states. This class only
	   drives the host's size via NDS's own size custom properties (see the size
	   variants below), so the light-DOM inner button matches the toolbar's
	   md/sm/lg dimensions. */
	.pie-tool-tts-inline__trigger-zoom {
		display: inline-flex;
	}

	.pie-tool-tts-inline__trigger {
		display: inline-flex;
		/* Outer button size follows the toolbar size variants (below); the glyph
		   keeps the NDS-native icon size (size="small") so it isn't oversized. */
		--height-32: 2rem;
		/* Host-settable accent: the NDS tertiary glyph colour derives from
		   --color-interactive-blue, remapped here to the same chain the panel
		   paints with. It defaults through --pie-button-color so the glyph follows
		   the active theme; the literal is the no-theme last resort. */
		--color-interactive-blue: var(--pie-tts-button-color, var(--pie-button-color, var(--pie-text, #222)));
		/* NDS palette bridge — keep in sync with the copies in
		   assessment-toolkit ItemToolBar and section-player SectionItemsPane
		   (asserted by scripts/check-theme-tokens.mjs). The vendored button
		   paints its fill, its on-accent glyph, its hover ring and its focus
		   ring from the NDS design-system palette, which no PIE theme sets, so
		   a tertiary trigger kept a #f3f5f7 pill on every page — and once the
		   glyph followed the theme, a light glyph landed on that light pill. */
		--color-new-gray: var(--pie-tool-trigger-background, var(--pie-background-dark, #f3f5f7));
		--color-primary-white: var(--pie-button-background-color, var(--pie-button-bg, var(--pie-white, #ffffff)));
		--color-primary-black: var(--pie-text, #000000);
		--color-focus-blue: var(--pie-button-focus-outline, #2b87ff);
	}

	/* Non-NDS fallback trigger (host opted out of pie-nds-icon-button). Inherits
	   the plain `__control` box; only override to keep the round trigger
	   shape and the themeable accent colour on its glyph. */
	.pie-tool-tts-inline__trigger--plain {
		border-radius: 50%;
		color: var(--pie-tts-button-color, var(--pie-button-color, var(--pie-text, #222)));
	}

	/* Active/open trigger hooks.
	   ---------------------------------------------------------------------------
	   README documents --pie-tool-trigger-active-background / -color /
	   -border-color as the supported way to style this trigger while its panel is
	   open, instead of overriding broad tokens like --pie-primary. These rules
	   honour all three, matching how tool-calculator-inline-desmos wires the same
	   hooks.
	   ---------------------------------------------------------------------------
	   Every fallback is the value this element resolves to when the hook is
	   unset, so the rules are inert by default: unlike the calculator, this
	   trigger has no filled active look, and adding one would restyle the
	   control for every host. Hosts opt in by setting a hook.

	   Keyed off [aria-expanded='true'], which the markup already maintains, so
	   there is no new state to keep in sync. */
	.pie-tool-tts-inline__trigger--plain[aria-expanded="true"] {
		/* All three fallbacks are `__control`'s chains, including the glyph colour;
		   the background first takes the rest hook, so open matches closed.
		   Not `--plain`'s: that rule also declares `color`, but `__control` repeats
		   it further down the sheet at equal specificity, so `__control` wins and
		   `--plain`'s accent declaration never applies. Measured in Chromium: the
		   plain trigger's glyph is --pie-button-color either way. */
		background: var(
			--pie-tool-trigger-active-background,
			var(
				--pie-tool-trigger-background,
				var(--pie-button-background-color, var(--pie-button-bg, var(--pie-background, #fff)))
			)
		);
		color: var(
			--pie-tool-trigger-active-color,
			var(--pie-button-color, var(--pie-text, #222))
		);
		border-color: var(
			--pie-tool-trigger-active-border-color,
			var(--pie-button-border, var(--pie-border, #c6c6c6))
		);
	}

	/* The NDS trigger takes only the rest hook and keeps its accent while open. Its
	   button owns the fill, so only the foreground hook could reach it, and a
	   host's active foreground, chosen against its active fill, lands on the
	   page instead: white on white for the calculator's pairing. */

	.pie-tool-tts-inline__control:hover:not(:disabled) {
		background-color: var(--pie-button-hover-bg, var(--pie-secondary-background, #f2f4f8));
		transform: translateY(-1px);
		box-shadow: 0 2px 6px color-mix(in srgb, var(--pie-shadow, #000) 14%, transparent);
	}

	.pie-tool-tts-inline__control:active:not(:disabled) {
		transform: translateY(0);
		box-shadow: none;
	}

	.pie-tool-tts-inline__control:focus-visible {
		outline: 2px solid var(--pie-focus-outline, var(--pie-button-focus-outline, var(--pie-primary, #0066cc)));
		outline-offset: 2px;
		box-shadow: 0 0 0 4px color-mix(in srgb, var(--pie-primary, #0066cc) 22%, transparent);
	}

	/* Activating play/pause deliberately KEEPS focus on the trigger while the
	   controls panel opens beside it, so where focus sits has to stay visible —
	   including after a pointer activation, where the browser suppresses
	   :focus-visible and would paint no ring at all. Scoped to
	   `:focus:not(:focus-visible)` so it only fills that gap: genuine keyboard
	   focus keeps whatever the shared `__control` rule (plain trigger) or the NDS
	   component (pie-nds-icon-button) already paints, untouched.
	   Two selectors because the two trigger variants focus different nodes: the
	   plain fallback IS the button, while <pie-nds-icon-button> holds focus on an
	   inner light-DOM <button> that Lit creates — so it carries no Svelte scoping
	   class and must be reached with :global(). */
	.pie-tool-tts-inline__trigger:focus:not(:focus-visible),
	.pie-tool-tts-inline__trigger :global(button:focus:not(:focus-visible)) {
		outline: 2px solid var(--pie-focus-outline, var(--pie-button-focus-outline, var(--pie-primary, #0066cc)));
		outline-offset: 2px;
	}

	.pie-tool-tts-inline__panel {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 0.25rem;
		box-sizing: border-box;
		min-height: var(--pie-tts-controls-row-height, 2.875rem);
		padding: 0.25rem 0.5rem;
		background: var(--pie-surface, var(--pie-background, #fff));
		border: 1px solid var(--pie-border, #d0d0d0);
		border-radius: 0.5rem;
	}

	.pie-tool-tts-inline__panel--floating {
		position: absolute;
		z-index: 2;
		top: 50%;
		right: 0;
		left: auto;
	}

	.pie-tool-tts-inline__panel--left-aligned-inline {
		/* Fixed so it escapes overflow-clipping ancestors; top / right /
		   max-width are set inline by measureLeftAlignedOverlay(). */
		position: fixed;
	}

	.pie-tool-tts-inline__panel--row {
		position: absolute;
		z-index: 2;
		top: 100%;
		right: 0;
		left: auto;
	}

	/* "Nothing to read aloud here", shown in the panel in place of its controls. */
	.pie-tool-tts-inline__notice {
		margin: 0;
		padding: 0 0.5rem;
		color: var(--pie-text, inherit);
		font-size: 0.875rem;
		line-height: 1.25;
		/* One line where it fits; a long translation wraps rather than overflow a
		   narrow or zoomed viewport. */
		overflow-wrap: break-word;
	}

	.pie-tool-tts-inline__control {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2rem;
		height: 2rem;
		border: 1px solid var(--pie-button-border, var(--pie-border, #c6c6c6));
		border-radius: 0.25rem;
		background: var(--pie-button-background-color, var(--pie-button-bg, var(--pie-background, #fff)));
		color: var(--pie-button-color, var(--pie-text, #222));
		cursor: pointer;
		transition: background-color 0.15s ease, box-shadow 0.15s ease, transform 0.1s ease;
	}

	/* The trigger's rest fill takes the shared tool-trigger hook; the panel's own
	   controls keep the `__control` fill. Declared after `__control` so it wins at
	   equal specificity; the open-state and hover rules still outrank it. */
	.pie-tool-tts-inline__trigger--plain {
		background: var(
			--pie-tool-trigger-background,
			var(--pie-button-background-color, var(--pie-button-bg, var(--pie-background, #fff)))
		);
	}

	/* Icon-only panel controls (rewind / fast-forward / stop) are round to match
	   the circular NDS trigger; the pill-shaped speed radios keep square corners. */
	.pie-tool-tts-inline__control--secondary {
		border-radius: 50%;
	}

	.pie-tool-tts-inline__speed-group {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem;
	}

	.pie-tool-tts-inline__control--speed {
		width: auto;
		height: 2rem;
		padding: 0;
		font-size: 1rem;
		font-weight: 500;
		letter-spacing: 0;
		white-space: nowrap;
	}

	.pie-tool-tts-inline__control--speed[aria-checked='true'] {
		border-color: var(--pie-primary, #1565c0);
		background: color-mix(in srgb, var(--pie-primary, #1565c0) 14%, var(--pie-background, #fff));
		color: var(--pie-primary, #1565c0);
		font-weight: 600;
	}

	.pie-tool-tts-inline__speed-label {
		line-height: 1.2;
		/* Render speed labels lowercase regardless of the configured casing.
		   Applied to the visible text only; the radio's accessible name comes
		   from aria-label (option.ariaLabel), so screen readers still hear the
		   canonical "Slow speed" / "Normal speed" / "Fast speed". */
		text-transform: lowercase;
	}

	/* Reserve the bold (selected) width — stacked popper only. Switching the
	   selected speed there would otherwise change the label width and resize the
	   fit-content card. The ghost is a zero-height, hidden grid row whose bold text
	   sets the column width. The inline (roomy) row keeps its natural sizing. */
	.pie-tool-tts-inline__speed-group--stacked .pie-tool-tts-inline__speed-label {
		display: inline-grid;
		justify-items: center;
	}

	.pie-tool-tts-inline__speed-group--stacked .pie-tool-tts-inline__speed-label::before {
		content: attr(data-label);
		height: 0;
		overflow: hidden;
		font-weight: 700;
		visibility: hidden;
	}

	.pie-tool-tts-inline__control:disabled {
		cursor: not-allowed;
		opacity: 0.6;
	}

	/* ── Overlay layouts (floating-overlay + left-aligned) ──────────────────────
	   The design keeps the controls on the surrounding Question/Passage header: a
	   low-chrome card, icon-only media glyphs, and speed radios as plain text with
	   the selected one lifted into a chip.

	   Shape comes from that design; colour comes from the theme. Each surface
	   defaults through a canonical token, and its literal is only the no-theme
	   last resort.

	   Foregrounds resolve through --pie-button-color (DaisyUI base-content), the
	   one family whose contrast against the card is guaranteed in every shipped
	   theme: --pie-primary and --pie-tertiary are `direct` mappings of DaisyUI
	   slots chosen to pair with their own -content colour, so an accent glyph taken
	   from either drops to 1.37:1 on `pastel` and 11 of 35 themes fall under 3:1.
	   Selection is signalled by the chip and the bolder weight rather than by hue.

	   Host knobs: --pie-tts-button-color (accent),
	   --pie-tts-inline-muted-color, --pie-tts-selected-bg,
	   --pie-selected-button-background/-border, --pie-tts-menu-shadow. */
	.pie-tool-tts-inline__panel--floating,
	.pie-tool-tts-inline__panel--left-aligned-inline {
		min-height: 0;
		height: 3rem; /* Figma: 48px */
		justify-content: center;
		gap: 0.375rem;
		/* The raised surface is certified with control text and focus rings.
		   --pie-white remains the fallback for hosts with no surface token. */
		background: var(--pie-tts-selected-bg, var(--pie-surface, var(--pie-white, #fff)));
		/* The Figma card is shadow-only, but the shadow is black: once the card
		   takes a dark theme's surface it has no visible edge left. A hairline
		   derived from the text colour reads on either. Not --pie-border: a host
		   that wants borderless controls sets that to transparent, which is
		   exactly the case where the shadow is the only edge. --pie-tts-card-border
		   is the opt-out (`transparent` restores the shadow-only card). */
		border: 1px solid var(--pie-tts-card-border, color-mix(in srgb, var(--pie-text, #000) 15%, transparent));
		border-radius: 0.5rem; /* Figma: --radius-8 (8px) */
		box-shadow: var(--pie-tts-menu-shadow, 0 1px 5px 0 color-mix(in srgb, var(--pie-shadow, #000) 30%, transparent));
	}

	/* Compact: the popper card holds the media row (rewind / fast-forward / stop)
	   on top and the speed radios stacked below. The white card bg + shadow come
	   from the shared overlay rule above; this only tunes the compact layout. */
	.pie-tool-tts-inline__panel--compact {
		gap: 0;
		width: fit-content;
		min-width: 7.5rem; /* ~120px floor; grows with content beyond that */
		height: auto; /* stacked popper grows past the 48px roomy toolbar height */
		padding: 0;
	}

	/* Media controls (rewind / fast-forward / stop): accent glyph, no chrome. */
	.pie-tool-tts-inline__panel--floating .pie-tool-tts-inline__control--secondary,
	.pie-tool-tts-inline__panel--left-aligned-inline .pie-tool-tts-inline__control--secondary {
		border: 0;
		background: transparent;
		color: var(--pie-tts-button-color, var(--pie-button-color, var(--pie-text, #222)));
	}

	.pie-tool-tts-inline__panel--floating .pie-tool-tts-inline__control--secondary:hover:not(:disabled),
	.pie-tool-tts-inline__panel--left-aligned-inline .pie-tool-tts-inline__control--secondary:hover:not(:disabled) {
		transform: none;
		box-shadow: none;
		background: color-mix(in srgb, var(--pie-tts-button-color, var(--pie-button-color, var(--pie-text, #222))) 12%, transparent);
	}

	/* Speed radios (inline / roomy): plain muted text with breathing room between
	   options — min-width + side padding, matching the original inline spacing. */
	.pie-tool-tts-inline__panel--floating .pie-tool-tts-inline__control--speed,
	.pie-tool-tts-inline__panel--left-aligned-inline .pie-tool-tts-inline__control--speed {
		min-width: 2.75rem;
		padding: 0 0.625rem;
		border: 1px solid transparent;
		background: transparent;
		box-shadow: none;
		/* Unselected labels are text on the card, so they take the full text colour
		   rather than a dimmed mix: the raised surface has little contrast margin
		   in `valentine`. Hosts that want them dimmer set --pie-tts-inline-muted-color. */
		color: var(--pie-tts-inline-muted-color, var(--pie-button-color, var(--pie-text, #5b6b73)));
		font-size: 1rem;
	}

	.pie-tool-tts-inline__panel--floating .pie-tool-tts-inline__control--speed:hover:not(:disabled),
	.pie-tool-tts-inline__panel--left-aligned-inline .pie-tool-tts-inline__control--speed:hover:not(:disabled) {
		transform: none;
		box-shadow: none;
		background: color-mix(in srgb, var(--pie-tts-button-color, var(--pie-button-color, var(--pie-text, #222))) 8%, transparent);
	}

	/* Selected inline radio: "chip" treatment. Placed after the muted rule so it
	   wins at equal specificity. The fill is --pie-button-active-bg, which the
	   DaisyUI mapping already tunes (base-300 at 70% toward base-100) to hold
	   base-content text at 4.5:1 in every shipped theme. */
	.pie-tool-tts-inline__panel--floating .pie-tool-tts-inline__control--speed[aria-checked='true'],
	.pie-tool-tts-inline__panel--left-aligned-inline .pie-tool-tts-inline__control--speed[aria-checked='true'] {
		border: 1px solid var(--pie-selected-button-border, var(--pie-button-border, var(--pie-border, #d9dada)));
		border-radius: 6px;
		background: var(--pie-selected-button-background, var(--pie-button-active-bg, #f3f5f7));
		color: var(--pie-tts-button-color, var(--pie-button-color, var(--pie-text, #222)));
		font-weight: 600;
	}

	/* ── Compact left-aligned overlay ───────────────────────────────────────────
	   Inside the popper card the media controls occupy the top row and the speed
	   radios drop onto their own full-width line below, stacked vertically.
	   `order` puts the speeds after the media buttons even though they are first in
	   the DOM; flex-basis:100% forces the wrap so media occupy the top line. */
	.pie-tool-tts-inline__speed-group--stacked {
		order: 1;
		flex-basis: 100%;
		flex-direction: column;
		align-items: center;
		gap: 0.125rem;
	}

	/* In the card every option reads in the accent colour; the selected one is
	   lifted into a bordered chip. Options size to their content and centre (no
	   full-width stretch), keeping the popper compact. */
	.pie-tool-tts-inline__speed-group--stacked .pie-tool-tts-inline__control--speed {
		justify-content: center;
		width: auto;
		min-width: 0;
		height: auto;
		padding: 0.25rem 0.75rem;
		border: 1px solid transparent;
		border-radius: 0.5rem;
		background: transparent;
		box-shadow: none;
		color: var(--pie-tts-button-color, var(--pie-button-color, var(--pie-text, #222)));
		font-size: 0.75rem;
		font-weight: 500;
	}

	.pie-tool-tts-inline__speed-group--stacked .pie-tool-tts-inline__control--speed[aria-checked='true'] {
		border: 1px solid var(--pie-selected-button-border, var(--pie-button-border, var(--pie-border, #d9dada)));
		border-radius: 6px;
		background: var(--pie-selected-button-background, var(--pie-button-active-bg, #f3f5f7));
		color: var(--pie-tts-button-color, var(--pie-button-color, var(--pie-text, #222)));
		font-weight: 700;
	}

	/* Trigger size variants set the NDS outer size (--height-32); the glyph keeps
	   the NDS-native icon size (host renders size="small"). */
	.pie-tool-tts-inline__trigger--sm {
		--height-32: 1.75rem;
	}

	.pie-tool-tts-inline__trigger--md {
		--height-32: 2rem;
	}

	.pie-tool-tts-inline__trigger--lg {
		--height-32: 2.5rem;
	}

	.pie-tool-tts-inline__icon {
		font-size: 1rem;
		line-height: 1;
		color: currentColor;
	}

	@media (max-width: 839px) {
		.pie-tool-tts-inline {
			gap: 0.375rem;
		}

		.pie-tool-tts-inline__panel--compact {
			padding: 0;
		}

		/* Keep trigger sizes consistent with the calculator at this breakpoint. */

		.pie-tool-tts-inline__control:not(.pie-tool-tts-inline__trigger) {
			width: 1.75rem;
			height: 1.75rem;
		}

		.pie-tool-tts-inline__control .pie-tool-tts-inline__icon {
			font-size: 1rem;
		}

		.pie-tool-tts-inline__control--speed {
			width: auto;
			min-width: 2.5rem;
			height: 1.75rem;
			padding: 0 0.5rem;
		}

		/* drop font-size on smaller screens */
		.pie-tool-tts-inline__panel--floating .pie-tool-tts-inline__control--speed,
		.pie-tool-tts-inline__panel--left-aligned-inline .pie-tool-tts-inline__control--speed {
			font-size: 0.75rem;
		}
	}

	.pie-sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	@media (prefers-reduced-motion: reduce) {
		.pie-tool-tts-inline__control {
			transition: none !important;
		}
	}
</style>
