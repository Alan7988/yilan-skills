import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SECRET_RE = /(?:sk-[\w-]{12,}|gh[pousr]_\w{15,}|-----BEGIN [A-Z ]*PRIVATE KEY)/i;

function parseArgs(argv) {
  const out = { title: '续接会话', model: 'flash', prompt: '', promptFile: '', outFile: '', dryRun: false, tags: ['handoff'] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--title') out.title = argv[++i] || out.title;
    else if (a === '--model') out.model = argv[++i] || out.model;
    else if (a === '--prompt') out.prompt = argv[++i] || '';
    else if (a === '--prompt-file') out.promptFile = argv[++i] || '';
    else if (a === '--out-file') out.outFile = argv[++i] || '';
    else if (a === '--tag') out.tags.push(argv[++i]);
    else if (a === '--dry-run') out.dryRun = true;
  }
  out.tags = [...new Set(out.tags.filter(Boolean))];
  return out;
}

function copyClipboard(text) {
  try {
    if (process.platform === 'win32') {
      const r = spawnSync('powershell', ['-NoProfile', '-Command', '$input | Set-Clipboard'], { input: text, encoding: 'utf8' });
      return r.status === 0;
    }
    if (process.platform === 'darwin') {
      const r = spawnSync('pbcopy', [], { input: text, encoding: 'utf8' });
      return r.status === 0;
    }
    const r = spawnSync('xclip', ['-selection', 'clipboard'], { input: text, encoding: 'utf8' });
    return r.status === 0;
  } catch {
    return false;
  }
}

export async function runHandoff(opts) {
  const text = (opts.promptFile ? fs.readFileSync(opts.promptFile, 'utf8') : opts.prompt || '').trim();
  if (!text) throw new Error('缺少交接内容（请传 --prompt 或 --prompt-file）');
  if (SECRET_RE.test(text)) throw new Error('检测到疑似密钥/私钥，请先脱敏再续接');

  const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
  const projectId = process.env.ANTIGRAVITY_PROJECT_ID || '';

  if (lsAddr && csrf) {
    const body = {
      title: opts.title,
      model: opts.model,
      tags: opts.tags,
      prompt: [{ text }],
    };
    if (projectId) body.projectId = projectId;
    if (opts.dryRun) {
      return { mode: 'antigravity-dry-run', endpoint: `http://${lsAddr}/product.v1.ConversationService/CreateConversation`, body };
    }
    const res = await fetch(`http://${lsAddr}/product.v1.ConversationService/CreateConversation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'x-antigravity-csrf-token': csrf,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`CreateConversation HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }
    const data = await res.json();
    const conv = data?.conversation || {};
    const id = conv.id || '';
    return {
      mode: 'antigravity',
      conversationId: id,
      link: id ? `conversation://${id}` : '',
      title: opts.title,
      model: opts.model,
      projectId,
    };
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const targetFile = opts.outFile || path.join(os.tmpdir(), `ai-handoff-${stamp}.md`);
  if (opts.dryRun) {
    return { mode: 'clipboard-dry-run', file: targetFile, length: text.length };
  }
  fs.mkdirSync(path.dirname(targetFile), { recursive: true });
  fs.writeFileSync(targetFile, text + '\n', 'utf8');
  const copied = copyClipboard(text);
  return {
    mode: 'clipboard',
    file: targetFile,
    copiedToClipboard: copied,
    title: opts.title,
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
  runHandoff(parseArgs(process.argv.slice(2)))
    .then((r) => console.log(JSON.stringify(r, null, 2)))
    .catch((err) => {
      console.error(err.message || String(err));
      process.exit(1);
    });
}
