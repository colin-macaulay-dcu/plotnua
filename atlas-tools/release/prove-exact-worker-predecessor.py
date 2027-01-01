#!/usr/bin/env python3
"""Offline focused tests; synthetic approval fixture only, no production authority created."""
import ast,copy,datetime as dt,importlib.util,json,pathlib,types
root=pathlib.Path(__file__).resolve().parents[2]
src=root/'atlas-tools/release/worker-deploy-audit.py'
sp=importlib.util.spec_from_file_location('audit',src); m=importlib.util.module_from_spec(sp);sp.loader.exec_module(m)
actual=json.loads((root/'governance/worker-audit-historical-decisions.json').read_text())['recovered_material_baselines'][0]
proposed=dict(actual,status='pending-founder-review',review_evidence=None)
approved=dict(proposed,status='founder-approved',review_evidence='TEST ONLY: synthetic founder review')
run=approved['run']; prior_run=approved['predecessor_run']; head=approved['commit']; live=approved['predecessor_commit']; newv=approved['version'];oldv=approved['predecessor_version']
host={'id':approved['host_job'],'name':'host','conclusion':'success'}
hostlog='The live commit cannot be determined: this deploy is treated as MATERIAL (founder approval)\nLive commit: unknown\nDECISION=material\n'
def prod(job, start, end):
 return {'id':job,'name':'production','conclusion':'success','started_at':start,'completed_at':end,'steps':[{'name':'Record the version live now','conclusion':'success','completed_at':end},{'name':'Live check','conclusion':'success'}]}
prior_job=prod(approved['predecessor_job'],'2026-12-30T12:10:00Z','2026-12-30T12:26:00Z')
new_job=prod(approved['production_job'],'2026-12-30T14:39:00Z','2026-12-30T14:46:00Z')
approval_job={'id':163326961868,'name':'approval','conclusion':'success'}
def dep(did,when,version,commit):
 return {'id':did,'created_on':when,'source':'wrangler','annotations':{'workers/message':f'main {commit[:12]}'},'versions':[{'version_id':version,'percentage':100}]}
old_d=dep('prior','2026-12-30T12:25:05Z',oldv,live);new_d=dep('new','2026-12-30T14:44:35Z',newv,head)
logs={host['id']:hostlog,prior_job['id']:f'Current Version ID: {oldv}\n',new_job['id']:f'founder approval confirmed: run {run} approved by colin-macaulay-dcu for plotnua-site-production (reviewer required, no admin bypass, main only)\nRollback target (version live before this deploy): {oldv}\nCurrent Version ID: {newv}\n'}
jobs={run:[host,approval_job,new_job],prior_run:[prior_job]}
def rec(r,commit):return {'path':'.github/workflows/'+m.SITE_WORKFLOW,'head_branch':'main','event':'push','head_sha':commit}
metadata={run:rec(run,head),prior_run:rec(prior_run,live)}
approvals=[{'state':'approved','user':{'login':'colin-macaulay-dcu'},'environments':[{'name':'plotnua-site-production'}]}]
def gh(path):
 if path.endswith('/approvals'):return approvals
 return metadata[int(path.rsplit('/',1)[1])]
m.gh=gh;m.run_jobs=lambda r:jobs[r];m.job_log=lambda j:logs.get(j)
helper=m.recovered_historical_material_baseline
def test(name, expected, **kwargs):
 inputs=dict(record=approved,run=run,live=live,head=head,deployment=new_d,deps=[new_d,old_d],host=host);inputs.update(kwargs)
 got=helper(**inputs)
 assert (got==live)==expected,(name,got)
 print('PASS',name)
test('exact separately approved historical pair',True)
test('pending record fails closed',False,record=proposed)
test('different run',False,run=run+1)
test('different head',False,head='0'*40)
test('different predecessor',False,live='1'*40)
test('no visible list',False,deps=None)
test('missing current deployment',False,deps=[old_d])
test('wrong predecessor version',False,deps=[new_d,dep('wrong','2026-12-30T12:25:05Z','wrong',live)])
test('wrong current version',False,deployment=dep('new','2026-12-30T14:44:35Z','wrong',head),deps=[old_d,dep('new','2026-12-30T14:44:35Z','wrong',head)])
test('intervening deployment',False,deps=[new_d,old_d,dep('intervening','2026-12-30T14:00:00Z','other',live)])
test('ambiguous simultaneous preceding deployment',False,deps=[new_d,old_d,dep('same-time','2026-12-30T12:25:05Z',oldv,live)])
test('wrong preceding commit message',False,deps=[new_d,dep('prior','2026-12-30T12:25:05Z',oldv,'5'*40)])
saved=logs[new_job['id']];logs[new_job['id']]=saved.replace(oldv,'wrong');test('rollback target mismatch',False);logs[new_job['id']]=saved
logs[new_job['id']]=saved.replace('founder approval confirmed:','not confirmed:');test('independent original approval check missing',False);logs[new_job['id']]=saved
saved=logs[host['id']];logs[host['id']]=saved.replace('DECISION=material','DECISION=routine');test('not material decision',False);logs[host['id']]=saved
logs[host['id']]=saved+'Live commit: '+live+'\n';test('contradictory host baseline',False);logs[host['id']]=saved
logs[prior_job['id']]=None;test('unreadable predecessor log',False);logs[prior_job['id']]=f'Current Version ID: {oldv}\n'
metadata[prior_run]['event']='workflow_dispatch';test('wrong source run event',False);metadata[prior_run]['event']='push'
# Exercise the exact nested run_authority logic with recorded-shape inputs, including the independent
# GitHub approvals record check and ancestry. This is not a new reviewer or a real authority record.
tree=ast.parse(src.read_text());main=next(f for f in tree.body if isinstance(f,ast.FunctionDef) and f.name=='main')
fn=next(f for f in main.body if isinstance(f,ast.FunctionDef) and f.name=='run_authority')
mod=ast.Module(body=[fn],type_ignores=[]);fakeA=types.SimpleNamespace(FOUNDER='colin-macaulay-dcu',git=lambda *args:types.SimpleNamespace(returncode=0))
env=dict(m.__dict__,authority=lambda:{'module':fakeA},visible_deployments={(run,head):(new_d,[new_d,old_d])},reviewed_baselines=[approved],covered=lambda *_:False)
exec(compile(ast.fix_missing_locations(mod),str(src),'exec'),env);auth=env['run_authority']
assert auth(run,live,head)[0];print('PASS exact recovered baseline still requires ordinary approval path')
approvals.clear();assert not auth(run,live,head)[0];print('PASS missing GitHub founder review refuses')
approvals.append({'state':'approved','user':{'login':'other'},'environments':[{'name':'plotnua-site-production'}]});assert not auth(run,live,head)[0];print('PASS wrong reviewer refuses')
approvals[0]['user']['login']='colin-macaulay-dcu';approval_job['conclusion']='failure';assert not auth(run,live,head)[0];print('PASS failed founder approval job refuses');approval_job['conclusion']='success'
fakeA.git=lambda *args:types.SimpleNamespace(returncode=1);assert not auth(run,live,head)[0];print('PASS non-ancestor predecessor refuses')
print('23 focused checks passed; synthetic cases only; no production action.')
