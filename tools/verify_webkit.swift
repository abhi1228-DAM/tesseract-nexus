// Optional macOS-only rendering smoke test of the local HTML in WKWebView.
// No external URLs, credentials, or network requests.
import AppKit
import WebKit

final class Runner: NSObject, WKNavigationDelegate {
    let app = NSApplication.shared
    var window: NSWindow!
    var view: WKWebView!
    let path: URL
    init(path: String) { self.path = URL(fileURLWithPath: path).standardizedFileURL }
    func start() {
        app.setActivationPolicy(.accessory)
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1320, height: 900),
                          styleMask: [.titled, .closable], backing: .buffered, defer: false)
        window.title = "Nexus WebKit test"
        view = WKWebView(frame: window.contentView!.bounds)
        view.autoresizingMask = [.width, .height]
        window.contentView = view
        view.navigationDelegate = self
        window.orderFrontRegardless()
        view.loadFileURL(path, allowingReadAccessTo: path.deletingLastPathComponent())
        DispatchQueue.main.asyncAfter(deadline: .now() + 45) { print("WebKit timeout"); exit(1) }
        app.run()
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
            webView.evaluateJavaScript("""
              (() => {
                const c = document.getElementById('scene');
                // A test window may be occluded, causing requestAnimationFrame throttling.
                if (typeof renderer!=='undefined' && renderer) {
                  twin.tick(shape); renderer.draw(twin,shape,view); metrics();
                }
                const gl=c.getContext('webgl');
                return {title:document.title, error:document.getElementById('errorText').textContent,
                  gl:!!gl, glError:gl?gl.getError():-1, time:document.getElementById('simTime').textContent,
                  vertices:typeof renderer!=='undefined'&&renderer?renderer.hits.length:0,
                  table:document.querySelectorAll('#bench tr').length};
              })()
            """) { result,error in
                if let e=error { print(e); exit(1) }
                print("WebKit render:", result ?? "nil")
                guard let r=result as? [String:Any], r["gl"] as? Bool == true,
                      r["glError"] as? Int == 0, r["vertices"] as? Int == 81,
                      r["table"] as? Int == 9, (r["error"] as? String ?? "error").isEmpty,
                      (r["time"] as? String ?? "0.00 s") != "0.00 s" else { exit(1) }
                webView.evaluateJavaScript("""
                   document.getElementById('fault').click();
                   document.getElementById('profile').value='tuned';
                   document.getElementById('profile').dispatchEvent(new Event('change'));
                   document.getElementById('size').value='3';
                   document.getElementById('size').dispatchEvent(new Event('change'));
                   document.querySelector('[data-view="exploded"]').click();
                   document.querySelector('[data-shape="wave"]').click();
                   true
                """) { _,err in
                    if let e=err { print(e); exit(1) }
                    DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
                        webView.evaluateJavaScript("""
                          (() => { renderer.draw(twin,shape,view); metrics(); return {size:renderer.hits.length, view, shape, glError:renderer.gl.getError()}; })()
                        """) { value,err in
                            print("WebKit controls:", value ?? "nil")
                            guard err == nil, let q=value as? [String:Any],
                                  q["size"] as? Int == 9, q["view"] as? String == "exploded",
                                  q["shape"] as? String == "wave", q["glError"] as? Int == 0 else { exit(1) }
                            exit(0)
                        }
                    }
                }
            }
        }
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        print(error); exit(1)
    }
}
guard CommandLine.arguments.count == 2 else { exit(2) }
let runner=Runner(path:CommandLine.arguments[1])
runner.start()
