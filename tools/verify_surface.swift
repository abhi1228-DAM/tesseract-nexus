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
                playing=false;render();
                const ok=hits.length===81&&zoneButtons.length===9&&$('bench').children.length===3;
                $('demo').click();playing=false;
                while(net.frame<380)step();render();
                const jam=net.cells[40].alarm&&net.stats.active===8;
                while(net.frame<665)step();render();
                const restored=net.stats.active===9&&!net.cells[40].alarm;
                $('top').click();zoneButtons[0].click();
                const chosen=selected===10&&topView;
                $('focus').click();const full=document.body.classList.contains('focus');
                $('focus').click();$('reset').click();
                const bounds=canvas.getBoundingClientRect();
                const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
                let drawn=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i])drawn++;
                return ok&&jam&&restored&&chosen&&full&&bounds.width>400&&bounds.height>=350&&drawn>20000&&document.documentElement.scrollWidth<=window.innerWidth;
              })()
            """) { result,error in
                print("Surface WebKit:",result ?? "nil",error as Any)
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
