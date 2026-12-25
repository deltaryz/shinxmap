src=open('mk14.py').read().split("V=[(")[0]
src=src.replace("    dark=Image.merge(","    for q,at in L: q=q.resize((q.width*3,q.height*3),0); grass.paste(q,at,q)\n    grass=TN(grass)\n    dark=Image.merge(",1)
src=src.replace("    o=Image.composite(dark,grass,al);","    o=Image.composite(dark,grass,al); tm=Image.new('L',(80,80),0); tm.paste(T.getchannel('A'),(12,11)); tm=tm.resize((240,240),0).filter(ImageFilter.GaussianBlur(3.6)).crop((30,30,210,210)); a,b,c,e=TS; dk=Image.merge('RGB',[q.point(lambda v,m=m,k=k:int(v*m+k)) for q,m,k in zip(grass.split(),(a,b,c),(0,0,e))]); o=Image.composite(dk,o,tm);",1)
for a,b in(('depth(x,y)>=6','depth(x,y)>=11/3'),('if j<6','if j<len(BC())'),('cols=[W,W,D,D,W,D]','cols=BC()')):
    assert a in src; src=src.replace(a,b)
a="fr.putpixel((x,y),cols[j]+(255,))"; assert a in src
src=src.replace(a,"fr.putpixel((x,y),GR(cols[j],x,y)+(255,))")
i0=src.index("    for y in range(N):\n        for x in range(N):\n            j=max(0"); i1=src.index("    for l in(fr,T)"); src=src[:i0]+"    fr=FR()\n"+src[i1:]

def UP(t):
    i=t.index('def final(shift)'); h,t=t[:i],t[i:]
    for a,b in (('(240,240)','(1200,1200)'),('(30,30,210,210)','(150,150,1050,1050)'),('(180,180)','(900,900)'),('(48,48)','(240,240)'),('range(-6,180,48)','range(-30,900,240)'),('range(-54+shift,180,48)','range(-270+shift*5,900,240)'),('GaussianBlur(3.6)','GaussianBlur(18)'),('q.width*3,q.height*3','q.width*15,q.height*15'),('grass.paste(q,at,q)','grass.paste(q,(at[0]*5,at[1]*5),q)')):
        assert a in t,a; t=t.replace(a,b)
    return h+t
src=UP(src)
assert 'range(-30,900,240)' in src; src=src.replace('range(-30,900,240)','range(-260,900,240)')
L=[]; exec(src)
M=Image.open('maps/LAKE_OF_RAGE.png').convert('RGBA'); W,D=(232,255,190),(18,58,20); g=recolor(day)
f0=Image.open('maps/ROUTE_39.png').convert('RGBA').crop((128,128,184,144)); w,h=f0.size; p=f0.load()
line={(57,57,57),(107,107,107)}; q=lambda x,y:p[x,y][:3]
near=lambda x,y:any(0<=x+a<w and 0<=y+b<h and q(x+a,y+b) in line for a,b in((1,0),(-1,0),(0,1),(0,-1)))
free={(x,y) for x in range(w) for y in range(h) if q(x,y) not in line and not(q(x,y)==(173,173,173) and near(x,y))}
st=[c for c in free if c[0] in(0,w-1) or c[1] in(0,h-1)]; out=set(st)
while st:
    x,y=st.pop()
    for a,b in((1,0),(-1,0),(0,1),(0,-1)):
        c=(x+a,y+b)
        if c in free and c not in out: out.add(c); st.append(c)
cut=f0.copy()
for c in out: cut.putpixel(c,(0,0,0,0))
wd=Image.new('RGBA',(64,16)); wd.paste(cut,(0,0)); wd.paste(cut.crop((32,0,48,16)),(48,0)); cut=wd
s=Image.new('RGB',(350,430),(20,18,26)); d=ImageDraw.Draw(s); f=ImageFont.truetype(F,24)
TS=(.27,.29,.42,13); from PIL import ImageEnhance as E
sat=lambda k:lambda im:E.Color(im).enhance(k); bri=lambda k:lambda im:E.Brightness(im).enhance(k)
def con(k,to): return lambda im:Image.blend(im,Image.new('RGB',im.size,to),1-k)
def seq(*fs):
    def run(im):
        for q in fs: im=q(im)
        return im
    return run
BC=lambda:[{'W':W,'D':D}[q] for q in 'WDDWD']
TN=seq(sat(.65),bri(.8))
LA=((196,186,245),(27,16,54)); DK=((92,72,128),(24,14,36)); W,D='W','D'
def GR(c,x,y):
    t=(x+y)/(2*N-2)
    if ST: t=round(t*ST)/ST
    k='WD'.index(c); return tuple(round(p+(q-p)*t) for p,q in zip(LA[k],DK[k]))
ST=4
# rings by shrinking the shape one pixel at a time, so every line stays connected and equally thick round the corners
rad=lambda S:{(x,y) for x,y in S if all((x+p,y+q) in S for p in(-1,0,1) for q in(-1,0,1))}
R0={(x,y) for x in range(N) for y in range(N) if depth(x,y)>=1}
def px():
    fr=Image.new('RGBA',(N,N),(0,0,0,0)); S={(x,y) for x in range(N) for y in range(N)}; nx=R0
    for c in BC():
        for x,y in S-nx: fr.putpixel((x,y),GR(c,x,y)+(255,))
        S,nx=nx,rad(nx)
    return fr
def smooth():   # each line painted over the one outside it, then the window cut out, so no seams
    k=30; M=N*k
    def shape(j):
        m=Image.new('L',(M,M),0); ImageDraw.Draw(m).rounded_rectangle([j*k,j*k,M-1-j*k,M-1-j*k],(R-j)*k,fill=255); return m.resize((900,900),1)
    B=BC(); out=Image.new('RGB',(900,900))
    for j,c in enumerate(B):
        if j and B[j-1]==c: continue
        col=Image.new('RGB',(N,N)); [col.putpixel((x,y),GR(c,x,y)) for x in range(N) for y in range(N)]
        col=col.resize((900,900),0); out.paste(col,(0,0),shape(j) if j else None)
    out=out.convert('RGBA'); out.putalpha(C.invert(shape(11/3))); return out
SOFT=[((196,186,245),(66,50,112)),((92,72,128),(44,30,66))]
L0,D0=LA,DK
O=[('final',smooth,0,'WWD')]
def old():
    fr=Image.new('RGBA',(N,N),(0,0,0,0)); cs2=BC()
    for y in range(N):
        for x in range(N):
            j=max(0,int(depth(x,y)))
            if j<len(cs2): fr.putpixel((x,y),GR(cs2[j],x,y)+(255,))
    return fr
for i,(n,fn,soft,BB) in enumerate(O):
    FR=fn or old; BC=lambda:list(BB); LA,DK=SOFT if soft else (L0,D0)
    X=25+i%5*320; Y=i//5*415
    c,at,fy=(480,96,544,128),(44,90),27
    L[:]=[(cut,(-4,fy+2)),(M.crop(c),(at[0],at[1]+2))]; o=final(2); o.save('big2.png')
    for z,px,py in((300,25+i*320,25),(60,25+i*320,350)):
        m=Image.new('L',(z*4,)*2,0);ImageDraw.Draw(m).rounded_rectangle([0,0,z*4-1,z*4-1],int(z*4*.2237),fill=255)
        s.paste(o.resize((z,z),1 if z==60 else 0),(px+X-25-i*320,py+Y),m.resize((z,z),1))
    d.text((X+80,364+Y),n,font=f,fill=(243,234,255))
s.save('sheet3x32.png')


