from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'studio'))
from serve import Studio, ASSETS, LABS

class LocalStudio(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=ThreadingHTTPServer(('127.0.0.1',0),Studio)
        cls.worker=Thread(target=cls.server.serve_forever,daemon=True)
        cls.worker.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.worker.join()
        cls.server.server_close()

    def request(self,path,method='GET',headers=None):
        conn=HTTPConnection('127.0.0.1',self.server.server_port)
        conn.request(method,path,headers=headers or {})
        res=conn.getresponse()
        data=res.read()
        conn.close()
        return res,data

    def test_routes(self):
        for path in ASSETS:
            with self.subTest(path=path):
                res,data=self.request(path)
                self.assertEqual(res.status,200)
                self.assertTrue(data)
                self.assertEqual(res.getheader('Cache-Control'),'no-store')
                self.assertIn('microphone=()',res.getheader('Permissions-Policy'))
                if path not in ('/','/camera/'):
                    self.assertIn('camera=()',res.getheader('Permissions-Policy'))

    def test_six_embedded_labs(self):
        for path in ['/camera/']+['/lab/'+k for k in LABS]:
            res,data=self.request(path)
            self.assertEqual(data.count(b'src="/bridge.js"'),1)
            self.assertIn("frame-ancestors 'self'",res.getheader('Content-Security-Policy'))

    def test_restricted_routes(self):
        for path in ['/../README.md','/.git/config','/studio/serve.py','/runs/','/lab/unknown']:
            self.assertEqual(self.request(path)[0].status,404)
        self.assertEqual(self.request('/',headers={'Host':'invalid.example'})[0].status,403)
        self.assertEqual(self.request('/','POST')[0].status,501)

if __name__=='__main__':
    unittest.main(verbosity=2)
