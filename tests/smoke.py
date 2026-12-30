from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import json
base='http://localhost:8000/'
for s in json.loads(Path('data/spots.json').read_text()):
    assert Path(s['img']).is_file(), s['img']

def check(page):
    page.set_default_timeout(5000)
    errors=[]
    page.on('pageerror',lambda e:(errors.append(str(e)),print(e.stack)))
    page.on('response',lambda r: errors.append(r.url) if r.url.startswith(base) and r.status>=400 else None)
    page.route('**/*', lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    page.clock.set_fixed_time('2026-12-30T04:00:00Z')
    find=page.locator
    page.goto(base+'#/events')
    rows=find('.agenda-row')
    rows.first.wait_for()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'calendar overflow'
    assert rows.evaluate_all('(rows)=>rows.every(r=>r.scrollWidth<=r.clientWidth+1)')
    assert rows.first.inner_text().count('免费')==1
    rows.first.locator('summary').click()
    expect(rows.first.locator('.agenda-info a')).to_be_visible()
    find('[data-ev=on]').click()
    assert '每周六' not in find('.ev-wrap').inner_text()
    find('[data-ev=free]').click()
    assert rows.count()>0 and all(p.startswith('免费') for p in find('.agenda-price').all_inner_texts())
    print('calendar OK')
    page.goto(base+'#/')
    cards=find('#grid .card')
    expect(cards).to_have_count(43)
    find('#q').fill('外滩')
    expect(find('#grid [data-id=bund]')).to_be_visible()
    assert cards.count()<43
    find('#clearQ').click()
    find('[data-tag]').first.click()
    assert 0<cards.count()<43
    find('#resetFilters').click()
    expect(cards).to_have_count(43)
    find('#forecast summary').click()
    expect(find('#wxReload')).to_be_visible()
    page.route('https://api.open-meteo.com/**',lambda r:r.fulfill(json={'daily':{
        'time':['2026-12-30'],'sunset':['2026-12-30T17:02'],'weather_code':[0],
        'temperature_2m_max':[11],'temperature_2m_min':[3],'precipitation_probability_max':[0]}}))
    find('#wxReload').click()
    expect(find('.wx-s')).to_have_text('日落 17:02')
    print('search, filters, weather fallback and retry OK')
    fav=find('#grid [data-fav=bund]')
    fav.click()
    page.reload()
    expect(fav).to_have_attribute('aria-pressed','true')
    fav.click()
    expect(fav).to_have_attribute('aria-pressed','false')
    page.goto(base+'#/spot/bund')
    find('[data-jump=sec-shots]').click()
    expect(find('#sec-shots[open]')).to_be_visible()
    print('favorite and detail OK')
    page.goto(base+'#/plan')
    find('#buildStarterPlan').click()
    expect(find('.day')).to_have_count(3)
    down=find('[data-down]:enabled').first
    ident=down.get_attribute('data-down')
    down.click()
    page.reload()
    expect(find('[data-up="'+ident+'"]')).to_be_enabled()
    assert not errors,errors
    print('itinerary OK')

with sync_playwright() as p:
    browser=p.chromium.launch()
    for width in (1440,375):
        print('width',width)
        page=browser.new_page(viewport={'width':width,'height':880})
        check(page)
        page.close()
    browser.close()
