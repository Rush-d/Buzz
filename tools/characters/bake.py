# python bake.py part... : bakes wardrobe parts, faces and hair in Blender into .cache/part.pkl. Run through build.sh.
import os;HERE=os.path.dirname(os.path.abspath(__file__));CACHE=HERE+'/.cache';os.makedirs(CACHE,exist_ok=True)
import sys,os,time,pickle,numpy as np,bpy
import model as M,heads as H,wear as W
from sdf import *
from mathutils.bvhtree import BVHTree
from mathutils import Vector
MAIN,DARK,ACC,SKIN,HAIR,WHITE,GOLD,INK,CREAM,STEEL,LEGS,SHOE=range(1,13)
B=((-1.5,.3,-.55),(1.5,2.15,.55));T=((-.66,.25,-.5),(.66,2.15,.55));HD=((-1.0,-1.45,-1.05),(1.0,1.7,1.15))
j=lambda f,n,z=MAIN,r=.72:('jacket',f,B,.0165,n,z,r)
shirtp=[('shirt',W.front(W.shirt),T,.013,1300,WHITE,.7)];cuffs=('cuffs',M.cuffs,((-1.5,.7,-.2),(1.5,1.2,.2)),.014,420,WHITE,.7)
G=dict(
 suit=[j(W.tailored,5200),('lapel',W.notch,T,.0125,900,MAIN,.6),('collar',W.collar,T,.0125,900,MAIN,.6),*shirtp,cuffs,('tie',M.tie,((-.15,1.0,.1),(.15,1.9,.45)),.009,600,ACC,.5),('btn',W.btn([1.045,.875,.705]),((-.03,.62,.25),(.12,1.12,.5)),.007,240,GOLD,.3),('sq',W.square,((.2,1.3,.1),(.5,1.55,.5)),.01,130,WHITE,.7)],
 tux=[j(W.tailored,5200),('shawl',W.shawl,T,.0125,1500,DARK,.28),*shirtp,cuffs,('bow',W.bowtie,((-.2,1.6,.2),(.2,1.95,.42)),.009,520,INK,.35),('btn',W.btn([.98]),((-.03,.9,.25),(.12,1.05,.5)),.007,100,INK,.3),('stud',W.btn([1.60,1.48,1.36],.0,.020,-.018),((-.05,1.3,.15),(.05,1.7,.5)),.006,160,INK,.3),('sq',W.square,((.2,1.3,.1),(.5,1.55,.5)),.01,130,WHITE,.7)],
 blazer=[j(W.tailored,5200),('shawl',W.shawl,T,.0125,1500,DARK,.35),('chest',W.chest,T,.016,420,SKIN,.55),('cami',W.camisole,T,.014,420,CREAM,.5),('pend',W.pendant,((-.25,1.35,.0),(.25,1.95,.5)),.007,520,GOLD,.25),('btn',W.btn([.98,.84]),((-.03,.78,.25),(.12,1.05,.5)),.007,170,GOLD,.3)],
 roll=[j(W.tailored,5200),('lapel',W.notch,T,.0125,900,MAIN,.6),('collar',W.collar,T,.0125,900,MAIN,.6),('roll',W.roll,T,.0125,1900,DARK,.8),('btn',W.btn([1.045,.875]),((-.03,.8,.25),(.12,1.12,.5)),.007,170,GOLD,.3)],
 hoodie=[j(W.hoodie,5400,r=.85),('hood',W.hood,T,.016,1500,MAIN,.85),('in',W.hoodin,T,.016,420,DARK,.85),('cuff',W.cuffrib(),B,.015,1000,DARK,.85),('hem',W.hemrib(),T,.016,900,DARK,.85),('cord',W.cords,((-.2,1.1,.2),(.2,1.75,.5)),.0075,420,CREAM,.6)],
 varsity=[j(W.bomber,3600,r=.8),('arms',W.bsleeve,B,.016,2000,CREAM,.5),('cuff',W.cuffrib(),B,.015,1000,MAIN,.85),('hem',W.hemrib(),T,.016,900,MAIN,.85),('neck',W.ring,T,.0135,1100,MAIN,.85),('tee',W.tee,T,.016,400,WHITE,.8),
  ('st1',W.stripe(W.cuffrib(rib=0),W.along,1.125,.014,.010),B,.011,700,CREAM,.8),('st2',W.stripe(W.hemrib(rib=0),lambda p:p[...,1],.42,.016,.012),T,.011,700,CREAM,.8),('st3',W.stripe(lambda p:W.ring(p,rib=0),lambda p:p[...,1]+.16*(p[...,2]+.045),1.905,.012,.009),T,.0105,500,CREAM,.8),('snap',W.snaps,((-.06,.5,.2),(.06,1.65,.55)),.0075,300,GOLD,.3),('star',W.letter,((.12,1.2,.1),(.42,1.52,.5)),.0085,360,ACC,.6)],
 champion=[j(W.fitted,5000,r=.42),('yoke',W.yoke,B,.0155,1900,DARK,.4),('line',W.yokeline,T,.0115,1500,GOLD,.3),('bolt',W.bolt,((-.2,1.1,.1),(.2,1.8,.5)),.0095,420,GOLD,.3),('belt',W.belt,T,.016,520,INK,.4),('plate',W.plate,((-.25,.42,.2),(.25,.78,.55)),.0085,560,GOLD,.25),('b1',W.armband(.36),B,.013,520,GOLD,.3),('b2',W.armband(.47),B,.013,520,GOLD,.3)],
 biker=[j(W.biker,5400,r=.36),('lapel',W.blapel,T,.0125,1900,MAIN,.33),('tee',W.tee,T,.016,420,WHITE,.8),('zip',W.zips,T,.0095,700,STEEL,.25),('belt',W.bbelt,T,.015,520,MAIN,.33),('buckle',W.buckle,((-.12,.38,.3),(.12,.57,.45)),.0085,220,STEEL,.25),('stud',W.studs,((-.45,1.4,.0),(.45,1.7,.5)),.0075,300,STEEL,.25)],
 knit=[j(W.knit,5400,r=.9),('cuff',W.cuffrib(),B,.015,1000,DARK,.9),('hem',W.hemrib(),T,.016,900,DARK,.9),('crew',W.crew,T,.0135,1100,DARK,.9),('b1',W.bands([1.34,1.02],.030),T,.0125,1500,CREAM,.9),('b2',W.bands([1.18],.075),T,.0135,900,ACC,.9),('collar',lambda p:smax(W.wcollar(p),1.78-p[...,1],.01),T,.0125,700,WHITE,.7)],
 vest=[j(W.wshirt,4600,WHITE,.75),('vest',W.waistcoat,T,.0145,2800,MAIN,.65),('collar',W.wcollar,T,.0125,1000,WHITE,.7),('tie',M.tie,((-.15,1.0,.1),(.15,1.9,.45)),.009,600,ACC,.5),('btn',W.btn([.98,.84,.70,.57],.03,.028,.034),((-.03,.5,.25),(.1,1.05,.55)),.007,240,GOLD,.3),('garter',W.sgarter,B,.013,420,DARK,.5),('cuff2',lambda p:smax(M.sleeve(p,.010),np.abs(W.along(p)-1.08)-.045,.012),B,.014,520,WHITE,.7)],
 legs=[('pants',M.trousers,((-.75,-.85,-.35),(.75,.76,.35)),.0165,1900,LEGS,.75),('shoes',M.shoes,((-.95,-1.08,-.4),(.95,-.6,.75)),.015,1300,SHOE,.28),('soles',M.soles,((-.95,-1.1,-.4),(.95,-.9,.75)),.014,420,INK,.6)],
 neck=[('neck',M.neck,((-.35,1.78,-.35),(.35,2.5,.35)),.02,360,SKIN,.55)],
 hand=[('hand',M.hand_rest if hasattr(M,'hand_rest') else M.hand_open,((-.36,-.6,-.26),(.24,.18,.2)),.0115,1500,SKIN,.55)],
 cap=[('dome',H.cap_d,HD,.018,1500,MAIN,.7),('brim',H.cap_b,HD,.015,800,DARK,.6),('star',H.cap_s,((-.25,.5,.5),(.25,1.0,1.1)),.0095,300,GOLD,.3)],
 beanie=[('dome',H.bean_d,HD,.019,1900,MAIN,.9),('band',H.bean_b,HD,.017,2200,DARK,.9),('pom',H.bean_p,((-.3,.9,-.5),(.3,1.5,.2)),.016,700,CREAM,.95)],
 crown=[('ring',H.crown_r,HD,.0135,2000,GOLD,.22),('bands',H.crown_b,HD,.0135,1300,GOLD,.2),('tips',H.crown_t,HD,.0125,700,CREAM,.25),('gems',H.crown_g,HD,.0125,700,ACC,.12)],
 tophat=[('hat',H.hat_h,((-1.2,.4,-1.25),(1.2,1.65,1.15)),.018,2200,INK,.32),('band',H.hat_b,HD,.0155,600,ACC,.4)],
 phones=[('band',H.phone_b,((-1.0,-.1,-.3),(1.0,1.25,.1)),.0145,900,INK,.35),('cups',H.phone_c,((-1.15,-.45,-.5),(1.15,.3,.2)),.0145,1000,MAIN,.35),('pads',H.phone_p,((-1.15,-.45,-.5),(1.15,.3,.2)),.0145,700,INK,.8),('rings',H.phone_g,((-1.15,-.45,-.5),(1.15,.3,.2)),.011,700,GOLD,.25)],
 sweat=[('band',H.band_d,HD,.0155,1100,MAIN,.95),('lines',H.band_s,HD,.0115,1300,WHITE,.95)],
 bow=[('bow',H.bow,((-.3,.4,-.1),(1.25,1.75,.75)),.0155,1700,ACC,.5)],
 wreath=[('wreath',H.wreath,HD,.0125,4200,GOLD,.3)],
 round=[('g',H.round_g,HD,.0125,1500,INK,.25)],
 square=[('g',M.glasses,HD,.0125,1700,INK,.25)],
 sun=[('f',H.sun_f,HD,.0125,1500,INK,.25),('l',H.sun_l,HD,.0105,500,STEEL,.08)],
 stars=[('f',H.star_f,HD,.0125,1700,GOLD,.25),('l',H.star_l,HD,.0105,600,ACC,.1)])
for k in H.C: G[k]=[x for x in [('hair',H.HAIR[k],HD,.0185,6200 if k in('iris','nefeli','savvas') else 5200,HAIR,.5),('ears',M.ears,((-1.0,-.45,-.5),(1.0,.25,.1)),.0145,900,SKIN,.55)] if x[0]!='ears' or k not in('iris','nefeli')]
bpy.ops.wm.read_factory_settings(use_empty=True)
def reduce(v,t,n):
    me=bpy.data.meshes.new('m');me.from_pydata(v.tolist(),[],t.tolist());o=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(o)
    if len(t)>n: d=o.modifiers.new('d','DECIMATE');d.ratio=n/len(t)
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles()
    V=np.array([x.co[:] for x in e.vertices]);F=np.array([x.vertices[:] for x in e.loop_triangles]);bpy.data.objects.remove(o);return V,F
def face_grid(f,n=84,m=62):
    k=np.arange(n+1);jj=np.arange(m+1);a=(k/n-.5)*2*np.pi;uu=a-.74*np.sin(a);b=(jj/m-.5)*np.pi;vv=b-.06*(1+np.cos(2*b))-.27*np.sin(2*b)
    Wv,U=np.meshgrid(vv,uu,indexing='ij');D=np.stack([np.cos(Wv)*np.sin(U),np.sin(Wv),np.cos(Wv)*np.cos(U)],-1).reshape(-1,3);O=np.array([0,-.20,.02]);R=np.full(len(D),1.7)
    for _ in range(70): R-=np.maximum(f(O+D*R[:,None]),0)*.75
    V=O+D*R[:,None];F=[]
    for y in range(1,m+1):
        for x in range(1,n+1): q=y*(n+1)+x;F+=[[q-n-2,q-n-1,q],[q-n-2,q,q-1]]
    F=np.array(F);return V,F[np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)>1e-9]
def orient(f,V,F):
    N=grad(f,V);a,b,d=V[F[:,0]],V[F[:,1]],V[F[:,2]];w=(np.cross(b-a,d-a)*N[F].sum(1)).sum(1)<0;F[w]=F[w][:,::-1];return N,F
rng=np.random.default_rng(1);u=rng.normal(size=(28,3));u/=np.linalg.norm(u,axis=1,keepdims=True)
for g in (sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]):
    t0=time.time();P=[]
    for name,f,(lo,hi),h,n,z,r in G[g]:
        try: v,t=mesh(f,lo,hi,h)
        except ValueError: print('EMPTY',g,name);continue
        V,F=reduce(v,t,n)
        for _ in range(2): gr=grad(f,V);V=V-gr*np.clip(f(V),-h,h)[:,None]*.9
        N,F=orient(f,V,F);P.append(dict(name=name,v=V,t=F,n=N,z=z,r=r))
    if g in H.C:
        f=H.head(H.C[g]);V,F=face_grid(f);N,F=orient(f,V,F);P.append(dict(name='head',v=V,t=F,n=N,z=0,r=.5))
        zz=np.linspace(.2,1.3,2200);fr=lambda x,y:float(zz[np.where(f(np.stack([np.full(2200,x),np.full(2200,y),zz],-1))<0)[0][-1]])
        P[-1]['eye'],P[-1]['brow']=fr(.285,.035),fr(.285,.375)
    av,at,o=[],[],0
    for q in P: av+=q['v'].tolist();at+=(q['t']+o).tolist();o+=len(q['v'])
    tree=BVHTree.FromPolygons(av,at);reach=.15 if g=='hand' else .38
    for q in P:
        ao=np.empty(len(q['v']))
        for i,(p,n) in enumerate(zip(q['v'],q['n'])):
            w=u+n*1.02;w/=np.linalg.norm(w,axis=1,keepdims=True);s=Vector(p+n*.008);hit=0
            for d in w:
                k=tree.ray_cast(s,Vector(d),reach)
                if k[0] is not None: hit+=1-(k[3]/reach)*.6
            ao[i]=1-hit/len(w)
        q['ao']=np.clip(ao,0,1)**1.15
    pickle.dump(P,open(f'{CACHE}/{g}.pkl','wb'));print(g,[(q['name'],len(q['t'])) for q in P],round(time.time()-t0,1),flush=True)
