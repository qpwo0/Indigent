import sys, math
def A(i,j): return 1.0/((i+j)*(i+j+1)//2+i+1)
def Av(n,v): return [sum(A(i,j)*v[j] for j in range(n)) for i in range(n)]
def Atv(n,v): return [sum(A(j,i)*v[j] for j in range(n)) for i in range(n)]
n=int(sys.argv[1]); u=[1.0]*n
for i in range(10):
    v=Atv(n,Av(n,u)); u=Atv(n,Av(n,v))
print("%.9f"%math.sqrt(sum(a*b for a,b in zip(u,v))/sum(b*b for b in v)))
