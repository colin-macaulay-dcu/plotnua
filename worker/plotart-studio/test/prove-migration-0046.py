"""Offline regression proof for R4: fixed text fingerprints, unchanged accepted records and unsigned offers."""
from pathlib import Path
import hashlib, json, sqlite3
W = Path(__file__).resolve().parents[1]
G, L = 'PA-GAA-2026-12-R4', 'PA-GPIL-2026-12-R3'
R3, L2 = 'PA-GAA-2026-12-R3', 'PA-GPIL-2026-11-R2'
fp = json.loads((W/'agreements/issued/fingerprints.json').read_text())['documents']
for id, doc in fp.items():
    for ext in ('html', 'pdf'):
        assert hashlib.sha256((W/f'agreements/issued/{id}.{ext}').read_bytes()).hexdigest() == doc[f'{ext}_sha256']
db=sqlite3.connect(':memory:'); db.execute('PRAGMA foreign_keys=ON')
db.executescript((W/'schema.sql').read_text())
for name in ['0013_gallery_artist_agreement_text.sql','0030_artist_agreement_r2.sql','0041_everyday_gallery.sql','0042_artist_agreement_r3.sql']:
    db.executescript((W/'migrations'/name).read_text())
T='2027-01-01T00:00:00Z'  # synthetic acceptance after document installation
for id in ['unsigned','accepted','founding','ended']:
    db.execute('INSERT INTO artists (id,slug,email,display_name,founding,account_status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)',(id,id,id+'@example.test',id,int(id=='founding'),'ended' if id=='ended' else 'invited',T,T))
    if id!='founding':
        db.execute("INSERT INTO artist_terms (artist_id,track,commission_bp,set_by,created_at,updated_at) VALUES (?,'gallery_artist',1500,'test',?,?)",(id,T,T))
        db.execute('INSERT INTO artist_agreement_versions VALUES (?,?,?,?,?)',(id,R3,L2,'test',T))
for id,table in [(R3,'gallery_agreement_acceptances'),(L2,'agreement_acceptances')]:
    db.execute(f'''INSERT INTO {table} (id,event_id,artist_id,doc_id,doc_sha256,pdf_sha256,accepted_at,account_email,display_name,method,statement,created_at) VALUES (?,?,?,?,?,?,?,?,?,'studio_checkbox',?,?)''',(id,'evt','accepted',id,fp[id]['html_sha256'],fp[id]['pdf_sha256'],T,'accepted@example.test','accepted','original statement',T))
old={t:db.execute(f'SELECT * FROM {t} ORDER BY 1').fetchall() for t in ['artists','artist_agreement_versions','agreement_acceptances','gallery_agreement_acceptances','artist_terms']}
db.executescript((W/'migrations/0046_artist_agreement_r4.sql').read_text())
assert db.execute('SELECT artist_id,agreement_version,licence_version FROM artist_agreement_r4_offers').fetchall()==[('unsigned',G,L)]
for t,rows in old.items(): assert db.execute(f'SELECT * FROM {t} ORDER BY 1').fetchall()==rows,t
for id,table in [(G,'gallery_agreement_documents'),(L,'agreement_documents')]:
    assert db.execute(f'SELECT html_sha256,pdf_sha256 FROM {table} WHERE doc_id=?',(id,)).fetchone()==(fp[id]['html_sha256'],fp[id]['pdf_sha256'])
try:
    db.execute('INSERT INTO artist_agreement_r4_offers VALUES (?,?,?,?,?)',('accepted',G,L,'test',T))
except sqlite3.IntegrityError: pass
else: raise AssertionError('accepted artist must not be re-offered automatically')
try:
    db.execute("UPDATE artist_agreement_r4_offers SET assigned_by='changed'")
except sqlite3.IntegrityError: pass
else: raise AssertionError('offer must be immutable')
print('PASS: document fingerprints, unsigned offers, historical records, refusal guards')
