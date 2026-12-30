import sys,tempfile,unittest,copy,json,pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT.parent.parent))
from app.workforce import runner, dashboard_export
class CoreTests(unittest.TestCase):
    def setUp(self):
        self.inp=runner.read(ROOT/'examples/pilot_input.json')
        self.know=runner.read(ROOT/'knowledge/green_diamond.json')
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
    def execute(self,**kw):return runner.run(self.inp,self.know,output=self.tmp.name,**kw)
    def test_nine_agents(self):
        path,r=self.execute()
        self.assertEqual(r['run_status'],'completed');self.assertEqual(len(r['agents']),9)
        self.assertEqual(r['api_attempts'],0);self.assertEqual(r['approval_state'],'review_only')
        self.assertFalse(r['outbound_actions_enabled']);self.assertEqual(runner.read(path),r)
        self.assertTrue(all(a['approval_status']=='pending_review' for a in r['agents']))
        self.assertIn('SYNTHETIC',r['agents'][0]['artifact_label'])
    def test_three_pilot(self):
        _,r=self.execute(selection='pilot')
        self.assertEqual([a['agent_id'] for a in r['agents']],runner.PILOT)
        self.assertIn('research=completed',r['agents'][-1]['output']['deliverables'][0]['body'])
    def test_no_data_is_explicit(self):
        self.inp['source_records']=[]
        _,r=self.execute()
        self.assertTrue(all(a['output']['status']=='needs_data' for a in r['agents']))
        self.assertTrue(all(a['approval_status']=='not_applicable' for a in r['agents']))
    def test_workspace_mismatch_rejected(self):
        self.inp['workspace_id']='other'
        with self.assertRaises(ValueError):self.execute()
    def test_path_traversal_rejected(self):
        self.inp['workspace_id']='../other';self.know['workspace_id']='../other'
        with self.assertRaises(ValueError):self.execute()
    def test_sensitive_classification_rejected(self):
        self.inp['classification']='sensitive_patient_data'
        with self.assertRaises(ValueError):self.execute()
    def test_live_requires_authorization(self):
        self.inp['data_mode']='authorized_observations'
        with self.assertRaises(ValueError):self.execute()
    def test_fixture_refuses_actual_data(self):
        self.inp['data_mode']='authorized_observations';self.inp['owner_authorized']=True
        with self.assertRaises(ValueError):self.execute()
    def test_live_requires_key_model(self):
        with self.assertRaises(ValueError):self.execute(mode='live')
    def test_duplicate_source_rejected(self):
        self.inp['source_records'].append(copy.deepcopy(self.inp['source_records'][0]))
        with self.assertRaises(ValueError):self.execute()
    def test_invalid_sources_rejected(self):
        o=runner.fixture(runner.read(ROOT/'agents/research.json'),{'data_mode':'synthetic','source_records':[self.inp['source_records'][1]]},{'S2'})
        o['deliverables'][0]['source_ids']=['invented']
        with self.assertRaises(ValueError):runner.check_result(o,{'S2'})
    def test_budget_and_failure_blocks_downstream(self):
        calls=[]
        def standin(profile,ctx,refs,model,key,max_tokens):
            calls.append(profile['id'])
            if profile['id']=='research':raise RuntimeError('test failure')
            return runner.fixture(profile,ctx,refs),{'input_tokens':10,'output_tokens':4,'total_tokens':14},'test-id'
        path,r=self.execute(selection='pilot',mode='live',model='test-model',key='test-key',max_calls=2,provider=standin)
        self.assertEqual(calls,['research','coordinator'])
        self.assertEqual([a['execution_status'] for a in r['agents']],['failed','blocked','completed'])
        self.assertFalse(r['usage_complete']);self.assertEqual(r['api_attempts'],2)
        self.assertNotIn('test-key',path.read_text())
    def test_call_cap(self):
        def standin(profile,ctx,refs,model,key,max_tokens):
            return runner.fixture(profile,ctx,refs),{'input_tokens':10,'output_tokens':4,'total_tokens':14},'test-id'
        _,r=self.execute(mode='live',model='test-model',key='test-key',max_calls=1,provider=standin)
        self.assertEqual(r['api_attempts'],1)
        self.assertEqual(r['run_status'],'partial')
    def test_source_isolation(self):
        profile=runner.read(ROOT/'agents/analytics.json')
        ctx,refs=runner.payload_for(profile,self.inp,self.know,[])
        self.assertEqual(refs,{'S3','S6'})
    def test_export_preserves_demo_and_not_run(self):
        _,r=self.execute(selection='pilot')
        d=dashboard_export.build(r)
        self.assertEqual(d['input_data_mode'],'synthetic')
        self.assertEqual(len(d['not_run']),6)
        self.assertEqual(d['social_metrics'],[])
        self.assertEqual(d['social_metrics_state'],'not_connected')
    def test_changed_fixture_has_no_false_metrics(self):
        self.inp['source_records'][2]['data']['current']=99999
        _,r=self.execute()
        a=next(a for a in r['agents'] if a['agent_id']=='analytics')
        self.assertEqual(a['output']['status'],'needs_data')
        self.assertEqual(a['output']['deliverables'],[])
    def test_response_parse(self):
        o={'summary':'test','status':'needs_data','deliverables':[],'data_gaps':['missing'],'recommended_actions':[],'warnings':[]}
        actual, usage, rid=runner.openai_response_parse({'status':'completed','id':'id_test','output':[{'type':'message','content':[{'type':'output_text','text':json.dumps(o)}]}],'usage':{'input_tokens':10,'output_tokens':4,'total_tokens':14}})
        self.assertEqual(o,actual);self.assertEqual(usage['total_tokens'],14);self.assertEqual(rid,'id_test')
        with self.assertRaises(ValueError):runner.openai_response_parse({'status':'incomplete'})
        with self.assertRaises(ValueError):runner.openai_response_parse({'status':'completed','output':[{'type':'message','content':[{'type':'refusal'}]}]})
if __name__=='__main__':unittest.main()
