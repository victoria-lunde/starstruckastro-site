"""HTTP contract tests with fake dependencies; not ephemeris validation."""
import os
import json
from io import BytesIO
from urllib.parse import urlparse,parse_qs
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
    def test_agpl_requires_exact_source_commit(self):
        settings={'ENGINE_ENABLED':'true','SWISSEPH_LICENSE_MODE':'agpl',
                  'RENDER_GIT_COMMIT':'main','SOURCE_COMMIT':''}
        with patch.dict(os.environ,settings):
            self.assertFalse(self.client.get('/health').json()['enabled'])
            self.assertEqual(self.client.get('/source').status_code,503)
            self.assertEqual(self.client.post('/api/chart',json={}).status_code,503)
            self.assertEqual(self.client.post('/api/transits',json={}).status_code,503)
    def test_agpl_corresponding_source_is_free_and_exact(self):
        sha='a'*40
        settings={'ENGINE_ENABLED':'false','SWISSEPH_LICENSE_MODE':'agpl',
                  'RENDER_GIT_COMMIT':sha}
        expected='https://github.com/victoria-lunde/starstruckastro-site/archive/'+sha+'.tar.gz'
        with patch.dict(os.environ,settings):
            r=self.client.get('/source',follow_redirects=False)
            self.assertEqual(r.status_code,307)
            self.assertEqual(r.headers['location'],expected)
            self.assertEqual(r.headers['link'],'<'+expected+'>; rel="source"')
            health=self.client.get('/health').json()
            self.assertFalse(health['enabled'])
            self.assertEqual(health['source_url'],expected)
    def test_manual_verified_source_commit(self):
        with patch.dict(os.environ,{'RENDER_GIT_COMMIT':'','SOURCE_COMMIT':'B'*40,
                                    'SWISSEPH_LICENSE_MODE':'agpl','ENGINE_ENABLED':'true'}):
            self.assertTrue(self.client.get('/health').json()['enabled'])
            self.assertIn('b'*40,self.client.get('/health').json()['source_url'])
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

    def test_collective_fails_closed_when_disabled(self):
        with patch.dict(os.environ,{'ENGINE_ENABLED':'false'}):
            self.assertEqual(self.client.post('/api/collective',json={'timezone':'America/Chicago'}).status_code,503)
    def test_city_lookup_validates_and_rounds_coordinates(self):
        self.assertEqual(self.client.post('/api/location-context',json={'latitude':1}).status_code,400)
        self.assertEqual(self.client.post('/api/location-context',content='a'*2049).status_code,413)
        fixture={'results':[{'city':'Example City','state':'Example Region','country':'Example Country','formatted':'PRIVATE STREET MUST NOT LEAK','timezone':{'name':'America/Chicago'}}]}
        def fake_open(request,timeout):
            query=parse_qs(urlparse(request.full_url).query)
            self.assertEqual(query['lat'],['33.12'])
            self.assertEqual(query['lon'],['-97.12'])
            self.assertEqual(query['type'],['city'])
            return BytesIO(json.dumps(fixture).encode())
        with patch.dict(os.environ,{'GEOAPIFY_API_KEY':'fake-test-key'}),patch('service.urlopen',fake_open):
            r=self.client.post('/api/location-context',json={'latitude':33.123456,'longitude':-97.123456})
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json()['label'],'Example City, Example Region, Example Country')
            self.assertNotIn('PRIVATE STREET',r.text)
            self.assertEqual(r.headers['cache-control'],'no-store')
