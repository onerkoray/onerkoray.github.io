function expectedMonth(now=new Date()){
  const [y,m,d]=now.toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'}).split('-').map(Number);
  return new Date(Date.UTC(y,m-(d>=10?2:3),1)).toISOString().slice(0,7);
}
if(typeof module!=='undefined')module.exports=expectedMonth;
