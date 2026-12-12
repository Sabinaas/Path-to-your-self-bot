from pathlib import Path
import json,subprocess,concurrent.futures,gzip
root=Path(__file__).parent/'dist'
m=json.loads(Path('/workspace/scratch/c76d50bbf38d/pws-transfer/manifest.json').read_text())['assets']
todo=[]
for u,n in m.items():
 p=root/n
 if p.suffix in ['.css','.js'] and (p.read_bytes().startswith(b'\x1f') or (p.suffix=='.js' and subprocess.run(['node','--check',str(p)],capture_output=True).returncode)):
  todo.append((u,n))
def repair(item):
 u,n=item
 r=subprocess.run(['curl','--compressed','-fLsS','--max-time','30',u],capture_output=True)
 if r.returncode:return (n,'fetch failed')
 b=r.stdout
 if b.startswith(b'\x1f\x8b'):b=gzip.decompress(b)
 s=b.decode('utf-8')
 for old,new in sorted(m.items(),key=lambda x:-len(x[0])):s=s.replace(old,'/'+new)
 (root/n).write_text(s)
 return (n,'fixed')
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as e:print(list(e.map(repair,todo)))
failed=[]
for p in root.glob('assets/*.js'):
 if subprocess.run(['node','--check',str(p)],capture_output=True).returncode:failed.append(p.name)
print('remaining invalid JS',failed)
