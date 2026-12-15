import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { match } from './match.mjs';

const skillsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const r1 = match('帮我把这次聊天归档导入 Obsidian 记忆库', skillsRoot, [skillsRoot]);
assert.equal(r1[0]?.name, 'obsidian-memory-import', 'should match obsidian-memory-import');

const r2 = match('帮我算算这个任务费不费 token', skillsRoot, [skillsRoot]);
assert.equal(r2[0]?.name, 'token-budget', 'should match token-budget');

const r2b = match('上下文太长了要不要压缩上下文还是新开会话续接', skillsRoot, [skillsRoot]);
assert.equal(r2b[0]?.name, 'token-budget', 'should match token-budget for handoff/compact');

const r2c = match('帮我看看现在要不要切换模型档位', skillsRoot, [skillsRoot]);
assert.equal(r2c[0]?.name, 'token-budget', 'should match token-budget for model switch');

const r3 = match('不要用 token-budget，算一下消耗', skillsRoot, [skillsRoot]);
assert.ok(!r3.some((x) => x.name === 'token-budget'), 'should respect explicit exclusion');

const r4 = match('有没有这个工具？', skillsRoot, [skillsRoot]);
assert.equal(r4.length, 0, 'availability question should return empty');

console.log('test_match.mjs: ALL PASSED');
