"""Developer's loopback-only read-only fixture endpoint. Never deploy or use as production authentication."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit,parse_qs
if __package__:
    from .governance import ReviewService,canonical
else:
    from governance import ReviewService,canonical
class Handler(BaseHTTPRequestHandler):
 server_version='GreenDiamondFixtureReview/1'
 def log_message(self,*args):pass # no token or request-body logging
 def _send(self,code,body):
  data=canonical(body);self.send_response(code);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def do_GET(self):
  # Public path is not an action surface; do not accept arbitrary URLs, role, tenant, file or data.
  try:
   u=urlsplit(self.path);q=parse_qs(u.query,keep_blank_values=True,strict_parsing=True)
   if u.path not in ('/role','/executive','/monitor') or u.scheme or u.netloc or u.fragment or set(q)-{'language','review_date'} or any(len(v)!=1 for v in q.values()):raise PermissionError()
   auth=self.headers.get('Authorization','')
   if not auth.startswith('Bearer '):raise PermissionError()
   data=self.server.service.get(auth[7:],u.path[1:],q.get('language',['en'])[0],q.get('review_date',['2026-12-27'])[0])
   self._send(503 if data.get('status')=='source_unavailable_hold' else 200,data)
  except (PermissionError,ValueError,TypeError):self._send(403,{'status':'access_denied','action_allowed':False})
 def do_POST(self):self._send(405,{'status':'read_only','action_allowed':False})
 do_PUT=do_PATCH=do_DELETE=do_POST
class Server(ThreadingHTTPServer):
 daemon_threads=True
 def __init__(self,service=None):
  self.service=service or ReviewService()
  super().__init__(('127.0.0.1',0),Handler)
