import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOT_NAMES, normalizePracticeDifficulty, practiceBotSkill } from '../client/trackdefs.js';

test('standard preserves existing five bot pace values', () => {
  assert.equal(BOT_NAMES.length, 5);
  assert.deepEqual(BOT_NAMES.map((_, index) => practiceBotSkill(index)), [22.5, 22.9, 24.3, 25.7, 21.5]);
});

test('rookie and expert pace are ordered for every opponent', () => {
  for (let index = 0; index < BOT_NAMES.length; index++) {
    assert.ok(practiceBotSkill(index, 'rookie') < practiceBotSkill(index, 'standard'));
    assert.ok(practiceBotSkill(index, 'standard') < practiceBotSkill(index, 'expert'));
  }
});

test('invalid persisted difficulty falls back to standard', () => {
  for (const value of [null, undefined, '', 'toString', '__proto__', 'impossible']) {
    assert.equal(normalizePracticeDifficulty(value), 'standard');
    assert.equal(practiceBotSkill(1, value), practiceBotSkill(1));
  }
});
