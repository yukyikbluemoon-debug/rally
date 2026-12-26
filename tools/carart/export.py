import sys
s=open('/tmp/gl/shot.py').read(); i=s.index("        for a in")
exec(s[:i]+'''        pg=await b.new_page(); er=[]; pg.on('pageerror',lambda e:er.append(str(e)[:600])); await pg.goto(f'http://127.0.0.1:{port}/export.html?seg='+sys.argv[1],wait_until='commit')
        try: await pg.wait_for_function('window.OUT',timeout=60000)
        except Exception as e: print('T',er)
        o=await pg.evaluate('OUT'); open('/tmp/gl/kestrel.json','w').write(o); import json; q=json.loads(o); print('T',len(o)//1024,'KB verts',q['nv'],'tris',q['ni']//3); [print('T',p,q['mats'][p[1]]) for p in q['parts']]; print('T',q['hub'],er); await b.close()
asyncio.run(main())
''')
