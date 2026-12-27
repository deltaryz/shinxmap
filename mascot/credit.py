"""The credit in the corner of an exported PNG: the head from favicon-32 and shinxmap.net in the title's letters, at twice their size. credit.py OUT"""
import sys
from PIL import Image
from pathlib import Path
R=str(Path(__file__).resolve().parents[1])+'/'
f=Image.open(R+'gsc/pokecrystal/gfx/font/font.png').convert('L')
t=Image.open(R+'shinxmap/site/shared/title-20x.png').convert('RGBA'); t=t.resize((50,8),0)
def glyph(n):
    x,y=n%16*8,n//16*8; g=[[f.getpixel((x+a,y+b))<128 for b in range(8)] for a in range(8)]
    while not any(g[0]): g.pop(0)
    while not any(g[-1]): g.pop()
    return g
cols=[]
for n in (0x68,0x20+13,0x20+4,0x20+19): cols+=[[False]*8]+glyph(n)
w=Image.new('RGBA',(50+len(cols),8),(0,0,0,0)); w.paste(t,(0,0))
for a,g in enumerate(cols):
    for b,v in enumerate(g):
        if v: w.putpixel((50+a,b),(243,234,255,255))
h=Image.open(R+'shinxmap/site/shared/favicon-32.png').convert('RGBA'); h=h.crop(h.getbbox())
w=w.resize((w.width*2,16),0); o=Image.new('RGBA',(h.width+11+w.width,h.height),(0,0,0,0)); o.paste(h,(0,0)); o.paste(w,(h.width+11,(h.height-16)//2+2))
print(o.size,h.size); o.save(sys.argv[1])
