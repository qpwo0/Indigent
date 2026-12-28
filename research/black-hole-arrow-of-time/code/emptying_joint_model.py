
import numpy as np,ctypes,pickle,sys,os,time
from multiprocessing import Pool
B2=ctypes.CDLL(os.path.abspath('bk2b.so')); D1=np.ctypeslib.ndpointer(float)
B2.run.argtypes=[ctypes.c_int,ctypes.c_long,ctypes.c_int,ctypes.c_double,D1,D1,D1,ctypes.c_int,D1,D1,ctypes.c_ulonglong]
def lin(u,a,b): return a+(b-a)*u
def ex(u,a,b): return a*(b/a)**u
GN=np.array([0.0625, 0.078125, 0.109375, 0.140625, 0.171875, 0.234375, 0.296875, 0.390625, 0.5, 0.640625, 0.84375, 1.09375, 1.421875, 1.828125, 2.375, 3.078125, 4.0]); LG=np.arange(1,133); LGU=np.unique(np.r_[np.floor(GN*32),np.ceil(GN*32)].astype(int)); LGU=LGU[LGU>0]; C8=[(a,b,c) for a in (0,1) for b in (0,1) for c in (0,1)]
def light(u,f0,N,seed=7):
    K=4;T=ex(u[0],.3,20)*ex(u[1],.2,.95)**np.arange(K); tau=T*ex(u[2],.02,2)*np.exp(lin(u[3],-.7,.7)*np.arange(K)); sg=ex(u[4:8],.03,1.); q=np.linspace(0,1,K); cu=lin(u[10],-3,3)*q*(1-q); s=np.exp(-lin(u[8],-1,4)*q+cu);h=np.exp(lin(u[9],-1,4)*q+cu); W=max(24,int(round(16*f0/.05))); N=N//W*W; M=np.zeros((N,K));F=np.zeros((N,K)); B2.run(K,N,1,.05,tau,T,sg,1,M,F,seed); M=np.maximum(M,1e-9);F=np.maximum(F,1e-9); bc,bh=u[11],u[12]
    a=(M**(1-bc)*F**bc)@(s/s.sum());c=(M**(1-bh)*F**bh)@(h/h.sum()); d=ex(u[13],.3,3.3); a/=a.mean();c/=c.mean(); ds,dh=d**-.5,d**.5; sc=1/max(ds,dh); a=1+sc*ds*(a-1);c=1+sc*dh*(c-1); a=a.reshape(-1,W);c=c.reshape(-1,W); return a/a.mean(1,keepdims=True),c/c.mean(1,keepdims=True)
def curves(x,y):
    v=np.array([((x-1)**2).mean(),((x-1)*(y-1)).mean(),((y-1)**2).mean()]); o=np.zeros((5,len(LGU)))
    for j,k in enumerate(LGU):
        d=x[:,k:]-x[:,:-k];e=y[:,k:]-y[:,:-k];d2=d*d;e2=e*e; o[:,j]=(d2*d).mean(),3*(d2*e).mean(),3*(d*e2).mean(),(e2*e).mean(),((x[:,:-k]-1)*(y[:,k:]-1)-(y[:,:-k]-1)*(x[:,k:]-1)).mean()
    if v[1]<=0: raise ValueError
    o[:4]/=v[1]**1.5;o[4]/=v[1]; o=np.array([np.interp(GN*32,LGU,q) for q in o]); return np.r_[o.ravel(),v[0]/v[1],v[2]/v[1]],v
def trip(x,y,v,pairs):
    V=(x-1,y-1);o=[]
    for g1,g2 in pairs:
        i,j=int(round(g1/.05)),int(round(g2/.05));n=x.shape[1]-j
        for a,b,c in C8:o.append((V[a][:,:n]*V[b][:,i:i+n]*V[c][:,j:j+n]).mean())
    return np.array(o)/v[1]**1.5
def job(a):
    ob,seed,pop,gen,N=a;d=D[ob];y=np.r_[d['mean'],d['z'][0],d['z'][2]];Ci=d['Ci'];r=np.random.default_rng(seed)
    def c2(u):
        try:
            v=curves(*light(u,d['f0'],N))[0]-y;x=v@Ci@v;return x if np.isfinite(x) else 1e12
        except Exception:return 1e12
    P=r.random((pop,14));E=np.array([c2(p) for p in P])
    for G in range(gen):
        for i in range(pop):
            b=P[r.choice(np.argsort(E)[:max(2,pop//6)])];j,k=r.integers(0,pop,2);f_=r.uniform(.3,.9);v=P[i]+f_*(b-P[i])+f_*(P[j]-P[k]);v=np.where(v<0,P[i]/2,np.where(v>1,(1+P[i])/2,v));v=np.where(r.random(14)<r.choice([.3,.7,.95]),v,P[i]);e=c2(v)
            if e<=E[i]:P[i],E[i]=v,e
        pickle.dump((ob,G,E.min(),P[E.argmin()],E,P),open('ep_%s_%d.pkl'%(ob.replace('+','p'),seed),'wb'))
    return ob
if __name__=='__main__':
    D=pickle.load(open('ep_in.pkl','rb'))
    with Pool(4) as p: list(p.imap_unordered(job,pickle.load(open('ep_jobs.pkl','rb'))))
