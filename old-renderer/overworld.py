#!/usr/bin/env python3
"""Stitch every connected outdoor map into one image, using the connection data in the ROM.
Usage: python3 overworld.py [--rom pokemon_blue.gb] [--version blue]   (1:1 pixels)"""
import argparse, collections
from pathlib import Path
from PIL import Image, ImageChops
from area_overview import (ROM_CONFIGS, ROOT, SCRIPT_DIR, get_map_header, get_tileset_header,
    get_map_blocks, expand_blocks_to_screen_tiles, render_map_pixel, get_sgb_palette_name, apply_sgb_palette)
from old_map_render import bank_addr
import re
p=argparse.ArgumentParser(); p.add_argument('--rom',default='pokemon_blue.gb'); p.add_argument('--version',default='blue'); a=p.parse_args()
rom=(ROOT/a.rom).read_bytes(); cfg=ROM_CONFIGS[a.version]
s8=lambda v:v-256 if v>127 else v
def conns(m):
    ptr=int.from_bytes(rom[cfg["MAP_HEADER_POINTERS"]+m*2:][:2],'little')
    q=bank_addr(rom[cfg["MAP_HEADER_BANKS"]+m],ptr); fl=rom[q+9]; q+=10; out=[]
    for bit,d in ((8,'N'),(4,'S'),(2,'W'),(1,'E')):
        if fl&bit:
            e=rom[q:q+11]; q+=11
            out.append((d,e[0],e[7],e[8]))
    return out
H={}; pos={0:(0,0)}; todo=collections.deque([0]); bad=[]; n=0
hd=lambda m:H.setdefault(m,get_map_header(rom,m,cfg=cfg))
while todo:
    m=todo.popleft(); x,y=pos[m]; h=hd(m)
    for d,t,ya,xa in conns(m):
        n+=1; g=hd(t); W,Hh=g['width_blocks'],g['height_blocks']
        # alignment bytes = offset * -2, in 16px steps
        if d in 'NS': o=-s8(xa)//2; c=(x+o, y-Hh if d=='N' else y+h['height_blocks'])
        else: o=-s8(ya)//2; c=(x-W if d=='W' else x+h['width_blocks'], y+o)
        if t in pos:
            if pos[t]!=c: bad.append((h['name'],d,g['name'],pos[t],c))
        else: pos[t]=c; todo.append(t)
print(len(pos),'maps',n,'connections; mismatches:',bad)
r={m:(x,y,x+H[m]['width_blocks'],y+H[m]['height_blocks']) for m,(x,y) in pos.items()}
L=sorted(r)
for i in L:
    for j in L:
        if i<j and max(r[i][0],r[j][0])<min(r[i][2],r[j][2]) and max(r[i][1],r[j][1])<min(r[i][3],r[j][3]): print('OVERLAP',H[i]['name'],H[j]['name'],r[i],r[j])
x0=min(v[0] for v in r.values()); y0=min(v[1] for v in r.values()); x1=max(v[2] for v in r.values()); y1=max(v[3] for v in r.values())
img=Image.new('RGB',((x1-x0)*32,(y1-y0)*32),(24,24,28))
for m in L:
    h=H[m]; ts=get_tileset_header(rom,h['tileset_id'],cfg=cfg)
    im=render_map_pixel(rom,h,expand_blocks_to_screen_tiles(rom,h,get_map_blocks(rom,h),ts),ts,scale=1)
    assert im.size==(h['width_blocks']*32,h['height_blocks']*32),im.size
    im=apply_sgb_palette(im,get_sgb_palette_name(m,h['tileset_id']))
    img.paste(im,((r[m][0]-x0)*32,(r[m][1]-y0)*32))
    print(m,h['name'],r[m])
out=SCRIPT_DIR/'comparisons'/f'overworld_{a.version}.png'
img.quantize(256,dither=0).save(out,optimize=True) if len(img.getcolors(9999))<=256 else img.save(out,optimize=True)
img.resize((img.width//3,img.height//3),Image.LANCZOS).save(SCRIPT_DIR/'comparisons'/f'overworld_{a.version}_small.png')
print(out,img.size,out.stat().st_size)
