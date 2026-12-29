// Gachon Dynamics UI palette constants
// Centralized colors for easy theming and performance (no runtime calculations)
export const PALETTE = {
    // Core text / background shades
    PRIMARY: '#f5f5f5', // Paper White
    SECONDARY: '#c0c0c0', // Light Gray
    // Accent colors used throughout UI
    ACCENT_GREEN: '#00ff00', // Benny Green
    ACCENT_AMBER: '#ffbf00', // Amber
    // Status colors
    SUCCESS: '#00ff00', // reuse green for success
    WARNING: '#ffbf00', // amber for warnings
    ERROR: '#ff5555', // bright red for errors
    // Personality fallback
    DEFAULT_BORDER: '#00ffff', // cyan fallback
};
export const ACCENT_COLOR_OPTIONS = [
    { label: 'Gachon Cyan', value: 'cyan' },
    { label: 'Terminal Green', value: 'green' },
    { label: 'Amber', value: 'yellow' },
    { label: 'Neon Magenta', value: 'magenta' },
    { label: 'Alert Red', value: 'red' },
    { label: 'Ghost White', value: 'white' },
    { label: 'System Blue', value: 'blue' },
];
/**
 * Theme Color — returns the user's chosen mono accent when uiColorMode is 'mono',
 * or the passed color unchanged in full mode.
 * Reads config inline so it's always current without prop-drilling.
 */
let _configGetter = null;
export function setThemeConfigGetter(fn) { _configGetter = fn; }
export function tc(color) {
    if (!_configGetter)
        return color;
    try {
        const cfg = _configGetter();
        if (cfg?.uiColorMode === 'mono')
            return cfg.monoAccentColor || 'cyan';
    }
    catch { /* ignore */ }
    return color;
}
