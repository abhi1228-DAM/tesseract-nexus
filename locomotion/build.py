from pathlib import Path
root = Path(__file__).resolve().parents[1]
src = root / 'locomotion'
page = (src / 'index.html').read_text()
for marker, path in [('MESH',root/'twin/renderer.js'), ('SOLE',src/'model.js'), ('APP',src/'app.js')]:
    page = page.replace('/*'+marker+'*/',path.read_text())
(root/'Nexus-Locomotion.html').write_text(page)
