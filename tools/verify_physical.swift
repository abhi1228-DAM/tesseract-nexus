import AppKit
import WebKit

// Test synthetic mode only. Does not request real camera permissions.
final class Runner: NSObject, WKNavigationDelegate {
    let app = NSApplication.shared
    let url: URL
    var window: NSWindow!
    var view: WKWebView!
    init(_ url: URL) { self.url = url }
    func start() {
        app.setActivationPolicy(.accessory)
        window = NSWindow(contentRect: NSRect(x:0,y:0,width:1280,height:900),styleMask:[.titled,.closable],backing:.buffered,defer:false)
        view = WKWebView(frame:window.contentView!.bounds)
        view.autoresizingMask = [.width,.height]
        window.contentView = view
        view.navigationDelegate = self
        window.orderFrontRegardless()
        view.load(URLRequest(url:url))
        DispatchQueue.main.asyncAfter(deadline:.now()+30){print("WebKit timeout");exit(1)}
        app.run()
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!) {
        DispatchQueue.main.asyncAfter(deadline:.now()+2) {
            webView.evaluateJavaScript("""
            (() => {
              if(mode==='track')observe(frame,performance.now());
              const initial={source,passed:cal?.passed,observed:observer.rows.at(-1)?.status,benchmark:document.getElementById('benchmark').children.length,camera:!!stream};
              document.getElementById('example').click();document.getElementById('audit').click();
              const transcript=document.getElementById('auditResult').textContent;
              document.getElementById('freeze').click();
              const reset=clicks.length===0&&document.getElementById('track').disabled;
              document.getElementById('demo').click();
              return {initial,transcript,reset,restored:cal.passed&&mode==='track'};
            })()
            """){result,error in
                print("Physical WebKit:",result ?? "nil")
                guard error==nil,let r=result as? [String:Any],let i=r["initial"] as? [String:Any],
                    i["source"] as? String=="synthetic",i["passed"] as? Bool==true,
                    i["observed"] as? String=="OBSERVED",i["benchmark"] as? Int==4,
                    i["camera"] as? Bool==false,
                    (r["transcript"] as? String ?? "").contains("FORMAT CHECK PASSED"),
                    r["reset"] as? Bool==true,r["restored"] as? Bool==true else {print(error as Any);exit(1)}
                exit(0)
            }
        }
    }
    func webView(_ webView:WKWebView,didFail navigation:WKNavigation!,withError error:Error){print(error);exit(1)}
    func webView(_ webView:WKWebView,didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error){print(error);exit(1)}
}
guard CommandLine.arguments.count==2,let url=URL(string:CommandLine.arguments[1]) else {exit(2)}
Runner(url).start()
