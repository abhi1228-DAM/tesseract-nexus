from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
folder=root/'vision'
html=(folder/'index.html').read_text()
for name,source in [('model.js','twin'),('diagnosis.js','intelligence'),('research-twin.js','intelligence'),('camera.js','vision'),('vision-twin.js','vision'),('renderer.js','twin'),('app.js','vision')]:
    js=(root/source/name).read_text()
    if name=='research-twin.js':
        js=js.replace('/*MODEL*/null',(root/'intelligence/model.json').read_text().strip())
    if name=='app.js':
        js=js.replace('/*SUMMARY*/[]',(folder/'summary.json').read_text().strip()).replace('/*CSV*/""',json.dumps((folder/'trials.csv').read_text()))
    html=html.replace(f'<script src="{name}"></script>','<script>\n'+js+'\n</script>')
(root/'Nexus-Vision.html').write_text(html)
