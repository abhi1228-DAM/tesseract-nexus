from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
folder=root/'intelligence'
html=(folder/'index.html').read_text()
for name in ['model.js','diagnosis.js','research-twin.js','renderer.js','app.js']:
    js=((root/'twin' if name in ('model.js','renderer.js') else folder)/name).read_text()
    if name=='research-twin.js':
        js=js.replace('/*MODEL*/null',(folder/'model.json').read_text().strip())
    if name=='app.js':
        js=js.replace('/*SUMMARY*/[]',(folder/'summary.json').read_text().strip())
        js=js.replace('/*CSV*/""',json.dumps((folder/'trials.csv').read_text()))
    html=html.replace(f'<script src="{name}"></script>', '<script>\n'+js+'\n</script>')
(root/'Nexus-Intelligence.html').write_text(html)
