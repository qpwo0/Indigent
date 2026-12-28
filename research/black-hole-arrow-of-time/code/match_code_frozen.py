
import numpy as np,sys,pickle,os
from multiprocessing import Pool
FR=np.arange(.1,.91,.05); T4=[(0,0,0),(0,0,1),(0,1,0),(0,1,1),(1,1,0),(1,1,1)]; C8=[(a,b,c) for a in (0,1) for b in (0,1) for c in (0,1)]
dt=1/32;L=512;tt=np.arange(-L,L)*dt;ix=-np.arange(L)%(4*L);gg=np.arange(L)*dt;n=8;ii=np.arange(n);rr=np.linspace(0,1,n)
def lin(u,a,b): return a+(b-a)*u
def ex(u,a,b): return a*(b/a)**u
def hump(u): 
    g=lambda p,w:(lambda x:x/x.sum())(np.exp(-(rr-p)**2/(2*w*w))+1e-6)
    return ex(u[0],.002,.6)*g(u[1],ex(u[2],.08,1.5))+ex(u[3],.0005,.6)*g(u[4],ex(u[5],.08,1.5))
def dl(u): a=ex(u,.3,3.3); return a**-.5,a**.5
def fp(u):
    f=ex(u[0],.02,1)*ex(u[1],3,200)**rr; q=ex(u[2],.4,3); amp=hump(u[3:9]); fm=np.sqrt(f[0]*f[-1]); c=ex(u[9],.003,.8)/fm*(f/fm)**(-lin(u[10],0,1.6)); tr=np.r_[0,np.cumsum(c[:-1])]; cu=lin(u[13],-4,4)*rr*(1-rr); s=np.exp(-lin(u[11],-1,5)*rr+cu);h=np.exp(lin(u[12],-1,5)*rr+cu); de=lin(u[14],0,1)
    k_=np.pi*f/q; w=2*np.pi*f*np.sqrt(np.maximum(0,1-1/(4*q*q))); F=np.where(ii[:,None]<=ii[None,:],np.exp(-de*(ii[None,:]-ii[:,None])),0.); G=amp[:,None,None]*F[:,:,None]*F[:,None,:]; dT=tr[:,None]-tr[None,:]
    def S(g): x=dT[None,:,:]+np.asarray(g,float).reshape(-1,1,1); a=np.abs(x)[:,None]; return np.einsum('ikm,gikm->gkm',G,np.exp(-k_[None,:,None,None]*a)*np.cos(w[None,:,None,None]*x[:,None]))
    return S,[s/s.sum(),h/h.sum()]
def comb(Q): return 3*np.array([Q[0],Q[1]+2*Q[2],Q[4]+2*Q[3],Q[5]])
def out(A,C,z,d):
    s,h=d; return np.r_[((A*np.array([s**3,s*s*h,s*h*h,h**3])[:,None])/z[1]**1.5).ravel(),C/z[1],z[0]*s*s/z[1],z[2]*h*h/z[1]]
def flow(u,g):
    S,W=fp(u); up,dn,ze=np.exp(S(g)),np.exp(S(-g)),np.exp(S([0.]))[0]
    if up.max()>50: raise ValueError
    def tr3(M): 
        P=[np.einsum('m,gkm->gk',W[c],M*0+M) for c in (0,1)]; return P
    Q=[]
    for a,b,c in T4:
        X=(W[a][:,None]*ze*W[b][None,:]); v=lambda M: np.einsum('kl,gkm,glm,m->g',X,M,M,W[c],optimize='greedy'); Q.append(v(up)-v(dn))
    C=np.einsum('k,m,gkm->g',W[0],W[1],up)-np.einsum('k,m,gkm->g',W[1],W[0],up); z=[W[a]@ze@W[b]-1 for a,b in ((0,0),(0,1),(1,1))]; return out(comb(Q),C,z,dl(u[15]))
def kinds(u):
    f=np.minimum(ex(u[0],.02,1)*ex(u[1],3,200)**rr,10); V=hump(u[3:9]); fm=np.sqrt(f[0]*f[-1]); de=np.clip(lin(u[9],-.1,.5)/fm*(f/fm)**(-lin(u[10],0,1.6)),-.5/f,1/f); N=ex(u[16],.05,40); a=np.minimum(np.sqrt(V/N*2),1.6); cs=ex(u[14],.3,3.5)*np.exp(lin(u[18],-1.5,1.5)*(rr-.5))
    for i in range(n):
        if V[i]<1e-5: continue
        rise=lin(u[11],.05,1.2)/f[i]/3; fall=rise*ex(u[12],.03,3); e=ex(u[13],.4,2.5); be=lin(u[17],.4,3); osc=lin(u[2],0,1.8)
        def K(t,r,d,s0,fi=f[i]): x=t-s0; return np.exp(-np.where(x<0,-x/r,x/d)**be)*np.cos(2*np.pi*fi*osc*x)
        yield N*f[i]*dt,(lambda t,a=a[i],c=cs[i],r=rise,d=fall,D=de[i],K=K:[np.exp(a*K(t,r,d,0))-1,np.exp(np.minimum(a*c,3)*K(t,r*e,d*e,D))-1])
def flare(u,g):
    F=lambda x:np.fft.rfft(x,4*L);I=lambda x:np.fft.irfft(x,4*L);LU=np.zeros((6,L));LD=np.zeros((6,L));cu=0;cd=0;z=np.zeros(3)
    for m,Uf in kinds(u):
        U=Uf(tt);FU=[F(x) for x in U];ct=[[m*I(np.conj(FU[i])*FU[j]) for j in (0,1)] for i in (0,1)];pr={(0,0):U[0]*U[0],(0,1):U[0]*U[1],(1,1):U[1]*U[1]};FP={k:F(x) for k,x in pr.items()}
        z+=m*np.array([pr[0,0].sum(),pr[0,1].sum(),pr[1,1].sum()]);cu=cu+ct[0][1][:L];cd=cd+ct[0][1][ix]
        for j,(p,q,c) in enumerate(T4):
            w=ct[p][c]+ct[q][c]+m*I(np.conj(FP[p,q])*FU[c]);b=m*pr[p,q].sum();LU[j]+=w[:L]+b;LD[j]+=w[ix]+b
    if max(LU.max(),LD.max(),z.max())>8: raise ValueError
    Q=np.exp(LU)-np.exp(LD);C=np.exp(cu)-np.exp(cd);it=lambda y:np.interp(g,gg,y);return out(comb([it(x) for x in Q]),it(C),np.exp(z)-1,dl(u[15]))
def triple(kd,u,pairs):
    o=[]
    if kd=='flow':
        S,W=fp(u);z=W[0]@np.exp(S([0.]))[0]@W[1]-1
        for g1,g2 in pairs:
            A,B,C=[np.exp(S([g]))[0] for g in (g1,g2,g2-g1)]
            for a,b,c in C8: o.append(np.einsum('k,l,m,kl,km,lm->',W[a],W[b],W[c],A,B,C,optimize='greedy')-W[a]@A@W[b]-W[a]@B@W[c]-W[b]@C@W[c]+2)
        return np.array(o),z,dl(u[15])
    LT=np.zeros((len(pairs)*8,4));z=0
    for m,Uf in kinds(u):
        U0=Uf(tt);z+=m*(U0[0]*U0[1]).sum();i=0
        for g1,g2 in pairs:
            U1,U2=Uf(tt+g1),Uf(tt+g2)
            for a,b,c in C8: x,y,w=U0[a],U1[b],U2[c];LT[i]+=[m*(x*y).sum(),m*(x*w).sum(),m*(y*w).sum(),m*(x*y*w).sum()];i+=1
    return np.exp(LT.sum(1))-np.exp(LT[:,:3]).sum(1)+2,np.exp(z)-1,dl(u[15])
DIM={'flow':16,'flare':19}
def job(a):
    ob,kd,seed,pop,gen=a;d=D[ob];g=FR/d['f0'];y=np.r_[d['mean'],d['z'][0],d['z'][2]];fn=flow if kd=='flow' else flare;r=np.random.default_rng(seed);nn=DIM[kd];Ci=d['Ci']
    def c2(u):
        try: v=fn(u,g)-y;x=v@Ci@v;return x if np.isfinite(x) else 1e12
        except Exception: return 1e12
    P=r.random((pop,nn));E=np.array([c2(p) for p in P])
    for G in range(gen):
        for i in range(pop):
            b=P[r.choice(np.argsort(E)[:max(2,pop//8)])];j,k=r.integers(0,pop,2);f_=r.uniform(.3,.9);v=P[i]+f_*(b-P[i])+f_*(P[j]-P[k]);v=np.where(v<0,P[i]/2,np.where(v>1,(1+P[i])/2,v));v=np.where(r.random(nn)<r.choice([.2,.6,.95]),v,P[i]);e=c2(v)
            if e<=E[i]:P[i],E[i]=v,e
    return ob,kd,seed,E.min(),P[E.argmin()]
if __name__=='__main__':
    D=pickle.load(open('even_in.pkl','rb'));jobs=pickle.load(open('jobs3.pkl','rb'))
    with Pool(4) as p:
        R=[]
        for x in p.imap_unordered(job,jobs):R.append(x);pickle.dump(R,open('out3.pkl','wb'))


# reading steps and prediction
def cur4(s,c,f0=None): # s,c counts per 1/64 s, windows of 1024
    g_=(s.sum(1)>0)&(c.sum(1)>0); s,c=s[g_],c[g_]
    fb,r=beat(s+c); f0=fb if f0 is None else f0
    if r<.1 or .9/f0>8: return None
    st=int(np.clip(2**np.floor(np.log2(max(64/(40*f0),1))),1,16)); W=1024//st; x=s.reshape(len(s),W,st).sum(2).astype(float);y=c.reshape(len(c),W,st).sum(2).astype(float); Nx,Ny=x.mean(1,keepdims=True),y.mean(1,keepdims=True); x=x/Nx;y=y/Ny
    L=np.maximum(1,np.round(FR/f0*64/st).astype(int)); q=np.array([((x-1)**2).mean()-(1/Nx).mean(),((x-1)*(y-1)).mean(),((y-1)**2).mean()-(1/Ny).mean()]); cxy=max(q[1],1e-9); A=np.zeros((len(x),4,17));C=np.zeros((len(x),17))
    for j,k in enumerate(L):
        d=x[:,k:]-x[:,:-k];e=y[:,k:]-y[:,:-k]; cc=(x[:,:-k]-1)*(y[:,k:]-1)-(y[:,:-k]-1)*(x[:,k:]-1); cm=cc.mean(1)
        A[:,0,j]=(d**3).mean(1);A[:,1,j]=3*(d*d*e).mean(1)-3*cm/Nx[:,0];A[:,2,j]=3*(d*e*e).mean(1)+3*cm/Ny[:,0];A[:,3,j]=(e**3).mean(1);C[:,j]=cm
    return f0,r,A/cxy**1.5,C/cxy,q/cxy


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


def predE(kd,u,f0):
    o=[]
    for P in (PAIR,PREV): v,z,(s,h)=se['triple'](kd,u,[(a/f0,b/f0) for a,b in P]); o.append(v*np.array([(s,h)[a]*(s,h)[b]*(s,h)[c] for _ in P for a,b,c in C8])/z**1.5)
    return o[0]-o[1][REV]
