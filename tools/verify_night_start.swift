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
                  const twin=activePlant();const sample={time:twin.time,x:twin.x,y:twin.y,waypoint};
                  const last=window.lastFlight;
                  if(!sample.time || (last && sample.time<=last.time))throw Error('Clock stalled');
                  if(last && Math.hypot(sample.x-last.x,sample.y-last.y)<.1)throw Error('No ball motion');
                  if(titanium){
                    if(twin.size!==3||twin.cells.length!==9||!$('mapTitle').textContent.includes('3 × 3'))throw Error('Grid');
                    if(!last){
                      $('tiMenu').click();$('tiSplit').click();drawNight();
                      if(!exploded)throw Error('Exploded assembly');
                      $('tiServo').value='4';$('tiJam').click();
                    }else if(exploded){
                      $('tiMenu').click();$('tiSplit').click();drawNight();
                      if(exploded)throw Error('Assembly');
                      if(!twin.diagnosed.has(4)||!Number.isFinite(twin.predictionError))throw Error('Recovery');
                      $('tiJam').click();$('tiReport').click();
                      if(!$('tiResults').open||!$('tiNumbers').textContent.includes('1000'))throw Error('Report');
                      $('tiClose').click();
                    }else{
                      const r=mapCanvas.getBoundingClientRect();
                      for(let i=0;i<9;i++){
                        const x=i%3,y=Math.floor(i/3);
                        mapCanvas.onclick({clientX:r.left+(x+.5)*r.width/3,clientY:r.top+(y+.5)*r.height/3});
                        if(twin.tx!==x-1||twin.ty!==y-1)throw Error('Map selection');
                      }
                      $('nfRestart').click();drawNight();
                      if(activePlant().size!==3||!autoRoute||flightGL.gl.getError())throw Error('Restart');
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
