/* A chart engine for the tests: records what u2-chart hands over (engine="../tests/probe-engine"). */
export async function render(container, data, config) {
    const call = { container, data, config, destroyed: false };
    (globalThis.u2ChartProbe ??= []).push(call);
    container.append(Object.assign(document.createElement('div'), { className: 'probe' }));
    return { destroy() { call.destroyed = true; } };
}
