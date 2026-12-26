"use strict";

function butce(kira, zam = 0.20) {
  const gelir = 50000 * (1 + zam);
  const yeniKira = kira * 1.4, diger = (45000-kira) * 1.1;
  const gider = Math.round(yeniKira + diger);
  return [Math.round(yeniKira), Math.round(diger), gider, gelir - gider, gelir - gider - 5000];
}
function ornek() {
  const a = butce(18000), b = butce(10000);
  return { tablo: ["Kira","Diğer giderler","Toplam gider","Aylık birikim","Birikimde artış"].map((ad,i) => [ad,a[i],b[i]]),
    grafik: [["Zam öncesi",5000],["İlk ev",a[3]],["İkinci ev",b[3]]] };
}
module.exports = { butce, ornek };
