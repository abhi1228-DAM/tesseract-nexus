import sys
import unittest
from pathlib import Path
from threading import Thread
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "physical"))
from serve import Handler
class ServerTests(unittest.TestCase):
    def test_local_allowlist(self):
        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                def req(path, host=None, method="GET"):
                    conn = HTTPConnection("127.0.0.1", server.server_port)
                    conn.request(method,path,headers={} if host is None else {"Host":host})
                    r=conn.getresponse(); result=(r.status,r.getheaders(),r.read());conn.close();return result
                status,headers,data=req("/")
                self.assertEqual(status,200)
                self.assertIn(b"Camera calibration",data)
                self.assertIn(("Cache-Control","no-store"),headers)
                self.assertEqual(req("/summary.json")[0],200)
                self.assertEqual(req("/../README.md")[0],404)
                self.assertEqual(req("/.git/config")[0],404)
                self.assertEqual(req("/",host="example.com")[0],403)
                self.assertEqual(req("/",method="POST")[0],501)
            finally:
                server.shutdown()
                worker.join()
if __name__=="__main__":
    unittest.main()
