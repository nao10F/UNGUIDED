"""Run with Python, websocket-client and a Chromium executable. Optional --shots DIR."""
import base64
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen

import websocket

root = Path(__file__).resolve().parent.parent
shots = Path(sys.argv[sys.argv.index('--shots')+1]) if '--shots' in sys.argv else None


def exercise(profile):
    cmd = [sys.argv[1], '--headless=new', '--remote-debugging-port=0',
           '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run',
           '--disable-background-networking', '--disable-default-apps', '--disable-extensions',
           '--window-size=1366,768', '--user-data-dir='+str(profile), 'about:blank']
    with subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as browser:
        try:
            port_file = profile / 'DevToolsActivePort'
            # Edge can relaunch itself in a child process during the first run.
            for _ in range(250):
                if port_file.exists() and port_file.read_text().splitlines():
                    break
                time.sleep(.1)
            else:
                raise RuntimeError('Timed out waiting for the temporary browser')
            port = port_file.read_text().splitlines()[0]
            with urlopen('http://localhost:'+port+'/json/list', timeout=10) as response:
                tab = next(t for t in json.load(response) if t['type']=='page')
            ws = websocket.create_connection(tab['webSocketDebuggerUrl'], timeout=90, suppress_origin=True)
            serial = 0

            def call(method, **params):
                nonlocal serial
                serial += 1
                ws.send(json.dumps(dict(id=serial, method=method, params=params)))
                while True:
                    message = json.loads(ws.recv())
                    if message.get('method') == 'Runtime.exceptionThrown':
                        raise RuntimeError(message['params']['exceptionDetails'])
                    if message.get('id') == serial:
                        if 'error' in message:
                            raise RuntimeError(message['error'])
                        return message['result']

            def evaluate(code):
                result = call('Runtime.evaluate', expression=code, returnByValue=True)
                if 'exceptionDetails' in result:
                    raise RuntimeError(result['result'].get('description', result['exceptionDetails']))
                return result['result'].get('value')

            def visit():
                call('Page.navigate', url=(root/'index.html').as_uri())
                while json.loads(ws.recv()).get('method') != 'Page.loadEventFired':
                    pass
                evaluate((root/'tests/browser.js').read_text(encoding='utf-8'))

            def snap(name):
                if not shots:
                    return
                shots.mkdir(parents=True, exist_ok=True)
                result = call('Page.captureScreenshot', format='png')
                (shots/(name+'.png')).write_bytes(base64.b64decode(result['data']))

            def resize(width, height):
                call('Emulation.setDeviceMetricsOverride', width=width, height=height,
                     deviceScaleFactor=1, mobile=False)

            call('Page.enable')
            call('Runtime.enable')
            hooks = call('Page.addScriptToEvaluateOnNewDocument', source="""
              window.testClock=0;
              Object.defineProperty(performance,'now',{value:()=>testClock});
              window.requestAnimationFrame=fn=>{window.nextFrame=fn;return 1};
              window.advanceFrame=ms=>{testClock+=ms;nextFrame(testClock)};
              HTMLCanvasElement.prototype.requestPointerLock=undefined;
            """)['identifier']
            resize(1366,768)
            visit()
            snap('title')
            if shots:
                resize(800,600)
                snap('compact')
                resize(1366,768)
            evaluate('begin()')
            snap('field')
            evaluate('firstShot()')
            snap('flight')
            evaluate('finishShot()')
            snap('hit')
            evaluate('zoom()')
            snap('zoom')
            evaluate('finishStage()')
            snap('clear')
            visit()
            evaluate('wound()')
            snap('wounded')
            visit()
            evaluate('alertPose()')
            snap('alert')
            visit()
            evaluate('unlocked()')
            snap('stage2')
            evaluate('birdshot()')
            snap('birdshot')
            evaluate('timeout()')
            snap('timeout')
            evaluate('retryStage()')
            evaluate("""localStorage.setItem('wildmark.progress.v1',JSON.stringify({'lake-true':350,'pass-false':600}))""")
            visit()
            evaluate('olderSave()')
            print('Passed: controls, HUD, projectile, hit camera, pause, replay, zoom, clear, save, timeout')
            # Test the native mouse button sequence and pointer lock without the clock shim.
            call('Page.removeScriptToEvaluateOnNewDocument', identifier=hooks)
            resize(900,650)
            visit()
            call('Page.bringToFront')
            x, y = evaluate("(()=>{const r=$('start').getBoundingClientRect();return [r.x+r.width/2, r.y+r.height/2]})()")

            def button(event, key, mask):
                call('Input.dispatchMouseEvent', type=event, x=x, y=y, button=key, buttons=mask, clickCount=1)

            button('mousePressed', 'left', 1)
            button('mouseReleased', 'left', 0)
            for _ in range(40):
                if evaluate("document.pointerLockElement || $('help-line').textContent.includes('ドラッグ') ? true : false"):
                    break
                time.sleep(.05)
            lock = evaluate("document.pointerLockElement===$('world')")
            if not lock:
                evaluate("check($('help-line').textContent.includes('ドラッグ'),'no pointer fallback')")
            button('mousePressed', 'right', 2)
            button('mousePressed', 'left', 3)
            button('mouseReleased', 'left', 2)
            button('mouseReleased', 'right', 0)
            evaluate("check(w.shots===1,'native right-held fire')")
            if lock:
                evaluate("document.exitPointerLock()")
            else:
                call('Input.dispatchKeyEvent', type='keyDown', key='Escape', code='Escape')
                call('Input.dispatchKeyEvent', type='keyUp', key='Escape', code='Escape')
            for _ in range(40):
                if evaluate("mode()==='pause'"):
                    break
                time.sleep(.05)
            evaluate("check(mode()==='pause','native pause')")
            print('Passed: native input,', 'pointer lock' if lock else 'drag fallback', 'and pause')
        finally:
            if 'ws' in locals() and ws.connected:
                ws.send(json.dumps(dict(id=serial+1,method='Browser.close')))
                ws.close()
                browser.wait(timeout=15)
                for _ in range(100):
                    if not (profile/'lockfile').exists():
                        break
                    time.sleep(.1)
            if browser.poll() is None:
                browser.terminate()


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as directory:
        exercise(Path(directory))
