"""The word shinxmap in the text font of Pokemon Crystal (pokecrystal gfx/font/font.png), letters spaced by one pixel."""
from PIL import Image
f=Image.open('/data/wendy/channels/chat/gen1-overview/gsc/pokecrystal/gfx/font/font.png').convert('L'); cols=[]
for c in 'shinxmap':
    n=0x20+ord(c)-97; x,y=n%16*8,n//16*8
    g=[[f.getpixel((x+a,y+b))<128 for b in range(8)] for a in range(8)]
    while not any(g[0]): g.pop(0)
    while not any(g[-1]): g.pop()
    cols+=g+[[False]*8]
cols.pop(); o=Image.new('RGBA',(len(cols),8),(0,0,0,0))
for a,g in enumerate(cols):
    for b,v in enumerate(g):
        if v: o.putpixel((a,b),(243,234,255,255))
print(o.size,o.getbbox()); o.save('/data/wendy/channels/chat/sites/shinxmap/shared/title.png')
