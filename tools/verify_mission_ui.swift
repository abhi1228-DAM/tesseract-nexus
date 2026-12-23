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
        let url=URL(fileURLWithPath:path).standardizedFileURL
        web.loadFileURL(url,allowingReadAccessTo:url.deletingLastPathComponent())
        DispatchQueue.main.asyncAfter(deadline:.now()+35){print("TIMEOUT");exit(1)}
        app.run()
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!) {
        DispatchQueue.main.asyncAfter(deadline:.now()+2){
            self.web.evaluateJavaScript("""
            (()=>{
              const check=(v,m)=>{if(!v)throw Error(m)};
              const el=id=>document.getElementById(id);
              if(playing)el('run').click();
              check(renderer&&renderer.gl.getError()===0,'WebGL');
              el('reset').click();
              for(let i=0;i<1500;i++)twin.tick();
              renderer.draw(twin,'transport',view);metrics();
              check(renderer.hits.length===81,'81 tiles');
              check(document.querySelectorAll('#healthGrid span').length===81,'health grid');
              check(document.querySelectorAll('#healthGrid .flagged').length===1,'flag');
              document.querySelector('[data-tab="diagnostics"]').click();
              check(!document.querySelector('[data-pane="diagnostics"]').hidden,'diagnostic tab');
              document.querySelectorAll('#healthGrid span')[0].click();
              check(el('selectedCell').textContent.includes('Tile 1 ·'),'select tile');
              document.querySelector('[data-tab="telemetry"]').click();
              check(!document.querySelector('[data-pane="telemetry"]').hidden,'telemetry tab');
              document.querySelector('[data-tab="control"]').click();
              check(twin.zones[2].held&&document.querySelectorAll('#healthGrid .held').length===9,'zone hold');
              check(twin.pose(),'pose');
              check(el('bench').children.length===6&&el('comparison').children.length===2,'benchmark');
              check(Number(el('ballSpeed').textContent)===Number((twin.speed*40).toFixed(1)),'speed');
              check(el('milestones').children[2].classList.contains('done'),'timeline');
              el('speed-select').value='2';el('speed-select').dispatchEvent(new Event('change'));check(playback===2,'playback');
              document.querySelector('[data-view="exploded"]').click();check(view==='exploded','view');
              el('homeView').click();check(renderer.zoom===.80,'reset view');
              el('present').click();check(document.body.classList.contains('present'),'present');
              el('present').click();check(!document.body.classList.contains('present'),'exit present');
              check(document.documentElement.scrollWidth<=innerWidth,'overflow');
              document.querySelector('[data-view="assembled"]').click();
              renderer.draw(twin,'transport',view);metrics();
              const before=twin.steps;
              el('launchField').click();check(activeField,'lab');
              document.querySelector('[data-wave="Vortex"]').click();
              for(let i=0;i<360;i++)wave.tick();
              el('pin').click();check(wave.cells[40].bad,'pin');
              drawField(performance.now());check(renderer.hits.length===81&&renderer.gl.getError()===0,'field rendering');
              el('leaveField').click();check(!activeField&&twin.steps===before,'resume');
              el('launchNight').click();
              check(flying,'night');
              el('nfNext').click();check(twin.ty===3,'next');
              el('nfPrev').click();check(twin.tx===3.2,'previous');
              el('nfCam').click();check(!follow,'overview');el('nfCam').click();
              el('nfExit').click();check(!flying,'return');
              el('launchNight').click();el('nfRestart').click();el('nfPlay').click();
              for(let i=0;i<360;i++)twin.tick();
              drawNight();check(flightGL.gl.getError()===0&&!playing,'Night Flight rendering');
              check(el('nfV').textContent===(40*twin.speed).toFixed(1),'telemetry');
              return 'PASS night, kinetic lab and tile grid, WebGL, zone hold, timeline, speed, view, presentation and benchmark';
            })()
            """){out,err in
                guard err==nil, let result=out as? String,result.hasPrefix("PASS") else {print(err as Any);exit(1)}
                print(result)
                let config=WKSnapshotConfiguration()
                self.web.takeSnapshot(with:config){img,error in
                    if let tiff=img?.tiffRepresentation,let rep=NSBitmapImageRep(data:tiff),let data=rep.representation(using:.png,properties:[:]) {
                        try? data.write(to:URL(fileURLWithPath:"/tmp/nexus-mission-ui.png"))
                    }
                    exit(0)
                }
            }
        }
    }
}
guard CommandLine.arguments.count==2 else{exit(2)}
Test().run(CommandLine.arguments[1])
