# Builds the presenter in Blender and writes assets/models/host.js. "python host.py -- head" redoes only that part,
# once a full build is in .cache. Run through build.sh.
import os;HERE=os.path.dirname(os.path.abspath(__file__));CACHE=HERE+'/.cache';os.makedirs(CACHE,exist_ok=True)
import sys,json,base64,numpy as np,bpy,time
import model as M
from sdf import *
from mathutils.bvhtree import BVHTree
from mathutils import Vector
only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
c=lambda h:np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])**2.2
SKIN,HAIR,SUIT=c('f0a877'),c('4a2714'),c('7d1b35')
# name, field, lo, hi, step, triangles, colour, roughness, space
L=[('jacket',M.jacket,(-1.5,.3,-.5),(1.5,2.1,.5),.0125,11000,SUIT,.72,'b'),
('shirt',M.shirt,(-.45,.95,-.4),(.45,2.15,.42),.011,2400,c('f6f1e6'),.7,'b'),
('cuffs',M.cuffs,(-1.5,.7,-.2),(1.5,1.2,.2),.013,500,c('f6f1e6'),.7,'b'),
('tie',M.tie,(-.15,1.0,.1),(.15,1.9,.45),.008,700,c('e0a030'),.5,'b'),
('trousers',M.trousers,(-.75,-.85,-.35),(.75,.76,.35),.0145,3000,SUIT*.82,.75,'b'),
('shoes',M.shoes,(-.95,-1.08,-.4),(.95,-.6,.75),.012,2200,c('2a1512'),.28,'b'),
('soles',M.soles,(-.95,-1.1,-.4),(.95,-.9,.75),.012,700,c('0e0908'),.6,'b'),
('buttons',M.buttons,(-.03,.62,.25),(.12,1.12,.5),.0055,330,c('e9b24c'),.3,'b'),
('star',M.star,(.18,1.42,.15),(.47,1.71,.5),.007,500,c('ffc23a'),.22,'b'),
('square',M.square,(.2,1.3,.1),(.5,1.55,.5),.009,160,c('f6f1e6'),.7,'b'),
('open',M.hand_open,(-.36,-.6,-.2),(.24,.18,.2),.0105,1900,SKIN,.55,'o'),
('grip',M.hand_grip,(-.26,-.4,-.32),(.24,.18,.17),.0105,1900,SKIN,.55,'g'),
('neck',M.neck,(-.35,1.78,-.35),(.35,2.5,.35),.02,420,SKIN,.55,'b'),
('mic',M.mic,(-.16,.15,-.16),(.16,.7,.16),.0075,2600,c('b9c0cf'),.3,'m'),
('handle',M.handle,(-.1,-.35,-.1),(.1,.3,.1),.009,300,c('15161d'),.45,'m'),
('ears',M.ears,(-.95,-.4,-.5),(.95,.25,.1),.013,1300,SKIN,.55,'t'),
('side',M.hair_side,(-.9,-.8,-.95),(.9,.98,.5),.016,4200,HAIR,.5,'t'),
('top',M.hair_top,(-.8,.3,-.85),(.8,1.66,1.0),.016,5200,HAIR,.5,'t'),
('glasses',M.glasses,(-.9,-.3,-.5),(.9,.4,1.0),.0125,2000,c('1b1113'),.25,'t')]
bpy.ops.wm.read_factory_settings(use_empty=True)
def reduce(v,t,n):
    me=bpy.data.meshes.new('m');me.from_pydata(v.tolist(),[],t.tolist());o=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(o)
    if len(t)>n: d=o.modifiers.new('d','DECIMATE');d.ratio=n/len(t)
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles()
    V=np.array([x.co[:] for x in e.vertices]);T=np.array([x.vertices[:] for x in e.loop_triangles]);bpy.data.objects.remove(o);return V,T
P={}
for n,f,lo,hi,h,k,col,ro,sp in L:
    if only and n not in only: continue
    t0=time.time();v,t=mesh(f,lo,hi,h);V,T=reduce(v,t,k)
    for _ in range(2): g=grad(f,V);V=V-g*np.clip(f(V),-h,h)[:,None]*.9
    N=grad(f,V)
    a,b,d=V[T[:,0]],V[T[:,1]],V[T[:,2]];flip=(np.cross(b-a,d-a)*(N[T].sum(1))).sum(1)<0;T[flip]=T[flip][:,::-1]
    P[n]=dict(v=V,t=T,n=N,c=np.tile(col,(len(V),1)),r=ro,s=sp)
    if n=='jacket':
        ax=np.abs(V[:,0]);lp=np.minimum(M.poly2(ax,V[:,1],M.LAPEL),M.poly2(ax,V[:,1],M.COLLAR));P[n]['c']*=(1-.34*M.step(.010,-.004,lp)*M.step(.02,.06,V[:,2]))[:,None];print(n,len(v),len(V),len(T),round(time.time()-t0,1),flush=True)
# The face is a ray grid instead, with rows packed around the mouth it has to move.
if not only or 'head' in only:
    n,m=92,66;k=np.arange(n+1);j=np.arange(m+1);a=(k/n-.5)*2*np.pi;uu=a-.74*np.sin(a);b=(j/m-.5)*np.pi;vv=b-.08*(1+np.cos(2*b))-.25*np.sin(2*b)
    W,Uu=np.meshgrid(vv,uu,indexing='ij');D=np.stack([np.cos(W)*np.sin(Uu),np.sin(W),np.cos(W)*np.cos(Uu)],-1).reshape(-1,3);O=np.array([0,-.20,.02]);R=np.full(len(D),1.7)
    for _ in range(70): R-=np.maximum(M.head(O+D*R[:,None]),0)*.75
    V=O+D*R[:,None];T=[]
    for y in range(1,m+1):
        for x in range(1,n+1):
            q=y*(n+1)+x;T+=[[q-n-2,q-n-1,q],[q-n-2,q,q-1]]
    T=np.array(T);e1=V[T[:,1]]-V[T[:,0]];e2=V[T[:,2]]-V[T[:,0]];T=T[np.linalg.norm(np.cross(e1,e2),axis=1)>1e-9]
    N=grad(M.head,V);a,b,d=V[T[:,0]],V[T[:,1]],V[T[:,2]];f=(np.cross(b-a,d-a)*N[T].sum(1)).sum(1)<0;T[f]=T[f][:,::-1]
    P['head']=dict(v=V,t=T,n=N,c=np.ones((len(V),3)),r=.5,s='h')
# ambient occlusion, per space, with the head parts also shading each other
rng=np.random.default_rng(1);u=rng.normal(size=(48,3));u/=np.linalg.norm(u,axis=1,keepdims=True)
for grp,reach in (('b',.35),('o',.15),('g',.15),('m',.06),('ht',.42)):
    ks=[k for k in P if P[k]['s'] in grp]
    if not ks: continue
    av,at,o=[],[],0
    for k in ks: av+=P[k]['v'].tolist();at+=(P[k]['t']+o).tolist();o+=len(P[k]['v'])
    tree=BVHTree.FromPolygons(av,at)
    for k in ks:
        q=P[k];ao=np.empty(len(q['v']))
        for i,(p,n) in enumerate(zip(q['v'],q['n'])):
            w=u+n*1.02;w/=np.linalg.norm(w,axis=1,keepdims=True);s=Vector(p+n*.008);hit=0
            for r in w[:32]:
                h=tree.ray_cast(s,Vector(r),reach)
                if h[0] is not None: hit+=1-(h[3]/reach)*.6
            ao[i]=1-hit/32
        ao=np.clip(ao,0,1)**1.15;tint=np.stack([.30+.70*ao,.24+.76*ao,.24+.76*ao],1);q['c']=q['c']*tint
import pickle;old=pickle.load(open(CACHE+'/host-parts.pkl','rb')) if only else {}
old.update(P);pickle.dump(old,open(CACHE+'/host-parts.pkl','wb'));print('tris',sum(len(q['t']) for q in old.values()))

# ---- pack for the game
from scipy.spatial.transform import Rotation as Ro
def turn(f,t):
    ax=np.cross(f,t);an=np.arccos(np.clip(f@t,-1,1));return Ro.from_rotvec(ax/np.linalg.norm(ax)*an).as_matrix()
Q=old;down=np.array([0,-1.,0]);B=[];S=M.step;HAND=1.06
def emit(name,ks,skin):
    v,n,cc,t,si,sw,o=[],[],[],[],[],[],0
    for k in ks:
        q=Q[k];V,N,T=q['v'].copy(),q['n'].copy(),q['t'].copy();z=np.zeros((len(V),4),int);w=np.zeros((len(V),4));w[:,0]=1
        if skin:
            if q['s'] in 'og':
                e=-1 if q['s']=='o' else 1
                if e<0: V[:,0]*=-1;N[:,0]*=-1;T=T[:,::-1]
                d=M.DIR*np.array([e,1,1]);m=turn(down,d);V=(V*HAND)@m.T+M.WR*np.array([e,1,1]);N=N@m.T;z[:,0]=7 if e<0 else 4
            elif k in('trousers','shoes','soles'): z[:]=0
            elif k=='cuffs': z[:,0]=np.where(V[:,0]>0,3,6)
            else:
                z[:,0]=1;z[:,1]=0;low=S(.95,.35,V[:,1])*.85;w[:,0]=1-low;w[:,1]=low
                if k=='jacket':
                    e=np.where(V[:,0]>0,1,-1);A=np.abs(V[:,0]);p=np.c_[A,V[:,1:]];s=(p-M.SH)@M.DIR;arm=S(-.10,.16,s)*S(.085,.01,M.sleeve(V));el=S(M.UP-.12,M.UP+.12,s)
                    z[:,2]=np.where(e>0,2,5);z[:,3]=np.where(e>0,3,6);w[:,0]*=1-arm;w[:,1]*=1-arm;w[:,2]=arm*(1-el);w[:,3]=arm*el
        v.append(V);n.append(N);t.append(T+o);o+=len(V);cc.append(np.c_[np.sqrt(np.clip(q['c'],0,1)),np.full(len(V),q['r'])]);si.append(z);sw.append(w)
    v,n,t,cc=np.vstack(v),np.vstack(n),np.vstack(t),np.vstack(cc);lo,hi=v.min(0),v.max(0);off={}
    def add(tag,a): off[tag]=[sum(map(len,B)),a.size];B.append(a.tobytes()+b'\0'*(-a.nbytes%4))
    add('p',np.round((v-lo)/(hi-lo)*65535).astype('<u2'));add('n',np.round(n*127).astype('i1'));add('c',np.round(cc*255).astype('u1'));add('i',t.astype('<u2'))
    if skin:
        w=np.vstack(sw);w=np.round(w/w.sum(1,keepdims=True)*255).astype(int);w[:,0]+=255-w.sum(1);add('j',np.vstack(si).astype('u1'));add('w',w.astype('u1'))
    return dict(lo=lo.round(5).tolist(),hi=hi.round(5).tolist(),**off)
meta=dict(body=emit('body',['jacket','shirt','neck','tie','cuffs','trousers','shoes','soles','buttons','star','open','grip'],True),trim=emit('trim',['ears','side','top','glasses'],False),head=emit('head',['head'],False),mic=emit('mic',['mic','handle'],False))
zz=np.linspace(.2,1.3,2200)
def front(x,y): d=M.head(np.stack([np.full(2200,x),np.full(2200,y),zz],-1));return float(zz[np.where(d<0)[0][-1]])
meta.update(shoulder=M.SH.tolist(),elbow=M.EL.tolist(),wrist=M.WR.tolist(),up=M.UP,low=M.LO,eye=round(front(.285,.035),4),brow=round(front(.285,.375),4))
raw=b''.join(B);OUT=HERE+'/../../assets/models/host.js';import zlib
src=open(OUT).read();old_meta=json.loads(src[src.index('{'):src.rindex('}')+1])['meta'];c=zlib.compressobj(9,8,-15)
pack=dict(meta={**old_meta,**meta,'nose':[.128,.865,.6]},data=base64.b64encode(c.compress(raw)+c.flush()).decode(),size=len(raw))
open(OUT,'w').write(src[:src.index('{')]+json.dumps(pack,separators=(',',':'))+';\n');print('host.js',len(raw)//1024,'KB raw',{k:len(Q[k]['t']) for k in Q})
