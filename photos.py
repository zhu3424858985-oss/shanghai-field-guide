import json,urllib.request as req, urllib.parse as enc,time,html,re,os,subprocess
from PIL import Image,ImageOps
from io import BytesIO
titles=dict(bund='外滩',yuyuan='豫园',wukang='武康大楼',tianzifang='田子坊',museum='上海博物馆东馆',zhujiajiao='朱家角镇',guangfulin='广富林遗址',chenshan='上海辰山植物园',disney='上海迪士尼乐园',lujiazui='陆家嘴',nanjinglu='南京路步行街',jingansi='静安寺',tianwenguan='上海天文馆',laochangfang='1933老场坊',yangpubinjiang='杨浦大桥',xuhuibinjiang='徐汇滨江',xinchang='新场镇 (上海市)',kejiguan='上海科技馆',dongfangmingzhu='东方明珠广播电视塔',ziranbowuguan='上海自然博物馆',qibao='七宝古镇',m50='M50创意园',sinan='思南公馆',shanghaizhongxin='上海中心大厦',xintiandi='上海新天地',sihang='四行仓库',xujiahui='徐家汇圣依纳爵主教座堂',zhonghuayishugong='中华艺术宫',dongwuyuan='上海动物园',taishixiaozhen='泰晤士小镇',zuibaichi='醉白池',baoshanbinjiang='吴淞炮台湾湿地森林公园',hanghaigongyuan='北外滩',shiyigongyuan='虹桥镇',lvdao='长宁外环生态绿道',feiyueli='武夷路 (上海)',huazheng='华东政法大学',zhongshand1='中山东一路',jiujianglu='九江路 (上海)',lifemystery='上海邮政大楼',minfang='南桥镇 (上海市)',chongming='崇明岛',binjiang='上海滨江森林公园')
def get(url):
    time.sleep(0.75)
    return req.urlopen(req.Request(url,headers={'User-Agent':'ShanghaiFieldGuideStudent/1.0 (https://github.com/zhu3424858985-oss/shanghai-field-guide)'}),timeout=18).read(15000000)
def query(site,**q):
    q.update(action='query',format='json',formatversion=2,redirects=1)
    return json.loads(get('https://'+site+'/w/api.php?'+enc.urlencode(q)))['query']
def resolve(result,title):
    for key in ['normalized','redirects']:
        for r in result.get(key,[]):
            if title==r['from']:title=r['to']
    return next((p for p in result['pages'] if p['title']==title),{})
pics={}
os.makedirs('assets/photos',exist_ok=True)
q=query('zh.wikipedia.org',titles='|'.join(titles.values()),prop='pageimages',piprop='name',pilimit=50,pilicense='free')
names={i:resolve(q,t).get('pageimage') for i,t in titles.items()}
print(names,flush=True)
for i,file in names.items():
    if i in ['minfang','lifemystery','baoshanbinjiang','feiyueli','shiyigongyuan'] or not file or not file.lower().endswith(('.jpg','.jpeg','.png')):continue
    try:
        title='File:'+file
        q=query('commons.wikimedia.org',titles=title,prop='imageinfo',iiprop='extmetadata|url',iiurlwidth=1280)
        item=resolve(q,title)['imageinfo'][0]
        def prop(key):
            return html.unescape(re.sub('<[^>]*>','',item['extmetadata'].get(key,{}).get('value',''))).strip()
        lic=prop('LicenseShortName')
        artist=' '.join(prop('Artist').split())
        print('info',i,repr(lic),len(artist),item.get('thumburl','')[:60],flush=True)
        if not re.fullmatch(r'CC (?:BY|BY-SA) [1-4][.][05]|CC0|Public domain',lic,re.I) or not artist or len(artist)>450:continue
        url=item['thumburl'].replace('http://','https://')
        if not url.startswith(('https://upload.wikimedia.org/','https://thumb.wikimedia.org/')):continue
        try: raw=get(url)
        except Exception:
            if not item['url'].startswith('https://upload.wikimedia.org/'):continue
            raw=get(item['url'])
        im=ImageOps.exif_transpose(Image.open(BytesIO(raw))).convert('RGB')
        im.thumbnail((1400,1200))
        im.save('assets/photos/'+i+'.webp',quality=83)
        pics[i]=dict(title=titles[i],file=file,artist=artist,license=lic,terms=prop('LicenseUrl'),source=item['descriptionurl'])
        print('OK',i,file,lic,flush=True)
    except Exception as e:print('skip',i,str(e)[:100],flush=True)
board=Image.new('RGB',(900,((len(pics)+4)//5)*130),'white')
from PIL import ImageDraw
for j,key in enumerate(pics):
    tile=Image.open('assets/photos/'+key+'.webp')
    tile.thumbnail((178,110))
    x,y=j%5*180,j//5*130
    board.paste(tile,(x,y))
    ImageDraw.Draw(board).text((x,y+110),key,fill='black')
if pics:board.save('assets/photos/review.jpg')
json.dump(pics,open('assets/photos/credits.json','w'),ensure_ascii=False,indent=2)
