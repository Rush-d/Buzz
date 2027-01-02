# Six contestants on the presenter's skull, so hats, glasses and headphones fit everyone.
import numpy as np
from sdf import *
import model as M
from model import X,Y,Z,mir,groove
def scalp(p,t,q=(0,0,0)): return ell(p,(0,.16,-.06),(.69+t+q[0],.73+t+q[1],.75+t+q[2]))
C=dict(
 alex=dict(jw=.65,jd=.66,cy=-.815,cw=.22,ck=.20,nr=.112,nl=.84,br=1,sq=.35),
 iris=dict(jw=.64,jd=.62,cy=-.79,cw=.17,ck=.17,cx=.37,nr=.082,nl=.80,br=.4,sq=0),
 savvas=dict(jw=.665,jd=.68,cy=-.84,cw=.25,ck=.21,nr=.138,nl=.83,br=1.05,sq=.5),
 tigre=dict(jw=.69,jd=.69,cy=-.86,cw=.30,ck=.20,nr=.122,nl=.86,br=1.25,sq=1),
 nefeli=dict(jw=.605,jd=.60,cy=-.775,cw=.16,ck=.15,cx=.35,nr=.078,nl=.79,br=.35,sq=0),
 leon=dict(jw=.66,jd=.68,cy=-.85,cw=.26,ck=.20,nr=.118,nl=.85,br=1.1,sq=.7))
head=M.faceform
def sides(p,t=0.,deep=1.):       # cropped sides with combed grooves and a clean hairline
    q=mir(p);x,y,z=X(q),Y(q),Z(q)
    d=ell(q,(0,.19,-.18),(.745+t,.70+t,.66+t));d=smin(d,ell(q,(0,-.22,-.40),(.52+t,.44,.30+t)),.2)
    r=np.sqrt((z-.16)**2+(y+.32)**2);line=.24-.5*np.maximum(0,.30-y)-.42*step(.45,.85,y)*(y-.45);fade=step(-.02,.20,line-z)
    d=d+.020*deep*fade*groove(r+.06*x,7)*step(.30,.60,x)+.014*deep*groove(np.arctan2(x,-z+.01)*.5,8)*step(.05,.35,-z-.2)*step(.50,.22,x)
    d=smax(d,(z-line)*.85,.07);ear=-ell(q,(.74,-.09,-.235),(.5,.265,.205))
    low=np.where(z>-.235,-(y+.05)-.9*np.maximum(0,.06-np.abs(z-.06))*2.2,-(y+.60))
    return smax(smax(d,low*.8,.03),ear,.03)
def merge(L,k): 
    d=None
    for a in L: d=a if d is None else smin(d,a,k)
    return d
def h_alex(p):                   # side part, one big wave falling across
    L=[]
    for j,z in enumerate((-.52,-.34,-.14,.07,.27,.45)):
        f=j/5;up=.05*f
        L.append(strand(p,[(-.31,.72-.10*abs(z+.1),z-.02,.07),(-.20,.86+up,z+.05,.13),(.06,.96+up,z+.10+.06*f,.165),(.36,.89+up,z+.12+.10*f,.165),(.60,.70+.02*f,z+.08+.03*f,.125),(.70,.52+.02*f,z+.0,.05)],16))
    d=merge(L,.022);F=[[(-.33,.72,.38,.06),(-.22,.90,.46,.12),(.02,1.03,.52,.145),(.28,1.04,.52,.135),(.50,.93,.46,.10),(.62,.84,.40,.06),(.68,.72,.34,.012)],
       [(-.33,.68,.44,.06),(-.20,.80,.58,.12),(.04,.87,.68,.135),(.29,.83,.67,.125),(.50,.68,.56,.10),(.65,.50,.42,.065),(.70,.34,.30,.012)],
       [(-.32,.63,.50,.05),(-.18,.67,.65,.095),(.03,.68,.735,.105),(.23,.62,.72,.085),(.39,.50,.64,.05),(.47,.39,.58,.01)]]
    for a in F: d=smin(d,strand(p,a,18),.014)
    l=merge([strand(p,[(-.33,.74-.1*abs(z+.1),z,.06),(-.47,.74,z+.03,.10),(-.62,.56,z+.0,.10),(-.68,.38,z-.04,.03)],10) for z in (-.45,-.24,-.03,.18,.34)],.03)
    d=smin(smin(d,l,.018),smax(scalp(p,.06),.42-Y(p),.05),.05)
    return smin(smax(d,(.50-Y(p))*.9,.06),sides(p),.02)
def strands_from_part(ang,rows,part,n=18):
    out=[]
    for s in (-1,1):
        for k,a in enumerate(ang):
            P=[(part[0]+s*.05,.90,part[1]-.55*(1-np.cos(a))*.5,.09)]
            for y,R,r,w in rows: P.append((s*np.sin(a+w*np.sin(5*y+k))*R*1.0,y,np.cos(a+w*np.sin(5*y+k))*R*.97-.09,r))
            out.append((s,k,P))
    return out
def face_open(p,w=.60,cy=-.26,h=.78): return -ell(p,(0,cy,.95),(w,h,.86))
def inside(p): return -ell(p,(0,-.62,.02),(.60,.80,.56))
def h_iris(p):                   # rounded bob with a swept fringe
    q=mir(p);x,y,z=X(p),Y(p),Z(p);ax=np.abs(x);a=np.arctan2(ax,-(z+.09))
    d=ell(p,(0,.17,-.09),(.83,.80,.83));low=ell(p,(0,-.24,-.10),(.885,.60,.80));d=smin(d,low,.25)
    d=d+.022*groove(a*.62+.05*np.sin(4*y),8)*step(.85,.35,y)
    d=smax(d,-(y+.60-.10*step(-.3,.5,z)),.17);d=smax(d,inside(p),.13);d=smax(d,face_open(p,.60,-.20,.93),.13)
    L=[]
    for j in range(6):
        f=j/5;L.append(strand(p,[(-.26+.02*j,.90-.02*j,.12+.09*j,.08),(-.10+.03*j,.90-.045*j,.46+.045*j,.145),(.18+.02*j,.76-.065*j,.66+.008*j,.14),(.46+.015*j,.53-.07*j,.58-.02*j,.115),(.68,.20-.08*j,.34-.02*j,.06)],14))
    l=[strand(p,[(-.30,.86,.14+.10*j,.07),(-.43,.76-.05*j,.38+.09*j,.135),(-.60,.50-.05*j,.42+.04*j,.115),(-.70,.16,.32,.06)],12) for j in range(3)]
    d=smin(smin(d,merge(L,.035),.05),merge(l,.035),.05)
    t=strand(q,[(.80,-.10,.10,.10),(.845,-.34,.13,.12),(.76,-.56,.24,.10),(.62,-.64,.36,.045),(.56,-.60,.43,.008)],14);return smin(d,t,.03)
def h_nefeli(p):                 # long soft waves over both shoulders
    L=[]
    for s,k,P in strands_from_part((.80,1.10,1.42,1.78,2.16,2.56,2.96),[(.62,.70,.15,0),(.22,.80,.155,.03),(-.20,.835,.155,.06),(-.58,.80,.15,.085),(-.92,.74,.13,.10),(-1.16,.70,.075,.12),(-1.28,.72,.012,.12)],(-.14,.28)):
        L.append(strand(p,P,20))
    d=merge(L,.028)
    d=smin(d,smax(scalp(p,.075),face_open(p,.60,-.16,.90),.06),.04)
    back=smax(ell(p,(0,-.25,-.16),(.80,1.02,.68)),inside(p),.05);back=smax(smax(back,Z(p)-.05,.1),-(Y(p)+1.26),.18);d=smin(d,back,.04)
    F=[]
    for j in range(5):
        F.append(strand(p,[(-.14,.94-.01*j,.10+.09*j,.08),(.02+.02*j,.93-.045*j,.46+.05*j,.14),(.28+.02*j,.76-.065*j,.64+.008*j,.135),(.54,.48-.07*j,.52-.02*j,.115),(.70,.10-.06*j,.28,.07)],14))
    for j in range(4): F.append(strand(p,[(-.16,.94,.10+.10*j,.08),(-.34,.84-.05*j,.42+.07*j,.135),(-.57,.54-.06*j,.47+.01*j,.12),(-.71,.12,.26,.07)],12))
    return smin(d,merge(F,.035),.05)
rs=np.random.default_rng(4)
_i=np.arange(230)+.5;_y=1-2*_i/230;_a=_i*2.399963;_d=np.stack([np.sqrt(1-_y*_y)*np.cos(_a),_y,np.sqrt(1-_y*_y)*np.sin(_a)],1)
_c=np.array([0,.20,-.09])+_d*np.array([.70,.76,.72])
def _keep(c): x,y,z=abs(c[0]),c[1],c[2]; return y>(.50 if z>.25 else (.50-(.25-z)*.55 if z>-.05 else (.33-( -.05-z)*1.1)))and y>-.34
_c=np.array([c for c in _c if _keep(c)]);_r=rs.uniform(.108,.142,len(_c))+.022*(_c[:,1]>.6)
def h_savvas(p):                 # tight curls
    d=np.full(p.shape[:-1],9.)
    for c,r in zip(_c,_r):
        v=p-c;e=np.sqrt((v*v).sum(-1));d=smin(d,e-r+.012*np.cos(38*e+3*np.arctan2(v[...,0],v[...,1]+v[...,2]*.5)),.022)
    d=smin(d,smax(scalp(p,.05),.50-Y(p),.05),.04);return smin(d,sides(p,-.035,.4),.03)
def h_tigre(p):                  # shaved sides, carved crest
    q=p.copy();q[...,0]*=1.18;L=[]
    for j,(z,h) in enumerate(((.60,.40),(.44,.56),(.24,.60),(.02,.54),(-.20,.46),(-.42,.36),(-.60,.24))):
        y0=.14+.74*np.sqrt(max(0,1-((z+.04)/.78)**2));n=np.array([0,y0-.14,(z+.04)]);n/=np.linalg.norm(n)
        b=np.array([0,y0-.05,z]);m=b+n*h*.55+np.array([0,.03,.02]);t=b+n*h+np.array([0,.05,-.16])
        L.append(strand(q,[(*b,.17),(*m,.145),(*(m*.45+t*.55),.085),(*t,.008)],10))
    d=merge(L,.03);return smin(d,sides(p,-.012,.25),.05)
def h_leon(p):                   # thick tousled crop pushed up at the front
    L=[]
    for z,row in ((.60,(-.36,-.13,.11,.34)),(.38,(-.50,-.24,.02,.28,.50)),(.12,(-.56,-.30,-.02,.26,.54)),(-.16,(-.50,-.20,.10,.40)),(-.42,(-.36,-.06,.24))):
        for k,x in enumerate(row):
            y0=.16+.72*np.sqrt(max(0,1-(x/.72)**2-((z+.06)/.80)**2));n=np.array([x*.9,y0-.16+.15,(z+.06)*.9]);n/=np.linalg.norm(n);b=np.array([x,y0-.02,z]);j=((k*7+int(z*50))%5-2)*.05;h=.20+.13*(z>.3)
            m=b+n*h*.6+np.array([.03+j*.5,.03,.05]);t=b+n*h+np.array([.16+j,.10,.02-.10*(z>.3)])
            L.append(strand(p,[(*(b-n*.08),.17),(*b,.175),(*m,.145),(*(m*.35+t*.65),.09),(*t,.012)],9))
    d=merge(L,.075);d=smin(d,smax(scalp(p,.07),.46-Y(p),.05),.05);return smin(smax(d,(.47-Y(p))*.9,.05),sides(p,.01),.02)
HAIR=dict(alex=h_alex,iris=h_iris,savvas=h_savvas,tigre=h_tigre,nefeli=h_nefeli,leon=h_leon)
# ---------- things worn on the head ----------
def dome(p,t,cy=.20): return ell(p,(0,cy,-.07),(.70+t,.72+t,.765+t))
def arcring(p,y,rx,rz,cz=-.07): return ell(np.stack([X(p),np.zeros_like(X(p)),Z(p)],-1),(0,0,cz),(rx,1,rz))
def tilt(p,a,y=.45): q=p.copy();c,s=np.cos(a),np.sin(a);Yy=Y(p)-y;q[...,1]=Yy*c+Z(p)*s+y;q[...,2]=-Yy*s+Z(p)*c;return q
def slabring(p,y,h,rx,rz,t,r=.02): return smax(np.abs(arcring(p,y,rx,rz))-t,np.abs(Y(p)-y)-h,r)
def cap_d(p):
    q=tilt(p,.06);x,y,z=X(q),Y(q),Z(q);d=dome(q,.13);a=np.arctan2(x,z+.07)
    d=d+.012*np.exp(-(((a/(np.pi/3)+.5)%1-.5)/.022)**2)*step(1.03,.95,y);d=smax(d,.47-y,.025);d=smax(d,-np.maximum(dome(q,.085),.9-9*0*y-9),.01)
    return smin(d,ell(q,(0,1.05,-.07),(.07,.035,.07)),.01)
def cap_b(p):
    q=tilt(p,.06);x,y,z=X(q),Y(q),Z(q);b=y-.50+.34*x*x+.10*np.maximum(z-.7,0);o=ell(np.stack([x,0*x,z],-1),(0,0,.52),(.70,1,.80));return smax(smax(np.abs(b)-.026,o,.03),.55-z,.02)
def patch_star(p,cx,cy,cz,R,ax=0,ay=0,t=.03):
    x,y,z=X(p)-cx,Y(p)-cy,Z(p)-cz;y,z=y*np.cos(ax)+z*np.sin(ax),-y*np.sin(ax)+z*np.cos(ax);x,z=x*np.cos(ay)-z*np.sin(ay),x*np.sin(ay)+z*np.cos(ay)
    P=[((R*.46 if k%2 else R)*np.cos(k*np.pi/5+np.pi/2),(R*.46 if k%2 else R)*np.sin(k*np.pi/5+np.pi/2)) for k in range(10)];e=poly2(x,y,P);return smax(e,np.abs(z)-t-.14*np.maximum(-e,0),.01)
def cap_s(p): return patch_star(p,0,.755,.735,.16,-.42)
def bean_d(p):
    q=tilt(p,.10);a=np.arctan2(X(q),Z(q)+.07);d=dome(q,.13,.25)+.016*np.abs(np.sin(a*14))*step(1.10,.9,Y(q));return smax(d,.50-Y(q),.03)
def bean_b(p):
    q=tilt(p,.10);a=np.arctan2(X(q),Z(q)+.07);d=dome(q,.185,.25)+.018*np.abs(np.sin(a*20));return smax(smax(d,np.abs(Y(q)-.49)-.125,.06),-dome(q,.07,.25),.03)
def bean_p(p):
    v=p-np.array([0,1.24,-.16]);e=np.sqrt((v*v).sum(-1))+1e-6;n=v/e[...,None];return (e-.185+.016*np.sin(13*n[...,0])*np.sin(13*n[...,1])*np.sin(13*n[...,2]))*.8
def crown_r(p):
    x,y,z=X(p),Y(p),Z(p);a=np.arctan2(x,z+.07);r=arcring(p,0,.66,.70);top=.93+.27*np.abs(((a/(2*np.pi)*9)%1)-.5)*2*1.0
    fl=.10*(y-.7);return smax(smax(np.abs(r-fl)-.032,y-top,.02),.64-y,.02)
def crown_b(p): return np.minimum(slabring(p,.665,.045,.665,.705,.055,.03),slabring(p,.835,.018,.68,.72,.045,.02))
def crown_t(p):
    d=np.full(p.shape[:-1],9.)
    for k in range(9): a=(k)/9*2*np.pi;d=np.minimum(d,ell(p,(.715*np.sin(a),1.235,-.07+.76*np.cos(a)),(.052,.052,.052)))
    return d
def crown_g(p):
    d=np.full(p.shape[:-1],9.)
    for k in range(9): a=(k)/9*2*np.pi;d=np.minimum(d,ell(p,(.70*np.sin(a),.752,-.07+.74*np.cos(a)),(.055,.06,.055)))
    return d
def hat_h(p):
    q=tilt(p,.10);r=np.hypot(X(q),Z(q)+.07);y=Y(q);w=.655+.05*((y-1.0)/.5)**2;d=smax(r-w,np.abs(y-1.03)-.47,.05)
    br=smax(np.hypot(r-.80,0)-.25,np.abs(y-.565-.35*(X(q))**2*.35)-.028,.025);return smin(d,br,.04)
def hat_b(p): q=tilt(p,.10);r=np.hypot(X(q),Z(q)+.07);return smax(np.abs(r-.665)-.028,np.abs(Y(q)-.70)-.085,.02)
def phone_b(p):
    x,y,z=X(p),Y(p),Z(p);r=ell(np.stack([x,y,0*z],-1),(0,.12,0),(.90,1.02,1));d=smax(np.abs(r)-.035,np.abs(z+.10)-.085,.03);return smax(d,.02-y,.02)
def phone_c(p): q=mir(p);return smax(np.hypot((Y(q)+.07)/1.12,Z(q)+.16)-.235,np.abs(X(q)-.915)-.085,.06)
def phone_p(p): q=mir(p);r=np.hypot((Y(q)+.07)/1.12,Z(q)+.16);return smax(np.hypot(np.maximum(np.abs(r-.15)-.02,0),0)+np.abs(r-.15)*.0-.055,np.abs(X(q)-.82)-.05,.045)
def phone_g(p): q=mir(p);r=np.hypot((Y(q)+.07)/1.12,Z(q)+.16);return np.minimum(smax(np.abs(r-.165)-.022,np.abs(X(q)-1.0)-.022,.015),smax(r-.07,np.abs(X(q)-1.0)-.018,.012))
def band_d(p): q=tilt(p,-.06,.5);d=dome(q,.130,.18);return smax(smax(d,np.abs(Y(q)-.50)-.095,.045),-dome(q,.0,.18),.02)
def band_s(p): q=tilt(p,-.06,.5);d=dome(q,.139,.18);return smax(smax(d,np.abs(np.abs(Y(q)-.50)-.034)-.013,.006),-dome(q,.05,.18),.01)
def bow(p):
    v=(p-np.array([.42,1.06,.30]))/1.5;c,s=np.cos(-.42),np.sin(-.42);x=v[...,0]*c-v[...,1]*s;y=v[...,0]*s+v[...,1]*c;z=v[...,2];ax=np.abs(x)
    e=np.stack([ax,y,z],-1);d=ell(e,(.24,.02,0),(.225,.165+0*0,.115));d=smax(d,-ell(e,(.43,.03,.02),(.14,.085,.07)),.03);d=d+.016*np.exp(-((y-.25*(ax-.1))/.025)**2)*step(.3,.1,ax)
    t=strand(e,[(.03,-.03,-.02,.05),(.10,-.16,-.03,.06),(.17,-.29,-.02,.035)],8);return 1.5*np.minimum(smin(d,t,.03),ell(e,(0,0,.02),(.085,.10,.11)))
def wreath(p):
    d=np.full(p.shape[:-1],9.);q=mir(p)
    for k in range(9):
        a=.16+k*.305
        for o in (-1,1):
            c=np.array([.765*np.sin(a),.60+.05*o+.03*np.cos(a),-.07+.825*np.cos(a)]);t=np.array([-np.cos(a),0,np.sin(a)]);n=np.array([np.sin(a),.1,np.cos(a)]);ax=t*.86+np.array([0,.50*o,0])+n*.16;ax/=np.linalg.norm(ax);b=np.cross(ax,n);b/=np.linalg.norm(b);m=np.cross(b,ax)
            v=q-c-ax*.07;d=np.minimum(d,ell(np.stack([v@ax,v@b,v@m],-1),(0,0,0),(.135,.058,.024)))
    return np.minimum(d,smax(np.hypot(arcring(p,0,.765,.825),Y(p)-.60)-.018,-9+0*Y(p),.01))
def round_g(p):
    q=mir(p);x,y,z=X(q),Y(q),Z(q);b=.875-.30*np.maximum(0,x-.10)**2;r=np.hypot(x-.315,y-.04);d=np.hypot(r-.222,z-b)-.027
    d=smin(d,strand(q,[(0,.10,.885,.022),(.10,.085,.875,.022)],4),.02);return smin(d,strand(q,[(.53,.10,.80,.026),(.71,.11,.58,.027),(.765,.10,.1,.027),(.775,.05,-.24,.025),(.76,-.06,-.36,.018)],16),.02)
def sun_shape(p,grow=0):
    q=mir(p);x,y=X(q),Y(q);return poly2(x,y,[(.075,.155),(.30,.205),(.60,.225),(.625,.15),(.565,-.06),(.44,-.175),(.24,-.185),(.12,-.09)])-.03-grow
def sun_f(p):
    q=mir(p);b=.875-.34*np.maximum(0,X(q)-.10)**2;s=sun_shape(p);d=smax(np.maximum(s-.012,-(s+.030)),np.abs(Z(q)-b)-.040,.025)
    d=smin(d,strand(q,[(0,.12,.88,.030),(.09,.12,.872,.030)],4),.02);return smin(d,strand(q,[(.64,.15,.76,.036),(.725,.13,.58,.036),(.768,.10,.1,.033),(.775,.05,-.24,.03),(.76,-.06,-.36,.02)],16),.02)
def sun_l(p): q=mir(p);b=.870-.34*np.maximum(0,X(q)-.10)**2;return smax(sun_shape(p)+.012,np.abs(Z(q)-b)-.012,.008)
def starp(p):
    q=mir(p);x,y=X(q)-.325,Y(q)-.045;a=.12;u,v=x*np.cos(a)-y*np.sin(a),x*np.sin(a)+y*np.cos(a);P=[((.175 if k%2 else .315)*np.cos(k*np.pi/5+np.pi/2),(.175 if k%2 else .315)*np.sin(k*np.pi/5+np.pi/2)) for k in range(10)];return poly2(u,v,P)-.02
def star_f(p):
    q=mir(p);b=.895-.34*np.maximum(0,X(q)-.10)**2;s=starp(p);d=smax(np.maximum(s-.018,-(s+.032)),np.abs(Z(q)-b)-.036,.022)
    d=smin(d,strand(q,[(0,.10,.90,.026),(.08,.10,.895,.026)],4),.02);return smin(d,strand(q,[(.60,.12,.80,.032),(.72,.12,.60,.032),(.768,.10,.1,.030),(.775,.05,-.24,.03),(.76,-.06,-.36,.02)],16),.02)
def star_l(p): q=mir(p);b=.89-.34*np.maximum(0,X(q)-.10)**2;return smax(starp(p)+.012,np.abs(Z(q)-b)-.012,.008)
