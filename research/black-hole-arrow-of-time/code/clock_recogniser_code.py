def lagfe(x,s3,L): # x windows x bins, normalised to mean 1; L lags in bins
    y=x-1; W=y.shape[1]; L=np.clip(L,1,W//4); F=[]
    for a in range(len(L)):
        i=L[a]; F.append((y[:,:-i]**2*y[:,i:]-y[:,:-i]*y[:,i:]**2).mean(1))
        for b in range(a+1,len(L)):
            j=L[b]; n=W-i-j; F.append((y[:,:n]*(y[:,i:i+n]-y[:,j:j+n])*y[:,i+j:i+j+n]).mean(1)) if i!=j else F.append(np.zeros(len(y)))
    return np.array(F).T/s3

def groups(F,k=8): n=max(1,len(F)//k); return np.array([q.mean(0) for q in np.array_split(F,n)]) 

def prep(p):
    try:
        d,H=fitscol(p,('TIME','RATE','ERROR'),'RATE')
        if d is None or abs(float(H.get('TIMEDEL',0))-.125)>1e-6: return None
        x5,nv5=grid(d['TIME'],d['RATE'],d['ERROR'],.125,512,bursts=True)
        if x5 is None: return None
        f0,rms,_=clock(x5,nv5,.125,(1/32,3),np.random.default_rng(1))
        if rms<.10: return None
        x=x5.reshape(-1,256); x=x/x.mean(1,keepdims=True); s3=max(((x-1)**2).mean()-nv5.mean(),1e-6)**1.5
        return os.path.basename(p).split('_')[0],f0,groups(lagfe(x,s3,FL)),groups(lagfe(x,s3,np.round(FO/f0/.125).astype(int)))
    except Exception as e: return None

def learn(rs,c): # equal weight per recording
    X=np.vstack([r[c] for r in rs]); X=np.clip(X,-5,5); w=np.concatenate([np.full(len(r[c]),1/len(r[c])) for r in rs]); w/=w.sum(); mu=(w[:,None]*X).sum(0); C_=(X*w[:,None]).T@X; return np.linalg.solve(C_+.1*np.trace(C_)/len(mu)*np.eye(len(mu)),mu)

def read(rs,c,W_): return np.mean(np.concatenate([np.clip(r[c],-5,5)@W_ for r in rs])>0)
