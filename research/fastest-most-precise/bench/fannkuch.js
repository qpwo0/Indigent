function fannkuch(n){const perm1=[...Array(n).keys()],count=new Array(n).fill(0);let maxf=0,chk=0,r=n,pc=0;
for(;;){while(r!==1){count[r-1]=r;r--;}const perm=perm1.slice();let flips=0,k=perm[0];
while(k){for(let i=0,j=k;i<j;i++,j--){const t=perm[i];perm[i]=perm[j];perm[j]=t;}flips++;k=perm[0];}
maxf=Math.max(maxf,flips);chk+=pc%2===0?flips:-flips;
for(;;){if(r===n)return[chk,maxf];const p0=perm1[0];for(let i=0;i<r;i++)perm1[i]=perm1[i+1];perm1[r]=p0;count[r]--;if(count[r]>0)break;r++;}pc++;}}
const n=+process.argv[2];const[c,m]=fannkuch(n);console.log(c);console.log(`Pfannkuchen(${n}) = ${m}`);
