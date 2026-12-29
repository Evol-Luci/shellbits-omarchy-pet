/**
 * Zero-Electron no-op platform adapter for headless daemon and standalone TUI execution.
 */
export const HeadlessAdapter = {
    resizeAndMove(_width, _height, _x, _y) { },
    enableFocus() { },
    disableFocus() { },
    setBlurEnabled(_enabled) { },
    setResizable(_resizable) { },
    setDraggable(_draggable) { },
    isResizable() {
        return false;
    },
    isFocused() {
        return false;
    },
    getActiveWindowPosition(callback) {
        callback(null);
    },
    getMonitors() {
        return [];
    },
    cleanupPort(_port) { },
};
