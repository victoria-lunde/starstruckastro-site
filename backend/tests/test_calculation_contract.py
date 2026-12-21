"""Deterministic adapter tests; these do not validate astronomical accuracy."""
import unittest
from chart_engine import calculate, current_transits, collective_daily, ChartError
from datetime import datetime, timezone

class FakeSwiss:
    FLG_SWIEPH=2
    FLG_SPEED=256
    FLG_SIDEREAL=65536
    SIDM_LAHIRI=1
    AST_OFFSET=10000
    SUN=0
    MOON=1
    ECL2HOR=0
    version='test-double'
    def set_ephe_path(self,path):pass
    def set_sid_mode(self,mode):pass
    def julday(self,y,m,d,h):return 2451545+h/24
    def houses_ex(self,*args):return tuple(i*30 for i in range(12)),(18,278)
    def calc_ut(self,t,ident,flags):
        if ident>=10000:raise ValueError('Missing asteroid file')
        return (ident*30+2,0,1,-1 if ident==4 else 1,0,0),flags
    def fixstar2_ut(self,*args):raise ValueError('Missing catalog')
    def azalt(self,*args):return (0,20,20)

class CalculationContract(unittest.TestCase):
    def payload(self,**changes):
        return dict(dict(date='2000-01-01',time='12:00',timezone='Etc/UTC',
                    latitude=0,longitude=0,points=[]),**changes)
    def test_known_time_and_missing_optional_data(self):
        c=calculate(self.payload(points=['Medusa','Algol','Part of Fortune']),FakeSwiss(),'/unused')
        self.assertEqual(c['angles']['rising']['degree'],18)
        self.assertEqual(len(c['cusps']),12)
        self.assertTrue(c['bodies']['Mars']['retrograde'])
        self.assertEqual(c['bodies']['Part of Fortune']['longitude'],48)
        self.assertEqual([p['name'] for p in c['unavailable']],['Medusa','Algol'])
    def test_unknown_omits_time_sensitive_results(self):
        c=calculate(self.payload(unknown_time=True),FakeSwiss(),'/unused')
        self.assertIsNone(c['angles'])
        self.assertEqual(c['cusps'],[])
        self.assertEqual(c['aspects'],[])
        self.assertTrue(all(p['house'] is None for p in c['bodies'].values()))
        self.assertEqual(len(c['moon_day_range']),2)
    def test_transit_snapshot_excludes_uncertain_natal_moon(self):
        now=datetime(2026,12,18,12,tzinfo=timezone.utc)
        c=current_transits(self.payload(unknown_time=True),FakeSwiss(),'/unused',now)
        self.assertEqual(c['as_of'],now.isoformat())
        self.assertEqual(len(c['positions']),10)
        self.assertTrue(c['aspects'])
        self.assertTrue(all(a['natal']!='Moon' and a['orb']<=3 for a in c['aspects']))
        self.assertTrue(all(x['house'] is None for x in c['positions'].values()))
    def test_approximation_fallback_rejected(self):
        class Fallback(FakeSwiss):
            def calc_ut(self,*args):return (0,0,0,0,0,0),0
        with self.assertRaises(ChartError) as ctx:
            calculate(self.payload(),Fallback(),'/unused')
        self.assertEqual(ctx.exception.code,'ephemeris_unavailable')


class PersonalizedTransitContract(unittest.TestCase):
    def test_known_birth_time_exposes_transit_evidence(self):
        payload=dict(date='2000-01-01',time='12:00',timezone='Etc/UTC',
                     latitude=0,longitude=0,points=[])
        result=current_transits(payload,FakeSwiss(),'/unused',datetime(2026,12,18,12,tzinfo=timezone.utc))
        self.assertTrue(result['aspects'])
        for a in result['aspects']:
            self.assertIn(a['phase'], ('near exact','indeterminate','applying','separating'))
            self.assertIsInstance(a['natal_house'],int)
            self.assertIsInstance(a['transit_house'],int)
            self.assertIsInstance(a['natal_degree'],(float,int))
            self.assertIn('transit_degree',a)
    def test_motion_distinguishes_applying_from_separating(self):
        class MotionSwiss(FakeSwiss):
            def julday(self,y,m,d,h):return y
            def calc_ut(self,t,ident,flags):
                lon=ident*30+2
                if t==2026 and ident==5:
                    # Jupiter starts 1° before a 150° angle to natal Sun,
                    # but is 1° before a trine to natal Moon.
                    lon=151
                return (lon,0,1,1,0,0),flags
        payload=dict(date='2000-01-01',time='12:00',timezone='Etc/UTC',latitude=0,longitude=0,points=[])
        now=datetime(2026,12,18,12,tzinfo=timezone.utc)
        result=current_transits(payload,MotionSwiss(),'/unused',now)
        aspect=next(a for a in result['aspects'] if a['transiting']=='Jupiter' and a['natal']=='Moon' and a['aspect']=='trine')
        self.assertEqual(aspect['phase'],'applying')
        class Reverse(MotionSwiss):
            def calc_ut(self,t,ident,flags):
                value,ret=super().calc_ut(t,ident,flags)
                if t==2026 and ident==5:value=(*value[:3],-1,*value[4:])
                return value,ret
        result=current_transits(payload,Reverse(),'/unused',now)
        aspect=next(a for a in result['aspects'] if a['transiting']=='Jupiter' and a['natal']=='Moon' and a['aspect']=='trine')
        self.assertEqual(aspect['phase'],'separating')
        unknown=current_transits({**payload,'unknown_time':True},MotionSwiss(),'/unused',now)
        self.assertTrue(all(a['natal']!='Moon' and a['natal_house'] is None and a['transit_house'] is None for a in unknown['aspects']))



class CollectiveDailyContract(unittest.TestCase):
    def test_noon_reference_uses_local_calendar_day(self):
        instant=datetime(2027,1,8,2,tzinfo=timezone.utc)
        chicago=collective_daily({'timezone':'America/Chicago'},FakeSwiss(),'/unused',instant)
        tokyo=collective_daily({'timezone':'Asia/Tokyo'},FakeSwiss(),'/unused',instant)
        self.assertEqual(chicago['local_date'],'2027-01-07')
        self.assertEqual(chicago['reference_utc'],'2027-01-07T18:00:00+00:00')
        self.assertEqual(tokyo['local_date'],'2027-01-08')
        self.assertEqual(tokyo['reference_utc'],'2027-01-08T03:00:00+00:00')
        self.assertEqual(chicago['zodiac'],'tropical')
        self.assertFalse(chicago['cusps'])
        self.assertIsNone(chicago['angles'])
        self.assertTrue(all(x['house'] is None for x in chicago['bodies'].values()))
    def test_coordinate_context_supplies_houses(self):
        c=collective_daily({'timezone':'America/Chicago','latitude':32.5,'longitude':-97},FakeSwiss(),'/unused',datetime(2027,7,8,2,tzinfo=timezone.utc))
        self.assertEqual(c['reference_utc'],'2027-07-07T17:00:00+00:00')
        self.assertEqual(c['house_system'],'Whole Sign')
        self.assertEqual(len(c['cusps']),12)
        self.assertTrue(all(p['house'] for p in c['bodies'].values()))
        self.assertTrue(all(a['orb']<=3 for a in c['aspects']))
    def test_rejects_bad_context(self):
        for inp in [{'timezone':'Not/Real'},{'timezone':'UTC','latitude':2},{'timezone':'UTC','latitude':True,'longitude':43}]:
            with self.assertRaises(ChartError):collective_daily(inp,FakeSwiss(),'/unused')

if __name__=='__main__':unittest.main()
