"""Fetch only public visitor facts. Publish a JSON snapshot to visitor-data."""
import base64, datetime, json, os, re, subprocess, time
from html.parser import HTMLParser
from urllib.request import Request, urlopen
from urllib.parse import urlencode

SOURCES = {
    'aquarium':'https://www.sh-aquarium.com/FrequentlyAskedQuestions/index.aspx?lcid=13',
    'wild':'https://english.shanghai.gov.cn/en-ScenicSpots/20231205/ac82911b43d14df989ef083d558475b9.html',
    'botanic':'https://english.shanghai.gov.cn/en-Parks/20231220/bfe6a47b21c74edd96d6aa6e547be48c.html',
    'forest':'https://english.shanghai.gov.cn/en-Parks/20231229/bbde50232069456e8fab9f33d36174c7.html',
    'century':'https://www.shanghai.gov.cn/pdwl/index.html',
}
def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts=[]
    def handle_data(self,data):
        if self.lasttag not in ('script','style'):
            self.parts.append(data)
def read(url,timeout=16):
    req=Request(url,headers={'User-Agent':'ShanghaiFieldGuide/1.0 (+https://github.com/zhu3424858985-oss/shanghai-field-guide)'})
    with urlopen(req,timeout=timeout) as r:
        return r.read(6000000).decode('utf-8','replace')
def extract(key,html):
    p=Text()
    p.feed(html)
    s=re.sub(r'\s+',' ',' '.join(p.parts))
    out={}
    if key=='aquarium':
        price=re.search(r'上海海洋水族馆成人票价格为\s*(\d{1,4})\s*元',s)
        hours=re.search(r'营业时间[：:]\s*([0-2]?\d:[0-5]\d)\s*[~～—-]\s*([0-2]?\d:[0-5]\d)',s)
        if price: out['ticket']='成人标准票 ¥'+price[1]
        if hours: out['hours']=hours[1]+'–'+hours[2]
    elif key=='century':
        if re.search(r'上海世纪公园位于.{0,750}?开放时间：全年24小时免费开放',s):
            out.update(ticket='免费入园',hours='全天开放')
    else:
        if key=='wild':
            price=re.search(r'Admission: (\d{1,4}) yuan.{0,24}for an adult standard day ticket',s)
            if price: out['ticket']='成人标准日票 ¥'+price[1]
            if re.search(r'9 am[–-]4:30 pm \(December[–-]January; last admission at 3:30 pm\)',s):
                out['hours']='12 月至次年 1 月 09:00–16:30，15:30 停止入园。其他月份请查当季安排'
        elif key=='botanic':
            if 'General admission is free. Separate fees apply' in s:
                out['ticket']='普通入园免费，展览温室、盆景园另收费'
            if 'Gate 1 opens at 7 am. Gates 3 and 4 open at 6 am' in s and '5 pm from November to April and 6 pm from May to October' in s:
                out['hours']='1 号门 07:00，3、4 号门 06:00 开门。11 月至次年 4 月 17:00 闭园，5–10 月 18:00 闭园'
        elif key=='forest':
            if 'Admission: Free' in s: out['ticket']='免费入园'
            if '5 am to 6 pm' in s and '5 am to 7:30 pm' in s and 'only the lawn near the West Gate' in s:
                out['hours']='05:00–18:00，西门至 19:30。18:00 后仅开放西门附近草坪'
    if out: out['checked']=now()
    return out

def api(path,*args,payload=None):
    cmd=['gh','api',path,*args]
    if payload: cmd+=['--input','-']
    return json.loads(subprocess.check_output(cmd,input=json.dumps(payload).encode() if payload else None))
def main():
    repo=os.environ['GITHUB_REPOSITORY']
    path='repos/'+repo+'/contents/visits.json'
    saved=api(path+'?ref=visitor-data')
    snapshot=json.loads(base64.b64decode(saved['content']))
    count=0
    for key,url in SOURCES.items():
        try:
            result=extract(key,read(url))
            if result:
                snapshot[key]=result
                count+=1
            print(key, list(result))
        except Exception as error:
            print('::warning::',key,type(error).__name__,str(error)[:90])
        time.sleep(1)
    if not count: raise RuntimeError('No official sources matched, retaining previous snapshot')
    content=base64.b64encode((json.dumps(snapshot,ensure_ascii=False,indent=2)+'\n').encode()).decode()
    api(path,'--method','PUT',payload={'branch':'visitor-data','sha':saved['sha'],'message':'Refresh public visitor facts','content':content})
if __name__=='__main__':
    main()
