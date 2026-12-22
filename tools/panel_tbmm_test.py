import unittest
from unittest.mock import Mock
from panel_tbmm import MARK, REVIEWED, proposal, status, sync


class Proposal(unittest.TestCase):
    def test_record(self):
        page = ("<tr><td><b>Esas Numarası</b></td><td>2 / 4177</td></tr>"
                "<tr><td>Son Durumu</td><td>KOM&#x130;SYONDA</td></tr>")
        self.assertEqual(status(page), "KOMİSYONDA")
        for bad in ["", page * 2, page.replace("4177", "4178"), page.replace("Son Durumu", "Durum")]:
            with self.assertRaises(ValueError):
                status(bad)

    def test_lifecycle(self):
        rows = []
        request = Mock(return_value=[rows])
        sync(REVIEWED, request)
        self.assertEqual(request.call_count, 1)
        value = "YENİ AŞAMA"
        sync(value, request)
        self.assertEqual(request.call_args.args, ("POST",))
        body = request.call_args.kwargs["body"]
        self.assertTrue(body.startswith(MARK))
        self.assertEqual(body.count("https://korayoner.dev/makaleler/"), 2)
        rows.append(dict(user={"login": "github-actions[bot]"}, body=body.replace("[ ]", "[x]"),
                         state="open", number=3))
        request.reset_mock()
        sync(value, request)
        self.assertEqual(request.call_count, 1)
        sync("BAŞKA AŞAMA", request)
        request.assert_called_with("PATCH", "/3", body=proposal("BAŞKA AŞAMA"))
        sync(REVIEWED, request)
        request.assert_called_with("PATCH", "/3", state="closed")
        rows[0]["state"] = "closed"
        sync(value, request)
        request.assert_called_with("PATCH", "/3", state="open")


if __name__ == "__main__":
    unittest.main()
