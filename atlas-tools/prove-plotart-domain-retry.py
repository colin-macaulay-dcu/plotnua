#!/usr/bin/env python3
"""Offline HTTP fixtures: fail closed except newly added artist-image 404 propagation."""
import importlib.util
import os
import io
import pathlib
import subprocess
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('domain', pathlib.Path(__file__).with_name('prove-plotart-domain.py'))
domain = importlib.util.module_from_spec(spec)
spec.loader.exec_module(domain)
IMAGE = 'artists/example/img/new-600.webp'
PAGE = 'artists/example/'
EXACT = b'RIFF-exact-generated-webp-asset'
HTML = b'<link rel="canonical" href="https://plotart.ie/artists/example/">'

class RetryProof(unittest.TestCase):
    def run_case(self, mode, old=False, history=False, uncertain=False):
        with tempfile.TemporaryDirectory() as d:
            root = pathlib.Path(d)
            git = lambda *a: subprocess.check_output(['git', *a], cwd=root, stderr=subprocess.DEVNULL)
            git('init', '-q'); git('config', 'user.name', 'test'); git('config', 'user.email', 'test@example.invalid')
            target = root/'plotart'/IMAGE; target.parent.mkdir(parents=True)
            page = root/'plotart'/PAGE/'index.html'; page.write_bytes(HTML)
            if old: target.write_bytes(EXACT)
            git('add','.'); git('commit','-qm','before'); before=git('rev-parse','HEAD').decode().strip()
            target.write_bytes(EXACT); git('add','.'); git('commit','--allow-empty','-qm','failed push or normal after')
            previous_event = before
            live_baseline = before
            if history:
                previous_event = git('rev-parse','HEAD').decode().strip()
                # Image already exists in Git after the failed deployment, but was never proven live.
                git('commit','--allow-empty','-qm','combined recovery')
                self.assertEqual(domain.new_artist_images(str(root), previous_event), set())
                runs = [{"id": 3, "head_branch": "main", "status": "in_progress"},
                        {"id": 2, "head_branch": "main", "status": "completed", "head_sha": previous_event},
                        {"id": 1, "head_branch": "main", "status": "completed", "head_sha": before}]
                def api(path):
                    if path.startswith('actions/workflows/'): return {'workflow_runs':runs}
                    failed = '/2/' in path
                    steps = [('Deploy','success'), ('Live check (every PlotArt address on the Worker)','failure' if failed else 'success'),
                             ('Automatic rollback (live check failed)', ('failure' if uncertain else 'success') if failed else 'skipped')]
                    return {'total_count':1,'jobs':[{'name':'deploy','status':'completed','conclusion':'failure' if failed else 'success',
                                                    'steps':[{'name':k,'conclusion':v} for k,v in steps]}]}
                live_baseline = domain.previous_live_sha(api,3)
                self.assertEqual(live_baseline, '' if uncertain else before)
            state = {'ready': False, 'head': 0, 'probe': 0, 'page': 0}; waits=[]
            class Handler(BaseHTTPRequestHandler):
                def log_message(self, *args): pass
                def do_HEAD(self): self.respond(False)
                def do_GET(self): self.respond(True)
                def respond(self, get):
                    route=self.path.split('?')[0]; status=200; body=HTML; tag='noindex, nofollow'
                    if route=='/'+IMAGE:
                        if get:
                            state['probe']+=1
                            assert self.headers.get('Cache-Control')=='no-cache'
                            assert '?pn_asset_probe=' in self.path
                            if mode=='persistent': status=404
                            elif mode=='wrong-bytes': body=b'not the asset'; state['ready']=True
                            elif mode=='wrong-headers': body=EXACT; tag='index'; state['ready']=True
                            else: body=EXACT; state['ready']=True
                        else:
                            state['head']+=1; status=200 if state['ready'] or mode=='healthy' else 404
                        if body==HTML: body=EXACT
                    elif route=='/'+PAGE:
                        state['page']+=1
                        if mode=='page-failure' or (mode=='late-page-failure' and state['page']>1): status=404
                    else: status=404
                    self.send_response(status);self.send_header('X-Robots-Tag',tag);self.end_headers()
                    if get:self.wfile.write(body)
            http=ThreadingHTTPServer(('127.0.0.1',0),Handler)
            thread=threading.Thread(target=http.serve_forever,daemon=True);thread.start()
            try:
                with patch.object(domain,'retired_paths',lambda root:{}), patch.object(domain,'retired_galleries',lambda root:{}):
                    items,fails=domain.site_after_deploy(str(root),f'http://127.0.0.1:{http.server_port}', 'noindex', live_baseline,
                                                         delays=(1,2,3), pause=waits.append)
            finally: http.shutdown();http.server_close();thread.join()
            self.assertEqual(len(items),2)
            return fails,state,waits
    def test_healthy(self):
        f,s,w=self.run_case('healthy');self.assertEqual((f,s,w),([],{'ready':False,'head':1,'probe':0,'page':1},[]))
    def test_transient(self):
        f,s,w=self.run_case('transient');self.assertEqual(f,[]);self.assertEqual(s['head'],2);self.assertEqual(s['page'],2);self.assertEqual(s['probe'],1);self.assertEqual(w,[1])
    def test_persistent(self):
        f,s,w=self.run_case('persistent');self.assertEqual(len(f),1);self.assertEqual(w,[1,2,3]);self.assertEqual(s['probe'],3)
    def test_non_image_page(self):
        f,s,w=self.run_case('page-failure');self.assertEqual(len(f),2);self.assertEqual(w,[]);self.assertEqual(s['probe'],0)
    def test_old_image(self):
        f,s,w=self.run_case('transient',old=True);self.assertEqual(len(f),1);self.assertEqual(w,[]);self.assertEqual(s['probe'],0)
    def test_failed_prior_main_push(self):
        f,s,w=self.run_case('transient',history=True);self.assertEqual(f,[]);self.assertEqual(w,[1]);self.assertEqual(s['probe'],1)
    def test_prior_verified_image_still_not_eligible(self):
        f,s,w=self.run_case('transient',old=True,history=True);self.assertEqual(len(f),1);self.assertEqual(w,[])
    def test_failed_rollback_is_uncertain(self):
        f,s,w=self.run_case('transient',history=True,uncertain=True);self.assertEqual(len(f),1);self.assertEqual(w,[])
    def test_untrusted_or_truncated_history(self):
        current={'id':3,'head_branch':'main','status':'in_progress','head_sha':'a'*40}
        self.assertEqual(domain.previous_live_sha(lambda p:{'workflow_runs':[current]},3,'b'*40),'')
        self.assertEqual(domain.previous_live_sha(lambda p:{'workflow_runs':[current]},3,'a'*40),'')
        self.assertEqual(domain.previous_live_sha(lambda p:{'workflow_runs':[]},3,'a'*40),'')
        older={'id':2,'head_branch':'main','status':'completed','head_sha':'b'*40}
        def incomplete(path):
            if path.startswith('actions/workflows/'): return {'workflow_runs':[current,older]}
            return {'total_count':101,'jobs':[]}
        self.assertEqual(domain.previous_live_sha(incomplete,3,'a'*40),'')
    def test_malformed_http200_history(self):
        class MalformedResponse(io.BytesIO):
            pass
        env={'GITHUB_REPOSITORY':'owner/repo','GITHUB_RUN_ID':'3','GITHUB_SHA':'a'*40,
             'GITHUB_REF':'refs/heads/main','GITHUB_WORKFLOW_REF':'owner/repo/.github/workflows/plotart-site-deploy.yml@refs/heads/main',
             'GH_TOKEN':'test'}
        with patch.dict(os.environ,env,clear=True), patch.object(domain.OPEN,'open',return_value=MalformedResponse(b'[]')):
            self.assertEqual(domain.github_live_baseline(),'')
    def test_wrong_bytes(self):
        f,s,w=self.run_case('wrong-bytes');self.assertEqual(len(f),1);self.assertEqual(w,[1]);self.assertEqual(s['head'],1)
    def test_wrong_headers(self):
        f,s,w=self.run_case('wrong-headers');self.assertEqual(len(f),1);self.assertEqual(w,[1]);self.assertEqual(s['head'],1)
    def test_final_full_proof(self):
        f,s,w=self.run_case('late-page-failure');self.assertEqual(len(f),1);self.assertIn(PAGE,f[0]);self.assertEqual(s['head'],2);self.assertEqual(s['page'],2)

if __name__=='__main__': unittest.main()
