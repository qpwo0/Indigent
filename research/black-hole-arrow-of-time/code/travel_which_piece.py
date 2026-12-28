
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

def gen(u,mode):
    S0,W=fp(u); off=[np.zeros(n),np.zeros(n)]; zi=[ii,ii]; w=[W[0],W[1]]; g=[1.,1.]
    x=u[16:]
    if mode=='echo':
        e=lin(x[0],0,.9); f=ex(u[0],.02,1); tau=ex(x[1],.002,.6)
        zi[0]=np.r_[ii,ii]; w[0]=np.r_[(1-e)*W[0],e*W[1]]; off[0]=np.r_[np.zeros(n),np.full(n,tau)]
    if mode=='power': g=[ex(x[0],.25,4),ex(x[1],.25,4)]
    if mode=='delay': off[1]=np.full(n,ex(x[0],.002,.6))
    return zi,w,off,g
def fp_parts(u,mode):
    f=ex(u[0],.02,1)*ex(u[1],3,200)**rr; q=np.full(n,ex(u[2],.4,3)); amp=hump(u[3:9]); 
    if mode=='two': 
        q2=ex(u[16],.4,12); h1=ex(u[3],.002,.6)*(lambda z:z/z.sum())(np.exp(-(rr-u[4])**2/(2*ex(u[5],.08,1.5)**2))+1e-6); s=h1/amp; q=np.exp(s*np.log(q)+(1-s)*np.log(q2))
    fm=np.sqrt(f[0]*f[-1]); c=ex(u[9],.003,.8)/fm*(f/fm)**(-lin(u[10],0,1.6)); tr=np.r_[0,np.cumsum(c[:-1])]; de=lin(u[14],0,1); k_=np.pi*f/q; wv=2*np.pi*f*np.sqrt(np.maximum(0,1-1/(4*q*q))); F=np.where(ii[:,None]<=ii[None,:],np.exp(-de*(ii[None,:]-ii[:,None])),0.); return amp,k_,wv,F,tr
def cov_(P,a,b,G_,lag):
    amp,k_,wv,F,tr=P; za,wa,oa,ga=a; zb,wb,ob,gb=b; T=(tr[za]+oa)[:,None]-(tr[zb]+ob)[None,:]; x=T[None]+np.asarray(lag,float).reshape(-1,1,1); ax=np.abs(x)[:,None]; Gm=amp[:,None,None]*F[:,za][:,:,None]*F[:,zb][:,None,:]*ga*gb; return np.exp(np.einsum('ikm,gikm->gkm',Gm,np.exp(-k_[None,:,None,None]*ax)*np.cos(wv[None,:,None,None]*x[:,None])))
def cols(u,mode):
    z,w,o,g=gen(u,mode); return fp_parts(u,mode),[(z[c],w[c],o[c],g[c]) for c in (0,1)]
def flowx(u,g,mode):
    P,K=cols(u,mode); up={};dn={};ze={}
    for a in (0,1):
        for b in (0,1): up[a,b]=cov_(P,K[a],K[b],0,g); dn[a,b]=cov_(P,K[a],K[b],0,-g); ze[a,b]=cov_(P,K[a],K[b],0,[0.])[0]
    if max(x.max() for x in up.values())>50: raise ValueError
    Q=[]
    for a,b,c in T4:
        X=K[a][1][:,None]*ze[a,b]*K[b][1][None,:]; v=lambda M:np.einsum('kl,gkm,glm,m->g',X,M[a,c],M[b,c],K[c][1],optimize='greedy'); Q.append(v(up)-v(dn))
    C=np.einsum('k,m,gkm->g',K[0][1],K[1][1],up[0,1])-np.einsum('k,m,gkm->g',K[1][1],K[0][1],up[1,0]); z=[K[a][1]@ze[a,b]@K[b][1]-1 for a,b in ((0,0),(0,1),(1,1))]; return out(comb(Q),C,z,dl(u[15]))
def triplex(u,pairs,mode):
    P,K=cols(u,mode); z=K[0][1]@cov_(P,K[0],K[1],0,[0.])[0]@K[1][1]-1; o=[]
    for g1,g2 in pairs:
        M={(a,b,h):cov_(P,K[a],K[b],0,[g_])[0] for a in (0,1) for b in (0,1) for h,g_ in enumerate((g1,g2,g2-g1))}
        for a,b,c in C8:
            A,B,C=M[a,b,0],M[a,c,1],M[b,c,2]; wa,wb,wc=K[a][1],K[b][1],K[c][1]; o.append(np.einsum('k,l,m,kl,km,lm->',wa,wb,wc,A,B,C,optimize='greedy')-wa@A@wb-wa@B@wc-wb@C@wc+2)
    return np.array(o),z,dl(u[15])
EXTRA={'plain':0,'echo':2,'power':2,'delay':1,'two':1}
DIM={'flow':16,'flare':19,**{k:16+v for k,v in EXTRA.items()}}


nz=4; rz=np.linspace(0,1,nz)
def hump4(u):
    g=lambda p,w:(lambda x:x/x.sum())(np.exp(-(rz-p)**2/(2*w*w))+1e-6)
    return ex(u[0],.002,.6)*g(u[1],ex(u[2],.08,1.5))+ex(u[3],.0005,.6)*g(u[4],ex(u[5],.08,1.5))
def hy_setup(u):
    f=np.minimum(ex(u[0],.02,1)*ex(u[1],3,200)**rz,10); V=hump4(u[3:9]); fm=np.sqrt(f[0]*f[-1]); c=ex(u[9],.003,.8)/fm*(f/fm)**(-lin(u[10],0,1.6)); tr=np.minimum(np.r_[0,np.cumsum(c[:-1])],6.); cu=lin(u[13],-4,4)*rz*(1-rz); s=np.exp(-lin(u[11],-1,5)*rz+cu);h=np.exp(lin(u[12],-1,5)*rz+cu); de=lin(u[14],0,1); N=ex(u[16],.05,40); rise=lin(u[17],.05,1.2)/f/3; fall=rise*ex(u[18],.03,3); osc=lin(u[2],0,1.8)
    a=np.minimum(np.sqrt(2*V/N),1.6); m=N*f*dt
    def U(i,t): # response of zone k>=i to one event of kind i
        o=[]
        for k in range(i,nz):
            x=t-(tr[k]-tr[i]); o.append(np.exp(a[i]*np.exp(-de*(k-i))*np.exp(-np.where(x<0,-x/rise[i],x/fall[i]))*np.cos(2*np.pi*f[i]*osc*x))-1)
        return np.array(o)
    return U,m,[s/s.sum(),h/h.sum()],dl(u[15])
def hybrid(u,g):
    U,m,W,d=hy_setup(u); R=lambda x:np.fft.rfft(x,4*L,axis=-1); I=lambda x:np.fft.irfft(x,4*L,axis=-1); up=np.zeros((nz,nz,nz,len(g)));dn=np.zeros_like(up);pu=np.zeros((nz,nz,len(g)));pd=np.zeros_like(pu);z0=np.zeros((nz,nz)); j=g/dt; j0=np.floor(j).astype(int);w=j-j0
    pick=lambda y:(y[...,j0]*(1-w)+y[...,j0+1]*w,y[...,-j0]*(1-w)+y[...,-j0-1]*w)
    for i in range(nz):
        x=U(i,tt); F=R(x); q=nz-i; P=x[:,None]*x[None]; FP=R(P); c2=pick(m[i]*I(np.conj(F)[:,None]*F[None])); c3=pick(m[i]*I(np.conj(FP)[:,:,None]*F[None,None])); s0=m[i]*P.sum(-1)
        sl=slice(i,None); z0[sl,sl]+=s0; pu[sl,sl]+=c2[0];pd[sl,sl]+=c2[1]
        for t,c_,cc in ((up,c2[0],c3[0]),(dn,c2[1],c3[1])): t[sl,sl,sl]+=cc
    up+=z0[:,:,None,None]+pu[:,None]+pu[None]; dn+=z0[:,:,None,None]+pd[:,None]+pd[None]
    if max(up.max(),dn.max())>12: raise ValueError
    up,dn=np.exp(up),np.exp(dn); Q=[np.einsum('k,l,m,klmg->g',W[a],W[b],W[c],up-dn,optimize='greedy') for a,b,c in T4]
    eu=np.exp(pu); C=np.einsum('k,m,kmg->g',W[0],W[1],eu)-np.einsum('k,m,kmg->g',W[1],W[0],eu); z=[W[a]@np.exp(z0)@W[b]-1 for a,b in ((0,0),(0,1),(1,1))]; return out(comb(Q),C,z,d)
def triph(u,pairs):
    U,m,W,d=hy_setup(u); z0=np.zeros((nz,nz)); o=[]
    for i in range(nz): x=U(i,tt); z0[i:,i:]+=m[i]*np.einsum('kt,lt->kl',x,x)
    z=W[0]@np.exp(z0)@W[1]-1
    for g1,g2 in pairs:
        A=np.zeros((nz,nz));B=np.zeros((nz,nz));C=np.zeros((nz,nz));T=np.zeros((nz,)*3)
        for i in range(nz):
            x,y,v=U(i,tt),U(i,tt+g1),U(i,tt+g2); A[i:,i:]+=m[i]*x@y.T;B[i:,i:]+=m[i]*x@v.T;C[i:,i:]+=m[i]*y@v.T;T[i:,i:,i:]+=m[i]*np.einsum('kt,lt,mt->klm',x,y,v,optimize='greedy')
        E=np.exp(T+A[:,:,None]+B[:,None,:]+C[None]); A,B,C=np.exp(A),np.exp(B),np.exp(C)
        for a,b,c in C8: o.append(np.einsum('k,l,m,klm->',W[a],W[b],W[c],E,optimize='greedy')-W[a]@A@W[b]-W[a]@B@W[c]-W[b]@C@W[c]+2)
    return np.array(o),z,d
DIM['hyb']=19

def frset(u,neg):
    n5=5; f=np.minimum(ex(u[0],.02,2)*np.cumprod(np.r_[1,ex(u[1:5],1.02,6)]),15); q=np.full(n5,ex(u[5],.4,5)); amp=ex(u[6:11],.0005,.5); tr=np.r_[0,np.cumsum(ex(u[11:15],.001,3))]
    w=[(lambda x:x/x.sum())(ex(v,.005,1) if not neg else lin(v,-1,1)) for v in (u[15:20],u[20:25])]
    if neg and min(abs(lin(v,-1,1).sum()) for v in (u[15:20],u[20:25]))<.3: raise ValueError
    if neg and any(lin(v,-1,1).sum()<0 for v in (u[15:20],u[20:25])): raise ValueError
    de=lin(u[25],0,1.5); i5=np.arange(n5); F=np.where(i5[:,None]<=i5[None,:],np.exp(-de*(i5[None,:]-i5[:,None])),0.); return amp,np.pi*f/q,2*np.pi*f*np.sqrt(np.maximum(0,1-1/(4*q*q))),F,tr,w,dl(u[26])
def S5(P,g):
    amp,k_,wv,F,tr,_,_=P; x=(tr[:,None]-tr[None,:])[None]+np.asarray(g,float).reshape(-1,1,1); ax=np.abs(x)[:,None]; return np.exp(np.einsum('ikm,gikm->gkm',amp[:,None,None]*F[:,:,None]*F[:,None,:],np.exp(-k_[None,:,None,None]*ax)*np.cos(wv[None,:,None,None]*x[:,None])))
def freef(u,g,neg=False):
    P=frset(u,neg); W=P[5]; up,dn,ze=S5(P,g),S5(P,-g),S5(P,[0.])[0]
    if up.max()>50: raise ValueError
    Q=[]
    for a,b,c in T4:
        X=W[a][:,None]*ze*W[b][None]; v=lambda M:np.einsum('kl,gkm,glm,m->g',X,M,M,W[c],optimize='greedy'); Q.append(v(up)-v(dn))
    C=np.einsum('k,m,gkm->g',W[0],W[1],up)-np.einsum('k,m,gkm->g',W[1],W[0],up); z=[W[a]@ze@W[b]-1 for a,b in ((0,0),(0,1),(1,1))]
    if z[1]<=1e-5: raise ValueError
    return out(comb(Q),C,z,P[6])
def tripf(u,pairs,neg=False):
    P=frset(u,neg);W=P[5];z=W[0]@S5(P,[0.])[0]@W[1]-1;o=[]
    for g1,g2 in pairs:
        A,B,C=S5(P,[g1,g2,g2-g1])
        for a,b,c in C8: o.append(np.einsum('k,l,m,kl,km,lm->',W[a],W[b],W[c],A,B,C,optimize='greedy')-W[a]@A@W[b]-W[a]@B@W[c]-W[b]@C@W[c]+2)
    return np.array(o),z,P[6]
DIM['free']=27;DIM['fneg']=27


def gen(u,g,md):
    u16=u[:16]; f=ex(u[0],.02,1)*ex(u[1],3,200)**rr; q=ex(u[2],.4,3); amp=hump(u[3:9]); fm=np.sqrt(f[0]*f[-1]); c=ex(u[9],.003,.8)/fm*(f/fm)**(-lin(u[10],0,1.6)); tr=np.r_[0,np.cumsum(c[:-1])]; cu=lin(u[13],-4,4)*rr*(1-rr); s=np.exp(-lin(u[11],-1,5)*rr+cu);h=np.exp(lin(u[12],-1,5)*rr+cu); de=lin(u[14],0,1)
    k_=np.pi*f/q; w=2*np.pi*f*np.sqrt(np.maximum(0,1-1/(4*q*q))); H=np.where(ii[:,None]<=ii[None,:],np.exp(-de*(ii[None,:]-ii[:,None])),0.); D=tr[None,:]-tr[:,None]; e=16
    al=(0.,0.); sz=0
    if md in('pivot','all'): al=(lin(u[e],-1.5,1.5),lin(u[e+1],-1.5,1.5)); sz=int(min(6,u[e+2]*7)); e+=3
    if md in('two','all'): ot=u[e]; do=lin(u[e+1],0,2); sp=ex(u[e+2],.1,10); e+=3; lo=ii[:,None]>ii[None,:]; H=np.where(lo,ot*np.exp(-do*(ii[:,None]-ii[None,:])),H); D=np.where(lo,(tr[:,None]-tr[None,:])*sp,D)
    gm=np.ones(n)
    if md in('resp','all'): gm=lin(u[e],-1.5,2.5)+(lin(u[e+1],-1.5,2.5)-lin(u[e],-1.5,2.5))*rr
    # x_(c,k)(t)= gm_k * sum_j H_jk n_j(t-D_jk) + al_c * sum_j H_j,sz n_j(t-D_j,sz)
    hh=np.zeros((n,16,2)); dd=np.zeros((n,16,2)); hh[:,:8,0]=hh[:,8:,0]=H*gm; dd[:,:8,0]=dd[:,8:,0]=D; hh[:,:8,1]=al[0]*H[:,[sz]]; hh[:,8:,1]=al[1]*H[:,[sz]]; dd[:,:,1]=D[:,[sz]]
    act=[0,1] if md in('pivot','all') else [0]
    if len(act)==1: P=8
    else: P=16
    def S(g):
        g=np.asarray(g,float).reshape(-1,1,1,1); o=np.zeros((len(g),P,P))
        for r in act:
            for t in act:
                x=dd[None,:,:P,None,r]-dd[None,:,None,:P,t]; x=g+np.broadcast_to(x,(1,n,P,P)); o+=((amp[:,None,None]*hh[:,:P,None,r]*hh[:,None,:P,t])[None]*np.exp(-k_[None,:,None,None]*abs(x))*np.cos(w[None,:,None,None]*x)).sum(1)
        return o
    s=s/s.sum();h=h/h.sum()
    if P==8: return S,[s,h],(slice(0,8),slice(0,8))
    return S,[s,h],(slice(0,8),slice(8,16))
def gflow(u,g,md):
    S,W,ix_=gen(u,g,md); z0=S([0.])[0]; v0=np.exp(np.clip(np.diag(z0)/2,None,50)); 
    # light = sum w exp(x) with mean of each colour rescaled to 1
    W=[w_/w_.sum() for w_ in W]; Up,Dn=S(g),S(-g)
    if max(Up.max(),z0.max())>4: raise ValueError
    Up,Dn,ze=np.exp(Up),np.exp(Dn),np.exp(z0); Q=[]
    for a,b,c in T4:
        A,B,Ci_=ix_[a],ix_[b],ix_[c]; X=W[a][:,None]*ze[A,B]*W[b][None,:]; v=lambda M: np.einsum('kl,gkm,glm,m->g',X,M[:,A,Ci_],M[:,B,Ci_],W[c],optimize='greedy'); Q.append(v(Up)-v(Dn))
    C=np.einsum('k,m,gkm->g',W[0],W[1],Up[:,ix_[0],ix_[1]])-np.einsum('k,m,gkm->g',W[1],W[0],Up[:,ix_[1],ix_[0]]); z=[W[a]@ze[ix_[a],ix_[b]]@W[b]-1 for a,b in ((0,0),(0,1),(1,1))]; return out(comb(Q),C,z,dl(u[15]))
MD={'pivot':19,'two':19,'resp':18,'all':24}
def mkf(md): return lambda u,g: gflow(u,g,md)
SD=pickle.load(open('seed14.pkl','rb'))
def _o(d):
    q=np.full(24,-1.)
    for k,v in d.items(): q[k]=v
    return q
OFFM={'nopivot':_o({16:.5,17:.5}),'oneway':_o({19:0.}),'sameanswer':_o({22:.625,23:.625})}
def job(a):
    ob,kd,seed,pop,gen=a;d=D[ob];g=np.array(d['g']);y=np.r_[d['mean'],d['z'][0],d['z'][2]];fn=(lambda u,g:gflow(np.where(OFFM[kd]>=0,OFFM[kd],u),g,'all')) if kd in OFFM else mkf(kd) if kd in MD else flow if kd=='flow' else flare if kd=='flare' else hybrid if kd=='hyb' else freef if kd=='free' else (lambda u,g:freef(u,g,True)) if kd=='fneg' else (lambda u,g:flowx(u,g,kd));r=np.random.default_rng(seed);nn=24 if kd in OFFM else MD[kd] if kd in MD else DIM[kd];Ci=d['Ci']
    def c2(u):
        try: v=fn(u,g)-y;x=v@Ci@v;return x if np.isfinite(x) else 1e12
        except Exception: return 1e12
    P=r.random((pop,nn));P[:pop//2]=np.clip(SD[seed%2]+r.normal(0,.05,(pop//2,nn)),0,1);E=np.array([c2(p) for p in P])
    for G in range(gen):
        for i in range(pop):
            b=P[r.choice(np.argsort(E)[:max(2,pop//8)])];j,k=r.integers(0,pop,2);f_=r.uniform(.3,.9);v=P[i]+f_*(b-P[i])+f_*(P[j]-P[k]);v=np.where(v<0,P[i]/2,np.where(v>1,(1+P[i])/2,v));v=np.where(r.random(nn)<r.choice([.2,.6,.95]),v,P[i]);e=c2(v)
            if e<=E[i]:P[i],E[i]=v,e
    return ob,kd,seed,E.min(),P[E.argmin()]
if __name__=='__main__':
    D=pickle.load(open('cp_in.pkl','rb'));jobs=pickle.load(open('ab_jobs.pkl','rb'))
    with Pool(4) as p:
        R=[]
        for x in p.imap_unordered(job,jobs):R.append(x);pickle.dump(R,open('ab_out.pkl','wb'))
