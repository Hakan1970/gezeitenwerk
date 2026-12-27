"""Lädt die Vorlagen von Poly Haven (CC0). Aufruf: ZIEL=<Ordner> python tools/landschaft/laden.py mod|tex <Name> ..."""
import json, os, sys,urllib.request,concurrent.futures as cf
Z = os.environ["ZIEL"]

def hol(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0'}),timeout=90).read()
def datei(u,z):
    if not os.path.exists(z): os.makedirs(os.path.dirname(z),exist_ok=True); open(z,'wb').write(hol(u))
def tex(n,arten=("Diffuse","nor_gl","AO","Displacement"),res="1k"):
    d=json.loads(hol(f'https://api.polyhaven.com/files/{n}'))
    for a in arten: datei(d[a][res]['jpg']['url'],f'{Z}/tex/{n}_{a}_{res}.jpg')
    return n
def mod(n,res='1k'):
    d=json.loads(hol(f'https://api.polyhaven.com/files/{n}'))['gltf'][res]['gltf']
    datei(d['url'],f'{Z}/mod/{n}/{n}.gltf')
    for p,i in d['include'].items():
        assert '..' not in p and not p.startswith('/')
        datei(i['url'],f'{Z}/mod/{n}/{p}')
    return n,round(sum(i['size'] for i in d['include'].values())/1e6,1)
if __name__=='__main__':
    f={'tex':tex,'mod':mod}[sys.argv[1]]
    with cf.ThreadPoolExecutor(8) as ex:
        fs={ex.submit(f,n):n for n in sys.argv[2:]}
        for x in cf.as_completed(fs):
            try: print(x.result(),end=' ')
            except Exception as e: print(fs[x],'FEHLER',repr(e)[:150])
