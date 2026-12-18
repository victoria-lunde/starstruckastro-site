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
        self.assertEqual(manifest['start_url'],'/app/#dashboard')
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
        for page in ['movement','journal','plans','human-design']:
            self.assertIn('hidden data-page="'+page+'"',s)
        self.assertIn('data-page="transits"',s)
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
