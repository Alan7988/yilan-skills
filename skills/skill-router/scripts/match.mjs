import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultRules = {
  'obsidian-memory-import': /归档.{0,6}(聊天|对话)|导入.{0,6}(记忆库|obsidian)|合并.{0,6}记忆/i,
  'token-budget': /(估|预估|算).{0,6}(token|额度|消耗)|费不费.{0,4}(token|额度)|还能干多久|省额度|省token|选.{0,4}模型|切换.{0,4}(模型|推理|档位)|换哪个模型|额度不足.{0,6}续接|压缩上下文|compact|新开.{0,4}(会话|对话)|续接|交接卡/i,
  'design-taste-frontend': /(网页|着陆页|官网|landing|前端界面).{0,8}(设计|审美|太像ai|模板感|精修|重做)/i,
  'frontend-design': /(前端|网页|页面|ui).{0,8}(视觉|配色|排版|美化)/i,
  openfilm: /film\.html|window\.film|网页视频|网页形式.{0,6}视频|动态图形|mg动画|动态解说片/i,
  'video-use': /剪辑|剪掉|粗剪|加字幕|上字幕|视频调色|剪成|去掉停顿/,
  'video-shotcraft': /网页演示视频|网站宣传片|网页.{0,6}产品视频/,
  'remotion-best-practices': /remotion/i,
  'brand-launch-video-star': /品牌宣传片|新品发布短片|产品广告|品牌短片/,
  'vibe-knowledge-film': /无旁白.{0,8}(知识|科普)|知识大赏/,
  pixel2motion: /(logo|标志|商标).{0,10}(动画|动起来|矢量|svg|片头)/i,
  'gsap-core': /gsap(?!.{0,12}(时间线|编排|串联|掉帧|性能|卡顿|插件|scrolltrigger|工具))/i,
  'gsap-timeline': /gsap.{0,12}(时间线|编排|串联)/i,
  'gsap-plugins': /gsap.{0,12}(插件|scrolltrigger|flip|draggable)/i,
  'gsap-performance': /gsap.{0,12}(掉帧|性能|卡顿)/i,
  'gsap-utils': /gsap.{0,12}(工具|utils|selector)/i,
  'fisheye-motion': /鱼眼/,
  papercraft: /纸艺|立体书/,
  'light-spotlight-render': /聚光灯.{0,8}(文字|标题)/,
  'perspective-illusion': /透视错觉/,
  'ponytail-audit': /全仓审计|审计.{0,8}(代码库|仓库)/,
  'ponytail-review': /代码评审|审查.{0,5}(改动|差异)/,
  tdd: /先写测试|测试驱动/,
  'lark-doc': /飞书文档/,
  'lark-drive': /飞书云盘/,
  'lark-wiki': /飞书知识库/,
};

function loadCustomRules() {
  const customFile = path.join(path.dirname(fileURLToPath(import.meta.url)), 'custom-rules.json');
  try {
    const raw = JSON.parse(fs.readFileSync(customFile, 'utf8'));
    const out = {};
    for (const [k, pattern] of Object.entries(raw || {})) {
      if (typeof pattern === 'string' && pattern.trim()) {
        out[k] = new RegExp(pattern, 'i');
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function match(task, cwd = process.cwd(), extraRoots = []) {
  const q = String(task || '').toLowerCase().trim();
  const found = new Map();
  if (!q || /^(有没有|有吗)|有吗[？?]?$/.test(q)) return [];

  const rules = { ...defaultRules, ...loadCustomRules() };
  const roots = [...extraRoots];

  for (let d = cwd; ; d = path.dirname(d)) {
    roots.push(path.join(d, '.agents', 'skills'), path.join(d, '.claude', 'skills'));
    if (fs.existsSync(path.join(d, '.git')) || path.dirname(d) === d) break;
  }

  const skillHome = fileURLToPath(new URL('../../', import.meta.url));
  roots.push(
    skillHome,
    path.join(path.dirname(skillHome), 'skills-cold'),
    path.join(os.homedir(), '.codex', 'skills'),
    path.join(os.homedir(), '.codex', 'skills-cold'),
    path.join(os.homedir(), '.claude', 'skills'),
    path.join(os.homedir(), '.gemini', 'antigravity', 'skills')
  );

  const seenDirs = new Set();
  for (const dir of roots) {
    let realDir;
    try { realDir = fs.realpathSync(dir); } catch { continue; }
    if (seenDirs.has(realDir)) continue;
    seenDirs.add(realDir);

    let entries;
    try { entries = fs.readdirSync(dir); } catch { continue; }
    for (const entry of entries) {
      const file = path.join(dir, entry, 'SKILL.md');
      let fd, head;
      try {
        fd = fs.openSync(file, 'r');
        const b = Buffer.alloc(4096);
        head = b.toString('utf8', 0, fs.readSync(fd, b));
      } catch { continue; } finally { if (fd !== undefined) fs.closeSync(fd); }

      const name = head.match(/^name:\s*["']?([a-z0-9-]+)/mi)?.[1];
      if (!name || name === 'skill-router' || found.has(name) || !/^---/.test(head.trimStart())) continue;

      let score = 0;
      if (new RegExp('(?<![a-z0-9-])' + name + '(?![a-z0-9-])', 'i').test(q)) score = 10;
      if (rules[name]?.test(q)) score += 6;

      const desc = head.split(/^description:/m)[1]?.split(/\n(?=\S)/)[0] || '';
      const words = new Set(q.match(/[a-z]{4,}|[\u4e00-\u9fff]{3,}/g) || []);
      if ([...words].filter(w => desc.toLowerCase().includes(w)).length >= 2) score += 2;

      if (q.includes('remotion') && name === 'openfilm' && !q.includes('openfilm') && !q.includes('film.html')) score = 0;
      if (new RegExp('(不用|不要用|排除|别用|不使用)\\s*' + name, 'i').test(q)) score = 0;

      found.set(name, { name, score, file });
    }
  }

  return [...found.values()].filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 4);
}

const isMain = (() => {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
})();

if (isMain) {
  console.log(JSON.stringify(match(process.argv.slice(2).join(' '))));
}
