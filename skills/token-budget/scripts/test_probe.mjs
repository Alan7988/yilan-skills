import assert from 'node:assert/strict';
import { probe } from './budget-probe.mjs';

const out = probe();
assert.ok(out && typeof out === 'object', 'probe should return an object');
assert.ok('quotas' in out && 'contexts' in out, 'probe should contain quotas and contexts');
assert.ok('antigravity' in out.contexts && 'codex' in out.contexts && 'claudeCode' in out.contexts);
console.log('test_probe.mjs: ALL PASSED');
