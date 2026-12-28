fn a(i:usize,j:usize)->f64{1.0/(((i+j)*(i+j+1)/2+i+1) as f64)}
fn main(){let n:usize=std::env::args().nth(1).unwrap().parse().unwrap();let mut u=vec![1.0;n];let mut v=vec![0.0;n];let mut t=vec![0.0;n];
let av=|v:&Vec<f64>,o:&mut Vec<f64>|{for i in 0..n{let mut s=0.0;for j in 0..n{s+=a(i,j)*v[j];}o[i]=s;}};
let atv=|v:&Vec<f64>,o:&mut Vec<f64>|{for i in 0..n{let mut s=0.0;for j in 0..n{s+=a(j,i)*v[j];}o[i]=s;}};
for _ in 0..10{av(&u,&mut t);atv(&t,&mut v);av(&v,&mut t);atv(&t,&mut u);}
let(mut x,mut y)=(0.0,0.0);for i in 0..n{x+=u[i]*v[i];y+=v[i]*v[i];}println!("{:.9}",(x/y).sqrt());}
