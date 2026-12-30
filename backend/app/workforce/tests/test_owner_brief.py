import pathlib,sys,tempfile,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
sys.path.insert(0,str(ROOT.parent.parent))
from app.workforce import runner, owner_brief
class BriefTests(unittest.TestCase):
    def setUp(self):
        self.inp=runner.read(ROOT/'examples/pilot_input.json')
        self.know=runner.read(ROOT/'knowledge/green_diamond.json')
        self.tm=tempfile.TemporaryDirectory();self.addCleanup(self.tm.cleanup)
    def execute(self,**kw):
        return runner.run(self.inp,self.know,output=self.tm.name,**kw)[1]
    def test_nine_status_and_queue(self):
        b=owner_brief.build(self.execute())
        self.assertEqual(b['counts'],{'completed':9});self.assertEqual(b['not_run'],[])
        self.assertEqual(len(b['review_queue']),9)
        self.assertTrue(all(x['review_state']=='pending_review' and not x['can_publish'] for x in b['review_queue']))
        self.assertEqual(b['social_metrics_state'],'not_connected');self.assertEqual(b['api_attempts'],0)
    def test_three_not_run(self):
        b=owner_brief.build(self.execute(selection='pilot'))
        self.assertEqual(len(b['not_run']),6);self.assertEqual(len(b['review_queue']),3)
    def test_partial_failures_not_hidden(self):
        def provider(p,c,r,*a):
            if p['id']=='research':raise RuntimeError('expected test failure')
            return runner.fixture(p,c,r),{'input_tokens':1,'output_tokens':1,'total_tokens':2},'MOCK'
        b=owner_brief.build(self.execute(selection='pilot',mode='live',model='MOCK',key='MOCK',provider=provider))
        self.assertEqual(b['counts'],{'failed':1,'blocked':1,'completed':1})
        self.assertEqual(len(b['review_queue']),1)
        self.assertTrue({'research','copy'}<={x['agent_id'] for x in b['gaps_and_failures']})
        self.assertFalse(b['usage_complete'])
    def test_empty_input(self):
        self.inp['source_records']=[]
        b=owner_brief.build(self.execute())
        self.assertEqual(b['review_queue'],[]);self.assertEqual(len(b['gaps_and_failures']),9)
    def test_bad_scope_rejected(self):
        r=self.execute();r['outbound_actions_enabled']=True
        with self.assertRaises(ValueError):owner_brief.build(r)
if __name__=='__main__':unittest.main()
