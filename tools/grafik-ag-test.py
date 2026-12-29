"""Grafik kaynaklarını ağ bağlantısı olmadan sına."""
import io
import zipfile
import runpy
import unittest
from http.client import IncompleteRead
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError, URLError

grafik = runpy.run_path(str(Path(__file__).with_name("grafik-verisi.py")))
URL = "https://example.invalid/data"


class YavasYanit(io.BytesIO):
    def read(self):
        raise TimeoutError()


@patch("time.sleep")
@patch("urllib.request.urlopen")
class GrafikAgTest(unittest.TestCase):
    def test_okuma_zaman_asimi(self, ac, bekle):
        ilk = YavasYanit()
        ac.side_effect = [ilk, io.BytesIO(b"ok")]
        self.assertEqual(grafik["al"](URL), b"ok")
        self.assertTrue(ilk.closed)
        bekle.assert_called_once_with(2)
        self.assertEqual(ac.call_args_list[0], ac.call_args_list[1])

    def test_wdi_csv(self, ac, bekle):
        veri = io.BytesIO()
        with zipfile.ZipFile(veri, "w") as z:
            z.writestr("API_FP.CPI.TOTL.ZG_DS2_en_csv_v2_1.csv", """Data Source,World Development Indicators,

Last Updated Date,2024-12-01,

Country Name,Country Code,Indicator Name,Indicator Code,1999,2022,2023,
Turkey,TUR,Inflation,FP.CPI.TOTL.ZG,50,,12.3456,
""")
        with patch.dict(grafik["wb_cek"].__globals__, ULKELER=[("TUR", "Türkiye")]):
            for eski in [{}, {"dunya":{"TUR":{"2022":1}}}, {"kaynaklar":{"dunyaGuncelleme":"2025-01-01"}}]:
                ac.side_effect = [YavasYanit() for _ in range(3)] + [io.BytesIO(veri.getvalue())]
                if eski:
                    with self.assertRaises(ValueError):
                        grafik["wb_cek"](eski)
                else:
                    self.assertEqual(grafik["wb_cek"](), ({"TUR":{"2023":12.35}}, "2024-12-01"))
                self.assertIn("downloadformat=csv", ac.call_args.args[0].full_url)

    def test_wdi_iki_yol_da_kapali(self, ac, bekle):
        ac.side_effect = TimeoutError()
        with self.assertRaises(TimeoutError):
            grafik["wb_cek"]()
        self.assertEqual(ac.call_count, 6)

    def test_wdi_hiz_siniri(self, ac, bekle):
        ac.side_effect = HTTPError(URL, 429, "", {"Retry-After":"120"}, None)
        with self.assertRaises(HTTPError):
            grafik["wb_cek"]()
        self.assertEqual(ac.call_count, 1)

    def test_sinir(self, ac, bekle):
        ac.side_effect = [URLError(TimeoutError()), IncompleteRead(b"x"), TimeoutError()]
        with self.assertRaises(TimeoutError):
            grafik["al"](URL)
        self.assertEqual(ac.call_count, 3)
        self.assertEqual([c.args[0] for c in bekle.call_args_list], [2, 4])

    def test_sunucu_bekleme_suresi(self, ac, bekle):
        ac.side_effect = [HTTPError(URL, 503, "", {"Retry-After": "7"}, None), io.BytesIO(b"ok")]
        self.assertEqual(grafik["al"](URL), b"ok")
        bekle.assert_called_once_with(7)

    def test_kalici_hata(self, ac, bekle):
        ac.side_effect = HTTPError(URL, 404, "", {}, None)
        with self.assertRaises(HTTPError):
            grafik["al"](URL)
        self.assertEqual(ac.call_count, 1)
        bekle.assert_not_called()


    def test_bis_toplu_dosya(self, ac, bekle):
        import zipfile
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            z.writestr("test.csv", """STRUCTURE,STRUCTURE_ID,ACTION,FREQ,REF_AREA,TIME_PERIOD,OBS_VALUE,OBS_CONF,OBS_STATUS
dataflow,BIS:WS_CBPOL(1.0): Rates,I,M,TR,2026-01,37,F,A
dataflow,BIS:WS_CBPOL(1.0): Rates,I,M,TR,2026-02,30,C,A
""")
        ac.side_effect = [HTTPError(URL, 503, "", {}, None) for _ in range(3)] + [io.BytesIO(buf.getvalue())]
        with patch.dict(grafik["bis_seri"].__globals__, BIS_ALANLAR=[("TR", "Türkiye")]):
            self.assertEqual(grafik["bis_seri"]("WS_CBPOL", ""), {"TR": {"2026-01": 37}})
        self.assertEqual(ac.call_args.args[0].host, "data.bis.org")


if __name__ == "__main__":
    unittest.main()
