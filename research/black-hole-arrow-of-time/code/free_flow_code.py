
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


def sta(s,c,f0,sg=1): # returns times (beats), cool, hot averages around drops (sg=1) or mirrored rises (sg=-1)
    st=max(1,int(round(.1/f0*64/1))); st=max(1,st); n_=1024//st; x=s[:,:n_*st].reshape(len(s),n_,st).sum(2);y=c[:,:n_*st].reshape(len(c),n_,st).sum(2); x=x/x.mean(1,keepdims=True);y=y/y.mean(1,keepdims=True)
    if sg<0: x,y=x[:,::-1],y[:,::-1]
    D=y[:,:-3]-y[:,3:]; H=15; D=D[:,H:n_-H-3]; th=np.quantile(D,.97); w,t=np.nonzero(D>=th); t=t+H; ix_=t[:,None]+np.arange(-H,H+4); return np.arange(-H,H+4)*.1*(st*f0*10/64),x[w[:,None],ix_].mean(0)-1,y[w[:,None],ix_].mean(0)-1,x[w[:,None],ix_].std(0)/np.sqrt(len(w))
