"""Seven Pillar offline review pilot. Standard library only; no model or network."""
from pathlib import Path
from datetime import date,timedelta
from decimal import Decimal,ROUND_HALF_UP
import json,argparse,hashlib,re,html
ROOT=Path(__file__).resolve().parent
ORDER=['leadership','finance','operations','marketing','hr','customer','compliance']
FIELDS={
'strategy':{'growth_requested':bool,'goal_revenue_cents':int},
'finance':{x:int for x in ('revenue_cents','direct_cost_cents','overhead_cents','cash_cents','monthly_net_outflow_cents','fixed_cost_cents','contribution_margin_bps')},
'operations':{x:int for x in ('backlog','backlog_target','cycle_days','cycle_target_days')},
'marketing':dict(qualified_leads=int,won_clients=int,spend_cents=int,attributed_gross_profit_cents=int,growth_requested=bool),
'hr':dict(capacity_hours=int,required_hours=int),
'customer':dict(open_complaints=int,response_hours=int,response_target_hours=int),
'compliance':dict(review_due=str,evidence_complete=bool)}
def safe_id(x):return type(x)==str and re.fullmatch('[A-Za-z0-9_-]{1,64}',x)
def iso(x):
 if type(x)!=str or not re.fullmatch(r'\d{4}-\d{2}-\d{2}',x):raise ValueError('Invalid ISO date')
 return date.fromisoformat(x)
def load(p):
 p=Path(p)
 if p.stat().st_size>100000:raise ValueError('Input too large')
 return json.loads(p.read_text())
def validate(inp,tenant):
 if not isinstance(inp,dict) or set(inp)!={'schema_version','tenant_id','data_mode','as_of','source_records'}:raise ValueError('Unexpected input shape')
 if inp['schema_version']!='1.0' or inp['data_mode']!='synthetic' or not safe_id(tenant) or inp['tenant_id']!=tenant or not tenant.startswith('fictional-'):raise ValueError('Synthetic tenant scope denied')
 asof=iso(inp['as_of']); seen=set(); records={}
 if type(inp['source_records'])!=list or len(inp['source_records'])>7:raise ValueError('Invalid records')
 for r in inp['source_records']:
  if type(r)!=dict or set(r)!={'id','tenant_id','section','observed_at','data'} or r['tenant_id']!=tenant or not safe_id(r['id']) or r['id'] in seen:raise ValueError('Invalid evidence scope or identity')
  s=r['section']; seen.add(r['id'])
  if s not in FIELDS or s in records or iso(r['observed_at'])>asof:raise ValueError('Invalid evidence section/date')
  d=r['data']
  if type(d)!=dict or not set(d)<=set(FIELDS[s]):raise ValueError('Unapproved fields')
  for k,v in d.items():
   if v is None:continue
   if type(v)!=FIELDS[s][k]:raise ValueError('Invalid field type')
   if type(v)==int and (abs(v)>10**12 or (v<0 and k not in ('monthly_net_outflow_cents','attributed_gross_profit_cents'))):raise ValueError('Numeric value out of range')
   if k=='contribution_margin_bps' and not 0<=v<=10000:raise ValueError('Invalid contribution margin')
   if k=='review_due':iso(v)
  if s=='marketing' and d.get('won_clients') is not None and d.get('qualified_leads') is not None and d['won_clients']>d['qualified_leads']:raise ValueError('Wins exceed lead count')
  records[s]=r
 return asof,records
def have(d,*keys):return all(d.get(k) is not None for k in keys)
def ratio(n,d,scale=1):
 return str((Decimal(n)*scale/Decimal(d)).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)) if d>0 else None
def finance(d):
 get=d.get;rev=get('revenue_cents');dc=get('direct_cost_cents');oh=get('overhead_cents')
 gp=rev-dc if have(d,'revenue_cents','direct_cost_cents') else None
 op=gp-oh if gp is not None and oh is not None else None
 return {'gross_profit_cents':gp,'gross_margin_pct':ratio(gp,rev,100) if gp is not None else None,'operating_profit_cents':op,'operating_margin_pct':ratio(op,rev,100) if op is not None else None,'cash_runway_months':ratio(get('cash_cents'),get('monthly_net_outflow_cents')) if have(d,'cash_cents','monthly_net_outflow_cents') else None,'break_even_revenue_cents':ratio(get('fixed_cost_cents'),get('contribution_margin_bps'),10000) if have(d,'fixed_cost_cents','contribution_margin_bps') else None}
def assess(inp,tenant):
 asof,records=validate(inp,tenant); results=[]
 for aid in ORDER:
  p=load(ROOT/'agents'/f'{aid}.json'); s=p['input_allowlist'][0]; r=records.get(s); d=r['data'] if r else {}; gaps=[k for k in FIELDS[s] if d.get(k) is None]; refs=[r['id']] if r else []
  metrics=dict(d); reason='Review current performance against target.'; action='Confirm baseline and approved target.'; measure=p['metrics']; health='review'; urgency='normal'
  if aid=='leadership':reason='Growth requested.' if d.get('growth_requested') else 'No documented expansion request.';action='Review capacity and cash before approving growth.'
  elif aid=='finance':
   metrics.update(finance(d)); runway=metrics['cash_runway_months'];health='risk' if runway is not None and Decimal(runway)<3 else 'review';reason='Cash runway below illustrative three-month threshold.' if health=='risk' else 'Review profit, margin and cash.';action='Reconcile costs and plan liquidity before expansion.'
   gaps += [k for k,v in metrics.items() if v is None and k not in gaps]
  elif aid=='operations':
   health='risk' if (have(d,'backlog','backlog_target') and d['backlog']>d['backlog_target']) or (have(d,'cycle_days','cycle_target_days') and d['cycle_days']>d['cycle_target_days']) else 'review';reason='Backlog or cycle time exceeds target.' if health=='risk' else reason;action='Map bottlenecks and assign human owners.'
  elif aid=='marketing':
   metrics['close_rate_pct']=ratio(d['won_clients'],d['qualified_leads'],100) if have(d,'won_clients','qualified_leads') else None
   metrics['cac_cents']=ratio(d['spend_cents'],d['won_clients']) if have(d,'spend_cents','won_clients') else None
   metrics['attributed_roi_pct']=ratio(d['attributed_gross_profit_cents']-d['spend_cents'],d['spend_cents'],100) if have(d,'spend_cents','attributed_gross_profit_cents') else None
   gaps += [k for k,v in metrics.items() if v is None and k not in gaps]
   reason='Expansion requested.' if d.get('growth_requested') else 'Review qualified leads and attribution.';action='Validate acquisition economics and draft follow-up plan only.'
  elif aid=='hr':
   metrics['capacity_gap_hours']=d['required_hours']-d['capacity_hours'] if have(d,'required_hours','capacity_hours') else None
   health='risk' if metrics['capacity_gap_hours'] is not None and metrics['capacity_gap_hours']>0 else 'review';reason='Required hours exceed capacity.' if health=='risk' else reason;action='Resolve staffing coverage through human review; no individual decisions.'
  elif aid=='customer':
   health='risk' if d.get('open_complaints',0)>0 or (have(d,'response_hours','response_target_hours') and d['response_hours']>d['response_target_hours']) else 'review';reason='Complaint or response delay requires review.' if health=='risk' else reason;action='Review service recovery and response target.'
  elif aid=='compliance':
   urgent=have(d,'review_due','evidence_complete') and not d['evidence_complete'] and iso(d['review_due'])<=asof+timedelta(days=7);health='risk' if urgent else 'review';urgency='urgent' if urgent else 'normal';reason='Internal evidence review due soon or overdue.' if urgent else 'Review internal evidence; no regulatory determination.';action='Escalate evidence gap to qualified reviewer.'
  stale=bool(r and (asof-iso(r['observed_at'])).days>30)
  if stale:gaps.append('fresh evidence (over 30 days old)')
  if gaps and health!='risk':health='unknown'
  results.append({'role_id':aid,'pillar':p['pillar'],'advisor':p['name'],'status':'needs_data' if gaps else 'ready_for_review','health':health,'evidence_ids':refs,'evidence_date':r['observed_at'] if r else None,'data_gaps':gaps,'metrics':metrics,'confidence':'limited' if gaps else 'fixture_only','finding':reason if r else 'No evidence supplied.','priority':urgency,'action':{'id':f'{tenant}-{aid}', 'owner_role':p['suggested_human_owner'],'backup_role':'CEO','due':(asof+timedelta(days=2 if urgency=='urgent' else 7)).isoformat(),'proposal':action,'baseline':metrics,'target':measure,'verification':'Human reviewer confirms source data and actual outcome','status':'pending_human_review'}})
 by={o['role_id']:o for o in results};growth=any(by[i]['metrics'].get('growth_requested') is True for i in ('leadership','marketing'))
 blockers=[i for i in ('finance','hr','operations','compliance') if by[i]['health'] in ('risk','unknown') or by[i]['status']=='needs_data']
 conflict=bool(growth and blockers)
 decision='HOLD expansion: review '+', '.join(blockers) if conflict else 'Review evidence; no action authorized.'
 if not growth and blockers:decision='Evidence or risk review required before growth assessment.'
 return {'schema_version':'1.0','tenant_id':tenant,'as_of':inp['as_of'],'mode':'deterministic_offline_NOT_AI','model_calls':0,'input_sha256':hashlib.sha256(json.dumps(inp,sort_keys=True,separators=(',',':')).encode()).hexdigest(),'pillar_results':results,'conflict':conflict,'blockers':blockers,'decision':decision,'action_allowed':False,'priority_order':[r['role_id'] for r in sorted(results,key=lambda r:(r['priority']!='urgent',r['health']!='risk',r['status']!='needs_data'))]}
def dashboard(report):
 h=html.escape
 cards=''.join('<section class="card"><h2>'+h(r['pillar'])+'</h2><p>'+h(r['advisor']+' · '+r['health'].upper())+'</p><p>'+h(r['finding'])+'</p><p><b>Evidence:</b> '+h(', '.join(r['evidence_ids']) or 'Missing')+' · '+h(r['evidence_date'] or 'Unknown')+'</p><p><b>Gaps:</b> '+h(', '.join(r['data_gaps']) or 'None in fixture')+'</p><details><summary>Metrics / action</summary><pre>'+h(json.dumps(r['metrics'],indent=2))+'</pre><p>'+h(r['action']['proposal']+' | '+r['action']['owner_role']+' | '+r['action']['due'])+'</p></details></section>' for r in report['pillar_results'])
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>Green Diamond | Seven Pillars</title><style>body{font:16px system-ui;color:#18322a;margin:0;background:#f7faf7}header{background:white;padding:2rem;border-bottom:5px solid #70d43a}main{padding:1.5rem;max-width:1200px;margin:auto}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:1rem}.card{background:white;border:1px solid #dce7da;border-top:4px solid #36a46b;border-radius:10px;padding:1rem}h1{margin-top:0}h2{font-size:1.2rem}pre{white-space:pre-wrap;overflow-wrap:anywhere}aside{background:#fff2bd;padding:1rem;border-radius:10px;margin-bottom:1.2rem}@media print{.card{break-inside:avoid}details{display:block}}</style><header><p>GREEN DIAMOND · PRIVATE REVIEW</p><h1>Seven Pillar Advisors</h1><p>Offline synthetic diagnostic, not live AI. No actions executed.</p></header><main><aside><b>Decision:</b> '+h(report['decision'])+'<br>Tenant: '+h(report['tenant_id'])+' · '+h(report['as_of'])+'</aside><div class="grid">'+cards+'</div></main></html>'
def main():
 p=argparse.ArgumentParser();p.add_argument('--input',required=True);p.add_argument('--tenant',required=True);p.add_argument('--output',required=True);p.add_argument('--mode',choices=['offline'],default='offline');a=p.parse_args()
 report=assess(load(a.input),a.tenant);out=Path(a.output);out.mkdir(parents=True,exist_ok=True);(out/'report.json').write_text(json.dumps(report,indent=2)+'\n');(out/'dashboard.html').write_text(dashboard(report));print('Offline review only: 7 roles, 0 model calls, no action authorized.')
if __name__=='__main__':main()
