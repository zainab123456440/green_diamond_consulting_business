"""Convert a saved run into a compact, review-only dashboard payload."""
import argparse,json,pathlib
if __package__:
    from . import runner
else:
    import runner
def build(run):
    records=run['agents']
    ids=[r['agent_id'] for r in records]
    if len(set(ids))!=len(ids) or any(a not in runner.ORDER for a in ids):raise ValueError('Invalid role IDs')
    return {
      'schema_version':'1.0','workspace_id':run['workspace_id'],'run_id':run['run_id'],
      'as_of':run['as_of'],'started_at':run['started_at'],'finished_at':run.get('finished_at'),
      'execution_mode':run['execution_mode'],'input_data_mode':run['input_data_mode'],
      'run_status':run.get('run_status','in_progress'),
      'outbound_actions_enabled':False,
      'approval_state':'review_only',
      'agent_statuses':[{ 'agent_id':r['agent_id'],'name':r['name'],'execution_status':r['execution_status'],
        'review_status':r['approval_status'],'output_status':(r.get('output') or {}).get('status'),
        'summary':(r.get('output') or {}).get('summary'),
        'deliverables':(r.get('output') or {}).get('deliverables',[]),
        'gaps':(r.get('output') or {}).get('data_gaps',[]),
        'error':r.get('error'),'finished_at':r.get('finished_at')} for r in records],
      'not_run':[a for a in runner.ORDER if a not in ids],
      'social_metrics':[], # Never copy unverified text into numeric charts
      'social_metrics_state':'not_connected',
      'usage':run.get('usage_totals',{}),'usage_complete':run.get('usage_complete',False),
      'notice':'Drafts only; no posting, sending, purchasing, or scheduling. Synthetic input does not prove actual activity.'}
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('run');ap.add_argument('output')
    a=ap.parse_args()
    runner.atomic_write(pathlib.Path(a.output),build(runner.read(a.run)))
    print(a.output)
