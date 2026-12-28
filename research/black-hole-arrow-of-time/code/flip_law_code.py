def rxall(p):
    try:
        d,H=fitscol(p,('TIME','RATE','ERROR'),'RATE'); x,nv=grid(d['TIME'],d['RATE'],d['ERROR'],.125,256,bursts=True)
        if x is None or len(x)<20: return None
        v=max(((x-1)**2).mean()-nv.mean(),1e-9); G__=((1,2),(3,4),(5,6,8),(9,12,16),(20,26,32)); Z=[np.mean([((x[:,k:]-x[:,:-k])**3).mean(1) for k in L_],0)/v**1.5 for L_ in G__]
        w=np.hanning(256); P=(abs(np.fft.rfft((x-1)*w,axis=1))**2).mean(0)[1:]*2*.125/(w**2).sum()-2*.125*nv.mean(); f=np.arange(1,129)/32; bd_=[(1/32,.125),(.125,.5),(.5,2),(2,4)]; pw=[P[(f>=a)&(f<b)].sum()/32 for a,b in bd_]; fc=np.exp((np.log(f)*np.maximum(P,0)).sum()/np.maximum(P,0).sum())
        mjd=float(H.get('MJDREFI',49353))+float(H.get('MJDREFF',0.000696574))+float(np.nanmean(d['TIME']))/86400; return os.path.basename(p),len(x),v**.5,float(np.nanmean(d['RATE'])),mjd,fc,*pw,*[z.mean() for z in Z],*[z.std()/np.sqrt(len(z)) for z in Z]
    except Exception as e: return ('ERR',repr(e)[:80])


def hats(x,kn): 
    x=np.clip(x,kn[0],kn[-1]); B=np.zeros((len(x),len(kn))); i=np.clip(np.searchsorted(kn,x,side='right')-1,0,len(kn)-2); t=(x-kn[i])/(kn[i+1]-kn[i]); B[np.arange(len(x)),i]=1-t;B[np.arange(len(x)),i+1]=t; return B


def setup(d,beta,ref=.45,col='fc'):
    A=d[[f'a{i}' for i in range(5)]].values;E=np.hypot(d[[f'e{i}' for i in range(5)]].values,.02); x=np.log(G5)[None]+beta*np.log(d[col].values/ref)[:,None]; return x.ravel(),A.ravel(),E.ravel()


def fitb(d,beta,K=7,col='fc'):
    x,a,e=setup(d,beta,col=col); kn=np.quantile(x,np.linspace(0,1,K)); kn[0]-=1e-6;kn[-1]+=1e-6; B=hats(x,kn)/e[:,None]; c=np.linalg.lstsq(B,a/e,rcond=None)[0]; return ((a/e-B@c)**2).sum(),kn,c


def froz(d,b): x,a,e=setup(d,b); kn,c=FZ[b]; return (((a-hats(x,np.array(kn))@c)/e)**2).sum()


def nic_fc(p):
    a,b,c=fine(p,(1,2,3)); t=(a+b+c); t=t[:len(t)//2*2].reshape(-1,2048).reshape(-1,256,8).sum(2); x=t/t.mean(1,keepdims=True); nv=(1/t.mean(1)).mean(); w=np.hanning(256); P=(abs(np.fft.rfft((x-1)*w,axis=1))**2).mean(0)[1:]*2*.125/(w**2).sum()-2*.125*nv; f=np.arange(1,129)/32; return np.exp((np.log(f)*np.maximum(P,0)).sum()/np.maximum(P,0).sum())


def nicrow(k):
    a,b,c=fine(ALL6.get(k) or US[k][0],(1,2,3)); t=a+b+c; t=t[:len(t)//2*2].reshape(-1,2048).reshape(-1,256,8).sum(2); x=t/t.mean(1,keepdims=True); nv=(1/t.mean(1)).mean(); v=max(((x-1)**2).mean()-nv,1e-9); Z=[np.mean([((x[:,q:]-x[:,:-q])**3).mean(1) for q in L_],0)/v**1.5 for L_ in ((1,2),(3,4),(5,6,8),(9,12,16),(20,26,32))]; return dict(rms=v**.5,fc=nic_fc(ALL6.get(k) or US[k][0]),**{f'a{i}':z.mean() for i,z in enumerate(Z)},**{f'e{i}':z.std()/np.sqrt(len(z)) for i,z in enumerate(Z)})
