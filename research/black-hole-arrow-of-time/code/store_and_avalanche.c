
#include <math.h>
#include <stdlib.h>
static unsigned long long s[2];static double u01(){unsigned long long a=s[0],b=s[1];s[0]=b;a^=a<<23;s[1]=a^b^(a>>17)^(b>>26);return ((s[1]+b)>>11)*(1.0/9007199254740992.0);}
static double nrm(){static int h=0;static double g;if(h){h=0;return g;}double u=u01()+1e-300,v=u01();double r=sqrt(-2*log(u));g=r*sin(6.283185307179586*v);h=1;return r*cos(6.283185307179586*v);}
/* mode 1: buckets; 0: store fixed, multiplying with travel (first-order delay of same time) */
static double PW=1;void setp(double p){PW=p;}
void run(int K,long N,int sub,double dt,const double*tau,const double*tn,const double*sg,int mode,double*out,double*outF,unsigned long long seed){
 s[0]=seed*2654435761ULL+1;s[1]=seed^88172645463325252ULL;for(int i=0;i<50;i++)u01();double M[8],n[8],D[8];for(int k=0;k<K;k++){M[k]=1*tau[k];n[k]=0;D[k]=1;}
 double h=dt/sub;for(long t=0;t<N+20000;t++){double acc[8]={0},ac2[8]={0};for(int j=0;j<sub;j++){double in=1;for(int k=0;k<K;k++){double a=exp(-h/tn[k]);n[k]=a*n[k]+sqrt(1-a*a)*sg[k]*nrm();double e=exp(n[k]-sg[k]*sg[k]/2),F;
   if(mode){double q=e/tau[k]*pow(M[k]/tau[k]+1e-12,PW-1);double x=exp(-q*h);double M1=in/q+(M[k]-in/q)*x;F=in-(M1-M[k])/h;M[k]=M1;ac2[k]+=F;F=F;acc[k]+=M1/tau[k];}
   else{D[k]+=h/tau[k]*(in-D[k]);F=D[k]*e;}
   if(!mode)acc[k]+=F;in=F;}}
  if(t>=20000)for(int k=0;k<K;k++){out[(t-20000)*K+k]=acc[k]/sub;outF[(t-20000)*K+k]=ac2[k]/sub;}}}

void ava(int K,int C,long N,double dt,const double*T,double rd,double frac,double tn,double lk,double sh,double sg,double tin,double*out,unsigned long long seed){
 s[0]=seed*2654435761ULL+1;s[1]=seed^88172645463325252ULL;for(int i=0;i<50;i++)u01();double m[8][16],th[8][16];int on[8][16];
 for(int k=0;k<K;k++)for(int c=0;c<C;c++){m[k][c]=u01()*T[k]/C;th[k][c]=T[k]/C;on[k][c]=0;}
 double n=0,a=exp(-dt/tin),b=sqrt(1-a*a)*sg,ad[8],al[8];for(int k=0;k<K;k++){al[k]=lk/T[k];ad[k]=1/(rd*T[k])+al[k];}
 double Eon[8],Eof[8];for(int k=0;k<K;k++){Eon[k]=exp(-dt*ad[k]);Eof[k]=exp(-dt*al[k]);}
 for(long t=0;t<N+20000;t++){n=a*n+b*nrm();double tot=exp(n-sg*sg/2)*dt,in[16];for(int c=0;c<C;c++)in[c]=tot/C;
  for(int k=0;k<K;k++){double nx[16],sum=0;for(int c=0;c<C;c++){m[k][c]+=in[c];
    if(!on[k][c]&&m[k][c]>th[k][c])on[k][c]=1;
    double o=m[k][c]*(1-(on[k][c]?Eon[k]:Eof[k]));m[k][c]-=o;nx[c]=o;sum+=o;
    if(on[k][c]&&m[k][c]<frac*th[k][c]){on[k][c]=0;th[k][c]=T[k]/C*exp(tn*nrm()-tn*tn/2);}}
   for(int c=0;c<C;c++)in[c]=sh*nx[c]+(1-sh)*sum/C;
   if(t>=20000)out[(t-20000)*K+k]=sum/dt;}}}
