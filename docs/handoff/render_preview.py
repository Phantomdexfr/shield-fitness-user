import json,gzip,numpy as np
from PIL import Image,ImageDraw,ImageFont
import os
HERE=os.path.dirname(os.path.abspath(__file__));D=os.path.join(HERE,'../../public/atlas/')
meta=json.load(open(D+'meta2.json'));M=[]
for f in ('body','fit'):
    t=meta[f];raw=gzip.decompress(open(D+{'body':'body','fit':'fit2'}[f]+'.bin','rb').read())
    for m in t['meshes']:
        if m['k']=='Skin':continue
        q=np.frombuffer(raw,'<i2',m['v']*3,m['po']).reshape(-1,3).astype(float)
        P=(q+32767)*np.array(t['scale'])+np.array(t['lo'])
        I=np.frombuffer(raw,'<u2',m['t'],m['io']).reshape(-1,3).astype(int)
        M.append(dict(k=m['k'],s=m['s'],P=P,I=I))
HOT=('pectoralis major','deltoid','biceps brachii')
for m in M:
    P=m['P'];k=m['k'].lower();N=np.zeros_like(P);f=np.cross(P[m['I'][:,1]]-P[m['I'][:,0]],P[m['I'][:,2]]-P[m['I'][:,0]])
    for j in range(3):np.add.at(N,m['I'][:,j],f)
    m['N']=N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
    m['hot']=any(h in k for h in HOT)
    fan=next((h for h in ('pectoralis major','deltoid','latissimus','trapezius') if h in k),None)
    if fan:
        side=np.sign(P[:,0].mean())
        G=np.vstack([o['P'] for o in M if fan in o['k'].lower() and np.sign(o['P'][:,0].mean())==side])
        if fan=='deltoid':
            a=G[np.argsort(G[:,1])[:len(G)//30+3]].mean(0);d=P-a
            across=np.arctan2(d[:,2],d[:,0])*0.055
        else:
            key=np.abs(G[:,0])*(1 if fan!='trapezius' else -1)
            a=G[np.argsort(-key)[:len(G)//30+3]].mean(0);d=P-a
            across=np.arctan2(d[:,1],np.abs(d[:,0]))*0.11
        along=np.linalg.norm(d,axis=1)
    else:
        c=P.mean(0);_,_,V=np.linalg.svd(P-c,full_matrices=False);x=(P-c)@V[0];y=(P-c)@V[1];z=(P-c)@V[2]
        across=np.arctan2(z,y)*max(np.std(y),.008)*1.4;along=x
        if 'rectus abdominis' in k:across=P[:,0];along=P[:,1]
    a0,a1=along.min(),along.max()
    m['A']=np.stack([across,(along-a0)/(a1-a0+1e-9)],1)
W,H=760,900;S=2
def render(stri):
    w,h=W*S,H*S;Z=np.full((h,w),-1e9);ID=np.full((h,w),-1);NB=np.zeros((h,w,3));AB=np.zeros((h,w,2))
    scale=h/0.78;cx,cy=0,1.27
    for n,m in enumerate(M):
        P=m['P'];X=w/2+(P[:,0]-cx)*scale;Y=h/2-(P[:,1]-cy)*scale
        for t in m['I']:
            x=X[t];y=Y[t];area=(x[1]-x[0])*(y[2]-y[0])-(y[1]-y[0])*(x[2]-x[0])
            if area==0:continue
            x0=max(0,int(np.ceil(x.min())));x1=min(w-1,int(x.max()));y0=max(0,int(np.ceil(y.min())));y1=min(h-1,int(y.max()))
            if x0>x1 or y0>y1:continue
            gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1))
            u=((x[1]-gx)*(y[2]-gy)-(y[1]-gy)*(x[2]-gx))/area;v=((x[2]-gx)*(y[0]-gy)-(y[2]-gy)*(x[0]-gx))/area;q=1-u-v
            z=u*P[t[0],2]+v*P[t[1],2]+q*P[t[2],2]
            ok=(u>=-1e-4)&(v>=-1e-4)&(q>=-1e-4)&(z>Z[y0:y1+1,x0:x1+1])
            if not ok.any():continue
            yy,xx=gy[ok],gx[ok];Z[yy,xx]=z[ok];ID[yy,xx]=n
            B=np.stack([u[ok],v[ok],q[ok]],1);NB[yy,xx]=B@m['N'][t];AB[yy,xx]=B@m['A'][t]
    on=ID>=0;N=NB/(np.linalg.norm(NB,axis=2,keepdims=True)+1e-9);N[N[:,:,2]<0]*=-1
    hot=np.array([m['hot'] for m in M]+[False])[ID]&on
    ac,al=AB[:,:,0],AB[:,:,1]
    # fibre ridges: two frequencies plus a slow wobble so they don't look printed on
    wob=np.sin(al*9+ac*140)*.9
    r1=np.abs(np.sin(ac*np.pi/.0085+wob));r2=np.abs(np.sin(ac*np.pi/.0031+wob*2.3))
    height=r1**.45*.8+r2**.6*.2
    tendon=np.clip((np.abs(al-.5)-.37)/.12,0,1)
    amp=np.where(hot,1.0,.22)*(1-tendon*.7)*(1 if stri else 0)
    gy_,gx_=np.gradient(height)
    gy_[np.abs(gy_)>.5]=0;gx_[np.abs(gx_)>.5]=0
    N2=N+np.stack([-gx_*amp*4.5,gy_*amp*4.5,np.zeros_like(height)],2);N2/=np.linalg.norm(N2,axis=2,keepdims=True)+1e-9
    L=np.array([-.45,.6,.66]);L/=np.linalg.norm(L)
    dif=np.clip(N2@L,0,1);spec=np.clip(N2@((L+[0,0,1])/np.linalg.norm(L+[0,0,1])),0,1)**28
    rim=(1-np.clip(N[:,:,2],0,1))**2.5
    base=np.where(hot[...,None],np.array([222,170,48.]),np.array([74,72,68.]))
    if stri:
        base=np.where(hot[...,None],base*(1-tendon[...,None]*.55)+np.array([247,235,195.])*tendon[...,None]*.55,base)
    groove=1-amp*(1-height)*.6
    col=base*((.16+.95*dif)*groove)[...,None]+np.where(hot,150,55)[...,None]*spec[...,None]*np.array([1,.92,.7])+rim[...,None]*np.where(hot[...,None],np.array([150,110,30.]),np.array([95,78,35.]))
    # dark seams between muscles
    seam=((ID!=np.roll(ID,2,1))|(ID!=np.roll(ID,2,0)))&on
    col[seam]*=.45
    col[~on]=(13,12,10)
    return Image.fromarray(np.clip(col,0,255).astype(np.uint8)).resize((W,H),Image.LANCZOS)
a,b=render(False),render(True)
out=Image.new('RGB',(W*2+16,H+56),(13,12,10));out.paste(a,(0,56));out.paste(b,(W+16,56))
d=ImageDraw.Draw(out)
try:f=ImageFont.truetype('DejaVuSans-Bold.ttf',24)
except OSError:f=ImageFont.load_default()
d.text((24,16),'Smooth',font=f,fill=(154,147,130));d.text((W+40,16),'Striated',font=f,fill=(235,213,139))
out.save(os.path.join(HERE,'striation-rerender.png'))
