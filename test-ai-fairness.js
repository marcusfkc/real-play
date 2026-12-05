'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { test } = require('node:test');
const { advance, botChoice, processAction, roles, rooms } = require('./syndicate');

function withSeed(t, seed, run) {
  let state = seed >>> 0;
  const mock = t.mock.method(crypto, 'randomInt', max => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 0x100000000) * max);
  });
  try { return run(); }
  finally { mock.mock.restore(); }
}

function room() {
  const { state: { code }, token } = processAction('create', { size: 2, mode: 'quick' });
  processAction('fill', { code, token });
  processAction('start', { code, token });
  const base = rooms.get(code);
  rooms.delete(code);
  return base;
}

function variant(base, role, round, alternate = false) {
  const r = structuredClone(base);
  const [human, bot] = r.players;
  Object.assign(r, { round, phase: 'choose', deadline: Date.now() + 60000, event: 'normal', choices: {} });
  Object.assign(bot, {
    role, score: 900000, hand: ['shield', 'ambush', 'power'], mission: 'trade',
    used: false, power: 3, history: [{ opponent: human.id, otherAction: 'C' }],
  });
  Object.assign(human, {
    score: 1000000, trust: 50,
    hand: alternate ? ['double', 'tax'] : ['shield', 'insurance'],
    mission: alternate ? 'betray' : 'peace',
    options: alternate ? ['betray', 'cards', 'trust'] : ['peace', 'trade', 'power'],
  });
  return { r, human, bot };
}

test('AI turn is independent of hidden opponent cards and missions', t => {
  const base = room();
  for (let role = 0; role < roles.length; role++) {
    for (const round of [2, 5]) {
      for (let i = 1; i <= 32; i++) {
        const seed = i * 2654435761;
        const submitted = alternate => {
          const { r, bot } = variant(base, role, round, alternate);
          withSeed(t, seed, () => advance(r));
          assert.equal(r.phase, 'choose', 'human has not chosen yet');
          assert.ok(r.choices[bot.id], 'AI submitted through the normal turn loop');
          return r.choices[bot.id];
        };
        assert.deepEqual(submitted(false), submitted(true), `role ${role}, round ${round}, seed ${i}`);
      }
    }
  }
});

function assertNoHiddenReads(decide) {
  const { r, human, bot } = variant(room(), 0, 2);
  const forbidden = new Set(['hand', 'mission', 'options']);
  r.players[0] = new Proxy(human, {
    get(target, key, receiver) {
      if (forbidden.has(key)) throw new Error(`Hidden opponent field read: ${key}`);
      return Reflect.get(target, key, receiver);
    },
  });
  r.choices[human.id] = new Proxy({ action: 'D' }, {
    get(_target, key) { throw new Error(`Hidden opponent choice read: ${String(key)}`); },
  });
  return decide(r, bot);
}

test('AI decision does not directly inspect unrevealed opponent inputs', t => {
  const decision = withSeed(t, 123, () => assertNoHiddenReads(botChoice));
  assert.ok(['C', 'D'].includes(decision.action));
  // Deliberately peek even without changing the output: the guard must reject the read itself.
  assert.throws(() => assertNoHiddenReads(r => { void r.players[0].hand; }), /Hidden opponent field read: hand/);
  assert.throws(() => assertNoHiddenReads(r => { void r.players[0].mission; }), /Hidden opponent field read: mission/);
  assert.throws(() => assertNoHiddenReads(r => { void r.choices[r.players[0].id].action; }), /Hidden opponent choice read: action/);
});

test('control: a visible change in opponent trust can affect AI choice', t => {
  const base = room();
  let changed = false;
  for (let i = 1; i <= 32; i++) {
    const choose = trust => {
      const { r, human, bot } = variant(base, 0, 2);
      human.trust = trust;
      return withSeed(t, i * 2654435761, () => botChoice(r, bot)).action;
    };
    if (choose(10) !== choose(90)) changed = true;
  }
  assert.ok(changed, 'seeded decisions respond to an allowed input');
});
