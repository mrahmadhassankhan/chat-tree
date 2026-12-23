import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ChatTree } from '../index.js';

function sample() {
  const t = new ChatTree({ system: 'Be brief.' });
  const u1 = t.user('Capital of France?'), a1 = t.assistant('Paris.');
  const u2 = t.user('And Germany?'), a2 = t.assistant('Berlin.');
  return { t, u1, a1, u2, a2 };
}
test('messages follow the current branch and include the system prompt', () => {
  const { t } = sample();
  assert.deepEqual(t.messages().map(m => m.role), ['system', 'user', 'assistant', 'user', 'assistant']);
  assert.equal(t.messages(undefined, { withSystem: false }).length, 4);
});
test('edit creates a sibling and keeps the old branch', () => {
  const { t, u2, a2 } = sample();
  const e = t.edit(u2, 'And Italy?'); t.assistant('Rome.');
  assert.deepEqual(t.siblings(e), [u2, e]); assert.deepEqual(t.position(e), { index: 1, total: 2 });
  assert.equal(t.messages().at(-2).content, 'And Italy?');
  assert.equal(t.messages(a2).at(-1).content, 'Berlin.'); // old branch still reachable
  assert.equal(t.leaves().length, 2);
});
test('regenerate adds another answer under the same question', () => {
  const { t, u2, a2 } = sample();
  const p = t.regenerate(a2); assert.equal(p, u2); const a3 = t.assistant('Berlin, the capital.');
  assert.deepEqual(t.children(u2), [a2, a3]); assert.equal(t.head, a3);
});
test('compare finds the fork point', () => {
  const { t, a1, a2 } = sample(); const e = t.edit(a2, 'Berlin!'); 
  const c = t.compare(a2, e); assert.equal(c.commonId, t.get(a2) && t.nodes.get(a2).parent); assert.deepEqual(c.onlyA, [a2]); assert.deepEqual(c.onlyB, [e]);
  assert.equal(t.compare(a1, a1).onlyA.length, 0);
});
test('remove deletes a subtree and moves the head', () => {
  const { t, u2, a1 } = sample(); const n = t.remove(u2);
  assert.equal(n, 2); assert.equal(t.head, a1); assert.equal(t.size, 2); assert.deepEqual(t.children(a1), []);
});
test('keepOnly prunes the other branches', () => {
  const { t, u2 } = sample(); const e = t.edit(u2, 'Other'); t.assistant('x'); t.keepOnly();
  assert.equal(t.leaves().length, 1); assert.ok(!t.nodes.has(u2)); assert.deepEqual(t.messages().map(m => m.content), ['Be brief.', 'Capital of France?', 'Paris.', 'Other', 'x']);
  assert.ok(t.nodes.has(e));
});
test('JSON round trip and from(messages)', () => {
  const { t } = sample(); t.edit(t.roots()[0], 'Different start');
  const t2 = ChatTree.fromJSON(JSON.parse(JSON.stringify(t)));
  assert.deepEqual(t2.messages(), t.messages()); assert.equal(t2.add({ role: 'user', content: 'x' }) > '', true);
  const f = ChatTree.from([{ role: 'system', content: 'S' }, { role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }]);
  assert.equal(f.system, 'S'); assert.equal(f.messages().length, 3);
});
test('render draws the branches and marks the head', () => {
  const { t, u2 } = sample(); t.edit(u2, 'And Italy?'); const r = t.render();
  assert.match(r, /├─ user: And Germany\?/); assert.match(r, /└─ user: And Italy\?  \*/);
});
test('errors are clear', () => {
  const t = new ChatTree();
  assert.throws(() => t.add('hello'), /message object/); assert.throws(() => t.checkout('zzz'), /Unknown message/);
  assert.throws(() => t.add({ role: 'user', content: 'x' }, 'nope'), /Unknown parent/);
});
