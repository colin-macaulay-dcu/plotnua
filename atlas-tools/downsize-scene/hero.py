import sys,random; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from lib import *
state,shape,out,pct,spp=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5])
P=state=='possible'; reset(); palette()
# plan (metres): left bay, hall, right bay. one room deep
XL0,XL1=-6.35,-1.45; HX0,HX1=-1.3,1.3; XR0,XR1=1.45,6.0; D=6.0; H=2.5; F2=2.85; T=.15
rnd,pa=M['render'],M['paint']
wl_o=M['pterra'] if P else pa; wl_t=M['pteal'] if P else pa
def wallback(z,wm,wins):
    """back wall with window openings; wins=[(x0,x1,z0,z1)]"""
    xs=[XL0]+[v for w in wins for v in(w[0],w[1])]+[XR1]
    for i in range(0,len(xs),2): W.box(xs[i],D,z,xs[i+1],D+.35,z+H,wm,0)
    for x0,x1,a,b in wins:
        W.box(x0,D,z,x1,D+.35,z+a,wm,0); W.box(x0,D,z+b,x1,D+.35,z+H,wm,0)
        fr=M['white']; W.box(x0-.06,D-.02,z+a-.06,x1+.06,D,z+a,fr,.004); W.box(x0-.1,D-.09,z+a-.03,x1+.1,D+.02,z+a,fr,.006)
        for q in(x0,x1-.05,(x0+x1)/2-.025): W.box(q,D+.12,z+a,q+.05,D+.18,z+b,fr,.004)
        for q in(a,b-.05,(a+b)/2-.02): W.box(x0,D+.12,z+q,x1,D+.18,z+q+.045,fr,.004)
        W.box(x0,D+.15,z+a,x1,D+.156,z+b,M['glass'],0)
wins=[(-3.9,-2.7,.9,2.1),(3.2,4.5,1.0,2.1)]
# floors
for z in(0,F2):
    f=M['floor'] if z==0 else M['floor2']
    if z==0: W.box(XL0,0,-.12,XR1,D,0,f,0)
    else:
        W.box(XL0,0,H,HX0+1.3,D,F2,f,0); W.box(HX0+1.3,0,H,XR1,1.75,F2,f,0); W.box(HX1,1.75,H,XR1,D,F2,f,0); W.box(HX0+1.3,5.0,H,HX1,D,F2,f,0)
    # ceilings
    zc=z+H
    if z==0:
        for a,b,c,d in((XL0,0,HX0+1.3,D),(HX0+1.3,0,XR1,1.75),(HX1,1.75,XR1,D)): W.box(a,max(b,.012),zc-.02,c,d,zc,M['ceil'],0)
    else: W.box(XL0,0,zc,XR1,D,zc+.12,M['ceil'],0)
W.box(XL0-.35,-.02,H+.0,XR1+.35,.0,F2,M['cut'],0)     # section face of the floor
W.box(XL0-.35,-.02,F2+H,XR1+.35,0,F2+H+.14,M['cut'],0)
# coloured back walls per home, neutral outside
for z in(0,F2): wallback(z,wl_o if z==0 else wl_t,wins)
W.box(HX0,D-.004,0,HX1,D,H,pa,0)
# gables
for x0,x1,ins in((XL0-.35,XL0,1),(XR1,XR1+.35,-1)):
    W.box(x0,0,-.12,x1,D+.35,F2+H+.12,rnd,0)
    xi=XL0 if ins>0 else XR1-.004
    for z,m in((0,wl_o),(F2,wl_t)): W.box(xi,0,z,xi+.004,D,z+H,m,0)
    W.box(x0-.03,-.03,-.12,x1+.03 if ins<0 else x1,D+.38,.32,M['stone'],.01)
# internal cross walls with door openings toward the back
def cross(x,z,ma,mb,dy=(4.2,5.05),dh=2.05):
    for y0,y1,a,b in((0,dy[0],0,H),(dy[1],D,0,H),(dy[0],dy[1],dh,H)):
        W.box(x,y0,z+a,x+T/2,y1,z+b,ma,0); W.box(x+T/2,y0,z+a,x+T,y1,z+b,mb,0)
cross(XL1,0,wl_o,pa); cross(HX1,0,pa,wl_o,(5.05,5.9)); cross(XL1,F2,wl_t,wl_t); cross(HX1,F2,wl_t,wl_t,(.5,1.35))
# skirting
for a,b in((XL0,XL1),(HX0,HX1),(XR0,XR1)):
    for z in(0,F2): W.box(a,D-.02,z,b,D-.004,z+.14,M['white'],.004)
# stairs: right half of the hall, rising to the back
n=14; sx0,sx1=HX0+1.42,HX1-.02; rise=F2/n; go=3.2/n; run=M['dteal'] if P else M['terra']
runm=M['teal'] if P else M['terra']
for i in range(n):
    y=1.85+i*go; z=(i+1)*rise
    W.box(sx0,y,max(0,z-.42),sx1,y+go+.02,z,M['white'],.004); W.box(sx0-.01,y-.025,z-.035,sx1,y+go,z,M['oak'],.008); W.box(sx0+.16,y-.03,z-.03,sx1-.16,y+go,z+.008,runm,.004); W.box(sx0+.16,y-.031,z-rise,sx1-.16,y-.006,z,runm,0)
if P: W.box(HX0+1.3,1.93,0,HX0+1.4,5.0,H-.021,pa,0)           # stair enclosed by a new wall
else:
    for i in range(n):
        y=1.95+i*go; z=(i+1)*rise; W.cyl(sx0+.03,y,z,z+.9,.014,M['white'])
    W.cyl(sx0+.03,1.86,0,1.15,.05,M['walnut']); W.ball(sx0+.03,1.86,1.2,.065,M['walnut'])
    bm=bmesh.new(); W.poly([(sx0,1.86,rise+.86),(sx0,1.86+3.2,F2+.86),(sx0,1.86+3.2,F2+.93),(sx0,1.86,rise+.93)],M['walnut'],.06)
# landing balustrade upstairs (front and side of the stairwell)
for i in range(13): W.cyl(HX0+1.34+i*.1,1.75,F2,F2+.92,.012,M['white'])
W.box(HX0+1.27,1.71,F2+.9,HX1,1.79,F2+.96,M['walnut'],.012)
for i in range(26): W.cyl(HX0+1.3,1.75+i*.125,F2,F2+.92,.012,M['white'])
W.box(HX0+1.26,1.75,F2+.9,HX0+1.34,5.0,F2+.96,M['walnut'],.012)
# ---- front door: stands alone on the cut line, open
g=G(-.5,-.02); door(g,'dgreen',1.0,2.1,96,frame='dgreen',hinge='L')
W.box(-.57,-.07,2.17,.57,.09,2.46,M['dgreen'],.006); W.box(-.48,-.09,2.215,.48,-.06,2.415,M['frost'],0)
W.box(-.75,-.65,-.12,.75,0,-.02,M['stone'],.015); W.box(-.62,-.62,-.02,.62,-.12,.0,M['black'],.004)
W.box(HX0,0,.001,HX1,1.8,.006,M['tilef'],0)
# ---- roof
rz=F2+H+.12; rh=2.35; ov=.45; a=math.atan2(rh,D/2+.175); 
sl=rotmap(M['slate'],0,0,0)
def slope(y0,z0,y1,z1,m):
    L=math.hypot(y1-y0,z1-z0); g=G(); ang=math.atan2(z1-z0,y1-y0)
    g.m=Matrix.Translation((0,y0,z0)) @ Matrix.Rotation(ang,4,'X'); 
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co=Vector((v.co.x*(XR1-XL0+1.0)+(XL0+XR1)/2,(v.co.y+.5)*L,(v.co.z)*.09+.05))
    o=obj('roof',bm,m); o.matrix_world=g.m
k=rh/(D/2+.175)
slope(-ov,rz-ov*k+.1,D/2,rz+rh-.08,sl); 
g2=Matrix.Translation((0,D+.35+ov,rz-ov*k+.1)) @ Matrix.Rotation(math.pi,4,'Z')
bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); L=math.hypot(D/2+.35+ov,rh)
for v in bm.verts: v.co=Vector((-(v.co.x*(XR1-XL0+1.0)+(XL0+XR1)/2),(v.co.y+.5)*L,v.co.z*.09+.05))
o=obj('roofb',bm,sl); o.matrix_world=g2 @ Matrix.Rotation(math.atan2(rh,D/2+.35+ov),4,'X')
W.cyl(XL0-.5,D/2,rz+rh-.02,rz+rh+(XR1-XL0+1.0)-.02,.09,mat('ridge','#6a5248',.8),axis='Y') if False else W.box(XL0-.5,D/2-.12,rz+rh-.06,XR1+.5,D/2+.12,rz+rh+.09,mat('ridge','#59626b',.7),.05,3)
for x0,x1 in((XL0-.35,XL0),(XR1,XR1+.35)): W.poly([(x0,-.0,rz),(x0,D+.35,rz),(x0,D/2+.1,rz+rh)],rnd,-.35 if x0<0 else -.35)
W.box(XL0-.5,-ov-.02,rz-ov*k-.02,XR1+.5,-ov+.05,rz-ov*k+.13,M['white'],.01); W.cyl(0,-ov-.09,rz-ov*k+.06,rz-ov*k+.06,.01,M['black'])
W.box(XL0-.5,-ov-.14,rz-ov*k+.04,XR1+.5,-ov-.02,rz-ov*k+.13,M['black'],.04,3)
W.box(XL0-.5,-ov,rz-.05,XR1+.5,0,rz-.02,M['white'],0)
for x in(XL0-.3,XR1-.6):
    W.box(x,D/2-.45,rz+1.2,x+.9,D/2+.45,rz+rh+.95,rotmap(M['brick'],math.pi/2),.01); W.box(x-.05,D/2-.5,rz+rh+.85,x+.95,D/2+.5,rz+rh+1.0,M['stone'],.015)
    for q in(.25,.65): W.cyl(x+q,D/2,rz+rh+1.0,rz+rh+1.42,.12,M['pot'],.1)
# ============================ ROOMS ============================
LB=lambda x,y,z=0,r=0:G(x,y,z,r)
sh=-4.75   # shower-room partition
def bathroom(z,tile,wm):
    W.box(sh,0,z,sh+.1,D,z+H,wm,0); W.box(XL0,0,z+.001,sh,D,z+.008,M['tilef'],0)
    W.box(XL0+.004,2.4,z,XL0+.02,D,z+2.1,rotmap(M[tile],0,math.pi/2,0) if False else M[tile],0); W.box(XL0,D-.02,z,sh,D-.004,z+2.1,rotmap(M[tile],math.pi/2),0)
if P:
    # DOWNSTAIRS (owner): bedroom + level shower room | shared lobby | kitchen-living
    bathroom(0,'tileo',wl_o)
    g=LB(XL0+.12,D-.02); g.box(0,-1.5,.0,1.35,0,.012,M['tilew'],0); g.box(1.3,-1.4,.0,1.315,-.2,2.0,M['glass'],0); g.cyl(.3,-.06,.9,2.05,.012,M['brass']); g.box(.18,-.4,2.02,.42,-.1,2.05,M['brass']); g.box(.75,-.42,.44,1.15,-.05,.48,M['oak'],.01)
    g.box(.05,-.1,.8,.08,-.04,1.5,M['steel'])
    wc(G(XL0+.02,2.9,0,90)); basin(G(XL0+.02,1.5,0,90),.6); W.light(-5.55,2.2,2.4,60,'#fff0d8',.7)
    bed(G(-4.1,3.15),1.6,2.05,'terra','ochre'); bedside(G(-4.6,D-.02)); bedside(G(-2.42,D-.02)); wardrobe(G(-1.47,2.9,0,-90),1.25,2.05,'cream')
    rug(G(-4.3,1.2),2.4,1.7,'ochre'); armchair(G(-4.45,1.95,0,25),'terra'); plant(G(-1.85,.7),.75,.9); picture(G(-4.6,D),.25,1.45,.0001+.5,.62,'terra','ochre')
    for x in(-4.05,-2.72): curtain(G(0,D),x,.7,2.3,.2+.05,'terra')
    W.light(-3.1,2.3,2.44,95,'#ffdcb0',1.6)
    # kitchen-living
    kitchen(G(XR0+.12,D-.01),4.3,'kterra','tilew',True,True,H,True)
    table(G(1.85,2.2),1.3,.8); chair(G(1.95,1.75)); chair(G(2.55,1.75)); chair(G(2.4,3.45,0,180)); chair(G(3.0,3.45,0,180)); bowl(W,2.5,2.6,.75)
    sofa(G(5.98,1.0,0,90),1.95,'linen'); rug(G(3.75,.7),1.9,2.1,'terra'); table(G(4.15,1.45),.6,.9,'walnut',.42); lamp_floor(G(5.72,3.35)); plant(G(5.65,.5),.7,.8,seed=4)
    pendant(W,2.5,2.6,H,.7,'dterra',26); W.light(3.8,2.0,2.44,95,'#ffdcb0',1.8); W.light(3.8,5.1,2.42,34,'#ffe6c4',1.4)
    picture(G(5.99,2.3,0,-90),-.6,1.35,.8,.6,'terra','bk2')
    # lobby screen with two front doors
    s=1.8
    for a,b in((HX0+.001,HX0+.20),(HX0+1.13,HX0+1.55),(HX1-.13,HX1-.001)): W.box(a,s,0.01,b,s+.12,2.119,pa,0)
    W.box(HX0+.001,s,2.12,HX1-.001,s+.12,H-.021,pa,0)
    door(G(HX0+.24,s),'dterra',.86,2.05,0,True,'dterra'); door(G(HX0+1.58,s),'dteal',.86,2.05,84,True,'dteal','R')
    W.light(0,.95,2.44,46,'#fff0d8',.8); W.light(.65,3.0,F2+2.3,40,'#fff0d8',.7); W.light(.7,2.3,2.3,20,'#fff0d8',.5)
    W.box(HX0+.02,.5,1.35,HX0+.12,1.0,1.75,M['brass'],.01); W.box(HX0+.12,.54,1.4,HX0+.13,.74,1.7,M['dterra']); W.box(HX0+.12,.77,1.4,HX0+.13,.97,1.7,M['dteal'])
    # UPSTAIRS (rental)
    z=F2; bathroom(z,'tilet',wl_t)
    g=LB(XL0+.12,D-.02,z); g.box(0,-1.1,.0,1.35,0,.12,M['white'],.02); g.box(1.3,-1.05,.12,1.315,-.05,2.0,M['glass'],0); g.box(0,-1.1,.12,1.3,-1.085,2.0,M['glass'],0); g.cyl(.3,-.06,1.0,2.05,.012,M['steel']); g.box(.18,-.4,2.02,.42,-.1,2.05,M['steel'])
    wc(G(XL0+.02,2.9,z,90)); basin(G(XL0+.02,1.5,z,90),.6,'kteal'); W.light(-5.55,2.2,z+2.4,60,'#fff0d8',.7)
    bed(G(-4.0,3.15,z),1.5,2.05,'teal','sage','pine'); bedside(G(-4.5,D-.02,z),'pine'); bedside(G(-2.4,D-.02,z),'pine'); wardrobe(G(-1.47,2.7,z,-90),1.2,2.0,'white'); rug(G(-4.3,1.0,z),2.3,1.7,'sage'); 
    table(G(-4.5,.7,z,0),.55,1.15,'pine'); chair(G(-3.45,1.05,z,90),'pine','sage'); lamp_table(G(-4.25,1.65,z),.75,6); plant(G(-1.9,.8,z),.8,.9,'ctop',7); picture(G(-4.6,D,z),.3,1.45,.5,.62,'teal','sage')
    for x in(-4.05,-2.72): curtain(G(0,D,z),x,.7,2.3,.25,'teal')
    W.light(-3.1,2.3,z+2.44,95,'#ffe3bf',1.6)
    kitchen(G(XR0+.12,D-.01,z),3.3,'kteal','tilew',True,True,H,True); bookcase(G(4.95,D-.02,z),.95,2.0,'pine',5)
    table(G(1.95,2.3,z),1.2,.75,'pine'); chair(G(2.0,1.85,z),'pine','sage'); chair(G(2.65,1.85,z),'pine','sage'); chair(G(2.45,3.5,z,180),'pine','sage'); chair(G(3.05,3.5,z,180),'pine','sage'); bowl(W,2.55,2.7,z+.75,'ctop')
    sofa(G(5.98,1.1,z,90),1.9,'teal','sage','ochre'); rug(G(3.75,.7,z),1.9,2.1,'sage'); table(G(4.2,1.5,z),.55,.85,'pine',.42); lamp_floor(G(5.72,3.45,z)); plant(G(5.65,.5,z),.7,.8,'ctop',9)
    pendant(W,2.55,2.7,z+H,.7,'dteal',26); W.light(3.8,2.0,z+2.44,95,'#ffe3bf',1.8); W.light(3.4,5.1,z+2.42,34,'#ffe6c4',1.4); picture(G(5.99,2.4,z,-90),-.6,1.35,.8,.6,'teal','bk2')
    picture(G(-1.0,D-.001,z),0,1.3,.75,.6,'sage','teal'); rug(G(-1.1,.4,z),1.0,4.2,'teal'); W.box(HX0+.1,.1,z,HX0+.45,.9,z+.45,M['pine'],.01); plant(G(HX0+.28,1.25,z),.6,.7,'ctop',12)
    W.light(0,.9,z+2.44,46,'#fff0d8',.8)
    # routes
    ribbon([(0,-9,-.1),(0,-.7,-.1),(0,-.64,.0),(0,.35,.01)],'rib_s',.15)
    W.box(HX0+.27,1.02,.007,HX0+1.07,1.62,.035,M['dterra'],.01); W.box(HX0+.33,1.08,.03,HX0+1.01,1.56,.04,M['terra'],.004); W.box(HX0+1.60,1.02,.007,HX0+2.40,1.62,.035,M['dteal'],.01); W.box(HX0+1.66,1.08,.03,HX0+2.34,1.56,.04,M['teal'],.004)
else:
    # DOWNSTAIRS: formal sitting room | open hall | kitchen-dining
    fireplace(G(-6.34,3.6,0,90),1.35) ; picture(G(-6.34,3.95,0,90),0,1.4,.7,.55,'bk1','sage','brass')
    sofa(G(-2.35,4.75,0,0) if False else G(-4.35,4.75),2.0,'floral','brownf','floral'); armchair(G(-5.75,1.35,0,150),'brownf','floral'); armchair(G(-3.0,1.6,0,205),'brownf','floral')
    rug(G(-5.4,2.3),2.9,2.1,'brownf'); table(G(-4.6,3.0),1.1,.6,'walnut',.42); bookcase(G(-1.47,3.3,0,-90),1.1,1.95,'walnut',2); lamp_floor(G(-5.0,5.6)); plant(G(-1.85,.7),.7,.8)
    for x in(-4.2,-2.72): curtain(G(0,D),x,.05,2.3,.32,'floral')
    W.light(-3.8,2.6,2.44,115,'#ffd6a2',1.9)
    kitchen(G(XR0+.12,D-.01),4.3,'cream','tilew',True,True,H,True); table(G(2.4,1.7),2.0,.95,'pine')
    for x in(2.55,3.2,3.85): chair(G(x,1.25),'pine','brownf'); chair(G(x+.44,3.1,0,180),'pine','brownf')
    chair(G(1.95,2.4,0,90) if False else G(4.95,1.95,0,90),'pine','brownf'); bowl(W,3.4,2.15,.75)
    W.box(5.5,.3,0,5.98,1.9,.9,M['pine'],.012); W.box(5.7,.3,.9,5.98,1.9,1.95,M['pine'],.012); books(G(5.7,.35,0,90),.05,1.4,1.0,.05,8)
    pendant(W,3.4,2.2,H,.7,'cream',34); W.light(3.8,2.2,2.44,95,'#ffd6a2',1.8); W.light(3.8,5.1,2.42,34,'#ffe0b8',1.4)
    rug(G(-.95,1.0),.8,3.6,'terra'); W.box(HX0+.02,2.2,0,HX0+.36,3.3,.8,M['walnut'],.012); lamp_table(G(HX0+.2,2.5),.8,7); picture(G(HX0+.0,2.4,0,90),.0,1.3,.6,.5,'bk3','ochre')
    W.box(HX0+.02,.5,1.55,HX0+.06,1.5,1.63,M['walnut']); 
    for i,m in enumerate(['teal','brownf','ochre','terra']): W.box(HX0+.06,.5+i*.25,.75,HX0+.2,.72+i*.25,1.58,M[m],.05,4)
    W.light(0,.95,2.44,46,'#ffe0b8',.8); W.light(.3,3.6,F2+2.3,40,'#ffe0b8',.8); W.light(-.7,3.8,2.44,26,'#ffe0b8',.7)
    # UPSTAIRS: big bedroom + family bathroom | landing | spare room used for storage
    z=F2; bathroom(z,'tilew',pa)
    g=LB(XL0+.06,D-.05,z); g.box(0,-1.75,0,.78,0,.56,M['white'],.05,4); g.box(.08,-1.67,.5,.70,-.08,.565,M['water'],.0); wc(G(XL0+.02,2.9,z,90)); basin(G(XL0+.02,1.5,z,90),.6,'white'); W.light(-5.55,2.2,z+2.4,60,'#fff0d8',.7)
    bed(G(-4.0,3.15,z),1.5,2.05,'floral','brownf','walnut'); bedside(G(-4.5,D-.02,z),'walnut'); bedside(G(-2.4,D-.02,z),'walnut'); wardrobe(G(-1.47,2.9,z,-90),1.5,2.05,'walnut'); rug(G(-4.3,1.0,z),2.3,1.7,'brownf'); W.box(-4.6,.5,z,-4.15,1.6,z+.8,M['walnut'],.012)
    for x in(-4.05,-2.72): curtain(G(0,D,z),x,.7,2.3,.25,'floral')
    W.light(-3.1,2.3,z+2.44,95,'#ffd6a2',1.6)
    bed(G(4.85,3.0,z),.95,1.95,'linen','brownf','pine'); boxes(G(1.75,4.9,z)); boxes(G(2.2,3.6,z,20),6); boxes(G(3.45,5.3,z,-8),9); wardrobe(G(5.99,2.4,z,-90),1.0,1.9,'pine')
    W.box(1.7,1.0,z,2.3,2.2,z+.74,M['pine'],.012); boxes(G(1.75,1.35,z+.74),11) if False else None; W.box(1.8,1.15,z+.74,2.2,1.6,z+1.0,M['card'],.006)
    G(3.4,1.6,z).box(0,0,.5,1.35,.4,.55,M['steel'],.02); 
    for q in(.15,1.15): W.box(3.4+q,1.75,z,3.44+q,1.79,z+.5,M['steel'])
    for x in(3.0,4.5): curtain(G(0,D,z),x,.8,2.3,.25,'linen')
    W.light(3.8,2.3,z+2.44,70,'#ffd6a2',1.8); W.light(0,.9,z+2.44,46,'#ffe0b8',.8); W.box(HX0+.03,.3,z,HX0+.4,1.3,z+.85,M['walnut'],.012); plant(G(HX0+.2,.8,z+.85),.4,.5)
# ============================ SITE ============================
W.box(-60,-40,-.4,60,60,-.13,M['soil'],0)
W.poly([(-1.05,-14,-.115),(1.05,-14,-.115),(.8,-.6,-.115),(-.8,-.6,-.115)],M['gravel'])
W.box(XL0-1.2,-.9,-.128,-.8,-.05,-.1,M['gravel'],0); W.box(.8,-.9,-.128,XR1+1.2,-.05,-.1,M['gravel'],0)
lg=[o for o in ()]
import lib
ps=[grasspatch(('#62783f','#546b36','#6f8549','#7d8f56'),seed=k,h=.08) for k in range(3)]; r=random.Random(5)
for i in range(-24,20):
    for j in range(-11,14):
        x,y=i+.5,j+.5
        if XL0-1.1<x<XR1+1.1 and y>-1: continue
        if abs(x)<1 and y<0: 
            continue
        inst(r.choice(ps),Matrix.Translation((x,y,-.13)) @ Matrix.Rotation(r.randrange(4)*math.pi/2,4,'Z') @ Matrix.Translation((-.5,-.5,0)))
box=leafball('bx',('#3f5f2c','#4e7236','#33502a','#5d8040'),2600,1,.075); hyd=leafball('hy',('#d9a7b4','#c98aa0','#e6c8cf','#4e7236'),1500,2,.09); lav=leafball('lv',('#7c6aa8','#94809c','#5f7a48'),1500,3,.06); big=leafball('tr',('#3b5a2c','#486a34','#2f4a26','#56783c'),2400,4,.10); aut=leafball('au',('#8a5a2c','#a66f32','#6f6a30','#56783c'),2400,6,.10)
for i,x in enumerate((-6.5,-5.9,-5.3,-4.7,-4.1,-3.5,-2.9,-2.3,2.3,2.9,3.5,4.1,4.7,5.3,5.9,6.3)):
    me=[lav,lav,hyd,box][i%4]; inst(me,Matrix.Translation((x,-.55,-.08)) @ Matrix.Rotation(x,4,'Z') @ Matrix.Scale(.2,4))
for x in(-7.6,7.3): inst(hyd,Matrix.Translation((x,-.3,.2)) @ Matrix.Scale(.6,4)); inst(box,Matrix.Translation((x*1.07,.9,.45)) @ Matrix.Scale(.8,4))
stonewall(-24,7.5,-7.2,7.5,1.15,seed=1); stonewall(6.8,7.5,22,7.5,1.15,seed=2)
hedge(box,-24,8.6,-7.4,8.6,2.0,.7,1,.6); hedge(box,7.0,8.6,20,8.6,2.0,.7,2,.6)
for i,(x,y,h,s,me) in enumerate(((-10.2,10.5,7.5,1.5,big),(-14.5,12.5,9.5,1.9,aut),(-19,10.5,7,1.5,big),(-23,14,10,2,big),(9.6,11.5,8,1.6,aut),(13.5,13,10,2,big),(-6,16,10,1.9,big),(4,17,10.5,2,big),(-15.8,3.6,4.2,.95,big),(17,9,7,1.5,big))): tree(me,x,y,h,s,i,34)
# hills
for k,(yy,zz,c) in enumerate(((95,9,'#3b4a5c'),(75,6,'#33443f'))):
    pts=[(-140,yy,-1)]+[(-140+i*7,yy,zz*(.55+.35*math.sin(i*.37+k*2)+.2*math.sin(i*.9+k))) for i in range(41)]+[(140,yy,-1)]
    W.poly(pts,mat(f'hill{k}',c,1))
world_grad([(0,'#e8b48a'),(.06,'#d9a78f'),(.16,'#8fa0b6'),(.38,'#4c6a90'),(1,'#22395c')],1.2)
sun((56,0,-34),3.0,'#ffcb96',5)
# locked camera for both states
if shape=='wide':
    camera((-.15,-21.5,3.7),(-.15,0,3.7),40,(2048,1192),shift=(-.118,.028-20/2048))   # 40 px more lawn below the original 2048 x 1152 frame, for the title
elif shape=='lobby':
    camera((-.05,-5.6,1.55),(-.02,1.8,1.22),44,(1600,1000))
else:
    camera((-.15,-21.5,3.7),(-.15,0,3.7),53,(1200,1200),shift=(0,.022))
border=[float(v) for v in sys.argv[6].split(',')] if len(sys.argv)>6 else None
render(out,spp,pct,.55,'AgX - Medium High Contrast',border)
