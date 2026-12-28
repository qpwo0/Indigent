
import numpy as np,ctypes,pickle,sys,os,time
from multiprocessing import Pool
B2=ctypes.CDLL(os.path.abspath('bk3.so')); D1=np.ctypeslib.ndpointer(float)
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

B2.setp.argtypes=[ctypes.c_double]
B2.ava.argtypes=[ctypes.c_int,ctypes.c_int,ctypes.c_long,ctypes.c_double,D1]+[ctypes.c_double]*7+[D1,ctypes.c_ulonglong]
def lightA2(u,f0,N,seed):
    B2.setp(ex(u[14],1,12)); return light(u[:14],f0,N,seed)
def lightA1(u,f0,N,seed):
    K=4;T=np.maximum(ex(u[0],.5,40)*ex(u[1],.1,.9)**np.arange(K),.1);C=int(round(ex(u[6],1,16)));q=np.linspace(0,1,K);cu=lin(u[10],-3,3)*q*(1-q);s=np.exp(-lin(u[8],-1,4)*q+cu);h=np.exp(lin(u[9],-1,4)*q+cu);W=max(24,int(round(16*f0/.05)));N=N//W*W;M=np.zeros((N,K))
    B2.ava(K,C,N,.05,T,ex(u[2],.01,1),lin(u[3],0,.9),lin(u[4],0,.6),ex(u[5],.01,3),u[7],ex(u[11],.03,1.2),ex(u[12],.05,3)*T[0],M,seed)
    a=M@(s/s.sum());c=M@(h/h.sum());d=ex(u[13],.3,3.3);a/=a.mean();c/=c.mean();ds,dh=d**-.5,d**.5;sc=1/max(ds,dh);a=1+sc*ds*(a-1);c=1+sc*dh*(c-1);a=a.reshape(-1,W);c=c.reshape(-1,W);return a/a.mean(1,keepdims=True),c/c.mean(1,keepdims=True)
def lightH(u,f0,N,seed):
    B2.setp(ex(u[14],1,12));K=4;T=ex(u[0],.3,20)*ex(u[1],.2,.95)**np.arange(K);tau=T*ex(u[2],.02,2)*np.exp(lin(u[3],-.7,.7)*np.arange(K));sg=ex(u[4:8],.03,1.);q=np.linspace(0,1,K);cu=lin(u[10],-3,3)*q*(1-q);s=np.exp(-lin(u[8],-1,4)*q+cu);h=np.exp(lin(u[9],-1,4)*q+cu);W=max(24,int(round(16*f0/.05)));N=N//W*W;M=np.zeros((N,K));F=np.zeros((N,K));B2.run(K,N,1,.05,tau,T,sg,1,M,F,seed);M=np.maximum(M,1e-9);F=np.maximum(F,1e-9);bc,bh=u[11],u[12]
    sup=F[:,0]/F[:,0].mean();a=((M**(1-bc)*F**bc)@(s/s.sum()))*np.clip(sup,.02,50)**lin(u[15],-1.5,1.5);c=((M**(1-bh)*F**bh)@(h/h.sum()))*np.clip(sup,.02,50)**lin(u[16],-1.5,1.5)
    d=ex(u[13],.3,3.3);a/=a.mean();c/=c.mean();ds,dh=d**-.5,d**.5;sc=1/max(ds,dh);a=1+sc*ds*(a-1);c=1+sc*dh*(c-1);a=a.reshape(-1,W);c=c.reshape(-1,W);return a/a.mean(1,keepdims=True),c/c.mean(1,keepdims=True)
LI={'H':(lightH,17),'A1':(lightA1,14),'A2':(lightA2,15)}
d_=pickle.load(open('ep_in.pkl','rb'))['pool'];Y=np.r_[d_['mean'],d_['z'][0],d_['z'][2]];Ci=d_['Ci']
def val(md,u,sd,N):
    return curves(*LI[md][0](u,1.6,N,sd))[0]
def f(a):
    md,u,sd,N=a
    try:
        w=val(md,u,sd,N)-Y;e=float(w@Ci@w);return e if np.isfinite(e) else 1e9
    except Exception:return 1e9
def g(a): return val(*a)
if __name__=='__main__':
    md=sys.argv[1];seed=int(sys.argv[2]);R_=int(sys.argv[3]);nw=int(sys.argv[4]);r=np.random.default_rng(seed);nn=LI[md][1];t0=time.time()
    with Pool(nw) as p:
        P=pickle.load(open('q_out.pkl','rb'))[1];n=36;P=np.array([np.r_[P[r.integers(len(P))],0,0,0] for _ in range(n)]);P[:,14]=np.where(np.arange(n)<18,0,r.uniform(0,.15,n));P[:,15:]=np.where(np.arange(n)[:,None]<18,.5,np.clip(.5+r.normal(0,.04,(n,2)),0,1));E=np.full(n,1e9)
        for G in range(R_):
            N=600000 if G<R_*.6 else 1500000;sd=seed*10000+G;T=[]
            if G==0:ee=np.arange(n)
            for i in range(n):
                b=P[r.choice(np.argsort(ee)[:max(3,n//6)])];j,k=r.integers(0,n,2);F=r.uniform(.3,.9);v=P[i]+F*(b-P[i])+F*(P[j]-P[k]);v=np.where(v<0,P[i]/2,np.where(v>1,(1+P[i])/2,v));T.append(np.where(r.random(nn)<r.choice([.3,.7,.95]),v,P[i]))
            T=np.array(T);X=np.array(p.map(f,[(md,x,sd,N) for x in P]+[(md,x,sd,N) for x in T],chunksize=2));eo,en=X[:n],X[n:];k=en<eo;P[k]=T[k];ee=np.where(k,en,eo);print(G,round(ee.min(),1),round(np.median(ee),1),round(time.time()-t0),flush=True)
        S=np.array(p.map(f,[(md,u,sd,1500000) for u in P for sd in (501,502,503,504)])).reshape(n,4).mean(1);b=P[S.argmin()];V=np.array(p.map(g,[(md,b,sd,1500000) for sd in range(301,309)]))
    pickle.dump((b,S,V),open('av_%s_%d.pkl'%(md,seed),'wb'))
