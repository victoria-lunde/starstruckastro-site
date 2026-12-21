"""Protect the frontend integration contract without claiming browser QA."""
import json
import re
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]

class ReleaseStatic(unittest.TestCase):
    def test_app_routes_match(self):
        self.assertEqual((ROOT/'app.html').read_bytes(),(ROOT/'app/index.html').read_bytes())
    def test_one_api_host_and_submit(self):
        s=(ROOT/'app/index.html').read_text()
        self.assertEqual(s.count('name="chart-api-base"'),1)
        form=s.split('id="birth-form"',1)[1].split('</form>',1)[0]
        self.assertEqual(form.count('type="submit"'),1)
        self.assertIn('name="consent"',form)
        self.assertNotIn("$('#birth-form').onsubmit",s)
    def test_profile_loads_before_chart(self):
        s=(ROOT/'app/index.html').read_text()
        scripts=['/backend/birth-profile.js','/backend/engine-client.js','/backend/personal-insights.js']
        indices=[s.index('src="'+p+'"') for p in scripts]
        self.assertEqual(indices,sorted(indices))
        for name in scripts:self.assertTrue((ROOT/name.lstrip('/')).is_file())
    def test_manifest_assets(self):
        manifest=json.loads((ROOT/'app/manifest.webmanifest').read_text())
        self.assertEqual(manifest['start_url'],'/app/#home')
        for icon in manifest['icons']:self.assertTrue((ROOT/icon['src'].lstrip('/')).is_file())
    def test_agpl_notice_and_original_license(self):
        s=(ROOT/'app/index.html').read_text()
        self.assertIn('Download corresponding source (AGPL v3)',s)
        self.assertIn('https://starstruck-chart-engine.onrender.com/source',s)
        self.assertIn('GNU AFFERO GENERAL PUBLIC LICENSE',(ROOT/'LICENSE').read_text())
        self.assertEqual((ROOT/'LICENSE').read_bytes(),(ROOT/'backend/COPYING').read_bytes())
        self.assertIn('MIT License',(ROOT/'LICENSE-MIT-2026').read_text())
        self.assertEqual((ROOT/'LICENSE-MIT-2026').read_bytes(),(ROOT/'backend/LICENSE-MIT-2026').read_bytes())
        cfg=(ROOT/'render.yaml').read_text()
        self.assertIn('key: SWISSEPH_LICENSE_MODE\n        value: agpl',cfg)
        self.assertIn('key: ENGINE_ENABLED\n        value: "false"',cfg)
    def test_no_fake_paid_checkout(self):
        s=(ROOT/'app/index.html').read_text()
        self.assertNotIn('data-unavailable="Monthly membership"',s)
        self.assertNotIn('data-unavailable="Full chart reading"',s)
    def test_auth_and_chart_cloud_storage(self):
        s=(ROOT/'app/index.html').read_text()
        self.assertIn('id="auth-screen"',s)
        self.assertIn('<div class="app" hidden>',s)
        self.assertIn('id="auth-signout"',s)
        self.assertIn('id="auth-code-form"',s)
        auth=(ROOT/'backend/auth.js').read_text()
        self.assertIn('signInWithOtp',auth)
        self.assertIn('verifyOtp',auth)
        self.assertIn('auth.getUser()',auth)
        self.assertIn('profile.connect(client,data.user)',auth)
        profile=(ROOT/'backend/birth-profile.js').read_text()
        self.assertNotIn('localStorage',profile)
        self.assertIn("from('birth_profiles')",profile)
        self.assertIn("eq('user_id',user.id)",profile)
        self.assertNotIn("localStorage",s)
        migration=(ROOT/'supabase/migrations/20261218154654_starstruck_private_birth_profiles.sql').read_text()
        self.assertIn('enable row level security',migration)
        self.assertIn('references auth.users(id) on delete cascade',migration)
        self.assertEqual(migration.count('create policy'),4)
        self.assertEqual(migration.count('(select auth.uid()) = user_id'),5)
    def test_beta_navigation(self):
        s=(ROOT/'app/index.html').read_text()
        for page in ['movement','journal','plans']:
            self.assertIn('hidden data-page="'+page+'"',s)
        self.assertIn('data-page="transits"',s)
    def test_my_hd_phase_two_preview_only(self):
        s=(ROOT/'app/index.html').read_text()
        self.assertIn('data-page="human-design" class="phase-locked" aria-label="MY HD, locked until Phase 2"',s)
        self.assertIn("'chart','human-design','insights'",s)
        hd=s.split('<section id="human-design"',1)[1].split('</section>',1)[0]
        self.assertIn('LOCKED · PHASE 2',hd)
        self.assertIn('Coming in Phase 2.',hd)
        self.assertNotIn('<form',hd)
        self.assertNotIn('<input',hd)
        self.assertNotIn('data-unavailable',hd)
        self.assertIn('data-go="chart"',hd)
        self.assertNotIn("'human-design'",(ROOT/'backend/birth-profile.js').read_text())
        css=(ROOT/'app/brand.css').read_text()
        self.assertIn('.hd-lock{color:var(--premium-lock)',css)
    def test_personal_daily_reading_and_preferences(self):
        s=(ROOT/'app/index.html').read_text()
        self.assertIn('id="dashboard-greeting"',s)
        self.assertIn('id="dashboard-big-three"',s)
        self.assertIn('id="reading-preferences-form"',s)
        self.assertIn('id="major-reading-list"',s)
        js=(ROOT/'backend/personal-insights.js').read_text()
        self.assertIn("TODAY · PERSONAL TRANSIT READING",js)
        self.assertIn("TODAY · NATAL REFLECTION",js)
        self.assertIn("starstruck:sky-updated",js)
        self.assertIn("profile.updatePreferences",js)
        snapshot=(ROOT/'backend/current-sky.js').read_text()
        self.assertIn("currentKey()!==accountKey",snapshot)
        self.assertIn("JSON.stringify(p.birthInput)",snapshot)

    def test_collective_home_and_private_chart_are_distinct(self):
        s=(ROOT/'app/index.html').read_text()
        self.assertIn('data-page="home" class="active"',s)
        self.assertIn('data-page="chart"><span>◎</span> MY ASTRO',s)
        self.assertIn('id="home-use-location"',s)
        self.assertIn('id="home-zone-only"',s)
        self.assertIn('id="unknown-birth-warning"',s)
        self.assertNotIn('value="sidereal"',s)
        auth=(ROOT/'backend/auth.js').read_text()
        self.assertIn("if(freshLogin||!location.hash)location.hash='home'",auth)
        home=(ROOT/'backend/collective-home.js').read_text()
        self.assertIn("getCurrentPosition",home)
        self.assertNotIn("watchPosition",home)
        self.assertNotIn("localStorage",home)
        self.assertNotIn("birthInput",home)
        self.assertIn("Math.round(pos.coords.latitude*100)/100",home)
        self.assertIn("body:JSON.stringify(payload)",home)
        self.assertIn("next===account",home)
    def test_catalog_and_brand_assets(self):
        s=(ROOT/'app/index.html').read_text()
        for token in ('point-search','point-select-all','point-clear-all','point-category'):
            self.assertIn('id="'+token+'"',s)
        self.assertIn('/app/brand.css',s)
        self.assertIn('/backend/point-catalog.js',s)
        brand=(ROOT/'app/brand.css').read_text()
        self.assertIn('#FF55BE',brand)
        self.assertIn('#D291BF',brand)
        public=(ROOT/'index.html').read_text()
        self.assertIn('/assets/monochrome-muse.webp',public)
        self.assertIn('/app/#home',public)
        self.assertTrue((ROOT/'assets/monochrome-muse.webp').is_file())
