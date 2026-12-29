let selectedAdapter = null;
const isElectron = typeof process !== 'undefined' && process.versions && process.versions.electron;
const isRenderer = isElectron && process.type === 'renderer';
/**
 * Lazy-loads the correct platform adapter based on the environment.
 * We avoid top-level await to ensure module loading is synchronous and safe across processes.
 */
async function getAdapter() {
    if (selectedAdapter)
        return selectedAdapter;
    if (!isElectron) {
        const { HeadlessAdapter } = await import('./headless/index.js');
        selectedAdapter = HeadlessAdapter;
    }
    else if (isRenderer) {
        const api = window.electronAPI;
        selectedAdapter = {
            async resizeAndMove(w, h, x, y) { api?.resizeAndMove(w, h, x, y); },
            enableFocus: () => { api?.enableFocus(); },
            disableFocus: () => { },
            setBlurEnabled: () => { },
            setResizable: (r) => { api?.setResizable(r); },
            setDraggable: () => { }, // no-op in renderer adapter — handled directly via IPC in renderer.ts
            isResizable: () => true,
            isFocused: () => true,
            async getActiveWindowPosition(cb) {
                if (api?.getActiveWindowPosition) {
                    const pos = await api.getActiveWindowPosition();
                    cb(pos);
                }
                else {
                    cb(null);
                }
            },
            async getMonitors() {
                if (api?.getMonitors) {
                    return await api.getMonitors();
                }
                return [];
            },
            cleanupPort: () => { },
        };
    }
    else {
        // Dynamic import inside the function to avoid top-level await and Renderer loading issues
        const { ElectronAdapter } = await import('./electron/index.js');
        selectedAdapter = ElectronAdapter;
    }
    return selectedAdapter;
}
// Proxied adapter to keep the synchronous interface where possible, 
// though some methods return Promises already in the interface.
export const platform = {
    resizeAndMove: async (w, h, x, y) => (await getAdapter()).resizeAndMove(w, h, x, y),
    enableFocus: async () => (await getAdapter()).enableFocus(),
    disableFocus: async () => (await getAdapter()).disableFocus(),
    setBlurEnabled: async (e) => (await getAdapter()).setBlurEnabled(e),
    setResizable: async (r) => (await getAdapter()).setResizable(r),
    setDraggable: async (d) => (await getAdapter()).setDraggable(d),
    isResizable: () => true, // Synchronous fallback
    isFocused: () => true, // Synchronous fallback
    getActiveWindowPosition: async (cb) => (await getAdapter()).getActiveWindowPosition(cb),
    getMonitors: async () => (await getAdapter()).getMonitors(),
    cleanupPort: async (p) => (await getAdapter()).cleanupPort(p),
};
