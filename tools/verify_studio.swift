import AppKit
import WebKit

final class StudioTest: NSObject, WKNavigationDelegate {
    let app=NSApplication.shared
    var window:NSWindow!
    var view:WKWebView!
    func start(){
        app.setActivationPolicy(.accessory)
        window=NSWindow(contentRect:NSRect(x:0,y:0,width:1370,height:940),styleMask:[.titled,.closable],backing:.buffered,defer:false)
        view=WKWebView(frame:window.contentView!.bounds)
        view.autoresizingMask=[.width,.height]
        window.contentView=view
        view.navigationDelegate=self
        window.orderFrontRegardless()
        view.load(URLRequest(url:URL(string:"http://127.0.0.1:8880/")!))
        DispatchQueue.main.asyncAfter(deadline:.now()+65){print("Timeout");exit(1)}
        app.run()
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
        webView.evaluateJavaScript("""
        window.checkState='starting';
        (async()=>{
          const sleep=ms=>new Promise(r=>setTimeout(r,ms));
          const check=(v,m)=>{if(!v)throw Error(m)};
          check(current==='surface','default surface');
          for(let i=0;i<60&&!api();i++)await sleep(100);
          const surf=frames.get('surface').contentDocument;
          check(frames.get('surface').clientHeight>300,'stage height');
          await sleep(750);
          const scrub=surf.getElementById('scrub');
          check(Number(scrub.max)>0,'recording');
          scrub.value='0';scrub.dispatchEvent(new Event('input'));
          check(api().snapshot().state==='Replay','rewind');
          surf.getElementById('lens').value='Deviation';
          surf.getElementById('peak').click();
          surf.getElementById('live').click();
          check(api().snapshot().state==='Running','live');
          surf.getElementById('orbit3d').click();
          surf.getElementById('cut').click();
          check(surf.getElementById('cut').getAttribute('aria-pressed')==='true','exploded');
          surf.getElementById('top').click();
          check(surf.getElementById('orbit3d').getAttribute('aria-pressed')==='false','orbit stop');
          surf.getElementById('iso').click();
          navigate('mission');
          for(let i=0;i<60&&!api();i++)await sleep(100);
          check(api(),'no mission bridge');
          await sleep(1500);
          const m=api().snapshot(),doc=frames.get('mission').contentDocument;
          check(m.updates>0&&m.online===9&&doc.querySelectorAll('#links button').length===9&&doc.querySelectorAll('#bench tr').length===6,'missing mission data '+JSON.stringify(m));
          check(!doc.getElementById('errorText').textContent,'WebGL error');
          doc.querySelector('#links button').click();
          await sleep(850);
          check(api().snapshot().online===8,'link timeout');
          doc.querySelector('#links button').click();
          await sleep(650);
          check(api().snapshot().online===9,'link recovery');
          el('capture').click();
          for(const key of ['surface','diagnosis','vision','adaptive','cell','camera']){
            navigate(key);
            for(let i=0;i<50&&!api();i++)await sleep(100);
            check(api(),'missing '+key);
            const a=api().snapshot();
            check(a.lab===key,key+' state');
            if(key==='camera')check(a.source==='synthetic','camera auto start');
            if(key==='cell')check(a.measurements===0,'unexpected data');
            if(key!=='surface')check(api('surface').snapshot().state==='Paused','background simulation running');
            el('capture').click();
            window.checkState='loaded '+key;
          }
          check(records.length===7,'capture');
          el('guide').click();
          check(current==='surface'&&tour,'tour start');
          el('focus').click();check(present,'present');
          const milestones=new Set();
          for(let i=0;i<420;i++){
            await sleep(100);
            const s=api().snapshot();
            if(s.stalls)milestones.add('jam');
            if(s.online_zones===8)milestones.add('offline');
            if(s.time_s>21&&s.online_zones===9&&!s.stalls)milestones.add('recovered');
            if(!tour)break;
          }
          check(milestones.size===3&&!tour,'tour '+Array.from(milestones).join(' '));
          check(records.length>=13,'timeline records');
          el('focus').click();
          check(document.documentElement.scrollWidth<=innerWidth,'horizontal overflow');
          window.checkState='PASS '+records.length+' snapshots';
        })().catch(e=>window.checkState='FAIL '+e.message);true
        """){_,err in
            if let error=err{print(error);exit(1)}
            self.poll()
        }
    }
    func poll(){
        DispatchQueue.main.asyncAfter(deadline:.now()+1){
            self.view.evaluateJavaScript("window.checkState"){out,err in
                guard let status=out as? String else {print(err as Any);exit(1)}
                if status.hasPrefix("PASS"){print(status);exit(0)}
                if status.hasPrefix("FAIL"){print(status);exit(1)}
                self.poll()
            }
        }
    }
}
StudioTest().start()
