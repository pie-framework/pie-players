<svelte:options
	customElement={{
		tag: 'pie-tool-graph',
		shadow: 'open',
		props: {
			visible: { type: 'Boolean', attribute: 'visible' },
			toolId: { type: 'String', attribute: 'tool-id' }
		},
		extend: coerceBooleanAttributes,
	}}
/>

<!--
@component
Coordinate-grid graphing tool: the student places points, joins them with lines,
drags points in select mode and removes them in delete mode, and sets the grid's
opacity with a slider. The host shows it with `visible`; the toolkit runtime
context supplies its interface locale. On the focused grid, arrow keys move a
cursor along the minor grid and Enter or Space applies the current mode at it.
-->

<script lang="ts">
	import type { GraphProps } from "./element-props.js";
	import { coerceBooleanAttributes } from '@pie-players/pie-players-shared/ui/attribute-coercion';

	import {
		type AssessmentToolkitRuntimeContext,
		connectToolRuntimeContext,
	} from '@pie-players/pie-assessment-toolkit/tools/registration';
	import { resolveInterfaceI18n } from '@pie-players/pie-players-shared/i18n/provider';

	let {
		visible = false,
		toolId = 'graph'
	}: GraphProps = $props();

	type Tool = 'selector' | 'point' | 'line' | 'delete';

	interface Point {
		id: number;
		x: number; // Coordinate in the dynamic viewBox space
		y: number; // Coordinate in the fixed 0-100 viewBox height
	}

	interface Line {
		id: number;
		p1Id: number;
		p2Id: number;
	}

	interface Coordinates {
		x: number;
		y: number;
	}

	let canvasWrapperEl = $state<HTMLDivElement | undefined>();
	let containerEl = $state<HTMLDivElement | undefined>();
	let svgCanvasEl = $state<SVGSVGElement | undefined>();

	// Tool state
	let currentTool = $state<Tool>('selector');
	let points = $state<Point[]>([]);
	let lines = $state<Line[]>([]);
	let nextId = $state(1);
	let gridOpacity = $state(1);
	let tempLineStartPointId = $state<number | null>(null);
	let draggingPointId = $state<number | null>(null);
	let currentPointerPos = $state<Coordinates | null>(null);
	// Where an arrow key last asked the keyboard cursor to go; null until then.
	let keyboardCursorTarget = $state<Coordinates | null>(null);

	// Grid configuration
	const MAJOR_VERTICAL_DIVISIONS = 5; // Fixed number of rows
	const SUBGRID_DIVISIONS = 5; // 5x5 minor grid
	const DESIRED_MAJOR_CELL_SIZE_SVG = 100 / MAJOR_VERTICAL_DIVISIONS; // 100 / 5 = 20 units
	const DESIRED_MINOR_CELL_SIZE_SVG = DESIRED_MAJOR_CELL_SIZE_SVG / SUBGRID_DIVISIONS; // 20 / 5 = 4 units

	const ARROW_KEY_STEPS: Record<string, [number, number]> = {
		ArrowLeft: [-1, 0],
		ArrowRight: [1, 0],
		ArrowUp: [0, -1],
		ArrowDown: [0, 1]
	};

	// Container pixel dimensions (from ResizeObserver)
	let containerPixelWidth = $state(0);
	let containerPixelHeight = $state(0);

	// Dynamic viewBox width
	let viewBoxWidth = $derived.by(() => {
		if (containerPixelHeight <= 0 || containerPixelWidth <= 0) {
			return 100; // Default width until dimensions are known
		}
		// Calculate the vertical scaling factor: pixels per SVG unit
		const scaleY = containerPixelHeight / 100; // (viewBox height is 100)
		// Convert container pixel width back into SVG units using this scale
		const requiredWidthSVG = containerPixelWidth / scaleY;
		// Ensure a minimum width
		return Math.max(100, requiredWidthSVG);
	});

	// Keyboard placement position: the canvas centre until an arrow key moves it,
	// snapped to minor grid intersections inside the current viewBox.
	let keyboardCursor = $derived.by((): Coordinates => {
		const target = keyboardCursorTarget ?? { x: viewBoxWidth / 2, y: 50 };
		return {
			x: snapToMinorGrid(target.x, viewBoxWidth),
			y: snapToMinorGrid(target.y, 100)
		};
	});

	let runtimeContext = $state<AssessmentToolkitRuntimeContext | null>(null);
	// Interface locale, re-derived on every context republish.
	const interfaceI18n = $derived(resolveInterfaceI18n(runtimeContext));

	// Mode definitions. `$derived` rather than a plain const: the labels come from
	// the catalog, so the list has to rebuild when the locale moves.
	const tools: Array<{ name: Tool; label: string; title: string }> =
		$derived([
			{
				name: 'selector',
				label: interfaceI18n.t('tools.graph.modeSelector'),
				title: interfaceI18n.t('tools.graph.modeSelectorHint')
			},
			{
				name: 'point',
				label: interfaceI18n.t('tools.graph.modePoint'),
				title: interfaceI18n.t('tools.graph.modePointHint')
			},
			{
				name: 'line',
				label: interfaceI18n.t('tools.graph.modeLine'),
				title: interfaceI18n.t('tools.graph.modeLineHint')
			},
			{
				name: 'delete',
				label: interfaceI18n.t('tools.graph.modeDelete'),
				title: interfaceI18n.t('tools.graph.modeDeleteHint')
			}
		]);

	$effect(() => {
		if (!containerEl) return;
		return connectToolRuntimeContext(containerEl, (value) => {
			runtimeContext = value;
		});
	});

	function getUniqueId(): number {
		return nextId++;
	}

	function getPointById(id: number | null): Point | undefined {
		if (id === null) return undefined;
		return points.find((p) => p.id === id);
	}

	function snapToMinorGrid(value: number, max: number): number {
		const lastStep = Math.floor(max / DESIRED_MINOR_CELL_SIZE_SVG);
		const step = Math.max(0, Math.min(lastStep, Math.round(value / DESIRED_MINOR_CELL_SIZE_SVG)));
		return step * DESIRED_MINOR_CELL_SIZE_SVG;
	}

	function getSVGCoordinates(event: MouseEvent | PointerEvent): Coordinates | null {
		if (!svgCanvasEl) return null;
		const pt = svgCanvasEl.createSVGPoint();
		pt.x = event.clientX;
		pt.y = event.clientY;
		const svgScreenCTM = svgCanvasEl.getScreenCTM();
		if (!svgScreenCTM) return null;

		try {
			const transformedPt = pt.matrixTransform(svgScreenCTM.inverse());

			// Clamp Y to 0-100 (fixed viewBox height)
			transformedPt.y = Math.max(0, Math.min(100, transformedPt.y));
			// Clamp X to 0 to current viewBoxWidth
			transformedPt.x = Math.max(0, Math.min(viewBoxWidth, transformedPt.x));

			return { x: transformedPt.x, y: transformedPt.y };
		} catch (e) {
			console.error('Error transforming point:', e);
			return null;
		}
	}

	function findNearestPoint(coords: Coordinates, threshold: number = 5): Point | null {
		const thresholdSq = threshold * threshold;
		let nearest: Point | null = null;
		let minDistSq = Infinity;

		for (const point of points) {
			const dx = point.x - coords.x;
			const dy = point.y - coords.y;
			const distSq = dx * dx + dy * dy;

			if (distSq < minDistSq && distSq < thresholdSq) {
				minDistSq = distSq;
				nearest = point;
			}
		}
		return nearest;
	}

	function isPointHighlighted(pointId: number): boolean {
		return pointId === tempLineStartPointId || pointId === draggingPointId;
	}

	function removePoint(pointId: number) {
		points = points.filter((p) => p.id !== pointId);
		lines = lines.filter((l) => l.p1Id !== pointId && l.p2Id !== pointId);
	}

	// Adds a line unless both ends are the same point or the pair is already joined.
	function connectPoints(startId: number, endId: number) {
		if (startId === endId) return;
		const exists = lines.some(
			(l) =>
				(l.p1Id === startId && l.p2Id === endId) ||
				(l.p1Id === endId && l.p2Id === startId)
		);
		if (!exists) {
			lines = [...lines, { id: getUniqueId(), p1Id: startId, p2Id: endId }];
		}
	}

	function activatePoint(pointId: number) {
		if (currentTool === 'delete') {
			removePoint(pointId);
			return;
		}

		if (currentTool === 'line') {
			if (tempLineStartPointId === null) {
				tempLineStartPointId = pointId;
				return;
			}

			connectPoints(tempLineStartPointId, pointId);
			tempLineStartPointId = null;
			currentPointerPos = null;
		}
	}

	// Computed grid lines
	let gridLines = $derived.by(() => {
		const lines = {
			majorVertical: [] as number[],
			majorHorizontal: [] as number[],
			minorVertical: [] as number[],
			minorHorizontal: [] as number[]
		};
		const currentViewBoxWidth = viewBoxWidth;

		// Horizontal Lines (Fixed Y, extend across current viewBox width)
		for (let i = 0; i <= MAJOR_VERTICAL_DIVISIONS; i++) {
			const yPos = i * DESIRED_MAJOR_CELL_SIZE_SVG; // 0, 20, 40, 60, 80, 100
			lines.majorHorizontal.push(yPos);
			if (i < MAJOR_VERTICAL_DIVISIONS) {
				for (let j = 1; j < SUBGRID_DIVISIONS; j++) {
					lines.minorHorizontal.push(yPos + j * DESIRED_MINOR_CELL_SIZE_SVG);
				}
			}
		}

		// Vertical Lines (Fixed X spacing, up to current viewBox width)
		let currentX = 0;
		while (currentX <= currentViewBoxWidth) {
			lines.majorVertical.push(currentX);
			if (currentX < currentViewBoxWidth) {
				for (let j = 1; j < SUBGRID_DIVISIONS; j++) {
					const minorX = currentX + j * DESIRED_MINOR_CELL_SIZE_SVG;
					if (minorX <= currentViewBoxWidth) {
						lines.minorVertical.push(minorX);
					} else {
						break;
					}
				}
			}
			if (DESIRED_MAJOR_CELL_SIZE_SVG <= 0) break;
			currentX += DESIRED_MAJOR_CELL_SIZE_SVG;
		}

		return lines;
	});

	function setTool(tool: Tool) {
		currentTool = tool;
		tempLineStartPointId = null;
		draggingPointId = null;
		currentPointerPos = null;
	}

	function handleCanvasClick(event: MouseEvent) {
		const coords = getSVGCoordinates(event);
		if (coords) placeAt(coords);
	}

	function handleCanvasKeydown(event: KeyboardEvent) {
		// Keys on a focused point bubble here too; its own handler owns them.
		if (event.target !== event.currentTarget) return;

		const step = ARROW_KEY_STEPS[event.key];
		if (step) {
			event.preventDefault();
			keyboardCursorTarget = {
				x: keyboardCursor.x + step[0] * DESIRED_MINOR_CELL_SIZE_SVG,
				y: keyboardCursor.y + step[1] * DESIRED_MINOR_CELL_SIZE_SVG
			};
			if (tempLineStartPointId !== null) currentPointerPos = keyboardCursor;
		} else if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			placeAt(keyboardCursor);
		}
	}

	// Applies the current tool at a position in viewBox coordinates.
	function placeAt(coords: Coordinates) {
		const nearestPoint = findNearestPoint(coords, DESIRED_MINOR_CELL_SIZE_SVG);

		switch (currentTool) {
			case 'point':
				// Add point exactly where clicked in the current viewBox space
				points = [...points, { id: getUniqueId(), x: coords.x, y: coords.y }];
				break;

			case 'line':
				// If near an existing point, use it. Otherwise, create a new one.
				const targetPoint = nearestPoint ?? { id: getUniqueId(), x: coords.x, y: coords.y };
				if (!nearestPoint) {
					points = [...points, targetPoint]; // Add if it's a new location
				}

				if (tempLineStartPointId === null) {
					tempLineStartPointId = targetPoint.id;
				} else {
					connectPoints(tempLineStartPointId, targetPoint.id);
					tempLineStartPointId = null;
					currentPointerPos = null;
				}
				break;

			case 'delete':
				// Use a smaller threshold for precise deletion
				const pointToDelete = findNearestPoint(coords, 2);
				if (pointToDelete) {
					removePoint(pointToDelete.id);
				}
				break;

			case 'selector':
				tempLineStartPointId = null; // Cancel line drawing if clicking away
				currentPointerPos = null;
				break;
		}
	}

	function handlePointPointerDown(pointId: number, event: PointerEvent) {
		if (currentTool !== 'selector') return;
		draggingPointId = pointId;
		(event.target as Element).setPointerCapture(event.pointerId);
	}

	function handleCanvasMouseMove(event: PointerEvent) {
		const coords = getSVGCoordinates(event);
		if (!coords) return;
		currentPointerPos = coords; // Update for temp line drawing

		if (draggingPointId !== null && currentTool === 'selector') {
			const point = getPointById(draggingPointId);
			if (point) {
				// Update stored coords (which are in the dynamic viewBox space)
				point.x = coords.x;
				point.y = coords.y; // Y is clamped 0-100 anyway
			}
		}
	}

	function handlePointerUp(event: PointerEvent) {
		if (draggingPointId !== null) {
			if ((event.target as Element)?.hasPointerCapture(event.pointerId)) {
				(event.target as Element).releasePointerCapture(event.pointerId);
			}
			draggingPointId = null;
		}
		// Don't reset currentPointerPos if still drawing a line
		if (currentTool !== 'line' || tempLineStartPointId === null) {
			currentPointerPos = null;
		}
	}

	// ResizeObserver for dynamic viewBox width
	let resizeObserver: ResizeObserver | null = null;
	$effect(() => {
		if (!canvasWrapperEl) return;
		if (!resizeObserver) {
			resizeObserver = new ResizeObserver((entries) => {
				const entry = entries[0];
				const { width: wrapperWidth, height: wrapperHeight } = entry.contentRect;

				// Update pixel dimensions only if they actually changed
				if (
					Math.abs(containerPixelWidth - wrapperWidth) > 0.1 ||
					Math.abs(containerPixelHeight - wrapperHeight) > 0.1
				) {
					containerPixelWidth = wrapperWidth;
					containerPixelHeight = wrapperHeight;
				}
			});
		}
		resizeObserver.observe(canvasWrapperEl);

		return () => {
			if (resizeObserver) {
				resizeObserver.disconnect();
			}
		};
	});

</script>

{#if visible}
	<div
		bind:this={containerEl}
		class="pie-tool-graph"
		role="dialog"
		tabindex="-1"
		lang={interfaceI18n.getLocale()}
		dir={interfaceI18n.getDirection?.() ?? 'ltr'}
		aria-label={interfaceI18n.t('tools.graph.toolA11y')}
		data-pie-tool-id={toolId}
	>
		<!-- Toolbar -->
		<div class="pie-tool-graph__toolbar">
			<!-- Tool buttons -->
			<div class="pie-tool-graph__tool-buttons">
				{#each tools as tool (tool.name)}
					<button
						type="button"
						class="pie-tool-graph__tool-button"
						class:pie-tool-graph__tool-button--active={currentTool === tool.name}
						onclick={() => setTool(tool.name)}
						title={tool.title}
						aria-label={tool.title}
						aria-pressed={currentTool === tool.name}
					>
						<span class="pie-tool-graph__tool-icon" aria-hidden="true">
							{#if tool.name === 'selector'}
								<!-- Selector icon (swirling arrow) -->
								<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
									<path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
								</svg>
							{:else if tool.name === 'point'}
								<!-- Point icon (pushpin) -->
								<svg viewBox="0 0 24 24" fill="currentColor">
									<path
										d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"
									/>
								</svg>
							{:else if tool.name === 'line'}
								<!-- Line icon (pencil) -->
								<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
									<path
										d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"
									/>
								</svg>
							{:else if tool.name === 'delete'}
								<!-- Delete icon (trash) -->
								<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
									<path
										d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
									/>
								</svg>
							{/if}
						</span>
						<span class="pie-tool-graph__tool-label">{tool.label}</span>
					</button>
				{/each}
			</div>

			<!-- Grid opacity slider -->
			<div class="pie-tool-graph__transparency-control">
				<label for="grid-opacity">{interfaceI18n.t('tools.graph.grid')}</label>
				<input
					type="range"
					id="grid-opacity"
					min="0"
					max="1"
					step="0.1"
					bind:value={gridOpacity}
					aria-label={interfaceI18n.t('tools.graph.gridOpacityA11y')}
				/>
			</div>
		</div>

		<!-- Canvas wrapper -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			bind:this={canvasWrapperEl}
			class="pie-tool-graph__canvas-wrapper"
			role="img"
			tabindex="0"
			aria-label={interfaceI18n.t('tools.graph.canvasA11y')}
			onclick={handleCanvasClick}
			onkeydown={handleCanvasKeydown}
		>
			<svg
				bind:this={svgCanvasEl}
				class="pie-tool-graph__canvas"
				viewBox="0 0 {viewBoxWidth} 100"
				preserveAspectRatio="xMinYMin meet"
				aria-hidden="true"
				onpointermove={handleCanvasMouseMove}
				onpointerup={handlePointerUp}
				onpointerleave={handlePointerUp}
			>
				<!-- Grid Lines -->
				<g class="pie-tool-graph__grid-lines" style="opacity: {gridOpacity}" aria-hidden="true">
					<!-- Minor Horizontal Lines -->
					{#each gridLines.minorHorizontal as yPos, index (index)}
						<line
							x1="0"
							y1={yPos}
							x2={viewBoxWidth}
							y2={yPos}
							class="pie-tool-graph__grid-line pie-tool-graph__grid-line--minor"
						/>
					{/each}
					<!-- Major Horizontal Lines -->
					{#each gridLines.majorHorizontal as yPos, index (index)}
						<line
							x1="0"
							y1={yPos}
							x2={viewBoxWidth}
							y2={yPos}
							class="pie-tool-graph__grid-line pie-tool-graph__grid-line--major"
						/>
					{/each}

					<!-- Minor Vertical Lines -->
					{#each gridLines.minorVertical as xPos, index (index)}
						<line
							x1={xPos}
							y1="0"
							x2={xPos}
							y2="100"
							class="pie-tool-graph__grid-line pie-tool-graph__grid-line--minor"
						/>
					{/each}
					<!-- Major Vertical Lines -->
					{#each gridLines.majorVertical as xPos, index (index)}
						<line
							x1={xPos}
							y1="0"
							x2={xPos}
							y2="100"
							class="pie-tool-graph__grid-line pie-tool-graph__grid-line--major"
						/>
					{/each}
				</g>

				<!-- Lines -->
				<g class="pie-tool-graph__lines">
					{#each lines as line (line.id)}
						{@const p1 = getPointById(line.p1Id)}
						{@const p2 = getPointById(line.p2Id)}
						{#if p1 && p2}
							<line
								x1={p1.x}
								y1={p1.y}
								x2={p2.x}
								y2={p2.y}
								class="pie-tool-graph__user-line"
							/>
						{/if}
					{/each}
				</g>

				<!-- Points -->
				<g class="pie-tool-graph__points">
					{#each points as point (point.id)}
						<circle
							cx={point.x}
							cy={point.y}
							r="2"
							class="pie-tool-graph__user-point"
							class:pie-tool-graph__user-point--highlight={isPointHighlighted(point.id)}
							data-id={point.id}
							role="button"
							tabindex="0"
							aria-label={interfaceI18n.t('tools.graph.pointA11y', { id: point.id })}
							onpointerdown={(e) => {
								e.stopPropagation();
								handlePointPointerDown(point.id, e);
							}}
							onkeydown={(e) => {
								if (e.key === 'Enter' || e.key === ' ') {
									e.preventDefault();
									activatePoint(point.id);
								}
							}}
						/>
					{/each}
				</g>

				<!-- Temporary line feedback -->
				{#if tempLineStartPointId && currentPointerPos}
					{@const startPoint = getPointById(tempLineStartPointId)}
					{#if startPoint}
						<line
							x1={startPoint.x}
							y1={startPoint.y}
							x2={currentPointerPos.x}
							y2={currentPointerPos.y}
							class="pie-tool-graph__temp-line"
						/>
					{/if}
				{/if}

				<!-- Keyboard cursor: where Enter or Space applies the tool -->
				<circle
					cx={keyboardCursor.x}
					cy={keyboardCursor.y}
					r="3"
					class="pie-tool-graph__keyboard-cursor"
				/>
			</svg>
		</div>
	</div>

{/if}

<style>
	.pie-tool-graph {
		position: relative;
		background: var(--pie-background, #fff);
		color: var(--pie-text, #111827);
		width: 100%;
		height: 100%;
		min-height: 0;
		overflow: hidden;
		display: flex;
		flex-direction: column;
	}

	/* Toolbar */
	/* The bar is a raised surface and the tool labels are its text, the pair every theme
	   certifies; the pressed tool inverts the page's own pair, the page colour on the ink. */
	.pie-tool-graph__toolbar {
		padding: 8px;
		background: var(--pie-surface, #ebecf1);
		display: flex;
		gap: 16px;
		align-items: center;
		flex-wrap: wrap;
	}

	.pie-tool-graph__tool-buttons {
		display: flex;
		gap: 4px;
		flex: 1;
	}

	.pie-tool-graph__tool-button {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		padding: 8px 12px;
		background: transparent;
		border: 2px solid transparent;
		border-radius: 4px;
		cursor: pointer;
		color: var(--pie-text, #222);
		font-size: 12px;
		transition: all 0.2s;
	}

	/* An outline, not a wash: a tint under the label drops it below 4.5:1 in some schemes. */
	.pie-tool-graph__tool-button:hover {
		border-color: var(--pie-text, #222);
	}

	/* Not --pie-white on --pie-primary: themes certify that pair at 3:1, for a glyph, and
	   this label is text. Under DaisyUI it is base-100 on primary, 3.9:1 in the demo's
	   `light`. --pie-text on --pie-background holds 4.5:1 in every theme. */
	.pie-tool-graph__tool-button.pie-tool-graph__tool-button--active {
		background: var(--pie-text, #222);
		color: var(--pie-background, #fff);
		border-color: var(--pie-text, #222);
	}

	.pie-tool-graph__tool-icon {
		width: 20px;
		height: 20px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.pie-tool-graph__tool-label {
		font-size: 11px;
		font-weight: 500;
	}

	.pie-tool-graph__transparency-control {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--pie-text, #222);
		font-size: 12px;
		padding-left: 8px;
	}

	.pie-tool-graph__transparency-control label {
		font-weight: 500;
	}

	.pie-tool-graph__transparency-control input[type='range'] {
		width: 100px;
		cursor: pointer;
		accent-color: var(--pie-primary, #3f51b5);
	}

	/* Canvas wrapper */
	.pie-tool-graph__canvas-wrapper {
		flex: 1;
		background: var(--pie-background, #fff);
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
	}

	.pie-tool-graph__canvas {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* Grid lines */
	.pie-tool-graph__grid-line {
		stroke: var(--pie-border-dark, #666);
		vector-effect: non-scaling-stroke;
	}

	.pie-tool-graph__grid-line--major {
		stroke: var(--pie-border-dark, #333);
		stroke-width: 0.75;
	}

	.pie-tool-graph__grid-line--minor {
		stroke: var(--pie-border-light, #ccc);
		stroke-width: 0.5;
	}

	/* User drawing styles */
	.pie-tool-graph__user-point {
		cursor: pointer;
		fill: var(--pie-primary, #3f51b5);
		stroke: var(--pie-primary-dark, #2c3e50);
		stroke-width: 0.5;
		vector-effect: non-scaling-stroke;
	}

	.pie-tool-graph__user-point.pie-tool-graph__user-point--highlight {
		fill: var(--pie-missing, #ffc107);
		stroke: var(--pie-missing-icon, #ff9800);
	}

	.pie-tool-graph__user-line {
		stroke: var(--pie-text, #333);
		stroke-linecap: round;
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
	}

	.pie-tool-graph__temp-line {
		pointer-events: none;
		stroke: var(--pie-correct, #4caf50);
		stroke-dasharray: 2, 2;
		stroke-width: 0.75;
		vector-effect: non-scaling-stroke;
	}

	.pie-tool-graph__keyboard-cursor {
		display: none;
		fill: none;
		pointer-events: none;
		stroke: var(--pie-button-focus-outline, var(--pie-primary, #3f51b5));
		stroke-width: 2;
		vector-effect: non-scaling-stroke;
	}

	.pie-tool-graph__canvas-wrapper:focus-visible .pie-tool-graph__keyboard-cursor {
		display: inline;
	}

</style>
