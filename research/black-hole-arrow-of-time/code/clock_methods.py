import numpy as np,re,os
BI=[np.float64(0.1), np.float64(0.15), np.float64(0.2), np.float64(0.3), np.float64(0.4), np.float64(0.5)]
BOu=[np.float64(0.6), np.float64(0.7), np.float64(0.8), np.float64(0.9)]
BI,BOu=np.array(BI),np.array(BOu)
def fitscol(p,want,ext):
    import gzip; t=(gzip.open(p) if p.endswith('gz') else open(p,'rb')).read(); i=0
    while i<len(t):
        H={}
        while True:
            b=t[i:i+2880]; i+=2880; done=False
            for j in range(0,2880,80):
                c=b[j:j+80].decode('latin1')
                if c.startswith('END     ') or c.strip()=='END': done=True;break
                if c[8:9]=='=':
                    v=c[10:].strip(); H[c[:8].strip()]=v[1:].split("'")[0].strip() if v.startswith("'") else v.split('/')[0].strip()
            if done or not b: break
        na=int(H.get('NAXIS',0)); n=1 if na else 0
        for k in range(1,na+1): n*=int(H[f'NAXIS{k}'])
        sz=abs(int(H.get('BITPIX',8)))//8*(n+int(H.get('PCOUNT',0) or 0)); 
        if H.get('EXTNAME','').upper().startswith(ext):
            W_={'L':1,'X':1,'B':1,'A':1,'I':2,'J':4,'K':8,'E':4,'D':8}; ty={'E':'>f4','D':'>f8','J':'>i4','I':'>i2','K':'>i8'}; off=0; dt_=[]
            for k in range(1,int(H['TFIELDS'])+1):
                f=re.match(r'(\d*)([A-Z])',H[f'TFORM{k}']); r=int(f[1] or 1); nm=H.get(f'TTYPE{k}','').upper()
                if nm in want: dt_.append((nm,ty[f[2]],off))
                off+=r*W_[f[2]]
            rows=int(H['NAXIS2']); wd=int(H['NAXIS1']); a=np.frombuffer(t[i:i+rows*wd],dtype=np.dtype({'names':[d[0] for d in dt_],'formats':[d[1] for d in dt_],'offsets':[d[2] for d in dt_],'itemsize':wd})); return {k:a[k].astype(float) for k in a.dtype.names},H
        i+=(sz+2879)//2880*2880
    return None,None

def grid(t,y,e,step,W,bursts=False,para=False):
    g=np.isfinite(t)&np.isfinite(y)&(np.isfinite(e)); t,y,e=t[g],y[g],e[g]; o=np.argsort(t); t,y,e=t[o],y[o],e[o]; k=np.round((t-t[0])/step).astype(int); out=[];er=[]; i=0; 
    brk=np.r_[0,np.where(np.diff(k)!=1)[0]+1,len(k)]
    for a,b in zip(brk[:-1],brk[1:]):
        for j in range(a,b-W+1,W): out.append(y[j:j+W]);er.append(e[j:j+W])
    if not out: return None,None
    X=np.array(out);E_=np.array(er); m=X.mean(1); ok=m>0
    if bursts: ok&=(X.max(1)<4*m)&(m<1.5*np.median(m))
    X,E_,m=X[ok],E_[ok],m[ok]; 
    if len(X)<6: return None,None
    x=X/m[:,None]; 
    if para: u=np.linspace(-1,1,W); A=np.vander(u,3); x=x-(A@np.linalg.lstsq(A,x.T,rcond=None)[0]).T+1
    return x,((E_/m[:,None])**2).mean(1)

def clock(x,nv,step,fr,rg):
    W=x.shape[1]; w_=np.hanning(W); P=(np.abs(np.fft.rfft((x-1)*w_,axis=1))**2).mean(0)[1:]*2*step/(w_**2).sum()-2*step*nv.mean(); f=np.arange(1,W//2+1)/(W*step); e=np.geomspace(fr[0],fr[1],25); m=[];fc=[]
    for a,b in zip(e[:-1],e[1:]):
        q=(f>=a)&(f<b)
        if q.any(): m.append((f[q]*P[q]).mean());fc.append(np.sqrt(a*b))
    f0=fc[int(np.argmax(np.convolve(np.pad(m,1,'edge'),[.25,.5,.25],'valid')))]; rms=np.sqrt(max(((x-1)**2).mean()-nv.mean(),0)); R=[]
    for lo,hi in ((.1,.5),(.6,.9)):
        g=[k for k in range(1,W//2) if lo<=k*step*f0<=hi]; g=sorted({g[int(j)] for j in np.linspace(0,len(g)-1,min(8,len(g)))}) if g else []
        if not g: R.append((np.nan,np.nan)); continue
        c3=np.array([((x[:,k:]-x[:,:-k])**3).mean(1) for k in g]);c2=np.array([((x[:,k:]-x[:,:-k])**2).mean(1)-2*nv for k in g]); st=lambda q:np.mean(c3[:,q].mean(1)/np.maximum(c2[:,q].mean(1),1e-9)**1.5); R.append((st(np.arange(len(x))),np.std([st(rg.integers(0,len(x),len(x))) for _ in range(150)])))
    return f0,rms,R

def groups(F,k=8): n=max(1,len(F)//k); return np.array([q.mean(0) for q in np.array_split(F,n)]) 

def bbb(x,step,f0): # x: windows x bins around 1 ; scores of single beats, per window
    W=x.shape[1]; Up=max(1,int(np.ceil(16*f0*step))); n=W*Up; F=np.fft.rfft(x-1,axis=1); f=np.fft.rfftfreq(W,step); wide=(f>=.5*f0)&(f<=3*f0); nar=(f>=.5*f0)&(f<=1.5*f0); a=np.fft.irfft(F*wide,n,axis=1);b=np.fft.irfft(F*nar,n,axis=1); out=[]
    for A,B in zip(a,b):
        s=B>0; e=np.r_[0,np.where(np.diff(s))[0]+1,n]; pts=[]
        for i,j in zip(e[1:-2],e[2:-1]): seg=A[i:j]; pts.append((s[i],i+(seg.argmax() if s[i] else seg.argmin())))
        q=[]
        for k in range(1,len(pts)-1):
            if pts[k][0]: r=pts[k][1]-pts[k-1][1]; d=pts[k+1][1]-pts[k][1]; q.append((r-d)/(r+d) if r+d>0 else 0.)
        out.append((np.sum(q),len(q)))
    return np.array(out,float)

def rule(x,s3,step,f0):
    y=x-1; W=y.shape[1]
    def As(fr): L=sorted({int(np.clip(round(v/f0/step),1,W//2)) for v in fr}); return np.mean([((y[:,k:]-y[:,:-k])**3).mean(1)/s3 for k in L],0)
    return As(BOu)-As(BI)

def pr2(p):
    try:
        d,H=fitscol(p,('TIME','RATE','ERROR'),'RATE')
        if d is None or abs(float(H.get('TIMEDEL',0))-.125)>1e-6: return None
        x5,nv5=grid(d['TIME'],d['RATE'],d['ERROR'],.125,512,bursts=True)
        if x5 is None: return None
        f0,rms,R=clock(x5,nv5,.125,(1/32,3),np.random.default_rng(1))
        if rms<.10: return None
        x=x5.reshape(-1,256); x=x/x.mean(1,keepdims=True); s3=max(((x-1)**2).mean()-nv5.mean(),1e-6)**1.5; return os.path.basename(p).split('_')[0],f0,len(x5),R,bbb(x5,.125,f0),groups(np.clip(rule(x,s3,.125,f0),-20,20)[:,None])[:,0]
    except Exception as e: return ('ERR',repr(e))

def recboot(v,w,nb=2000):
    v,w=np.asarray(v,float),np.asarray(w,float); g=np.isfinite(v)&(w>0); v,w=v[g],w[g]
    if len(v)<2: return (v[0] if len(v) else np.nan),np.nan
    q=rg.integers(0,len(v),(nb,len(v))); return (v*w).sum()/w.sum(),np.std((v[q]*w[q]).sum(1)/w[q].sum(1))
