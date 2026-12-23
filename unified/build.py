from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
folder=root/'unified'
html=(folder/'index.html').read_text().replace('<!--NIGHT-->',(folder/'night.html').read_text())
for name,source in [('model.js','twin'),('diagnosis.js','intelligence'),('research-twin.js','intelligence'),('camera.js','vision'),('vision-twin.js','vision'),('filter.js','adaptive'),('adaptive-twin.js','adaptive'),('renderer.js','twin'),('engine.js','unified'),('app.js','unified'),('field.js','unified'),('field-ui.js','unified'),('predict.js','unified'),('night.js','unified')]:
    js=(root/source/('twin.js' if name=='adaptive-twin.js' else name)).read_text()
    if name=='research-twin.js':
        js=js.replace('/*MODEL*/null',(root/'intelligence/model.json').read_text().strip())
    if name=='night.js':
        js=js.replace('/*CONTROL*/null',(folder/'control.json').read_text().strip())
    if name=='app.js':
        js=js.replace('/*SUMMARY*/[]',(folder/'summary.json').read_text().strip()).replace('/*CSV*/""',json.dumps((folder/'trials.csv').read_text()))
    html=html.replace(f'<script src="{name}"></script>','<script>\n'+js+'\n</script>')
(root/'Nexus-Mission.html').write_text(html)
