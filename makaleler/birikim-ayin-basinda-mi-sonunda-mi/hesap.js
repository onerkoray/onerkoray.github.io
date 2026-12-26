"use strict";

function birikim(ay, oran, basinda) {
  let bakiye = 0;
  for (let i=0; i<ay; i++) {
    if (basinda) bakiye += 5000;
    bakiye *= 1 + oran;
    if (!basinda) bakiye += 5000;
  }
  return bakiye;
}
function ornek() {
  const tablo = [3,6,9,12].map(ay => {
    const son = birikim(ay,0.02,false), bas = birikim(ay,0.02,true);
    return [ay + ". ay",son,bas,bas-son];
  });
  return { tablo, grafik: [["Ana para",12*5000],["Ay sonu",tablo[3][1]],["Ay başı",tablo[3][2]]] };
}
module.exports = { birikim, ornek };
