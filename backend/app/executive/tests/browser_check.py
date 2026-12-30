"""Optional browser acceptance; requires local playwright + chromium. No remote URLs."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
url=(ROOT/'evidence/demo/dashboard.html').as_uri()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w,h in [(1280,900),(390,844)]:
  page=b.new_page(viewport={'width':w,'height':h})
  remote=[];errors=[]
  page.on('request',lambda r:remote.append(r.url) if r.url.startswith(('http:','https:')) else None)
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(url)
  assert page.locator('.card').count()==7
  assert 'HOLD expansion' in page.locator('aside').inner_text()
  page.locator('details summary').nth(1).click()
  assert '4000000' in page.locator('details').nth(1).inner_text()
  assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
  assert not remote and not errors
  print(f'{w}x{h}: 7 cards, decision, financial detail expansion, no horizontal overflow, no remote request or script error PASS')
  page.close()
 b.close()
