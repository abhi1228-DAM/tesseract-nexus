import AppKit
import WebKit
final class SoleTest: NSObject, WKNavigationDelegate {
    let app=NSApplication.shared
    let window=NSWindow(contentRect:NSRect(x:0,y:0,width:1360,height:880),styleMask:[.titled],backing:.buffered,defer:false)
    let web=WKWebView(frame:NSRect(x:0,y:0,width:1360,height:880))
    func run(){
        app.setActivationPolicy(.accessory)
        window.contentView=web
        web.navigationDelegate=self
        window.orderFrontRegardless()
        let url=URL(fileURLWithPath:"Nexus-Locomotion.html")
        web.loadFileURL(url,allowingReadAccessTo:url)
        DispatchQueue.main.asyncAfter(deadline:.now()+30){exit(2)}
        app.run()
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
        DispatchQueue.main.asyncAfter(deadline:.now()+1){
            self.web.evaluateJavaScript("""
            (()=>{
              if(time<=0||!render||pads.length!==9)throw Error('Initialization');
              $('pause').click();if(!paused)throw Error('Pause');
              $('reset').click();$('demo').click();$('lock').click();
              for(let i=0;i<300;i++)advance();
              update();
              if(lock!==4||offsets[4]!==0||state.peak<10)throw Error('Lock');
              $('lock').click();for(let i=0;i<300;i++)advance();update();
              if(state.peak>5.5)throw Error('Release');
              for(const btn of document.querySelectorAll('#modes button')){
                btn.click();if(mode!==btn.textContent)throw Error('Mode');
                for(const view of ['side','under','home']){$(view).click();draw()}
              }
              $('reset').click();for(let i=0;i<310;i++)advance();update();
              if(profile!=='Ledge'||render.gl.getError())throw Error('Terrain or GL');
              return 'PASS sole startup, lock, release, modes, camera and sweep';
            })()
            """){result,error in
                if let message=result as? String{print(message);exit(0)}
                print(error as Any);exit(1)
            }
        }
    }
}
let test=SoleTest()
test.run()
