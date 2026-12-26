"""Make the WebGL test page: lab/index.html from index.html, and lab/lab.js from lab/src.

    python3 tools/lab.py <esbuild> <folder with three>

The page is the game itself, with one more script that paints Midnight Touge in WebGL.
"""
import os, re, subprocess, sys, time
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
esb, three = sys.argv[1], sys.argv[2]
subprocess.check_call([esb, os.path.join(root, 'lab/src/page.js'), '--bundle', '--minify', '--format=iife', '--target=es2020', '--legal-comments=eof',
                       '--alias:three/addons=' + three + '/examples/jsm', '--alias:three=' + three + '/build/three.module.js', '--outfile=' + os.path.join(root, 'lab/lab.js')])
h = open(os.path.join(root, 'index.html'), encoding='utf-8').read(); tag = 'lab' + str(int(time.time()) // 60)
h = re.sub(r'(src|href)="((?:js|css)/[^"?]+)(?:\?v=[^"]*)?"', lambda m: m.group(1) + '="../' + m.group(2) + '?v=' + tag + '"', h)
h = h.replace('<title>Dustline Legends</title>', '<title>Dustline Lab</title>\n<meta name="robots" content="noindex">').replace('<link rel="artifact-thumbnail" href="thumb.jpg">\n', '')
first = h.index('<script src="'); h = h[:first] + "<script>try { Storage.prototype.setItem = function () { }; } catch (e) { /* a test drive never writes to the real save */ }</script>\n" + h[first:]
h = re.sub(r'<script src="\.\./js/(?:95_cover|99_gallery)\.js[^"]*"></script>\n', '', h)
last = h.rindex('</script>\n') + len('</script>\n'); h = h[:last] + '<script src="lab.js?v=' + tag + '"></script>\n' + h[last:]
open(os.path.join(root, 'lab/index.html'), 'w', encoding='utf-8').write(h)
print(os.path.getsize(os.path.join(root, 'lab/lab.js')) // 1024, 'KB lab.js')
