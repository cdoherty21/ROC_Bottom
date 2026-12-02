"""Local-only ROC Studio HTTP server. Python 3.10+, no pip packages."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import shutil
import threading
import webbrowser
import argparse
from urllib.parse import urlsplit, parse_qs
import roc_engine as engine
import nys_reference as nys
import world_store as store
import world_acquire as acquisition
import world_reference as reference

JOB = {"state": "idle"}
JOB_CANCEL = threading.Event()
JOB_PAUSE = threading.Event()

def progress(*args):
    if JOB_CANCEL.is_set(): raise ValueError("Cancelled; previous snapshot retained")
    while JOB_PAUSE.is_set():
        if JOB_CANCEL.wait(.2): raise ValueError("Cancelled; previous snapshot retained")
    JOB.update(state="running", phase=args[0], current=args[1:], error=None)

def worker(reference_only=False):
    try:
        if reference_only:
            reference.acquire(progress); JOB.update(state="complete",phase="NYS reference ready")
        else:
            result=acquisition.run(progress=progress)
            JOB.update(state="complete", snapshot=result["id"])
    except Exception as exc:
        JOB.update(state="failed", error=str(exc))
    finally:
        LOCK.release()

ROOT = Path(__file__).resolve().parent
LOCK = threading.Lock()

class Handler(BaseHTTPRequestHandler):
    def send_data(self, payload, status=200, mime="application/json; charset=utf-8"):
        data = payload if isinstance(payload, bytes) else json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = urlsplit(self.path).path
        try:
            if path == "/":
                return self.send_data((ROOT/"studio.html").read_bytes(), mime="text/html; charset=utf-8")
            if path == "/play":
                return self.send_data((ROOT/"play.html").read_bytes(), mime="text/html; charset=utf-8")
            if path == "/play.js":
                return self.send_data((ROOT/"play.js").read_bytes(), mime="application/javascript; charset=utf-8")
            if path == "/world_panel.js":
                return self.send_data((ROOT/"world_panel.js").read_bytes(), mime="application/javascript; charset=utf-8")
            if path == "/world.js":
                return self.send_data((ROOT/"world.js").read_bytes(), mime="application/javascript; charset=utf-8")
            if path == "/api/snapshot":
                query=parse_qs(urlsplit(self.path).query)
                unchanged=query.get("known",[None])[0]==store.active() and store.active() is not None
                return self.send_data({"unchanged":unchanged,"world":None if unchanged else store.manifest(), "snapshots":store.snapshots(), "profiles":store.PROFILES,"hardware":store.hardware(), "used":store.used(), "budget":store.BUDGET, "free":shutil.disk_usage(store.ROOT.parent if not store.ROOT.exists() else store.ROOT).free if store.ROOT.parent.exists() else None, "reference":reference.status(), "job":dict(JOB)})
            if path == "/api/reference/chunk":
                cid=parse_qs(urlsplit(self.path).query).get("id",[""])[0]
                return self.send_data({"reference":reference.query_chunk(cid)})
            if path == "/api/chunk":
                query=parse_qs(urlsplit(self.path).query)
                data=store.read_chunk(query.get("snapshot",[None])[0],query.get("id",[""])[0],render=True)
                return self.send_data(data if data else {"error":"Missing chunk"},200 if data else 404)
            if path == "/api/world":
                region = parse_qs(urlsplit(self.path).query).get("region", ["park"])[0]
                return self.send_data({"world":engine.load(region)})
            if path == "/api/nys":
                region = parse_qs(urlsplit(self.path).query).get("region", ["park"])[0]
                return self.send_data({"reference":nys.load(region)})
            if path == "/api/regions":
                return self.send_data({"regions":[{"id":k,"label":v[0]} for k,v in engine.REGIONS.items()]})
            if path == "/api/health":
                return self.send_data({"status":"ok","version":"0.3","local_only":True})
            return self.send_data({"error":"Not found"}, 404)
        except Exception as e:
            return self.send_data({"error":str(e)}, 500)

    def do_POST(self):
        # Require browser same-origin JSON request; no CORS or remote control.
        host = self.headers.get("Host","")
        origin = self.headers.get("Origin")
        if host not in (f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}") or (origin and origin != "http://"+host):
            return self.send_data({"error":"Local origin required"}, 403)
        route = urlsplit(self.path).path
        if route not in ("/api/import","/api/nys/import","/api/snapshot/build","/api/snapshot/reference","/api/snapshot/control","/api/snapshot/activate") or self.headers.get("Content-Type") != "application/json":
            return self.send_data({"error":"Unsupported request"}, 400)
        try:
            length=int(self.headers.get("Content-Length","0"))
            if not 0 <= length <= 1024:
                return self.send_data({"error":"Request too large"},413)
            body=json.loads(self.rfile.read(length) or b"{}")
            if not isinstance(body,dict):
                return self.send_data({"error":"Expected object"},400)
        except (ValueError, TypeError):
            return self.send_data({"error":"Invalid JSON"},400)
        if route == "/api/snapshot/control":
            action=body.get("action")
            if JOB.get("state") not in ("running","paused","cancelling"):
                return self.send_data({"error":"No active build"},409)
            if action=="pause": JOB_PAUSE.set(); JOB.update(state="paused")
            elif action=="resume": JOB_PAUSE.clear(); JOB.update(state="running")
            elif action=="cancel": JOB_CANCEL.set(); JOB_PAUSE.clear(); JOB.update(state="cancelling")
            else: return self.send_data({"error":"Unknown action"},400)
            return self.send_data(dict(JOB))
        if not LOCK.acquire(blocking=False):
            return self.send_data({"error":"Import already in progress"},409)
        if route in ("/api/snapshot/build","/api/snapshot/reference"):
            JOB_CANCEL.clear(); JOB_PAUSE.clear(); JOB.clear(); JOB.update(state="running",phase="starting")
            threading.Thread(target=worker,args=(route.endswith("reference"),),daemon=True).start()
            return self.send_data(dict(JOB),202)
        try:
            if route == "/api/snapshot/activate":
                with store.exclusive_build(): store.activate(body.get("snapshot"))
                return self.send_data({"world":store.manifest()})
            region = body.get("region","park")
            if route == "/api/nys/import":
                return self.send_data({"reference":nys.download(region, force=body.get("refresh") is True)})
            return self.send_data({"world":engine.download(force=body.get("refresh") is True, region=region, quick=body.get("quick") is not False)})
        except Exception as e:
            return self.send_data({"error":str(e)},502)
        finally:
            LOCK.release()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--port",type=int,default=8765)
    parser.add_argument("--no-browser",action="store_true")
    args=parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1",args.port),Handler) as server:
        address=f"http://127.0.0.1:{server.server_port}"
        print("ROC Studio — It's all downhill from here.")
        print(address+" | Ctrl+C to stop.")
        if not args.no_browser:
            threading.Timer(0.4,lambda:webbrowser.open(address)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__ == "__main__":
    main()

