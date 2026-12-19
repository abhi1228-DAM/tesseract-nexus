from pathlib import Path
html=Path('index.html').read_text()
for name in ('engine.js','ui.js'):
    html=html.replace(f'<script src="{name}"></script>', '<script>'+Path(name).read_text()+'</script>')
Path('Tesseract-Nexus.html').write_text(html)
