# Parts used to make, train and apply the direction recogniser
import numpy as np, pandas as pd
GP=[1, 2, 3, 4, 6, 8, 12, 16, 24, 32]
def draw(seed,mode=None):
    q=np.random.default_rng(seed); n=q.integers(4,13); f0=10**q.uniform(-2,-.3); f=np.geomspace(f0,min(f0*10**q.uniform(.8,3),20),n); dl=np.log(f[1]/f[0])
    up=q.random()<.5; f=f if up else f[::-1]
    x=np.linspace(0,1,n); s=q.uniform(.04,.28)*np.sqrt(8/n)*np.exp(q.uniform(-1,1)*x)*np.exp(q.normal(0,.2,n))
    d=(2/3)*dl/np.minimum(f[1:],f[:-1]*1e9)*10**q.uniform(-1.3,.5); d=np.r_[0,np.minimum(d/h_,BUFD)].round().astype(np.int32); d=np.maximum(d,0)
    damp=np.full(n,q.choice([1.,q.uniform(.8,1)])); base=q.uniform(-3,4); gap_=q.uniform(.7,5); bump=lambda:q.normal(0,.3,n)
    wA=np.exp((base-gap_/2)*x+bump()); wB=np.exp((base+gap_/2)*x+bump()); wA/=wA.sum(); wB/=wB.sum()
    cA,cB=[q.choice([0,q.uniform(0,.8)],p=[.4,.6]) for _ in 'ab']; eAB=q.uniform(0,.5) if q.random()<.3 else 0; eBA=q.uniform(0,.5) if q.random()<.3 else 0; de=int(10**q.uniform(0,1.5))
    qp=q.random()<.5; qf=2*np.pi*10**q.uniform(-1,.5)*h_ if qp else 0.; qa=10**q.uniform(-1.5,-.2); qA,qB=qa*q.uniform(.3,1),qa*q.uniform(.3,1); qh=q.uniform(0,.5); mx=.95/(1+qh); qA,qB=min(qA,mx),min(qB,mx)
    fl_=q.random()<.25; tr,tf=[np.exp(-h_/10**q.uniform(-1.5,.3)) for _ in 'ab']; sr=10**q.uniform(-1,1)*h_ if fl_ else 0.; sa=q.uniform(.05,1.)/max(np.sqrt(sr/h_),.3); sA,sB=q.uniform(0,1,2)
    rA=10**q.uniform(1.5,3.9)/8; rB=rA*10**q.uniform(-.7,.7); nw=int(q.choice([40,70,100,150,250])); 
    return dict(nb=nw*256,nz=n,a=np.exp(-2*np.pi*f*h_),s=s,d=d,damp=damp,wA=wA,wB=wB,cA=cA,cB=cB,eAB=eAB,eBA=eBA,de=de,qf=qf,qA=qA,qB=qB,qph=q.uniform(-1,1),qh=qh,qhp=q.uniform(0,6.28),qj=q.uniform(0,3),sr=sr,sa=sa,tr=tr,tf=tf,sA=sA,sB=sB,rA=rA,rB=rB),up

def run2(p,seed,pw=0.,pd_=0):
    A=np.empty(p['nb']);B=np.empty(p['nb']); c=lambda v:np.ascontiguousarray(v,dtype=np.float64)
    lib2.sim(p['nb'],SUB,int(p['nz']),c(p['a']),c(p['s']),p['d'],c(p['damp']),c(p['wA']),c(p['wB']),p['cA'],p['cB'],p['eAB'],p['eBA'],p['de'],p['qf'],p['qA'],p['qB'],p['qph'],p['qh'],p['qhp'],p['qj'],p['sr'],p['sa'],p['tr'],p['tf'],p['sA'],p['sB'],p['rA'],p['rB'],seed,A,B,pw,int(pd_)); return A.reshape(-1,256),B.reshape(-1,256)

def null(i):  # one light, two colours that respond with different strength, tiny lag either way: no colour comes from a later zone
    p,u=draw(10**7+i); q=np.random.default_rng(5*10**8+i); pw=q.uniform(.4,2.5); return feats(*run2(p,i+1,pw,q.integers(-2,3))),pw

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

def lg(m,X,cols): 
    f=lambda Q:np.log(np.clip(m.predict_proba(Q[:,cols])[:,1],1e-6,1-1e-6)/np.clip(m.predict_proba(Q[:,cols])[:,0],1e-6,1)); return (f(X)-f(X[:,PM]))/2   # >0 : B is later

def train2(cols,seed=0,iters=700):
    X=np.vstack([XF[:NF],XQ[:NQ]]); lab=np.r_[np.ones(NF),np.random.default_rng(seed).integers(0,2,NQ)]
    Z=np.vstack([X,X[:,PM]])[:,cols]; y=np.r_[lab,1-lab]; return HGB(max_iter=iters,learning_rate=.05,max_leaf_nodes=31,min_samples_leaf=60,l2_regularization=2.,random_state=seed).fit(Z,y)

def binned(p,bands=(1,3)):
    a=pd.read_csv(p,skiprows=1).values.astype(np.int64); a=a[np.argsort(a[:,0])]; k=a[:,0]-a[0,0]; n=(k[-1]+8)//8*8; pres=np.zeros(n); pres[k]=1; pc=pres.reshape(-1,8).sum(1); okk=pc>=(7 if a[:,1:].sum(1).mean()>8 else 1); s=okk.copy()
    for q in range(1,9): s[q:]&=okk[:-q]; s[:-q]&=okk[q:]
    o=[]
    for b in bands: c=np.zeros(n); np.add.at(c,k,a[:,b]); o.append(c.reshape(-1,8).sum(1))
    N=len(s)//256; S=s[:N*256].reshape(N,256); g=S.mean(1)>=.8; return [x[:N*256].reshape(N,256)[g] for x in o]+[S[g]]

def cool(p):
    s,h,ok1=binned(p,(1,3)); 
    if s.sum()>=.1*h.sum(): return s,h,ok1,'0.5-1'
    s,h,ok1=binned(p,(2,3)); return s,h,ok1,'1-2'

def units(items): # items: list of (name,s,h,ok) of one object in time order -> units of 60-250 windows
    o=[];cur=None
    for n_,s,h,k in items:
        if len(s)>250:
            for j,ix in enumerate(np.array_split(np.arange(len(s)),int(np.ceil(len(s)/250)))): o.append((f'{n_} part {j+1}',s[ix],h[ix],k[ix]))
            continue
        cur=(n_,s,h,k) if cur is None else (cur[0]+'+'+n_,np.vstack([cur[1],s]),np.vstack([cur[2],h]),np.vstack([cur[3],k]))
        if len(cur[1])>=60: o.append(cur);cur=None
    if cur is not None and len(cur[1])>=30: o.append(cur)
    return o

def judge(byobj):
    R={}
    for k,it in byobj.items():
        U=units(it); v=lg(m,np.array([feats(a,b,c) for _,a,b,c in U]),cols) if U else np.array([]); R[k]=[(u[0],len(u[1]),float(x)) for u,x in zip(U,v)]
        hot=np.sum(v>T9);coo=np.sum(v<-T9); verdict='hot later' if hot and not coo else 'cool later' if coo and not hot else 'contradiction' if hot and coo else 'cannot tell'; print(k,verdict,'| sure hot',hot,'sure cool',coo,'of',len(v),[f'{x:+.1f}' for x in v])
    return R
