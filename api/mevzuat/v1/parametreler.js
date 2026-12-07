"use strict";

const bordroParametreleri = require("../../../bordro/parametreler.js");

const URL_YOLU = "/api/mevzuat/v1/parametreler/";
const ORNEK_YIL = 2026;
const KIDEM_KAYNAGI = {
  kurum: "Çalışma ve Sosyal Güvenlik Bakanlığı",
  belge: "Kıdem Tazminatı Tavan Miktarları, 1980–2026",
  url: "https://csgb.gov.tr/Media/ydelgoxf/kidem-tazminati-yillar-1980-2026.pdf"
};
const KAYNAKLAR = {
  2022: {
    asgari: {
      kurum: "Çalışma ve Sosyal Güvenlik Bakanlığı",
      belge: "Yıllar itibarıyla brüt ve net asgari ücret, 2022",
      url: "https://www.csgb.gov.tr/media/35787/yillar-itibariyle-net-brut-asgari-ucretler.pdf#page=1"
    },
    pek: {
      kurum: "Sosyal Güvenlik Kurumu",
      belge: "7 Ocak 2022 tarihli 2022/1 sayılı Genelge, özel sektör (belge kopyası)",
      url: "https://www.alomaliye.com/wp-content/uploads/2022/01/sgk-genelgesi-2022-1.pdf#page=1"
    },
    pekDonemleri: {
      7: {
        kurum: "Sosyal Güvenlik Kurumu",
        belge: "6 Temmuz 2022 tarihli 2022/13 sayılı Genelge, özel sektör (belge kopyası)",
        url: "https://gulbenkmusavirlik.com/Files/File/2022-13.pdf#page=1"
      }
    },
    tarife: {
      kurum: "Gelir İdaresi Başkanlığı",
      belge: "Gelir Vergisi Tarifesi 2022, ücret gelirleri",
      url: "https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=arsiv%2Fyardim-kaynaklar%2Fyararli-bilgiler%2Fgelir-vergisi-tarifeleri%2Fgelir-vergisi-tarifesi-2022.pdf"
    }
  },
  2023: {
    asgari: {
      kurum: "Çalışma ve Sosyal Güvenlik Bakanlığı",
      belge: "Yıllar itibarıyla brüt ve net asgari ücret, 2023",
      url: "https://www.csgb.gov.tr/media/91722/yillar-itibariyle-net-brut-asgari-ucretler.pdf#page=1"
    },
    pek: {
      kurum: "Sosyal Güvenlik Kurumu",
      belge: "5 Ocak 2023 tarihli 2023/3 sayılı Genelge, özel sektör (belge kopyası)",
      url: "https://assets.ey.com/content/dam/ey-sites/ey-com/tr_tr/pdf/sosyal-guvenlikte-gundem/sirkuler/2023/ey-sirkuler-03-ek.pdf#page=1"
    },
    pekDonemleri: {
      7: {
        kurum: "Sosyal Güvenlik Kurumu",
        belge: "11 Temmuz 2023 tarihli 2023/22 sayılı Genelge, özel sektör (belge kopyası)",
        url: "https://www.pwc.com.tr/tr/sosyal-guvenlik-hizmetleri/2023-22-sayili-genelge.pdf#page=1"
      }
    },
    tarife: {
      kurum: "Gelir İdaresi Başkanlığı",
      belge: "Gelir Vergisi Tarifesi 2023, ücret gelirleri",
      url: "https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=arsiv%2Fyardim-kaynaklar%2Fyararli-bilgiler%2Fgelir-vergisi-tarifeleri%2Fgelir-vergisi-tarifesi-2023.pdf"
    }
  },
  2024: {
    asgari: {
      kurum: "Çalışma ve Sosyal Güvenlik Bakanlığı",
      belge: "Asgari ücretin net hesabı ve işverene maliyeti, 2024",
      url: "https://www.csgb.gov.tr/Media/pbqphfb4/2024-asgari-%C3%BCcret.pdf"
    },
    pek: {
      kurum: "Sosyal Güvenlik Kurumu",
      belge: "8 Ocak 2024 tarihli 2024/2 sayılı Genelge, özel sektör (belge kopyası)",
      url: "https://assets.ey.com/content/dam/ey-sites/ey-com/tr_tr/pdf/sosyal-guvenlikte-gundem/sirkuler/2024/ey-sgk-05-ek.pdf#page=1"
    },
    tarife: {
      kurum: "Gelir İdaresi Başkanlığı",
      belge: "Gelir Vergisi Tarifesi 2024, ücret gelirleri",
      url: "https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=arsiv%2Fyardim-kaynaklar%2Fyararli-bilgiler%2Fgelir-vergisi-tarifeleri%2Fgelir-vergisi-tarifesi-2024.pdf"
    },
    kisaVadeli: {
      kurum: "Resmî Gazete",
      belge: "7524 sayılı Kanun, madde 28 ve 61",
      url: "https://cdn.tbmm.gov.tr/KKBSPublicFile/D28/Y2/KanunMetni/885b55a7-4db6-48c3-88b8-5c1653298048.htm"
    }
  },
  2025: {
    asgari: {
      kurum: "Çalışma ve Sosyal Güvenlik Bakanlığı",
      belge: "Asgari ücretin net hesabı ve işverene maliyeti, 2025",
      url: "https://www.csgb.gov.tr/Media/aynk2xhm/2025-asgari-%C3%BCcret.pdf"
    },
    pek: {
      kurum: "Sosyal Güvenlik Kurumu",
      belge: "10 Ocak 2025 tarihli 2025/2 sayılı Genelge, özel sektör (belge kopyası)",
      url: "https://www.alomaliye.com/wp-content/uploads/2025/01/sgk-genelgesi-2025-2.pdf#page=1"
    },
    tarife: {
      kurum: "Gelir İdaresi Başkanlığı",
      belge: "Ücret Geliri Rehberi, 2025 yılı vergi tarifesi",
      url: "https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=arsiv%2Ffileadmin%2Fbeyannamerehberi%2F2026%2F2026_Ucret_Geliri.pdf#page=48"
    }
  },
  2026: {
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
    }
  }
};
const YILLAR = Object.keys(KAYNAKLAR).map(Number);

function donemler(yil, takvim, tarih, alanlar) {
  return takvim.map((donem, sira) => {
    const sonrakiAy = takvim[sira + 1]?.ay ?? 13;
    return {
      gecerli_baslangic: `${yil}-${String(donem.ay).padStart(2, "0")}-01`,
      gecerli_son: new Date(Date.UTC(yil, sonrakiAy - 1, 0)).toISOString().slice(0, 10),
      ...alanlar(donem)
    };
  }).filter(donem => !tarih || (donem.gecerli_baslangic <= tarih && tarih <= donem.gecerli_son));
}

function parametreler(yil, tarih) {
  const p = bordroParametreleri[yil];
  const kaynaklar = KAYNAKLAR[yil];
  const veri = {
    surum: 1,
    yil,
    tarih,
    para_birimi: "TRY",
    kapsam: "Türkiye, takvim ayına göre özel sektör bordrosu ve kıdem tazminatı tavanı",
    parametre_guncellemesi: p.guncelleme,
    asgari_ucret: donemler(yil, p.donemler, tarih, d => ({
      brut_aylik_tl: d.asgariBrut.toFixed(2),
      net_aylik_tl: d.asgariNet.toFixed(2),
      kaynak: kaynaklar.asgari
    })),
    sgk_prime_esas_kazanc: donemler(yil, p.donemler, tarih, d => ({
      aylik_alt_sinir_tl: d.asgariBrut.toFixed(2),
      aylik_ust_sinir_tl: d.sgkTavan.toFixed(2),
      kaynak: kaynaklar.pekDonemleri?.[d.ay] ?? kaynaklar.pek
    })),
    ucret_gelir_vergisi: {
      gecerli_baslangic: `${yil}-01-01`,
      gecerli_son: `${yil}-12-31`,
      dilimler: p.dilimler.map(([ust, oran]) => ({
        kumulatif_matrah_ust_tl: ust === null ? null : ust.toFixed(2),
        oran_yuzde: (oran * 100).toFixed(2)
      })),
      kaynak: kaynaklar.tarife
    },
    kidem_tazminati_tavani: donemler(yil, p.kidemTavanlari, tarih, d => ({
      yillik_tavan_tl: d.tutar.toFixed(2),
      kaynak: KIDEM_KAYNAGI
    }))
  };
  if (kaynaklar.kisaVadeli) {
    const primTakvimi = [
      { ay: 1, kisaVadeli: p.oranlar.kisaVadeli },
      ...p.oranDegisimleri.filter(d => d.kisaVadeli !== undefined)
    ];
    veri.kisa_vadeli_sigorta_primi = donemler(yil, primTakvimi, tarih, d => ({
      oran_yuzde: (d.kisaVadeli * 100).toFixed(2),
      kaynak: kaynaklar.kisaVadeli
    }));
  }
  return veri;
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
  if (istenenYil === undefined) {
    return yanitla(200, {
      surum: 1,
      yillar: YILLAR,
      ornekler: { yil: `${URL_YOLU}?yil=${ORNEK_YIL}`, tarih: `${URL_YOLU}?tarih=${ORNEK_YIL}-07-01` },
      tarih_araligi: "Başlangıç ve son gün geçerlilik aralığına dahildir.",
      gosterim: "Tutarlar ve yüzde oranları ondalık metindir. Açık uçlu vergi dilimi üst sınırı null olur."
    });
  }
  if (!YILLAR.includes(Number(istenenYil))) {
    return yanitla(404, { hata: "Bu yıl pilot kapsamına alınmadı.", yillar: YILLAR });
  }
  return yanitla(200, parametreler(Number(istenenYil), tarih));
};
