import AppKit
import WebKit
final class Test: NSObject, WKNavigationDelegate {
    let app=NSApplication.shared
    var window:NSWindow!, web:WKWebView!
    func run(_ path:String) {
        app.setActivationPolicy(.accessory)
        window=NSWindow(contentRect:NSRect(x:0,y:0,width:1360,height:940),styleMask:[.titled,.closable],backing:.buffered,defer:false)
        web=WKWebView(frame:window.contentView!.bounds)
        window.contentView=web; web.navigationDelegate=self
        window.orderFrontRegardless()
        let script=WKUserScript(source:"window.faultsAtLoad=[];window.addEventListener('error',e=>window.faultsAtLoad.push(e.message))",injectionTime:.atDocumentStart,forMainFrameOnly:true)
        web.configuration.userContentController.addUserScript(script)
        web.load(URLRequest(url:URL(string:path)!))
        DispatchQueue.main.asyncAfter(deadline:.now()+40){print("Startup timeout");exit(1)}
        app.run()
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!) {
        // Observe the real animation clock. Never step the simulation from this test.
        for delay in [1,5,18] {
            DispatchQueue.main.asyncAfter(deadline:.now()+Double(delay)){
                self.web.evaluateJavaScript("""
                (()=>{
                  if(window.faultsAtLoad.length)throw Error(window.faultsAtLoad.join(', '));
                  if(!flying||!playing||!autoRoute||flightGL.gl.getError())throw Error('Inactive flight');
                  if(location.hash==='#titanium' && (!titanium || !document.getElementById('tiPanel').contains(mapCanvas) || !document.getElementById('rowNumber').textContent))throw Error('Titanium layout');
                  const sample={time:twin.time,x:twin.x,y:twin.y,waypoint};
                  const last=window.lastFlight;
                  if(!sample.time || (last && sample.time<=last.time))throw Error('Clock stalled');
                  if(last && Math.hypot(sample.x-last.x,sample.y-last.y)<.1)throw Error('No ball motion');
                  if(titanium){
                    if(!last){
                      $('tiMenu').click();$('tiSplit').click();drawNight();
                      if(!exploded||detail||!zones().every(Number.isFinite))throw Error('Exploded assembly');
                    }else if(exploded){
                      $('tiMenu').click();$('tiGrid').click();drawNight();
                      if(!detail||exploded)throw Error('Full array');
                    }else{
                      $('tiGrid').click();drawNight();
                      if(detail||flightGL.gl.getError())throw Error('Return to prototype');
                    }
                  }
                  window.lastFlight=sample;
                  return JSON.stringify(sample);
                })()
                """){result,error in
                    guard error==nil,let value=result as? String else{print(error as Any);exit(1)}
                    print(value)
                    if delay==18{print("PASS live 3D startup and motion");exit(0)}
                }
            }
        }
    }
}
Test().run(CommandLine.arguments.count>1 ? CommandLine.arguments[1] : "http://127.0.0.1:8880/lab/mission#night")
