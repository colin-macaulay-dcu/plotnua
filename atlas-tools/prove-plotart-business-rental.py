#!/usr/bin/env python3
"""Business rental publication checks and targeted guard mutation proof."""
import copy, hashlib, importlib.util, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT/"atlas-tools"))
import plotart_business_rental as B
import plotart_seo as SEO
checks=[]
def check(name,ok):
    checks.append(bool(ok));print(("PASS " if ok else "FAIL ")+name)
page=(ROOT/"plotart/art-for-hire/index.html").read_text()
outside=B.outside(page)
css_version=hashlib.sha256((ROOT/"plotart/art-for-hire/art-for-hire.css").read_bytes()).hexdigest()[:12]
check("stylesheet cache key matches the current CSS",'href="art-for-hire.css?v='+css_version+'"' in page)
check("one exact approved business section",page.count(B.BEGIN)==1 and page.count(B.END)==1)
check("hero actions: request a selection and how it works",'>Request a selection</a>' in page and 'href="#afh3-how">How it works' in page and 'id="afh3-how"' in page)
# Public pricing removed (founder decision, 1 Dec 2026, 21:24; Art for Hire SEO handover section 2.4). These replace the
# earlier assertions that the page showed the rate: the public page must now NOT state the customer rate, the artist /
# PlotArt split, the worked example or the price table, anywhere (the bounded business section included).
import plotart_opportunities as OPP
import re as _re
_vis=lambda h:_re.sub(r"\s+"," ",_re.sub(r"<[^>]+>"," ",_re.sub(r"<(script|style)\b.*?</\1>","",h,flags=_re.S)))
public=_vis(OPP.outside(page))
check("pricing absent from the public page: no percentage",not _re.search(r"\d\s?(?:<small>)?\s?(?:%|per\s?cent)",OPP.outside(page),_re.I) and "%" not in public)
check("pricing absent from the public page: no euro figure","€" not in public and "&euro;" not in page)
check("pricing absent from the public page: no split, worked example or price table",
      "to the artist and" not in public and "1% to PlotArt" not in public and "Monthly rental by artwork price" not in page
      and 'class="afx-table"' not in page and 'id="pricing"' not in page and "of the artwork’s price" not in public)
check("business rental card states the price is agreed for each placement","<dt>Price</dt><dd>Agreed for each placement</dd>" in page)
check("status: Art for Hire is open, by email (founder decision, 1 Dec 2026)",
      "Art for Hire is open to businesses across the island of Ireland. Each placement is agreed individually with the artist." in public
      and "To ask about Art for Hire, email PlotArt with details of your space." in public
      and "To ask about a work, email PlotArt with details of your space.</p>" in page and "data-hire-closed" in page)
check("status: no 'being prepared', 'not yet open', 'proposed model' or 'not yet in use' wording for the service",
      not _re.search(r"being prepared|enquiries (?:through this page )?are not yet open|proposed model|not yet in use|Not yet in place",public,_re.I))
check("rental terms agreed individually, with the artist's approval","Rental terms are agreed individually for each placement, with the artist’s approval." in public)
check("artist approval statement kept","Nothing on this page means that an artist has agreed to rental terms." in public)
check("approved title and meta description",
      "<title>Art for Hire: Art Rental for Businesses in Ireland | PlotArt</title>" in page
      and '<meta name="description" content="Art for Hire: business art rental in Ireland. Original works by PlotArt artists for offices, hotels and clinics, agreed individually with each artist.">' in page
      and '<meta property="og:title" content="Art for Hire: Art Rental for Businesses in Ireland | PlotArt">' in page)
check("approved intro line under the unchanged H1","Original art,<br>on hire.</h1>" in page and
      "Art rental for offices, hotels, clinics and workplaces across the island of Ireland, including Dublin and Belfast. Selected works by PlotArt artists can be considered for six-month business rental, agreed individually with the artist. Every work remains for sale." in public)
_faq=_re.findall(r"<details><summary>([^<]+)</summary><div><p>(.*?)</p></div></details>",page.split('id="faq"',1)[-1].split("</section>",1)[0])
check("FAQ: the seven approved questions, after the details and before the closing section",
      [q for q,_ in _faq]==["What is Art for Hire?","Who is it for?","Where is Art for Hire available?","How are artworks chosen?",
                            "Can we buy a work we are renting?","Who arranges transport, installation, removal and insurance?","How are rental terms agreed?"]
      and page.index(B.TERMS_END)<page.index('id="faq"')<page.index('id="next-steps"'))
check("FAQ: no percentage, euro figure, tax or delivery promise",not _re.search(r"%|€|\bVAT\b|tax|business expense|deliver",_vis(" ".join(a for _,a in _faq)),_re.I))
check("no financing and no Living Gallery hosting language",
      not _re.search(r"klarna|financ|instal?lments?\b|pay (?:monthly|later)|hire purchase|living gallery|host art|homeowner|your home",public,_re.I))
# Art for Hire internal links (handover section 3, founder approval 1 Dec 2026): one discreet sentence each, varied anchors.
_pg=lambda rel:(ROOT/"plotart"/rel).read_text()
check("internal link: large artworks (one sentence)",_pg("large-artworks/index.html").count('Large works can also be considered for business rental through <a href="../art-for-hire/">Art for Hire</a>.')==1)
check("internal link: art services (one sentence)",_pg("services.html").count('<p>Renting art for a workplace? See <a href="art-for-hire/">Art for Hire</a>.</p>')==1)
_off=_pg("art-for-offices/index.html").split("<main",1)[-1].split("</main>")[0]
check("internal links: art for offices keeps both links, one anchored 'corporate art rental in Ireland'",
      _off.count('href="../art-for-hire/"')==2 and '<a href="../art-for-hire/">corporate art rental in Ireland</a>' in _off)
# Buyer-guide links (handover section 4, founder approval 1 Dec 2026): existing guides only, one line each.
check("buyer-guide link: buying guide links the gift guide once",_pg("buy-original-art-ireland.html").split("<main",1)[-1].count('href="art-gifts-ireland/"')==1)
_gift=_pg("art-gifts-ireland/index.html").split("<main",1)[-1]
check("buyer-guide links: gift guide links original prints and collecting",'<a href="../original-prints-ireland/">what makes a print original</a>' in _gift and '<a href="../collecting-art-ireland/">starting a collection</a>' in _gift)
check("buyer-guide link: collecting guide links commissions",'Some also welcome <a href="../commissions/">commissions</a>.' in _pg("collecting-art-ireland/index.html"))
check("closed enquiry form unchanged",'data-enquiries="off"' in page and '<form' not in page)
check("no public artist rental inventory invented",'class="pa-hire-card"' not in page)
check("download is the verified template",B.verify_document(ROOT,ROOT))
pdf=ROOT/"plotart"/B.PDF
reader=PdfReader(pdf)
text="\n".join(p.extract_text() or "" for p in reader.pages)
for term in ("4%","3%","1%","75% / 25%","six calendar months","30 calendar days","seven calendar days","14 calendar days"):
    check("template contains "+term,term in text)
check("PDF contains no JavaScript or signature form",not reader.get_fields() and "/JavaScript" not in str(reader.trailer))
check("all template pages have readable text",len(reader.pages)>0 and all(len(p.extract_text() or "")>300 for p in reader.pages))
check("current page indexable through its explicit switch",SEO.indexable("art-for-hire/index.html",SEO.switches()))
check("switch off excludes rental page from search",not SEO.indexable("art-for-hire/index.html",dict(SEO.switches(),business_rental_information=False)))
check("disabled hire page cannot become indexable",not SEO.indexable("art-for-hire/index.html",dict(SEO.switches(),art_for_hire_page=False)))
check("sale priority and approval protect artist","Buying is the priority" in page and "Each artist approves" in page)
check("company costs and no artist advance are explicit","The renting business pays" in page and "Neither artist nor PlotArt" in page)
check("replacement fallback and refund are explicit","If none is agreed" in page and "refunded within 14 days" in page)
for price,total,owner,fee in [(100000,4000,3000,1000),(200000,8000,6000,2000),(500000,20000,15000,5000),(99999,4000,3000,1000)]:
    t=(price*4+50)//100;o=(price*3+50)//100
    check("fee arithmetic "+str(price),t==total and o==owner and t-o==fee)
# A changed pinned page must fail on the content rules even after an attacker
# re-pins that changed page. Use independent copies for the fixture and atomic file
# replacement so no source file can be modified by a fixture mutation.
manifest=json.loads((ROOT/"atlas-tools/release/plotart-launch-manifest.json").read_text())
sw=ROOT/"atlas-tools/release/plotart-launch-switches.json"
def atomic(path,raw):
    temp=path.with_suffix(path.suffix+".test-write")
    temp.write_bytes(raw);os.replace(temp,path)
with tempfile.TemporaryDirectory(prefix="plotart-rental-proof-") as tmp:
    site=Path(tmp)/"site";site.mkdir()
    for child in ROOT.iterdir():
        if child.name in (".git",".openai"):continue
        if child.name=="plotart":shutil.copytree(child,site/child.name,copy_function=shutil.copy2)
        else:(site/child.name).symlink_to(child,target_is_directory=child.is_dir())
    target=site/"plotart/art-for-hire/index.html"
    for label,mutate,wanted in [
        # Public pricing removed (1 Dec 2026): the guard must refuse a customer rate or split put back into the bounded section.
        ("customer rate restored to the public page",lambda x:x.replace("<dd>Agreed for each placement</dd>","<dd>4% of the artwork’s price, per month</dd>",1),"L19"),
        ("artist split restored to the public page",lambda x:x.replace("Rental terms are agreed individually for each placement, with the artist’s approval.</p>","<strong>3% to the artist and 1% to PlotArt</strong></p>",1),"L19"),
        ("duplicate terms",lambda x:x+B.REGION,"L19"),
        ("unapproved fee outside the bounded section",lambda x:x.replace("</main>","<p>Extra 9% fee</p></main>"),"L17"),
        ("new public enquiry form",lambda x:x.replace("</main>","<form></form></main>"),"L17"),
    ]:
        changed=mutate(page).encode();check("mutation applies: "+label,changed!=page.encode());atomic(target,changed)
        m=copy.deepcopy(manifest)
        m["files"]["art-for-hire/index.html"]=hashlib.sha256(changed).hexdigest()
        a=changed.index(b"<!-- pa-hire-catalogue:begin -->");z=changed.index(b"<!-- pa-hire-catalogue:end -->")+len(b"<!-- pa-hire-catalogue:end -->")
        m["outside_hire_catalogue"]["art-for-hire/index.html"]=hashlib.sha256(changed[:a]+b"<!-- catalogue -->"+changed[z:]).hexdigest()
        mp=Path(tmp)/"manifest.json";mp.write_text(json.dumps(m))
        r=subprocess.run([sys.executable,str(ROOT/"atlas-tools/prove-plotart-launch.py"),str(site),"--switches",str(sw),"--manifest",str(mp)],capture_output=True,text=True)
        check("guard refuses "+label,r.returncode!=0 and wanted in r.stdout+r.stderr)
    atomic(target,page.encode())
    bad=site/"plotart"/B.PDF;atomic(bad,b"%PDF-corrupted")
    try:B.verify_document(site,ROOT);refused=False
    except ValueError:refused=True
    check("independent document record refuses a corrupted PDF",refused)
    # The internal rate stays in the reviewed terms source (PA-BHR-2026-11 v1.1): a changed rate there must be refused.
    tools=Path(tmp)/"tools";(tools/"atlas-tools").mkdir(parents=True)
    shutil.copy2(ROOT/"atlas-tools/plotart-business-rental-document.json",tools/"atlas-tools/plotart-business-rental-document.json")
    src=(ROOT/"atlas-tools/plotart-business-rental-terms.md").read_text()
    check("internal terms source still states the 4% rate",("4%" in src) or ("4 %" in src))
    (tools/"atlas-tools/plotart-business-rental-terms.md").write_text(src.replace("4%","5%").replace("4 %","5 %"))
    atomic(bad,(ROOT/"plotart"/B.PDF).read_bytes())
    try:B.verify_document(site,tools);refused=False
    except ValueError:refused=True
    check("independent document record refuses a changed rate in the internal terms source",refused)
print("Business rental publication:",sum(checks),"/",len(checks),"passed")
sys.exit(0 if all(checks) else 1)

