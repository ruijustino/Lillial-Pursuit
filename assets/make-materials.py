"""Deterministic procedural tabletop/paper textures; no generative imagery."""
from pathlib import Path
from PIL import Image, ImageFilter
import numpy as np
out=Path(__file__).parent
rng=np.random.default_rng(42)
w,h=1440,1000
Y,X=np.mgrid[0:h,0:w].astype(np.float32)
# Long, slightly rippled grain that follows the planks across the table.
wood=np.zeros((h,w,3), np.float32)
base=np.array([103,63,38],np.float32)
for i in range(5):
    start=int(h*i/5); end=int(h*(i+1)/5)
    y=Y[start:end]-start; x=X[start:end]
    shift=9*np.sin(x/370+i*.6)+2.4*np.sin(x/105+.9*i)+.85*np.sin(x/35+2*i)
    g1=np.sin((y+shift)*.65+np.sin(x/180)*.75)
    g2=np.sin((y+shift)*2.1+np.sin(x/42)*.5)
    g3=np.sin((y+shift)*.11+.4*i)
    g4=np.sin((y+shift)*.03+np.sin(x/420))
    noise=rng.normal(0,1.8,y.shape)
    # Soft tonal variation with subtle grain instead of high-contrast artificial lines.
    v=g1*2+g2*1.1+g3*5+g4*4+noise+[5,-7,4,-3,1][i]
    seam=np.minimum(y, (end-start-1)-y)
    v-=np.exp(-seam/1.1)*34
    v+=np.exp(-(seam-2.7)**2/1.8)*5
    wood[start:end]=base+v[...,None]*np.array([1.45,1.1,.75])
# Localized long grain marks and slightly irregular grain shading.
low=Image.fromarray(np.uint8(rng.integers(30,220,(30,65))))
low=np.array(low.resize((w,h),Image.Resampling.BICUBIC),np.float32)
wood+=(low-125)[...,None]*np.array([.055,.043,.028])
Image.fromarray(np.clip(wood,0,255).astype('uint8'),'RGB').save(out/'wood-table.jpg',quality=86,optimize=True)
# Translucent warm fibres and tiny flecks over solid paper colours.
n=240
noise=rng.normal(0,1,(n,n)); alpha=np.clip(np.abs(noise)*9,0,38).astype('uint8')
rgb=np.empty((n,n,4),dtype='uint8'); rgb[:,:,:3]=np.where(noise[...,None]>0,255,41); rgb[:,:,3]=alpha
for _ in range(120):
    x,y=rng.integers(0,n,2);rgb[y,x,0:3]=[69,49,32];rgb[y,x,3]=int(rng.integers(6,23))
Image.fromarray(rgb,'RGBA').save(out/'paper-fibres.png',optimize=True)
