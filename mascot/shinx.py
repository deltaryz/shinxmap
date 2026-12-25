# Not the source of the site's sprite any more: since 2.4.42 mascot.png (44x44) is drawn by delta, and mascot-4x.png is it four times larger. Running this must not overwrite either.
from PIL import Image,ImageDraw
Y=(255,214,84,255);S=(214,164,44,255);O=(255,132,34,255);K=(78,70,100,255);KS=(56,49,74,255);W=(255,255,255,255);P=(70,28,20,255);N=(232,72,96,255);L=(38,20,30,255);T=(0,0,0,0);H=(255,236,150,255)
def outline(im,c=L):
    w,h=im.size;px=im.load();o=im.copy();q=o.load()
    for y in range(h):
        for x in range(w):
            if px[x,y][3]==0 and any(0<=x+a<w and 0<=y+b<h and px[x+a,y+b][3] for a,b in((1,0),(-1,0),(0,1),(0,-1))): q[x,y]=c
    return o
def blit(im,rows,x0,y0,pal,flip=False):
    for y,r in enumerate(rows):
        r=r[::-1] if flip else r
        for x,c in enumerate(r):
            if c!='.' : im.putpixel((x0+x,y0+y),pal[c])
PAL=dict(y=Y,s=S,o=O,k=K,K=KS,w=W,p=P,n=N,m=L,h=H)
# head: 28 wide, left half 14 columns, mirrored; ears big and round
HEAD=[
"..............",
"..............",
"..............",
"..yyyy........",
".yyyyyyy......",
"yyyyyyyyy....y",
"yyyyoyyyyyyyyy",
"yyyyoyyyyyyyyy",
"yyyoooyyyyyyyy",
"yooooooyyyyyyy",
"yyyoooyssyyyyy",
"syyyoysyyyyyyy",
".syyoyywwwyyyy",
"..sssyywoowyyy",
".....yywopwyyy",
".....yywopwyyy",
".....yywoowyyn",
"....yyyywwyyyy",
"...yyyyyyyyymy",
".....yyyyyyyym",
"....yyyyyyyyyy",
"......ssyyyyyy",
".......s.sssss",
]
TUFT=["....h...","...hy...","...yy...","..yyysy.","..yyysy.",".yyyysyy","yyyyyyyy"]
def head(im,x,y):
    for f in(0,1): blit(im,HEAD,x+(14 if f else 0),y,PAL,bool(f))
    blit(im,TUFT,x+10,y-1,PAL)
def icon():
    im=Image.new('RGBA',(30,28),T); head(im,1,4); return outline(im)
def full():
    im=Image.new('RGBA',(48,48),T)
    # tail, haunch
    d=ImageDraw.Draw(im)
    d.line([(33,38),(38,36),(41,31),(41,26)],fill=K,width=2)
    d.polygon([(41,14),(43,19),(47,21),(43,23),(41,28),(39,23),(35,21),(39,19)],fill=O)
    d.ellipse([23,29,36,44],fill=K); d.rectangle([29,41,37,45],fill=K); d.line([(29,45),(37,45)],fill=KS); d.point([(31,45),(33,45),(35,45)],fill=L)
    # chest and front legs
    d.polygon([(13,27),(27,27),(27,38),(13,38)],fill=Y)
    for x in(13,21):
        d.rectangle([x,34,x+6,45],fill=Y); im.putpixel((x,45),T); im.putpixel((x+6,45),T); d.rectangle([x,41,x+6,42],fill=O); d.line([(x+1,45),(x+5,45)],fill=S); d.point([(x+2,45),(x+4,45)],fill=L)
    d.line([(20,33),(20,37)],fill=S)
    # collar
    d.polygon([(10,24),(30,24),(29,29),(26,28),(24,32),(20,29),(16,32),(14,28),(11,29)],fill=K)
    h=Image.new('RGBA',(48,48),T); head(h,6,5); h=outline(h); im=outline(im); im.alpha_composite(h); return im
if __name__=='__main__':
    a,b=icon(),full(); s=Image.new('RGBA',(1100,520),(42,22,64,255))
    s.alpha_composite(a.resize((a.width*14,a.height*14),0),(10,20)); s.alpha_composite(b.resize((480,480),0),(450,20))
    s.alpha_composite(a,(960,40)); s.alpha_composite(b,(960,120)); s.alpha_composite(b.resize((96,96),0),(960,220)); s.save('prev.png')
