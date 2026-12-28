def psd8(x,nv): w=np.hanning(256); return (abs(np.fft.rfft((x-1)*w,axis=1))**2).mean(0)[1:]*2*.125/(w**2).sum()-2*.125*nv


def rebin(P,n): 
    f=[];p=[];e=[]
    for a,b in zip(EB[:-1],EB[1:]): s=slice(a-1,b-1 if b<128 else 128); f.append(np.exp(np.log(FQ[s]).mean()));p.append(P[s].mean());e.append(1/np.sqrt(n*len(P[s])))
    return np.array(f),np.array(p),np.array(e)


def rhythms(P,n,nv):
    f,p,e=rebin(P,n); s=e*(np.abs(p)+2*.125*nv)+.03*np.abs(p); best=None
    for a,b in ((.05,.4),(.1,1.),(.2,2.),(.3,3.),(.06,1.5)):
        q=LSQ(lambda t:(lor(f,np.exp(t[0]),np.exp(t[1]))+lor(f,np.exp(t[2]),np.exp(t[1])+np.exp(t[3]))-p)/s,[np.log(.03),np.log(a),np.log(.03),np.log(b)],bounds=([-12,np.log(.008),-12,np.log(.02)],[2,np.log(3),2,np.log(20)]))
        if best is None or q.cost<best.cost: best=q
    t=best.x; v1=np.exp(t[1]);v2=v1+np.exp(t[3]); c=np.cumsum(np.maximum(P,0)); c/=c[-1]; sm_=np.convolve(np.pad(f*p,1,'edge'),[.25,.5,.25],'valid'); lf=np.log(FQ); w=np.maximum(P,0)
    # shares of f*P-weighted (log) flicker: use power per log step so slow end does not dominate
    qf=[float(np.exp(np.interp(z,c,lf))) for z in (.25,.5,.75)]; return dict(R1=f[np.argmax(sm_)],R2=qf[0],R3=qf[1],R4=qf[2],R5=v1,R6=v2,R7=(v1*v2)**.5,s1=np.exp(t[0]),s2=np.exp(t[2]),chi=2*best.cost,fc=np.exp((lf*w).sum()/w.sum()))


def rxr(p):
    try:
        d,H=fitscol(p,('TIME','RATE','ERROR'),'RATE')
        if d is None or abs(float(H.get('TIMEDEL',0))-.125)>1e-6: return None
        x,nv=grid(d['TIME'],d['RATE'],d['ERROR'],.125,256,bursts=True)
        if x is None or len(x)<20: return None
        v=((x-1)**2).mean()-nv.mean()
        if v<.0064: return None
        Z=[np.mean([((x[:,k:]-x[:,:-k])**3).mean(1) for k in L_],0)/v**1.5 for L_ in ((1,2),(3,4),(5,6,8),(9,12,16),(20,26,32))]
        return dict(file=os.path.basename(p),n=len(x),rms=v**.5,**rhythms(psd8(x,nv.mean()),len(x),nv.mean()),**{f'a{i}':z.mean() for i,z in enumerate(Z)},**{f'e{i}':z.std()/np.sqrt(len(z)) for i,z in enumerate(Z)})
    except Exception as e: return dict(file=os.path.basename(p),err=repr(e)[:90])


def shapefit(d,col,b,K=6,it=12):
    q=np.log(d[col].values/np.exp(np.log(d[col].values).mean())); A=d[[f'a{i}' for i in range(5)]].values;E=np.hypot(d[[f'e{i}' for i in range(5)]].values,.02); x=(np.log(G5)[None]+b*q[:,None]); kn=np.quantile(x,np.linspace(0,1,K)); kn[0]-=1e-6;kn[-1]+=1e-6; B=hats(x.ravel(),kn).reshape(len(d),5,K); s=np.maximum(np.sqrt((A**2).mean(1)),1e-3); s/=s.mean(); best=1e18
    for _ in range(it):
        M=(B*(s[:,None]/E)[:,:,None]).reshape(-1,K); c=np.linalg.lstsq(M,(A/E).ravel(),rcond=1e-8)[0]; F=B@c; s=np.maximum((A*F/E**2).sum(1)/np.maximum((F*F/E**2).sum(1),1e-12),0); m=s.mean(); s=s/m if m>0 else s; v=(((A-s[:,None]*(m*F))/E)**2).sum()
        if abs(best-v)<.01*abs(v)*.05: break
        best=v
    return v


def fitsz(d,col,b):
    # returns sizes as well
    q=np.log(d[col].values/np.exp(np.log(d[col].values).mean())); A=d[[f'a{i}' for i in range(5)]].values;E=np.hypot(d[[f'e{i}' for i in range(5)]].values,.02); x=(np.log(G5)[None]+b*q[:,None]); kn=np.quantile(x,np.linspace(0,1,6)); kn[0]-=1e-6;kn[-1]+=1e-6; B=hats(x.ravel(),kn).reshape(len(d),5,6); s=np.maximum(np.sqrt((A**2).mean(1)),1e-3); s/=s.mean()
    for _ in range(12): c=np.linalg.lstsq((B*(s[:,None]/E)[:,:,None]).reshape(-1,6),(A/E).ravel(),rcond=1e-8)[0]; F=B@c; s=np.maximum((A*F/E**2).sum(1)/np.maximum((F*F/E**2).sum(1),1e-12),0); m=s.mean() or 1; s=s/m
    return s,np.exp(kn),c*m


def ali(s,edges=(0.,.03,.06,.12,.25,.6,9)):
    x=(G5[None]*s.R2.values[:,None]).ravel(); A=s[[f'a{i}' for i in range(5)]].values.ravel();E=np.hypot(s[[f'e{i}' for i in range(5)]].values,.01).ravel(); o=[]
    for a,b in zip(edges[:-1],edges[1:]):
        j=(x>=a)&(x<b)
        if j.sum()<4: o.append((np.nan,np.nan)); continue
        w=1/E[j]**2; m=(A[j]*w).sum()/w.sum(); ch=max(1,((A[j]-m)**2*w).sum()/(j.sum()-1)); o.append((m,m/np.sqrt(ch/w.sum())))
    return o
