import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function safeJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

export function classifyContext(tokens) {
  if (!Number.isFinite(tokens) || tokens <= 0) {
    return { level: 'unknown', advice: '未读到实时上下文，按任务体量直接估算' };
  }
  if (tokens >= 150000) {
    return {
      level: 'red',
      advice: '上下文已超 15 万 tok：若后续还有多轮重活，避免 /compact，改为输出 ≤15 行短交接卡并新开会话',
    };
  }
  if (tokens >= 100000) {
    return {
      level: 'yellow',
      advice: '上下文 10~15 万 tok：同任务收尾可原地做完；若切换子任务或新阶段，建议短交接开新会话',
    };
  }
  return { level: 'green', advice: '上下文较轻（<10 万 tok），继续在当前会话执行即可' };
}

function readOptionalQuotas() {
  const file = process.env.TOKEN_BUDGET_QUOTA_FILE;
  if (!file || !fs.existsSync(file)) return null;
  const raw = safeJson(file);
  if (!raw?.quotas) return null;
  const out = {};
  for (const [k, v] of Object.entries(raw.quotas)) {
    out[k] = {
      remainingPct: v?.remaining_pct ?? null,
      low: Boolean(v?.low),
      lines: Array.isArray(v?.lines) ? v.lines : [],
    };
  }
  return { syncedAt: raw.synced_at || '', quotas: out };
}

function readTail(file, maxBytes) {
  const st = fs.statSync(file);
  const len = Math.min(st.size, maxBytes);
  const buf = Buffer.alloc(len);
  const fd = fs.openSync(file, 'r');
  try {
    fs.readSync(fd, buf, 0, len, st.size - len);
  } finally {
    fs.closeSync(fd);
  }
  return buf.toString('utf8').trim().split('\n');
}

function findNewestFile(rootDir, matchFn, maxDepth = 4) {
  let latest = null;
  const walk = (dir, depth = 0) => {
    if (depth > maxDepth) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full, depth + 1);
      else if (matchFn(e.name, full)) {
        try {
          const st = fs.statSync(full);
          if (!latest || st.mtimeMs > latest.mtimeMs) latest = { file: full, mtimeMs: st.mtimeMs, size: st.size };
        } catch {}
      }
    }
  };
  walk(rootDir);
  return latest;
}

function readLatestAntigravityContext() {
  try {
    const root = path.join(os.homedir(), '.gemini', 'antigravity', 'brain');
    const latest = findNewestFile(root, (name) => name === 'transcript.jsonl', 3);
    if (!latest) return null;
    const lines = readTail(latest.file, 65536);
    for (let i = lines.length - 1; i >= 0; i--) {
      if (!lines[i].includes('PLANNER_RESPONSE')) continue;
      try {
        const o = JSON.parse(lines[i]);
        const tokens = (Number(o.input_tokens) || 0) + (Number(o.cache_read_tokens) || 0) + (Number(o.output_tokens) || 0);
        if (tokens > 0) {
          return {
            client: 'antigravity',
            model: o.model || '',
            contextTokens: tokens,
            handoff: classifyContext(tokens),
          };
        }
      } catch {}
    }
  } catch {}
  return null;
}

function readLatestCodexContext() {
  try {
    const base = process.env.CODEX_HOME
      ? path.join(process.env.CODEX_HOME, 'sessions')
      : path.join(os.homedir(), '.codex', 'sessions');
    const latest = findNewestFile(base, (name) => /^rollout-.*\.jsonl$/.test(name), 4);
    if (!latest) return null;
    const lines = readTail(latest.file, 131072);
    let model = '';
    let tokens = 0;
    for (let i = lines.length - 1; i >= 0; i--) {
      if (!model && lines[i].includes('"model"')) {
        try {
          const o = JSON.parse(lines[i]);
          model = o?.payload?.model || o?.model || '';
        } catch {}
      }
      if (!tokens && lines[i].includes('token_count')) {
        try {
          const o = JSON.parse(lines[i]);
          const lu = o?.payload?.info?.last_token_usage;
          const t = Number(lu?.total_tokens) || ((Number(lu?.input_tokens) || 0) + (Number(lu?.output_tokens) || 0));
          if (t > 0) tokens = t;
        } catch {}
      }
      if (model && tokens) break;
    }
    if (tokens > 0) {
      return {
        client: 'codex',
        model,
        contextTokens: tokens,
        handoff: classifyContext(tokens),
      };
    }
  } catch {}
  return null;
}

function readLatestClaudeContext() {
  try {
    const base = path.join(os.homedir(), '.claude', 'projects');
    const latest = findNewestFile(base, (name) => name.endsWith('.jsonl'), 3);
    if (!latest) return null;
    const lines = readTail(latest.file, 131072);
    for (let i = lines.length - 1; i >= 0; i--) {
      if (!lines[i].includes('usage')) continue;
      try {
        const o = JSON.parse(lines[i]);
        const u = o?.message?.usage || o?.usage;
        const tokens = (Number(u?.input_tokens) || 0) + (Number(u?.cache_read_input_tokens) || 0) + (Number(u?.output_tokens) || 0);
        if (tokens > 0) {
          return {
            client: 'claude-code',
            model: o?.message?.model || o?.model || '',
            contextTokens: tokens,
            handoff: classifyContext(tokens),
          };
        }
      } catch {}
    }
  } catch {}
  return null;
}

export function probe() {
  return {
    quotas: readOptionalQuotas(),
    contexts: {
      antigravity: readLatestAntigravityContext(),
      codex: readLatestCodexContext(),
      claudeCode: readLatestClaudeContext(),
    },
  };
}

const isMain = (() => {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isMain) {
  console.log(JSON.stringify(probe(), null, 2));
}
