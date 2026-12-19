"""Produce one self-contained HTML file. Run from anywhere with Python 3."""
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
twin=root/'twin'
html=(twin/'index.html').read_text()
for name in ['model.js','renderer.js','app.js']:
    js=(twin/name).read_text()
    if name=='app.js':
        js=js.replace('/*SUMMARY*/[]',(root/'research/summary.json').read_text().strip())
        js=js.replace('/*CSV*/""',json.dumps((root/'research/trials.csv').read_text()))
        js=js.replace('/*TUNING*/null',(root/'research/tuning.json').read_text().strip())
    html=html.replace(f'<script src="{name}"></script>', '<script>\n'+js+'\n</script>')
(root/'Nexus-3D.html').write_text(html)
