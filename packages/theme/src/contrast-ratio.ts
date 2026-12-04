/**
 * The `contrast-ratio` entry: WCAG relative luminance and contrast ratio, for
 * code outside the theme that checks a colour pair it has resolved to sRGB.
 *
 * Side-effect-free, unlike the package root, which registers `<pie-theme>`.
 * Resolving a CSS colour to sRGB is the caller's job; in a browser,
 * `createCanvasColorMeasure` from the root does it.
 */

export { contrastRatio, relativeLuminance, type Srgb } from "./contrast.js";
