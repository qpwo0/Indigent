
#include <math.h>
#include <stdlib.h>
#include <stdint.h>
typedef struct{uint64_t s[2];int h;float g;}R;
static inline uint64_t nx(R*r){uint64_t a=r->s[0],b=r->s[1];r->s[0]=b;a^=a<<23;r->s[1]=a^b^(a>>17)^(b>>26);return r->s[1]+b;}
static inline float un(R*r){return ((nx(r)>>40)+0.5f)*(1.0f/16777216.0f);}
static inline float ga(R*r){if(r->h){r->h=0;return r->g;}float u=sqrtf(-2*logf(un(r))),v=6.2831853f*un(r);r->g=u*sinf(v);r->h=1;return u*cosf(v);}
static double po(R*r,double m){if(m>30){double x=floor(m+sqrt(m)*ga(r)+0.5);return x<0?0:x;}double L=exp(-m),p=1;int k=0;do{k++;p*=un(r);}while(p>L);return k-1;}
#define BUF 16384
void sim(long nb,int sub,int nz,double*a,double*s,int*d,double*damp,double*wA,double*wB,double cA,double cB,double eAB,double eBA,int de,double qf,double qA,double qB,double qph,double qh,double qhp,double qj,double sr,double sa,double tr,double tf,double sA,double sB,double rA,double rB,uint64_t seed,double*oA,double*oB,double pw,int pd){
 R r={{seed*2654435761u+88172645463325252ull,seed^362436069362436069ull},0,0};for(int i=0;i<20;i++)nx(&r);
 float*buf=calloc((size_t)nz*BUF,4);float*st=calloc(nz,4);long burn=BUF;long n=nb*sub;float*LA=malloc(4*n),*LB=malloc(4*n);
 float ph=6.28f*un(&r);double up=0,dn=0;float *ea=calloc(BUF,4),*eb=calloc(BUF,4);float ar[64],sc[64],off[64];
 for(int k=0;k<nz;k++){ar[k]=a[k];sc[k]=s[k]*sqrt(1-a[k]*a[k]);st[k]=s[k]*ga(&r);}
 double v=0;for(int k=0;k<nz;k++){v=v*damp[k]*damp[k]+s[k]*s[k];off[k]=v/2;}
 for(long t=-burn;t<n;t++){long m=(t+burn)&(BUF-1);float A=0,B=0,x[64];
  for(int k=0;k<nz;k++){st[k]=ar[k]*st[k]+sc[k]*ga(&r);float q=st[k];if(k)q+=damp[k]*buf[(size_t)(k-1)*BUF+((m-d[k])&(BUF-1))];buf[(size_t)k*BUF+m]=q;x[k]=q-off[k];}
  for(int k=0;k<nz;k++){float e=expf(x[k]);A+=wA[k]*e;B+=wB[k]*e;}
  if(qf>0){ph+=qf*(1+qj*ga(&r));A*=1+qA*(cosf(ph)+qh*cosf(2*ph+qhp));B*=1+qB*(cosf(ph+qph)+qh*cosf(2*ph+2*qph+qhp));if(A<0)A=0;if(B<0)B=0;}
  if(sr>0){if(un(&r)<sr){double z=-log(un(&r))*sa;up+=z;dn+=z;}up*=tr;dn*=tf;double f=dn-up;if(f<0)f=-f;A+=sA*f;B+=sB*f;}
  ea[m]=A;eb[m]=B;float A2=A+eBA*eb[(m-de)&(BUF-1)],B2=B+eAB*ea[(m-de)&(BUF-1)];
  if(t>=0){LA[t]=A2;LB[t]=B2;}}
 double mA=0,mB=0;for(long t=0;t<n;t++){mA+=LA[t];mB+=LB[t];}mA/=n;mB/=n;
 if(pw>0){for(long t=0;t<n;t++){long u=t-pd;if(u<0)u=0;if(u>=n)u=n-1;LB[t]=powf(LA[u]/mA+1e-6f,pw);}mB=0;for(long t=0;t<n;t++)mB+=LB[t];mB/=n;}
 for(long b=0;b<nb;b++){double x=0,y=0;for(int j=0;j<sub;j++){x+=LA[b*sub+j];y+=LB[b*sub+j];}oA[b]=po(&r,rA*(cA+(1-cA)*x/sub/mA));oB[b]=po(&r,rB*(cB+(1-cB)*y/sub/mB));}
 free(buf);free(st);free(LA);free(LB);free(ea);free(eb);}
