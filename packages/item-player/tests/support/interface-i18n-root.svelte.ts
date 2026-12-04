import type { I18nProvider } from "@pie-players/pie-players-shared/i18n";
import {
	type InterfaceI18n,
	useInterfaceI18n,
} from "@pie-players/pie-players-shared/ui/interface-i18n";

export interface InterfaceI18nProps {
	i18n?: I18nProvider | null;
	locale?: string;
}

/**
 * `useInterfaceI18n` owns `$effect`s, so it needs a root outside a component.
 * `props` is state, so a test changes it as a host changes the element's
 * properties.
 */
export function mountInterfaceI18n(
	host: Parameters<typeof useInterfaceI18n>[0],
	source: string,
	initial: InterfaceI18nProps = {},
): {
	interfaceI18n: InterfaceI18n;
	props: InterfaceI18nProps;
	dispose: () => void;
} {
	const props = $state<InterfaceI18nProps>({ ...initial });
	let interfaceI18n: InterfaceI18n | undefined;
	const dispose = $effect.root(() => {
		interfaceI18n = useInterfaceI18n(host, source, () => props);
	});
	return { interfaceI18n: interfaceI18n!, props, dispose };
}
