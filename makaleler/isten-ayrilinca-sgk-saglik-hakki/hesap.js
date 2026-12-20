"use strict";
// SGK, Yurt içi sağlık hizmetleri. Çakışmayan zorunlu hizmet günleri.
const gun = (onceki, son) => 10 + (onceki + son >= 90 ? 90 : 0);
const ornek = [[29,60],[30,60],[60,60]];
module.exports = {gun, ornek};
