from pathlib import Path
import json
folder = Path(__file__).resolve().parent
root = folder.parent
page = (folder/'page.html').read_text().replace('/*CORE*/',(folder/'cell.js').read_text())
template = (root/'hardware/calibration.csv').read_text()
(root/'Nexus-Cell.html').write_text(page.replace('/*CSV*/""',json.dumps(template)))
