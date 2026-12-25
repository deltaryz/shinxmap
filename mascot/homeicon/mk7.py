from PIL import Image, ImageDraw, ImageFont
import math
from tail import draw
import glob
F=[p for p in glob.glob('/data/wendy/channels/chat/fonts/**/*.ttf',recursive=True) if 'Inter' in p][0]
N=60;R=13.4
def depth(x,y):
    dx=max(R-x-.5,x+.5-(N-R),0);dy=max(R-y-.5,y+.5-(N-R),0)
    return R-math.hypot(dx,dy) if dx and dy else min(x,N-1-x,y,N-1-y)
T=draw(60,'mid')
def ring(cols,fill):
    im=Image.new('RGBA',(N,N))
    for y in range(N):
        for x in range(N):
            d=max(0,int(depth(x,y))); im.putpixel((x,y),(cols[d] if d<len(cols) else fill)+(255,))
    return im
W=(243,234,255);D=(43,22,64);P=(255,150,215)
a=ring([W,W,D,D,W,D],(150,95,200)); a.alpha_composite(T)
r=Image.open('maps/ROUTE_29.png').convert('RGBA'); g=r.crop((176,112,192,128)); print(g.getcolors())
b=Image.new('RGBA',(N,N))
for y in range(-2,N,16):
    for x in range(-2,N,16): b.paste(g,(x,y))
clean=b.copy(); light=max(g.getcolors(),key=lambda c:sum(c[1]))[1]; b.alpha_composite(T)
for y in range(45,N):
    for x in range(N):
        c=clean.getpixel((x,y))
        if y>=49 or c!=light: b.putpixel((x,y),c)
from PIL import ImageFilter, ImageChops
def icon(hi):
    k=3 if hi else 1; S=N*k
    al=Image.new('L',(N+20,)*2,0); al.paste(T.getchannel('A'),(12,11))
    al=al.resize(((N+20)*k,)*2,0).filter(ImageFilter.GaussianBlur(3.6 if hi else 1.2)).crop((10*k,10*k,10*k+S,10*k+S))
    gm=Image.new('L',(N,N),0); o=clean.copy(); cols=[W,W,D,D,W,D]
    for y in range(N):
        for x in range(N):
            j=max(0,int(depth(x,y)))
            if j<6: o.putpixel((x,y),cols[j]+(255,))
            else: gm.putpixel((x,y),255)
    o=o.convert('RGB').resize((S,S),0); g=gm.resize((S,S),0)
    dark=Image.merge('RGB',[c.point(lambda v,a=a,b=b:int(v*a+b)) for c,a,b in zip(o.split(),(.42,.45,.6),(0,0,18))])
    o=Image.composite(dark,o,ImageChops.multiply(al,g)); t=T.resize((S,S),0); o.paste(t,(0,0),t)
    return o.resize((180,180),0)
s=Image.new('RGB',(860,500),(58,40,92))
for i,h in enumerate((0,1)):
    o=icon(h); o.save(f'blur{h}.png')
    for z,px,py in((360,30+i*430,30),(60,30+i*430,415)):
        m=Image.new('L',(z*4,)*2,0);ImageDraw.Draw(m).rounded_rectangle([0,0,z*4-1,z*4-1],int(z*4*.2237),fill=255);s.paste(o.resize((z,z),0),(px,py),m.resize((z,z),1))
s.save('sheet7.png')
