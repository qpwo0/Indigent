#include <stdio.h>
#include <stdlib.h>
int main(int argc,char**argv){int n=atoi(argv[1]);int perm1[32],perm[32],count[32];for(int i=0;i<n;i++)perm1[i]=i;int maxf=0,chk=0,r=n,pc=0;
for(;;){while(r!=1){count[r-1]=r;r--;}for(int i=0;i<n;i++)perm[i]=perm1[i];int flips=0,k=perm[0];
while(k){for(int i=0,j=k;i<j;i++,j--){int t=perm[i];perm[i]=perm[j];perm[j]=t;}flips++;k=perm[0];}
if(flips>maxf)maxf=flips;chk+=pc%2==0?flips:-flips;
for(;;){if(r==n){printf("%d\nPfannkuchen(%d) = %d\n",chk,n,maxf);return 0;}int p0=perm1[0];for(int i=0;i<r;i++)perm1[i]=perm1[i+1];perm1[r]=p0;count[r]--;if(count[r]>0)break;r++;}pc++;}}
