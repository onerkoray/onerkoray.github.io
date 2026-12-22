import unittest
from pathlib import Path
import tempfile
from copy import deepcopy
from unittest.mock import patch
import json
import panel_watch as w


class ChangeTests(unittest.TestCase):
    def setUp(self):
        self.ledger=json.loads(w.LEDGER.read_text(encoding="utf8"))[:2]
        self.docs={}
        for k,keys in dict(wage=["gross","net"],cap=["cap"],tax=["tax"],severance=["severance"]).items():
            v={"from":"2027-01-01","to":"2027-06-30",**{x:900 for x in keys}}
            if k=="cap":
                v.update(floor=900,cap=8100)
            self.docs[k]={"rows":[v],"url":self.ledger[-1]["sources"][k]}

    def status(self):
        return w.assess(self.ledger,self.docs,"2027-01-01")

    def test_partial_editorial(self):
        for available in (set(), {"tax"}, {"cap"}, {"severance"}, {"cap", "tax"}):
            with self.subTest(available=available):
                docs = deepcopy(self.docs)
                old = self.ledger[-1]
                for k in w.EDITORIAL.keys() - available:
                    docs[k]["rows"] = [dict(old)]
                state, messages, new = w.assess(self.ledger, docs, "2026-12-22")
                self.assertEqual(state, "waiting")
                self.assertIsNone(new)
                notes = w.editorial(self.ledger, docs)
                self.assertEqual(notes, w.editorial(self.ledger, docs))
                text = "\n".join(notes)
                for k, (_, article, panels) in w.EDITORIAL.items():
                    self.assertEqual(text.count("/makaleler/"+article+"/"), int(k in available))
                    if k in available:
                        self.assertIn(docs[k]["url"], text)
                        for panel in panels:
                            self.assertIn("/"+panel+"/", text)
                with patch.object(w, "scan", return_value=(state, messages, new, docs)), \
                     patch("sys.argv", ["watch", "--apply", "unapproved"]), \
                     patch.dict(w.os.environ, {}, clear=True), patch("builtins.print"), \
                     patch.object(w.Path, "write_text") as write:
                    self.assertRaises(ValueError, w.main)
                    write.assert_not_called()

    def test_editorial_guard(self):
        self.assertEqual("\n".join(w.editorial(self.ledger, self.docs)).count("/makaleler/"), 3)
        self.docs["cap"]["rows"][0]["floor"] -= 1
        self.docs["tax"]["rows"] *= 2
        text = "\n".join(w.editorial(self.ledger, self.docs))
        self.assertNotIn("sgk-prim-tavani", text)
        self.assertNotIn("vergi-dilimleri", text)
        self.assertIn("kidem-tazminati-tavani", text)

    def test_issue_report(self):
        self.docs["severance"]["rows"] = [dict(self.ledger[-1])]
        with tempfile.TemporaryDirectory() as folder:
            env = {"RUNNER_TEMP":folder, "GITHUB_OUTPUT":folder+"/out",
                   "GITHUB_STEP_SUMMARY":folder+"/summary"}
            with patch.dict(w.os.environ, env, clear=True), patch("sys.argv", ["watch"]), \
                 patch.object(w, "scan", return_value=(*self.status(), self.docs)), patch("builtins.print"):
                report = Path(folder)/"panel-status.md"
                w.main()
                first = report.read_text(encoding="utf8")
                w.main()
                self.assertEqual(first, report.read_text(encoding="utf8"))
                self.assertEqual(first.count("/makaleler/"), 2)
                self.assertNotIn("Önerilen dönem", first)
                self.assertNotIn("~~~", first)

    def test_scope(self):
        self.assertEqual(self.status()[0],"ready")
        new=self.status()[2]
        self.assertEqual(new["to"],"2027-06-30")
        changed=deepcopy(new)
        changed["net"]-=1
        self.assertNotEqual(w.digest([self.ledger,new]),w.digest([self.ledger,changed]))
        self.docs["tax"]["rows"][0]["from"]="2027-02-01"
        self.docs["tax"]["rows"].append({"from":"2026-01-01","to":"2026-12-31","tax":self.ledger[-1]["tax"]})
        self.assertEqual(self.status()[0],"waiting")

    def test_half_year_cutoff(self):
        self.docs["severance"]["rows"][0]["to"]="2027-03-31"
        self.assertEqual(self.status()[2]["to"],"2027-03-31")
        self.assertEqual(w.tomorrow("2027-03-31"),"2027-04-01")
        self.docs["severance"]["rows"][0]["from"]="2027-07-01"
        self.assertNotEqual(self.status()[0],"ready")

    def test_conflict(self):
        self.docs["tax"]["rows"].append({"from":"2026-01-01","to":"2026-12-31","tax":3})
        self.assertEqual(self.status()[0],"conflict")

    def test_overlap_and_gross(self):
        self.docs["cap"]["rows"][0]["floor"]=880
        self.assertRaises(ValueError,self.status)
        self.docs["cap"]["rows"]*=2
        self.assertRaises(ValueError,self.status)

    def test_schema(self):
        self.assertRaises(ValueError,w.safe,"https://www.sgk.gov.tr.example.org/")
        self.assertRaises(ValueError,w.cap,"b) Kamu sektöründe: Aylık kazanç üst sınırı : 5.000,00 TL")
        self.assertRaises(ValueError,w.tax,"Gelir Vergisi Tarifesi 2025",2026)
        self.assertRaises(ValueError,w.wage,"NET ASGARİ ÜCRET 15.000,00")
        self.assertRaises(ValueError,w.period,"01/01/2026","30/12/2026")
        self.assertEqual(w.money("12.345,67"),1234567)

    def test_reviewed_append(self):
        proposal=self.status()
        key=w.digest([self.ledger,proposal[2]])
        with tempfile.TemporaryDirectory() as folder, patch.object(w,"LEDGER",Path(folder)/"copy.json"), \
             patch.object(w,"scan",return_value=(*proposal,self.docs)), patch("builtins.print"), \
             patch("sys.argv",["watch","--apply",key]), patch.dict(w.os.environ,{},clear=True):
            w.LEDGER.write_text(json.dumps(self.ledger))
            w.main()
            self.assertEqual(json.loads(w.LEDGER.read_text()),self.ledger+[proposal[2]])
            before=w.LEDGER.read_bytes()
            self.assertRaises(ValueError,w.main)
            self.assertEqual(before,w.LEDGER.read_bytes())

    def test_approval(self):
        with patch.object(w,"scan",return_value=(*self.status(),self.docs)), \
             patch("sys.argv",["watch","--apply","wrong"]), patch.dict(w.os.environ,{},clear=True), \
             patch("builtins.print"),patch.object(w.Path,"write_text") as write:
            self.assertRaises(ValueError,w.main)
            write.assert_not_called()


if __name__=="__main__":
    unittest.main()
