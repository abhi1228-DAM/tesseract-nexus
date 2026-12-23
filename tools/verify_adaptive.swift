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
                  for(let i=0;i<360;i++)twin.tick();
                  renderer.draw(twin,'transport',view);metrics();
                  return {gl:renderer.gl.getError(),size:renderer.hits.length,table:document.querySelectorAll('#bench tr').length,frames:twin.validFrames,pose:!!twin.pose(),radius:!!twin.filter.estimate(twin.time),updates:twin.filter.updates};
                })()
            """) { result,error in
                print("Adaptive WebKit:", result ?? "nil")
                guard error == nil, let r=result as? [String:Any],
                    r["gl"] as? Int == 0, r["size"] as? Int == 81,
                    r["table"] as? Int == 9, (r["frames"] as? Int ?? 0) > 30,
                    r["pose"] as? Bool == true, r["radius"] as? Bool == true, (r["updates"] as? Int ?? 0) > 0 else { print(error as Any); exit(1) }
                webView.evaluateJavaScript("""
                    (() => {
                       document.getElementById('cover').click();
                       for(let i=0;i<120;i++)twin.tick();
                       metrics();
                       const held=!twin.pose()&&twin.command.every(x=>x===.5);
                       document.getElementById('cover').click();
                       for(let i=0;i<120;i++)twin.tick();
                       document.querySelector('[data-view="exploded"]').click();
                       renderer.draw(twin,'transport',view);metrics();
                       return {held,recovered:!!twin.pose(),view,gl:renderer.gl.getError(),pixels:document.getElementById('camera').getContext('2d').getImageData(0,0,80,80).data.length};
                    })()
                """) { result,error in
                    print("Adaptive controls:", result ?? "nil")
                    guard error == nil, let r=result as? [String:Any],
                          r["held"] as? Bool == true, r["recovered"] as? Bool == true,
                          r["view"] as? String == "exploded", r["gl"] as? Int == 0,
                          r["pixels"] as? Int == 25600 else { print(error as Any); exit(1) }
                    exit(0)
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
