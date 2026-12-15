// Browser-half smoke test: loads client.js with a stubbed module loader + React.
import test from 'node:test';
import assert from 'node:assert/strict';

const loaded = [];
globalThis.window = { __ModuleLoader__: { load(definition) { loaded.push(definition); } } };
await import('../client.js');

test('client half: factory, dictionaries and slot registrations', () => {
  assert.equal(loaded.length, 1);
  const definition = loaded[0];
  assert.equal(definition.id, '@local/dsh-ru-ai-gateways');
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

  assert.equal(dictionaries.ns, 'ru-ai-gateways');
  assert.deepEqual(Object.keys(dictionaries.value).sort(), ['en', 'ru']);
  assert.deepEqual(Object.keys(dictionaries.value.ru).sort(), Object.keys(dictionaries.value.en).sort());
  assert.equal(dictionaries.value.ru.menuLabel, 'ИИ-шлюзы');
  assert.equal(dictionaries.value.en.menuLabel, 'AI gateways');
  assert.deepEqual(registrations.map((r) => r.spec.name), ['settings.section.icon', 'settings.section', 'sidebar.panellist', 'main']);
  assert.equal(registrations[0].spec.id, 'plusvibe');
  assert.equal(registrations[1].spec.id, 'plusvibe');
  assert.equal(registrations[2].spec.id, 'ru-ai-gateways');
  assert.equal(registrations[3].spec.id, 'ru-ai-gateways');
  assert.equal(registrations[0].spec.order, 45);
  assert.equal(registrations[1].spec.order, 45);
  assert.equal(registrations[2].spec.order, 50);
  assert.equal(registrations[3].spec.order, 50);
  const icon = registrations[0].component();
  assert.equal(icon[0], 'svg');
  const panel = registrations[1].component({ t: (key) => key });
  assert.equal(typeof panel, 'object');
  const sidebar = registrations[2].component({ t: (key) => key });
  assert.equal(typeof sidebar[0], 'function');
  assert.equal(sidebar[1].size, 16);
  assert.equal(sidebar[1].children, undefined);
  const main = registrations[3].component({ t: (key) => key });
  assert.equal(typeof panel, 'object');
  assert.equal(typeof main[0], 'function');
  const mainRoot = main[0]({ t: (key) => key });
  assert.equal(mainRoot[0], 'div');
  assert.equal(mainRoot[1].style.height, '100%');
  assert.equal(mainRoot[1].style.overflowY, 'auto');
});
