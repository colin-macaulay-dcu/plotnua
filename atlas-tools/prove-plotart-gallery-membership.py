#!/usr/bin/env python3
"""PROOF · gallery membership is authoritative on the public Contemporary gallery (founder approval 29 Nov 2026).
Runs the content publisher's membership step against simulated Studio answers (verified, unavailable, implausible) and the
launch guard; restores every page it touches. Read-only on the repository when it finishes.
Each run mirrors the publisher's curation_sync for the Contemporary page: regrid, then the artist/artwork navigation refresh
(each artist's active gallery link follows the recorded membership, 1 Dec 2026), the homepage panels and the opportunity
lists. The Spaces and Being members in the simulated Studio answer are those published on the live Spaces and Being pages
(both open since 2-4 Dec 2026), plus the case's own additions. U1/U2 start from a page with no verified membership record
yet, set up explicitly (the published page now carries one).
    python3 atlas-tools/prove-plotart-gallery-membership.py"""
import sys, os, json, importlib.util, subprocess, copy
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, ROOT+'/atlas-tools'); sys.argv=['x','--studio','http://127.0.0.1:9','--token','t','--simulate']
spec=importlib.util.spec_from_file_location("pub", ROOT+"/atlas-tools/plotart-gallery-publish.py"); pub=importlib.util.module_from_spec(spec); spec.loader.exec_module(pub)
import plotart_featured as F
page=ROOT+'/plotart/gallery/index.html'; orig=open(page).read(); cur=F.arrangement_in(orig)
import glob
# every page the publisher's steps may rewrite: the gallery page, the homepage, the opportunity lists and every artist and artwork page
KEEP={p_: open(p_, encoding='utf-8').read() for p_ in [page, ROOT+'/plotart/index.html']+[os.path.join(ROOT,'plotart',q) for q in pub.OPP.PAGES if os.path.exists(os.path.join(ROOT,'plotart',q))]
      +sorted(glob.glob(ROOT+'/plotart/artists/*/*.html'))}
import re
page_members=lambda g: [x for x in re.search(r"<!-- pa-members:([a-z0-9,-]*) -->", open(ROOT+'/plotart/%s/index.html'%g, encoding='utf-8').read()).group(1).split(",") if x]
SPACES0, BEING0 = page_members("spaces"), page_members("being")   # as published (Spaces 11, Being 9 on 4 Dec 2026)
# the page as it was before any verified membership was recorded (U1/U2): the same arrangement, no pa-members/pa-outside record
UNREC=re.sub(r"<!-- pa-outside:[a-z0-9,-]* -->", "", re.sub(r"<!-- pa-members:[a-z0-9,-]* -->", "", orig))
assert F.arrangement_in(UNREC)["members"] is None and UNREC!=orig
ART=open(ROOT+'/plotart/artists/martina-furlong/index.html').read(); SM=open(ROOT+'/sitemap.xml').read(); AW=open(ROOT+'/plotart/artworks/index.html').read()
slugs=sorted(p["artist"]["slug"] for p in pub.published() if p.get("publication",{}).get("state")=="approved")
CUR={"installed":True,"galleries":[{"gallery":"contemporary","status":"open","opening":[{"position":i+1,"artist":o["artist"],"work":o["work"]} for i,o in enumerate(cur["opening"])],"rest":[r for r in cur["rest"] if r["artist"]!="martina-furlong"],"held":cur["held"]}]}
def studio(c, s=[], b=[], raise_=False, installed=True):
    def _get(path):
        if path=="/api/pipeline/gallery-curation": return CUR
        if path=="/api/pipeline/galleries":
            if raise_: raise OSError("Studio unavailable")
            if c is None: return None
            return {"installed":installed,"galleries":[{"gallery":"contemporary","artists":c},{"gallery":"spaces","artists":sorted(set(SPACES0)|set(s))},{"gallery":"being","artists":sorted(set(BEING0)|set(b))}]}
    return _get
LAST=[""]
def guard():
    r=subprocess.run([sys.executable,ROOT+'/atlas-tools/prove-plotart-launch.py',ROOT,'--switches',ROOT+'/atlas-tools/release/plotart-launch-switches.json','--manifest',ROOT+'/atlas-tools/release/plotart-launch-manifest.json'],capture_output=True,text=True)
    LAST[0]=r.stdout+r.stderr
    return "PLOTART LAUNCH · OK" in r.stdout
def run(g):
    pub._get=g; pub.ARRANGEMENT=pub.arrangement()
    # the publisher's curation_sync order for the Contemporary page (Spaces and Being pages are not re-gridded here)
    try: pub.regrid(); pub.refresh_artist_navigation(); pub.home_from_opening(); pub.OPP.refresh(ROOT, pub.published()); return "ok", open(page).read()
    except pub.MembershipUnverified as e: return "stopped: "+str(e), open(page).read()
shown=lambda d: [x for x in slugs if ('../artists/%s/'%x) in d.split("pa-vg-collection:begin")[1].split("pa-vg-collection:end")[0] or ('data-pa-opening="%s:'%x) in d]
res=[]
try:
    nonm=[x for x in slugs if x!="martina-furlong"]
    open(page,'w').write(UNREC)
    o,d=run(studio(None)); res.append(("U1 no Studio answer and no verified record yet (set up explicitly): publication STOPS, page unchanged", o.startswith("stopped") and d==UNREC))
    o,d=run(studio(None,raise_=True)); res.append(("U2 Studio unreachable (error) and no record: STOPS, page unchanged", o.startswith("stopped") and d==UNREC))
    open(page,'w').write(orig)
    o,d=run(studio(nonm,s=["martina-furlong"])); v1=d; res.append(("V1 verified: Martina (Spaces) not in Contemporary, everyone else exactly once, members and verified non-members recorded; guard passes", o=="ok" and "martina-furlong" not in shown(d) and len(shown(d))==len(nonm) and "<!-- pa-outside:martina-furlong -->" in d and guard()))
    o,d=run(studio(None,raise_=True)); res.append(("U3 Studio unavailable after a verified run: last verified membership kept exactly (not widened, nobody removed)", o=="ok" and d==v1))
    o,d=run(studio(nonm,installed=False)); res.append(("U4 Studio answering 'not installed' is treated as unavailable: last verified kept", o=="ok" and d==v1))
    o,d=run(studio([])); res.append(("U5 an implausible answer (no Contemporary members at all) STOPS; nobody removed", o.startswith("stopped") and d==v1))
    # a newly published artist while Studio is down: simulate by deleting from record
    open(page,'w').write(v1.replace("<!-- pa-outside:martina-furlong -->","<!-- pa-outside: -->"))
    o,d=run(studio(None,raise_=True)); res.append(("U6 an artist published since the last verified record while the Studio is unavailable: STOPS (membership unknown)", o.startswith("stopped") and "martina-furlong" in o))
    open(page,'w').write(v1)
    o,d=run(studio(slugs)); res.append(("V2 she becomes a Contemporary member: shown again, recorded as a member", o=="ok" and "martina-furlong" in shown(d) and guard()))
    o,d=run(studio([x for x in slugs if x!="paul-kerr"], b=["paul-kerr"])); res.append(("V3 an existing member removed in Studio (moved to Being): leaves Contemporary at the next verified run", o=="ok" and "paul-kerr" not in shown(d) and guard()))
    o,d=run(studio(slugs, s=["paul-kerr"], b=["paul-kerr"])); res.append(("V4 multiple galleries: a member of Contemporary, Spaces and Being appears once in Contemporary", o=="ok" and shown(d).count("paul-kerr")==1 and guard()))
    # planted faults start from the V1 state (page, artist navigation and lists as the publisher leaves them), which the guard passes
    o,d=run(studio(nonm,s=["martina-furlong"])); assert o=="ok" and d==v1 and guard(), LAST[0][-600:]
    # planted: unverified artist on page
    open(page,'w').write(v1.replace("<!-- pa-outside:martina-furlong -->","<!-- pa-outside: -->")); res.append(("G1 the guard refuses a page that leaves a published artist unverified", not guard() and "L11 every published artist must be recorded" in LAST[0]))
    open(page,'w').write(v1.replace("<!-- pa-members:","<!-- pa-members:martina-furlong,").replace("<!-- pa-outside:martina-furlong -->","<!-- pa-outside: -->")); res.append(("G2 the guard refuses a recorded member who is not shown", not guard() and "L11 the gallery must introduce every published Contemporary member exactly once" in LAST[0]))
    for p_,t_ in KEEP.items(): open(p_,'w',encoding='utf-8').write(t_)

    res.append(('C1 a non-member keeps her own gallery page, sitemap entry and artwork collection listings (enquiries and sales unaffected)', 'martina-furlong' in AW and '/plotart/artists/martina-furlong/' in SM and open(ROOT+'/plotart/artists/martina-furlong/index.html').read()==ART))
finally:
    for p_,t_ in KEEP.items(): open(p_,'w',encoding='utf-8').write(t_)
for n,ok in res: print(("  PASS  " if ok else "  FAIL  ")+n)
bad=len(res)-sum(ok for _,ok in res)
print("PLOTART GALLERY MEMBERSHIP (PUBLISHER) · %d checks, %d passed, %d failed" % (len(res), len(res)-bad, bad))
sys.exit(1 if bad else 0)
