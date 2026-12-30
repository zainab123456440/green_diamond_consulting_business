"""Build a review-only owner briefing from saved run evidence, not model assertions."""
import argparse, pathlib, json
from collections import Counter
if __package__:
    from . import runner
else:
    import runner
def build(run):
    ids=[a['agent_id'] for a in run['agents']]
    if len(set(ids))!=len(ids) or any(a not in runner.ORDER for a in ids):raise ValueError('Invalid agent IDs')
    if run.get('outbound_actions_enabled') is not False:raise ValueError('Outbound scope not permitted')
    status={r['agent_id']:r['execution_status'] for r in run['agents']}
    counts=Counter(status.values())
    drafts=[];gaps=[]
    for r in run['agents']:
        if r['execution_status']!='completed':
            gaps.append({'agent_id':r['agent_id'],'reason':r.get('error') or r['execution_status']})
            continue
        o=r.get('output') or {}
        for reason in o.get('data_gaps',[]):gaps.append({'agent_id':r['agent_id'],'reason':reason})
        for n,x in enumerate(o.get('deliverables',[]),1):
            drafts.append({'draft_id':f"{run['run_id']}:{r['agent_id']}:{n}", 'agent_id':r['agent_id'],
                'title':x['title'],'language':x['language'],'source_ids':x['source_ids'],
                'review_state':'pending_review','action':'review_draft_only','can_publish':False})
    remaining=[x for x in runner.ORDER if x not in status]
    return {'schema_version':'1.0','workspace_id':run['workspace_id'],'run_id':run['run_id'],
        'source_as_of':run['as_of'],'started_at':run['started_at'],'finished_at':run.get('finished_at'),
        'execution_mode':run['execution_mode'],'input_data_mode':run['input_data_mode'],'counts':dict(counts),
        'not_run':remaining,'review_queue':drafts,'gaps_and_failures':gaps,
        'social_metrics_state':'not_connected','outbound_actions_enabled':False,
        'api_attempts':run['api_attempts'],'usage_complete':run.get('usage_complete',False),
        'usage_totals':run.get('usage_totals',{}),
        'owner_decisions':['Review pending drafts; do not publish from this queue.','Resolve listed gaps using authorized evidence only.','Confirm real data and integration separately.'],
        'notice':'Review-only report based on stored run record. Fixture is deterministic, not live AI. No external action or actual social metrics.'}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('run');p.add_argument('out');a=p.parse_args()
    runner.atomic_write(pathlib.Path(a.out),build(runner.read(a.run)))
