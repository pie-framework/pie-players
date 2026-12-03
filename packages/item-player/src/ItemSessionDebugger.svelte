<svelte:options
	customElement={{
		tag: "pie-item-player-session-debugger",
		shadow: "none",
		props: {
			itemId: { type: "String", attribute: "item-id" },
			config: { type: "Object", attribute: "config" },
			session: { type: "Object", attribute: "session" },
			env: { type: "Object", attribute: "env" },
			score: { type: "Object", attribute: "score" },
			locale: { attribute: "locale", type: "String" },
			// The player's interface-locale provider, so the panel speaks the
			// player's locale and messages instead of a third English provider.
			// JS-only, since it carries loaders.
			i18n: { type: "Object", reflect: false },
			hosted: { attribute: "hosted", type: "Boolean" },
		},
		extend: coerceBooleanAttributes,
	}}
/>

<!--
@component
A floating, draggable debug panel for one item player: a host passes it the player's `config`, `session`, `env` and `score`, and it shows the live session and environment and the models filtered through each element's controller. With `hosted` set it runs no controller over the models, matching a hosted player.

@fires {CustomEvent<null>} close - When the panel's close button is pressed; the panel stays until the host removes it.
-->

<script lang="ts">
	import { coerceBooleanAttributes } from "@pie-players/pie-players-shared/ui/attribute-coercion";
	// Content styles are installed by this component's entry point, not imported
	// here — see the note in PieItemPlayer.svelte and pie-item-player.ts.
	import {
		BundleType,
		findOrAddSession,
		findPieController,
		makeUniqueTags,
	} from "@pie-players/pie-players-shared";
	import type { ConfigEntity, Env, PieModel } from "@pie-players/pie-players-shared";
	import { untrack } from "svelte";
	import {
		createPieI18n,
		DEFAULT_LOCALE,
	} from "@pie-players/pie-players-shared/i18n";
	import type { I18nProvider } from "@pie-players/pie-players-shared/i18n";
	import { resolveInterfaceI18n } from "@pie-players/pie-players-shared/i18n/provider";
	import { SharedFloatingPanel } from "@pie-players/pie-players-shared/components/floating-panel";

	type ItemConfigLike = {
		elements?: Record<string, string>;
		models?: PieModel[];
		markup?: string;
	};

	type ItemSessionContainerLike = {
		id?: string;
		data?: unknown[];
	};

	type ItemSessionSnapshot = {
		itemId: string | null;
		updatedAt: number | null;
		session: unknown;
		env: unknown;
		score: unknown;
	};


	let {
		itemId = "",
		config = null,
		session = null,
		env = null,
		score = null,
		locale = "",
		i18n = null as I18nProvider | null,
		hosted = false,
	}: {
		itemId?: string;
		config?: unknown;
		session?: unknown;
		env?: unknown;
		score?: unknown;
		locale?: string;
		i18n?: I18nProvider | null;
		hosted?: boolean;
	} = $props();
	// Interface locale for this panel's own chrome. The JSON payloads it dumps are
	// data, not message content, and stay as authored. The `i18n` prop takes the
	// player's provider; built here, it resolves `en-US`.
	const ownedInterfaceI18n = createPieI18n();
	const interfaceI18n = $derived(i18n ?? ownedInterfaceI18n);
	let interfaceI18nVersion = $state(0);
	$effect(() => {
		const provider = interfaceI18n;
		return provider.subscribe?.(() => {
			interfaceI18nVersion += 1;
		});
	});
	$effect(() => {
		const requested = typeof locale === "string" ? locale.trim() : "";
		const provider = interfaceI18n;
		// Same rule as the player whose data this panel shows: the `locale`
		// attribute drives, and a supplied provider is never auto-driven.
		if (!requested && provider !== ownedInterfaceI18n) return;
		untrack(() => {
			void Promise.resolve(
				provider.setLocale(requested || DEFAULT_LOCALE),
			).catch(() => {});
		});
	});
	const t = $derived.by(() => {
		void interfaceI18nVersion;
		return {
			sessionData: interfaceI18n.t("debug.sessionData"),
			session: interfaceI18n.t("debug.session"),
			filteredModel: interfaceI18n.t("debug.filteredModel"),
			environment: interfaceI18n.t("debug.environment"),
			dragPanel: interfaceI18n.t("debug.dragItemSessionPanelA11y"),
			tabs: interfaceI18n.t("debug.debuggerTabsA11y"),
			sessionJson: interfaceI18n.t("debug.sessionDataJsonA11y"),
			environmentJson: interfaceI18n.t("debug.environmentJsonA11y"),
			filteredModelJson: interfaceI18n.t("debug.filteredModelJsonA11y"),
			noSessionYet: interfaceI18n.t("debug.noItemSessionYet"),
		};
	});
	// The window's own controls label themselves from this. A provider keeps
	// its identity across a locale change, so a fresh view per change is what
	// makes them relabel.
	const panelI18n = $derived.by(() => {
		void interfaceI18nVersion;
		return resolveInterfaceI18n({ i18n: interfaceI18n });
	});

	let activeTab = $state<"current" | "model">("current");
	let filteredModelSnapshot = $state<unknown>(null);
	let snapshot = $state<ItemSessionSnapshot>({
		itemId: null,
		updatedAt: null,
		session: null,
		env: null,
		score: null,
	});

	function cloneValue<T>(value: T): T {
		try {
			return structuredClone(value);
		} catch {
			try {
				return JSON.parse(JSON.stringify(value)) as T;
			} catch {
				return value;
			}
		}
	}

	function asItemConfig(value: unknown): ItemConfigLike | null {
		if (!value || typeof value !== "object") {
			return null;
		}
		return value as ItemConfigLike;
	}

	async function buildFilteredModels(
		nextConfig: unknown,
		nextSession: unknown,
		nextEnv: unknown,
		bundleType: BundleType,
	): Promise<unknown> {
		const rawConfig = asItemConfig(nextConfig);
		if (
			!rawConfig?.elements ||
			!Array.isArray(rawConfig.models) ||
			typeof rawConfig.markup !== "string"
		) {
			return null;
		}
		const normalizedConfig: ConfigEntity = {
			...cloneValue(rawConfig),
			elements: rawConfig.elements,
			models: rawConfig.models,
			markup: rawConfig.markup,
		};

		const transformed = makeUniqueTags({
			config: normalizedConfig,
		});
		const transformedConfig = transformed.config;
		const sessionContainer =
			nextSession && typeof nextSession === "object"
				? cloneValue(nextSession as ItemSessionContainerLike)
				: { id: "", data: [] };
		const sessionData = Array.isArray(sessionContainer.data) ? sessionContainer.data : [];
		const currentEnv =
			nextEnv && typeof nextEnv === "object"
				? cloneValue(nextEnv as Env)
				: ({ mode: "gather", role: "student" } satisfies Env);

		const filteredModels = await Promise.all(
			transformedConfig.models.map(async (model) => {
				const baseModel = cloneValue(model);
				const entrySession = cloneValue(
					findOrAddSession(
						sessionData as any[],
						String(baseModel.id || ""),
						typeof baseModel.element === "string" ? baseModel.element : undefined,
					),
				);
				const controller =
					typeof baseModel.element === "string"
						? findPieController(baseModel.element, bundleType)
						: undefined;

				if (!controller?.model) {
					return baseModel;
				}

				try {
					const controllerResult = await (controller as any).model(
						baseModel,
						entrySession,
						currentEnv,
						(_id: string, _elementName: string, properties: Record<string, unknown>) => {
							Object.assign(entrySession, properties);
							return Promise.resolve();
						},
					);
					return {
						id: baseModel.id,
						element: baseModel.element,
						...(controllerResult || {}),
					};
				} catch {
					return baseModel;
				}
			}),
		);

		return filteredModels.length === 1 ? filteredModels[0] : filteredModels;
	}

	$effect(() => {
		snapshot = {
			itemId: itemId || null,
			updatedAt: Date.now(),
			session: cloneValue(session),
			env: cloneValue(env),
			score: cloneValue(score),
		};
	});

	$effect(() => {
		const nextConfig = config;
		const nextSession = session;
		const nextEnv = env;
		const bundleType = hosted ? BundleType.player : BundleType.clientPlayer;
		let cancelled = false;
		void (async () => {
			const nextFilteredModel = await buildFilteredModels(
				nextConfig,
				nextSession,
				nextEnv,
				bundleType,
			);
			if (!cancelled) {
				filteredModelSnapshot = nextFilteredModel;
			}
		})();
		return () => {
			cancelled = true;
		};
	});

	const hasSessionEntries = $derived.by(() => {
		const currentSession =
			snapshot.session && typeof snapshot.session === "object"
				? (snapshot.session as ItemSessionContainerLike)
				: null;
		return Array.isArray(currentSession?.data) && currentSession.data.length > 0;
	});
</script>

<SharedFloatingPanel
	title={t.sessionData}
	ariaLabel={t.dragPanel}
	i18n={panelI18n}
	minWidth={320}
	minHeight={240}
	initialSizing={{
		widthRatio: 0.3,
		heightRatio: 0.72,
		minWidth: 320,
		maxWidth: 640,
		minHeight: 360,
		maxHeight: 860,
		alignX: "right",
		alignY: "center",
		paddingX: 16,
		paddingY: 16,
	}}
	className="pie-item-player-session-debugger"
	headerClass="pie-item-player-session-debugger__header"
	bodyClass="pie-item-player-session-debugger__body"
	onClose={() => $host().dispatchEvent(new CustomEvent("close"))}
>
	{#snippet icon()}
		<svg
			xmlns="http://www.w3.org/2000/svg"
			class="pie-item-player-session-debugger__icon-sm"
			fill="none"
			viewBox="0 0 24 24"
			stroke="currentColor"
		>
			<path
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="2"
				d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
			/>
		</svg>
	{/snippet}
	<div class="pie-item-player-session-debugger__content">
		<div class="pie-item-player-session-debugger__tabs" role="tablist" aria-label={t.tabs}>
			<button
				class="pie-item-player-session-debugger__tab"
				class:pie-item-player-session-debugger__tab--active={activeTab === "current"}
				role="tab"
				aria-selected={activeTab === "current"}
				onclick={() => (activeTab = "current")}
			>
				{t.session}
			</button>
			<button
				class="pie-item-player-session-debugger__tab"
				class:pie-item-player-session-debugger__tab--active={activeTab === "model"}
				role="tab"
				aria-selected={activeTab === "model"}
				onclick={() => (activeTab = "model")}
			>
				{t.filteredModel}
			</button>
		</div>

		{#if activeTab === "current"}
			{#if !hasSessionEntries}
				<div class="pie-item-player-session-debugger__alert">
					{t.noSessionYet}
				</div>
			{/if}

			<div class="pie-item-player-session-debugger__card">
				<div class="pie-item-player-session-debugger__card-title">{t.sessionData}</div>
				<div
					class="pie-item-player-session-debugger__card-region"
					role="textbox"
					aria-readonly="true"
					tabindex="0"
					aria-label={t.sessionJson}
				>
					<pre class="pie-item-player-session-debugger__card-pre">{JSON.stringify(snapshot.session, null, 2)}</pre>
				</div>
			</div>

			<div class="pie-item-player-session-debugger__card">
				<div class="pie-item-player-session-debugger__card-title">{t.environment}</div>
				<div
					class="pie-item-player-session-debugger__card-region"
					role="textbox"
					aria-readonly="true"
					tabindex="0"
					aria-label={t.environmentJson}
				>
					<pre class="pie-item-player-session-debugger__card-pre">{JSON.stringify(snapshot.env, null, 2)}</pre>
				</div>
			</div>
		{:else}
			<div class="pie-item-player-session-debugger__card">
				<div class="pie-item-player-session-debugger__card-title">{t.filteredModel}</div>
				<div
					class="pie-item-player-session-debugger__card-region"
					role="textbox"
					aria-readonly="true"
					tabindex="0"
					aria-label={t.filteredModelJson}
				>
					<pre class="pie-item-player-session-debugger__card-pre">{JSON.stringify(filteredModelSnapshot, null, 2)}</pre>
				</div>
			</div>
		{/if}
	</div>
</SharedFloatingPanel>

<style>
	.pie-item-player-session-debugger__icon-sm {
		width: 1rem;
		height: 1rem;
	}

	.pie-item-player-session-debugger__content {
		display: grid;
		gap: 0.9rem;
		flex: 1;
		min-height: 0;
		padding: 0.95rem;
		overflow: auto;
	}

	.pie-item-player-session-debugger__tabs {
		display: flex;
		gap: 0.5rem;
	}

	.pie-item-player-session-debugger__tab {
		padding: 0.45rem 0.8rem;
		border-radius: 9999px;
		border: 1px solid var(--pie-button-border, #8f8f8f);
		background: var(--pie-button-bg, #f3f4f6);
		color: var(--pie-button-color, #374151);
		font-size: 0.76rem;
		font-weight: 600;
		cursor: pointer;
	}

	.pie-item-player-session-debugger__tab--active {
		/* `--pie-button-active-bg` with `--pie-button-color` is the pair the contract
		   certifies for a selected control. Ink as the fill with the page colour as
		   the label breaks once the page colour is transparent. */
		background: var(--pie-button-active-bg, #f3f4f6);
		border-color: var(--pie-button-hover-border, #8b919c);
		color: var(--pie-button-color, #374151);
	}

	.pie-item-player-session-debugger__alert {
		padding: 0.75rem 0.9rem;
		border-radius: 0.65rem;
		/* Informational state on the edge, label on a certified pair: `--pie-tertiary`
		   clears 4.5:1 against the page on every scheme, past the 3:1 an edge owes. */
		border: 1px solid var(--pie-tertiary, #146eb3);
		background: var(--pie-button-bg, #ffffff);
		color: var(--pie-button-color, #374151);
		font-size: 0.8rem;
		line-height: 1.4;
	}

	.pie-item-player-session-debugger__card {
		display: grid;
		gap: 0.45rem;
		padding: 0.8rem;
		border-radius: 0.75rem;
		border: 1px solid var(--pie-border, #8f8f8f);
		background: var(--pie-button-bg, #ffffff);
		color: var(--pie-button-color, #374151);
		min-height: 0;
	}

	.pie-item-player-session-debugger__card-title {
		font-size: 0.78rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		opacity: 0.75;
	}

	.pie-item-player-session-debugger__card-pre {
		margin: 0;
		padding: 0.75rem;
		border-radius: 0.55rem;
		/* The code block sits inside a card, so it takes the deeper certified fill of
		   the same family rather than a mix of two base slots. */
		background: var(--pie-button-active-bg, #f3f4f6);
		color: var(--pie-button-color, #374151);
		font-size: 0.72rem;
		line-height: 1.45;
		overflow: auto;
		white-space: pre-wrap;
		word-break: break-word;
	}

	.pie-item-player-session-debugger__card-region:focus-visible {
		outline: 2px solid var(--pie-button-focus-outline, #3b82f6);
		outline-offset: 2px;
		border-radius: 0.55rem;
	}

</style>
