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
                const blank=report.samples===0 && el('save').disabled;
                el('stable').click();
                const stable=report.complete && report.worst_range_mm<.1 && report.check_count===20;
                el('drift').click();
                const drift=report.worst_range_mm>.7 && el('rows').children.length===5;
                show('broken','invalid');
                const rejected=report.samples===0 && !!el('message').textContent && el('save').disabled;
                el('reset').click();
                return blank && stable && drift && rejected;
              })()
            """) { result,error in
                print("Cell WebKit:",result ?? "nil",error as Any)
                guard result as? Bool == true else {exit(1)}
                exit(0)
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
