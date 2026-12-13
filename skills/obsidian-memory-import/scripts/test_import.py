import tempfile, unittest
from pathlib import Path
from import_note import run

class TestImport(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        self.d=dict(source="聊天 A",id="1",title="项目决定",date="2026-12-08",origin="样例",items=["保留旧版","保留旧版"])
    def test_preview(self):
        self.assertEqual(run(self.root,self.d)["added"],1)
        self.assertFalse(list(self.root.iterdir()))
    def test_repeat_and_extend(self):
        note=Path(run(self.root,self.d,True)["note"])
        note.write_text(note.read_text(encoding="utf8")+"人工内容",encoding="utf8")
        before=note.read_bytes()
        self.assertEqual(run(self.root,self.d,True)["added"],0)
        self.assertEqual(note.read_bytes(),before)
        self.d["title"]="改名"
        self.d["items"].append("增加预览")
        result=run(self.root,self.d,True)
        self.assertEqual(result["added"],1)
        self.assertFalse(result["index_added"])
        self.assertTrue(note.read_bytes().startswith(before))
        self.assertIn("增加预览",note.read_text(encoding="utf8"))
    def test_index_repair(self):
        run(self.root,self.d,True)
        idx=next(self.root.rglob("聊天记录索引.md"))
        idx.write_text("原索引",encoding="utf8")
        self.assertTrue(run(self.root,self.d,True)["index_added"])
        self.assertTrue(idx.read_text(encoding="utf8").startswith("原索引"))
    def test_sources(self):
        a=run(self.root,self.d,True)
        b=run(self.root,dict(self.d,source="聊天 B"),True)
        self.assertNotEqual(a["note"],b["note"])
    def test_reject(self):
        for patch in [dict(source="../escape"),dict(title="a|b"),dict(items=["密码：示例"]),dict(date="bad")]:
            with self.assertRaises(ValueError):
                run(self.root,dict(self.d,**patch),True)
        self.assertFalse(list(self.root.iterdir()))

if __name__=="__main__":
    unittest.main()

