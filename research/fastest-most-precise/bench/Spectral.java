public class Spectral { static double A(int i,int j){return 1.0/((i+j)*(i+j+1)/2+i+1);}
 public static void main(String[] a){int n=Integer.parseInt(a[0]);double[] u=new double[n],v=new double[n],t=new double[n];java.util.Arrays.fill(u,1);
 for(int k=0;k<10;k++){av(n,u,t);atv(n,t,v);av(n,v,t);atv(n,t,u);}double x=0,y=0;for(int i=0;i<n;i++){x+=u[i]*v[i];y+=v[i]*v[i];}System.out.printf("%.9f%n",Math.sqrt(x/y));}
 static void av(int n,double[] v,double[] o){for(int i=0;i<n;i++){double s=0;for(int j=0;j<n;j++)s+=A(i,j)*v[j];o[i]=s;}}
 static void atv(int n,double[] v,double[] o){for(int i=0;i<n;i++){double s=0;for(int j=0;j<n;j++)s+=A(j,i)*v[j];o[i]=s;}}}
