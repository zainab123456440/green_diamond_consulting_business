"""Synthetic-only read-only authorization and monitoring harness. No network provider, production credentials, or writes."""
from __future__ import annotations
from datetime import date, timedelta
from pathlib import Path
from decimal import Decimal
import base64, hashlib, hmac, json, secrets, time
from copy import deepcopy
if __package__:
    from . import sector, runner, executive
else:
    import sector,runner,executive
ROOT=Path(__file__).resolve().parent
ROLES=tuple(runner.ORDER)
INDUSTRIES=('home_care','construction','hospitality','consulting')
MAX_FILE=100_000
# Proposed operating alert rules (not legal, industry or approved policy thresholds).
MAX_BASE_AGE_DAYS=2
MAX_PERIOD_END_AGE_DAYS=35
SNAPSHOT_WEEK=7
NAMES=executive.NAMES
SOURCE_TEAM={
 'leadership':('CEO-approved milestone register','Operations scorecard'),
 'finance':('Finance reconciled aggregate invoice and cash register','Independent reconciliation'),
 'operations':('Assigned work queue / schedule','Delivery acceptance evidence'),
 'marketing':('Consent-aware qualified funnel export','Finance attributed cleared results'),
 'hr':('Aggregate coverage roster without individual identifiers','Approved capacity plan'),
 'customer':('Anonymized service ticket aggregate','Verified closure and due date'),
 'compliance':('Applicable source/hold register','Independent qualified review record')
}
ROLE_TASKS={
 'leadership':('Resolve P0 conflicts and confirm quarter priorities','Resolver conflictos P0 y confirmar prioridades trimestrales'),
 'finance':('Verify gross/operating margin, cash and matched collections; reconcile variance','Verificar margen, caja y cobros comparables; conciliar diferencias'),
 'operations':('Review backlog, lead time and due-unit acceptance; assign recovery','Revisar cola, plazo y entregas vencidas; asignar recuperación'),
 'marketing':('Review qualified attribution, CAC and cleared contribution; propose experiment','Revisar atribución, CAC y contribución cobrada; proponer prueba'),
 'hr':('Review critical aggregate coverage and training gaps; route decisions to humans','Revisar cobertura agregada y capacitación; decisiones humanas'),
 'customer':('Verify overdue concerns, response times and acceptance; assign follow-up','Verificar incidencias, tiempos y aceptación; asignar seguimiento'),
 'compliance':('Check applicable source version, evidence dates and independent release hold','Verificar versión de fuente, fechas y retención de revisión independiente')
}
def sha(raw):return hashlib.sha256(raw).hexdigest()
def canonical(x):return json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()
def strict_json(raw):
 def pairs(kv):
  d={}
  for k,v in kv:
   if k in d:raise ValueError('Duplicate JSON key')
   d[k]=v
  return d
 def reject_constant(_):raise ValueError('Nonfinite number denied')
 return json.loads(raw,object_pairs_hook=pairs,parse_constant=reject_constant)
def fail():raise PermissionError('Fixture access denied')
class FixtureSources:
 """Server-owned snapshot manifest. No requester-provided filesystem path or input URL."""
 def __init__(self,root=ROOT/'evidence'/'governance'):
  self.root=Path(root).resolve()
  self.manifest=strict_json((self.root/'manifest.json').read_bytes())
  if set(self.manifest)!={'classification','schema','snapshots'} or self.manifest['classification']!='synthetic_only' or self.manifest['schema']!=1:raise ValueError('Manifest denied')
  if not isinstance(self.manifest['snapshots'],dict) or set(self.manifest['snapshots'])!=set(INDUSTRIES):raise ValueError('Snapshot catalog denied')
 def read(self,industry,day):
  if industry not in INDUSTRIES or day not in ('current','previous'):raise PermissionError('Source scope denied')
  m=self.manifest['snapshots'][industry][day]
  if set(m)!={'file','sha256','bytes','snapshot_date','source_owner','data_mode'} or m['data_mode']!='synthetic' or m['file']!=f'{industry}_{day}.json':raise ValueError('Source metadata denied')
  path=self.root/m['file']
  if path.is_symlink() or path.resolve().parent!=self.root or path.stat().st_size>MAX_FILE or path.stat().st_size!=m['bytes']:raise ValueError('Source file denied')
  raw=path.read_bytes()
  if not hmac.compare_digest(sha(raw),m['sha256']):raise ValueError('Source digest mismatch')
  src=strict_json(raw)
  if set(src)!={'base','aggregates','reconciliation','receipts'} or src['base']['data_mode']!='synthetic' or src['base']['tenant_id']!='fictional-'+industry or src['base']['as_of']!=m['snapshot_date'] or m['source_owner']!='fixture-source-owner':raise ValueError('Source scope or metadata mismatch')
  runner.validate(src['base'],src['base']['tenant_id'])
  return src,deepcopy(m)
 def evaluate(self,industry,day,language):
  src,m=self.read(industry,day)
  return sector.evaluate(src['base'],src['base']['tenant_id'],industry,src['aggregates'],language,src['reconciliation'],outcomes=src['receipts']),m
class FixtureAuth:
 """Ephemeral HMAC fixture credentials. Issued only by local test harness, never an actual identity provider."""
 def __init__(self,clock=time.time):
  self._key=secrets.token_bytes(32); self.clock=clock
  self.principals={f'fixture-{industry}-{role}':(industry,role) for industry in INDUSTRIES for role in ROLES}
  self.active={}
 @staticmethod
 def _enc(b):return base64.urlsafe_b64encode(b).decode().rstrip('=')
 @staticmethod
 def _dec(s):return base64.b64decode(s+'='*(-len(s)%4),altchars=b'-_',validate=True)
 def mint_test(self,principal,ttl=120):
  if principal not in self.principals or type(ttl)!=int or not 1<=ttl<=600:fail()
  now=int(self.clock());nonce=secrets.token_hex(12)
  data={'sub':principal,'iat':now,'exp':now+ttl,'jti':nonce,'aud':'gd-fixture-review'}
  self.active[nonce]=principal; p=self._enc(canonical(data));sig=self._enc(hmac.new(self._key,p.encode(),hashlib.sha256).digest())
  return p+'.'+sig
 def verify(self,token):
  if type(token)!=str or len(token)>2048:fail()
  try:
   p,s=token.split('.')
   if not hmac.compare_digest(self._dec(s),hmac.new(self._key,p.encode(),hashlib.sha256).digest()):fail()
   d=strict_json(self._dec(p))
   if set(d)!={'sub','iat','exp','jti','aud'} or d['aud']!='gd-fixture-review' or d['sub'] not in self.principals or self.active.get(d['jti'])!=d['sub'] or type(d['iat'])!=int or type(d['exp'])!=int or not d['iat']<=int(self.clock())<d['exp'] or not 1<=d['exp']-d['iat']<=600:fail()
   return self.principals[d['sub']]
  except (ValueError,KeyError,TypeError,UnicodeError,OverflowError):fail()
 def revoke_all(self): self.active.clear()
def _role_row(report,role):return sector.role_view(report,report['tenant_id'],role)
def _evidence_dates(r):
 return [runner.iso(e['date']) for e in r['evidence'] if e.get('date') is not None]
def status_summary(report,role,asof):
 """Summaries are narrow; do not expose other role raw metrics, evidence IDs, or individual data."""
 r=_role_row(report,role); m=r['sector_metric']; dates=_evidence_dates(r)
 gaps=list(r['gaps'])+list(m['gaps'])
 # Source freshness measured against explicit caller date; no fabrication.
 if not dates or max((asof-d).days for d in dates)>MAX_BASE_AGE_DAYS:gaps.append('daily_source_refresh_due')
 if not m.get('evidence'):gaps.append('period_aggregate_missing')
 elif (asof-runner.iso(m['evidence']['period_end'])).days>MAX_PERIOD_END_AGE_DAYS:gaps.append('period_end_stale')
 if asof<runner.iso(report['as_of']):raise ValueError('Future snapshot relative to review date')
 return {'agent':r['advisor'],'role_id':role,'priority':r['priority'],'owner':r['owner'],'deadline':r['deadline'],'health':'needs_data' if gaps else r['status'],'source_date':max(dates).isoformat() if dates else None,'gap_codes':gaps,'dependency_roles':r['dependencies'],'status':'review_only','action_allowed':False}
def monitoring(current,previous,asof,role=None,language='en'):
 if language not in ('en','es') or current['tenant_id']!=previous['tenant_id'] or current['industry']!=previous['industry']:raise ValueError('Comparison scope denied')
 asof=runner.iso(asof);a,b=map(runner.iso,(current['as_of'],previous['as_of']))
 if not b<a<=asof:raise ValueError('Snapshot chronology denied')
 roles=ROLES if role is None else (role,)
 if not set(roles)<=set(ROLES):raise ValueError('Role denied')
 result=[]
 for key in roles:
  c,p=(_role_row(x,key) for x in (current,previous))
  s=status_summary(current,key,asof)
  cur,prev=c['sector_metric'],p['sector_metric']
  # A rolling weekly refresh is not an independent outcome. Incompatible time windows not compared.
  comparable=bool((a-b).days==SNAPSHOT_WEEK and cur.get('evidence') and prev.get('evidence') and cur['evidence']['period_start']==prev['evidence']['period_start'] and cur['evidence']['period_end']==prev['evidence']['period_end'] and cur['value_pct'] is not None and prev['value_pct'] is not None and cur['status']!='needs_data' and prev['status']!='needs_data')
  delta=str((Decimal(cur['value_pct'])-Decimal(prev['value_pct'])).quantize(Decimal('0.01'))) if comparable else None
  # Daily stale data or older cohorts cannot support an action or publish a reported metric as current.
  value=cur['value_pct'] if cur['status']!='needs_data' and not s['gap_codes'] else None
  if role is None: # leader sees cross-role gaps and proposed accountability only
   s.update(source_class='fictional',daily_task=ROLE_TASKS[key][language=='es'],expected_source_types=list(SOURCE_TEAM[key]),weekly_comparison_status='same_period_refresh_only' if comparable else 'not_comparable',verified_actual_outcome=None)
  else:
   s.update(source_class='fictional',daily_task=ROLE_TASKS[key][language=='es'],expected_source_types=list(SOURCE_TEAM[key]),sector_metric_name=cur['label'],current_review_pct=value,weekly_refresh_delta_pp=delta,weekly_comparison_status='same_period_refresh_only' if comparable else 'not_comparable',current_period_evidence=cur['evidence'],synthetic_outcome=c['sector_outcome'],verified_actual_outcome=None)
  result.append(s)
 return {'mode':'synthetic_monitoring_preview_only','tenant_id':current['tenant_id'],'as_of':asof.isoformat(),'current_snapshot_date':a.isoformat(),'previous_snapshot_date':b.isoformat(),'language':language,'roles':result,'daily_monitor_activated':False,'weekly_monitor_activated':False,'actual_live_source_count':0,'actual_model_calls':0,'actual_outcomes':0,'action_allowed':False}
class ReviewService:
 def __init__(self,sources=None,auth=None):
  self.sources=sources or FixtureSources();self.auth=auth or FixtureAuth()
 def get(self,token,route,language='en',review_date='2026-12-27'):
  industry,role=self.auth.verify(token)
  if language not in ('en','es') or route not in ('role','executive','monitor'):fail()
  if route=='executive' and role!='leadership':fail()
  try:
   c,meta=self.sources.evaluate(industry,'current',language)
   asof=runner.iso(review_date)
   if asof<runner.iso(c['as_of']):raise ValueError('Future review')
   if route=='role':
    r=_role_row(c,role);s=status_summary(c,role,asof)
    return {'mode':'read_only_fixture','tenant_id':c['tenant_id'],'source':meta,'as_of':review_date,'role':r,'daily_status':s,'action_allowed':False,'actual_model_calls':0,'actual_outcomes':0}
   if route=='executive':
    return {'mode':'read_only_fixture','tenant_id':c['tenant_id'],'source':meta,'as_of':review_date,'decision':c['decision'],'budget_hold':c['budget_hold'],'blockers':c['blockers'],'priority_order':c['priority_order'],'roles':[status_summary(c,k,asof) for k in ROLES],'action_allowed':False,'actual_model_calls':0,'actual_outcomes':0}
   p,pmeta=self.sources.evaluate(industry,'previous',language)
   return monitoring(c,p,review_date,None if role=='leadership' else role,language)
  except (OSError,ValueError,TypeError,KeyError):
   # Unknown or corrupted source = hold; do not leak file path or error data to requester.
   return {'mode':'read_only_fixture','status':'source_unavailable_hold','action_allowed':False,'actual_model_calls':0,'actual_outcomes':0}
 def mutate(self,*args,**kwargs):fail()
