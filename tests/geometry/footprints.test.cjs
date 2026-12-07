// SPDX-License-Identifier: MIT
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const root = path.resolve(__dirname, '../..');
const base = path.join(root, 'src/pinnpad/static/js');
const context = vm.createContext({localStorage: {getItem: () => null}});
const scripts = ['ui/util.js','geometry/ipc.js','state.js','geometry/families.js',
    'geometry/connectors.js','geometry/padshapes.js','geometry/footprint.js','symbols/symbol.js'];
for (const file of scripts) {
    vm.runInContext(fs.readFileSync(path.join(base, file), 'utf8'), context, {filename: file});
}
const cases = {two: 'R', gull2: 'box', gull4: 'box', nolead: 'box', bga: 'box', header: 'box', testpad: 'TP', dip: 'box', crystal: 'XTAL'};
const results = {};
for (const [family, symbol] of Object.entries(cases)) {
    const values = JSON.stringify({fam: family, symbol});
    const result = vm.runInContext(`
        (() => {
            const input = ${values};
            input.vals = Object.values(FAMS[input.fam].presets)[0] || FAMS[input.fam].blank;
            input.dens = 'B';
            input.part = {pkg: '', name: 'TEST', desc: ''};
            input.pins = [];
            input.style = 'res';
            input.naming = 'ipc';
            input.silkMode = 'body';
            return JSON.stringify(buildFootprint(input));
        })()
    `, context);
    results[family] = JSON.parse(result);
}
const fixture = path.join(root, 'tests/fixtures/footprints.json');
// Captured before the refactor from the original Studio generator.
const expected = JSON.parse(fs.readFileSync(fixture, 'utf8'));
for (const [family, footprint] of Object.entries(results)) {
    test(family + ' footprint preserves generated geometry', () => {
        assert.ok(footprint.pads.length);
        assert.deepEqual(footprint, expected[family]);
    });
}
