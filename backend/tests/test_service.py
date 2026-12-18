"""HTTP contract tests with fake dependencies; not ephemeris validation."""
import os
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from service import app

class ServiceTests(unittest.TestCase):
    def setUp(self):
        self.client=TestClient(app)
    def test_disabled_health_and_chart(self):
        with patch.dict(os.environ, {'ENGINE_ENABLED':'false','GEOAPIFY_API_KEY':''}):
            r=self.client.get('/health')
            self.assertFalse(r.json()['enabled'])
            self.assertEqual(r.headers['cache-control'],'no-store')
            self.assertEqual(self.client.post('/api/chart',json={}).status_code,503)
            self.assertEqual(self.client.post('/api/transits',json={}).status_code,503)
    def test_chart_license_gate(self):
        with patch.dict(os.environ, {'ENGINE_ENABLED':'true','SWISSEPH_LICENSE_MODE':''}):
            self.assertEqual(self.client.post('/api/chart',json={}).status_code,503)
            self.assertEqual(self.client.post('/api/transits',json={}).status_code,503)
    def test_locations_validation(self):
        self.assertEqual(self.client.get('/api/locations?q=a').status_code,400)
    def test_request_size_limit(self):
        self.assertEqual(self.client.post('/api/chart',content='a'*8193).status_code,413)
    def test_cors_allowlist(self):
        r=self.client.options('/api/chart',headers={'Origin':'https://starstruckastro.com','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'})
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.headers['access-control-allow-origin'],'https://starstruckastro.com')
        r=self.client.options('/api/chart',headers={'Origin':'https://not-starstruck.example','Access-Control-Request-Method':'POST'})
        self.assertEqual(r.status_code,400)
        self.assertNotIn('access-control-allow-origin',r.headers)
