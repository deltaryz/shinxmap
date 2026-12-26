# Does not make the tab icons any more: since 2.4.43 favicon-32.png and favicon-16.png are other drawings, and embed-256.png is mascot.png five times larger (since 2.6.1). Running this must not overwrite them.
from PIL import Image, ImageDraw, ImageFont
import math
O=(255,132,34,255);OS=(222,98,20,255);OH=(255,176,84,255);K=(46,42,54,255);BG=(43,22,64,255);LT=(243,234,255,255);DK=(27,16,38,255)
def star(cx,cy,r,rot,inner=.36,drop=2,n=4):
    p=[]
    for i in range(n*2):
        a=math.radians(rot+i*180/n); q=r if i%2==0 else r*inner
        if i==drop*2: q=r*(.66 if rot==70 else .45)
        p.append((cx+q*math.cos(a),cy+q*math.sin(a)))
    return p
def bez(a,b,c,n=40): return [((1-t)**2*a[0]+2*(1-t)*t*b[0]+t*t*c[0],(1-t)**2*a[1]+2*(1-t)*t*b[1]+t*t*c[1]) for t in [i/n for i in range(n+1)]]
def draw(N,kind,bg=None,line=None,K=K):
    S=16; im=Image.new('RGBA',(N*S,)*2,(0,0,0,0)); d=ImageDraw.Draw(im); u=N*S/32
    if kind=='diag':  c=(13,13); st=star(*c,15.5,45,drop=0,inner=.38); tail=bez((17,17),(24,21),(33,33)); hub=c
    elif kind=='mid': c=(14,13); st=star(*c,14.6,70,drop=0,inner=.4); tail=bez((16.2,18.5),(20,27.5),(34,32.5)); hub=c
    else:             c=(14.5,12.5); st=star(*c,14,90,drop=0,inner=.34); tail=bez((14.5,17),(16,28),(34,31)); hub=c
    w=5.2 if kind=='diag' else 4.8
    for x,y in tail: d.ellipse([(x-w/2)*u,(y-w/2)*u,(x+w/2)*u,(y+w/2)*u],fill=K)
    d.polygon([(x*u,y*u) for x,y in st],fill=O)
    s=Image.new('RGBA',(N,N),(0,0,0,0))
    for y in range(N):                       # hard pixels: majority of each cell, so no blurry edges
        for x in range(N):
            cell=im.crop((x*S,y*S,x*S+S,y*S+S)).getcolors(S*S); cnt=max(cell)
            s.putpixel((x,y),cnt[1] if cnt[1][3]==255 else (0,0,0,0))
    px=s.load(); q=s.copy(); qx=q.load()
    for y in range(N):
        for x in range(N):
            if px[x,y]==O:
                g=lambda a,b:px[a,b] if 0<=a<N and 0<=b<N else (0,0,0,0)
                if g(x,y+1)!=O or g(x+1,y)!=O: qx[x,y]=OS
                elif (g(x,y-1)!=O or g(x-1,y)!=O): qx[x,y]=OH
    if line:
        base=q.copy(); b=base.load()
        for y in range(N):
            for x in range(N):
                if b[x,y][3]==0 and any(0<=x+a<N and 0<=y+c<N and b[x+a,y+c][3] for a,c in((1,0),(-1,0),(0,1),(0,-1))): qx[x,y]=line
    if bg:
        z=Image.new('RGBA',(N,N),(0,0,0,0)); ImageDraw.Draw(z).rounded_rectangle([0,0,N-1,N-1],N//5,fill=bg)
        o=z.copy(); o.alpha_composite(q); o.putalpha(z.getchannel('A')); q=o
    return q
V=[('E',dict(kind='mid')),('F',dict(kind='mid',K=(92,84,116,255)))]
f=lambda s:ImageFont.truetype(F,s)
import glob; F=[p for p in glob.glob('/data/wendy/channels/chat/fonts/**/*.ttf',recursive=True) if 'Inter' in p][0]
W=630;sh=Image.new('RGBA',(W,560),(30,20,42,255));d=ImageDraw.Draw(sh)
for i,(n,k) in enumerate(V):
    a=draw(32,**k);a.save(f'{n}32.png');b=draw(16,**k);b.save(f'{n}16.png'); x=20+i*305
    d.text((x,14),n,font=f(30),fill=LT); sh.alpha_composite(a.resize((256,256),0),(x,60))
    for j,(bgc,tc) in enumerate((((53,54,58,255),LT),((255,255,255,255),DK))):
        y=350+j*90; d.rounded_rectangle([x,y,x+270,y+72],12,fill=bgc)
        sh.alpha_composite(a.resize((32,32)) ,(x+12,y+20)); sh.alpha_composite(b,(x+58,y+28)); d.text((x+90,y+22),'shinxmap',font=f(22),fill=tc)
sh.save('sheet2.png')
