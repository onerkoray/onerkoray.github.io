"use strict";

const bordroParametreleri = require("../../../bordro/parametreler.js");

const URL_YOLU = "/api/mevzuat/v1/parametreler/";
const YIL = 2026;
const KAYNAKLAR = {
  asgari: {
    kurum: "Çalışma ve Sosyal Güvenlik Bakanlığı",
    belge: "Asgari ücretin net hesabı ve işverene maliyeti, 2026",
    url: "https://csgb.gov.tr/tr/poco-pages/asgari-ucret/"
  },
  pek: {
    kurum: "Sosyal Güvenlik Kurumu",
    belge: "Prime Esas Kazanç Miktarları, özel sektör, 2026",
    url: "https://www.sgk.gov.tr/Content/Post/2e0c9e1a-2cfe-4456-af10-49d3de0c58ba/Prime-Esas-Kazanc-Miktarlari-2026-01-14-10-35-39"
  },
  tarife: {
    kurum: "Gelir İdaresi Başkanlığı",
    belge: "Gelir Vergisi Tarifesi 2026, ücret gelirleri",
    url: "https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=arsiv%2Fyardim-kaynaklar%2Fyararli-bilgiler%2Fgelir-vergisi-tarifeleri%2Fgelir-vergisi-tarifesi-2026.pdf"
  },
  kidem: {
    kurum: "Çalışma ve Sosyal Güvenlik Bakanlığı",
    belge: "Kıdem Tazminatı Tavan Miktarları, 1980–2026",
    url: "https://csgb.gov.tr/Media/ydelgoxf/kidem-tazminati-yillar-1980-2026.pdf"
  }
};

function donemler(takvim, tarih, alanlar) {
  return takvim.map((donem, sira) => {
    const sonrakiAy = takvim[sira + 1]?.ay ?? 13;
    return {
      gecerli_baslangic: `${YIL}-${String(donem.ay).padStart(2, "0")}-01`,
      gecerli_son: new Date(Date.UTC(YIL, sonrakiAy - 1, 0)).toISOString().slice(0, 10),
      ...alanlar(donem)
    };
  }).filter(donem => !tarih || (donem.gecerli_baslangic <= tarih && tarih <= donem.gecerli_son));
}

function parametreler(tarih) {
  const p = bordroParametreleri[YIL];
  return {
    surum: 1,
    yil: YIL,
    tarih,
    para_birimi: "TRY",
    kapsam: "Türkiye, takvim ayına göre özel sektör bordrosu ve kıdem tazminatı tavanı",
    parametre_guncellemesi: p.guncelleme,
    asgari_ucret: donemler(p.donemler, tarih, d => ({
      brut_aylik_tl: d.asgariBrut.toFixed(2),
      net_aylik_tl: d.asgariNet.toFixed(2),
      kaynak: KAYNAKLAR.asgari
    })),
    sgk_prime_esas_kazanc: donemler(p.donemler, tarih, d => ({
      aylik_alt_sinir_tl: d.asgariBrut.toFixed(2),
      aylik_ust_sinir_tl: d.sgkTavan.toFixed(2),
      kaynak: KAYNAKLAR.pek
    })),
    ucret_gelir_vergisi: {
      gecerli_baslangic: `${YIL}-01-01`,
      gecerli_son: `${YIL}-12-31`,
      dilimler: p.dilimler.map(([ust, oran]) => ({
        kumulatif_matrah_ust_tl: ust === null ? null : ust.toFixed(2),
        oran_yuzde: (oran * 100).toFixed(2)
      })),
      kaynak: KAYNAKLAR.tarife
    },
    kidem_tazminati_tavani: donemler(p.kidemTavanlari, tarih, d => ({
      yillik_tavan_tl: d.tutar.toFixed(2),
      kaynak: KAYNAKLAR.kidem
    }))
  };
}

function tarihGecerli(tarih) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih)) return false;
  const gun = new Date(`${tarih}T00:00:00Z`);
  return Number.isFinite(gun.getTime()) && gun.toISOString().slice(0, 10) === tarih;
}

module.exports = function mevzuat(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");

  const yanitla = (durum, veri) => {
    res.statusCode = durum;
    res.setHeader("Cache-Control", durum === 200 ? "public, max-age=60, s-maxage=300" : "no-store");
    res.end(req.method === "HEAD" ? undefined : JSON.stringify(veri));
  };

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return yanitla(405, { hata: "Bu uç nokta GET ve HEAD isteklerini kabul eder." });
  }

  const sorgu = new URL(req.url, "https://korayoner.dev").searchParams;
  if ([...sorgu.keys()].some(alan => alan !== "yil" && alan !== "tarih") ||
      sorgu.getAll("yil").length > 1 || sorgu.getAll("tarih").length > 1) {
    return yanitla(400, { hata: "Yalnız yil ve tarih alanları kullanılabilir. Her alan tek değer alır." });
  }

  const yil = sorgu.get("yil");
  const tarih = sorgu.get("tarih");
  if ((yil !== null && !/^\d{4}$/.test(yil)) || (tarih !== null && !tarihGecerli(tarih))) {
    return yanitla(400, { hata: "yil için YYYY, tarih için geçerli bir YYYY-AA-GG kullanın." });
  }
  if (yil && tarih && yil !== tarih.slice(0, 4)) {
    return yanitla(400, { hata: "Yıl ile tarih aynı takvim yılına ait olmalı." });
  }

  const istenenYil = yil ?? tarih?.slice(0, 4);
  if (!istenenYil) {
    return yanitla(200, {
      surum: 1,
      yillar: [YIL],
      ornekler: { yil: `${URL_YOLU}?yil=${YIL}`, tarih: `${URL_YOLU}?tarih=${YIL}-07-01` },
      tarih_araligi: "Başlangıç ve son gün geçerlilik aralığına dahildir.",
      gosterim: "Tutarlar ve yüzde oranları ondalık metindir. Açık uçlu vergi dilimi üst sınırı null olur."
    });
  }
  if (istenenYil !== String(YIL)) {
    return yanitla(404, { hata: "Bu yıl pilot kapsamına alınmadı.", yillar: [YIL] });
  }
  return yanitla(200, parametreler(tarih));
};
