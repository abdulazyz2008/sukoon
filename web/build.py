"""Joins web/shell.html, core.js and app.js into assets/index.html (inside the Android app) and site/ (the website)."""
import hashlib, pathlib, shutil
w = pathlib.Path(__file__).resolve().parent
read = lambda n: (w / n).read_text(encoding='utf-8')
def write(path, text):
    path.parent.mkdir(exist_ok=True); path.write_text(text, encoding='utf-8', newline='\n')
def swap(text, old, new):
    assert text.count(old) == 1, 'expected once: ' + old
    return text.replace(old, new)
core = read('core.js').replace("if (typeof module !== 'undefined') module.exports = Core;\n", '')
page = read('shell.html').replace('/*CORE*/', core).replace('/*APP*/', read('app.js'))
write(w.parent / 'assets' / 'index.html', page)

# The website also gets a home screen icon and a saved copy for when there is no signal.
site = w.parent / 'site'
head = '''<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon-192.png"><link rel="apple-touch-icon" href="icons/icon-180.png">
<meta name="apple-mobile-web-app-title" content="Sukoon">
<style>.top{padding-top:env(safe-area-inset-top)}</style>
</head>'''
web = swap(swap(page, '</head>', head), 'initial-scale=1"', 'initial-scale=1,viewport-fit=cover"')
web = swap(web, '</body>', "<script>if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});</script>\n</body>")
write(site / 'index.html', web)
write(site / 'manifest.webmanifest', read('manifest.webmanifest'))
shutil.copytree(w / 'icons', site / 'icons', dirs_exist_ok=True)
sw = read('sw.js')
write(site / 'sw.js', swap(sw, '/*VERSION*/', hashlib.sha256((web + sw).encode()).hexdigest()[:10]))
print('assets/index.html', len(page), ' site/index.html', len(web))
