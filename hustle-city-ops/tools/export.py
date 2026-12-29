from pathlib import Path
import re,base64,mimetypes,json,subprocess
base=Path(__file__).resolve().parents[1]
def read(p):return (base/p).read_text(encoding='utf-8')
def encode(p):return base64.b64encode((base/p).read_bytes()).decode()
def url(p):return "data:"+mimetypes.guess_type(p)[0]+";base64,"+encode(p)
html=read('index.html')
html=re.sub(r'^<(?:link rel="(?:manifest|preload)"|meta property="og:image")[^>]*>\n','',html,flags=re.M)
html=re.sub(r'((?:href|src)=")(art/[^"]+)"',lambda m:m[1]+url(m[2])+'"',html)
css=re.sub(r'url\((art/[^)]+)\)',lambda m:'url('+url(m[1])+')',read('screen.css'))
html=re.sub(r'<link rel="stylesheet"[^>]*>',lambda m:'<style>'+css+'</style>',html)
pack={}
for p in sorted(base.rglob('*')):
 if p.suffix in ('.mp3','.bin','.webp') and p.stem not in ('icon96','coverp','cover'):
  k=p.relative_to(base).as_posix();pack[k]=encode(k)
  assert base64.b64decode(pack[k])==p.read_bytes()
scripts=[]
def script(m):
 code=read(m[1])
 if m[1]=='menu.js':
  code=code.replace("The full list with links is in snd/CREDITS.txt.",'<a download="Hustle-City-Ops-Credits.txt" style="color:inherit;text-decoration:underline" href="'+url('snd/CREDITS.txt')+'">Download full credits and source links</a>.')
 assert '</script' not in code.lower()
 scripts.append(code)
 return '<script>\n'+code+'\n</script>\n'
html=re.sub(r'<script src="([^"?]+)\?[^"]+"></script>',script,html)
html=html.replace('<script>', '<script>window.PACK='+json.dumps(pack,separators=(',',':'))+';</script>\n<script>',1)
assert len(scripts)==14 and not re.search(r'<script src=|(?:src|href)="art/|url\(art/',html)
subprocess.run(['node','--check'],input='\n'.join(scripts),text=True,check=True)
Path('Hustle-City-Ops.html').write_text(html, encoding='utf-8')
print(len(html),len(scripts),len(pack),sum(k.endswith('.mp3') for k in pack))
