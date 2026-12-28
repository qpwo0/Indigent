#include <stdio.h>
#include <string.h>
static char tp[200000];
long run(const char*m[],long lim,long*ones){memset(tp,0,sizeof tp);long p=100000,s=0;int q=0;while(1){const char*r=m[q]+3*tp[p];s++;tp[p]=r[0]-'0';p+=r[1]=='R'?1:-1;if(r[2]=='Z')break;q=r[2]-'A';if(s>lim)return -1;}*ones=0;for(int i=0;i<200000;i++)*ones+=tp[i];return s;}
int main(){long o;const char*b4[]={"1RB1LB","1LA0LC","1RZ1LD","1RD0RA"};long s=run(b4,1e9,&o);printf("BB4 %ld ones %ld\n",s,o);
const char*b5[]={"1RB1LC","1RC1RB","1RD0LE","1LA1LD","1RZ0LA"};s=run(b5,1e9,&o);printf("BB5 %ld ones %ld\n",s,o);}
