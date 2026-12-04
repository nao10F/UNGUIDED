"""Run with Python, websocket-client, and a Chromium executable supplied as argv[1]."""
import json
import base64
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen

import websocket

folder = Path(__file__).resolve().parent
startup = """
window.testClock=0;
Object.defineProperty(performance,'now',{value:()=>testClock});
window.requestAnimationFrame=fn=>{window.nextFrame=fn;return 1};
window.advanceFrame=ms=>{testClock+=ms;nextFrame(testClock)};
HTMLCanvasElement.prototype.requestPointerLock=undefined;
"""


def run(profile):
    options = [sys.argv[1], '--headless=new', '--remote-debugging-port=0',
               '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run',
               '--disable-background-networking', '--disable-default-apps', '--disable-extensions',
               '--window-size=800,600', '--user-data-dir='+str(profile), 'about:blank']
    with subprocess.Popen(options, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as browser:
        try:
            port_file = profile / 'DevToolsActivePort'
            for _ in range(300):
                if port_file.exists() and port_file.read_text().splitlines():
                    break
                if browser.poll() is not None:
                    raise RuntimeError('Browser exited before startup')
                time.sleep(.1)
            port = port_file.read_text().splitlines()[0]
            with urlopen('http://localhost:'+port+'/json/list',timeout=10) as response:
                tab = next(t for t in json.load(response) if t['type']=='page')
            ws = websocket.create_connection(tab['webSocketDebuggerUrl'],timeout=180,suppress_origin=True)
            serial = 0

            def call(method, **params):
                nonlocal serial
                serial += 1
                ws.send(json.dumps(dict(id=serial,method=method,params=params)))
                while True:
                    message = json.loads(ws.recv())
                    if message.get('id')==serial:
                        if 'error' in message:
                            raise RuntimeError(message['error'])
                        return message['result']

            def evaluate(code):
                reply = call('Runtime.evaluate',expression=code,returnByValue=True)
                if 'exceptionDetails' in reply:
                    raise RuntimeError(reply['result'].get('description',reply['exceptionDetails']))
                return reply['result'].get('value')

            def visit(page):
                call('Page.navigate',url=page.as_uri())
                while json.loads(ws.recv()).get('method')!='Page.loadEventFired':
                    pass
                if page.parent.name=='phase-b':
                    evaluate((folder/'browser.js').read_text(encoding='utf-8'))

            call('Page.enable')
            clock_script=call('Page.addScriptToEvaluateOnNewDocument',source=startup)['identifier']
            page = folder.parent/'index.html'
            visit(page)
            if '--previews' in sys.argv:
                evaluate("localStorage.setItem('unguided.progress.v1',JSON.stringify({version:1,records:{'01':3,'02':5,'03':5}}))")
                visit(page)
                evaluate("click('start')")
                for index in range(evaluate('U.stages.length')):
                    evaluate('enter('+str(index)+');frames(1,0)')
                    data = evaluate('preview()')
                    name = evaluate('U.stages['+str(index)+'].id')
                    (folder.parent/('stage-'+name+'.webp')).write_bytes(base64.b64decode(data))
                    evaluate('stageSelect()')
                print('Captured stage previews.',flush=True)
                evaluate("localStorage.clear()")
                visit(page)
            print(evaluate('exercise()'),flush=True)
            visit(page)
            evaluate("""click('start');check(cards().every(r=>!r.querySelector('button').disabled),'persisted unlocks');
                        check(cards()[0].textContent.includes('100%'),'persisted best');
                        enter(1,true);check(U.cfg.launch===52,'persisted stage settings');
                        localStorage.setItem('unguided.progress.v1','{');""")
            visit(page)
            evaluate("""click('start');check(cards()[1].querySelector('button').disabled,'invalid save grants unlock');
                        enter(0);pause();click('pause-settings');adjust('speed',1.2);click('close-settings');click('resume');
                        complete();click('result-select');check(cards()[1].querySelector('button').disabled,'debug unlocked stage');""")
            evaluate("""localStorage.setItem('unguided.progress.v1',JSON.stringify({version:1,records:{'01':6,'02':10,'03':5}}));
                        localStorage.setItem('unguided.practice.v1',JSON.stringify({version:1,records:{'02':{launch:60}}}));""")
            visit(page)
            evaluate("""click('start');check(cards().every(r=>!r.querySelector('button').disabled),'legacy unlocks');
                        check(!cards()[1].textContent.includes('%')&&cards()[2].textContent.includes('50%')&&cards()[3].textContent.includes('100%'),'legacy records');
                        enter(2,true);check(U.cfg.launch===60,'legacy practice');""")
            evaluate("""stageSelect();window.confirm=()=>false;click('reset-progress');
                        check(cards()[2].textContent.includes('50%'),'cancel preserved best');
                        window.confirm=()=>true;click('reset-progress');
                        check(cards()[1].querySelector('button').disabled,'reset locks');""")
            visit(page)
            evaluate("""click('start');check(!cards()[0].textContent.includes('%')&&
                        cards().slice(1).every(row=>row.querySelector('button').disabled),'persisted reset');
                        check(JSON.parse(localStorage.getItem('unguided.practice.v1')).records['02'].launch===60,'practice retained');""")
            visit(page.parent.parent/'phase-a'/'index.html')
            evaluate("""document.getElementById('start').click();advanceFrame(20);
                        if(document.body.dataset.mode!=='play'||UG.campaign||UG.world.time<=0)throw Error('standalone Phase A');""")
            print('Reload, invalid save, mid-run debug isolation, standalone Phase A passed.',flush=True)
            call('Page.removeScriptToEvaluateOnNewDocument',identifier=clock_script)
            visit(page)
            call('Page.bringToFront')
            evaluate("""const canvas=$('world'),nativeLock=canvas.requestPointerLock;
                        if(nativeLock)canvas.requestPointerLock=function(...args){
                          const pending=nativeLock.apply(this,args);
                          pending?.catch(error=>window.lockReason=error.name+' '+error.message);
                          return pending;
                        };""")
            x,y=evaluate("(()=>{const r=$('free').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
            def button(kind,key,buttons):
                call('Input.dispatchMouseEvent',type=kind,x=x,y=y,button=key,buttons=buttons,clickCount=1)
            button('mousePressed','left',1)
            button('mouseReleased','left',0)
            for _ in range(40):
                if evaluate("document.pointerLockElement===$('world')"):
                    break
                time.sleep(.05)
            locked = evaluate("document.pointerLockElement===$('world')")
            if not locked:
                evaluate("check(mode()==='play'&&!$('fallback-hint').hidden,'missing drag fallback')")
                print('Browser selected drag fallback:',evaluate("window.lockReason||'no pointer lock'"),flush=True)
                x,y=evaluate('[innerWidth/2,innerHeight/2]')
            button('mousePressed','right',2)
            button('mousePressed','left',3)
            button('mouseReleased','left',2)
            button('mouseReleased','right',0)
            evaluate("check(w.shots===1,'right-held firing')")
            if locked:
                evaluate('document.exitPointerLock()')
            else:
                call('Input.dispatchKeyEvent',type='keyDown',key='Escape',code='Escape')
                call('Input.dispatchKeyEvent',type='keyUp',key='Escape',code='Escape')
            for _ in range(40):
                if evaluate("mode()==='paused'"):
                    break
                time.sleep(.05)
            evaluate("check(mode()==='paused','native pointer unlock pause')")
            print(('Native pointer lock' if locked else 'Drag mode')+', right-held firing and pause passed.',flush=True)
            ws.send(json.dumps(dict(id=serial+1,method='Browser.close')))
            ws.close()
            browser.wait(timeout=15)
        finally:
            browser.terminate()


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as directory:
        run(Path(directory))
