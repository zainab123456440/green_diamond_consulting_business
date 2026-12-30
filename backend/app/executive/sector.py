"""V3 additive read-only, synthetic-only industry diagnostics and bounded model adapter.
No credentials, external connections, production data or executable actions."""
from copy import deepcopy
from datetime import timedelta
from decimal import Decimal
import json,hashlib
from pathlib import Path
if __package__:
    from . import runner, executive
else:
    import runner, executive

# Role-specific allowed aggregate counts; values are period-wide, same scope and source date.
# Each ratio source must have integer numerator <= denominator; preserve unknown.
SPEC={
'leadership':('milestones_completed','milestones_due','execution_pct','Milestones on time','Hitos a tiempo'),
'finance':('collected_cents','invoiced_cents','collection_pct','Collected / invoiced','Cobrado / facturado'),
'operations':('units_on_time','units_due','delivery_pct','On-time delivery','Entrega puntual'),
'marketing':('qualified_conversions','qualified_inquiries','conversion_pct','Qualified conversion','Conversión calificada'),
'hr':('covered_critical_shifts','required_critical_shifts','coverage_pct','Critical coverage','Cobertura crítica'),
'customer':('issues_closed_on_time','issues_due','service_pct','Timely issue resolution','Resolución puntual'),
'compliance':('reviewed_releases','regulated_releases','review_pct','Independent review coverage','Cobertura de revisión independiente')}
SECTOR={
'home_care':('approved cases / due licensing or survey milestones','collected engagement invoices','case milestones','qualified consultations','critical delivery shifts','support cases','regulated case-release reviews'),
'construction':('job plan milestones','job invoices','completed-by-date jobs','qualified bid inquiries','critical field shifts','job-defect tickets','required project-release reviews'),
'hospitality':('operational action milestones','invoiced catering and account collections','service orders due','qualified event inquiries','critical service shifts','guest concerns','required safety/process reviews'),
'consulting':('client plan milestones','engagement invoices','consulting deliverables','qualified discovery inquiries','delivery coverage shifts','client support issues','required sensitive-release reviews')}
THRESHOLDS={'leadership':'90.00','finance':'95.00','operations':'90.00','marketing':'20.00','hr':'100.00','customer':'90.00','compliance':'100.00'}
LABEL={
'leadership':('Prioritize verified delivery before adding commitments.','Priorizar la entrega verificada antes de asumir más compromisos.'),
'finance':('Reconcile collections, invoices and profit with Finance before expanding.','Conciliar cobros, facturas y utilidad con Finanzas antes de ampliar.'),
'operations':('Assign one recovery owner and deadline for late units.','Asignar responsable y fecha a cada unidad atrasada.'),
'marketing':('Review qualified conversion and attributable cost; do not commit spending.','Revisar conversión calificada y costo atribuible; no comprometer gastos.'),
'hr':('Close aggregate critical coverage gaps; humans approve staffing.','Cerrar brechas de cobertura crítica; las personas aprueban dotación.'),
'customer':('Review overdue issues and confirm verified resolution.','Revisar incidencias vencidas y confirmar resolución verificada.'),
'compliance':('Hold unreviewed regulated releases and obtain independent approval.','Retener entregas reguladas sin revisión y obtener aprobación independiente.')}
def _scope(obj,tenant,role,asof):
 if type(obj)!=dict or obj.get('tenant_id')!=tenant or obj.get('role_id')!=role or not runner.safe_id(obj.get('id')):raise ValueError('Evidence scope denied')
 if not runner.safe_id(tenant) or not tenant.startswith('fictional-') or role not in SPEC:raise ValueError('Scope denied')
 d=runner.iso(obj.get('observed_at'))
 if d>asof:raise ValueError('Future evidence')
 return d
def _counts(obj,role,key='data'):
 n,d,*_=SPEC[role];data=obj[key]
 if type(data)!=dict or set(data)!={n,d}:raise ValueError('Field allowlist denied')
 for k in (n,d):
  x=data[k]
  if x is not None and (type(x)!=int or x<0 or x>10**12):raise ValueError('Invalid aggregate')
 if data[n] is not None and data[d] is not None and data[n]>data[d]:raise ValueError('Numerator exceeds denominator: reconciliation required')
 return data[n],data[d]
def role_metric(record,tenant,role,asof,industry,language='en'):
 if industry not in SECTOR or role not in SPEC or language not in ('en','es'):raise ValueError('Unsupported scope')
 n,d,key,en,es=SPEC[role];result={'role_id':role,'metric_key':key,'label':es if language=='es' else en,'industry_measure':SECTOR[industry][runner.ORDER.index(role)],'target_pct':THRESHOLDS[role],'target_basis':'proposed_fixture_threshold_not_approved','value_pct':None,'evidence':None,'gaps':[],'status':'needs_data'}
 if record is None:result['gaps']=['missing role aggregate'];return result
 if set(record)!={'id','tenant_id','role_id','observed_at','period_start','period_end','data'}:raise ValueError('Unexpected aggregate record')
 observed=_scope(record,tenant,role,asof);p0,p1=runner.iso(record['period_start']),runner.iso(record['period_end'])
 if p0>p1 or p1>observed or (p1-p0).days!=29:raise ValueError('Invalid 30-day period')
 a,b=_counts(record,role);result['numerator']=a;result['denominator']=b
 result['evidence']={'id':record['id'],'date':record['observed_at'],'locator':'fixture://'+tenant+'/'+record['id'],'period_start':record['period_start'],'period_end':record['period_end'],'sha256':hashlib.sha256(json.dumps(record,sort_keys=True).encode()).hexdigest()}
 if (asof-observed).days>30:result['gaps'].append('stale aggregate evidence')
 if a is None or b is None:result['gaps'].append('missing count')
 elif b==0:result['gaps'].append('zero denominator')
 else:
  result['value_pct']=runner.ratio(a,b,100)
 if not result['gaps']:result['status']='risk' if Decimal(result['value_pct'])<Decimal(result['target_pct']) else 'fixture_target_met'
 return result

def verify_outcome(receipt,record,tenant,role,asof,industry):
 """Independent synthetic evidence only; no claim of actual outcomes or executed actions."""
 out={'status':'not_verified','actual_live_outcome':None,'fixture_measured_pct':None,'fixture_target_met':None}
 if receipt is None:return out
 fields={'id','tenant_id','role_id','observed_at','period_start','period_end','data','baseline_id','reviewer_role','independent_review'}
 if type(receipt)!=dict or set(receipt)!=fields or record is None:raise ValueError('Invalid outcome receipt')
 _scope(receipt,tenant,role,asof)
 if receipt['id']==record['id'] or receipt['baseline_id']!=record['id'] or receipt['reviewer_role']!='independent-fixture-reviewer' or receipt['independent_review'] is not True:raise ValueError('Independent evidence required')
 if runner.iso(receipt['period_start'])<=runner.iso(record['period_end']):raise ValueError('Outcome period overlaps baseline')
 data={k:v for k,v in receipt.items() if k not in ('baseline_id','reviewer_role','independent_review')}
 m=role_metric(data,tenant,role,asof,industry)
 if m['status']=='needs_data':return out
 baseline=role_metric(record,tenant,role,asof,industry)
 delta=None if baseline['value_pct'] is None or baseline['status']=='needs_data' else str((Decimal(m['value_pct'])-Decimal(baseline['value_pct'])).quantize(Decimal('0.01')))
 out.update(status='verified_synthetic_receipt_only',fixture_measured_pct=m['value_pct'],fixture_target_met=m['status']=='fixture_target_met',fixture_delta_percentage_points=delta,fixture_improved=(Decimal(delta)>0) if delta is not None else None,evidence=m['evidence'])
 return out

def role_view(report,tenant,role):
 """Server integration must perform real identity/ACL verification before passing arguments."""
 if report.get('tenant_id')!=tenant or role not in SPEC:raise PermissionError('Forbidden role or tenant')
 rows=[r for r in report['roles'] if r['role_id']==role]
 if len(rows)!=1:raise ValueError('Invalid report')
 return deepcopy(rows[0])

def evaluate(inp,tenant,industry,aggregates,language='en',reconciliation=None,budget=None,outcomes=None):
 if type(aggregates)!=dict or not set(aggregates)<=set(SPEC) or (outcomes is not None and (type(outcomes)!=dict or not set(outcomes)<=set(SPEC))):raise ValueError('Invalid scope')
 base=executive.evaluate(inp,tenant,industry,language,reconciliation,budget);asof=runner.iso(inp['as_of']);outcomes=outcomes or {};block=set(base['blockers']);seen=set(e['id'] for role in base['roles'] for e in role['evidence'])
 for r in base['roles']:
  role=r['role_id'];record=aggregates.get(role);receipt=outcomes.get(role)
  for obj in (record,receipt):
   if obj:
    if obj.get('id') in seen:raise ValueError('Duplicate evidence identity')
    seen.add(obj.get('id'))
  metric=role_metric(record,tenant,role,asof,industry,language)
  r['sector_metric']=metric;r['sector_recommendation']=LABEL[role][language=='es']
  r['sector_outcome']=verify_outcome(receipt,record,tenant,role,asof,industry)
  if metric['status'] in ('risk','needs_data'):
   r['priority']='P0' if role=='compliance' else 'P1' if r['priority']!='P0' else 'P0'
   if role in ('finance','operations','hr','compliance'):block.add(role)
  if role=='finance' and not base['reconciled']:r['priority']='P0'
  r['source_scope']='synthetic_only; role-specific aggregate, baseline and receipt'
  # Specific milestone intent, no actual completion unless independent evidence exists.
  r['sector_plan']=[{'day':x['day'],'due':x['due'],'owner':r['owner'],'status':'proposed','action':(a if language=='en' else b)} for x,(a,b) in zip(r['milestones'],[
   ('Confirm source and root cause','Confirmar fuente y causa raíz'),('Implement human-approved corrective step','Implementar corrección aprobada'),('Measure next same-scope period','Medir próximo período comparable'),('Independent outcome review','Revisión independiente del resultado')])]
 base['blockers']=sorted(block);growth=any(r['metrics'].get('growth_requested') is True for r in base['roles'])
 base['conflict']=bool(growth and (block or base['budget_hold']))
 base['decision']=('DETENER expansión; revisión humana requerida' if language=='es' else 'HOLD expansion; human review required') if base['conflict'] else ('Revisión humana; ninguna acción autorizada' if language=='es' else 'Human review; no action authorized')
 base['mode']='deterministic_sector_fixture_only';base['model_calls']=0;base['actual_live_outcomes']=0;base['verified_synthetic_outcomes']=sum(r['sector_outcome']['status']=='verified_synthetic_receipt_only' for r in base['roles'])
 base['priority_order']=[r['role_id'] for r in sorted(base['roles'],key=lambda r:(r['priority'],r['deadline'],r['role_id']))]
 return base

def validate_model_proposal(raw,role,tenant,allowed_ids):
 """Narrow output validator; no free text or executable instructions. IDs only."""
 if type(raw)!=dict or set(raw)!={'role_id','tenant_id','evidence_ids','recommendation_code','confidence'} or raw['role_id']!=role or raw['tenant_id']!=tenant:raise ValueError('Model schema/scope denied')
 if type(raw['evidence_ids'])!=list or not raw['evidence_ids'] or len(raw['evidence_ids'])!=len(set(raw['evidence_ids'])) or not set(raw['evidence_ids'])<=set(allowed_ids):raise ValueError('Model invented or missing evidence')
 if raw['recommendation_code'] not in ('REVIEW','HOLD','REQUEST_EVIDENCE') or raw['confidence'] not in ('limited','review_required'):raise ValueError('Forbidden model proposal')
 return dict(raw,action_allowed=False,human_review_required=True)
def model_stub_check(report,tenant,role,stub=None,permission=False,zero_incremental_fee=False):
 """No live call support, explicit approvals required; stub tests output validation only."""
 if permission is not True or zero_incremental_fee is not True:return {'status':'blocked_no_confirmed_permission_or_cost','model_calls':0,'action_allowed':False}
 if stub is None:return {'status':'blocked_no_verified_runtime','model_calls':0,'action_allowed':False}
 scope=role_view(report,tenant,role);allowed=[e['id'] for e in scope['evidence']]
 if scope['sector_metric']['evidence']:allowed.append(scope['sector_metric']['evidence']['id'])
 try:proposal=validate_model_proposal(stub(deepcopy(scope)),role,tenant,allowed)
 except (ValueError,TypeError,KeyError,TimeoutError,RuntimeError):return {'status':'fixture_adapter_failed_closed','model_calls':0,'action_allowed':False}
 return {'status':'fixture_stub_only','model_calls':0,'proposal':proposal,'action_allowed':False}
