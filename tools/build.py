"""Join index.html, css/ and js/ back into one self-contained HTML file.

    python3 tools/build.py              -> dist/Dustline Rally.html

The single file is what goes into the Claude artifact and what you can send
to someone to open offline. Each js file starts with 'use strict'; that line
is dropped here, because the joined script is already strict as a whole.
"""
import os, re, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'dist', 'Dustline Rally.html')
page = os.path.join(root, 'index.html')
html = open(page, encoding='utf-8').read()
# stamp the version on every file name, so a browser never mixes old files with new ones
ver = re.search(r"VERSION = '([^']+)'", open(os.path.join(root, 'js/65_career.js'), encoding='utf-8').read()).group(1)
html = re.sub(r'((?:src|href)="(?:js|css)/[^"?]+)(?:\?v=[^"]*)?"', lambda m: m.group(1) + '?v=' + ver + '"', html)
open(page, 'w', encoding='utf-8').write(html)
html = re.sub(r'\?v=[^"]*"', '"', html)
read = lambda p: open(os.path.join(root, p), encoding='utf-8').read()
link = '<link rel="stylesheet" href="css/style.css">'
assert html.count(link) == 1
html = html.replace(link, '<style>\n' + read('css/style.css') + '</style>')
tags = re.findall(r'<script src="(js/[^"]+)"></script>\n', html)
assert tags, 'no scripts found'
body = ''
for t in tags:
    s = read(t); assert s.startswith("'use strict';\n"), t + ' must start with use strict'
    body += s[len("'use strict';\n"):]
first = html.index('<script src="'); last = html.rindex('</script>\n') + len('</script>\n')
html = html[:first] + '<script>\n' + body + '</script>' + html[last:]
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write(html)
print(out, len(html.encode('utf-8')), 'bytes,', len(tags), 'scripts')
