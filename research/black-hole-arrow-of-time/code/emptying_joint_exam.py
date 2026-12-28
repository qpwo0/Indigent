
import numpy as np,pickle,os,sys,time
from multiprocessing import Pool
sep={'__name__':'ep'}; exec(compile(open('ep.py').read(),'ep','exec'),sep)
d=pickle.load(open('ep_in.pkl','rb'))['pool']; Y=np.r_[d['mean'],d['z'][0],d['z'][2]]; Ci=d['Ci']
def f(a):
    u,sd=a
    try:
        v,_=sep['curves'](*sep['light'](u,1.6,1500000,sd)); w=v-Y; e=float(w@Ci@w); return e if np.isfinite(e) else 1e9
    except Exception: return 1e9
if __name__=='__main__':
    r=np.random.default_rng(77); P=[]
    for s in (1,4):
        q=pickle.load(open('ep_pool_%d.pkl'%s,'rb')); o=np.argsort(q[4])[:16]; P+=[np.asarray(q[5][i]) for i in o]
    P=np.array(P); n=len(P)
    with Pool(4) as pool:
        for G in range(36):
            sd=1000+G; T=[]
            for i in range(n):
                a,b=P[r.integers(n,size=2)]; F=r.uniform(.3,.8); t=P[i]+F*(P[r.integers(n)]-P[i])*(r.random()<.5)+F*(a-b); m=r.random(P.shape[1])<.8; T.append(np.clip(np.where(m,t,P[i]),0,1))
            T=np.array(T); E=np.array(pool.map(f,[(x,sd) for x in P]+[(x,sd) for x in T],chunksize=2)); eo,en=E[:n],E[n:]; k=en<eo; P[k]=T[k]; ee=np.where(k,en,eo)
            pickle.dump((G,P,ee),open('q_out.pkl','wb')); print(G,ee.min(),np.median(ee),flush=True)
