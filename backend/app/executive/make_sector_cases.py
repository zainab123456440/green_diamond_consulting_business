from pathlib import Path
import json
if __package__:
    from . import sector, runner
else:
    import sector,runner
P=Path('.');out=P/'evidence'/'sector';out.mkdir(exist_ok=True)
# All values are fictional; 30-day comparable periods. Industry-specific details are not real company records.
cases={
'home_care':[(8,10),(9400000,10000000),(16,20),(11,40),(19,20),(14,16),(8,10)],
'construction':[(9,10),(17000000,18000000),(7,10),(2,10),(9,10),(3,5),(8,8)],
'hospitality':[(10,12),(14700000,15000000),(97,100),(12,40),(20,20),(18,20),(10,10)],
'consulting':[(8,9),(6500000,7000000),(18,20),(10,50),(15,15),(9,10),(6,7)]}
for industry,values in cases.items():
 path=P/'examples'/f'{industry}.json'
 if not path.exists():
  base=runner.load(P/'examples'/'home_care.json');t='fictional-consulting';base['tenant_id']=t
  for row in base['source_records']:
   row['tenant_id']=t
   if row['section']=='finance':row['data'].update(revenue_cents=7000000,direct_cost_cents=3200000,overhead_cents=2000000,cash_cents=3000000,monthly_net_outflow_cents=1000000,fixed_cost_cents=2000000,contribution_margin_bps=5400)
  path.write_text(json.dumps(base,indent=2))
 inp=runner.load(path);t=inp['tenant_id']
 # V3 actually differentiates core indicators, rather than reusing all shared pilot numbers.
 updates={
 'home_care':{},
 'construction':{'strategy':{'goal_revenue_cents':20000000},'operations':{'backlog':5,'backlog_target':8,'cycle_days':4,'cycle_target_days':5},'hr':{'capacity_hours':420,'required_hours':465},'customer':{'open_complaints':3,'response_hours':36,'response_target_hours':24}},
 'hospitality':{'strategy':{'goal_revenue_cents':11200000},'finance':{'cash_cents':2400000,'monthly_net_outflow_cents':800000},'operations':{'backlog':9,'backlog_target':4,'cycle_days':7,'cycle_target_days':3},'hr':{'capacity_hours':260,'required_hours':250},'customer':{'open_complaints':2,'response_hours':18,'response_target_hours':24}},
 'consulting':{'strategy':{'goal_revenue_cents':8500000},'operations':{'backlog':4,'backlog_target':3,'cycle_days':6,'cycle_target_days':5},'marketing':{'qualified_leads':50,'won_clients':10,'spend_cents':180000,'attributed_gross_profit_cents':820000},'hr':{'capacity_hours':160,'required_hours':155},'customer':{'open_complaints':0,'response_hours':20,'response_target_hours':24}}}
 for row in inp['source_records']:row['data'].update(updates[industry].get(row['section'],{}))
 path.write_text(json.dumps(inp,indent=2))
 aggregates={}
 for i,(role,(a,b)) in enumerate(zip(runner.ORDER,values)):
  n,d,*_=sector.SPEC[role];aggregates[role]=dict(id='AGG'+str(i+1),tenant_id=t,role_id=role,observed_at='2026-11-24',period_start='2026-10-26',period_end='2026-11-24',data={n:a,d:b})
 # Align baseline end/observed date to within 30 days and make an independent subsequent 30-day period.
 # As-of Dec 26; baseline observed Nov 27, cycle dates Oct 26-Nov 24; source freshness by observation date.
 for a in aggregates.values():a['observed_at']='2026-11-27'
 f=next(x['data'] for x in inp['source_records'] if x['section']=='finance')
 recon=dict(id='REC1',tenant_id=t,observed_at='2026-12-25',**{'ledger_'+k:f[k] for k in ('revenue_cents','direct_cost_cents','overhead_cents')})
 # Only one role receives a distinct verified synthetic subsequent-period result: operations.
 role='operations';n,d,*_=sector.SPEC[role]
 receipts={role:dict(id='OUT1',tenant_id=t,role_id=role,observed_at='2026-12-25',period_start='2026-11-25',period_end='2026-12-24',data={n:19,d:20},baseline_id=aggregates[role]['id'],reviewer_role='independent-fixture-reviewer',independent_review=True)}
 (out/f'{industry}_input.json').write_text(json.dumps(dict(base=inp,aggregates=aggregates,reconciliation=recon,receipts=receipts),indent=2))
 for lang in ['en','es']:
  report=sector.evaluate(inp,t,industry,aggregates,lang,recon,outcomes=receipts)
  (out/f'{industry}_{lang}.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
 print(industry,report['roles'][1]['metrics']['operating_profit_cents'],report['verified_synthetic_outcomes'],report['actual_live_outcomes'],report['blockers'])
