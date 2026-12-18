"""Generate the original release icon and repository banner from bundled assets."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent
PAPER = '#fff1cb'
RUST = '#a94748'
TEAL = '#39595e'
INK = '#543e2d'

def font(name, size):
    return ImageFont.truetype(str(ROOT / 'fonts' / name), size)

def cake(draw, ox=0, oy=0, size=1):
    """A simple illustrated frosted birthday cake, not a series asset."""
    def box(x0,y0,x1,y1):
        return tuple(round(v) for v in (ox+x0*size,oy+y0*size,ox+x1*size,oy+y1*size))
    def poly(pts):
        return [(round(ox+x*size),round(oy+y*size)) for x,y in pts]
    draw.rounded_rectangle(box(30,99,150,154), radius=round(11*size), fill='#d89d65', outline=INK,width=max(1,round(3*size)))
    draw.rounded_rectangle(box(30,92,150,113),radius=round(9*size),fill='#fff5d5',outline=INK,width=max(1,round(3*size)))
    for x in (45,72,100,127):
        draw.ellipse(box(x,101,x+12,117),fill='#fff5d5')
    draw.line(poly([(31,140),(149,140)]), fill='#ae6861',width=max(1,round(5*size)))
    draw.rounded_rectangle(box(24,153,156,160), radius=round(3*size), fill=TEAL)
    for x,h,col in [(58,32,'#559591'),(85,44,'#c96163'),(112,32,'#d4a84e')]:
        draw.rounded_rectangle(box(x,92-h,x+9,92),radius=max(1,round(2*size)),fill=col,outline=INK,width=max(1,round(size)))
        for y in range(95-h,90,10):
            draw.line(poly([(x,y),(x+9,y-4)]),fill='#faedca',width=max(1,round(2*size)))
        draw.polygon(poly([(x+4.5,72-h),(x-1,86-h),(x+4.5,90-h),(x+10,86-h)]),fill='#e8a44b')
        draw.ellipse(box(x+1,83-h,x+8,89-h),fill='#f8d782')
    draw.line(poly([(30,42),(39,42),(39,34),(39,42),(48,42)]),fill=RUST,width=max(1,round(2*size)))
    draw.line(poly([(139,55),(148,55),(148,46),(148,55),(157,55)]),fill=TEAL,width=max(1,round(2*size)))

icon = Image.new('RGBA',(360,360),(0,0,0,0))
d=ImageDraw.Draw(icon)
d.rounded_rectangle((13,16,347,351),radius=62,fill='#422d24')
d.rounded_rectangle((12,8,348,342),radius=62,fill=PAPER,outline='#b69760',width=5)
d.rounded_rectangle((25,22,335,327),radius=53,outline=RUST,width=3)
cake(d, 0, -2, 2)
for n in (64,180):
    icon.resize((n,n),Image.Resampling.LANCZOS).save(ROOT/('favicon.png' if n==64 else 'touch-icon.png'),optimize=True)

# GitHub header artwork: actual bundled wood/paper textures and game typography.
W,H=1200,630
wood=ImageOps.fit(Image.open(ROOT/'wood-table.jpg').convert('RGB'),(W,H))
cover=Image.blend(wood,Image.new('RGB',(W,H),'#352018'),.12).convert('RGBA')
card=Image.new('RGBA',(1020,520),(0,0,0,0))
cd=ImageDraw.Draw(card)
cd.rounded_rectangle((0,0,1019,519),radius=11,fill='#f6e5bb',outline='#b49668',width=3)
texture=Image.open(ROOT/'paper-fibres.png').convert('RGBA')
grain=Image.new('RGBA',card.size,(0,0,0,0))
for x in range(0,card.width,texture.width):
    for y in range(0,card.height,texture.height):
        grain.alpha_composite(texture,(x,y))
grain.putalpha(grain.getchannel('A').point(lambda x:int(x*.45)))
card=Image.alpha_composite(card,grain)
cd=ImageDraw.Draw(card)
cd.line((33,27,987,27),fill=RUST,width=6)
cd.line((33,493,987,493),fill=TEAL,width=2)
cd.text((75,57),"You're invited!",font=font('caveat-bold.ttf',48),fill='#86603f')
cd.text((65,103),"Lillial",font=font('caveat-bold.ttf',132),fill=RUST,spacing=0)
cd.text((66,215),"Pursuit",font=font('caveat-bold.ttf',132),fill=TEAL,spacing=0)
cd.text((77,371),"Lily’s birthday trivia game",font=font('jost-bold.ttf',28),fill=INK)
cd.text((77,423),"108 questions  ·  6 categories  ·  5 opponents",font=font('jost-regular.ttf',23),fill='#765338')
# A birthday cake on the right, with category pieces arranged below.
cake(cd, 650, 54, 1.65)
cols=['#e7d0f1','#f7d1d1','#c7e4f6','#cbe9d8','#f7e6a8','#f8d7b8']
for i,c in enumerate(cols):
    x=664+i*49
    cd.ellipse((x+1,363,x+38,400),fill='#b38d5e')
    cd.ellipse((x,360,x+37,397),fill=c,outline=INK,width=2)
    cd.ellipse((x+14,374,x+22,382),fill='#77583d')
rot=card.rotate(-1.6,resample=Image.Resampling.BICUBIC,expand=True)
shadow=Image.new('RGBA',(W,H),(0,0,0,0))
mask=rot.getchannel('A').filter(ImageFilter.GaussianBlur(12)).point(lambda v:int(v*.75))
shadow.paste('#1d120d',(int((W-rot.width)/2)+9,int((H-rot.height)/2)+13),mask)
cover.alpha_composite(shadow)
cover.alpha_composite(rot,(int((W-rot.width)/2),int((H-rot.height)/2)))
cover.convert('RGB').save(ROOT/'repository-cover.jpg',quality=90,optimize=True)
