"""Read-only v2 deterministic advisor coordination. No external connection or model."""
from datetime import timedelta
from decimal import Decimal
from copy import deepcopy
import json, argparse
from pathlib import Path
if __package__:
    from . import runner
else:
    import runner
NAMES=dict(zip(runner.ORDER,['Victoria','Gabriel','Daniel','Lucía','Adriana','Emilia','Sebastián']))
# Each proposed milestone includes a measurable target, not execution authority.
PLANS={
'leadership':('CEO','Review growth decision and document approved priorities','growth_requested',False,'Review growth decision; record evidence and approval only','Revisar decisión de crecimiento; documentar evidencia y aprobación'),
'finance':('Finance Lead','Reconcile source totals and independently review liquidity','cash_runway_months','3.00','Reconcile bank/ledger and 13-week cash plan before expansion','Conciliar banco y libro contable y revisar flujo de caja de 13 semanas'),
'operations':('Operations Director','Assign queue owners and fix process bottleneck','backlog',None,'Assign owners, backup and dated bottleneck recovery','Asignar responsables, suplentes y plan de recuperación'),
'marketing':('Growth Lead','Verify acquisition attribution and avoid unapproved spend','close_rate_pct',None,'Validate acquisition economics and draft approved follow-up plan','Validar economía de adquisición y preparar seguimiento aprobado'),
'hr':('HR Lead','Reconcile aggregate staffing hours and coverage','capacity_gap_hours',0,'Review permitted aggregate capacity; route hiring decisions to human','Revisar capacidad agregada; decisiones de contratación a una persona'),
'customer':('Client Success Lead','Resolve complaints and meet documented response target','response_hours',None,'Assign service recovery and confirm customer acceptance','Asignar recuperación del servicio y confirmar aceptación'),
'compliance':('Independent Compliance Reviewer','Review evidence and document hold or clearance','evidence_complete',True,'Confirm current evidence with qualified reviewer; no legal determination','Confirmar evidencia vigente con revisor calificado; sin decisión legal')}
def evaluate(inp,tenant,industry,language='en',reconciliation=None,budget=None):
 if industry not in ('home_care','construction','hospitality','consulting'):raise ValueError('Unknown industry')
 if language not in ('en','es'):raise ValueError('Language unsupported')
 # Fix legacy nullable customer input without touching preserved v1 code.
 src=deepcopy(inp);_,records=runner.validate(src,tenant)
 if records.get('customer',{}).get('data',{}).get('open_complaints') is None:
  rec=records.get('customer')
  if rec: rec['data'].pop('open_complaints',None)
 base=runner.assess(src,tenant)
 # Reconciliation is a synthetic separate evidence record, never a model calculation.
 f=records.get('finance',{}).get('data',{})
 required=('ledger_revenue_cents','ledger_direct_cost_cents','ledger_overhead_cents','observed_at','tenant_id','id')
 recon_ok=False;recon_gap='No independent reconciliation evidence'
 if reconciliation is not None:
  if set(reconciliation)!=set(required) or reconciliation['tenant_id']!=tenant or not runner.safe_id(reconciliation['id']):raise ValueError('Reconciliation scope denied')
  d=runner.iso(reconciliation['observed_at']); now=runner.iso(src['as_of'])
  if d>now:raise ValueError('Future reconciliation')
  for k in required[:3]:
   if type(reconciliation[k])!=int or not 0<=reconciliation[k]<=10**12:raise ValueError('Invalid reconciliation value')
  recon_ok=(now-d).days<=30 and all(f.get(k)==reconciliation['ledger_'+k] for k in ('revenue_cents','direct_cost_cents','overhead_cents'))
  recon_gap=None if recon_ok else 'Ledger mismatch or stale reconciliation'
 # No budget or approval object can authorize action in offline mode.
 if budget is not None:
  if set(budget)!={'tenant_id','requested_cents','approved_limit_cents','human_approval'} or budget['tenant_id']!=tenant or type(budget['human_approval'])!=bool or any(type(budget[k])!=int or not 0<=budget[k]<=10**12 for k in ('requested_cents','approved_limit_cents')):raise ValueError('Invalid budget scope')
 budget_hold=budget is None or not budget['human_approval'] or budget['requested_cents']>budget['approved_limit_cents']
 asof=runner.iso(src['as_of']); roles=[]
 for b in base['pillar_results']:
  aid=b['role_id']; owner,task,metric,target,en,es=PLANS[aid]; data=b['metrics']
  if aid=='operations':target=data.get('backlog_target')
  if aid=='customer':target=data.get('response_target_hours')
  if aid=='marketing':target=None # goals must be approved, not invented
  if aid=='finance' and not recon_ok:
   b['data_gaps'].append(recon_gap);b['status']='needs_data';b['confidence']='limited'
  deps={'leadership':['finance','operations','hr','compliance'],'marketing':['finance','operations','compliance'],'operations':['hr'],'finance':[],'hr':[],'customer':['operations'],'compliance':[]}[aid]
  evidence=[{'id':e,'date':b['evidence_date'],'locator':'fixture://'+tenant+'/'+e} for e in b['evidence_ids']]
  if aid=='finance' and reconciliation:evidence.append({'id':reconciliation['id'],'date':reconciliation['observed_at'],'locator':'fixture://'+tenant+'/'+reconciliation['id']})
  milestones=[{'day':day,'due':(asof+timedelta(days=day)).isoformat(),'owner':owner,'phase':phase,'status':'proposed_not_executed'} for day,phase in [(7,'diagnose'),(30,'implement'),(60,'measure'),(90,'verify')]]
  roles.append({'advisor':NAMES[aid],'role_id':aid,'health':b['health'],'status':b['status'],'metrics':data,'evidence':evidence,'gaps':b['data_gaps'],'owner':owner,'deadline':b['action']['due'],'priority':'P0' if b['priority']=='urgent' else 'P1' if b['health']=='risk' or b['data_gaps'] else 'P2','dependencies':deps,'recommendation':es if language=='es' else en,'metric':metric,'baseline':data.get(metric),'target':target,'outcome_actual':None,'outcome_status':'not_verified','milestones':milestones,'approval_status':'pending_human_review'})
 blockers=set(base['blockers'])
 if not recon_ok:blockers.add('finance')
 conflict=any(r['metrics'].get('growth_requested') is True for r in roles) and bool(blockers or budget_hold)
 return {'language':language,'industry':industry,'tenant_id':tenant,'as_of':src['as_of'],'mode':'deterministic_fixture_only','model_calls':0,'actual_live_outcomes':0,'roles':roles,'conflict':conflict,'blockers':sorted(blockers),'budget_hold':budget_hold,'reconciled':recon_ok,'action_allowed':False,'decision':('DETENER expansión; revisión humana requerida' if language=='es' else 'HOLD expansion; human review required') if conflict else ('Revisión humana; ninguna acción autorizada' if language=='es' else 'Human review; no action authorized')}
