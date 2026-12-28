"""Downsize Without Moving: web files from the finished renders, plus their provenance rows. Usage: images.py <render-dir> [--register]"""
import os,sys,json,hashlib
from PIL import Image
import PIL
S=sys.argv[1].rstrip('/')+'/'; R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))+'/' if 'atlas-tools' in __file__ else '/home/claude/colin-macaulay-dcu/plotnua/'
A='assets/discovery-downsize/'; O=R+A; rows=[]; der=[]
sha=lambda p:hashlib.sha256(open(p,'rb').read()).hexdigest()
def enc(im,name,q):
    if name.endswith('.jpg'): im.save(O+name,quality=q,optimize=True,progressive=True)
    else: im.save(O+name,'WEBP',quality=q,method=6)
def source(png,name,what,cap,surf):
    im=Image.open(S+png).convert('RGB'); enc(im,name,90)
    rows.append(dict(asset=A+name,sha256=sha(O+name),bytes=os.path.getsize(O+name),pixels=list(im.size),**{'class':'AI_ILLUSTRATION'},what=what,decision_ref='PENDING: a named human review and decision reference are required before release',depicts_named_product=False,depicts_named_organisation=False,
      generated=dict(tool='3D scene written by Claude (Anthropic), rendered with Blender Cycles (bpy 5.3.1, OpenImageDenoise)',date='2026-12-28',scene='atlas-tools/downsize-scene/'),
      prompt='Founder brief, 28 Dec 2026: "Place a substantial, legible Before/Possible hero above the layout routes, matching the same Irish home and viewpoint in both states. The visual should make the owner\u2019s space, rental space and route from the shared entrance to each home immediately intelligible." The complete scene code is in atlas-tools/downsize-scene/.',
      reference_inputs=[],original=dict(filename=png,sha256=sha(S+png),pixels=list(im.size)),derivative=dict(process='Full frame, encoded as WebP quality 90.',sha256=sha(O+name)),visible_caption=cap,permitted_surfaces=surf,
      human_review=dict(status='PENDING',note='New render. Not yet reviewed; not cleared for publication.')))
    return Image.open(O+name).convert('RGB'),name
def deriv(src,name,w,ratio=None,box=None,desc=''):
    im,sn=src; c=im.crop(box) if box else im; h=round(w/(ratio or c.size[0]/c.size[1])); a=c.resize((w,h),Image.LANCZOS); q=86 if name.endswith('.jpg') else 82; enc(a,name,q)
    op=(f'Crop {box}, then Lanczos resize to {w} x {h}' if box else f'Lanczos resize to {w} x {h}, whole image')
    der.append(dict(asset=A+name,sha256=sha(O+name),bytes=os.path.getsize(O+name),pixels=[w,h],derived_from=dict(asset=A+sn,sha256=sha(O+sn)),method='crop' if box else 'optimise',edit=dict(description=f'Downsize Without Moving web copy (Governance 2.0, Rule 3): {op}. {desc}'.strip(),operation=op,verified_by='atlas-tools/downsize-scene/images.py'),encoder=f'Pillow {PIL.__version__}, quality {q}',made='2026-12-28'))
H='AI-generated illustration of an imagined house. It isn\u2019t a real property or a finished design.'
for k,t in(('possible','the same farmhouse divided into two homes'),('before','an Irish farmhouse as one family home')):
    s=source(f'F-{k}-wide.png',f'hero-{k}-2048.webp',f'Hero, {k}: front cutaway of {t}',H,['discovery','library-card','homepage'] if k=='possible' else ['discovery'])
    for w in(1024,1536): deriv(s,f'hero-{k}-{w}.webp',w)
    deriv(s,f'hero-{k}-1024.jpg',1024)
    if k=='possible':
        deriv(s,'og-1200x630.jpg',1200,1200/630,(20,60,2048,1125),'Social card.')
        for w in(480,960): deriv(s,f'card-{w}.webp',w,4/3,(537,52,1993,1144),'Library and homepage card.')
    q=source(f'F-{k}-sq.png',f'hero-{k}-sq-1200.webp',f'Hero for phones, {k}: {t}, square framing',H,['discovery']); deriv(q,f'hero-{k}-sq-800.webp',800)
l=source('F-lobby.png','entrance-1600.webp','Shared lobby with one door to each home','AI-generated illustration. Doors, walls and stairs in a real house need a fire-safety design.',['discovery'])
for w in(800,1200): deriv(l,f'entrance-{w}.webp',w)
for k,t in(('updown','owner downstairs, rental upstairs'),('side','bungalow divided side by side'),('wing','attached wing let as a separate home')):
    i=source(f'F-{k}.png',f'route-{k}-1400.webp',f'Layout with the roof removed: {t}','AI-generated illustration. The roof is removed to show the layout.',['discovery'])
    for w in(640,960): deriv(i,f'route-{k}-{w}.webp',w)
if '--register' in sys.argv:
    p=R+'image-provenance-records.json'; raw=open(p,encoding='utf-8').read(); d=json.loads(raw)
    mine=lambda x:x['asset'].startswith(A) and 'split-house' not in x['asset']
    d['records']=[x for x in d['records'] if not mine(x)]+rows; d['derivatives']=[x for x in d['derivatives'] if not mine(x)]+der
    open(p,'w',encoding='utf-8').write(json.dumps(d,indent=2,ensure_ascii=False)+('\n' if raw.endswith('\n') else ''))
print(len(rows),'sources',len(der),'copies')
