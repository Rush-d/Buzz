# The presenter, measured from the reference turnaround. Body parts are in stage
# units with feet at y=-1.05; head parts are in the face shader's own space.
import numpy as np
from sdf import *
X=lambda p:p[...,0]
Y=lambda p:p[...,1]
Z=lambda p:p[...,2]
def mir(p): q=p.copy(); q[...,0]=np.abs(q[...,0]); return q
# ---------- head ----------
NOSE=.128
def faceform(c):                 # one way of building a face, with each person's own measures
    jw,jd,cy,cw,ck,nr,nl,br,sq=(c[k] for k in('jw','jd','cy','cw','ck','nr','nl','br','sq'))
    def f(p):
        q=mir(p)
        d=ell(q,(0,.14,-.04),(.69,.74,.76))
        d=smin(d,ell(q,(0,-.36-c.get('jy',0),.10),(jw,jd,.65)),.24)
        if sq>0: d=smin(d,ell(q,(jw-.20,-.44-c.get('jy',0),.02),(.17,.27,.30)),.34*sq+.02)      # corner of the jaw
        d=smin(d,ell(q,(0,cy,.45),(cw,.17,.275)),.16)                                   # chin
        d=smin(d,ell(q,(c.get('cx',.40),-.215,.47),(ck,.145,.20)),.20)                            # cheekbone
        d=smax(d,-ell(q,(.285,.03,.94),(.245,.235,.27)),.065)                           # sockets
        d=smin(d,strand(q,[(.13,.305,.655,.026*br),(.28,.345,.635,.046*br),(.45,.28,.53,.026*br)],8),.12)
        n=nr;nose=strand(p,[(0,.05,.67,n*.36),(0,-.06,.755,n*.50),(0,-.150,nl,n*.90)],10)
        d=smin(d,nose,.055)
        w=ell(q,(n*.80,-.183,nl-.085),(n*.43,n*.45,n*.66));d=smin(d,w,.022)               # wings keep their own edge
        return smax(d,-ell(q,(n*.40,-.262,nl-.045),(n*.20,n*.24,n*.34)),.02)            # nostrils
    return f
HOST=dict(jw=.72,jd=.78,jy=.08,cy=-1.0,cw=.27,ck=.215,nr=NOSE,nl=.865,br=1,sq=.25)
head=faceform(HOST)
def ears(p):
    q=mir(p);a=.32;c,s=np.cos(a),np.sin(a);x=X(q)-.775;y=Y(q)+.07;z=Z(q)+.235
    e=np.stack([x*c+z*s,y,-x*s+z*c],-1)
    d=ell(e,(-.01,0,0),(.095,.245,.18))
    d=smax(d,-ell(e,(.075,.015,.0),(.065,.165,.105)),.035)
    d=smin(d,strand(e,[(.045,.10,-.05,.018),(.05,.03,-.06,.024),(.04,-.07,-.03,.02)],8),.03)
    return smin(d,ell(e,(.0,-.165,.05),(.06,.075,.07)),.05)
def groove(u,f,sharp=1.25): return 1-np.abs(np.sin(np.pi*u*f))**(1/sharp)
def hair_side(p):
    q=mir(p);x,y,z=X(q),Y(q),Z(q)
    d=ell(q,(0,.19,-.21),(.83,.70,.665))
    d=smin(d,ell(q,(0,-.25,-.42),(.55,.48,.33)),.2)
    r=np.sqrt((z-.16)**2+(y+.32)**2)                                       # combed back around the ear
    fade=step(-.02,.20,.27-.55*np.maximum(0,.30-y)-.42*step(.45,.85,y)*(y-.45)-z)
    d=d+.026*fade*groove(r+.06*x,7)*step(.30,.62,x)+.018*groove(np.arctan2(x,-z+.01)*.5,8)*step(.05,.35,-z-.2)*step(.50,.22,x)
    front=z-(.27-.55*np.maximum(0,.30-y)-.42*step(.45,.85,y)*(y-.45))
    d=smax(d,front*.85,.11)
    nape=-(y+.68)-.0*z; ear=-ell(q,(.74,-.09,-.235),(.5,.265,.205))
    low=np.where(z>-.235,-(y+.05)-.9*np.maximum(0,.06-np.abs(z-.06))*2.2,-(y+.66))
    d=smax(d,low*.8,.03); return smax(d,ear,.03)
def _lobe(p,strands,k): 
    d=None
    for s in strands: e=strand(p,s,26); d=e if d is None else smin(d,e,k)
    return d
def hair_top(p):
    L=[]
    for x0,xf,xm,w in [(-.27,-.25,-.24,.95),(-.13,-.11,-.13,1.05),(.02,.04,-.02,1.08),(.17,.18,.09,1.0)]:
        L.append([(x0*.7,.34,-.52,.03),(x0*1.2,.74,-.44,.115),(x0*1.25,.86,.05,.165),(x0*1.1,.80,.44,.175*w),(xf,.84,.69,.172*w),(xm,1.09,.735,.145*w),(xm*.42-.035,1.32,.63,.085),(.0+xm*.10,1.50,.50,.030),(.045+xm*.05,1.575,.44,.006)])
    c=_lobe(p,L,.022)
    l=_lobe(p,[[(-.36,.30,-.46,.03),(-.57,.74,-.2,.12),(-.53,.76,.2,.14),(-.50,.78,.52,.145),(-.49,.98,.60,.125),(-.455,1.17,.55,.075),(-.40,1.31,.47,.026),(-.365,1.37,.43,.006)],
               [(-.28,.32,-.48,.03),(-.42,.84,-.2,.12),(-.40,.82,.2,.14),(-.375,.80,.60,.14),(-.375,.99,.66,.115),(-.385,1.16,.60,.07),(-.385,1.28,.50,.025),(-.365,1.37,.43,.006)]],.022)
    r=_lobe(p,[[(.36,.30,-.46,.03),(.57,.74,-.2,.12),(.53,.76,.2,.14),(.505,.77,.50,.15),(.515,.94,.58,.13),(.455,1.10,.54,.08),(.34,1.22,.47,.03),(.27,1.27,.43,.006)],
               [(.28,.32,-.48,.03),(.38,.84,-.2,.12),(.36,.82,.2,.14),(.345,.79,.62,.145),(.36,.95,.67,.115),(.355,1.08,.61,.07),(.31,1.18,.50,.025),(.27,1.27,.43,.006)]],.022)
    d=smin(smin(c,l,.018),r,.018)
    d=smin(d,ell(p,(0,.64,-.02),(.60,.34,.60)),.06)
    x,z=X(p),Z(p);b=ell(p,(0,.56,-.10),(.665,.445,.70))+.022*groove(x*(1+.35*step(-.2,-.8,z))+.05,7)*step(.60,.45,np.abs(x));w=step(-.02,-.42,z)
    return smax(d*(1-w)+b*w,.34-Y(p),.05)
GX,GY,GW,GH=.372,.045,.258,.205
def glasses(p):
    q=mir(p);x,y,z=X(q),Y(q),Z(q)
    bend=.865-.34*np.maximum(0,x-.10)**2; u=x-GX; v=y-GY-.02*u
    def rr(w,h,r): a=np.abs(u)-w+r;b=np.abs(v)-h+r;return np.hypot(np.maximum(a,0),np.maximum(b,0))+np.minimum(np.maximum(a,b),0)-r
    ring=np.maximum(rr(GW+.028+.02*(v>0),GH+.028,.10),-rr(GW-.030,GH-.030,.075))
    d=smax(ring,np.abs(z-bend)-.042,.03)
    d=smin(d,strand(q,[(0,.115,.868,.026),(.10,.095,.862,.026)],4),.03)
    arm=strand(q,[(GX+GW+.015,.125,.80,.034),(.715,.12,.60,.036),(.765,.10,.1,.034),(.775,.05,-.24,.03),(.76,-.06,-.36,.02)],16)
    return smin(d,arm,.02)
# ---------- body ----------
SH=np.array([.50,1.665,0.]);DIR=np.array([np.sin(.80),-np.cos(.80),0]);UP,LO=.60,.56
EL=SH+DIR*UP;WR=EL+DIR*LO
rows=np.array([[.30,.50,.335,0],[.46,.515,.34,0],[.75,.485,.33,0],[1.05,.468,.325,.0],[1.35,.50,.335,0],[1.58,.545,.315,-.005],[1.72,.54,.275,-.02],[1.84,.42,.245,-.04],[1.94,.29,.228,-.05],[2.02,.225,.21,-.06]])
pr=[PchipInterpolator(rows[:,0],rows[:,k]) for k in (1,2,3)]
def torso(p,off=0.):
    y=np.clip(Y(p),.30,2.02);a=pr[0](y)+off;b=pr[1](y)+off;z=Z(p)-pr[2](y);n=2.35
    x=np.abs(X(p));zz=np.abs(z);k=((x/a)**n+(zz/b)**n+1e-12)**(1/n)
    g=np.sqrt((x/a**2)**2+(zz/b**2)**2)+1e-9
    d=(k-1)*np.minimum(a,b)*.55+(k-1)*k/np.maximum(g,1e-6)*.45
    return np.maximum(d,np.maximum(Y(p)-2.02,.30-Y(p)))
def sleeve(p,off=0.):
    q=mir(p);a=SH-DIR*.06;s=(q-SH)@DIR
    d=strand(q,[(*a,.175),(*(SH+DIR*.18),.178),(*(SH+DIR*.45),.152),(*(EL+DIR*.0),.146),(*(EL+DIR*.25),.140),(*(WR-DIR*.02),.138)],18)
    w=q-SH-s[...,None]*DIR;front=Z(q)
    d=d-.010*np.exp(-((s-UP-.05)/.022)**2)*step(-.2,.1,-front)-.010*np.exp(-((s-UP+.06)/.022)**2)-.008*np.exp(-((s-UP-.14)/.02)**2)
    return smax(d-off,s-(UP+LO-.03),.015)
VEE=[(0,1.16),(.085,1.34),(.165,1.52),(.20,1.70),(.20,2.1),(-.20,2.1),(-.20,1.70),(-.165,1.52),(-.085,1.34)]
LAPEL=[(.0,1.13),(.10,1.27),(.245,1.50),(.335,1.655),(.235,1.665),(.19,1.60),(.155,1.50),(.08,1.335)]
COLLAR=[(.185,1.60),(.222,1.685),(.315,1.70),(.335,1.80),(.28,1.97),(.20,2.05),(.165,2.05),(.165,1.72)]
def jacket(p):
    q=mir(p);x,y,z=X(q),Y(p),Z(p);sx=X(p)
    t=torso(p,.012);d=smin(t,sleeve(p),.085)
    f=step(.0,.08,z)
    d=d-.034*step(.011,-.011,poly2(x,y,LAPEL))*f-.040*step(.010,-.010,poly2(x,y,COLLAR))*step(-.02,.06,z)
    d=d-.028*step(1.76,1.80,y)*step(.02,-.06,z)*step(.36,.30,x)                # back collar
    flap=poly2(x,y,[(.215,.80),(.425,.815),(.425,.70),(.215,.685)]);d=d-.020*step(.010,-.010,flap)*f
    chest=poly2(sx,y,[(.25,1.405),(.44,1.425),(.44,1.385),(.25,1.365)]);d=d-.014*step(.008,-.008,chest)*f
    d=d+.016*np.exp(-((sx-.018)/.011)**2)*f*step(1.14,1.10,y)                   # front edge
    d=d+.014*np.exp(-(x/.010)**2)*step(.0,-.06,z)*step(.95,.9,y)                # back vent
    d=d+.006*np.exp(-((sleeve(p)-t)/.012)**2)*step(.0,.03,x-.40)*step(1.3,1.45,y) # armhole seam
    d=d-.007*np.sin(7*x+13*y)*np.exp(-((y-1.10)/.13)**2)*f
    d=smax(d,-np.maximum(poly2(sx,y,VEE),.03-z),.022)                           # open front over the shirt
    w=.0+np.maximum(0,.62-y)**2*3.4;d=smax(d,-np.maximum(x-w,-z),.03)           # rounded cutaway
    inner=np.maximum(torso(p,-.035),y-.95);d=smax(d,-inner,.012)
    return smax(d,-(y-.385-.02*step(-.1,.2,z)),.02)
def shirt(p):
    q=mir(p);x,y,z=X(q),Y(p),Z(p)
    d=torso(p,-.020);d=smax(d,1.0-y,.01)
    col=cap(p,(0,1.84,-.06),(0,2.10,-.085),.248,.222);d=smin(d,col,.02)
    wing=poly2(x,y,[(-.01,1.99),(.035,1.83),(.160,1.63),(.222,1.80),(.26,2.09),(-.01,2.09)]);d=d-.030*step(.013,-.013,wing)*step(.02,.09,z)
    return smax(d,y-(2.06-.10*step(.0,.2,z)*step(.2,.0,x)),.02)
def cuffs(p):
    q=mir(p);s=(q-SH)@DIR;d=cap(q,EL,WR+DIR*.05,.118,.120);return smax(d,np.abs(s-(UP+LO+.0))-.045,.015)
def tie(p):
    x,y,z=X(p),Y(p),Z(p);ax=np.abs(x);s=torso(p,-.020)
    w=np.interp(y,[1.0,1.15,1.40,1.68,1.72],[.02,.082,.090,.052,.05]);b=np.maximum(ax-w,np.maximum(1.05-y,y-1.74))
    d=smax(s-.030+.35*ax*ax,b,.018);d=np.maximum(d,-z)
    zk=.292;k=smax(poly2(x,y,[(-.088,1.835),(.088,1.835),(.056,1.70),(-.056,1.70)])-.006,np.abs(z-zk-.005)-.045+1.6*x*x,.035);return smin(d,k,.008)
def trousers(p):
    q=mir(p);x,y,z=X(q),Y(q),Z(q)
    d=strand(q,[(.19,.46,-.01,.215),(.30,.20,.015,.195),(.385,-.10,.035,.168),(.375,-.38,.02,.145),(.325,-.66,-.015,.135),(.315,-.76,-.02,.137)],24)
    d=smin(d,ell(p,(0,.46,-.01),(.40,.26,.275)),.10)
    for yy,a in ((-.12,.010),(-.20,.007),(-.56,.008)): d=d-a*np.exp(-((y-yy-.25*(x-.38))/.018)**2)
    d=d-.005*np.exp(-((x-.37+.10*np.abs(y+.1))/.008)**2)*step(0,.05,z)
    d=smax(d,-(y+.745),.012)
    cuff=smax(cap(q,(.325,-.60,-.014),(.316,-.80,-.02),.166,.168),np.abs(y+.70)-.058,.02);return np.minimum(d,cuff)
A=.42
def foot(p):
    q=mir(p);x=X(q)-.325;z=Z(q)+.03;c,s=np.cos(A),np.sin(A);return np.stack([x*c-z*s,Y(q),x*s+z*c],-1)
def shoes(p):
    f=foot(p);d=ell(f,(0,-.86,-.02),(.160,.175,.20))
    d=smin(d,ell(f,(.0,-.895,.36),(.205,.150,.235)),.16);d=smin(d,ell(f,(0,-.83,.14),(.125,.115,.2)),.08)
    d=d-.010*np.exp(-((Z(f)-.27-.9*X(f)**2)/.016)**2)*step(-.95,-.88,Y(f))
    for k in range(3): d=smin(d,strand(f,[(-.075,-.735-.022*k,.10+.055*k,.013),(0,-.708-.024*k,.115+.055*k,.015),(.075,-.735-.022*k,.10+.055*k,.013)],8),.006)
    return smax(d,-(Y(f)+.985),.01)
def soles(p):
    f=foot(p);x,y,z=X(f),Y(f),Z(f);w=np.interp(z,[-.22,0,.14,.36,.6],[.15,.165,.145,.218,.17])
    o=np.hypot(np.maximum(np.abs(x)/w*.205,0),np.where(z>.36,(z-.36)*.205/.25,np.where(z<-.02,(z+.02)*.205/.215,0)))-.218
    return smax(o,np.maximum(y+.955,-(y+1.045)),.02)
# hands in their own space: wrist at the origin, fingers down -y, back of hand +z, thumb toward -x
def hand_open(p):
    d=ell(p,(0,-.155,0),(.150,.165,.075));d=smin(d,cap(p,(0,.06,0),(0,-.08,0),.092,.095),.06);f=None
    for a in ([(-.105,-.24,.0,.050),(-.135,-.36,-.005,.052),(-.155,-.46,-.035,.046)],[(-.035,-.26,.005,.051),(-.042,-.40,-.008,.054),(-.045,-.51,-.045,.047)],[(.036,-.255,.003,.050),(.052,-.385,-.02,.052),(.062,-.485,-.065,.045)],[(.103,-.225,.0,.046),(.138,-.325,-.03,.047),(.158,-.405,-.075,.041)]):
        e=strand(p,a,8);f=e if f is None else smin(f,e,.016)
    d=smin(d,f,.045);d=smin(d,ell(p,(-.085,-.13,-.045),(.075,.105,.06)),.05)
    d=smin(d,strand(p,[(-.10,-.085,-.03,.056),(-.20,-.165,-.055,.056),(-.262,-.262,-.06,.052),(-.278,-.335,-.05,.045)],10),.045)
    for x,y in ((-.07,-.20),(0,-.205),(.07,-.195)): d=d+.008*np.exp(-((X(p)-x)/.012)**2-((Y(p)-y)/.05)**2)*step(.0,.04,Z(p))
    return d
def hand_grip(p):
    d=ell(p,(0,-.13,.015),(.150,.145,.085));d=smin(d,cap(p,(0,.06,0),(0,-.06,0),.092,.095),.06);f=None
    for k in range(4):
        x=(k-1.5)*.077;l=[.95,1.05,1.0,.88][k];a=[(x,-.15,.035,.046),(x,-.255*l,.015,.050),(x,-.290*l,-.075,.049),(x,-.245*l,-.165,.047),(x,-.155,-.172,.042)]
        e=strand(p,a,12);f=e if f is None else smin(f,e,.010)
    d=smin(d,f,.03);d=smin(d,strand(p,[(-.085,-.04,-.03,.055),(-.165,-.085,-.085,.053),(-.150,-.165,-.165,.050),(-.085,-.215,-.205,.044)],10),.035);return d
def buttons(p):
    d=np.full(p.shape[:-1],9.)
    for y in (1.045,.875,.705):
        z=surf(.045,y);b=ell(p,(.045,y,z+.006),(.036,.036,.017));d=np.minimum(d,smax(b,-(ell(p,(.045,y,z+.028),(.021,.021,.014))),.004))
    return d
def surf(x,y):
    z=np.linspace(.15,.5,400);v=jacket(np.stack([np.full(400,x),np.full(400,y),z],-1));i=np.where(v<0)[0];return z[i[-1]] if len(i) else .33
def star(p):
    cx,cy=.325,1.565;z=surf(cx,cy);a=-.42;c,s=np.cos(a),np.sin(a);u=X(p)-cx;w=Z(p)-z;u,w=u*c+w*s,-u*s+w*c
    P=[((.046 if k%2 else .104)*np.cos(k*np.pi/5+np.pi/2+.1),(.046 if k%2 else .104)*np.sin(k*np.pi/5+np.pi/2+.1)) for k in range(10)]
    e=poly2(u,Y(p)-cy,P);return smax(e,np.abs(w-.012)-.030-.18*np.maximum(-e,0),.008)
def square(p):
    d=torso(p,.03);x,y=X(p),Y(p);return smax(smax(d,poly2(x,y,[(.275,1.40),(.425,1.415),(.40,1.475),(.36,1.445),(.33,1.485),(.285,1.455)]),.008),-Z(p),.01)

def neck(p):
    return smax(smax(strand(p,[(0,1.80,-.055,.205),(0,2.05,-.05,.212),(0,2.28,.02,.205),(0,2.45,.06,.19)],12),-(Y(p)-1.84),.01),Y(p)-2.44,.01)
def mic(p):
    x,y,z=X(p),Y(p),Z(p);d=smax(cap(p,(0,.36,0),(0,.53,0),.118,.112),np.abs(z)-.108,.03)
    for k in range(6): d=smax(d,-np.maximum(np.abs(y-.325-k*.052)-.0135,.078-np.hypot(x,z)),.008)
    for a in (-1,1): d=np.minimum(d,box(p,(0,.445,a*.100),(.014,.17,.012),.008))
    d=np.minimum(d,cap(p,(0,.235,0),(0,.265,0),.052,.072));return d
def handle(p): return smax(cap(p,(0,-.30,0),(0,.235,0),.036,.050),np.abs(Y(p)+.02)-.27,.012)
def hand_rest(p):
    d=ell(p,(0,-.155,0),(.148,.160,.080));d=smin(d,cap(p,(0,.06,0),(0,-.08,0),.092,.095),.06);f=None
    for a in ([(-.100,-.24,.0,.051),(-.118,-.35,-.02,.053),(-.125,-.43,-.075,.046)],[(-.034,-.26,.005,.052),(-.038,-.385,-.022,.055),(-.040,-.475,-.085,.048)],[(.035,-.255,.003,.051),(.044,-.375,-.03,.053),(.048,-.455,-.095,.046)],[(.100,-.225,.0,.047),(.118,-.32,-.035,.048),(.124,-.385,-.09,.042)]):
        e=strand(p,a,8);f=e if f is None else smin(f,e,.016)
    d=smin(d,f,.045);d=smin(d,ell(p,(-.085,-.13,-.035),(.075,.105,.06)),.05)
    d=smin(d,strand(p,[(-.10,-.085,-.03,.056),(-.18,-.165,-.055,.056),(-.215,-.255,-.07,.050),(-.212,-.32,-.08,.043)],10),.045)
    for x,y in ((-.07,-.20),(0,-.205),(.07,-.195)): d=d+.008*np.exp(-((X(p)-x)/.012)**2-((Y(p)-y)/.05)**2)*step(.0,.04,Z(p))
    return d
