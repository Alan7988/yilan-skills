"""Append reviewed memory items to a local Obsidian vault. Preview by default."""
import argparse, datetime, hashlib, json, os, re, stat, tempfile
from pathlib import Path

def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()

def check(ok, why):
    if not ok:
        raise ValueError(why)

def read(p):
    return p.read_bytes().decode("utf-8") if p.exists() else ""

def save(p, old, new):
    p.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=p.parent, delete=False) as f:
        tmp = Path(f.name)
        f.write(new.encode())
    try:
        if p.exists():
            tmp.chmod(stat.S_IMODE(p.stat().st_mode))
        check(read(p) == old, "目标刚被修改，请重新预览")
        os.replace(tmp, p)
    finally:
        tmp.unlink(missing_ok=True)

def run(vault, data, apply=False):
    root = Path(vault).resolve(strict=True)
    check(root.is_dir(), "目标必须是已有库目录")
    fields = ["source","id","title","date","origin"]
    check(isinstance(data,dict) and isinstance(data.get("items"),list) and data["items"],"缺少条目")
    vals = [data.get(k) for k in fields] + data["items"]
    for v in vals:
        check(isinstance(v,str) and v.strip() and v.isprintable() and "<!--" not in v,"字段应为非空单行文本")
        check(not re.search(r"(?i)sk-[\w-]{12,}|gh[pousr]_\w{15,}|bearer\s+\S+|-----BEGIN .*PRIVATE KEY|(?:api[_ -]?key|password|token|cookie|密码|验证码|密钥)\s*[:=：]\s*\S+",v),"疑似敏感内容，先脱敏")
    src, ident, title, date, origin = [x.strip() for x in vals[:5]]
    datetime.date.fromisoformat(date)
    for name in (src,title):
        check(len(name)<=90 and not re.search(r'[\\/:*?"<>|#\[\]\^]',name) and not name.startswith(".") and not name.endswith(".") and not re.fullmatch(r"(?i)(con|prn|aux|nul|com\d|lpt\d)(\..*)?",name),"来源或标题含不适合文件名的字符")
    key = digest(src.casefold()+"\n"+ident)
    marker = "<!-- memory-source "+key+" -->"
    base = root/"共享资料"/"聊天记录"
    index = base/"聊天记录索引.md"
    def safe(p):
        check(p.resolve().is_relative_to(root),"路径越出目标库")
        return p
    safe(index)
    found = [p for p in base.rglob("*.md") if marker in read(safe(p))]
    check(len(found)<=1,"多份笔记使用同一标识，请人工合并")
    note = safe(found[0] if found else base/src/"记忆摘要"/(title+" ("+key[:10]+").md"))
    check(note!=index and (found or not note.exists()),"目标冲突，请先检查")
    old, idx = read(note),read(index)
    body = old or "# "+title+"\n\n"+marker+"\n"
    added = []
    for item in dict.fromkeys(v.strip() for v in data["items"]):
        tag = "<!-- memory-item "+digest(item)+" -->"
        if tag not in body:
            added.append("- "+item+" "+tag)
    if added:
        body += "\n## "+date+"\n\n来源："+src+" · "+origin+"\n\n"+"\n".join(added)+"\n"
    path = note.relative_to(root).with_suffix("").as_posix()
    check(not re.search(r'[#|\[\]\^]',path),"笔记路径无法安全生成双链")
    linked = re.search(r"\[\["+re.escape(path)+r"(?:\]\]|[|#])",idx)
    updated = idx if linked else (idx or "# 聊天记录索引\n")+"\n- [["+path+"|"+title+"]]\n"
    if apply:
        if body!=old:
            save(note,old,body)
        if updated!=idx:
            save(index,idx,updated)
        check(read(note)==body and read(index)==updated,"回读不一致")
    return dict(mode="apply" if apply else "preview",note=str(note),added=len(added),index_added=not bool(linked),action="create" if not old else "append" if added else "unchanged")

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--vault",required=True)
    p.add_argument("--input",type=Path,required=True)
    p.add_argument("--apply",action="store_true")
    a=p.parse_args()
    try:
        print(json.dumps(run(a.vault,json.loads(a.input.read_text(encoding="utf-8-sig")),a.apply),ensure_ascii=False))
    except (ValueError,OSError) as e:
        p.exit(1,str(e)+"\n")

