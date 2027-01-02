import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from skimage.measure import marching_cubes
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def ell(p,c,r):
    q=(p-np.array(c))/np.array(r); k=np.sqrt((q*q).sum(-1))+1e-9; g=np.sqrt(((q/np.array(r))**2).sum(-1))+1e-9
    return k*(k-1)/g
def cap(p,a,b,ra,rb):
    a=np.array(a,float);b=np.array(b,float);d=b-a;t=np.clip(((p-a)@d)/(d@d),0,1)
    return np.linalg.norm(p-a-t[...,None]*d,axis=-1)-(ra+(rb-ra)*t)
def spine(pts,n=22):
    P=np.array(pts,float);u=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[:,:3],axis=0),axis=1))];t=np.linspace(0,u[-1],n)
    return np.c_[CubicSpline(u,P[:,:3])(t),PchipInterpolator(u,P[:,3])(t)]
def strand(p,pts,n=22):
    S=spine(pts,n);d=np.full(p.shape[:-1],9.)
    for a,b in zip(S[:-1],S[1:]): d=np.minimum(d,cap(p,a[:3],b[:3],a[3],b[3]))
    return d
def box(p,c,h,r):
    q=np.abs(p-np.array(c))-np.array(h)+r; return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def poly2(x,y,pts):  # signed distance to a polygon, negative inside
    P=np.array(pts,float);d=np.full(x.shape,1e9);s=np.ones(x.shape)
    for i in range(len(P)):
        a=P[i];b=P[i-1];e=b-a;wx=x-a[0];wy=y-a[1];t=np.clip((wx*e[0]+wy*e[1])/(e@e),0,1)
        d=np.minimum(d,(wx-e[0]*t)**2+(wy-e[1]*t)**2)
        c1=y>=a[1];c2=y<b[1];c3=e[0]*wy>e[1]*wx
        s=np.where((c1&c2&c3)|(~c1&~c2&~c3),-s,s)
    return s*np.sqrt(d)
def step(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def mesh(f,lo,hi,h):
    ax=[np.arange(l,u+h,h) for l,u in zip(lo,hi)];G=np.stack(np.meshgrid(*ax,indexing='ij'),-1)
    V=np.concatenate([f(s) for s in np.array_split(G,max(1,G[...,0].size//400000))],0)
    v,t,_,_=marching_cubes(V,0,spacing=(h,)*3);return v+np.array(lo),t[:,::-1]
def grad(f,v,e=.004):
    n=np.stack([f(v+np.eye(3)[k]*e)-f(v-np.eye(3)[k]*e) for k in range(3)],-1);return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9)
