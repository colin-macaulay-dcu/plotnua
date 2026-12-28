"""PlotNua original 3D scene kit. All geometry and materials are generated here; no downloaded models, textures or photos."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
M={}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); M.clear()
def srgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
def mat(name,col='#cccccc',rough=.6,metal=0,emit=0,kind=None,scale=1,col2=None,bump=.15,alpha=1,trans=0,coat=0):
    if name in M: return M[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links
    b=next(n for n in N if n.type=='BSDF_PRINCIPLED')
    c=srgb(col); b.inputs['Base Color'].default_value=c; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if trans: b.inputs['Transmission Weight'].default_value=trans; b.inputs['IOR'].default_value=1.1
    if coat: b.inputs['Coat Weight'].default_value=coat
    if emit: b.inputs['Emission Color'].default_value=c; b.inputs['Emission Strength'].default_value=emit
    if kind:
        tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); L.new(tc.outputs['Object'],mp.inputs['Vector'])
        c2=srgb(col2 or col)
        bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.02; L.new(bp.outputs['Normal'],b.inputs['Normal'])
        if kind in('plank','brick','slate','tile'):
            br=N.new('ShaderNodeTexBrick'); L.new(mp.outputs['Vector'],br.inputs['Vector'])
            W,H,mo={'plank':(1.7,.16,.004),'brick':(.225,.075,.01),'slate':(.30,.22,.006),'tile':(.2,.2,.006)}[kind]
            br.inputs['Scale'].default_value=1; br.inputs['Brick Width'].default_value=W*scale; br.inputs['Row Height'].default_value=H*scale; br.inputs['Mortar Size'].default_value=mo
            if kind=='tile': br.offset=0
            br.inputs['Color1'].default_value=c; br.inputs['Color2'].default_value=c2
            br.inputs['Mortar'].default_value=tuple(x*(.35 if kind!='brick' and kind!='tile' else .9) for x in c[:3])+(1,) if kind!='brick' else srgb('#b9afa0')
            ns=N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=5 if kind!='plank' else 3; ns.inputs['Detail'].default_value=8
            if kind=='plank':
                mp2=N.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value=(1,14,14); L.new(tc.outputs['Object'],mp2.inputs['Vector']); L.new(mp2.outputs['Vector'],ns.inputs['Vector'])
            else: L.new(tc.outputs['Object'],ns.inputs['Vector'])
            mx=N.new('ShaderNodeMixRGB'); mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.55
            cr=N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.3; cr.color_ramp.elements[0].color=(.45,.45,.45,1); cr.color_ramp.elements[1].position=.7
            L.new(ns.outputs['Fac'],cr.inputs[0]); L.new(br.outputs['Color'],mx.inputs[1]); L.new(cr.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],b.inputs['Base Color'])
            iv=N.new('ShaderNodeInvert'); L.new(br.outputs['Fac'],iv.inputs['Color']); L.new(iv.outputs[0],bp.inputs['Height'])
            m['map']=mp.name
        else:
            ns=N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value={'noise':6,'fabric':140,'wood':3,'stone':3}[kind]*scale; ns.inputs['Detail'].default_value=9
            if kind=='wood': mp.inputs['Scale'].default_value=(1.2,9,9)
            L.new(mp.outputs['Vector'],ns.inputs['Vector'])
            cr=N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.35; cr.color_ramp.elements[1].position=.68
            cr.color_ramp.elements[0].color=c2; cr.color_ramp.elements[1].color=c
            L.new(ns.outputs['Fac'],cr.inputs[0]); L.new(cr.outputs[0],b.inputs['Base Color']); L.new(ns.outputs['Fac'],bp.inputs['Height'])
    M[name]=m; return m
def rotmap(m,rx=0,ry=0,rz=0):
    n=m.node_tree.nodes[m['map']]; n.inputs['Rotation'].default_value=(rx,ry,rz); return m
def obj(name,bm,m,smooth=False):
    me=bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if m: me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth=True
    return o
class G:
    """local frame: place furniture with origin/rotation"""
    def __init__(s,x=0,y=0,z=0,r=0): s.m=Matrix.Translation((x,y,z)) @ Matrix.Rotation(math.radians(r),4,'Z')
    def box(s,x0,y0,z0,x1,y1,z1,m,bev=.008,seg=2,rot=None):
        bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
        sx,sy,sz=x1-x0,y1-y0,z1-z0
        for v in bm.verts: v.co=Vector((v.co.x*sx,v.co.y*sy,v.co.z*sz))
        bev=min(bev,abs(sx)*.45,abs(sy)*.45,abs(sz)*.45)
        if bev>0: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=seg,profile=.5,affect='EDGES')
        t=Matrix.Translation(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2))
        if rot: t=t @ Matrix.Rotation(math.radians(rot[1]),4,rot[0])
        bm.transform(s.m @ t); return obj('b',bm,m,bev>.02)
    def cyl(s,x,y,z0,z1,r,m,r2=None,seg=24,axis='Z'):
        bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=z1-z0)
        t=Matrix.Translation((x,y,(z0+z1)/2))
        if axis!='Z': t=Matrix.Translation((x,y,z0)) @ Matrix.Rotation(math.pi/2,4,axis)
        bm.transform(s.m @ t); o=obj('c',bm,m)
        for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
        return o
    def ball(s,x,y,z,r,m,sc=(1,1,1)):
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=r)
        bm.transform(s.m @ Matrix.Translation((x,y,z)) @ Matrix.Diagonal((*sc,1))); return obj('s',bm,m,True)
    def poly(s,pts,m,th=0):
        bm=bmesh.new(); vs=[bm.verts.new(p) for p in pts]; f=bm.faces.new(vs)
        if th:
            r=bmesh.ops.extrude_face_region(bm,geom=[f]); n=f.normal if f.normal.length else Vector((0,0,1)); f.normal_update(); n=f.normal
            for v in [g for g in r['geom'] if isinstance(g,bmesh.types.BMVert)]: v.co+=n*th
            bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        bm.transform(s.m); return obj('p',bm,m)
    def light(s,x,y,z,w,col='#ffd9a8',size=.6,kind='AREA',rot=None,sy=None):
        l=bpy.data.lights.new('l',kind); l.energy=w; l.color=srgb(col)[:3]
        if kind=='AREA':
            l.size=size
            if sy: l.shape='RECTANGLE'; l.size_y=sy
        else: l.shadow_soft_size=size
        o=bpy.data.objects.new('l',l); bpy.context.scene.collection.objects.link(o)
        o.matrix_world=s.m @ Matrix.Translation((x,y,z)) @ (Matrix.Rotation(math.radians(rot[1]),4,rot[0]) if rot else Matrix()); o.visible_camera=False; return o
W=G()
# ---------- palette ----------
def palette():
    mat('paint','#efe7d8',.85); mat('ceil','#f4efe6',.9); mat('white','#f3efe6',.45); mat('render','#e9e2d2',.9,kind='noise',col2='#dcd3c0',bump=.25)
    mat('floor','#a9794c',.45,kind='plank',col2='#8d6038'); mat('floor2','#b98f63',.5,kind='plank',col2='#a27a50')
    mat('oak','#b58453',.45,kind='wood',col2='#94673c'); mat('walnut','#6b4629',.4,kind='wood',col2='#4c2f1b'); mat('pine','#d0a56e',.5,kind='wood',col2='#b98a52')
    mat('brick','#a4553c',.85,kind='brick',col2='#8c4431'); mat('slate','#6d767f',.6,kind='slate',col2='#545c65',bump=.5); mat('stone','#8f8a80',.9,kind='stone',col2='#64605a',bump=.6)
    mat('tilew','#e8ece9',.2,kind='tile',col2='#dfe5e2'); mat('tilet','#7fa29b',.2,kind='tile',col2='#6f948d'); mat('tileo','#c98a6b',.25,kind='tile',col2='#bd7c5d'); mat('tilef','#c9bda9',.5,kind='tile',scale=1.6,col2='#bfb29c')
    mat('linen','#e9dfcd',.95,kind='fabric',col2='#ddd1bb'); mat('sheet','#f6f1e7',.95); mat('terra','#b85c3e',.9,kind='fabric',col2='#a34e33'); mat('ochre','#d2a04a',.9,kind='fabric',col2='#bd8c3a')
    mat('teal','#2f6b6b',.9,kind='fabric',col2='#265959'); mat('sage','#8fae9c',.9,kind='fabric',col2='#7f9f8c'); mat('brownf','#8a6a4d',.95,kind='fabric',col2='#775a40'); mat('floral','#c9b9a0',.95,kind='noise',scale=6,col2='#9b7f6a')
    mat('pteal','#c3d3cb',.85); mat('pterra','#f0dccb',.85); mat('steel','#b8bcc0',.25,.9); mat('black','#1c1d1f',.4); mat('brass','#c79a4e',.3,1); mat('glass','#dfeaf0',.03,trans=1)
    mat('ctop','#ded7ca',.25); mat('cream','#e6d9bd',.5); mat('kteal','#3f7472',.45); mat('kterra','#b9785a',.5); mat('dgreen','#24483a',.35,coat=.4); mat('dterra','#b4583a',.35,coat=.3); mat('dteal','#22696b',.35,coat=.3)
    mat('leaf','#4c6b34',.6); mat('pot','#a65e3f',.8); mat('card','#b98d5c',.9); mat('tape','#dcc79a',.5); mat('shade','#ffe2b0',.8,emit=2.2); mat('bulb','#ffd9a0',.5,emit=14)
    mat('fire','#ff8a3a',.5,emit=9); mat('water','#dfe7ea',.1); mat('rib_o','#d8653f',.6,emit=.25); mat('rib_t','#1f8f8f',.6,emit=.25); mat('rib_s','#fff1d6',.6,emit=.35); mat('frost','#ffe9c4',.6,emit=.7); mat('cut','#f8f4ec',.8)
    mat('gravel','#b7aa95',.95,kind='noise',scale=9,col2='#8e8371',bump=.8); mat('soil','#3f4a28',.95,kind='noise',col2='#2f3a1e')
    for i,c in enumerate(['#7b2f2a','#2c4a5e','#c9a14c','#3b5a45','#d9cdb8','#8a5a7a','#45403a']): mat(f'bk{i}',c,.7)
# ---------- furniture (origin = front-left on floor unless noted; front faces -y) ----------
def bed(g,w=1.5,l=2.0,cover='terra',throw='ochre',frame='oak',head=True):
    f=M[frame]
    g.box(0,0,.12,w,l,.34,f,.02); 
    for x in(.05,w-.13):
        for y in(.05,l-.13): g.box(x,y,0,x+.08,y+.08,.14,f)
    if head: g.box(-.04,l-.02,0,w+.04,l+.06,1.05,f,.03)
    g.box(.03,.03,.34,w-.03,l-.04,.56,M['sheet'],.06,4)
    g.box(-.03,-.03,.42,w+.03,l-.62,.63,M[cover],.07,5)
    g.box(-.035,l-.80,.55,w+.035,l-.58,.665,M['sheet'],.04,4)
    g.box(-.045,.12,.44,w+.045,.62,.65,M[throw],.06,4)
    n=2 if w>1.2 else 1; pw=(w-.2)/n
    for i in range(n):
        g.box(.1+i*pw,l-.55,.56,.06+(i+1)*pw,l-.12,.78,M['sheet'],.085,5,('X',14)); 
    g.box(w/2-.22,l-.68,.60,w/2+.22,l-.42,.84,M[throw],.07,5,('X',30))
def sofa(g,w=1.9,m='linen',c1='terra',c2='ochre'):
    f=M[m]; g.box(0,.0,.10,w,.88,.40,f,.05,4); g.box(0,.66,.2,w,.90,.84,f,.09,5)
    for x in(0,w-.2): g.box(x-.006,-.008,.094,x+.206,.888,.62,f,.08,5)
    n=2; cw=(w-.44)/n
    for i in range(n): g.box(.22+i*cw,.0,.38,.22+(i+1)*cw-.01,.7,.53,f,.055,4); g.box(.23+i*cw,.5,.5,.2+(i+1)*cw,.72,.88,f,.08,5,('X',-10))
    g.box(.24,.32,.52,.66,.52,.9,M[c1],.08,5,('X',-20)); g.box(w-.68,.32,.52,w-.26,.52,.9,M[c2],.08,5,('X',-20))
    for x in(.1,w-.15):
        for y in(.08,.75): g.cyl(x,y,0,.12,.025,M['walnut'])
def armchair(g,m='terra',cush='linen'):
    f=M[m]; g.box(0,0,.14,.82,.8,.4,f,.06,4); g.box(.02,.6,.2,.8,.84,.98,f,.11,6)
    for x in(0,.66): g.box(x-.006,-.008,.134,x+.166,.788,.62,f,.075,5)
    g.box(.16,-.02,.36,.66,.62,.52,f,.06,4); g.box(.2,.36,.5,.62,.56,.86,M[cush],.08,5,('X',-18))
    for x in(.08,.74):
        for y in(.08,.72): g.cyl(x,y,0,.15,.022,M['walnut'])
def chair(g,m='oak',seat='linen'):
    f=M[m]
    for x in(.03,.39):
        g.box(x,.02,0,x+.035,.055,.45,f); g.box(x,.38,0,x+.035,.415,.92,f)
    g.box(.01,.0,.43,.445,.43,.475,f,.012); g.box(.03,.02,.47,.425,.4,.505,M[seat],.02,3)
    for z in(.62,.74,.86): g.box(.05,.385,z,.41,.405,z+.055,f)
def table(g,w=1.5,d=.85,m='oak',h=.75):
    f=M[m]; g.box(0,0,h-.045,w,d,h,f,.012); g.box(.07,.07,h-.13,w-.07,d-.07,h-.04,f)
    for x in(.06,w-.12):
        for y in(.06,d-.12): g.box(x,y,0,x+.06,y+.06,h-.04,f)
def bowl(g,x,y,z,m='bk1',fruit=True):
    g.cyl(x,y,z,z+.08,.07,M[m],.14)
    if fruit:
        for i in range(5): g.ball(x+.05*math.cos(i*1.3),y+.05*math.sin(i*1.3),z+.10,.035,M[['ochre','terra','leaf'][i%3]])
def kitchen(g,w,front='cream',splash='tilew',uppers=True,hood=True,h=2.4,fridge=True,top='ctop'):
    """run along back wall: x 0..w, wall at y=0, projects to -y"""
    f=M[front]; x0=0
    if fridge: g.box(.0,-.64,.05,.62,0,1.9,f,.012); g.box(.02,-.66,.08,.6,-.64,1.1,f,.01); g.box(.02,-.66,1.12,.6,-.64,1.88,f,.01); g.box(.55,-.69,.75,.57,-.66,1.05,M['brass']); g.box(.55,-.69,1.18,.57,-.66,1.45,M['brass']); x0=.64
    g.box(x0,-.56,0,w,0,.1,M['black']); g.box(x0,-.60,.1,w,0,.87,f,.004); g.box(x0-.01,-.64,.87,w+.01,0,.91,M[top],.008)
    n=max(1,round((w-x0)/.55)); u=(w-x0)/n; ov=n//2
    for i in range(n):
        a=x0+i*u
        if i==ov: g.box(a+.015,-.625,.12,a+u-.015,-.6,.85,M['black'],.008); g.box(a+.06,-.65,.72,a+u-.06,-.63,.74,M['steel']); g.box(a+.03,-.55,.91,a+u-.03,-.08,.918,M['black']); 
        else: g.box(a+.012,-.622,.12,a+u-.012,-.6,.68,f,.008); g.box(a+.012,-.622,.70,a+u-.012,-.6,.85,f,.008); g.box(a+u/2-.07,-.645,.77,a+u/2+.07,-.63,.785,M['brass']); g.box(a+u-.06,-.645,.45,a+u-.045,-.63,.62,M['brass'])
    g.box(x0,-.012,.91,w,0,1.5,M[splash],0)
    a=x0+ov*u
    if hood: g.box(a+.05,-.46,1.62,a+u-.05,0,1.70,M['steel']); g.box(a+u/2-.12,-.26,1.70,a+u/2+.12,0,h-.02,M['steel'])
    g.cyl(a+u*.3,-.25,.92,1.05,.09,M['terra' if front!='kteal' else 'steel'])
    if uppers:
        for lo,hi in((x0,a-.02),(a+u+.02,w)):
            if hi-lo>.3:
                g.box(lo,-.26,1.5,hi,0,1.535,M['oak']); g.box(lo,-.26,1.86,hi,0,1.895,M['oak'])
                r=random.Random(int(lo*97))
                x=lo+.08
                while x<hi-.08:
                    k=r.random(); hh=.1+.12*r.random(); g.cyl(x,-.13,1.535,1.535+hh,.045,M[r.choice(['sheet','bk1','ochre','sage','terra'])]); g.cyl(x+.03,-.13,1.895,1.895+.08+.1*k,.05,M[r.choice(['sheet','glass','bk3','ctop'])]); x+=.14
    sx=w-.42
    g.box(sx-.2,-.5,.905,sx+.2,-.14,.915,M['steel']); g.cyl(sx,-.09,.91,1.2,.013,M['brass']); g.box(sx-.012,-.28,1.19,sx+.012,-.08,1.21,M['brass'])
def lamp_floor(g,h=1.5):
    g.cyl(0,0,0,.03,.14,M['brass']); g.cyl(0,0,.03,h,.012,M['brass']); g.cyl(0,0,h-.05,h+.22,.19,M['shade'],.13); g.light(0,0,h-.1,14,kind='POINT',size=.12)
def lamp_table(g,z,w=8):
    g.ball(0,0,z+.1,.075,M['ctop'],(1,1,1.3)); g.cyl(0,0,z+.17,z+.24,.01,M['brass']); g.cyl(0,0,z+.22,z+.4,.13,M['shade'],.085); g.light(0,0,z+.3,w,kind='POINT',size=.1)
def pendant(g,x,y,zc,drop=.6,col='black',w=22):
    g.cyl(x,y,zc-drop,zc,.006,M['black']); g.cyl(x,y,zc-drop-.16,zc-drop,.2,M[col],.05); g.ball(x,y,zc-drop-.13,.055,M['bulb']); g.light(x,y,zc-drop-.22,w,kind='POINT',size=.1)
def picture(g,x,z,w,h,m='bk3',m2='ochre',fr='walnut'):
    """on a wall at y=0 facing -y"""
    g.box(x,-.03,z,x+w,0,z+h,M[fr],.006); g.box(x+.03,-.036,z+.03,x+w-.03,-.028,z+h-.03,M['sheet'],0); g.box(x+.08,-.04,z+.08,x+w-.08,-.034,z+h*.45,M[m],0); g.box(x+.08,-.04,z+h*.45,x+w-.08,-.034,z+h-.08,M[m2],0)
def plant(g,h=.9,s=1,pot='pot',seed=1):
    r=random.Random(seed); g.cyl(0,0,0,.28*s,.12*s,M[pot],.16*s)
    bm=bmesh.new()
    for i in range(46):
        a=r.random()*6.28; el=.35+r.random()*1.1; L=h*(.45+.5*r.random()); w=.05*s+.03*r.random()
        d=Vector((math.cos(a)*math.cos(el),math.sin(a)*math.cos(el),math.sin(el))); sd=Vector((-math.sin(a),math.cos(a),0))
        p0=Vector((0,0,.26*s)); pts=[]
        for t in(0,.4,.75,1):
            p=p0+d*L*t+Vector((0,0,-.28*L*t*t)); ww=w*[.15,1,.8,.02][[0,.4,.75,1].index(t)]; pts.append((bm.verts.new(p-sd*ww),bm.verts.new(p+sd*ww)))
        for a1,b1 in zip(pts,pts[1:]): bm.faces.new((a1[0],a1[1],b1[1],b1[0]))
    bm.transform(g.m); obj('pl',bm,M['leaf'],True)
def books(g,x0,x1,z,d=.2,seed=0,hmax=.27):
    r=random.Random(seed); x=x0
    while x<x1-.02:
        t=.02+.03*r.random(); h=hmax*(.65+.35*r.random()); g.box(x,-d+.02,z,x+t,-.02,z+h,M[f'bk{r.randrange(7)}'],.003,1); x+=t+.002
        if r.random()<.09: x+=.1
def bookcase(g,w=.9,h=1.9,m='oak',seed=0):
    f=M[m]; g.box(0,-.28,0,.03,0,h,f); g.box(w-.03,-.28,0,w,0,h,f); g.box(0,-.02,0,w,0,h,f)
    n=5
    for i in range(n+1):
        z=i*(h-.03)/n; g.box(0,-.28,z,w,0,z+.03,f)
        if i<n: books(g,.05,w-.06 if i%2 else w*.6,z+.03,.24,seed+i,(h/n)*.8)
def wardrobe(g,w=1.1,h=2.0,m='white'):
    f=M[m]; g.box(0,-.58,.06,w,0,h,f,.01); g.box(-.02,-.6,h,w+.02,0,h+.05,f,.01)
    for i in(0,1): g.box(.02+i*w/2,-.605,.12,w/2-.01+i*w/2,-.58,h-.03,f,.008); g.box(w/2+(-.06 if i==0 else .045),-.63,.95,w/2+(-.045 if i==0 else .06),-.6,1.2,M['brass'])
def bedside(g,m='oak',lamp=True,w=7):
    g.box(0,-.38,.12,.44,0,.5,M[m],.01); g.box(.02,-.395,.3,.42,-.38,.48,M[m],.006); g.ball(.22,-.4,.39,.014,M['brass'])
    for x in(.02,.39):
        for y in(-.36,-.05): g.box(x,y,0,x+.03,y+.03,.12,M[m])
    if lamp: 
        gg=G(); gg.m=g.m @ Matrix.Translation((.22,-.18,0)); lamp_table(gg,.5,w)
def curtain(g,x,z0,z1,w,m='linen'):
    bm=bmesh.new(); n=60; a=[]
    for i in range(n+1):
        t=i/n; y=-.07+.032*math.sin(t*w*34); a.append((bm.verts.new((x+t*w,y,z0)),bm.verts.new((x+t*w,y*.9,z1))))
    for p,q in zip(a,a[1:]): bm.faces.new((p[0],q[0],q[1],p[1]))
    bm.transform(g.m); o=obj('cu',bm,M[m],True); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.008
def rug(g,w,d,m='terra',b='linen'):
    g.box(0,0,.001,w,d,.014,M[b],.004); g.box(.08,.08,.004,w-.08,d-.08,.018,M[m],.004)
    for i in range(3): yy=.2+(d-.4)*i/2; g.box(.14,yy-.015,.006,w-.14,yy+.015,.0195,M[b],0)
def boxes(g,seed=3):
    r=random.Random(seed)
    for x,y,z,w,d,h in((0,0,0,.6,.45,.42),(.05,.02,.42,.5,.4,.34),(.68,.1,0,.5,.42,.36),(.7,.12,.36,.42,.36,.3),(.1,.03,.76,.36,.32,.24),(-.05,-.55,0,.5,.4,.3)):
        gg=G(); gg.m=g.m @ Matrix.Translation((x,y,z)) @ Matrix.Rotation(r.uniform(-.1,.1),4,'Z'); gg.box(0,0,0,w,d,h,M['card'],.006); gg.box(w/2-.03,-.003,h*.6,w/2+.03,d+.003,h+.003,M['tape'],0)
def wc(g):
    g.box(0,-.2,.0,.42,0,.86,M['white'],.03,3); g.box(.04,-.66,.0,.38,-.18,.36,M['white'],.1,5); g.box(.02,-.68,.36,.40,-.18,.42,M['white'],.05,4)
def basin(g,w=.55,m='oak'):
    g.box(0,-.44,.3,w,0,.78,M[m],.01); g.box(-.02,-.47,.78,w+.02,0,.9,M['white'],.03,3); g.cyl(w/2,-.09,.9,1.05,.013,M['brass']); g.box(w/2-.01,-.2,1.04,w/2+.01,-.08,1.055,M['brass'])
    g.box(.02,-.025,1.2,w-.02,0,1.95,M['brass'],.008); g.box(.04,-.03,1.22,w-.04,-.02,1.93,M['steel'],0)
def fireplace(g,w=1.35):
    g.box(0,-.36,0,w,0,1.12,M['cream'],.01); g.box(-.06,-.42,1.12,w+.06,0,1.18,M['white'],.01); g.box(.3,-.37,0,w-.3,-.05,.78,M['black'],0); g.box(.0,-.62,0,w,-.36,.03,M['stone'])
    g.box(.45,-.40,.10,w-.45,-.36,.22,M['walnut']); 
    for i in range(4): g.ball(.5+i*.12,-.4,.28,.055,M['fire'],(1,.6,1.8))
    g.light(w/2,-.6,.35,10,'#ff9a4a',.15,'POINT')
def door(g,m,w=.84,h=2.05,ang=0,glaz=False,frame='white',hinge='L'):
    """opening from x=0..w at y=0; hinge L or R; ang = inward swing"""
    f=M[frame]; g.box(-.07,-.05,0,0,.09,h+.07,f,.006); g.box(w,-.05,0,w+.07,.09,h+.07,f,.006); g.box(.001,-.049,h+.001,w-.001,.089,h+.069,f,.006)
    gg=G(); 
    if hinge=='L': gg.m=g.m @ Matrix.Rotation(math.radians(ang),4,'Z')
    else: gg.m=g.m @ Matrix.Translation((w,0,0)) @ Matrix.Rotation(math.radians(-ang),4,'Z') @ Matrix.Translation((-w,0,0))
    d=M[m]
    gg.box(.01,0,.01,w-.01,.045,h-.01,d,.006)
    for x0,x1 in((.11,w/2-.04),(w/2+.04,w-.11)):
        gg.box(x0,-.008,.18,x1,.053,.82,d,.012); gg.box(x0,-.008,.98,x1,.053,h-.14,M['frost'] if glaz else d,.012)
    gg.ball(w-.07 if hinge=='L' else .07,-.045,1.0,.03,M['brass'])
def ribbon(pts,m,w=.16,z=.02):
    """flat arrow-ended route marker through points"""
    bm=bmesh.new(); P=[Vector(p) for p in pts]; L=[]
    for i,p in enumerate(P):
        d=((P[min(i+1,len(P)-1)]-P[max(i-1,0)])); d2=Vector((d.x,d.y,0)); 
        d2=d2.normalized() if d2.length>1e-6 else Vector((0,1,0)); n=Vector((-d2.y,d2.x,0))
        k=1
        if 0<i<len(P)-1:
            a=(P[i]-P[i-1]); a.z=0; b=(P[i+1]-P[i]); b.z=0
            if a.length>1e-6 and b.length>1e-6: k=1/max(.5,math.cos(a.angle(b)/2))
        L.append((bm.verts.new(p+n*w/2*k+Vector((0,0,z))),bm.verts.new(p-n*w/2*k+Vector((0,0,z)))))
    for a,b in zip(L,L[1:]): bm.faces.new((a[0],a[1],b[1],b[0]))
    e=P[-1]; d=(P[-1]-P[-2]); d.normalize(); n=Vector((-d.y,d.x,0)).normalized(); zz=Vector((0,0,z+.002))
    bm.faces.new([bm.verts.new(q) for q in(e+n*w*1.15+zz,e-n*w*1.15+zz,e+d*w*1.5+zz)])
    o=obj('rib',bm,M[m]); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.012; s.offset=0
# ---------- planting ----------
def inst(me,mw):
    o=bpy.data.objects.new('i',me); bpy.context.scene.collection.objects.link(o); o.matrix_world=mw; return o
def leafball(name,cols,n=2600,seed=0,leaf=.07):
    r=random.Random(seed); bm=bmesh.new()
    me=bpy.data.meshes.new(name)
    for i in range(n):
        v=Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(0,1))).normalized()*(.62+.42*r.random()**.6)
        a=Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(0,1))).normalized(); b=a.cross(Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(0,1)))).normalized(); s=leaf*(.6+.8*r.random())
        f=bm.faces.new([bm.verts.new(v+a*s),bm.verts.new(v+b*s*.55),bm.verts.new(v-a*s),bm.verts.new(v-b*s*.55)]); f.material_index=r.randrange(len(cols))
    bm.to_mesh(me); bm.free()
    for i,c in enumerate(cols): me.materials.append(mat(f'{name}{i}',c,.55))
    return me
def grasspatch(cols,n=5200,seed=0,h=.07):
    r=random.Random(seed); bm=bmesh.new(); me=bpy.data.meshes.new('grass')
    for i in range(n):
        x,y=r.random(),r.random(); a=r.random()*6.28; w=.006; hh=h*(.5+.8*r.random()); dx,dy=math.cos(a),math.sin(a); lx,ly=r.gauss(0,.022),r.gauss(0,.022)
        f=bm.faces.new([bm.verts.new((x-dx*w,y-dy*w,0)),bm.verts.new((x+dx*w,y+dy*w,0)),bm.verts.new((x+lx,y+ly,hh))]); f.material_index=r.randrange(len(cols))
    bm.to_mesh(me); bm.free()
    for i,c in enumerate(cols): me.materials.append(mat(f'gr{i}',c,.6))
    return me
def lawn(x0,x1,y0,y1,skip=lambda x,y:False,cols=('#5f8136','#4f702c','#6f9140'),h=.07,seed=0):
    ps=[grasspatch(cols,seed=k,h=h) for k in range(3)]; r=random.Random(seed)
    for i in range(math.floor(x0),math.ceil(x1)):
        for j in range(math.floor(y0),math.ceil(y1)):
            if skip(i+.5,j+.5): continue
            inst(r.choice(ps),Matrix.Translation((i+.5,j+.5,0)) @ Matrix.Rotation(r.randrange(4)*math.pi/2,4,'Z') @ Matrix.Translation((-.5,-.5,0)))
def hedge(me,x0,y0,x1,y1,h=1.2,w=.45,seed=0,step=.5):
    r=random.Random(seed); d=Vector((x1-x0,y1-y0,0)); n=max(1,int(d.length/step))
    for i in range(n+1):
        p=Vector((x0,y0,0))+d*i/n
        z=w*.7
        while z<h:
            inst(me,Matrix.Translation(p+Vector((r.uniform(-.06,.06),r.uniform(-.06,.06),z))) @ Matrix.Rotation(r.random()*6,4,'Z') @ Matrix.Scale(w*r.uniform(.9,1.15),4)); z+=w*.9
def tree(me,x,y,h=6,s=1,seed=0,n=26,trunk='#5a4635'):
    r=random.Random(seed); g=G(x,y); g.cyl(0,0,0,h*.6,.16*s,mat('trunk',trunk,.9,kind='noise',col2='#3d2f24'),.08*s)
    for i in range(n):
        a=r.random()*6.28; k=r.random()**.5; z=h*(.45+.5*r.random()); rad=1.55*s*k*(1.15-abs(z/h-.68)*1.5)
        inst(me,Matrix.Translation((x+math.cos(a)*rad,y+math.sin(a)*rad,z)) @ Matrix.Rotation(r.random()*6,4,'Z') @ Matrix.Scale(s*r.uniform(.55,.95),4))
def stonewall(x0,y0,x1,y1,h=1.0,th=.45,seed=0):
    r=random.Random(seed); d=Vector((x1-x0,y1-y0,0)); L=d.length; ang=math.degrees(math.atan2(d.y,d.x)); g=G(x0,y0,0,ang); z=0
    for i in range(3): mat(f'st{i}',['#99948a','#7f7a71','#aaa396'][i],.95,kind='noise',scale=1.5,col2='#68635b',bump=.6)
    while z<h:
        hh=.13+.1*r.random(); x=0
        while x<L:
            w=.18+.32*r.random(); g.box(x,-th/2+r.uniform(-.03,.03),z,min(L,x+w-.012),th/2+r.uniform(-.03,.03),z+hh-.01,M[f'st{r.randrange(3)}'],.03,2); x+=w
        z+=hh
# ---------- render ----------
def camera(loc,look,lens,res,shift=(0,0),ortho=None):
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); bpy.context.scene.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); c.lens=lens; c.shift_x,c.shift_y=shift; c.sensor_width=36; c.clip_end=500
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    s=bpy.context.scene; s.camera=o; s.render.resolution_x,s.render.resolution_y=res; return o
def world_grad(stops,strength=1):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; N=w.node_tree.nodes; L=w.node_tree.links
    bg=next(n for n in N if n.type=='BACKGROUND'); tc=N.new('ShaderNodeTexCoord'); sp=N.new('ShaderNodeSeparateXYZ'); cr=N.new('ShaderNodeValToRGB')
    L.new(tc.outputs['Generated'],sp.inputs[0]); L.new(sp.outputs['Z'],cr.inputs[0]); L.new(cr.outputs[0],bg.inputs['Color']); bg.inputs['Strength'].default_value=strength
    e=cr.color_ramp.elements; e[0].position=stops[0][0]; e[0].color=srgb(stops[0][1]); e[1].position=stops[-1][0]; e[1].color=srgb(stops[-1][1])
    for p,c in stops[1:-1]: x=e.new(p); x.color=srgb(c)
def sun(rot,strength,col,ang=3):
    l=bpy.data.lights.new('sun','SUN'); l.energy=strength; l.color=srgb(col)[:3]; l.angle=math.radians(ang); o=bpy.data.objects.new('sun',l); bpy.context.scene.collection.objects.link(o); o.rotation_euler=[math.radians(a) for a in rot]
def render(path,spp=64,pct=100,exposure=0,look=None,border=None):
    s=bpy.context.scene;
    if border: s.render.use_border=True; s.render.use_crop_to_border=True; s.render.border_min_x,s.render.border_min_y,s.render.border_max_x,s.render.border_max_y=border
    s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'
    c.max_bounces=7; c.diffuse_bounces=4; c.glossy_bounces=3; c.transmission_bounces=4; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4
    s.render.resolution_percentage=pct; s.view_settings.view_transform='AgX'; s.view_settings.exposure=exposure
    if look: s.view_settings.look=look
    s.render.image_settings.file_format='PNG'; s.render.filepath=path; bpy.ops.render.render(write_still=True)
