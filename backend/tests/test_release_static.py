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
    def test_no_fake_paid_checkout(self):
        s=(ROOT/'app/index.html').read_text()
        self.assertNotIn('data-unavailable="Monthly membership"',s)
        self.assertNotIn('data-unavailable="Full chart reading"',s)
