def smooth(x,k): 
    k=int(max(k,1)); 
    if k==1: return x
    c=np.cumsum(np.pad(x,((0,0),(k//2+1,k-k//2-1)),'edge'),1); return (c[:,k:]-c[:,:-k])/k

def nz(x): x=x-x.mean(1,keepdims=True); return x/np.maximum(x.std(1,keepdims=True),1e-9)

def corl(a,b,L): # mean over window of a(t) b(t+L), L>=0, both standardised
    return (a[:,:a.shape[1]-L]*b[:,L:]).mean(1)

def beat8(A,B): 
    x=A/A.mean(1,keepdims=True)+B/B.mean(1,keepdims=True); x=x/2; nv=(1/A.mean(1)+1/B.mean(1))/4; y=x.reshape(-1,512) if len(x)%2==0 else x[:-1].reshape(-1,512); y=y/y.mean(1,keepdims=True); return clock(y,np.full(len(y),nv.mean()),.125,(1/32,3),np.random.default_rng(1))[0]

def five(A,B,ok_=None):
    g=(A.mean(1)>0)&(B.mean(1)>0); A,B=A[g],B[g]
    if ok_ is not None: o=ok_[g]; A=np.where(o,A,(A*o).sum(1,keepdims=True)/o.sum(1,keepdims=True));B=np.where(o,B,(B*o).sum(1,keepdims=True)/o.sum(1,keepdims=True))
    f0=beat8(A,B); P=1/f0/.125; NA,NB=A.mean(1,keepdims=True),B.mean(1,keepdims=True); x,y=A/NA,B/NB; F=[];nm=[]
    lg_=lambda z,N:np.log(np.maximum(z,.5/N))
    for fr in (.1,.4,1.):          # 1 statistics
        k=max(1,int(round(fr*P))); u,v=nz(lg_(smooth(x,k),NA*k)),nz(lg_(smooth(y,k),NB*k)); r=np.sign((u*v).mean()); F.append(r*(u*u*v-u*v*v).mean(1)); F.append(r*(u**3*v-u*v**3).mean(1)); nm+=['stat skew %.1f'%fr,'stat kurt %.1f'%fr]
    k=max(2,int(round(.5*P))); sx,sy=smooth(x,k),smooth(y,k); fx,fy=(x-sx)**2-1/NA*(sx),(y-sy)**2-1/NB*(sy); vx,vy=smooth(fx,k),smooth(fy,k); sX,sY,vX,vY=nz(sx),nz(sy),nz(vx),nz(vy)
    for fr in (0.,.25,.5,1.):      # 2 finance (delay) and 3 brain (0 delay)
        L=min(int(round(fr*P)),128); F.append(corl(sX,vY,L)-corl(sY,vX,L)); nm.append('strength %.2f'%fr)
        if L: F.append(corl(vX,vY,L)-corl(vY,vX,L)); nm.append('vol-vol %.2f'%fr)
    b=((x-1)*(y-1)).mean(); ax=max(((x-1)**2).mean()-(1/NA).mean(),1e-6); ay=max(((y-1)**2).mean()-(1/NB).mean(),1e-6); rB=(y-1)-b/ax*(x-1); rA=(x-1)-b/ay*(y-1); F.append((nz(rB**2)*sX).mean(1)-(nz(rA**2)*sY).mean(1)); nm.append('leftover strength')
    F.append((nz(rB)*nz((x-1)**2)).mean(1)-(nz(rA)*nz((y-1)**2)).mean(1)); nm.append('leftover shape')
    sdx,sdy=np.sqrt(ax),np.sqrt(ay)
    for fr in (.1,.2,.35,.5,.75):  # 4 turbulence
        L=min(max(1,int(round(fr*P))),128); p=(x[:,L:]-x[:,:-L])/sdx; q=(y[:,L:]-y[:,:-L])/sdy; F.append((p*p*q-p*q*q).mean(1)); nm.append('turb %.2f'%fr); F.append((p**3-q**3).mean(1)); nm.append('turb own %.2f'%fr)
    nl=len(F)
    for fr in (.05,.1,.2,.35,.5):  # 5 thermodynamics (lag-like)
        L=min(max(1,int(round(fr*P))),128); F.append(((x-1)[:,:-L]*(y-1)[:,L:]-(y-1)[:,:-L]*(x-1)[:,L:]).mean(1)/(sdx*sdy)); nm.append('thermo %.2f'%fr)
    F=np.array(F); mu=F.mean(1); se=F.std(1)/np.sqrt(F.shape[1])+1e-9
    if not NAMES: NAMES.extend(nm)
    return np.r_[np.clip(mu,-5,5),np.arcsinh(mu/se)].astype(np.float32)

def swap(X): Y=X.copy(); Y[:,:60]*=-1; Y[:,60:]=X[:,60:][:,PM]; return Y

def lgs(mm,X,c):
    f=lambda Q:(lambda p:np.log(np.clip(p,1e-6,1)/np.clip(1-p,1e-6,1)))(mm.predict_proba(Q[:,c])[:,1]); return (f(X)-f(swap(X)))/2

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

def feats(A,B,ok_=None):  # counts per 1/8 s; ok_: valid mask
    if ok_ is None: ok_=np.ones(A.shape,bool)
    m=ok_.astype(np.float32); c=m.sum(1,keepdims=True); NA=(A*m).sum(1,keepdims=True)/c; NB=(B*m).sum(1,keepdims=True)/c; g_=(NA[:,0]>0)&(NB[:,0]>0); A,B,m,NA,NB=A[g_],B[g_],m[g_],NA[g_],NB[g_]
    x=((A/NA-1)*m).astype(np.float32); y=((B/NB-1)*m).astype(np.float32); xx=((A/NA-1)**2-(A/NA)/NA)*m; yy=((B/NB-1)**2-(B/NB)/NB)*m; xy=x*y
    vx=max(xx.sum()/m.sum(),1e-7); vy=max(yy.sum()/m.sum(),1e-7); sx,sy=np.sqrt(vx),np.sqrt(vy); od=[];ev=[]
    Q=[(xx,x,sx**3),(xx,y,sx*sx*sy),(xy,x,sx*sx*sy),(xy,y,sx*sy*sy),(yy,x,sx*sy*sy),(yy,y,sy**3)]
    for g in GP:
        w=(m[:,:-g]*m[:,g:]).sum(1)+1e-9
        for u,v,nn in Q:
            p=(u[:,:-g]*v[:,g:]).sum(1)/w/nn; r=(v[:,:-g]*u[:,g:]).sum(1)/w/nn; od.append(p-r); ev.append((p+r)/2)
    Fz=[]
    for S_ in (od,ev):
        S_=np.array(S_); mu=S_.mean(1); se=S_.std(1)/np.sqrt(S_.shape[1])+1e-9; Fz+= [np.clip(mu,-3,3),np.arcsinh(mu/se)]
    return np.concatenate(Fz+[[np.log(sx),np.log(sy),np.log(NA.mean()),np.log(NB.mean()),np.log(len(x))]]).astype(np.float32)
