// Browser-half smoke test: loads client.js with a stubbed module loader + React.
import test from 'node:test';
import assert from 'node:assert/strict';

const loaded = [];
globalThis.window = { __ModuleLoader__: { load(definition) { loaded.push(definition); } } };
await import('../client.js');

test('client half: factory, dictionaries and slot registrations', () => {
  assert.equal(loaded.length, 1);
  const definition = loaded[0];
  assert.equal(definition.id, '@local/dsh-plusvibeapi');
  const react = {
    createElement: (...args) => args,
    useState: (value) => [value, () => {}],
    useEffect: () => {},
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
    useRef: (value) => ({ current: value }),
  };
  const exported = definition.factory((name) => {
    assert.equal(name, 'react');
    return react;
  });
  assert.deepEqual(exported.inject, ['slots', 'locale']);
  assert.equal(typeof exported.apply, 'function');

  let dictionaries;
  const registrations = [];
  const ctx = {
    effect(fn) { fn(); },
    locale: { register(ns, value) { dictionaries = { ns, value }; return () => {}; }, bind: () => (key) => key },
    slots: { inject(name, fn) { assert.ok(name); fn(); }, register(spec, component) { registrations.push({ spec, component }); return () => {}; } },
  };
  exported.apply(ctx);

  assert.equal(dictionaries.ns, 'plusvibe');
  assert.deepEqual(Object.keys(dictionaries.value).sort(), ['en', 'ru']);
  assert.deepEqual(Object.keys(dictionaries.value.ru).sort(), Object.keys(dictionaries.value.en).sort());
  assert.deepEqual(registrations.map((r) => r.spec.name), ['settings.section.icon', 'settings.section']);
  for (const { spec } of registrations) {
    assert.equal(spec.id, 'plusvibe');
    assert.equal(spec.order, 45);
  }
  const icon = registrations[0].component();
  assert.equal(icon[0], 'svg');
  const panel = registrations[1].component({ t: (key) => key });
  assert.equal(typeof panel, 'object');
});
