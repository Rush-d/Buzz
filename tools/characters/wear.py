# One torso and one pair of sleeves under every outfit, so any outfit fits any build.
import numpy as np
from sdf import *
import model as M
from model import X,Y,Z,mir,torso,sleeve,SH,DIR,UP,LO,EL,WR,VEE
def base(p,o=.012,k=.085): return smin(torso(p,o),sleeve(p,o*.6),k)
def along(p): return (mir(p)-SH)@DIR
def cutneck(d,p,o=.03): return smax(d,Y(p)-(1.97-.16*step(-.05,.25,Z(p))),o)
def hem(p,d,y=.385): return smax(d,-(Y(p)-y),.03)
def vee(d,p,P=VEE): q=mir(p);return smax(d,-np.maximum(poly2(X(p),Y(p),P),.03-Z(p)),.022)
def lapelshell(p,P,lo=.012,hi=.055,zc=.02): x=np.abs(X(p));t=torso(p,0);return smax(smax(t-hi,poly2(x,Y(p),P),.03),np.maximum(-(t-lo+.03),zc-Z(p)),.01)
def backcollar(p,hi=.05,y0=1.76): t=torso(p,0);return smax(smax(smax(t-hi,y0-Y(p),.03),Y(p)-2.015,.03),np.maximum(Z(p)-.06,np.abs(X(p))-.345),.02)
# tailored
NOTCH=[(.0,1.13),(.10,1.27),(.245,1.49),(.345,1.64),(.235,1.665),(.19,1.60),(.155,1.50),(.08,1.335)]
COLL=[(.185,1.60),(.225,1.690),(.325,1.70),(.335,1.80),(.28,1.97),(.20,2.05),(.165,2.05),(.165,1.72)]
def tailored(p,low=1.14):
    x,y,z=np.abs(X(p)),Y(p),Z(p);sx=X(p);f=step(.0,.08,z);d=base(p)
    fl=poly2(x,y,[(.215,.80),(.425,.815),(.425,.70),(.215,.685)]);d=d-.020*step(.010,-.010,fl)*f
    d=d+.014*np.exp(-((sx-.018)/.011)**2)*f*step(low,low-.04,y)+.012*np.exp(-(x/.010)**2)*step(.0,-.06,z)*step(.95,.9,y)
    d=vee(d,p);w=np.maximum(0,.62-y)**2*3.4;d=smax(d,-np.maximum(x-w,-z),.03);return hem(p,d)
def notch(p): return lapelshell(p,NOTCH)
def collar(p): return np.minimum(lapelshell(p,COLL,.012,.060,-.02),backcollar(p))
SHAWL=[(.0,1.07),(.11,1.20),(.235,1.40),(.335,1.60),(.35,1.74),(.30,1.93),(.20,2.05),(.165,2.05),(.17,1.72),(.155,1.50),(.08,1.325)]
def shawl(p): return np.minimum(lapelshell(p,SHAWL,.012,.058,-.02),backcollar(p))
def front(f):  # only keep what an open jacket shows
    return lambda p: smax(f(p),np.maximum(np.abs(X(p))-np.where(Y(p)>1.68,.27,.235),-.30-Z(p)+9*(Y(p)<1.70)*(Z(p)<.05)),.03)
shirt=lambda p: M.shirt(p)
def bowtie(p):
    e=mir(p);zc=.30;x,y,z=X(e),Y(e)-1.775,Z(e)-zc;q=np.stack([x,y,z],-1);d=ell(q,(.125,0,0),(.125,.088,.05));d=smax(d,-(np.abs(y)-.03-.42*x)*-1,.02) if 0 else d
    d=smax(d,np.abs(y)-(.030+.42*x),.03);d=d+.010*np.exp(-(y/.014)**2)*step(.16,.05,x);return np.minimum(d,ell(q,(0,0,.012),(.040,.045,.048)))
def square(p): x,y=X(p),Y(p);return smax(smax(torso(p,.030),poly2(x,y,[(.285,1.37),(.425,1.385),(.405,1.455),(.37,1.42),(.335,1.465),(.295,1.43)]),.008),-Z(p),.01)
def btn(ys,x=.045,r=.034,o=.016):
    def f(p):
        d=np.full(p.shape[:-1],9.)
        for y in ys:
            zz=np.linspace(.12,.5,500);v=torso(np.stack([np.full(500,x),np.full(500,y),zz],-1),o);z=zz[np.where(v<0)[0][-1]];d=np.minimum(d,ell(p,(x,y,z),(r,r,.018)))
        return d
    return f
def chest(p): # bare neckline
    return smax(smax(torso(p,-.018),np.abs(X(p))-.27,.02),np.maximum(1.28-Y(p),-Z(p)-.05),.02)
def camisole(p): x,y=np.abs(X(p)),Y(p);return smax(smax(torso(p,-.004),y-(1.49-.22*np.exp(-(x/.06)**2)*.35+.5*x*x),.015),np.maximum(np.abs(X(p))-.27,np.maximum(1.0-y,-Z(p))),.01)
def pendant(p):
    L=[];q=mir(p);P=[]
    for x in np.linspace(0,.19,7):
        y=1.50+.30*(x/.19)**1.7;zz=np.linspace(.0,.5,500);v=torso(np.stack([np.full(500,x),np.full(500,y),zz],-1),-.010);P.append((x,y,zz[np.where(v<0)[0][-1]],.011))
    d=strand(q,P,14);x,y,z=X(p),Y(p),Z(p);return np.minimum(d,ell(p,(0,1.455,P[0][2]+.012),(.040,.052,.026)))
def roll(p):
    d=smax(smax(torso(p,-.016),np.abs(X(p))-.27,.02),np.maximum(1.0-Y(p),-Z(p)),.02);c=cap(p,(0,1.72,-.045),(0,2.07,-.06),.262,.235)
    a=np.arctan2(X(p),Z(p)+.06);c=c+.009*np.abs(np.sin(a*17));c=smax(c,np.abs(Y(p)-1.985)-.125,.05);n=smax(cap(p,(0,1.6,-.03),(0,2.0,-.05),.25,.225),Y(p)-2.0,.02);return np.minimum(smin(d,smax(n,1.6-Y(p),.02),.05),c)
# casual
def ribs(p,f,a): return f+.011*np.abs(np.sin(a))
def cuffrib(o=.03,h=.07,rib=1):
    def f(p): s=along(p);q=mir(p);v=q-SH-s[...,None]*DIR;a=np.arctan2(v[...,2],v@np.array([DIR[1],-DIR[0],0])*-1);d=np.linalg.norm(v,axis=-1)-.128-o*.5+rib*.007*np.abs(np.sin(a*10));return smax(d,np.abs(s-(UP+LO-.035))-h,.025)
    return f
def hemrib(o=.03,y0=.34,y1=.50,rib=1):
    def f(p): a=np.arctan2(X(p)/.5,Z(p)/.33);return smax(torso(p,o-.012)+rib*.010*np.abs(np.sin(a*26)),np.abs(Y(p)-(y0+y1)/2)-(y1-y0)/2,.03)
    return f
def soft(p,o=.035): # loose cloth with a few folds
    y,z=Y(p),Z(p);s=along(p);d=base(p,o,.11);d=d-.010*np.sin(9*y+3.5*np.abs(X(p))+1.2*np.sin(5*X(p)))*np.exp(-((y-.66)/.13)**2);return d
def hoodie(p):
    d=soft(p);x,y=np.abs(X(p)),Y(p);P=poly2(x,y,[(-.01,1.0),(.20,1.0),(.33,.80),(.345,.60),(-.01,.60)]);d=d-.032*step(.014,-.014,P)*step(0,.08,Z(p));s=along(p)
    return smax(smax(cutneck(d,p),.45-y,.03),s-(UP+LO-.07),.02)
def hood(p):
    q=mir(p);d=strand(q,[(0,1.60,.335,.060),(.13,1.70,.30,.075),(.255,1.84,.12,.100),(.29,1.93,-.10,.130),(.19,1.93,-.29,.155),(0,1.89,-.36,.165)],22);d=smax(d,-cap(p,(0,1.7,.02),(0,2.3,.0),.225,.30),.05);return d
def hoodin(p): return smax(cap(p,(0,1.6,-.02),(0,1.90,-.03),.235,.27),np.abs(Y(p)-1.78)-.10,.02)
def cords(p):
    q=mir(p);d=strand(q,[(.11,1.66,.375,.014),(.125,1.52,.385,.014),(.12,1.36,.388,.014),(.13,1.24,.385,.014)],12);return np.minimum(d,cap(q,(.13,1.24,.385),(.132,1.17,.382),.021,.021))
def vest_torso(p,o=.034): # body without sleeves, seam at the armhole
    s=along(p);d=soft(p,o);return d
def bomber(p): d=soft(p,.034)+.014*np.exp(-(X(p)/.010)**2)*step(0,.06,Z(p));return smax(smax(cutneck(d,p),.47-Y(p),.03),np.minimum(along(p)-.03,.10-sleeve(p)),.015)
def bsleeve(p): s=along(p);return smax(smax(sleeve(p,.022),.02-s,.02),s-(UP+LO-.07),.02)
def ring(p,y=1.90,R=.262,r=.060,tz=.10,rib=1): q=p-np.array([0,y,-.045]);e=Y(q)+tz*Z(q)*1.6;a=np.arctan2(X(q),Z(q));rr=np.hypot(X(q)*.97,Z(q));return np.hypot((rr-R),e*.72)-r+rib*.007*np.abs(np.sin(a*19))
def crew(p): return ring(p,1.885,.268,.058,.16)
def snaps(p): return btn([1.56,1.36,1.16,.96,.76,.58],.0,.026,.036)(p)
def stripe(f,ax,c,h,o):  # a printed band: shell of f between two planes
    return lambda p: smax(f(p)-o,np.abs(ax(p)-c)-h,.006)
def letter(p): x,y=X(p)-.27,Y(p)-1.36;P=[((.058 if k%2 else .125)*np.cos(k*np.pi/5+np.pi/2),(.058 if k%2 else .125)*np.sin(k*np.pi/5+np.pi/2)) for k in range(10)];return smax(smax(torso(p,.050),poly2(x,y,P),.008),-Z(p),.01)
def fitted(p): d=base(p,.006,.09);d=d-.022*np.exp(-((np.abs(X(p))-.20)/.15)**2-((Y(p)-1.46)/.14)**2)*step(0,.1,Z(p));return smax(smax(cutneck(d,p),.38-Y(p),.03),along(p)-(UP+LO-.05),.02)
YOKE=[(-.01,1.16),(.09,1.27),(.30,1.50),(.47,1.66),(.47,1.80),(.30,1.95),(-.01,1.95)]
def yoke(p): x=np.abs(X(p));return smax(smax(smin(torso(p,.022),sleeve(p,.014),.09)-.022*np.exp(-((x-.20)/.15)**2-((Y(p)-1.46)/.14)**2)*step(0,.1,Z(p)),poly2(x,Y(p)-.0*step(0,-.1,Z(p)),YOKE),.02),Y(p)-(1.975-.12*step(-.05,.25,Z(p))),.03)
def yokeline(p): x=np.abs(X(p));e=poly2(x,Y(p),YOKE);return smax(smin(torso(p,.042),sleeve(p,.034),.09)-.022*np.exp(-((x-.20)/.15)**2-((Y(p)-1.46)/.14)**2)*step(0,.1,Z(p)),np.maximum(np.abs(e)-.017,Y(p)-1.70),.012)
def bolt(p): return smax(smax(torso(p,.062),poly2(X(p),Y(p),[(.05,1.72),(-.115,1.43),(-.012,1.445),(-.065,1.20),(.125,1.50),(.018,1.49),(.12,1.72)]),.01),-Z(p),.01)
def belt(p): return smax(torso(p,.030),np.abs(Y(p)-.60)-.060,.02)
def plate(p): zz=.37;return np.minimum(smax(ell(p,(0,.60,zz),(.165,.125,.055)),-9+0*X(p),.01),smax(np.hypot(X(p)/1.3,Y(p)-.60)-.085,np.abs(Z(p)-.415)-.014,.01))
def armband(c,h=.030,o=.030): return lambda p: smax(sleeve(p,o),np.abs(along(p)-c)-h,.012)
BL=[(.0,1.12),(.13,1.22),(.34,1.45),(.43,1.62),(.29,1.70),(.20,1.66),(.165,1.52),(.085,1.34)]
BC=[(.19,1.64),(.28,1.72),(.385,1.74),(.35,1.87),(.27,1.99),(.20,2.05),(.165,2.05),(.165,1.72)]
def biker(p):
    sx,x,y,z=X(p),np.abs(X(p)),Y(p),Z(p);d=base(p,.022,.085);f=step(0,.08,z)
    d=d+.014*np.exp(-((sx-.02)/.011)**2)*f*step(1.14,1.1,y);d=d+.010*np.exp(-((y-1.17+.0*x)/.010)**2)*step(0,-.06,z)
    for c in (-.02,.08,.18): d=d+.006*np.exp(-((along(p)-c)/.010)**2)
    return smax(smax(vee(d,p),.46-y,.03),along(p)-(UP+LO-.03),.02)
def blapel(p): return np.minimum(lapelshell(p,BL,.022,.066),np.minimum(lapelshell(p,BC,.022,.074,-.02),backcollar(p,.06)))
def zips(p):
    t=torso(p,.022);x,y=X(p),Y(p);f=-Z(p)
    def seg(a,b,w=.011): a=np.array(a);b=np.array(b);v=b-a;u=np.clip(((x-a[0])*v[0]+(y-a[1])*v[1])/(v@v),0,1);return np.hypot(x-a[0]-u*v[0],y-a[1]-u*v[1])-w
    e=np.minimum(seg((.018,1.12),(.018,.50)),np.minimum(seg((.20,.84),(.40,.95)),seg((-.20,.84),(-.40,.95))));return smax(smax(np.abs(t)-.016,e,.006),f,.01)
def bbelt(p): return smax(torso(p,.040),np.abs(Y(p)-.475)-.045,.015)
def buckle(p): return smax(np.maximum(box(p,(.0,.475,.385),(.085,.062,.022),.02),-box(p,(.0,.475,.385),(.050,.030,.1),.01)),-9+0*X(p),.01)
def tee(p): return smax(smax(cutneck(torso(p,-.012),p),np.abs(X(p))-.27,.02),np.maximum(1.0-Y(p),-Z(p)-.05),.02)
def studs(p):
    q=mir(p);d=np.full(p.shape[:-1],9.)
    for x,y in ((.345,1.60),(.30,1.50)): 
        zz=np.linspace(.0,.5,400);v=torso(np.stack([np.full(400,x),np.full(400,y),zz],-1),.070);d=np.minimum(d,ell(q,(x,y,zz[np.where(v<0)[0][-1]]),(.020,.020,.014)))
    return d
def knit(p):
    d=soft(p,.030);y=Y(p);a=X(p)*13;d=d+.007*np.abs(np.sin(a*1.6))*step(.0,.05,sleeve(p)+.0);return smax(smax(cutneck(d,p),.47-y,.03),along(p)-(UP+LO-.07),.02)
def kn(o): return lambda p: smin(torso(p,.030+o),sleeve(p,.018+o),.11)
def bands(ys,h,o=.010):
    def f(p): e=np.min([np.abs(Y(p)-y) for y in ys],0)-h;return smax(smax(kn(o)(p),e,.008),np.minimum(along(p)-.10,.10-sleeve(p)),.01)
    return f
def wshirt(p): d=base(p,-.002,.07);d=d-.008*np.sin(11*Y(p)+4*np.abs(X(p)))*np.exp(-((along(p)-UP)/.16)**2);return smax(smax(smax(d,Y(p)-1.98,.02),.53-Y(p),.02),along(p)-(UP+LO-.05),.02)
def wcollar(p): return smax(M.shirt(p),1.60-Y(p),.01)
WV=[(0,1.02),(.10,1.22),(.20,1.48),(.255,1.72),(.27,2.1),(-.27,2.1),(-.255,1.72),(-.20,1.48),(-.10,1.22)]
def waistcoat(p):
    x,y,z=np.abs(X(p)),Y(p),Z(p);d=torso(p,.030);d=vee(d,p,WV);d=smax(d,-(ell(p*np.array([0,1,1])+np.stack([x,0*x,0*x],-1),(.60,1.50,.0),(.19,.345,.34))),.03)
    d=smax(d,Y(p)-1.93,.03);lo=.46-.10*np.exp(-((x-.10)/.10)**2)*step(0,.1,z)+.05*step(.06,.0,x)*step(0,.1,z);d=d+.014*np.exp(-((X(p)-.018)/.011)**2)*step(0,.08,z)*step(1.05,1.0,y)
    w=poly2(x,y,[(.20,.84),(.38,.86),(.38,.82),(.20,.80)]);d=d-.014*step(.008,-.008,w)*step(0,.08,z);return smax(d,lo-y,.02)
def sgarter(p): return armband(.26,.022,.012)(p)
def legs(p): return M.trousers(p)
