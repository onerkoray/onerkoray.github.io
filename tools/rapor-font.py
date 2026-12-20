'''PDF için yerel Inter dosyalarından iki küçük sabit kesit çıkarır.
Depo kökünden çalıştırın: python tools/rapor-font.py (fonttools, brotli).
Lisans: yazi/OFL-inter.txt
'''
from pathlib import Path
from io import BytesIO
from base64 import b64encode
from json import dumps
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.merge import Merger

CHARS = ''.join(map(chr, range(32,127))) + 'ÇçĞğİıÖöŞşÜüÂâÎîÛû–—−·’'

def build(weight):
    fonts = []
    remaining = set(map(ord, CHARS))
    for name in ('inter-tr','inter-ext-tr'):
        font = TTFont('yazi/'+name+'.woff2', recalcTimestamp=False)
        font.flavor = None
        instantiateVariableFont(font, {'wght':weight}, inplace=True)
        codes = remaining.intersection(font.getBestCmap())
        remaining -= codes
        opts = subset.Options()
        opts.layout_features = []
        opts.drop_tables += ['GPOS','GSUB','GDEF','STAT','DSIG']
        cut = subset.Subsetter(options=opts)
        cut.populate(unicodes=codes)
        cut.subset(font)
        buf = BytesIO()
        font.save(buf)
        buf.seek(0)
        fonts.append(buf)
    assert not remaining, remaining
    font = Merger().merge(fonts)
    font.recalcTimestamp = False
    font['head'].modified = font['head'].created
    buf = BytesIO()
    font.save(buf)
    scale = 1000/font['head'].unitsPerEm
    glyphs = {chr(c):[font.getGlyphID(g),round(font['hmtx'][g][0]*scale)]
              for c,g in sorted(font.getBestCmap().items())}
    return dict(data=b64encode(buf.getvalue()).decode(), glyphs=glyphs)

Path('yazi/rapor.json').write_bytes((dumps([build(450),build(700)],ensure_ascii=False,separators=(',',':'))+'\n').encode())
