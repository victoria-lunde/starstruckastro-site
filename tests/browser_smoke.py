"""Real browser journey with synthetic chart API responses; no live birth data."""
import http.server
import json
import threading
from datetime import datetime, timezone
from pathlib import Path
from functools import partial
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
PLACE={'label':'Example City, Test Region, United States','latitude':32.5,'longitude':-97.0,'timezone':'America/Chicago'}
SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces']
PLANETS=['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto']
def placement(lon,unknown=False):
    return {'longitude':lon,'degree':lon%30,'sign':SIGNS[int(lon//30)],'house':None if unknown else int(lon//30)+1,'retrograde':False}
def chart(unknown):
    return {'engine':'Swiss Ephemeris (QA fixture)','zodiac':'tropical','house_system':None if unknown else 'Whole Sign','unknown_time':unknown,
            'angles':None if unknown else {'rising':placement(18),'midheaven':placement(277)},
            'cusps':[] if unknown else [placement(30*i) for i in range(12)],
            'bodies':{n:placement((30*i+5)%360,unknown) for i,n in enumerate(PLANETS)},
            'aspects':[] if unknown else [{'a':'Sun','b':'Mars','aspect':'trine','orb':0}],
            'unavailable':[],'warnings':[],'moon_day_range':[placement(35,True),placement(49,True)] if unknown else None}
def run():
    handler=partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT))
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    origin='http://127.0.0.1:'+str(server.server_address[1])
    requests=[]
    with sync_playwright() as p:
        browser=p.chromium.launch()
        for viewport in [{'width':1280,'height':840},{'width':390,'height':844}]:
            page=browser.new_page(viewport=viewport,service_workers='block')
            errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
            transit_outage=[False]
            def api(route):
                req=route.request
                headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type'}
                if req.method=='OPTIONS':return route.fulfill(status=204,headers=headers)
                if req.url.endswith('/health'):payload={'enabled':True,'locations_configured':True}
                elif '/api/locations?' in req.url:payload={'results':[PLACE]}
                elif req.url.endswith('/api/chart'):
                    inp=req.post_data_json;requests.append(inp)
                    assert 'name' not in inp and 'nickname' not in inp
                    payload=chart(inp['unknown_time'])
                elif req.url.endswith('/api/transits'):
                    if transit_outage[0]:return route.fulfill(status=503,headers=headers,json={'error':'Test outage'})
                    inp=req.post_data_json
                    assert 'name' not in inp and 'nickname' not in inp and 'preferences' not in inp
                    payload={'as_of':datetime.now(timezone.utc).isoformat(),'zodiac':'tropical','positions':{'Sun':placement(275),'Jupiter':placement(126.2)},'aspects':[{'transiting':'Jupiter','natal':'Sun','aspect':'trine','orb':1.2,'natal_sign':'Aries','natal_degree':5,'natal_house':None if inp['unknown_time'] else 1,'transit_sign':'Leo','transit_degree':6.2,'transit_house':None if inp['unknown_time'] else 5,'phase':'applying'}],'warnings':[]}
                else:return route.abort()
                route.fulfill(status=200,headers=headers,json=payload)
            page.route('https://starstruck-chart-engine.onrender.com/**',api)
            page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
            page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1',lambda r:r.fulfill(status=200,content_type='application/javascript',headers={'Access-Control-Allow-Origin':'*'},body=(ROOT/'tests/mock-supabase.js').read_text()))
            page.goto(origin+'/app/#chart')
            form=page.locator('#birth-form')
            def sign_in(email):
                expect(page.locator('#auth-screen')).to_be_visible()
                expect(page.locator('.app')).to_be_hidden()
                page.locator('#auth-email').fill(email)
                page.get_by_role('button',name='Send sign-in code').click()
                page.locator('#auth-code').fill('123456')
                page.get_by_role('button',name='Verify & continue').click()
                expect(page.locator('.app')).to_be_visible()
            sign_in('first@example.test')
            expect(form.get_by_role('button',name='Calculate my chart')).to_be_enabled()
            form.locator('[name=name]').fill('QA TEST')
            form.locator('[name=date]').fill('1990-01-01')
            form.locator('[name=time]').fill('08:30')
            form.locator('[name=location]').fill('Example City')
            page.get_by_role('button',name=PLACE['label']).click()
            form.locator('[name=consent]').check()
            form.get_by_role('button',name='Calculate my chart').click()
            expect(page.get_by_role('heading',name='Your birth chart')).to_be_visible()
            expect(page.get_by_role('img',name='Natal zodiac wheel with Whole Sign houses')).to_be_visible()
            page.locator('.placement-table').get_by_role('button',name='Sun',exact=True).click()
            expect(page.locator('.chart-detail')).to_contain_text('Sun in Aries')
            page.locator('nav [data-page=dashboard]').click()
            expect(page.locator('#dashboard-greeting')).to_contain_text('QA TEST')
            expect(page.locator('#dashboard-sun')).to_have_text('Aries')
            expect(page.locator('#dashboard-rising')).to_have_text('Aries')
            expect(page.locator('#brief-label')).to_contain_text('PERSONAL TRANSIT READING')
            expect(page.locator('#reading-title')).to_contain_text('Jupiter trine your natal Sun')
            expect(page.locator('#daily-sky-status')).to_contain_text('As of')
            page.locator('#reading-preferences summary').click()
            page.locator('#reading-level').select_option('advanced')
            page.locator('#reading-focus').select_option('Career')
            page.get_by_role('button',name='SAVE PREFERENCES').click()
            expect(page.locator('#reading-preferences-status')).to_have_text('Saved to your account.')
            expect(page.locator('#topics button.active')).to_have_text('Career')
            expect(page.locator('#possibility')).to_contain_text('applying')
            page.locator('nav [data-page=insights]').click()
            expect(page.locator('#major-reading-list')).to_contain_text('Jupiter trine your natal Sun')
            page.locator('nav [data-page=transits]').click()
            page.get_by_role('button',name='Refresh current sky').click()
            expect(page.locator('.current-sky')).to_contain_text('Jupiter trine natal Sun')
            transit_outage[0]=True
            page.get_by_role('button',name='Refresh current sky').click()
            expect(page.locator('.current-sky')).to_contain_text('Current transit service is unavailable')
            page.locator('nav [data-page=dashboard]').click()
            expect(page.locator('#brief-label')).to_contain_text('NATAL REFLECTION')
            expect(page.locator('#brief-disclaimer')).to_contain_text('not a time-specific transit forecast')
            transit_outage[0]=False
            page.locator('nav [data-page=transits]').click()
            page.get_by_role('button',name='Refresh current sky').click()
            expect(page.locator('.current-sky')).to_contain_text('Jupiter trine natal Sun')
            expect(page.locator('nav [data-page=movement]')).to_be_hidden()
            page.reload()
            page.locator('nav [data-page=chart]').click()
            expect(page.locator('#saved-profile')).to_contain_text('saved chart is active')
            expect(page.locator('.chart-result')).to_contain_text('Your birth chart')
            page.locator('nav [data-page=dashboard]').click()
            expect(page.locator('#topics button.active')).to_have_text('Career')
            expect(page.locator('#reading-level')).to_have_value('advanced')
            # A second registered account must not inherit the first account's chart.
            page.locator('#auth-signout').click()
            sign_in('second@example.test')
            expect(form.locator('[name=date]')).to_have_value('')
            expect(page.locator('.chart-result')).to_be_empty()
            page.locator('nav [data-page=dashboard]').click()
            expect(page.locator('#dashboard-greeting')).not_to_contain_text('QA TEST')
            expect(page.locator('#dashboard-big-three')).to_be_hidden()
            expect(page.locator('#reading-preferences')).to_be_hidden()
            page.locator('#auth-signout').click()
            sign_in('first@example.test')
            page.locator('nav [data-page=chart]').click()
            expect(form.locator('[name=date]')).to_have_value('1990-01-01')
            # Cancel must not delete.
            page.once('dialog',lambda d:d.dismiss())
            form.get_by_role('button',name='Delete my data').click()
            expect(page.locator('.chart-result')).to_contain_text('Your birth chart')
            # Unknown time recalculation omits time-sensitive fields.
            form.locator('#unknown').check()
            form.get_by_role('button',name='Calculate my chart').click()
            expect(page.get_by_role('img',name='Zodiac placement wheel, no birth houses')).to_be_visible()
            expect(page.locator('.big-three')).to_contain_text('Unknown birth time')
            page.locator('nav [data-page=dashboard]').click()
            expect(page.locator('#dashboard-rising')).to_have_text('Unknown')
            expect(page.locator('#dashboard-moon')).to_contain_text('*')
            page.locator('nav [data-page=chart]').click()
            page.once('dialog',lambda d:d.accept())
            form.get_by_role('button',name='Delete my data').click()
            expect(page.locator('#saved-profile')).to_contain_text('deleted')
            page.reload()
            expect(page.locator('.app')).to_be_visible()
            expect(form.locator('[name=date]')).to_have_value('')
            assert page.evaluate("localStorage.getItem('ss-birth-profile-v1')") is None
            assert not errors,errors
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2'),f'Horizontal overflow: {viewport}'
            page.close()
        browser.close()
    server.shutdown()
    assert len(requests)==4,len(requests)
    print('Desktop and mobile mock-API user journeys passed')

if __name__=='__main__':run()
