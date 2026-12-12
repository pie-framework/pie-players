export {
	buildAuthoringAllowList,
	createDefaultItemMarkupSanitizer,
	sanitizeItemMarkup,
	type ItemMarkupSanitizer,
	type SanitizeItemMarkupOptions,
} from "./sanitize-item-markup.js";
export {
	parseAllowedStyleOrigins,
	validateExternalStyleUrl,
	type StyleUrlValidationError,
	type StyleUrlValidationOk,
	type StyleUrlValidationOptions,
	type StyleUrlValidationResult,
} from "./validate-style-url.js";
export { sanitizeSvgIcon } from "./sanitize-svg-icon.js";
export {
	escapeMarkupAttribute,
	escapeMarkupText,
} from "./escape-markup.js";
export {
	installTrustedTypesDefaultPolicy,
	type TrustedTypesDefaultPolicyOptions,
} from "./trusted-types-policy.js";
export { sanitizeStyleAttribute } from "./sanitize-style-attribute.js";
export {
	isOverwideImageWrapMutation,
	wrapOverwideImages,
	wrapOverwideImagesInElement,
} from "./wrap-overwide-images.js";
export {
	isOverwideTableWrapMutation,
	wrapOverwideTables,
	wrapOverwideTablesInElement,
} from "./wrap-overwide-tables.js";
