<!--
@component
Learnosity's accessibility panel, written as host code on PIE's public theme
API: a modal with a Color scheme and a Font size tab whose choices apply on OK.
PIE ships no such panel. A host that wants Learnosity's look builds one like
this and opens it from its own toolbar button; `open()` reads the theme host's
current scheme and font size each time.
-->
<script lang="ts">
	import {
		applyPieColorScheme,
		listPieColorSchemes,
		resolvePieThemeHost
	} from '@pie-players/pie-theme';

	type Tab = 'scheme' | 'font';

	// Learnosity's six schemes in its order. Its "Black on white" is PIE's default.
	const SCHEMES = [
		{ id: 'default', label: 'Black on white (default)' },
		{ id: 'grey-on-light-grey', label: 'Grey on light grey' },
		{ id: 'purple-on-light-green', label: 'Purple on light green' },
		{ id: 'black-on-violet', label: 'Black on violet' },
		{ id: 'yellow-on-navy', label: 'Yellow on navy' },
		{ id: 'white-on-black', label: 'White on black' }
	] as const;
	// Learnosity's steps, which are the `data-font-size` presets of `font-sizes.css`.
	const FONT_SIZES = [
		{ id: 'small', label: 'Small (75%)', scale: 0.75 },
		{ id: 'normal', label: 'Normal (100%)', scale: 1 },
		{ id: 'large', label: 'Large (125%)', scale: 1.25 },
		{ id: 'xlarge', label: 'Extra large (150%)', scale: 1.5 },
		{ id: 'xxlarge', label: 'Huge (175%)', scale: 1.75 }
	] as const;
	const TABS: readonly { id: Tab; label: string }[] = [
		{ id: 'scheme', label: 'Color scheme' },
		{ id: 'font', label: 'Font size' }
	];

	let dialog: HTMLDialogElement | null = $state(null);
	let tab = $state<Tab>('scheme');
	let scheme = $state('default');
	let fontSize = $state('normal');
	let previews = $state(new Map<string, { bg: string; text: string }>());

	const themeHost = () => resolvePieThemeHost(dialog);

	export function open(): void {
		const host = themeHost();
		scheme = host?.getAttribute('scheme') || 'default';
		fontSize = host?.getAttribute('data-font-size') || 'normal';
		previews = new Map(listPieColorSchemes().schemes.map((entry) => [entry.id, entry.preview]));
		tab = 'scheme';
		dialog?.showModal();
	}

	function confirm(): void {
		applyPieColorScheme(scheme, { from: dialog, persistenceKey: null });
		const host = themeHost();
		if (fontSize === 'normal') host?.removeAttribute('data-font-size');
		else host?.setAttribute('data-font-size', fontSize);
		dialog?.close();
	}

	function onTabKeydown(event: KeyboardEvent): void {
		const index = TABS.findIndex(({ id }) => id === tab);
		const next =
			event.key === 'ArrowRight'
				? (index + 1) % TABS.length
				: event.key === 'ArrowLeft'
					? (index - 1 + TABS.length) % TABS.length
					: event.key === 'Home'
						? 0
						: event.key === 'End'
							? TABS.length - 1
							: -1;
		if (next < 0) return;
		event.preventDefault();
		tab = TABS[next].id;
		dialog?.querySelector<HTMLElement>(`#lrn-a11y-tab-${tab}`)?.focus();
	}
</script>

<dialog bind:this={dialog} class="lrn-a11y" aria-labelledby="lrn-a11y-title" data-testid="learnosity-accessibility-panel">
	<header class="lrn-a11y__header">
		<h2 id="lrn-a11y-title">Accessibility options</h2>
		<button type="button" class="lrn-a11y__close" aria-label="Close" onclick={() => dialog?.close()}>
			<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
				<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
			</svg>
		</button>
	</header>

	<div class="lrn-a11y__body">
		<div class="lrn-a11y__tabs" role="tablist" aria-label="Accessibility options">
			{#each TABS as entry (entry.id)}
				<button
					type="button"
					role="tab"
					id="lrn-a11y-tab-{entry.id}"
					class="lrn-a11y__tab"
					aria-controls="lrn-a11y-panel-{entry.id}"
					aria-selected={tab === entry.id}
					tabindex={tab === entry.id ? 0 : -1}
					onclick={() => (tab = entry.id)}
					onkeydown={onTabKeydown}
				>
					{entry.label}
				</button>
			{/each}
		</div>

		<div role="tabpanel" id="lrn-a11y-panel-scheme" aria-labelledby="lrn-a11y-tab-scheme" hidden={tab !== 'scheme'}>
			<fieldset>
				<legend>Change the background and foreground colors of your activity.</legend>
				{#each SCHEMES as option (option.id)}
					{@const preview = previews.get(option.id)}
					<label class="lrn-a11y__option">
						<input type="radio" name="lrn-a11y-scheme" value={option.id} bind:group={scheme} />
						<span
							class="lrn-a11y__swatch"
							style:background-color={preview?.bg}
							style:color={preview?.text}
						>
							{option.label}
						</span>
					</label>
				{/each}
			</fieldset>
		</div>

		<div role="tabpanel" id="lrn-a11y-panel-font" aria-labelledby="lrn-a11y-tab-font" hidden={tab !== 'font'}>
			<fieldset>
				<legend>Adjust the size of fonts in your activity.</legend>
				{#each FONT_SIZES as option (option.id)}
					<label class="lrn-a11y__option">
						<input type="radio" name="lrn-a11y-font-size" value={option.id} bind:group={fontSize} />
						<span style:font-size="calc({option.scale} * 0.875rem)">{option.label}</span>
					</label>
				{/each}
			</fieldset>
		</div>
	</div>

	<footer class="lrn-a11y__footer">
		<button type="button" class="lrn-a11y__button" onclick={() => dialog?.close()}>Cancel</button>
		<button type="button" class="lrn-a11y__button lrn-a11y__button--primary" onclick={confirm}>OK</button>
	</footer>
</dialog>

<style>
	.lrn-a11y {
		width: min(42.5rem, calc(100vw - 2rem));
		/* The app's reset zeroes the margin that centres a modal dialog. */
		margin: auto;
		padding: 0;
		border: 1px solid var(--pie-border, #ccc);
		border-radius: 4px;
		background: var(--pie-white, #fff);
		color: var(--pie-text, #333);
		box-shadow: 0 5px 15px rgba(0, 0, 0, 0.3);
	}

	.lrn-a11y::backdrop {
		background: rgba(0, 0, 0, 0.4);
	}

	.lrn-a11y__header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1rem 1.25rem;
		border-bottom: 1px solid var(--pie-border, #ddd);
	}

	.lrn-a11y__header h2 {
		margin: 0;
		font-size: 1.5rem;
		font-weight: 400;
	}

	.lrn-a11y__close {
		display: inline-flex;
		padding: 0.25rem;
		border: none;
		background: none;
		color: inherit;
		cursor: pointer;
	}

	.lrn-a11y__body {
		padding: 1.25rem;
	}

	.lrn-a11y__tabs {
		display: flex;
		justify-content: center;
		margin-bottom: 1.5rem;
		border-bottom: 2px solid var(--pie-border, #ddd);
	}

	.lrn-a11y__tab {
		margin-bottom: -2px;
		padding: 0.6rem 1.25rem;
		border: none;
		border-bottom: 2px solid transparent;
		background: none;
		color: inherit;
		font-size: 0.875rem;
		cursor: pointer;
	}

	.lrn-a11y__tab[aria-selected='true'] {
		border-bottom-color: var(--pie-primary, #1877b1);
	}

	.lrn-a11y fieldset {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		margin: 0;
		padding: 0;
		border: none;
	}

	.lrn-a11y legend {
		margin-bottom: 1rem;
		padding: 0;
		font-size: 0.875rem;
	}

	.lrn-a11y__option {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		cursor: pointer;
	}

	.lrn-a11y__option input {
		flex: none;
		width: 1rem;
		height: 1rem;
		margin: 0;
		accent-color: var(--pie-primary, #1877b1);
	}

	.lrn-a11y__swatch {
		flex: 1;
		padding: 0.6rem 0.65rem;
		border: 1px solid var(--pie-border, #ddd);
		font-size: 1rem;
	}

	.lrn-a11y__footer {
		display: flex;
		justify-content: flex-end;
		gap: 0.6rem;
		padding: 1rem 1.25rem;
		border-top: 1px solid var(--pie-border, #ddd);
	}

	.lrn-a11y__button {
		padding: 0.55rem 1.1rem;
		border: 1px solid var(--pie-button-border, #ccc);
		border-radius: 2px;
		background: var(--pie-button-bg, #e8e8e8);
		color: var(--pie-button-color, #333);
		font-size: 1rem;
		cursor: pointer;
	}

	.lrn-a11y__button--primary {
		border-color: var(--pie-primary, #1877b1);
		background: var(--pie-primary, #1877b1);
		color: var(--pie-white, #fff);
	}

	.lrn-a11y button:focus-visible,
	.lrn-a11y input:focus-visible {
		outline: 3px solid var(--pie-button-focus-outline, var(--pie-primary, #1877b1));
		outline-offset: 2px;
	}
</style>
