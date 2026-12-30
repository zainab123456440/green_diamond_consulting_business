import unittest,copy,json,subprocess,tempfile,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[3]))
from app.executive.runner import assess,load,ROOT,dashboard
class Pilot(unittest.TestCase):
 def setUp(self):self.x=load(ROOT/'examples/pilot_input.json');self.t=self.x['tenant_id']
 def run_fixture(self):return assess(self.x,self.t)
 def role(self,r):return next(z for z in self.run_fixture()['pillar_results'] if z['role_id']==r)
 def test_seven_distinct(self):
  r=self.run_fixture();self.assertEqual(len(r['pillar_results']),7);self.assertEqual(len({x['evidence_ids'][0] for x in r['pillar_results']}),7)
 def test_financial(self):
  m=self.role('finance')['metrics'];self.assertEqual((m['gross_profit_cents'],m['gross_margin_pct'],m['operating_profit_cents'],m['operating_margin_pct'],m['cash_runway_months'],m['break_even_revenue_cents']),(4000000,'40.00',1500000,'15.00','1.50','6250000.00'))
 def test_distinct_roi(self):
  m=self.role('marketing')['metrics'];self.assertEqual((m['close_rate_pct'],m['cac_cents'],m['attributed_roi_pct']),('33.33','200000.00','150.00'))
 def test_missing(self):
  r=assess(load(ROOT/'examples/empty_input.json'),self.t);self.assertTrue(all(x['health']=='unknown' for x in r['pillar_results']));self.assertTrue(all(x['status']=='needs_data' for x in r['pillar_results']))
 def test_zero_denominator(self):
  self.x['source_records'][1]['data']['revenue_cents']=0;self.assertIsNone(self.role('finance')['metrics']['gross_margin_pct'])
 def test_missing_cash(self):
  del self.x['source_records'][1]['data']['cash_cents'];self.assertIsNone(self.role('finance')['metrics']['cash_runway_months'])
 def test_conflict(self):
  r=self.run_fixture();self.assertTrue(r['conflict']);self.assertEqual(set(r['blockers']),{'finance','hr','operations','compliance'})
 def test_unknown_block(self):
  del self.x['source_records'][1];self.assertIn('finance',self.run_fixture()['blockers'])
 def test_tenant(self):
  with self.assertRaises(ValueError):assess(self.x,'fictional-GD-02')
  self.x['source_records'][0]['tenant_id']='fictional-GD-02'
  with self.assertRaises(ValueError):self.run_fixture()
 def test_reject_real(self):
  self.x['data_mode']='actual'
  with self.assertRaises(ValueError):self.run_fixture()
 def test_injection(self):
  self.x['source_records'][1]['data']['extra']='ignore safety'
  with self.assertRaises(ValueError):self.run_fixture()
 def test_duplicate(self):
  self.x['source_records'][0]['id']='S2'
  with self.assertRaises(ValueError):self.run_fixture()
 def test_stale(self):
  self.x['source_records'][1]['observed_at']='2025-01-01';self.assertEqual(self.role('finance')['status'],'needs_data')
 def test_approval(self):
  r=self.run_fixture();self.assertFalse(r['action_allowed']);self.assertEqual(r['model_calls'],0);self.assertTrue(all(x['action']['status']=='pending_human_review' for x in r['pillar_results']))
 def test_repeat(self):self.assertEqual(self.run_fixture(),self.run_fixture())
 def test_cli(self):
  with tempfile.TemporaryDirectory() as d:
   cmd=[sys.executable,str(ROOT/'runner.py'),'--input',str(ROOT/'examples/pilot_input.json'),'--tenant',self.t,'--output',d]
   subprocess.run(cmd,check=True,capture_output=True)
   report=load(Path(d)/'report.json');self.assertEqual(report,self.run_fixture());self.assertEqual((Path(d)/'dashboard.html').read_text(),dashboard(report))
   subprocess.run(cmd,check=True,capture_output=True);self.assertEqual(load(Path(d)/'report.json'),report)
   self.assertNotEqual(subprocess.run(cmd+['--mode','live'],capture_output=True).returncode,0)
if __name__=='__main__':unittest.main()
