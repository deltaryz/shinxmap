from PIL import ImageChops as C
src=open('mk7.py').read().split('def icon(hi):')[0]; exec(src)
def final(shift):  # shift = grass offset in 180px pixels, 3 = one art pixel
    al=Image.new('L',(80,80),0); al.paste(T.getchannel('A'),(12,11))
    bd=Image.new('L',(80,80),255)
    for y in range(N):
        for x in range(N):
            if depth(x,y)>=6: bd.putpixel((x+12,y+13),0)
    al=C.lighter(al,bd)
    al=al.resize((240,240),0).filter(ImageFilter.GaussianBlur(3.6)).crop((30,30,210,210))
    grass=Image.new('RGB',(180,180)); t=g.convert('RGB').resize((48,48),0)
    for y in range(-6,180,48):
        for x in range(-54+shift,180,48): grass.paste(t,(x,y))
    dark=Image.merge('RGB',[c.point(lambda v,a=a,b=b:int(v*a+b)) for c,a,b in zip(grass.split(),(.42,.45,.6),(0,0,18))])
    o=Image.composite(dark,grass,al); cols=[W,W,D,D,W,D]; fr=Image.new('RGBA',(N,N),(0,0,0,0))
    for y in range(N):
        for x in range(N):
            j=max(0,int(depth(x,y)))
            if j<6: fr.putpixel((x,y),cols[j]+(255,))
    for l in(fr,T): l=l.resize((180,180),0); o.paste(l,(0,0),l)
    return o
g0=g.copy(); cs=sorted({c[1] for c in g0.getcolors()},key=sum,reverse=True)
night=[(123,115,197),(66,107,156),(0,90,107)]
def recolor(p):
    o=g0.copy()
    for y in range(16):
        for x in range(16): o.putpixel((x,y),p[cs.index(g0.getpixel((x,y)))]+(255,))
    return o
day=[c[:3] for c in cs]
V=[('white',day,(243,234,255),(43,22,64)),('green',day,(232,255,190),(18,58,20)),('night',night,(196,186,245),(27,16,54))]
s=Image.new('RGB',(1000,430),(20,18,26)); d=ImageDraw.Draw(s); f=ImageFont.truetype(F,24)
for i,(n,p,W,D) in enumerate(V):
    g=recolor(p); o=final(2); o.save(f's_{n}.png')
    for z,px,py in((300,25+i*325,25),(60,25+i*325,350)):
        m=Image.new('L',(z*4,)*2,0);ImageDraw.Draw(m).rounded_rectangle([0,0,z*4-1,z*4-1],int(z*4*.2237),fill=255)
        s.paste(o.resize((z,z),1 if z==60 else 0),(px,py),m.resize((z,z),1))
    d.text((105+i*325,364),n,font=f,fill=(243,234,255))
s.save('sheet14.png')
