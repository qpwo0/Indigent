# Reading steps, simulated flows and flares, and judges of the unmixing test

def Rf(f,q,amp,t):  # noisy rhythm: zero-centred to peaked
    a=np.pi*f/q; return amp*np.exp(-a*np.abs(t))*np.cos(2*np.pi*f*np.sqrt(max(0,1-1/(4*q*q)))*t)


def beat_of(cov): # cov on g>=0
    c=np.concatenate([cov,cov[-2:0:-1]])*1.; w=np.fft.fftshift(np.hanning(len(c))); P=np.fft.rfft(c*w).real; f=np.fft.rfftfreq(len(c),dt); return f[1+np.argmax((f*P)[1:])]


def fine(p,cols_=(3,)):  # counts at 1/64 s in full 16-s windows (1024 bins)
    a=pd.read_csv(p,skiprows=1).values.astype(np.int64); a=a[np.argsort(a[:,0])]; k=a[:,0]-a[0,0]; n=(k[-1]//8+1)*8; pres=np.zeros(n); pres[k]=1; pc=pres.reshape(-1,8).sum(1); okk=pc>=(7 if a[:,1:].sum(1).mean()>8 else 1); s=okk.copy()
    for q in range(1,9): s[q:]&=okk[:-q]; s[:-q]&=okk[q:]
    o=[]
    for b in cols_: c=np.zeros(n); np.add.at(c,k,a[:,b]); o.append(c)
    N=len(s)//128; g=s[:N*128].reshape(N,128).all(1); return [x[:N*1024].reshape(N,1024)[g] for x in o]


def beat(X): # frequency where f*P(f) of the flicker peaks, photon noise removed, smoothed in log frequency
    N=X.mean(1,keepdims=True); P=(np.abs(np.fft.rfft(X/N-1,axis=1))**2).mean(0)[1:]*2*(1/64)/1024-2/ (N.mean()*64); f=np.arange(1,513)/16; e=np.geomspace(.0625,16,25); m=[]; fc=[]
    for a,b in zip(e[:-1],e[1:]):
        q=(f>=a)&(f<b)
        if q.any(): m.append((f[q]*P[q]).mean()); fc.append(np.sqrt(a*b))
    m=np.array(m);fc=np.array(fc); ms=np.convolve(np.pad(m,1,'edge'),[.25,.5,.25],'valid'); return fc[np.argmax(ms)],np.sqrt(max(P[(f<16)].sum()/16,0))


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


def pack(E3,C,cov,cv0):
    # Q[abc](g)=E[a b c']-E[a' b' c]; arrow of p*s+q*h = 3*(p^3 Q000 + p^2 q (Q001+2Q010) + p q^2 (Q110+2Q011) + q^3 Q111)
    Q=E3; return np.array([Q[0],Q[1]+2*Q[2],Q[4]+2*Q[3],Q[5]])*3,C,cov,cv0


def flow4(n):
    fz=np.sort(rg.uniform(.05,3,1)*np.cumprod(np.r_[1,rg.uniform(1.15,2.5,n-1)])); qf=rg.uniform(.5,3); amp=rg.uniform(.005,.12,n)*(1 if n>3 else 2); tr=np.r_[0,np.cumsum(rg.uniform(.02,.4)/fz[:-1]*rg.uniform(.6,1.4,n-1))]
    r=np.linspace(0,1,n); w=rg.uniform(.3,1,n); s=w*np.exp(-rg.uniform(.5,3)*r); h=w*np.exp(rg.uniform(.5,3)*r); W=[s/s.sum(),h/h.sum()]
    S=lambda m,t: sum(Rf(fz[i],qf,amp[i],t) for i in range(m+1))
    up={};dn={}
    for k in range(n):
        for m in range(n): up[k,m]=S(min(k,m),g+tr[k]-tr[m]); dn[k,m]=S(min(k,m),-g+tr[k]-tr[m])   # zone k at t, m at t+g ; m at t-g
    ze={(k,l):float(S(min(k,l),np.array([tr[k]-tr[l]]))[0]) for k in range(n) for l in range(n)}
    E2=lambda a,b,M: sum(a[k]*b[m]*np.exp(M[k,m]) for k in range(n) for m in range(n))
    C=E2(W[0],W[1],up)-E2(W[1],W[0],up); tot=(W[0]+W[1])/2; cov=E2(tot,tot,up)-1; Q=np.zeros((6,NG))
    for k in range(n):
        for l in range(n):
            for m in range(n):
                v=np.exp(ze[k,l])*(np.exp(up[k,m]+up[l,m])-np.exp(dn[k,m]+dn[l,m]))
                for j,(a,b,c) in enumerate(T4): Q[j]+=W[a][k]*W[b][l]*W[c][m]*v
    z0=[sum(W[a][k]*W[b][l]*np.exp(ze[k,l]) for k in range(n) for l in range(n))-1 for a,b in ((0,0),(0,1),(1,1))]
    return pack(Q,C,cov,z0)


def flare4(kind,nt=1): # kinds: 'width','delay','both'; nt durations at once; multiplying light
    L=NG;t=np.arange(-L,L)*dt; f=rg.uniform(.05,3); osc=rg.uniform(0,1.5); sk=rg.uniform(.1,.7); a=rg.uniform(.1,.6); lam0=rg.uniform(.5,20); e=rg.uniform(-.5,.5,2) if kind!='delay' else np.zeros(2); dl=rg.uniform(.02,.2) if kind!='width' else 0
    F=lambda x:np.fft.rfft(x,4*L); up3=np.zeros((6,2*L-0)) if 0 else None; ix=-np.arange(L)%(4*L)
    LU=[0]*6;LD=[0]*6;c2=0;cu=0;cd=0;z=[0,0,0]
    fs=f*np.cumprod(np.r_[1,rg.uniform(1.3,3,nt-1)]); am=a*rg.uniform(.5,1,nt)
    for f_,a_ in zip(fs,am):
        rise=rg.uniform(.3,1.)/f_/3; fall=rise*sk
        def K(r,d,s0): u=t-s0; return np.where(u<0,np.exp(np.minimum(u,0)/r),np.exp(-np.maximum(u,0)/d))*np.cos(2*np.pi*f_*osc*u)
        ks=K(rise*np.exp(e[0]),fall*np.exp(e[1]),0);kh=K(rise*np.exp(-e[0]),fall*np.exp(-e[1]),dl/f_ if dl else 0); U=[np.exp(a_*k)-1 for k in (ks,kh)]; m=lam0*f_*dt; FU=[F(x) for x in U]
        xc=lambda P,q:np.fft.irfft(np.conj(P)*FU[q],4*L)
        z=[z[0]+m*(U[0]*U[0]).sum(),z[1]+m*(U[0]*U[1]).sum(),z[2]+m*(U[1]*U[1]).sum()]; zz={(0,0):0,(0,1):1,(1,1):2}
        cc=m*xc(FU[0],1); cu=cu+cc[:L]; cd=cd+cc[ix]; ct=[[m*xc(FU[i],j) for j in (0,1)] for i in (0,1)]
        if isinstance(c2,int): c2=[[0,0],[0,0]]
        for i in (0,1):
            for j in (0,1): c2[i][j]=c2[i][j]+ct[i][j][:L]
        for q,(a1,b1,c1) in enumerate(T4):
            tr3=m*xc(F(U[a1]*U[b1]),c1); base=m*(U[a1]*U[b1]).sum(); v=ct[a1][c1]+ct[b1][c1]+tr3
            LU[q]=LU[q]+v[:L]+base; LD[q]=LD[q]+v[ix]+base
    Q=np.array([np.exp(LU[q])-np.exp(LD[q]) for q in range(6)]); C=np.exp(cu)-np.exp(cd); cov=sum(np.exp(c2[i][j]) for i in (0,1) for j in (0,1))/4-1
    return pack(Q,C,cov,[np.exp(x)-1 for x in z])


def flare5(nt): # every duration has its own shape, width change, delay and colour strength
    L=NG;t=np.arange(-L,L)*dt; f=rg.uniform(.05,3); ix=-np.arange(L)%(4*L); F=lambda x:np.fft.rfft(x,4*L); shared=rg.random()<.5
    LU=[0]*6;LD=[0]*6;cu=0;cd=0;c2=[[0,0],[0,0]];z=[0,0,0]; P=lambda:(rg.uniform(-.5,.5,2)*(rg.random()<.67),rg.uniform(-.05,.2)*(rg.random()<.67),rg.normal(0,.35),rg.uniform(.1,1.),rg.uniform(0,1.5)); P0=P()
    for f_ in f*np.cumprod(np.r_[1,rg.uniform(1.3,3,nt-1)]):
        e,dl,cs,sk,osc=P0 if shared else P(); a_=rg.uniform(.05,.6); rise=rg.uniform(.3,1.)/f_/3; fall=rise*sk; m=rg.uniform(.5,20)*f_*dt
        def K(r,d,s0): u=t-s0; return np.where(u<0,np.exp(np.minimum(u,0)/r),np.exp(-np.maximum(u,0)/d))*np.cos(2*np.pi*f_*osc*u)
        U=[np.exp(a_*np.exp(-cs/2)*K(rise*np.exp(e[0]),fall*np.exp(e[1]),0))-1,np.exp(a_*np.exp(cs/2)*K(rise*np.exp(-e[0]),fall*np.exp(-e[1]),dl/f_))-1]; FU=[F(x) for x in U]
        ct=[[m*np.fft.irfft(np.conj(FU[i])*FU[j],4*L) for j in (0,1)] for i in (0,1)]; z=[z[0]+m*(U[0]**2).sum(),z[1]+m*(U[0]*U[1]).sum(),z[2]+m*(U[1]**2).sum()]; cu=cu+ct[0][1][:L];cd=cd+ct[0][1][ix]
        for i in (0,1):
            for j in (0,1): c2[i][j]=c2[i][j]+ct[i][j][:L]
        for q,(a1,b1,c1) in enumerate(T4):
            v=ct[a1][c1]+ct[b1][c1]+m*np.fft.irfft(np.conj(F(U[a1]*U[b1]))*FU[c1],4*L); base=m*(U[a1]*U[b1]).sum(); LU[q]=LU[q]+v[:L]+base; LD[q]=LD[q]+v[ix]+base
    return pack(np.array([np.exp(LU[q])-np.exp(LD[q]) for q in range(6)]),np.exp(cu)-np.exp(cd),sum(np.exp(c2[i][j]) for i in (0,1) for j in (0,1))/4-1,[np.exp(x)-1 for x in z])


def feat2(r,j=.12):
    A,C,cov,z=r; f0=beat_of(cov)*np.exp(j*rg.normal())
    if not .06<f0<4 or not np.isfinite(A).all(): return None
    A=np.array([np.interp(FR/f0,g,x) for x in A])/z[1]**1.5; C=np.interp(FR/f0,g,C)/z[1]
    return None if C[:9].mean()<=0 else (A,C,np.array(z)/z[1])  # only cases with hot light later


def dil(X,Z,r): # steady light in each colour, different amounts
    a=np.exp(r.uniform(-.6,.6,len(X))); X=X.copy();Z=Z.copy(); s,h=a**-.5,a**.5
    for j,(p,q) in enumerate(((3,0),(2,1),(1,2),(0,3))): X[:,17*j:17*j+17]*=(s**p*h**q)[:,None]
    Z[:,0]*=s*s;Z[:,2]*=h*h; return X,Z


def noisy(X,d,r):
    L_=np.linalg.cholesky(d['cov']+1e-12*np.eye(85)*np.trace(d['cov'])/85); e=r.normal(size=(len(X),85))@L_.T
    sa=np.linalg.norm(d['mean'][:68])/np.linalg.norm(X[:,:68],axis=1,keepdims=True); sc=np.linalg.norm(d['mean'][68:])/np.linalg.norm(X[:,68:],axis=1,keepdims=True); return np.hstack([X[:,:68]*sa,X[:,68:]*sc])+e


def FEA(X,Z):
    A=X[:,:68];C=X[:,68:]; na=np.linalg.norm(A,axis=1,keepdims=True); nc=np.linalg.norm(C,axis=1,keepdims=True); a=A/na;c=C/nc; M=a.reshape(-1,4,17); s=np.linalg.svd(M,compute_uv=False); tot=M.sum(1); k=-(tot*c).sum(1)/np.linalg.norm(tot,axis=1)
    p,q=np.cos(TH_),np.sin(TH_); mx=np.einsum('tk,nkg->ntg',np.array([p**3,p*p*q,p*q*q,q**3]).T,M); v=(p*p)[None]*Z[:,[0]]+2*(p*q)[None]*Z[:,[1]]+(q*q)[None]*Z[:,[2]]; u=np.sqrt((mx**2).mean(2))/np.maximum(v,.03)**1.5
    return np.hstack([a,c,Z[:,[0,2]],s[:,1:3]/s[:,:1],k[:,None],(u.min(1)/u[:,45])[:,None]])


def bank(d,r,k=3):
    o=[dil(BXn,BZn,r) for _ in range(k)]; return np.vstack([noisy(a[0],d,r) for a in o]),np.vstack([a[1] for a in o])*np.exp(.03*r.normal(size=(k*len(BZn),3)))


def typical(ob,x): # distance to the nearest simulated curves of each class, as a share of simulations that lie further out
    m,F,y=JN[ob]; mu,sd=F.mean(0),F.std(0)+1e-9; o=[]
    for c in (1,0):
        G=((F-mu)/sd)[y==c]; r=np.random.default_rng(0).permutation(len(G)); A_,B_=G[r[:len(G)//2]],G[r[len(G)//2:]][:1500]; nn=NearestNeighbors(n_neighbors=5).fit(A_); db=nn.kneighbors(B_)[0].mean(1); dx=nn.kneighbors(((x-mu)/sd))[0].mean(1)[0]; o.append((db>=dx).mean())
    return o


def flare6(nt): # every duration has its own shape, width change, delay and colour strength
    L=NG;t=np.arange(-L,L)*dt; f=rg.uniform(.05,3); ix=-np.arange(L)%(4*L); F=lambda x:np.fft.rfft(x,4*L); shared=rg.random()<.5
    LU=[0]*6;LD=[0]*6;cu=0;cd=0;c2=[[0,0],[0,0]];z=[0,0,0]; P=lambda:(rg.uniform(-.5,.5,2)*(rg.random()<.67),rg.uniform(-.05,.2)*(rg.random()<.67),rg.normal(0,.35),rg.uniform(.1,1.),rg.uniform(0,1.5)); P0=P()
    for f_ in f*np.cumprod(np.r_[1,rg.uniform(1.3,3,nt-1)]):
        e,dl,cs,sk,osc=P0 if shared else P(); a_=rg.uniform(.05,.6); rise=rg.uniform(.3,1.)/f_/3; fall=rise*sk; m=rg.uniform(.5,20)*f_*dt
        def K(r,d,s0): u=t-s0; return SHP(u,r,d,f_*osc)
        U=[np.exp(a_*np.exp(-cs/2)*K(rise*np.exp(e[0]),fall*np.exp(e[1]),0))-1,np.exp(a_*np.exp(cs/2)*K(rise*np.exp(-e[0]),fall*np.exp(-e[1]),dl/f_))-1]; FU=[F(x) for x in U]
        ct=[[m*np.fft.irfft(np.conj(FU[i])*FU[j],4*L) for j in (0,1)] for i in (0,1)]; z=[z[0]+m*(U[0]**2).sum(),z[1]+m*(U[0]*U[1]).sum(),z[2]+m*(U[1]**2).sum()]; cu=cu+ct[0][1][:L];cd=cd+ct[0][1][ix]
        for i in (0,1):
            for j in (0,1): c2[i][j]=c2[i][j]+ct[i][j][:L]
        for q,(a1,b1,c1) in enumerate(T4):
            v=ct[a1][c1]+ct[b1][c1]+m*np.fft.irfft(np.conj(F(U[a1]*U[b1]))*FU[c1],4*L); base=m*(U[a1]*U[b1]).sum(); LU[q]=LU[q]+v[:L]+base; LD[q]=LD[q]+v[ix]+base
    return pack(np.array([np.exp(LU[q])-np.exp(LD[q]) for q in range(6)]),np.exp(cu)-np.exp(cd),sum(np.exp(c2[i][j]) for i in (0,1) for j in (0,1))/4-1,[np.exp(x)-1 for x in z])
