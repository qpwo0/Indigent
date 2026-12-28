const A=(i,j)=>1/((i+j)*(i+j+1)/2+i+1);
const n=+process.argv[2];let u=new Float64Array(n).fill(1),v=new Float64Array(n),t=new Float64Array(n);
function Av(v,o){for(let i=0;i<n;i++){let s=0;for(let j=0;j<n;j++)s+=A(i,j)*v[j];o[i]=s;}}
function Atv(v,o){for(let i=0;i<n;i++){let s=0;for(let j=0;j<n;j++)s+=A(j,i)*v[j];o[i]=s;}}
for(let i=0;i<10;i++){Av(u,t);Atv(t,v);Av(v,t);Atv(t,u);}
let a=0,c=0;for(let i=0;i<n;i++){a+=u[i]*v[i];c+=v[i]*v[i];}console.log(Math.sqrt(a/c).toFixed(9));
