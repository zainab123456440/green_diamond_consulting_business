from pathlib import Path
from copy import deepcopy
import json
if __package__:
    from . import governance as g, sector, runner
else:
    import governance as g,sector,runner
P=Path('.');out=P/'evidence'/'governance';out.mkdir(exist_ok=True)
# Two dated fixture snapshots and independent subsequent period outcome receipts for each role.
outcomes={
'home_care':[(9,10),(9600000,10000000),(19,20),(12,40),(20,20),(15,16),(10,10)],
'construction':[(8,10),(17400000,18000000),(19,20),(1,10),(10,10),(4,5),(8,8)],
'hospitality':[(11,12),(14800000,15000000),(19,20),(14,40),(19,20),(20,20),(9,10)],
'consulting':[(9,9),(6700000,7000000),(19,20),(11,50),(15,15),(10,10),(7,7)]}
manifest={'classification':'synthetic_only','schema':1,'snapshots':{}}
for industry in g.INDUSTRIES:
 current=json.loads((P/'evidence'/'sector'/f'{industry}_input.json').read_text())
 # preserve original v3 sources; new distinct outcome receipts named by role.
 current['receipts']={}
 for role,(a,b) in zip(g.ROLES,outcomes[industry]):
  n,d,*_=sector.SPEC[role]
  cur=current['aggregates'][role]
  current['receipts'][role]=dict(id='OUT-'+role,tenant_id=cur['tenant_id'],role_id=role,observed_at='2026-12-25',period_start='2026-11-25',period_end='2026-12-24',data={n:a,d:b},baseline_id=cur['id'],reviewer_role='independent-fixture-reviewer',independent_review=True)
 previous=deepcopy(current);previous['base']['as_of']='2026-12-19';previous['receipts']={}
 for row in previous['base']['source_records']:row['observed_at']='2026-12-18'
 previous['reconciliation']['observed_at']='2026-12-18'
 # Same 30-day cohort corrections in previous snapshot; NOT a subsequent outcome.
 for r in previous['aggregates'].values():
  n,d,*_=sector.SPEC[r['role_id']]
  a=r['data'][n];r['data'][n]=max(0,a-(100000 if r['role_id']=='finance' else 1))
  r['observed_at']='2026-11-27'
 manifest['snapshots'][industry]={}
 for name,src in [('current',current),('previous',previous)]:
  file=f'{industry}_{name}.json';raw=(json.dumps(src,indent=2,ensure_ascii=False)+'\n').encode();(out/file).write_bytes(raw)
  manifest['snapshots'][industry][name]={'file':file,'sha256':g.sha(raw),'bytes':len(raw),'snapshot_date':src['base']['as_of'],'source_owner':'fixture-source-owner','data_mode':'synthetic'}
(out/'manifest.json').write_text(json.dumps(manifest,indent=2))
svc=g.ReviewService()
for industry in g.INDUSTRIES:
 for lang in ('en','es'):
  c,m=svc.sources.evaluate(industry,'current',lang)
  t=svc.auth.mint_test(f'fixture-{industry}-leadership')
  execview=svc.get(t,'executive',lang);mon=svc.get(t,'monitor',lang)
  bundle={'executive_summary':execview,'executive_monitor':mon,'role_diagnostics':[]}
  for role in g.ROLES:
   tk=svc.auth.mint_test(f'fixture-{industry}-{role}')
   row=svc.get(tk,'role',lang)
   p,_=svc.sources.evaluate(industry,'previous',lang)
   # separate full role monitoring fixture output (leadership also gets narrow own role comparison)
   row['own_monitor']=g.monitoring(c,p,'2026-12-27',role,lang)
   bundle['role_diagnostics'].append(row)
  (out/f'{industry}_{lang}_review.json').write_text(json.dumps(bundle,indent=2,ensure_ascii=False))
  print(industry,lang,'roles',len(bundle['role_diagnostics']),'outcomes',c['verified_synthetic_outcomes'],'actual',c['actual_live_outcomes'])
