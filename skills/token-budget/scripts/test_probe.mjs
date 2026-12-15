import assert from 'node:assert/strict';
import { classifyContext, probe } from './budget-probe.mjs';
import { runHandoff } from './auto-handoff.mjs';

assert.equal(classifyContext(0).level, 'unknown');
assert.equal(classifyContext(45000).level, 'green');
assert.equal(classifyContext(120000).level, 'yellow');
assert.equal(classifyContext(180000).level, 'red');

const out = probe();
assert.ok(out && typeof out === 'object', 'probe should return an object');
assert.ok('quotas' in out && 'contexts' in out, 'probe should contain quotas and contexts');
assert.ok('antigravity' in out.contexts && 'codex' in out.contexts && 'claudeCode' in out.contexts);

const dry = await runHandoff({ title: '测试续接', model: 'flash', prompt: '## 续接卡\n- 下一步：继续测试', tags: ['handoff'], dryRun: true });
assert.ok(dry.mode.endsWith('-dry-run'), 'dry-run should not send real request');

await assert.rejects(
  () => runHandoff({ title: 'bad', model: 'flash', prompt: 'key is sk-1234567890abcdef', tags: ['handoff'], dryRun: true }),
  /脱敏/,
  'should reject secrets'
);

console.log('test_probe.mjs: ALL PASSED');
