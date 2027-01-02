# python pack.py part... : packs baked parts into assets/models/wardrobe.js, keeping the others.
# 12-bit positions, octahedral normals, deflated planes
import pickle,glob,json,zlib,base64,os,numpy as np
import sys
import os;HERE=os.path.dirname(os.path.abspath(__file__));CACHE=HERE+'/.cache';os.makedirs(CACHE,exist_ok=True)
import model as M,heads as H
BEARD=dict(alex=.5,savvas=.75,tigre=1,leon=.9)
from sdf import *
OUT='suit tux blazer roll hoodie varsity champion biker knit vest legs neck'.split();THICK=dict(hoodie=.035,varsity=.035,knit=.03,biker=.022)
def enc(v,n,t,ao,w):
    lo,hi=v.min(0),v.max(0);nv=len(v)
    # follow the triangles so neighbours sit together in the stream
    order=np.full(nv,-1);k=0;seen=[]
    for i in t.reshape(-1):
        if order[i]<0: order[i]=k;k+=1;seen.append(i)
    s=np.array(seen);v,n,ao=v[s],n[s],ao[s];t=order[t];w=None if w is None else w[s];nv=len(s)
    q=np.round((v-lo)/(hi-lo)*4095).astype(int);d=np.diff(q,axis=0,prepend=0*q[:1]);z=np.where(d<0,-2*d-1,2*d)
    o=n/np.abs(n).sum(1,keepdims=True);xy=o[:,:2].copy();m=o[:,2]<0;sg=np.where(o[:,:2]>=0,1,-1);xy[m]=((1-np.abs(o[:,[1,0]]))*sg)[m];oc=np.round(xy*127).astype(int);do=np.diff(oc,axis=0,prepend=0*oc[:1])&255
    hw=np.maximum.accumulate(np.r_[0,t.reshape(-1)[:-1]+1]);di=hw-t.reshape(-1);assert di.min()>=0 and di.max()<65536
    B=[*(z[:,c]&255 for c in range(3)),*(z[:,c]>>8 for c in range(3)),do[:,0],do[:,1],np.round(ao*255).astype(int),di&255,di>>8]
    if w is not None: B+=[np.round(w[:,c]*255).astype(int) for c in range(3)]
    raw=np.concatenate(B).astype('u1').tobytes();c=zlib.compressobj(9,zlib.DEFLATED,-15);return dict(v=nv,t=len(t),s=int(w is not None),lo=lo.round(4).tolist(),hi=hi.round(4).tolist(),d=base64.b64encode(c.compress(raw)+c.flush()).decode())
OUT_JS=HERE+'/../../assets/models/wardrobe.js';src=open(OUT_JS).read();J=json.loads(src[src.index('{'):src.rindex('}')+1]);tot=0
for f in [f'{CACHE}/{g}.pkl' for g in sys.argv[1:]]:
    g=os.path.basename(f)[:-4];P=pickle.load(open(f,'rb'));head=[q for q in P if q['name']=='head'];P=[q for q in P if q['name']!='head']
    def join(P,sk):
        v=np.vstack([q['v'] for q in P]);o=np.cumsum([0]+[len(q['v']) for q in P]);t=np.vstack([q['t']+a for q,a in zip(P,o)]);w=None
        if sk:
            if g=='neck': w=np.c_[0*v[:,0],0*v[:,0],0*v[:,0]]
            elif g=='legs': w=np.c_[1+0*v[:,0],0*v[:,0],0*v[:,0]]
            else:
                q=np.c_[np.abs(v[:,0]),v[:,1:]];s=(q-M.SH)@M.DIR;th=THICK.get(g,.01);arm=step(-.10,.16,s)*step(.095+th,.015+th,M.sleeve(v));w=np.c_[step(.95,.35,v[:,1])*.85,arm,step(M.UP-.12,M.UP+.12,s)]
                nm=np.concatenate([[q['name']]*len(q['v']) for q in P]);w[np.isin(nm,['cuff','cuffs','garter','b1' if g=='champion' else '-','b2' if g=='champion' else '-','cuff2','st1']),1]=1
        e=enc(v,np.vstack([q['n'] for q in P]),t,np.concatenate([q['ao'] for q in P]),w);e['p']=[[len(q['t']),q['z'],q['r']] for q in P];return e
    J[g]=join(P,g in OUT)
    if head: J[g+'Face']=join(head,False);J[g].update(eye=round(head[0]['eye'],4),brow=round(head[0]['brow'],4),nose=[H.C[g]['nr'],H.C[g]['nl'],BEARD.get(g,0)])
    tot+=len(J[g]['d'])+(len(J[g+'Face']['d']) if head else 0)
open(OUT_JS,'w').write(src[:src.index('{')]+json.dumps(J,separators=(',',':'))+src[src.rindex('}')+1:]);print('wardrobe.js updated:',*sys.argv[1:])
