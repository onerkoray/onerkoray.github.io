// İki A4 sayfası. PDF akışları bayt dizilerinden oluşur. Metinler gömülü
// Inter glifleriyle çizilir, ToUnicode tablosu kopyalama ve aramayı korur.
export function createReport(fonts, pages) {
  const objects = [];
  const add = body => objects.push(body);
  const stream = (body, args='') => add('<< '+args+' /Length '+body.length+' >>\nstream\n'+body+'\nendstream');
  const hex = n => n.toString(16).padStart(4,'0');
  const root = add('<< /Type /Catalog /Pages 2 0 R /Lang (tr-TR) >>');
  const tree = add('');
  const refs = fonts.map(({data,glyphs},i)=>{
    const name = i ? 'KORAYB+Inter-Bold' : 'KORAYR+Inter-Regular';
    const bytes = atob(data);
    const file = stream(bytes,'/Length1 '+bytes.length);
    const descriptor = add(`<< /Type /FontDescriptor /FontName /${name} /Flags 32 /FontBBox [-500 -350 1500 1200] /ItalicAngle 0 /Ascent 969 /Descent -241 /CapHeight 728 /StemV ${i?135:85} /FontFile2 ${file} 0 R >>`);
    const entries = Object.entries(glyphs);
    const widths = entries.map(([, [gid,w]])=>gid+' ['+w+']').join(' ');
    const child = add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /CIDToGIDMap /Identity /FontDescriptor ${descriptor} 0 R /W [${widths}] >>`);
    let cmap='/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /InterUCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';
    for(let j=0;j<entries.length;j+=90){
      const part=entries.slice(j,j+90);
      cmap+=part.length+' beginbfchar\n'+part.map(([c,[gid]])=>'<'+hex(gid)+'> <'+hex(c.charCodeAt(0))+'>').join('\n')+'\nendbfchar\n';
    }
    const map=stream(cmap+'endcmap\nCMapName currentdict /CMap defineresource pop\nend end');
    return add(`<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${child} 0 R] /ToUnicode ${map} 0 R >>`);
  });
  const kids=pages.map((page,i)=>{
    const content=stream(draw(page,i,fonts,hex));
    return add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R ${refs[0]} 0 R /B ${refs[1]} 0 R >> >> /Contents ${content} 0 R >>`)+ ' 0 R';
  });
  objects[tree-1]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.join(' ')+'] >>';
  let out='%PDF-1.7\n%\xe2\xe3\xcf\xd3\n';
  let offsets='0000000000 65535 f \n';
  objects.forEach((body,i)=>{
    offsets+=String(out.length).padStart(10,'0')+' 00000 n \n';
    out+=(i+1)+' 0 obj\n'+body+'\nendobj\n';
  });
  const size=objects.length+1;
  out+='xref\n0 '+size+'\n'+offsets+'trailer\n<< /Size '+size+' /Root '+root+' 0 R >>\nstartxref\n'+out.length+'\n%%EOF\n';
  return new Blob([Uint8Array.from(out,c=>c.charCodeAt(0))],{type:'application/pdf'});
}

function draw(p,i,fonts,hex) {
  const ink='.07 .12 .22', muted='.28 .34 .43', blue='.18 .31 .65', rust='.60 .24 .10';
  const light='.94 .96 .99', rule='.82 .85 .9', white='1 1 1';
  const ops=[];
  const f=n=>Number(n.toFixed(2));
  const rect=(x,y,w,h,c)=>ops.push(c+' rg '+x+' '+(842-y-h)+' '+w+' '+h+' re f');
  function line(x,y,u,v,c=rule,w=.6,dash=false){
    ops.push(`q ${c} RG ${w} w ${dash?'[4 3] 0 d':''} ${f(x)} ${f(842-y)} m ${f(u)} ${f(842-v)} l S Q`);
  }
  function label(x,y,s,size=10,bold=false,color=ink,right=false,max=520){
    const chars=Array.from(s,c=>fonts[+bold].glyphs[c]);
    const em=chars.reduce((n,g)=>n+g[1],0)/1000;
    const pt=Math.min(size,max/em);
    ops.push(`BT ${color} rg /${bold?'B':'R'} ${f(pt)} Tf ${f(x-(right?em*pt:0))} ${842-y} Td <${chars.map(g=>hex(g[0])).join('')}> Tj ET`);
  }
  const {rows,selected}=p, r=rows[selected];
  [6,10,15].forEach((h,j)=>rect(38+j*6,38-h,4,h,[muted,blue,rust][j]));
  label(62,37,'Koray Öner',11,true);
  label(557,37,'EKONOMİK ANALİZ LABORATUVARI     /     0'+(i+1)+' / 02',8,true,muted,true);
  line(38,49,557,49);
  label(38,79,i?'Birikimin alım gücü':'Ücretin alım gücü',23,true);
  label(557,78,p.period,11,true,blue,true);
  label(38,99,(i?'İlk birikim':'İlk aylık net ücret')+'   '+p.start+'     ·     Yıllık TÜFE   '+r.cpi+'     ·     Koruma eşiği   '+p.goal,10,false,muted,false,519);
  rect(38,115,519,69,ink);
  [p.base,p.alt].forEach((s,k)=>{
    const x=52+k*164;
    label(x,136,(k?'ALTERNATİF':'MEVCUT')+'   '+s.rate,8,true,'.80 .86 1');
    label(x,164,k?r.alt:r.base,19,true,white);
    line(x+148,129,x+148,170,'.28 .34 .45');
  });
  label(380,136,'REEL TUTAR FARKI',8,true,'.80 .86 1');
  label(380,163,p.gap,15,true,white,false,165);
  label(38,211,'Seçili dönemin sonucu',12,true);
  const row=(y,cells,bold=false)=>cells.forEach((s,k)=>label([38,353,557][k],y,s,10,bold,k?ink:muted,k>0,164));
  row(231,['Senaryo','Mevcut','Alternatif'],true);
  ['Dönem sonu','İlk ayın fiyatlarıyla','Alım gücü farkı'].forEach((title,k)=>{
    line(38,238+k*19,557,238+k*19);
    row(252+k*19,[title,p.base.values[k],p.alt.values[k]]);
  });
  label(38,320,'12 aylık reel değişim',12,true);
  line(389,316,407,316,blue,1.8);
  label(413,320,'Mevcut',9,true,blue);
  line(477,316,495,316,rust,1.8,true);
  label(500,320,'Alternatif',9,true,rust);
  const vals=rows.flatMap(d=>d.rates);
  const min=Math.min(0,...vals),max=Math.max(0,...vals);
  const x=k=>98+449*k/(rows.length-1);
  const y=v=>max===min?389:436-94*(v-min)/(max-min);
  rect(f(x(selected)-8),334,16,111,light);
  const ticks=[...new Set([min,max])];
  if(min<0&&max>0&&Math.min(y(0)-342,436-y(0))>13)ticks.push(0);
  for(const v of ticks){
    line(98,y(v),557,y(v),v===0?muted:rule);
    label(90,Math.round(y(v))+3,(v<0?'−%':'%')+Math.abs(v).toFixed(2).replace('.',','),8,false,muted,true,51);
  }
  if(!ticks.includes(0))line(98,y(0),557,y(0),muted);
  for(let j=0;j<2;j++){
    const c=j?rust:blue;
    rows.forEach((d,k)=>{
      if(k)line(x(k-1),y(rows[k-1].rates[j]),x(k),y(d.rates[j]),c,1.8,!!j);
    });
    rect(f(x(selected)-3),f(y(r.rates[j])-3),6,6,c);
  }
  label(98,460,rows[0].date,9,false,muted);
  label(305,460,rows[6].date,9,false,muted);
  label(557,460,rows.at(-1).date,9,false,muted,true);
  label(38,489,'Dönem sonuna göre karşılaştırma',12,true);
  label(557,489,'Seçili ay: '+r.date,8,false,muted,true);
  const cells=(y,v,strong)=>v.forEach((s,k)=>label([46,268,407,549][k],y,s,9,strong,[ink,muted,blue,rust][k],k>0));
  cells(510,['Dönem sonu','Yıllık TÜFE','Mevcut','Alternatif'],true);
  rows.forEach((d,k)=>{
    const top=517+k*17;
    if(k===selected){rect(38,top,519,17,light);rect(38,top,3,17,blue);}
    line(38,top,557,top);
    cells(top+12,[d.date,d.cpi,d.base,d.alt],k===selected);
  });
  line(38,738,557,738);
  label(38,755,'Her satır ilgili ayda biten 12 ayı gösterir. Reel tutar = dönem sonu tutarı / (1 + TÜFE / 100).',8.5,false,muted);
  label(38,768,i?'Net getiri vergi ve giderler sonrasıdır. Dönem içinde para yatırılmadığı ve çekilmediği varsayılır.':'Başlangıç ve bitiş aylarının net ücretleri karşılaştırılır. Yıl boyunca alınan ücretler toplanmaz.',8.5,false,muted);
  label(38,781,'Kaynak: BIS · Yıllık TÜFE, iki ondalık · veri.korayoner.dev/gosterge/bis-tufe-yillik-tr',8.5,false,muted);
  line(38,797,557,797);
  label(38,814,'korayoner.dev',9,true);
  label(557,814,'Alım gücü analizi    /    '+p.period,9,false,muted,true);
  return ops.join('\n');
}
