"""Starstruck natal chart calculations. No interpretations or persistence.

Swiss Ephemeris licensing must be resolved before exposing this as a service.
"""
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
import math
import threading

SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces']
PLANETS = {'Sun':0,'Moon':1,'Mercury':2,'Venus':3,'Mars':4,'Jupiter':5,'Saturn':6,'Uranus':7,'Neptune':8,'Pluto':9}
# Swiss built-in IDs; numbered asteroids use AST_OFFSET + catalog number.
MINOR = {'Chiron':15,'Pholus':16,'Ceres':17,'Pallas':18,'Juno':19,'Vesta':20}
ASTEROIDS = {'Hygiea':10,'Astraea':5,'Iris':7,'Psyche':16,'Amor':1221,'Union':1585,'Sappho':80,'Aphrodite':1388,'Apollo':1862,'Fortuna':19,'Fama':408,'Karma':3811,'Nemesis':128,'Eros':433,'Medusa':149,'Nessus':7066,'Dejanira':157,'Apophis':99942}
POINTS = {'Mean lunar nodes':10,'True lunar nodes':11,'Mean Black Moon Lilith':12,'True Black Moon Lilith':13}
OPTIONAL = set(MINOR) | set(ASTEROIDS) | set(POINTS) | {'Algol','Part of Fortune'}
LOCK = threading.RLock()

class ChartError(ValueError):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code

def local_to_utc(day, clock, zone, fold=None):
    """Roundtrip both folds: reject DST gaps and ask about repeated local times."""
    try:
        z = ZoneInfo(zone)
        parsed_clock = time.fromisoformat(clock)
        if parsed_clock.tzinfo is not None:
            raise ValueError('Expected a local clock time')
        naive = datetime.combine(date.fromisoformat(day), parsed_clock)
    except (ValueError, ZoneInfoNotFoundError, TypeError):
        raise ChartError('invalid_time', 'Enter a valid date, time, and IANA time zone.')
    candidates = []
    for f in (0, 1):
        aware = naive.replace(tzinfo=z, fold=f)
        utc = aware.astimezone(timezone.utc)
        if utc.astimezone(z).replace(tzinfo=None) == naive and utc not in [v[1] for v in candidates]:
            candidates.append((f, utc))
    if not candidates:
        raise ChartError('nonexistent_local_time', 'This local time did not exist because the clock moved forward. Check the recorded birth time.')
    if len(candidates) > 1 and fold is None:
        raise ChartError('ambiguous_local_time', 'This local time occurred twice. Select the first or second occurrence.')
    if fold not in (None, 0, 1):
        raise ChartError('invalid_fold', 'Time occurrence must be 0 or 1.')
    return next((u for f,u in candidates if f == fold), candidates[0][1])

def placement(longitude, speed=None, rising=None):
    lon = longitude % 360
    sign = int(lon // 30)
    result = {'longitude':round(lon,8),'sign':SIGNS[sign],'degree':round(lon % 30,6),'house':None if rising is None else (sign-int((rising%360)//30))%12+1}
    if speed is not None:
        result.update(speed=round(speed,8), retrograde=speed < 0)
    return result

def aspects(bodies):
    result=[]
    items=list(bodies.items())
    for i,(a,x) in enumerate(items):
        if a not in PLANETS: continue
        for b,y in items[i+1:]:
            if b not in PLANETS: continue
            sep=abs((x['longitude']-y['longitude']+180)%360-180)
            for angle,name in [(0,'conjunction'),(60,'sextile'),(90,'square'),(120,'trine'),(180,'opposition')]:
                orb=abs(sep-angle)
                if orb <= 6:
                    result.append({'a':a,'b':b,'aspect':name,'orb':round(orb,4)})
    return result

def validate(payload):
    if not isinstance(payload, dict):
        raise ChartError('invalid_input','Expected a chart object.')
    if isinstance(payload.get('latitude'), bool) or isinstance(payload.get('longitude'), bool):
        raise ChartError('invalid_coordinates','Coordinates must be numbers.')
    try:
        lat=float(payload['latitude']);lon=float(payload['longitude'])
        d=date.fromisoformat(payload['date'])
    except (ValueError, KeyError, TypeError, OverflowError):
        raise ChartError('invalid_input','Birth date, latitude and longitude are required.')
    if not math.isfinite(lat) or not math.isfinite(lon) or not -90 <= lat <= 90 or not -180 <= lon <= 180:
        raise ChartError('invalid_coordinates','Latitude or longitude is outside its valid range.')
    if not date(1800,1,1) <= d <= datetime.now(timezone.utc).date():
        raise ChartError('unsupported_date','This version supports birth dates from 1800 through today.')
    tradition=payload.get('tradition','tropical')
    if tradition not in ('tropical','sidereal'):
        raise ChartError('invalid_tradition','Select tropical or sidereal (Lahiri).')
    selected=payload.get('points',[])
    if not isinstance(selected,list) or len(selected)>40 or any(not isinstance(x,str) or x not in OPTIONAL for x in selected):
        raise ChartError('invalid_body','One or more selected bodies are unsupported.')
    if payload.get('house_system','W') != 'W':
        raise ChartError('invalid_houses','Only Whole Sign houses are supported in this version.')
    return lat,lon,list(dict.fromkeys(selected)),tradition

def calculate(payload, swe, ephe_path):
    lat,lon,selected,tradition=validate(payload)
    unknown=payload.get('unknown_time',False)
    if not isinstance(unknown,bool): raise ChartError('invalid_time','Unknown-time flag must be true or false.')
    utc=local_to_utc(payload['date'],'12:00' if unknown else payload.get('time',''),payload.get('timezone',''),None if unknown else payload.get('fold'))
    if utc > datetime.now(timezone.utc): raise ChartError('future_time','Birth time must be in the past.')
    warnings=[]
    if unknown: warnings.append('Unknown birth time: positions are a local-noon reference. Houses, Rising, MC, Fortune and time-sensitive aspects are omitted. Moon range spans the local calendar day.')
    jd=lambda t:swe.julday(t.year,t.month,t.day,t.hour+t.minute/60+t.second/3600)
    with LOCK:
        swe.set_ephe_path(ephe_path)
        swe.set_sid_mode(swe.SIDM_LAHIRI)
        flags=swe.FLG_SWIEPH | swe.FLG_SPEED | (swe.FLG_SIDEREAL if tradition=='sidereal' else 0)
        t=jd(utc)
        rising=None;angles=None;cusps=[]
        if not unknown:
            try:
                c,a=swe.houses_ex(t,lat,lon,b'W',swe.FLG_SIDEREAL if tradition=='sidereal' else 0)
                rising=a[0];angles={'rising':placement(a[0]),'midheaven':placement(a[1])};cusps=[placement(x) for x in c]
            except Exception:
                raise ChartError('houses_unavailable','House calculation failed for this location and time.')
        bodies={};unavailable=[]
        def calc(name,ident,required=False):
            try:
                values,returned=swe.calc_ut(t,ident,flags)
                if not returned & swe.FLG_SWIEPH:
                    raise RuntimeError('Swiss ephemeris file unavailable; fallback rejected')
                bodies[name]=placement(values[0],values[3],rising)
            except Exception:
                if required: raise ChartError('ephemeris_unavailable','Planetary ephemeris data is unavailable. The service will not substitute approximate results.')
                unavailable.append({'name':name,'reason':'Required ephemeris data is unavailable for this date.'})
        for name,ident in PLANETS.items():calc(name,ident,True)
        for name in selected:
            if name in MINOR:calc(name,MINOR[name])
            elif name in ASTEROIDS:calc(name,swe.AST_OFFSET+ASTEROIDS[name])
            elif name in POINTS:
                calc(name,POINTS[name])
                if name in ('Mean lunar nodes','True lunar nodes') and name in bodies:
                    bodies[name+' · South']=placement(bodies[name]['longitude']+180,bodies[name]['speed'],rising)
            elif name=='Algol':
                try:
                    values,canonical,returned=swe.fixstar2_ut('Algol',t,flags)
                    bodies[name]=placement(values[0],None,rising)
                    bodies[name]['kind']='fixed_star'
                except Exception:unavailable.append({'name':'Algol','reason':'Fixed-star catalog unavailable.'})
            elif name=='Part of Fortune' and not unknown:
                # Sun altitude determines the day/night formula, not a house heuristic.
                values,_=swe.calc_ut(t,swe.SUN,swe.FLG_SWIEPH)
                altitude=swe.azalt(t,swe.ECL2HOR,(lon,lat,0),0,15,(values[0],values[1],values[2]))[1]
                sun=bodies['Sun']['longitude'];moon=bodies['Moon']['longitude']
                bodies[name]=placement(rising+(moon-sun if altitude>=0 else sun-moon),None,rising)
        moon_range=None
        if unknown:
            begin=local_to_utc(payload['date'],'00:00',payload['timezone'],0)
            end=local_to_utc((date.fromisoformat(payload['date'])+timedelta(days=1)).isoformat(),'00:00',payload['timezone'],0)
            moon_range=[]
            for edge in (begin,end):
                v,r=swe.calc_ut(jd(edge),swe.MOON,flags)
                if not r & swe.FLG_SWIEPH: raise ChartError('ephemeris_unavailable','Moon ephemeris unavailable.')
                moon_range.append(placement(v[0]))
    return {'engine':'Swiss Ephemeris','engine_version':swe.version,'zodiac':tradition,'ayanamsha':'Lahiri' if tradition=='sidereal' else None,'house_system':'Whole Sign' if not unknown else None,'utc':utc.isoformat(),'unknown_time':unknown,'angles':angles,'cusps':cusps,'bodies':bodies,'aspects':[] if unknown else aspects(bodies),'aspect_policy':'Major planet-to-planet aspects, 6 degree maximum orb.','moon_day_range':moon_range,'unavailable':unavailable,'warnings':warnings}


def current_transits(payload, swe, ephe_path, now=None):
    """A point-in-time transit snapshot, not a date-range or event prediction.

    The natal reference is recalculated server-side from the user-provided birth
    details. For unknown times, time-sensitive natal Moon and angles are excluded.
    """
    if now is None:
        now = datetime.now(timezone.utc)
    if now.tzinfo is None:
        raise ChartError('invalid_time','Transit calculation requires a UTC instant.')
    now = now.astimezone(timezone.utc)
    validate(payload)
    natal = calculate({**payload, 'points': []}, swe, ephe_path)
    tradition=natal['zodiac']
    flags=swe.FLG_SWIEPH | swe.FLG_SPEED | (swe.FLG_SIDEREAL if tradition=='sidereal' else 0)
    hour=now.hour+now.minute/60+now.second/3600
    with LOCK:
        swe.set_ephe_path(ephe_path)
        swe.set_sid_mode(swe.SIDM_LAHIRI)
        jd=swe.julday(now.year,now.month,now.day,hour)
        transit={}
        rising=natal['angles']['rising']['longitude'] if natal['angles'] else None
        for name,ident in PLANETS.items():
            try:
                values,returned=swe.calc_ut(jd,ident,flags)
                if not returned & swe.FLG_SWIEPH:
                    raise RuntimeError('Swiss ephemeris file unavailable')
                transit[name]=placement(values[0],values[3],rising)
            except Exception:
                raise ChartError('ephemeris_unavailable','Current planetary ephemeris is unavailable; no approximate transit is substituted.')
    matches=[]
    for transiting,t in transit.items():
        for name,n in natal['bodies'].items():
            if name not in PLANETS or (natal['unknown_time'] and name=='Moon'):
                continue
            separation=abs((t['longitude']-n['longitude']+180)%360-180)
            for angle,aspect in [(0,'conjunction'),(60,'sextile'),(90,'square'),(120,'trine'),(180,'opposition')]:
                orb=abs(separation-angle)
                if orb<=3:
                    speed=t.get('speed',0)
                    next_separation=abs((t['longitude']+speed/1440-n['longitude']+180)%360-180)
                    delta=abs(next_separation-angle)-orb
                    phase=('near exact' if orb<=0.01 else 'indeterminate' if abs(delta)<1e-7
                           else 'applying' if delta<0 else 'separating')
                    matches.append({'transiting':transiting,'natal':name,'aspect':aspect,'orb':round(orb,4),
                                    'natal_sign':n['sign'],'natal_degree':n['degree'],'natal_house':n['house'],
                                    'transit_sign':t['sign'],'transit_degree':t['degree'],'transit_house':t['house'],
                                    'phase':phase})
    matches.sort(key=lambda a:(a['orb'],a['transiting'],a['natal']))
    return {'as_of':now.isoformat(),'engine':'Swiss Ephemeris','zodiac':tradition,
            'unknown_time':natal['unknown_time'],'positions':transit,'aspects':matches,
            'aspect_policy':'Current major transit-to-natal planet aspects within 3 degrees. Applying/separating is instantaneous motion towards/away from exactness, not a forecast.',
            'warnings':['Unknown birth time: natal Moon aspects and natal houses are omitted.'] if natal['unknown_time'] else []}


def collective_daily(payload, swe, ephe_path, now=None):
    """Geocentric tropical sky for noon on the requested zone's current local day.
    A location is optional; houses are only calculated when coordinates are supplied.
    Unlike a natal chart, a noon reference later today is intentional and valid.
    """
    if not isinstance(payload,dict):raise ChartError('invalid_input','Expected a location context.')
    zone=payload.get('timezone')
    try:
        if not isinstance(zone,str) or len(zone)>80:raise ValueError()
        tz=ZoneInfo(zone)
    except (ZoneInfoNotFoundError,ValueError,TypeError):
        raise ChartError('invalid_timezone','Select a valid IANA time zone.')
    now=now or datetime.now(timezone.utc)
    if now.tzinfo is None:raise ChartError('invalid_time','A timezone-aware reference is required.')
    day=now.astimezone(tz).date()
    utc=local_to_utc(day.isoformat(),'12:00',zone)
    has_coordinates=payload.get('latitude') is not None or payload.get('longitude') is not None
    lat=lon=None
    if has_coordinates:
        lat,lon=validate_coordinates(payload)
    warnings=[];bodies={};cusps=[];angles=None;rising=None
    with LOCK:
        swe.set_ephe_path(ephe_path)
        t=swe.julday(utc.year,utc.month,utc.day,utc.hour+utc.minute/60+utc.second/3600)
        flags=swe.FLG_SWIEPH | swe.FLG_SPEED
        if has_coordinates:
            try:
                c,a=swe.houses_ex(t,lat,lon,b'W',0)
                rising=a[0];angles={'rising':placement(a[0]),'midheaven':placement(a[1])};cusps=[placement(x) for x in c]
            except Exception:
                warnings.append('Houses could not be calculated for this location; planetary positions are shown without houses.')
        else:
            warnings.append('No current reference city selected. The chart shows geocentric planetary positions without houses.')
        for name,ident in PLANETS.items():
            try:
                v,returned=swe.calc_ut(t,ident,flags)
                if not returned & swe.FLG_SWIEPH:raise RuntimeError('Swiss ephemeris data unavailable')
                bodies[name]=placement(v[0],v[3],rising)
            except Exception:
                raise ChartError('ephemeris_unavailable','Daily ephemeris data is unavailable. No approximate sky is substituted.')
    contacts=sorted((a for a in aspects(bodies) if a['orb']<=3), key=lambda a:a['orb'])
    return {'engine':'Swiss Ephemeris','engine_version':swe.version,'zodiac':'tropical',
            'reference_kind':'daily_noon','local_date':day.isoformat(),'timezone':zone,
            'reference_local':utc.astimezone(tz).isoformat(),'reference_utc':utc.isoformat(),
            'house_system':'Whole Sign' if angles else None,'angles':angles,'cusps':cusps,
            'bodies':bodies,'aspects':contacts,'warnings':warnings,
            'aspect_policy':'Major sky-to-sky planetary contacts within 3 degrees at local noon. Not a personalized or full-day event forecast.'}


def validate_coordinates(payload):
    try:
        if isinstance(payload.get('latitude'),bool) or isinstance(payload.get('longitude'),bool):raise ValueError()
        lat=float(payload['latitude']);lon=float(payload['longitude'])
        if not math.isfinite(lat) or not math.isfinite(lon) or not -90<=lat<=90 or not -180<=lon<=180:raise ValueError()
        return lat,lon
    except (ValueError,KeyError,TypeError,OverflowError):
        raise ChartError('invalid_coordinates','A valid latitude and longitude are required together.')
