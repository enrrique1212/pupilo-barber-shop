"""Dibuja el mapa propio de la sección de ubicación con datos de OpenStreetMap.

  python scripts/mapa.py ruta/al/osm.json

El JSON se descarga de:
  https://api.openstreetmap.org/api/0.6/map.json?bbox=OESTE,SUR,ESTE,NORTE
Al cambiar de negocio, edita LAT, LNG y los nombres de calles a rotular.
Datos © colaboradores de OpenStreetMap (ODbL).
"""
import json, math, sys

LAT, LNG = 19.6431394, -69.9059445
W, H, M = 1200, 900, 1.75            # tamaño del dibujo y píxeles por metro
LABELS = {'Calle 16 de Agosto', 'Calle Pascual Taveras', 'Calle Máximo Acosta',
          'Calle Juan Pablo Duarte', 'Calle Dr. Virgilio García', 'Calle Lorenzo Álvarez', 'Calle Divina Germosen'}
BIG = {'primary', 'secondary', 'tertiary', 'trunk'}

d = json.load(open(sys.argv[1], encoding='utf8'))['elements']
node = {e['id']: (e['lon'], e['lat']) for e in d if e['type'] == 'node'}
kx = 111320 * math.cos(math.radians(LAT)) * M
def xy(i):
    lon, lat = node[i]
    return (lon - LNG) * kx + W / 2, H / 2 - (lat - LAT) * 110574 * M
def inside(p, m=60): return -m < p[0] < W + m and -m < p[1] < H + m
def path(pts, z=''): return 'M' + 'L'.join(f'{x:.0f} {y:.0f}' for x, y in pts) + z

small, big, houses, parks, coast, label = [], [], [], [], [], {}
for e in d:
    if e['type'] != 'way': continue
    t, pts = e.get('tags', {}), [xy(n) for n in e['nodes'] if n in node]
    if len(pts) < 2 or not any(map(inside, pts)): continue
    if 'building' in t: houses.append(path(pts, 'z'))
    elif t.get('leisure') == 'park': parks.append(path(pts, 'z'))
    elif t.get('natural') == 'coastline': coast.append(path(pts))
    elif 'highway' in t and t['highway'] not in ('footway', 'path', 'steps'):
        (big if t['highway'] in BIG else small).append(path(pts))
        if t.get('name') in LABELS:
            L = sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))
            if L > label.get(t['name'], (0,))[0]: label[t['name']] = (L, pts)

out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">',
  '<rect width="100%" height="100%" fill="#0e0e0e"/>',
  f'<path d="{"".join(parks)}" fill="#1a1c17"/>',
  f'<path d="{"".join(houses)}" fill="#1b1b1b"/>',
  f'<path d="{"".join(small)}" fill="none" stroke="#343434" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
  f'<path d="{"".join(big)}" fill="none" stroke="#5a5040" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>',
  '<g fill="#b9b4a9" font-family="Barlow Condensed,Arial Narrow,Arial,sans-serif" font-size="21" letter-spacing="1" stroke="#0e0e0e" stroke-width="5" paint-order="stroke">']
for i, (name, (L, pts)) in enumerate(label.items()):
    if pts[0][0] > pts[-1][0]: pts = pts[::-1]
    out.append(f'<path id="c{i}" d="{path(pts)}" fill="none" stroke="none"/>'
               f'<text dy="-9"><textPath href="#c{i}" startOffset="50%" text-anchor="middle">{name}</textPath></text>')
out.append('</g></svg>')
open('public/marca/mapa.svg', 'w', encoding='utf8').write(''.join(out))
print(len(''.join(out)) // 1024, 'KB', len(houses), 'edificios', list(label))
