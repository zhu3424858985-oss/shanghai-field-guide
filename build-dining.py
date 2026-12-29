"""Derived database © OpenStreetMap contributors, ODbL 1.0. Extract by Geofabrik."""
import json,datetime,osmium
foods=[]
places=[]
class Shanghai(osmium.SimpleHandler):
    def area(self,item):
        if item.from_way(): return
        self.collect(item,'area')
    def node(self,item):
        self.collect(item,False)
    def way(self,item):
        self.collect(item,True)
    def collect(self,item,way):
        t=item.tags
        name=t.get('name:zh') or t.get('name')
        if not name: return
        kind=t.get('amenity','')
        dining=kind in ('restaurant','fast_food','cafe')
        if not dining and not (t.get('tourism') or t.get('historic') or t.get('leisure') or t.get('place') or t.get('natural') or kind in ('theatre','arts_centre','place_of_worship','university','library') or t.get('building') in ('museum','public','church','temple') or any(k in name for k in ('公园','广场','艺术馆','博物馆','风景区','游乐场','水族馆','动物园','植物园','老街','步行街','古镇','外滩','陆家嘴','寺庙','东方明珠','思南公馆','老场坊','武康路','天主堂','徐家汇书院','南京东路','九江路','中山东一路','美术馆'))):
            return
        if t.get('railway') or t.get('bus') or t.get('subway') or t.get('highway')=='platform' or t.get('public_transport') or t.get('entrance') or kind=='parking' or t.get('highway')=='bus_stop':return
        if way:
            nodes=(n for ring in item.outer_rings() for n in ring) if way=='area' else item.nodes
            points=[(n.lat,n.lon) for n in nodes if n.location.valid()]
            if not points:return
            lat,lon=[(min(a)+max(a))/2 for a in zip(*points)]
        else:
            lat,lon=item.location.lat,item.location.lon
        if not (30.65<=lat<=31.9 and 120.82<=lon<=122.1):return
        row=[name,round(lat,6),round(lon,6)]
        if dining:
            foods.append(row+[kind])
        else:
            extra={k:t[k] for k in ('fee','opening_hours','charge') if k in t}
            places.append(row+([extra] if extra else []))
Shanghai().apply_file('/tmp/shanghai.osm.pbf',locations=True)
print('Dining:',len(foods),'Places:',len(places))
if len(foods)<100 or len(places)<100:raise ValueError('Incomplete map')
print('Examples:',[p[0] for p in places if p[0] in ['外滩','上海海洋水族馆','上海野生动物园','世纪公园','共青国家森林公园','共青森林公园','上海植物园','豫园']])
with open('/tmp/dining.json','w') as f:
    json.dump(dict(license='© OpenStreetMap contributors / ODbL 1.0 https://www.openstreetmap.org/copyright',source='Geofabrik Shanghai',at=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),places=places,foods=foods),f,ensure_ascii=False,separators=(',',':'))
