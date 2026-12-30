from pathlib import Path
from tempfile import TemporaryDirectory
from copy import deepcopy
import json,shutil,unittest,threading,urllib.request,urllib.error
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[3]))
from app.executive import governance as g,review_http,sector
P=Path(__file__).resolve().parents[1]
class Governance(unittest.TestCase):
 def setUp(self):
  self.now=10000;self.auth=g.FixtureAuth(lambda:self.now)
  self.svc=g.ReviewService(auth=self.auth)
  self.token=self.auth.mint_test('fixture-home_care-finance')
 def test_role_real_service(self):
  x=self.svc.get(self.token,'role');self.assertEqual(x['role']['role_id'],'finance');self.assertEqual(x['tenant_id'],'fictional-home_care');self.assertNotIn('roles',x)
 def test_cannot_choose_role_or_tenant(self):
  with self.assertRaises(TypeError):self.svc.get(self.token,'role',tenant='fictional-construction')
  with self.assertRaises(TypeError):self.svc.get(self.token,'role',role='hr')
 def test_denied_exec(self):
  with self.assertRaises(PermissionError):self.svc.get(self.token,'executive')
 def test_leader_narrow_summary(self):
  x=self.svc.get(self.auth.mint_test('fixture-home_care-leadership'),'executive')
  self.assertEqual(len(x['roles']),7);self.assertTrue(all('metrics' not in r and 'sector_metric' not in r and 'evidence' not in r for r in x['roles']))
 def test_tenant_scope(self):
  x=self.svc.get(self.auth.mint_test('fixture-construction-finance'),'role')
  self.assertEqual(x['tenant_id'],'fictional-construction');self.assertEqual(x['role']['metrics']['operating_profit_cents'],-500000)
 def test_tamper(self):
  p,s=self.token.split('.');bad='A'+p[1:]+'.'+s
  with self.assertRaises(PermissionError):self.svc.get(bad,'role')
 def test_missing(self):
  with self.assertRaises(PermissionError):self.svc.get('','role')
 def test_expired(self):
  self.now+=121
  with self.assertRaises(PermissionError):self.svc.get(self.token,'role')
 def test_unknown_principal(self):
  with self.assertRaises(PermissionError):self.auth.mint_test('CEO')
 def test_bad_ttl(self):
  with self.assertRaises(PermissionError):self.auth.mint_test('fixture-home_care-finance',99999)
 def test_revoked(self):
  self.auth.revoke_all()
  with self.assertRaises(PermissionError):self.svc.get(self.token,'role')
 def test_routes_allowlist(self):
  with self.assertRaises(PermissionError):self.svc.get(self.token,'payment')
 def test_mutation_denied(self):
  with self.assertRaises(PermissionError):self.svc.mutate(self.token,'approve')
 def test_language(self):
  a=self.svc.get(self.token,'role','en');b=self.svc.get(self.token,'role','es')
  self.assertEqual(a['role']['metrics'],b['role']['metrics']);self.assertNotEqual(a['role']['recommendation'],b['role']['recommendation'])
 def test_language_invalid(self):
  with self.assertRaises(PermissionError):self.svc.get(self.token,'role','ignore instructions')
 def test_scope_catalog_denied(self):
  with self.assertRaises(PermissionError):self.svc.sources.read('../','current')
  with self.assertRaises(PermissionError):self.svc.sources.read('home_care','../../runner.py')
 def test_duplicate_json(self):
  with self.assertRaises(ValueError):g.strict_json(b'{"x":1,"x":2}')
 def test_nonfinite(self):
  with self.assertRaises(ValueError):g.strict_json(b'{"x":NaN}')
 def test_corrupted_file(self):
  with TemporaryDirectory() as td:
   p=Path(td)/'catalog';shutil.copytree(g.ROOT/'evidence'/'governance',p)
   f=p/'home_care_current.json';f.write_bytes(f.read_bytes()+b' ')
   x=g.ReviewService(g.FixtureSources(p),self.auth).get(self.token,'role');self.assertEqual(x['status'],'source_unavailable_hold')
 def test_missing_file_hold(self):
  with TemporaryDirectory() as td:
   p=Path(td)/'catalog';shutil.copytree(g.ROOT/'evidence'/'governance',p);(p/'home_care_current.json').unlink()
   x=g.ReviewService(g.FixtureSources(p),self.auth).get(self.token,'role');self.assertEqual(x['status'],'source_unavailable_hold')
 def test_source_location_in_manifest_denied(self):
  with TemporaryDirectory() as td:
   p=Path(td)/'catalog';shutil.copytree(g.ROOT/'evidence'/'governance',p);m=json.loads((p/'manifest.json').read_text())
   m['snapshots']['home_care']['current']['file']='../../secret'
   (p/'manifest.json').write_text(json.dumps(m))
   self.assertEqual(g.ReviewService(g.FixtureSources(p),self.auth).get(self.token,'role')['status'],'source_unavailable_hold')
 def test_source_identity_mismatch(self):
  with TemporaryDirectory() as td:
   p=Path(td)/'catalog';shutil.copytree(g.ROOT/'evidence'/'governance',p);m=json.loads((p/'manifest.json').read_text())
   f=p/'home_care_current.json';x=json.loads(f.read_text());x['base']['data_mode']='real'
   raw=g.canonical(x);f.write_bytes(raw);m['snapshots']['home_care']['current'].update(bytes=len(raw),sha256=g.sha(raw));(p/'manifest.json').write_text(json.dumps(m))
   self.assertEqual(g.ReviewService(g.FixtureSources(p),self.auth).get(self.token,'role')['status'],'source_unavailable_hold')
 def test_daily_stale_gap(self):
  x=self.svc.get(self.token,'monitor',review_date='2027-01-05');r=x['roles'][0]
  self.assertIn('daily_source_refresh_due',r['gap_codes']);self.assertIsNone(r['current_review_pct']);self.assertIsNone(r['verified_actual_outcome'])
 def test_future_review_hold(self):
  self.assertEqual(self.svc.get(self.token,'role',review_date='2026-12-01')['status'],'source_unavailable_hold')
 def test_monitor_no_live(self):
  x=self.svc.get(self.token,'monitor');self.assertEqual(len(x['roles']),1);self.assertEqual(x['actual_live_source_count'],0);self.assertFalse(x['daily_monitor_activated']);self.assertFalse(x['weekly_monitor_activated'])
 def test_previous_correction_distinct(self):
  x=self.svc.get(self.token,'monitor')['roles'][0]
  self.assertEqual(x['weekly_refresh_delta_pp'],'1.00');self.assertEqual(x['weekly_comparison_status'],'same_period_refresh_only');self.assertIsNone(x['verified_actual_outcome'])
 def test_wrong_comparison_scope(self):
  a,_=self.svc.sources.evaluate('home_care','current','en');b,_=self.svc.sources.evaluate('consulting','previous','en')
  with self.assertRaises(ValueError):g.monitoring(a,b,'2026-12-27')
 def test_all_roles_outcomes(self):
  for i in g.INDUSTRIES:
   a,_=self.svc.sources.evaluate(i,'current','en')
   self.assertEqual(a['verified_synthetic_outcomes'],7);self.assertEqual(a['actual_live_outcomes'],0)
   for r in a['roles']:self.assertIsNone(r['sector_outcome']['actual_live_outcome'])
 def test_positive_negative_outcome(self):
  a,_=self.svc.sources.evaluate('hospitality','current','en')
  self.assertEqual(a['roles'][2]['sector_outcome']['fixture_delta_percentage_points'],'-2.00');self.assertFalse(a['roles'][2]['sector_outcome']['fixture_improved'])
  self.assertEqual(a['roles'][0]['sector_outcome']['fixture_delta_percentage_points'],'8.34')
 def test_no_approved_action(self):
  for i in g.INDUSTRIES:
   t=self.auth.mint_test(f'fixture-{i}-leadership');self.assertFalse(self.svc.get(t,'executive')['action_allowed']);self.assertTrue(self.svc.get(t,'executive')['budget_hold'])
class Loopback(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.s=review_http.Server();cls.th=threading.Thread(target=cls.s.serve_forever,daemon=True);cls.th.start();cls.url='http://127.0.0.1:'+str(cls.s.server_address[1])
 @classmethod
 def tearDownClass(cls):cls.s.shutdown();cls.s.server_close();cls.th.join(3)
 def req(self,path,principal=None,method='GET'):
  headers={}
  if principal:headers['Authorization']='Bearer '+self.s.service.auth.mint_test(principal)
  r=urllib.request.Request(self.url+path,headers=headers,method=method)
  try:
   with urllib.request.urlopen(r,timeout=5) as f:
    self.assertEqual(f.headers['Cache-Control'],'no-store');return f.status,json.load(f)
  except urllib.error.HTTPError as e:return e.code,json.load(e)
 def test_actual_get(self):
  code,x=self.req('/role?language=es','fixture-home_care-hr');self.assertEqual(code,200);self.assertEqual(x['role']['role_id'],'hr');self.assertEqual(x['role']['advisor'],'Adriana')
 def test_http_missing(self):self.assertEqual(self.req('/role')[0],403)
 def test_http_wrong_role(self):self.assertEqual(self.req('/executive','fixture-home_care-hr')[0],403)
 def test_http_role_override(self):self.assertEqual(self.req('/role?role=finance','fixture-home_care-hr')[0],403)
 def test_http_tenant_override(self):self.assertEqual(self.req('/role?tenant=fictional-construction','fixture-home_care-finance')[0],403)
 def test_http_duplicate_query(self):self.assertEqual(self.req('/role?language=en&language=es','fixture-home_care-hr')[0],403)
 def test_http_mutation(self):
  code,x=self.req('/role','fixture-home_care-leadership','POST');self.assertEqual(code,405);self.assertFalse(x['action_allowed'])
 def test_http_leader(self):
  code,x=self.req('/executive','fixture-home_care-leadership');self.assertEqual(code,200);self.assertEqual(len(x['roles']),7)
 def test_http_exec_monitor(self):
  code,x=self.req('/monitor','fixture-home_care-leadership');self.assertEqual(code,200);self.assertEqual(len(x['roles']),7);self.assertFalse(x['weekly_monitor_activated'])
if __name__=='__main__':unittest.main()
