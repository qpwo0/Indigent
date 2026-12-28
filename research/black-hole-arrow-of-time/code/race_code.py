# The race: best designed flare against best flow, and the prediction test

import numpy as np,sys,pickle,time,os
from multiprocessing import Pool
os.environ['OMP_NUM_THREADS']='1'
FR=np.arange(.1,.91,.05); D=pickle.load(open('race_in.pkl','rb')); T4=[(0,0,0),(0,0,1),(0,1,0),(0,1,1),(1,1,0),(1,1,1)]
dt=1/32; L=512; tt=np.arange(-L,L)*dt; ix=-np.arange(L)%(4*L); gg=np.arange(L)*dt
def Rf(f,q,a,t): k=np.pi*f/q; return a*np.exp(-k*np.abs(t))*np.cos(2*np.pi*f*np.sqrt(max(0,1-1/(4*q*q)))*t)
def lin(u,a,b): return a+(b-a)*u
def ex(u,a,b): return a*(b/a)**u
def comb(Q): return 3*np.array([Q[0],Q[1]+2*Q[2],Q[4]+2*Q[3],Q[5]])
def out(A,C,z,a):
    s,h=a**-.5,a**.5; A=A*np.array([s**3,s*s*h,s*h*h,h**3])[:,None]; return np.r_[(A/z[1]**1.5).ravel(),C/z[1],z[0]*s*s/z[1],z[2]*h*h/z[1]]
def flow(u,g,n=4):
    f=ex(u[0],.03,4)*np.cumprod(np.r_[1,ex(u[1:n],1.05,4)]); q=ex(u[n],.5,4); amp=ex(u[n+1:2*n+1],.001,.4); tr=np.r_[0,np.cumsum(ex(u[2*n+1:3*n],.003,.6)/f[:-1])]; w=np.r_[1,ex(u[3*n:4*n-1],.1,10)]; r=np.linspace(0,1,n); s=w*np.exp(-lin(u[4*n-1],0,4)*r);h=w*np.exp(lin(u[4*n],0,4)*r); s=s/s.sum();h=h/h.sum(); W=np.array([s,h])
    dT=tr[:,None]-tr[None,:]; mi=np.minimum.outer(np.arange(n),np.arange(n))
    def Sm(t): cs=np.cumsum([Rf(f[i],q,amp[i],t) for i in range(n)],0); return np.take_along_axis(cs,np.broadcast_to(mi[None,...,None] if t.ndim==3 else mi[None],(1,)+t.shape),0)[0]
    up=np.exp(Sm(dT[:,:,None]+g));dn=np.exp(Sm(dT[:,:,None]-g));ze=np.exp(Sm(dT))
    Q=[np.einsum('k,l,m,kl,kmg,lmg->g',W[a],W[b],W[c],ze,up,up,optimize=PA)-np.einsum('k,l,m,kl,kmg,lmg->g',W[a],W[b],W[c],ze,dn,dn,optimize=PA) for a,b,c in T4]
    C=np.einsum('k,m,kmg->g',s,h,up)-np.einsum('k,m,kmg->g',h,s,up); z=[W[a]@ze@W[b]-1 for a,b in ((0,0),(0,1),(1,1))]; return out(comb(Q),C,z,ex(u[4*n+1],.4,2.5))
PA=['einsum_path',(0,3),(0,4),(0,2,3),(0,1)]
PA='greedy'
def flare(u,g):
    F=lambda x:np.fft.rfft(x,4*L); I=lambda x:np.fft.irfft(x,4*L); LU=np.zeros((6,L));LD=np.zeros((6,L));cu=0;cd=0;z=np.zeros(3)
    for v in u[:33].reshape(3,11):
        f=ex(v[0],.03,8); rise=lin(v[1],.05,1.2)/f/3; fall=rise*ex(v[2],.03,3); be=lin(v[3],.4,3); osc=lin(v[4],0,1.8); de=lin(v[5],-.1,.4)/f; e=np.array([ex(v[6],.4,2.5),ex(v[7],.4,2.5)]); cs=ex(v[8],.3,3.5); m=ex(v[9],.05,40)*f*dt; a=ex(v[10],.01,1.5)
        def K(r,d,s0):
            x=tt-s0; return np.exp(-np.where(x<0,-x/r,x/d)**be)*np.cos(2*np.pi*f*osc*x)
        U=[np.exp(a*K(rise,fall,0))-1,np.exp(np.minimum(a*cs,3)*K(rise*e[0],fall*e[1],de))-1]; FU=[F(x) for x in U]; ct=[[m*I(np.conj(FU[i])*FU[j]) for j in (0,1)] for i in (0,1)]; pr={(0,0):U[0]*U[0],(0,1):U[0]*U[1],(1,1):U[1]*U[1]}; FP={k:F(x) for k,x in pr.items()}
        z+=m*np.array([pr[0,0].sum(),pr[0,1].sum(),pr[1,1].sum()]); cu=cu+ct[0][1][:L];cd=cd+ct[0][1][ix]
        for j,(p,q,c) in enumerate(T4):
            w=ct[p][c]+ct[q][c]+m*I(np.conj(FP[p,q])*FU[c]); b=m*pr[p,q].sum(); LU[j]+=w[:L]+b;LD[j]+=w[ix]+b
    if max(np.max(LU),np.max(LD),z.max())>8: raise ValueError
    Q=np.exp(LU)-np.exp(LD); C=np.exp(cu)-np.exp(cd); it=lambda y:np.interp(g,gg,y); return out(comb([it(x) for x in Q]),it(C),np.exp(z)-1,ex(u[33],.4,2.5))
DIM={'flow':18,'flare':34}
def job(a):
    ob,kd,seed,pop,gen,ini=a; d=D[ob]; g=FR/d['f0']; y=np.r_[d['mean'],d['z'][0],d['z'][2]]; fn=flow if kd=='flow' else flare; r=np.random.default_rng(seed); n=DIM[kd]; Ci=d['Ci']
    def c2(u):
        try: v=fn(u,g)-y; x=v@Ci@v; return x if np.isfinite(x) else 1e12
        except Exception: return 1e12
    P=r.random((pop,n)); P[:len(ini)]=ini; E=np.array([c2(p) for p in P])
    for G in range(gen):
        for i in range(pop):
            b=P[r.choice(np.argsort(E)[:max(2,pop//8)])]; j,k=r.integers(0,pop,2); f_=r.uniform(.3,.9); v=P[i]+f_*(b-P[i])+f_*(P[j]-P[k]); v=np.where(v<0,P[i]/2,np.where(v>1,(1+P[i])/2,v)); v=np.where(r.random(n)<r.choice([.2,.6,.95]),v,P[i]); e=c2(v)
            if e<=E[i]: P[i],E[i]=v,e
    return ob,kd,seed,E.min(),P[E.argmin()],E.tolist()
if __name__=='__main__':
    jobs=pickle.load(open(sys.argv[1],'rb'))
    with Pool(4) as p:
        R=[]
        for x in p.imap_unordered(job,jobs): R.append(x); pickle.dump(R,open(sys.argv[2],'wb'))
    print('finished')


# prediction test
def flow3(u,pairs,n=4,raw=False):
    ex,lin=sp['ex'],sp['lin']; f=ex(u[0],.03,4)*np.cumprod(np.r_[1,ex(u[1:n],1.05,4)]); q=ex(u[n],.5,4); amp=ex(u[n+1:2*n+1],.001,.4); tr=np.r_[0,np.cumsum(ex(u[2*n+1:3*n],.003,.6)/f[:-1])]; w=np.r_[1,ex(u[3*n:4*n-1],.1,10)]; r=np.linspace(0,1,n); s=w*np.exp(-lin(u[4*n-1],0,4)*r);h=w*np.exp(lin(u[4*n],0,4)*r); W=[s/s.sum(),h/h.sum()]
    dT=tr[:,None]-tr[None,:]; mi=np.minimum.outer(np.arange(n),np.arange(n)); S=lambda g: np.take_along_axis(np.cumsum([sp['Rf'](f[i],q,amp[i],dT+g) for i in range(n)],0),mi[None],0)[0]
    z=W[0]@np.exp(S(0))@W[1]-1; o=[]
    for g1,g2 in pairs:
        A,B,C=np.exp(S(g1)),np.exp(S(g2)),np.exp(S(g2-g1))
        for a,b,c in C8:
            t=np.einsum('k,l,m,kl,km,lm->',W[a],W[b],W[c],A,B,C); o.append(t if raw else t-W[a]@A@W[b]-W[a]@B@W[c]-W[b]@C@W[c]+2)
    return np.array(o),z,dz(u[4*n+1])


def flare3(u,pairs,raw=False):
    ex,lin=sp['ex'],sp['lin']; tt=sp['tt'];dt_=sp['dt']; LT=np.zeros((len(pairs)*8,4)); z=0
    for v in u[:33].reshape(3,11):
        f=ex(v[0],.03,8); rise=lin(v[1],.05,1.2)/f/3; fall=rise*ex(v[2],.03,3); be=lin(v[3],.4,3); osc=lin(v[4],0,1.8); de=lin(v[5],-.1,.4)/f; e=(ex(v[6],.4,2.5),ex(v[7],.4,2.5)); cs=ex(v[8],.3,3.5); m=ex(v[9],.05,40)*f*dt_; a=ex(v[10],.01,1.5)
        K=lambda t,r,d,s0:(lambda x:np.exp(-np.where(x<0,-x/r,x/d)**be)*np.cos(2*np.pi*f*osc*x))(t-s0)
        U=lambda t:[np.exp(a*K(t,rise,fall,0))-1,np.exp(np.minimum(a*cs,3)*K(t,rise*e[0],fall*e[1],de))-1]; U0=U(tt); z+=m*(U0[0]*U0[1]).sum(); i=0
        for g1,g2 in pairs:
            U1,U2=U(tt+g1),U(tt+g2)
            for a_,b_,c_ in C8: x,y,w=U0[a_],U1[b_],U2[c_]; p1,p2,p3=m*(x*y).sum(),m*(x*w).sum(),m*(y*w).sum(); LT[i]+=[p1,p2,p3,m*(x*y*w).sum()]; i+=1
    E=np.exp(LT[:,:3]); T=np.exp(LT.sum(1)); return (T if raw else T-E.sum(1)+2),np.exp(z)-1,dz(u[33])


def pred(kd,u,f0):
    v,z,(s,h)=(flow3 if kd=='flow' else flare3)(u,[(a/f0,b/f0) for a,b in PAIR]); return v*np.array([ (s if a==0 else h)*(s if b==0 else h)*(s if c==0 else h) for _ in PAIR for a,b,c in C8])/z**1.5


def trip(s,c,f0):
    g_=(s.sum(1)>0)&(c.sum(1)>0); s,c=s[g_],c[g_]; st=int(np.clip(2**np.floor(np.log2(max(64/(40*f0),1))),1,16)); W=1024//st; V=[]
    for q in (s,c): x=q.reshape(len(q),W,st).sum(2).astype(float); V.append(x/x.mean(1,keepdims=True)-1)
    cxy=max((V[0]*V[1]).mean(),1e-9); o=[]
    for a_,b_ in PAIR:
        i,j=[max(1,int(round(z/f0*64/st))) for z in (a_,b_)]; j=max(j,i+1); n=W-j
        for a,b,c_ in C8: o.append((V[a][:,:n]*V[b][:,i:i+n]*V[c_][:,j:j+n]).mean(1))
    return np.array(o).T/cxy**1.5


def tripA(s,c,f0,P=PAIR):
    global PAIR; o=PAIR; PAIR=P
    try: return trip(s,c,f0)
    finally: PAIR=o


def predO(kd,u,f0):
    global PAIR; a=pred(kd,u,f0); o=PAIR; PAIR=PREV; 
    try: b=pred(kd,u,f0)
    finally: PAIR=o
    return a-b[REV]


def sim_flow(u,N,r,n=4):
    ex,lin=sp['ex'],sp['lin']; f=ex(u[0],.03,4)*np.cumprod(np.r_[1,ex(u[1:n],1.05,4)]); q=ex(u[n],.5,4); amp=ex(u[n+1:2*n+1],.001,.4); tr=np.r_[0,np.cumsum(ex(u[2*n+1:3*n],.003,.6)/f[:-1])]; w=np.r_[1,ex(u[3*n:4*n-1],.1,10)]; rr_=np.linspace(0,1,n); s=w*np.exp(-lin(u[4*n-1],0,4)*rr_);h=w*np.exp(lin(u[4*n],0,4)*rr_); s/=s.sum();h/=h.sum(); ns=[gp(f[i],q,amp[i],N,r) for i in range(n)]; x=0;y=0
    for k in range(n): lo=sum(np.roll(ns[i],int(round(tr[k]*64))) for i in range(k+1)); z=np.exp(lo-amp[:k+1].sum()/2); x=x+s[k]*z;y=y+h[k]*z
    return x,y,dz(u[4*n+1])


def sim_flare(u,N,r):
    ex,lin=sp['ex'],sp['lin']; t=(np.arange(N)-N//2)/64; X=0;Y=0;bx=0;by=0
    for v in u[:33].reshape(3,11):
        f=ex(v[0],.03,8); rise=lin(v[1],.05,1.2)/f/3; fall=rise*ex(v[2],.03,3); be=lin(v[3],.4,3); osc=lin(v[4],0,1.8); de=lin(v[5],-.1,.4)/f; e=(ex(v[6],.4,2.5),ex(v[7],.4,2.5)); cs=ex(v[8],.3,3.5); lam=ex(v[9],.05,40)*f; a=ex(v[10],.01,1.5)
        def K(R,D,s0): x=t-s0; return np.exp(-np.where(x<0,-x/R,x/D)**be)*np.cos(2*np.pi*f*osc*x)
        ks,kh=a*K(rise,fall,0),np.minimum(a*cs,3)*K(rise*e[0],fall*e[1],de); ev=np.fft.rfft(r.poisson(lam/64,N)); X=X+np.fft.irfft(ev*np.fft.rfft(np.fft.ifftshift(ks)),N);Y=Y+np.fft.irfft(ev*np.fft.rfft(np.fft.ifftshift(kh)),N); bx+=lam/64*(np.exp(ks)-1).sum();by+=lam/64*(np.exp(kh)-1).sum()
    return np.exp(X-bx),np.exp(Y-by),dz(u[33])
