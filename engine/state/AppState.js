import React from "../vendor/react.js";
import { initialState as defaultFullState, } from "./AppStateStore.js";
export const AppStateContext = React.createContext({
    state: defaultFullState,
    setState: () => { }
});
let globalSetAppState = null;
export const setExternalAppState = (updater) => {
    if (globalSetAppState) {
        globalSetAppState(updater);
    }
};
export const AppStateProvider = ({ children, initialState }) => {
    const merged = React.useMemo(() => ({ ...defaultFullState, ...initialState }), [initialState]);
    const [state, setState] = React.useState(merged);
    React.useEffect(() => {
        globalSetAppState = setState;
        return () => {
            if (globalSetAppState === setState)
                globalSetAppState = null;
        };
    }, [setState]);
    return (React.createElement(AppStateContext.Provider, { value: { state, setState } }, children));
};
export function useAppState(selector) {
    const context = React.useContext(AppStateContext);
    const state = context.state;
    return selector ? selector(state) : state;
}
export const useSetAppState = () => {
    const context = React.useContext(AppStateContext);
    return context.setState;
};
