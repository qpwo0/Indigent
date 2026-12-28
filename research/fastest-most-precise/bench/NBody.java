public class NBody { static final double PI=3.141592653589793,SM=4*PI*PI,DPY=365.24;
 static double[][] b={{0,0,0,0,0,0,SM},
{4.84143144246472090e+00,-1.16032004402742839e+00,-1.03622044471123109e-01,1.66007664274403694e-03*DPY,7.69901118419740425e-03*DPY,-6.90460016972063023e-05*DPY,9.54791938424326609e-04*SM},
{8.34336671824457987e+00,4.12479856412430479e+00,-4.03523417114321381e-01,-2.76742510726862411e-03*DPY,4.99852801234917238e-03*DPY,2.30417297573763929e-05*DPY,2.85885980666130812e-04*SM},
{1.28943695621391310e+01,-1.51111514016986312e+01,-2.23307578892655734e-01,2.96460137564761618e-03*DPY,2.37847173959480950e-03*DPY,-2.96589568540237556e-05*DPY,4.36624404335156298e-05*SM},
{1.53796971148509165e+01,-2.59193146099879641e+01,1.79258772950371181e-01,2.68067772490389322e-03*DPY,1.62824170038242295e-03*DPY,-9.51592254519715870e-05*DPY,5.15138902046611451e-05*SM}};
 static double energy(){double e=0;for(int i=0;i<5;i++){double[] x=b[i];e+=0.5*x[6]*(x[3]*x[3]+x[4]*x[4]+x[5]*x[5]);for(int j=i+1;j<5;j++){double[] y=b[j];double dx=x[0]-y[0],dy=x[1]-y[1],dz=x[2]-y[2];e-=x[6]*y[6]/Math.sqrt(dx*dx+dy*dy+dz*dz);}}return e;}
 public static void main(String[] a){int n=Integer.parseInt(a[0]);double px=0,py=0,pz=0;for(double[] x:b){px+=x[3]*x[6];py+=x[4]*x[6];pz+=x[5]*x[6];}b[0][3]=-px/SM;b[0][4]=-py/SM;b[0][5]=-pz/SM;
 System.out.printf("%.9f%n",energy());
 for(int s=0;s<n;s++){for(int i=0;i<5;i++)for(int j=i+1;j<5;j++){double[] x=b[i],y=b[j];double dx=x[0]-y[0],dy=x[1]-y[1],dz=x[2]-y[2],d2=dx*dx+dy*dy+dz*dz,mag=0.01/(d2*Math.sqrt(d2));x[3]-=dx*y[6]*mag;x[4]-=dy*y[6]*mag;x[5]-=dz*y[6]*mag;y[3]+=dx*x[6]*mag;y[4]+=dy*x[6]*mag;y[5]+=dz*x[6]*mag;}
 for(double[] x:b){x[0]+=0.01*x[3];x[1]+=0.01*x[4];x[2]+=0.01*x[5];}}
 System.out.printf("%.9f%n",energy());}}
