import unittest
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

    def test_approval(self):
        with patch.object(w,"scan",return_value=(*self.status(),self.docs)), \
             patch("sys.argv",["watch","--apply","wrong"]), patch.dict(w.os.environ,{},clear=True), \
             patch("builtins.print"),patch.object(w.Path,"write_text") as write:
            self.assertRaises(ValueError,w.main)
            write.assert_not_called()


if __name__=="__main__":
    unittest.main()
