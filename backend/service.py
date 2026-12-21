"""Run: uvicorn service:app --host 0.0.0.0 --port 8000"""
import json
import os
import re
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from fastapi import FastAPI, Request as WebRequest
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.middleware.cors import CORSMiddleware
from chart_engine import calculate, current_transits, collective_daily, validate_coordinates, ChartError
from zoneinfo import ZoneInfo

app=FastAPI(title='Starstruck Chart Engine',docs_url=None,redoc_url=None,openapi_url=None)
origins=[o.strip() for o in os.getenv('ALLOWED_ORIGINS','https://starstruckastro.com,https://www.starstruckastro.com,https://starstruckastro-site.pages.dev').split(',') if o.strip()]
app.add_middleware(CORSMiddleware,allow_origins=origins,allow_methods=['POST','GET'],allow_headers=['Content-Type'])

SOURCE_REPOSITORY = 'https://github.com/victoria-lunde/starstruckastro-site'
def source_url():
    # Render supplies its deployed Git commit. A non-Render deployment must
    # explicitly supply the exact verified commit; never use a mutable branch
    # name or silently point to a different build.
    commit=os.getenv('RENDER_GIT_COMMIT') or os.getenv('SOURCE_COMMIT','')
    if not re.fullmatch(r'[0-9a-fA-F]{40}',commit):
        return None
    return SOURCE_REPOSITORY + '/archive/' + commit.lower() + '.tar.gz'

def license_mode():
    return os.getenv('SWISSEPH_LICENSE_MODE','')

def engine_enabled():
    return (os.getenv('ENGINE_ENABLED')=='true'
            and license_mode() in ('agpl','professional')
            and (license_mode()!='agpl' or source_url() is not None))


@app.middleware('http')
async def private_responses(request,call_next):
    response=await call_next(request)
    response.headers['Cache-Control']='no-store'
    response.headers['X-Content-Type-Options']='nosniff'
    if license_mode()=='agpl' and source_url():
        response.headers['Link']='<'+source_url()+'>; rel="source"'
    return response

@app.get('/health')
def health():
    return {'service':'starstruck-chart-engine','enabled':engine_enabled(),
            'locations_configured':bool(os.getenv('GEOAPIFY_API_KEY')),
            'license_mode':license_mode() or None,
            'source_url':source_url() if license_mode()=='agpl' else None}

@app.get('/source')
def corresponding_source():
    # Source access is free and unauthenticated, even with calculation disabled.
    url=source_url()
    if not url:return JSONResponse({'error':'The exact deployed source revision has not been configured.'},status_code=503)
    return RedirectResponse(url,status_code=307)


@app.get('/api/locations')
def locations(q:str=''):
    if not 3 <= len(q.strip()) <= 100:
        return JSONResponse({'error':'Enter between 3 and 100 characters.'},status_code=400)
    key=os.getenv('GEOAPIFY_API_KEY')
    if not key:return JSONResponse({'error':'Location search is not configured yet.'},status_code=503)
    query=urlencode({'text':q.strip(),'type':'city','format':'json','limit':6,'apiKey':key})
    try:
        with urlopen(Request('https://api.geoapify.com/v1/geocode/autocomplete?'+query,headers={'Accept':'application/json'}),timeout=8) as res:
            data=json.load(res)
        results=[]
        for p in data.get('results',[]):
            zone=p.get('timezone',{}).get('name')
            if zone and 'lat' in p and 'lon' in p:
                results.append({'label':p.get('formatted',''),'latitude':p['lat'],'longitude':p['lon'],'timezone':zone})
        return {'results':results,'attribution':'Powered by Geoapify | © OpenStreetMap contributors'}
    except Exception:return JSONResponse({'error':'Location lookup is unavailable. Try again shortly.'},status_code=502)

async def calculate_request(request:WebRequest, operation):
    # No raw birth details, names or payloads are persisted or logged by this service.
    # Add edge rate limits before public activation. CORS is not abuse protection.
    raw=bytearray()
    async for chunk in request.stream():
        raw.extend(chunk)
        if len(raw)>8192:return JSONResponse({'error':'Request too large.'},status_code=413)
    if os.getenv('ENGINE_ENABLED')!='true':return JSONResponse({'error':'Chart engine is not activated yet.'},status_code=503)
    if license_mode() not in ('professional','agpl'):
        return JSONResponse({'error':'Chart service licensing is not configured.'},status_code=503)
    if license_mode()=='agpl' and not source_url():
        return JSONResponse({'error':'The deployed corresponding source is not configured.'},status_code=503)
    try:
        payload=json.loads(raw)
        if not isinstance(payload,dict):
            return JSONResponse({'error':'Expected a chart object.'},status_code=400)
    except (ValueError,UnicodeError):return JSONResponse({'error':'Invalid chart request.'},status_code=400)
    try:
        import swisseph as swe
        path=os.getenv('EPHEMERIS_PATH',str(Path(__file__).parent/'ephe'))
        # Keep blocking CPU work and global Swiss state off the event loop.
        from starlette.concurrency import run_in_threadpool
        return await run_in_threadpool(operation,payload,swe,path)
    except ChartError as e:return JSONResponse({'code':e.code,'error':str(e)},status_code=422 if e.code!='ephemeris_unavailable' else 503)
    except ImportError:return JSONResponse({'error':'Chart calculation dependency unavailable.'},status_code=503)
    except Exception:return JSONResponse({'error':'Chart calculation failed. No chart was saved.'},status_code=500)

@app.post('/api/chart')
async def chart(request:WebRequest):
    return await calculate_request(request, calculate)

@app.post('/api/transits')
async def transits(request:WebRequest):
    return await calculate_request(request, current_transits)


@app.post('/api/collective')
async def collective(request:WebRequest):
    return await calculate_request(request,collective_daily)


@app.post('/api/location-context')
async def location_context(request:WebRequest):
    # Use an approximate city-level lookup only after a user's explicit request.
    # Coordinates are in the POST body, rounded before third-party transmission;
    # never return a street address or retain a current location record.
    raw=bytearray()
    async for chunk in request.stream():
        raw.extend(chunk)
        if len(raw)>2048:return JSONResponse({'error':'Request too large.'},status_code=413)
    try:
        payload=json.loads(raw)
        if not isinstance(payload,dict):raise ValueError()
        lat,lon=validate_coordinates(payload)
        lat,lon=round(lat,2),round(lon,2)
    except (ValueError,TypeError,UnicodeError):
        return JSONResponse({'error':'Approximate location coordinates are invalid.'},status_code=400)
    key=os.getenv('GEOAPIFY_API_KEY')
    if not key:return JSONResponse({'error':'City lookup is not configured. Select a city manually.'},status_code=503)
    def reverse():
        query=urlencode({'lat':lat,'lon':lon,'type':'city','format':'json','limit':1,'apiKey':key})
        with urlopen(Request('https://api.geoapify.com/v1/geocode/reverse?'+query,headers={'Accept':'application/json'}),timeout=8) as res:
            data=json.load(res)
        for p in data.get('results',[]):
            zone=p.get('timezone',{}).get('name')
            city=p.get('city') or p.get('name')
            if city and zone:
                ZoneInfo(zone)
                label=', '.join(dict.fromkeys(str(x) for x in (city,p.get('state'),p.get('country')) if x))
                return {'label':label,'latitude':lat,'longitude':lon,'timezone':zone}
        return None
    try:
        from starlette.concurrency import run_in_threadpool
        result=await run_in_threadpool(reverse)
        if result:return result
    except Exception:pass
    return JSONResponse({'error':'Could not identify a reference city. Select one manually.'},status_code=502)
