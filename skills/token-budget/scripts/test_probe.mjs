import assert from 'node:assert/strict';
import { classifyContext, probe } from './budget-probe.mjs';

assert.equal(classifyContext(0).level, 'unknown');
assert.equal(classifyContext(45000).level, 'green');
assert.equal(classifyContext(120000).level, 'yellow');
assert.equal(classifyContext(180000).level, 'red');

const out = probe();
assert.ok(out && typeof out === 'object', 'probe should return an object');
assert.ok('quotas' in out && 'contexts' in out, 'probe should contain quotas and contexts');
assert.ok('antigravity' in out.contexts && 'codex' in out.contexts && 'claudeCode' in out.contexts);
console.log('test_probe.mjs: ALL PASSED');
