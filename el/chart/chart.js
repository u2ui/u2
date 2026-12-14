// Dependencies: u2/tools/promiseElementById.js

export default class U2Chart extends HTMLElement {
    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
        this.shadowRoot.innerHTML =
            `<style>
            .chart-container {
                width: 100%;
                display:block;
                &:not([height]) { aspect-ratio: 2; }
            }
            :host([type="pie"]) .chart-container:not([height]) { aspect-ratio: 1; }
            canvas { width: 100%; height: 100%; }
            svg { display:block; }
            </style>
            <div class="chart-container"></div>`;
        this.container = this.shadowRoot.querySelector('.chart-container');
    }
    connectedCallback() {
        this._requestBuild();
    }

    static observedAttributes = ['for', 'type', 'flip-axis', 'axis-labels', 'grid', 'engine', 'renderer'];
    attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue) return;
        if (name === 'for') {
            this._forPromise = import('../../u2/tools/promiseElementById.js')
                .then(({ promiseElementById }) => promiseElementById(this.getAttribute('for')));
        }
        this._requestBuild(); // every change in attributes should trigger a rebuild
    }

    async _extractData() {
        const target = this.hasAttribute('for') ? await this._forPromise : this.querySelector(':scope > table, :scope > dl');
        if (target) {
            if (target.tagName === 'TABLE') return extractTableData(target);
            if (target.tagName === 'DL') return extractDLData(target);
        }
    }
    _requestBuild() {
        if (this._buildRequested) return;
        this._buildRequested = true;
        requestAnimationFrame(() => {
            this._buildRequested = false;
            this._build();
        });
    }
    async _build() {
        const build = this._builds = (this._builds || 0) + 1; // a newer build makes this one stale
        this.engineInstance?.destroy();
        this.engineInstance = null;

        this.container.innerHTML = ''; // Clear container

        const extracted = await this._extractData();
        if (build !== this._builds) return;
        if (!extracted?.data?.length) { console.error('No data found'); return; }
        let { rows, cols, data } = extracted;

        const type = this.getAttribute('type') || 'line';
        const engine = this.getAttribute('engine') || 'chart.js';
        const renderer = this.getAttribute('renderer');

        const options = {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { ticks: {}, grid: {}, border: {}, beginAtZero: true },
                x: { ticks: {}, grid: {}, border: {} }
            }
        };

        const { hue, saturation, lightness } = getHSLofElement(this);

        function getColor(i) {
            return `hsl(${hue + i * 30}, ${saturation}, ${lightness})`;
        }

        if (this.hasAttribute('flip-axis')) {
            [rows, cols] = [cols, rows];
            data = data[0].map((_, i) => data.map(row => row[i]));
        }

        if (this.getAttribute('axis-labels') === 'false') {
            options.scales.x.ticks.display = false;
            options.scales.y.ticks.display = false;
        }
        if (this.getAttribute('grid') === 'false') {
            options.scales.x.grid.display = false;
            options.scales.y.grid.display = false;
            options.scales.x.border.display = false;
            options.scales.y.border.display = false;
        }
        if (type === 'pie' || type === 'doughnut') options.scales = undefined;

        try {
            const engineModule = await import(`./engines/${engine}.js`);
            const instance = await engineModule.render(this.container, { rows, cols, data }, {
                type,
                options,
                getColor,
                renderer
            });
            if (build !== this._builds || !this.isConnected) { instance?.destroy(); return; } // an older build must not win
            this.engineInstance = instance;
        } catch (e) {
            console.error(`Failed to load engine ${engine}`, e);
        }
    }
    disconnectedCallback() {
        this.engineInstance?.destroy();
        this.engineInstance = null;
    }
}



function extractTableData(table) {
    const trs = [...table.querySelectorAll('tbody tr')];
    let headTr = table.querySelector('thead tr');

    if (!headTr) {
        const firstRowCells = table.querySelectorAll('tbody tr:nth-child(1) th');
        const secondRowCells = table.querySelectorAll('tbody tr:nth-child(2) th');
        if (firstRowCells.length !== secondRowCells.length) {
            headTr = table.querySelector('tbody tr');
            trs.shift();
        }
    }

    const hasRowHeaders = trs[0]?.firstElementChild?.tagName === 'TH';

    const rowHeaders = [];
    let colHeaders = [];

    const data = trs.map(row => {
        const cells = [...row.children];
        rowHeaders.push(hasRowHeaders ? cells.shift().textContent.trim() : 'Row ' + (rowHeaders.length + 1));
        return cells.map(cell => parseFloat(cell.textContent));
    });

    if (headTr) {
        colHeaders = [...headTr.children].map(cell => cell.textContent.trim());
        if (hasRowHeaders) colHeaders.shift();
    } else {
        colHeaders = Array.from({ length: data[0]?.length ?? 0 }, (_, i) => 'Col ' + (i + 1));
    }

    return { cols: colHeaders, rows: rowHeaders, data };
}


function extractDLData(dl) {
    const rows = [...dl.querySelectorAll('dt')].map(dt => dt.textContent.trim());
    const data = [...dl.querySelectorAll('dd')].map(dd => [parseFloat(dd.textContent)]);
    return { cols: [''], rows, data };
}


function getHSLofElement(el) {
    const style = getComputedStyle(el);
    const hue = parseFloat(style.getPropertyValue('--hsl-h') || 200);
    const saturation = style.getPropertyValue('--hsl-s') || '50%';
    const lightness = style.getPropertyValue('--hsl-l') || '50%';
    return { hue, saturation, lightness };
}

