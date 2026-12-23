from pathlib import Path
import json
folder = Path(__file__).resolve().parent
read = lambda name: (folder/name).read_text()
app = read('app.js').replace('/*SUMMARY*/[]', read('summary.json')).replace('/*CSV*/""', json.dumps(read('trials.csv')))
page = read('index.html').replace('/*ENGINE*/', read('engine.js')).replace('/*APP*/', app)
(folder.parent/'Nexus-Surface.html').write_text(page)
