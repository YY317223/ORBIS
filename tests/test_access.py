"""Run with python -m unittest discover -s tests. Browser checks require Playwright."""
import json
import os
import sys
import tempfile
import threading
import unittest
from contextlib import ExitStack
from http.client import HTTPConnection
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None


class GuestAccess(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        with patch.dict(os.environ, ORBIS_DATA_DIR=tmp.name):
            import app
        cls.app = app
        mocks = ExitStack()
        cls.addClassCleanup(mocks.close)
        mocks.enter_context(patch.object(app.mailer, 'send', return_value=('outbox', None)))
        mocks.enter_context(patch.object(app.Handler, 'log_message', lambda *args: None))
        cls.server = app.ThreadingHTTPServer(('127.0.0.1', 0), app.Handler)
        cls.addClassCleanup(cls.server.server_close)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.server.shutdown)

    def request(self, path, status, data=None, **headers):
        conn = HTTPConnection(*self.server.server_address, timeout=10)
        try:
            body = json.dumps(data) if data is not None else None
            conn.request('POST' if body else 'GET', '/api/' + path, body, headers)
            response = conn.getresponse()
            self.assertEqual(response.status, status, path)
            return json.loads(response.read())
        finally:
            conn.close()

    def test_guest(self):
        self.request('status', 200)
        for path in ('country?iso=CAN', 'country/detail?iso=CAN', 'country/status?iso=CAN',
                     'atlas', 'wb', 'fx', 'predict?iso=CAN', 'subscriptions', 'admin/wb'):
            with self.subTest(path=path):
                self.request(path, 401)
        for path in ('country/request', 'subscribe', 'unsubscribe'):
            self.request(path, 401, {'iso3': 'CAN', 'email': 'guest@example.org', 'codes': ['CAN']})

    def test_signed_in(self):
        data = {'email': 'reader@example.org', 'password': 'local-test'}
        login = self.request('auth/register', 200, data)
        bearer = {'Authorization': 'Bearer ' + login['access_token']}
        cookie = {'Cookie': 'orbis_sid=' + login['token']}
        self.assertIn('CAN', self.request('atlas', 200, **cookie)['card']['index'])
        self.request('wb', 200, **cookie)
        self.request('fx', 200, **bearer)
        self.request('subscriptions', 403, **bearer)
        sub = self.request('subscribe', 200, {'email': data['email'], 'codes': ['CAN']}, **bearer)
        self.assertEqual(sub['watched'], 1)
        self.request('auth/logout', 200, {}, **cookie)
        self.request('subscribe', 401, {}, **bearer)
        self.request('fx', 401, **cookie)
        new_login = self.request('auth/login', 200, data)
        self.request('fx', 200, Authorization='Bearer ' + new_login['access_token'])
        # An email recipient must still be able to opt out without a session.
        self.assertTrue(self.request('unsubscribe?fmt=json&token=' + sub['token'], 200)['ok'])

    def test_data_refresh_preserves_access(self):
        import ondemand_patch
        html = Path(self.app.PAGE).read_text(encoding='utf-8')
        self.assertEqual(ondemand_patch.apply(html), html)

    @unittest.skipUnless(sync_playwright, 'Playwright not installed')
    def test_browser(self):
        base = 'http://%s:%s' % self.server.server_address
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=os.getenv('ORBIS_TEST_BROWSER'),
                                         args=['--enable-unsafe-swiftshader'])
            page = browser.new_page(viewport={'width': 1440, 'height': 900})
            page.set_default_timeout(15000)
            errors, calls = [], []
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.on('request', lambda req: calls.append(urlsplit(req.url).path))
            page.route('**/*', lambda route: route.continue_() if
                       route.request.url.startswith(base + '/') else route.abort())
            page.goto(base + '/?explore=trade')
            page.locator('#ag-guest').click()
            page.wait_for_selector('#authgate.gone', state='attached')
            page.keyboard.press('h')
            for selector in ('#uzCmp', '#uzSub', '#insbtn', '#exploreBtn', '[data-go=duel]'):
                self.assertFalse(page.is_visible(selector), selector)
                page.eval_on_selector(selector, 'e=>e.click()')
            self.assertEqual(page.locator('#addpick.on,#subbar.on,#insight.on,body.exploring').count(), 0)
            self.assertEqual(page.evaluate("window.__globe.compare('加拿大')"), [])
            page.goto(base + '/#/c/CAN?c=CAN,USA')
            page.locator('#ag-guest').click()
            page.wait_for_selector('#countryLogin')
            self.assertEqual(page.inner_text('#cname'), '加拿大')
            self.assertEqual(page.evaluate('window.__globe.info().cmp'), [])
            for selector in ('#cstats', '#cacts', '#cstory', '#culture', '#odBtn', '#pcard'):
                self.assertFalse(page.is_visible(selector), selector)
            self.assertFalse(set(calls) & {'/api/atlas', '/api/fx', '/api/wb', '/api/country/detail', '/api/subscribe'})
            page.locator('#countryLogin').click()
            page.locator('[data-m=reg]').click()
            page.fill('#ag-email', 'browser@example.org')
            page.fill('#ag-pass', 'local-test')
            page.click('#ag-go')
            page.wait_for_selector('#cstats .v')
            self.assertIn('GDP', page.inner_text('#cstats'))
            page.wait_for_selector('#odBtn')
            page.wait_for_selector('#culture .citem')
            page.wait_for_selector('#csnap')
            self.assertTrue(page.is_visible('#cadd'))
            page.goto(base + '/#/c/CAN?c=CAN,USA')
            page.reload()
            page.click('#ag-continue')
            page.wait_for_selector('#cmp.on', state='attached')
            self.assertEqual(len(page.evaluate('window.__globe.info().cmp')), 2)
            page.goto(base + '/?explore=trade')
            page.click('#ag-continue')
            page.wait_for_selector('body.exploring')
            page.keyboard.press('Escape')
            page.click('#insbtn')
            page.wait_for_selector('#insight.on')
            page.click('#insx')
            page.click('#uzSub')
            page.wait_for_selector('#subbar.on')
            page.select_option('#subadd', 'CAN')
            page.fill('#cmpmail', 'browser@example.org')
            with page.expect_response(base + '/api/subscribe') as response:
                page.click('#cmpsubbtn')
            self.assertEqual(response.value.status, 200)
            page.wait_for_selector('#cmpunsub')
            calls.clear()
            page.reload()
            page.wait_for_selector('#ag-continue')
            page.click('#ag-guest')
            page.wait_for_selector('#authgate.gone', state='attached')
            page.wait_for_selector('#welcome.on', state='detached')
            self.assertEqual(page.locator('#explorer,#pcard,#odBtn').count(), 0)
            self.assertFalse(page.is_visible('#insbtn'))
            self.assertEqual(page.input_value('#cmpmail'), '')
            self.assertFalse(page.get_attribute('#cmpunsub', 'data-mail'))
            self.assertNotIn('/api/fx', calls)
            self.assertNotIn('/api/atlas', calls)
            self.assertEqual(errors, [])
            browser.close()
