import sympy as sp, itertools, random
from itertools import product, combinations
x,y,z=sp.symbols('x y z')
F=sp.Matrix([(1+x*y)**3*z+y**2*(1+x*y)*(4+3*x*y), y+3*x*(1+x*y)**2*z+3*x*y**2*(4+3*x*y), 2*x-3*x**2*y-x**3*z])
print("jacobian det",sp.expand(F.jacobian([x,y,z]).det()))
R=sp.Rational
for p in [(0,0,-R(1,4)),(1,-R(3,2),R(13,2)),(-1,R(3,2),R(13,2))]: print(p,list(F.subs(dict(zip((x,y,z),p)))))
# cycle double cover: solve affine system on graphs
def cdc(edges,n,tries=20000):
    # find nowhere-zero F2^3 flow: random even subgraphs
    m=len(edges); inc=[[i for i,e in enumerate(edges) if v in e] for v in range(n)]
    assert all(len(I)==3 for I in inc)
    # cycle space basis by gaussian elimination
    rows=[sum(1<<i for i in I) for I in inc]
    piv={}
    for r in rows:
        while r:
            h=r.bit_length()-1
            if h in piv: r^=piv[h]
            else: piv[h]=r;break
    free=[i for i in range(m) if i not in piv]
    basis=[]
    for f in free:
        v=1<<f
        for h in sorted(piv):
            if bin(piv[h]&v&~(1<<h)).count('1')&1: v|=1<<h
        basis.append(v)
    for b in basis: assert all(bin(r&b).count('1')%2==0 for r in rows)
    while True:
        S=[0,0,0]
        for k in range(3):
            for b in basis:
                if random.random()<.5: S[k]^=b
        if S[0]|S[1]|S[2]==(1<<m)-1: break
    phi=[sum(((S[k]>>i)&1)<<k for k in range(3)) for i in range(m)]
    par=lambda a:bin(a).count('1')&1
    eqs=[]
    other=lambda v,i:[j for j in inc[v] if j!=i][0]
    for i,(u,v) in enumerate(edges):
        c=phi[other(u,i)]^phi[other(v,i)]
        for h in range(1,8):
            if par(h&phi[i])==0:
                r=0
                for k in range(3):
                    if h>>k&1: r^=(1<<(3*u+k))^(1<<(3*v+k))
                eqs.append(r|(par(h&c)<<(3*n)))
    piv={}
    for r in eqs:
        while r:
            low=r&((1<<3*n)-1)
            if low==0: raise Exception("INCONSISTENT")
            h=low.bit_length()-1
            if h in piv:r^=piv[h]
            else:piv[h]=r;break
    t=0
    for h in sorted(piv):
        val=(piv[h]>>(3*n)&1)^(bin(piv[h]&t&((1<<h)-1)).count('1')&1)
        t|=val<<h
    T=[(t>>(3*v))&7 for v in range(n)]
    P=[]
    for i,(u,v) in enumerate(edges):
        a=T[u]^phi[other(u,i)];b=T[v]^phi[other(v,i)]
        assert {a,a^phi[i]}=={b,b^phi[i]}; P.append({a,a^phi[i]})
    for s in range(8):
        deg=[0]*n
        for i,(u,v) in enumerate(edges):
            if s in P[i]: deg[u]+=1;deg[v]+=1
        assert all(d in(0,2) for d in deg)
    assert all(len(p)==2 for p in P)
    return [sum(s in p for p in P) for s in range(8)]
pet=[(i,(i+1)%5) for i in range(5)]+[(i,i+5) for i in range(5)]+[(5+i,5+(i+2)%5) for i in range(5)]
print("Petersen cover sizes",cdc(pet,10))
def flower(n):
    E=[]
    for i in range(n):
        a,b,c,d=4*i,4*i+1,4*i+2,4*i+3
        E+=[(a,b),(a,c),(a,d)]
        j=(i+1)%n
        E.append((b,4*j+1))
        if i<n-1:E+=[(c,4*j+2),(d,4*j+3)]
        else:E+=[(c,4*j+3),(d,4*j+2)]
    return E,4*n
for k in(5,7,9): 
    E,n=flower(k); print("flower snark J",k,cdc(E,n))
import networkx as nx
c=0
for s in range(300):
    g=nx.random_regular_graph(3,random.choice([10,14,20,30]),seed=s)
    if nx.is_connected(g) and not list(nx.bridges(g)): cdc(list(g.edges()),g.number_of_nodes()); c+=1
print("random bridgeless cubic graphs covered",c)
# vertex parity lemma exhaustive
par=lambda a:bin(a).count('1')&1
k=0
for p1,p2,h1,h2 in product(range(8),repeat=4):
    p3=p1^p2;h3=h1^h2
    if p1 and p2 and p3 and not par(p1&h1) and not par(p2&h2) and not par(p3&h3):
        k+=1; assert par(h1&p2)==((h1>0)+(h2>0)+(h3>0))%2
print("parity lemma cases",k)
# union closed n<=4
def uc(n):
    N=1<<n;cnt=0;worst=1
    for fam in range(2,1<<N):
        mem=[s for s in range(N) if fam>>s&1]
        if all(fam>>(a|b)&1 for a,b in combinations(mem,2)):
            cnt+=1; worst=min(worst,max(sum(s>>i&1 for s in mem)/len(mem) for i in range(n)))
    return cnt,worst
print("union closed n=3",uc(3)); print("n=4",uc(4))
# Ramsey R(3,3)
def mono(n):
    E=list(combinations(range(n),2));ix={e:i for i,e in enumerate(E)}
    tri=[(1<<ix[a,b])|(1<<ix[a,c])|(1<<ix[b,c]) for a,b,c in combinations(range(n),3)]
    return all(any(c&t==t or c&t==0 for t in tri) for c in range(1<<len(E)))
print("R(3,3): n=5 forced",mono(5)," n=6 forced",mono(6))
# Kakeya F_q^2
def kak(q):
    pts=list(product(range(q),repeat=2));dirs=[(1,m) for m in range(q)]+[(0,1)]
    lines=[[ {((a+t*d[0])%q,(b+t*d[1])%q) for t in range(q)} for a,b in pts] for d in dirs]
    lines=[[set(l) for l in {frozenset(l) for l in L}] for L in lines]
    return min(len(set().union(*c)) for c in product(*lines))
from math import comb
for q in(2,3,5): print("Kakeya plane q",q,"min",kak(q),"Dvir bound",comb(q+1,2))
# lonely 3 runners exact
from math import gcd
bad=0
for a in range(1,120):
    for b in range(1,120):
        if gcd(a,b)==1:
            N=a+b
            if not any(N<=3*(m*a%N)<=2*N and N<=3*(m*b%N)<=2*N for m in range(N)): bad+=1
print("lonely runner failures",bad)
# AHS inequality grid
import numpy as np
h=lambda p:-(p*np.log2(p)+(1-p)*np.log2(1-p))
g=np.linspace(1e-6,1-1e-6,3001);X,Y=np.meshgrid(g,g)
phi=(1+5**.5)/2
D=h(X*Y)-phi/2*(X*h(Y)+Y*h(X)); print("entropy inequality grid min",D.min(), "at x=y=1/phi",h(1/phi**2)-h(1/phi))
