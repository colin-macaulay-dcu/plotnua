import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from lib import *
which,out,pct,spp=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
reset(); palette()
WH=1.25; wall=M['cut']
mat('fo','#c98360',.5,kind='plank',col2='#bb7452'); mat('ft','#6d9d98',.5,kind='plank',col2='#5e8f8b'); mat('fs','#d8cbb3',.6,kind='tile',scale=2,col2='#d0c2a9')
mat('ftb','#a9c6c1',.3,kind='tile',scale=1.4,col2='#9dbdb8'); mat('fob','#e3b79f',.3,kind='tile',scale=1.4,col2='#dbab91')
def F(z,x0,y0,x1,y1,m): W.box(x0,y0,z-.02,x1,y1,z,M[m],0)
K=[0]
def Wl(z,x0,y0,x1,y1,gaps=(),t=.14,wins=()):
    K[0]+=1; WH=1.25+K[0]*.0007; t=t+K[0]*.0005; z=z-K[0]*.0003
    """axis-aligned wall centre-line; gaps/wins are intervals along the wall"""
    hor=abs(y1-y0)<1e-6; a,b=(x0,x1) if hor else (y0,y1)
    cuts=sorted([(g[0],g[1],0) for g in gaps]+[(w[0],w[1],1) for w in wins]); p=a-(t/2 if not cuts or cuts[0][0]>a else 0); e=b+t/2
    def B(p,q,z0,z1,m=wall,tt=t):
        if q-p<.01: return
        (W.box(p,y0-tt/2,z0,q,y0+tt/2,z1,m,.006) if hor else W.box(x0-tt/2,p,z0,x0+tt/2,q,z1,m,.006))
    for g0,g1,k in cuts:
        B(p,g0,z,z+WH)
        if k: B(g0,g1,z,z+.8); B(g0,g1,z+.8,z+WH-.03,M['glass'],.03); B(g0,g1,z+.8,z+.85,M['white'],t+.05)
        p=g1
    B(p,e,z,z+WH)
def leaf(z,x,y,ang,m,w=.9):
    g=G(x,y,z,ang); g.box(0,-.03,0,w,.03,WH+.35,M[m],.01); g.ball(w-.08,-.05,1.0,.035,M['brass'])
def mat_(x,y,z,m): W.box(x-.42,y-.28,z,x+.42,y+.28,z+.025,M[m],.008)
def ground(paths,skip):
    W.box(-40,-40,-.4,40,40,-.06,M['soil'],0); lawn(-20,20,-9,24,skip,('#7d9157','#6f844b','#8a9b63','#94a26d'),.06)
    for o in bpy.data.objects:
        if o.name.startswith('i'): o.location.z-=.06
    for p in paths: W.box(*p[:2],-.055,*p[2:],-.02,M['gravel'],.01)
bx=leafball('bx',('#56713f','#648049','#486237','#728d55'),2200,1,.08); hy=leafball('hy',('#d9a7b4','#c98aa0','#e6c8cf','#648049'),1500,2,.09)
def shrub(x,y,s=.4,me=None): inst(me or bx,Matrix.Translation((x,y,s*.7)) @ Matrix.Rotation(x*7,4,'Z') @ Matrix.Scale(s,4))
def bath(z,x,y,r=0,level=True):
    """2.0 x 1.7 module, origin front-left"""
    g=G(x,y,z,r); f=lambda a,b,q=0:(lambda k:(setattr(k,'m',g.m @ Matrix.Translation((a,b,0)) @ Matrix.Rotation(math.radians(q),4,'Z')),k)[1])(G())
    wc(f(.1,1.62)); k=f(.62,1.62); k.box(0,-.44,.3,.5,0,.78,M['oak'],.01); k.box(-.02,-.47,.78,.52,0,.9,M['white'],.03,3); g.box(1.2,.75,.0,2.0,1.65,.02 if level else .1,M['tilew'],.004); g.box(1.19,.75,.02,1.2,1.65,WH,M['glass'],0)
if which=='updown':
    # ---- ground plate: owner; upper plate floats above: rental
    L,Rr,D=-5.2,5.2,6.4; Z=6.5
    for z in(0,Z):
        W.box(L-.12,-.12,z-.26,Rr+.12,D+.12,z-.021,M['stone'] if z==0 else M['cut'],.01)
        up=z>0; f,b=('ft','ftb') if up else('fo','fob')
        F(z,L,0,-1.2,D,f); F(z,1.3,0,Rr,D,f); F(z,-1.2,0,1.3,D,f if up else 'fo')
        if not up: F(z+.002,-1.2,0,1.3,1.75,'fs')
        F(z+.002,L,4.3,-3.1,D,b)
        Wl(z,L,0,Rr,0,[] if up else [(-.45,.55)],wins=[(-4.2,-2.4),(2.4,4.2)]+([(-.6,.6)] if up else [])); Wl(z,L,D,Rr,D,wins=[(-2.7,-1.6),(2.6,3.9)]); Wl(z,L,0,L,D,wins=[(5.0,5.7)]); Wl(z,Rr,0,Rr,D,wins=[(1.5,2.8)])
        Wl(z,-1.2,0,-1.2,D,[(3.2,4.05)]); Wl(z,1.3,0,1.3,D,[(5.4,6.2)] if not up else [(.4,1.25)]); Wl(z,L,4.3,-3.1,4.3,[(-4.3,-3.5)]); Wl(z,-3.1,4.3,-3.1,D)
        bath(z,L+.12,4.55,0,not up)
        c1,c2,fr=('teal','sage','pine') if up else('terra','ochre','oak')
        bed(G(-3.3,.45+1.75,z,0) if False else G(-4.9,1.3,z,0),1.5,2.0,c1,c2,fr); wardrobe(G(-1.32,2.6,z,-90),1.1,WH-.1,'white')
        bedside(G(-3.35,3.25,z),fr)
        gk=G(1.5,D-.1,z); kitchen(gk,3.6,'kteal' if up else 'kterra','tilew',False,False,2,False)
        table(G(1.75,2.9,z),1.3,.8,fr); chair(G(1.85,2.45,z),fr,c2 if up else 'linen'); chair(G(2.45,2.45,z),fr,c2 if up else 'linen'); chair(G(2.35,4.15,z,180),fr,'linen'); chair(G(2.95,4.15,z,180),fr,'linen'); bowl(W,2.4,3.3,z+.75,'ctop')
        sofa(G(5.05,1.0,z,90),1.8,'teal' if up else 'linen',c2,'ochre'); rug(G(2.6,.5,z),1.5,1.7,c1 if not up else 'sage'); table(G(3.1,.95,z),.55,.85,'walnut' if not up else 'pine',.42); plant(G(1.75,.5,z),.7,.8)
    # stair: shared lobby -> tenant door -> up
    Wl(0,-1.2,1.75,1.3,1.75,[(-1.0,-.12),(.32,1.2)]); Wl(0,.15,1.75,.15,5.1)
    n=8
    for i in range(n): W.box(.25,1.95+i*.4,0,1.22,2.38+i*.4,min(1.35,(i+1)*.19),M['teal'],.01)
    leaf(0,-1.0,1.75,62,'dterra',.86); leaf(0,1.2,1.75,112,'dteal',.86); leaf(0,-.45,0,78,'dgreen',.98)
    W.box(.25,1.9,Z-.0195,1.22,5.1,Z-.012,M['black'],0) if False else None
    F(Z+.004,.2,1.95,1.24,5.1,'fs')
    for i in range(8): W.box(.25,2.0+i*.38,Z+.004,1.2,2.33+i*.38,Z+.012+.0*i,M['teal'],.004)
    for i in range(14): W.cyl(.14,1.95+i*.24,Z,Z+.85,.014,M['white'])
    W.box(.1,1.92,Z+.83,.18,5.1,Z+.88,M['walnut'],.01)
    # corner guides linking the two floors
    for x in(L,Rr):
        for y in(0,D):
            for k in range(10): W.cyl(x,y,WH+.15+k*.49,WH+.38+k*.49,.028,M['brass'])
    ribbon([(.05,-4.2,-.02),(.05,-.3,-.02),(.05,.75,.01)],'rib_s',.2); ribbon([(-.1,1.0,.01),(-.56,1.35,.01),(-.56,2.6,.01)],'rib_o',.2); ribbon([(.2,1.0,.01),(.75,1.3,.01),(.75,1.62,.01)],'rib_t',.2)
    ground([(-.75,-10,.85,-.2)],lambda x,y:(L-.4<x<Rr+.4 and -.4<y<D+.4) or(-.9<x<1.0 and y<0))
    for x in(-4.6,-3.4,-2.2,2.2,3.4,4.6): shrub(x,-.7,.35,hy if int(x*10)%4 else bx)
    camera((-.0,-17.5,18.6),(0,2.6,3.1),51,(1400,1050))
elif which=='side':
    L,Rr,D,X=-7.6,7.4,7.0,0
    W.box(L-.12,-.12,-.26,Rr+.12,D+.12,-.021,M['stone'],.01)
    F(0,L,0,X,D,'fo'); F(0,X,0,Rr,D,'ft'); F(.002,L,4.6,-5.2,D,'fob'); F(.002,3.0,4.6,5.2,D,'ftb')
    Wl(0,L,0,Rr,0,[(-3.45,-2.5),(2.45,3.4)],.2,[(-6.6,-4.9),(-1.9,-.6),(.6,1.9),(4.6,6.4)]); Wl(0,L,D,Rr,D,[],.2,[(-6.7,-6.0),(-4.2,-2.6),(3.7,4.4),(5.9,6.9),(.8,2.1)]); Wl(0,L,0,L,D,[],.2,[(1.4,3.0)]); Wl(0,Rr,0,Rr,D,[],.2,[(1.4,3.0)])
    Wl(0,X,0,X,D,[],.34)                                   # party wall
    Wl(0,L,4.6,-5.2,4.6,[(-6.2,-5.35)]); Wl(0,-5.2,3.4,-5.2,D,[(3.5,4.4)]); Wl(0,L,3.4,-5.2,3.4,[(-7.2,-7.19)]) if False else None
    Wl(0,-3.9,0,-3.9,3.4,[(2.4,3.25)]); Wl(0,L,3.4,-3.9,3.4,[(-6.6,-5.7)]) if False else None
    Wl(0,3.0,4.6,5.2,4.6,[(3.15,4.0)]); Wl(0,3.0,4.6,3.0,D); Wl(0,5.2,3.4,5.2,D,[(3.5,4.35)]); Wl(0,3.9,0,3.9,3.4,[(2.4,3.25)]); Wl(0,3.9,3.4,5.2,3.4); Wl(0,-5.2,3.4,-3.9,3.4)
    bath(0,L+.2,4.95,0); bath(0,3.12,4.95,0)
    # owner
    bed(G(-7.2,.9),1.6,2.05,'terra','ochre'); bedside(G(-5.55,2.9)); wardrobe(G(-3.98,1.5,0,-90),1.1,WH-.1,'white')
    kitchen(G(-4.9,D-.14),4.6,'kterra','tilew',False,False,2,False); table(G(-3.4,3.9),1.5,.85); [chair(G(x,3.45)) for x in(-3.25,-2.5)]; [chair(G(x,5.2,0,180)) for x in(-2.75,-2.0)]; bowl(W,-2.65,4.35,.75,'ctop')
    sofa(G(-.3,.6,0,90),1.9,'linen'); rug(G(-2.5,.7),1.4,1.8,'ochre'); table(G(-2.1,1.1),.55,.9,'walnut',.42); plant(G(-.55,3.0),.8,.9); armchair(G(-1.0,3.9,0,-30),'terra')
    # rental
    bed(G(5.45,4.3),1.5,2.0,'teal','sage','pine'); wardrobe(G(5.35,3.2,0,90) if False else G(5.6,.75,0,0),1.2,.01+WH-.1,'white') if False else None
    table(G(5.3,.4),1.5,.65,'pine'); chair(G(6.2,1.5,0,180),'pine','sage'); bookcase(G(7.28,3.1,0,-90),1.5,WH-.05,'pine',4); armchair(G(4.3,1.7,0,60),'sage'); rug(G(4.9,1.4),1.7,1.5,'sage')
    kitchen(G(.25,D-.14),2.6,'kteal','tilew',False,False,2,False); table(G(.6,3.9),1.2,.75,'pine'); [chair(G(x,3.45),'pine','sage') for x in(.65,1.3)]; [chair(G(x,5.05,0,180),'pine','sage') for x in(1.1,1.75)]; bowl(W,1.2,4.3,.75,'sheet')
    sofa(G(.28,2.6,0,-90),1.8,'teal','sage','ochre'); rug(G(1.3,.8),1.3,1.7,'teal'); table(G(1.5,1.2),.5,.8,'pine',.42); plant(G(2.7,3.9),.8,.9,seed=5)
    leaf(0,-3.45,0,78,'dterra',.93); leaf(0,3.4,0,102,'dteal',.93)
    ribbon([(-3.0,-4.6,-.02),(-3.0,.8,.01)],'rib_o',.24); ribbon([(2.95,-4.6,-.02),(2.95,.8,.01)],'rib_t',.24)
    hedge(bx,0,-.7,0,-7,.7,.36,3,.4); hedge(bx,0,D+.7,0,D+7,.9,.4,4,.45)
    ground([(-3.65,-10,-2.3,-.2),(2.3,-10,3.6,-.2)],lambda x,y:(L-.4<x<Rr+.4 and -.4<y<D+.4) or(-3.9<x<-2.1 and y<0) or(2.1<x<3.8 and y<0))
    for x in(-6.8,-5.8,-4.8,-1.6,1.4,4.7,5.8,6.8): shrub(x,-.7,.36,hy if int(x*10)%3 else bx)
    camera((-.1,-15.5,17.2),(-.1,2.6,0),46,(1400,1050))
else:
    # main house + attached wing stepping forward on the right
    L,X,Rr,D=-7.6,2.2,7.4,7.2; Y=-2.2
    W.box(L-.12,-.12,-.26,X+.1,D+.12,-.021,M['stone'],.01); W.box(X-.1,Y-.12,-.26,Rr+.12,4.92,-.021,M['stone'],.01)
    F(0,L,0,X,D,'fo'); F(0,X,Y,Rr,4.8,'ft'); F(.002,L,4.9,-5.3,D,'fob'); F(.002,5.2,2.95,Rr,4.8,'ftb'); F(.002,-2.4,0,-.7,4.0,'fs') if False else None
    Wl(0,L,0,X,0,[(-2.05,-1.1)],.2,[(-6.8,-5.0),(.0,1.4)]); Wl(0,L,D,X,D,[],.2,[(-6.8,-6.1),(-4.2,-2.6),(-.8,1.0)]); Wl(0,L,0,L,D,[],.2,[(1.4,3.0)]); Wl(0,X,0,X,D,[],.34,[])
    Wl(0,X,Y,X,0,[],.2,[(-1.7,-.6)]); Wl(0,X,Y,Rr,Y,[],.2,[(3.4,5.6)]); Wl(0,Rr,Y,Rr,4.8,[(.7,1.65)],.2,[(-1.5,-.1)]); Wl(0,X,4.8,Rr,4.8,[],.2,[(3.0,4.3)])
    Wl(0,L,4.9,-5.3,4.9,[(-6.35,-5.5)]); Wl(0,-5.3,4.9,-5.3,D); Wl(0,-3.2,0,-3.2,4.0,[(2.9,3.75)]); Wl(0,L,4.0,-3.2,4.0,[(-5.0,-4.15)]) if False else None
    Wl(0,5.2,2.95,Rr,2.95,[(5.35,6.2)]); Wl(0,5.2,2.95,5.2,4.8)
    bath(0,L+.2,5.2,0); bath(0,5.3,3.02,0)
    bed(G(-7.2,1.2),1.6,2.05,'terra','ochre'); bedside(G(-5.55,3.2)); wardrobe(G(-3.28,1.7,0,-90),1.3,WH-.1,'white'); plant(G(-7.2,.55),.7,.8,seed=6)
    kitchen(G(-4.9,D-.14),4.0,'kterra','tilew',False,False,2,False); table(G(-3.6,4.4),1.6,.85); [chair(G(x,3.95)) for x in(-3.45,-2.7)]; [chair(G(x,5.7,0,180)) for x in(-2.9,-2.15)]; bowl(W,-2.8,4.8,.75,'ctop')
    sofa(G(1.95,2.2,0,90),2.0,'linen'); armchair(G(-.6,5.4,0,-20),'terra'); rug(G(-.6,2.3),1.6,2.0,'ochre'); table(G(-.1,2.7),.55,1.0,'walnut',.42); plant(G(1.7,5.6),.9,1); bookcase(G(1.95,.4,0,-90) if False else G(-3.1,1.4,0,90),1.1,WH-.05,'oak',3); plant(G(-.4,.5),.7,.8,seed=8)
    bed(G(2.6,2.5),1.45,2.0,'teal','sage','pine'); wardrobe(G(4.2,4.68),.9,WH-.1,'white'); kitchen(G(2.36,.35,0,90) if False else G(2.4,.55,0,90),2.4,'kteal','tilew',False,False,2,False) if False else None
    g=G(2.4,-1.95,0,90); g.box(0,-.62,0,2.4,-.02,.87,M['kteal'],.01); g.box(-.01,-.64,.87,2.41,0,.91,M['ctop'],.008); g.box(.7,-.56,.91,1.25,-.1,.918,M['black']); g.box(1.6,-.5,.905,2.05,-.12,.915,M['steel'])
    table(G(3.9,-1.3),.8,1.2,'pine'); chair(G(3.85,-.5,0,-90) if False else G(3.75,-.55,0,-90),'pine','sage'); chair(G(4.95,-1.1,0,90),'pine','sage'); bowl(W,4.3,-.7,.75,'sheet')
    sofa(G(7.2,-1.9,0,90),1.8,'teal','sage','ochre'); rug(G(5.3,-1.6),1.0,1.6,'sage'); plant(G(6.9,2.5),.7,.8,seed=5)
    leaf(0,-2.05,0,78,'dterra',.93); leaf(0,Rr-.02,1.63,192,'dteal',.93)
    ribbon([(-1.6,-6,-.02),(-1.6,.9,.01)],'rib_o',.24); ribbon([(9.0,-6,-.02),(9.0,1.15,-.02),(6.6,1.15,.01)],'rib_t',.24)
    ground([(-2.3,-10,-.9,-.2),(8.1,-10,9.9,2.0),(7.52,.0,8.1,2.0)],lambda x,y:(L-.4<x<X+.4 and -.4<y<D+.4) or(X<x<Rr+.4 and Y-.4<y<5.2) or(-2.6<x<-.7 and y<0) or(8.1<x<9.9 and y<2.0) or(7<x<9 and 0<y<2))
    hedge(bx,.6,-3.2,.6,-9,.7,.36,3,.4)
    for x in(-6.8,-5.8,-4.8,-.2,1.2): shrub(x,-.7,.36,hy if int(x*10)%3 else bx)
    for x in(3.2,4.5,5.8): shrub(x,Y-.7,.36,hy if int(x*10)%3 else bx)
    camera((1.0,-16.6,17.4),(1.0,1.5,0),44,(1400,1050))
world_grad([(0,'#cfd6da'),(.3,'#dfe6ea'),(1,'#b9cbe0')],.75); sun((42,0,-36),3.6,'#ffe2bd',4)
render(out,spp,pct,.3,'AgX - Medium High Contrast')
