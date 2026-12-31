const {spots:SPOTS,events:EVENTS}=window.guideData;
const app = document.getElementById('app');
const state = { q: '', tags: [], sort: 'def' };

/* 类型、门票、时长、片区：筛选与清单算账都靠这张表 */
/* META 与 SHOT_TAGS 由 SPOTS 单条记录派生：新增一处只改 SPOTS 一条 */
const META = {}, SHOT_TAGS = {};
SPOTS.forEach(function(sp){
  if(sp.meta) META[sp.id] = sp.meta;
  if(sp.tags) SHOT_TAGS[sp.id] = sp.tags;
});


// 先监听再渲染，捕获不冒泡的图片事件。兜底图内嵌，断网时也不会递归请求。
document.addEventListener('load',e=>{
  if(e.target.matches?.('img.guide-photo'))e.target.classList.add('loaded');
},true);
document.addEventListener('error',e=>{
  const img=e.target;
  if(!img.matches?.('img.guide-photo')||img.dataset.fallback)return;
  img.dataset.fallback='1';img.alt='图片暂缺 · 上海天际线';
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400"><rect width="600" height="400" fill="#d9eae0"/><circle cx="405" cy="113" r="62" fill="#ea905e"/><path fill="#357670" d="M0 290h118v-72h65v72h35l34-110 25 110h32V95h41v195h29V170h52v120h180v110H0z"/><text x="300" y="351" text-anchor="middle" fill="white" font-size="23">上海 · 图片暂缺</text></svg>');
},true);
function imgTag(url,alt){
  return '<img class="guide-photo" loading="lazy" src="'+esc(url||'assets/river.svg')+'" width="960" height="640" alt="'+esc(alt)+'" decoding="async">';
}

const TAGS = [
  ['free','免费','money'],
  ['ticket','要买票','money'],
  ['student','学生半价','money'],
  ['short','半天走完','money'],
  ['suburb','郊区','money'],
  ['night','夜景','shot'],
  ['sunset','日落','shot'],
  ['portrait','人像','shot'],
  ['arch','建筑','shot'],
  ['rain','下雨也能逛','shot'],
  ['kid','带娃','shot'],
  ['niche','小众冷门','shot']
];
const TAG_NAME = {};
TAGS.forEach(function(t){ TAG_NAME[t[0]] = t[1]; });

/* 每条吃的：人均、离哪个机位多远、什么时候排队——按 id-fN 索引 */
const FOODIS = {
  'lifemystery-f1':"人均 ¥50–120 · 就在楼下，出馆即吃 · 12 点和 18:30 排队",
  'lifemystery-f2':"人均 ¥25–50 · 沿天潼路往东，步行 8 分钟 · 社区小店，午市紧凑",
  'lifemystery-f3':"人均 ¥80–150 · 往西 15 分钟 · 周末下午等位久",
  'minfang-f1':"人均 ¥30–60 · 出园往东 15 分钟 · 本帮小馆和面馆，11:30 后忙",
  'minfang-f2':"人均 ¥60–120 · 南桥新城方向打车 10 分钟 · 下雨天首选",
  'minfang-f3':"人均 ¥35–60 · 沈家花园一带 · 平时人少，随时能坐",
  'chongming-f1':"人均 ¥60–100 · 东滩出来 15–20 分钟车程 · 11:30 后开始忙",
  'chongming-f2':"人均 ¥80–120 · 西沙附近 · 看完湿地顺路，最好电话先订",
  'chongming-f3':"人均 ¥20–50 · 城桥镇南门 · 现做糕当天卖完为止",
  'binjiang-f1':"人均 ¥15–30 · 出园往镇上 10 分钟 · 现烤现卖，下午常卖完",
  'binjiang-f2':"人均 ¥50–90 · 镇上一排老馆子 · 11:30 后要等位",
  'binjiang-f3':"人均 ¥10–30 · 门口与中心区 · 只有水、冰棍、简单热食",
  'zuibaichi-f1':"人均 ¥20–35 · 出西门沿人民南路往北 5 分钟 · 11:30–12:30 本地人最多",
  'zuibaichi-f2':"人均 ¥20–50 · 松江老城小吃街，步行 12 分钟 · 下午人少，梅花糕要现做的",
  'zuibaichi-f3':"人均 ¥30–60 · 就在池边，简单茶点 · 全天，不用出园",
  'baoshanbinjiang-f1':"人均 ¥40–80 · 公园内江景一侧 · 傍晚有现场乐队，位子要早占",
  'baoshanbinjiang-f2':"人均 ¥60–120 · 吴淞口路 60 号，离公园 10 分钟 · 午晚市都开，下雨天首选",
  'baoshanbinjiang-f3':"人均 ¥50–90 · 宝杨路码头方向，步行 15 分钟 · 晚上 17:30 后人多",
  'hanghaigongyuan-f1':"人均 ¥80–150 · 东大名路 588 号，公园正对面 2 分钟 · 12 点和 18:30 排队",
  'hanghaigongyuan-f2':"人均 ¥60–200 · 提篮桥站上盖，步行 10 分钟 · 选择最多，周末要等位",
  'hanghaigongyuan-f3':"人均 ¥35–60 · 沿街小店，离彩虹桥 5 分钟 · 蓝调前坐下等灯最舒服",
  'shiyigongyuan-f1':"人均 ¥80–200 · 吴中路 1799 号，过马路即到 · B1 快、楼上要等位",
  'shiyigongyuan-f2':"人均 ¥60–150 · 吴中路 1588 号，步行 8 分钟 · 亲子业态多，周末吵",
  'shiyigongyuan-f3':"人均 ¥70–150 · 往东 15 分钟 · 烤肉店 18:00 后排队，工作日好一些",
  'lvdao-f1':"人均 ¥50–120 · 仙霞西路 88 号，离仙霞西路入口 10 分钟 · B1 小吃随到随吃",
  'lvdao-f2':"人均 ¥80–150 · 虹桥商务区，骑行 15 分钟 · 工作日午市快，周末商场人多",
  'lvdao-f3':"人均 ¥10–20 · 采绿庭等驿站 · 只补水和零食，别指望正餐",
  'feiyueli-f1':"人均 ¥300+ · 武夷路 168 号 B1 · 晚市必须订位，午市宽松",
  'feiyueli-f2':"人均 ¥40–60 · 武夷路一带，步行 5 分钟 · 上午出炉，下午可颂常卖完",
  'feiyueli-f3':"人均 ¥35–60 · 翡悦里园内 · 露台位周末要等，工作日随便坐",
  'huazheng-f1':"人均 ¥60–120 · 长宁路 1018 号，步行 15 分钟 · 12 点整层都在排队",
  'huazheng-f2':"人均 ¥40–80 · 往东 15 分钟 · 晚上 18:00 后最热闹",
  'huazheng-f3':"人均 ¥35–60 · 校门附近 · 上午人少，适合逛完坐一会儿",
  'zhongshand1-f1':"人均 ¥20–40 · 南京东路 636 号，离 1 号门牌 10 分钟 · 糕团下午常卖完",
  'zhongshand1-f2':"人均 ¥30–60 · 南京东路 766 号 · 上午 10 点前不排队",
  'zhongshand1-f3':"人均 ¥90–130 · 福州路 556 号 · 午市 11:30 前入座，晚市要订",
  'jiujianglu-f1':"人均 ¥90–130 · 福州路 556 号，离九江路 5 分钟 · 11:30 前入座",
  'jiujianglu-f2':"人均 ¥20–40 · 南京东路 636 号，步行 6 分钟 · 边走边吃刚好",
  'jiujianglu-f3':"人均 ¥30–60 · 往南一个路口 · 书店旁边几家，下午人少",
  'bund-f1':"人均 ¥20–30 · 南京东路 636 号，离外白渡桥 18 分钟 · 上午 10 点前不排队",
  'bund-f2':"人均 ¥90–130 · 福州路 556 号，离滨江平台 12 分钟 · 11:30 前入座，12–13 点等位",
  'bund-f3':"人均 ¥20 · 南京东路 766 号，离滨江平台 15 分钟 · 鲜肉月饼 15–17 点出炉",
  'yuyuan-f1':"人均 ¥40–60 · 九曲桥边（机位 2 旁）· 10:30 开门就排队，2 楼堂食比 1 楼外卖快",
  'yuyuan-f2':"人均 ¥150–200 · 豫园商城内，离机位 3 三分钟 · 午市 11:00 前订位",
  'yuyuan-f3':"人均 ¥25 · 方浜中路，离机位 4 两分钟 · 全天，下午人少",
  'wukang-f1':"人均 ¥45 · 武康大楼对面（机位 1 正对）· 周末 14–16 点满座",
  'wukang-f2':"人均 ¥50 · 武康路 113 号，机位 2 楼下 · 上午 9–11 点面包最全",
  'wukang-f3':"人均 ¥120 · 安福路 322 号，离五原路机位 8 分钟 · 周末排队 40 分钟起",
  'wukang-f4':"人均 ¥40 · 武康路 374 号，机位 3 附近 · 工作日不排队",
  'tianzifang-f1':"人均 ¥25 · 弄堂口（机位 1）· 12–13 点最挤",
  'tianzifang-f2':"人均 ¥120 · 274 弄内（机位 2）· 18:00 后满座，要订位",
  'tianzifang-f3':"人均 ¥45 · 后巷（机位 3）· 下午 3 点后有位",
  'museum-f1':"人均 ¥40–60 · 馆内 B1 · 11:30–13:00 排队，14 点后宽松",
  'zhujiajiao-f1':"人均 ¥15 · 北大街，放生桥（机位 1）下来 3 分钟 · 节假日排到桥头",
  'zhujiajiao-f2':"人均 ¥30 · 北大街上段 · 午市 11:30 前后人最多",
  'zhujiajiao-f3':"人均 ¥10 · 漕河街（机位 4）· 现做现卖，等 5 分钟",
  'zhujiajiao-f4':"人均 ¥20 · 北大街 287 号 · 买酱菜带走，不排队",
  'guangfulin-f1':"人均 ¥50–80 · 园区水街，离文化展示馆 5 分钟 · 11:30 后人增多",
  'guangfulin-f2':"人均 ¥25 · 知也禅寺内，离骨针广场 8 分钟 · 11:00–13:00 供应",
  'guangfulin-f3':"人均 ¥40 · 水街中段 · 下午茶时段人最少",
  'chenshan-f1':"人均 ¥0–30 · 温室旁草坪（机位 2 外）· 园内餐饮少且贵，自己带最划算",
  'disney-f1':"人均 ¥70–80 · 宝藏湾餐车，离城堡 12 分钟 · 下午开卖，卖完为止",
  'disney-f2':"人均 ¥90–120 · 明日世界二楼（机位 3 旁）· 12–13 点排队，14 点后有位",
  'lujiazui-f1':"人均 ¥60–150 · 陆家嘴西路 168 号，离环形天桥 6 分钟 · 12–13 点等位 20 分钟",
  'lujiazui-f2':"人均 ¥80–200（B2 快餐 ¥40）· 世纪大道 8 号，离三件套机位 8 分钟 · 工作日午市最挤",
  'nanjinglu-f1':"人均 ¥20–30 · 南京东路 636 号，石碑（机位 1）往东 5 分钟 · 上午 10 点前不排队",
  'nanjinglu-f2':"人均 ¥20 · 南京东路 766 号，离世纪广场 3 分钟 · 鲜肉月饼 15–17 点出炉",
  'jingansi-f1':"人均 ¥20–35 · 寺内二楼 · 11:00–13:30 供应，12 点排队",
  'jingansi-f2':"人均 ¥60–100 · 寺内 · 午市 11:00 起，最好提前问",
  'tianwenguan-f1':"人均 ¥45–70 · 馆内 B1 · 12–13 点排队 15 分钟",
  'tianwenguan-f2':"人均 ¥30 · 一层入口 · 开场前 10 分钟最挤",
  'kejiguan-f1':"人均 ¥40–70 · 科技馆站地铁上盖，出站不用过马路 · 12–13 点最挤，11:30 前有位",
  'kejiguan-f2':"人均 ¥40–60 · 馆内，离主入口 3 分钟 · 12:00–13:00 排队，14 点后宽松",
  'dongfangmingzhu-f1':"人均 ¥60–150 · 陆家嘴西路 168 号，塔的正对面 · 12–13 点等位 20 分钟",
  'dongfangmingzhu-f2':"人均 ¥40–100 · 世纪大道 8 号 B2 · 快餐为主，工作日午市最挤",
  'ziranbowuguan-f1':"人均 ¥40–60 · 馆内 B1 · 11:30–13:00 排队，14 点后宽松",
  'ziranbowuguan-f2':"人均 ¥80–200 · 南京西路 1515 号，步行 15 分钟 · 晚市要订位",
  'qibao-f1':"人均 ¥15–25 · 南大街，离河湾机位 2 分钟 · 早上 8 点与傍晚 5 点各排一次",
  'qibao-f2':"人均 ¥60–90 · 富强街 · 冬季中午最满，11:30 前入座",
  'm50-f1':"人均 ¥30–45 · 园区内，离旋转楼梯 3 分钟 · 工作日不用等",
  'm50-f2':"人均 ¥50–80 · 出园往南沿苏州河 · 12 点前后上班族多",
  'sinan-f1':"人均 ¥40–60 · 书局楼上，离拱门机位 1 分钟 · 周末下午常满",
  'sinan-f2':"人均 ¥100–200 · 街区内 · 晚餐要订位，午市套餐更划算",
  'shanghaizhongxin-f1':"人均 ¥60–150 · 浦东南路 899 号，离塔下 8 分钟 · 12–13 点等位 20 分钟",
  'shanghaizhongxin-f2':"人均 ¥50–100 · 118 层观光厅内 · 全天供应，价格含「高处」溢价",
  'xintiandi-f1':"人均 ¥50–80 · 南里 B2 · 12–13 点最挤，14 点后宽松",
  'xintiandi-f2':"人均 ¥40–60 · 弄堂里的咖啡馆 · 周末下午要等位",
  'sihang-f1':"人均 ¥60–120 · 西藏北路 198 号，步行 12 分钟 · 晚市人多，午市宽松",
  'sihang-f2':"人均 ¥30–50 · 曲阜路站周边 · 12 点前后上班族多",
  'xujiahui-f1':"人均 ¥40–60 · 书院内，离露台 1 分钟 · 周末下午常满",
  'xujiahui-f2':"人均 ¥50–100 · 肇嘉浜路 1111 号，步行 8 分钟 · 午市 12 点最挤",
  'zhonghuayishugong-f1':"人均 ¥60–120 · 上南路 1688 号，步行 10 分钟 · 午市 12–13 点等位",
  'zhonghuayishugong-f2':"人均 ¥30–50 · 馆内咖啡区 · 展厅内禁止饮食",
  'dongwuyuan-f1':"人均 ¥40–60 · 园内主路沿线 · 12 点前后排队，选择少",
  'dongwuyuan-f2':"人均 ¥80–150 · 虹桥路沿线，出园步行 10 分钟 · 晚市要订位",
  'taishixiaozhen-f0':"人均 ¥30–45 · 南门内 0 分钟 · 周末 10:30 后要排队",
  'taishixiaozhen-f1':"人均 ¥60–100 · 石板街中段 · 12:00–13:00 最挤",
  'taishixiaozhen-f2':"人均 ¥30–50 · 回程顺路，打车 10 分钟 · 学生价、不用等"
};

/* 每个机位一句避坑：按 景点id-机位序号 索引 */
const SHOTAVOID = {
  'lifemystery-0':'展品涉及真实遗体与病变器官，别摆夸张姿势、别模仿标本动作，也别说笑拍照；有几件指定标本可以触摸，其余隔着玻璃。',
  'lifemystery-1':'馆内光线很暗，闪光灯会打在玻璃上，多数场馆也不允许使用三脚架；手机开夜景模式、靠住展台稳住手。',
  'lifemystery-2':'带小孩先想清楚：胚胎发育序列和癌变标本对年纪小的孩子可能太直接，可以先只走脊椎动物区。',
  'minfang-0':'洞内常年 20℃、地面是水磨石，夏天进来镜头会结雾，先让相机适应五分钟再拍。',
  'minfang-1':'拱顶真的低，身高 1.82 米以上全程要弯腰；别在通道中间停下拍照，后面的人过不去。',
  'minfang-2':'每周一闭馆、16:00 停止入场，出发前看一眼日期和时间，这是最容易白跑的一处。',
  'chongming-0':'西沙是潮汐湿地：涨潮时栈道边沿就是水，退潮后滩涂泥滑，别走下栈道去踩滩涂。',
  'chongming-1':'东滩芦苇两米多高、栈道窄，别为了取景跨出栏杆；观鸟屋里不要大声说话，鸟会被惊飞。',
  'chongming-2':'岛上风大、日晒强，秋冬体感比市区低 3–5 度；申崇专线末班车早，别玩到没车。',
  'binjiang-0':'17:00 就关门（3–10 月 17:30），冬天日落基本赶不上，别把它当看日落的公园。',
  'binjiang-1':'防汛墙外是斜坡直下江面，没有护栏到底，拍照只在栏杆内侧，绝不能翻出去。',
  'binjiang-2':'杜鹃花展周末停车排长队，1 号门 300 个车位，上午十点前到才稳；园内树多蚊子也多，带驱蚊液。',
  'zuibaichi-0':'长廊是双向通行的，柱子边拍照别把身子探出栏杆；池里养着鱼，别投喂。',
  'zuibaichi-1':'照壁前的缸栽荷花是展品，别搬动也别翻越花池；正午顶光会把雕花拍成一片白。',
  'zuibaichi-2':'廊下地面是木板加青砖，雨后很滑；碑廊光线暗，手机要开夜景模式并靠柱稳住。',
  'baoshanbinjiang-0':'江堤外沿的石块没有连续护栏，涨潮时浪会打上来，别下到滩上；船开过会有涌浪。',
  'baoshanbinjiang-1':'草坪可以坐但不让搭大型天幕，风筝季线多，注意头顶和脚下。',
  'baoshanbinjiang-2':'长滩观光塔下面风最硬，冬天手持拍夜景极易糊，找灯柱或栏杆垫手。',
  'hanghaigongyuan-0':'夜间园内照明偏暗，灯带曲径一带地面有台阶，蹲拍时先看清脚下。',
  'hanghaigongyuan-1':'彩虹桥桥面窄，上下桥的人不断，别在桥中间架三脚架；栏杆低，别把手机伸出去。',
  'hanghaigongyuan-2':'世界航海图地雕是石铺地，雨后打滑，孩子跑跳容易摔。',
  'shiyigongyuan-0':'不锈钢雕塑正午反光极强，容易过曝，换上午或傍晚；镜面种子会映出人影，站位要挪开。',
  'shiyigongyuan-1':'草坪能踩但花境不能进，樱花季树下围了护栏就别翻。',
  'shiyigongyuan-2':'这里是开放绿地没有保安巡场，包和手机别随手放草地上。',
  'lvdao-0':'骑行道有队伍，速度不慢，拍照必须站到跑道一侧，别在路中间长时间停留。',
  'lvdao-1':'林带里没有路灯，20:00 后禁入，别贪最后一张片子。',
  'lvdao-2':'落叶季路面湿滑，公路车压叶子容易打滑；跑步道和骑行道别走反。',
  'feiyueli-0':'草坪是公共空间，不能搭帐篷、不能踩出小路；婚纱团队多，机位互相让。',
  'feiyueli-1':'红砖拱廊夜里灯亮，但地面是石材，雨天滑；露台栏杆低，别坐上去。',
  'feiyueli-2':'174、188 号洋房是文保建筑，只能看外观，别推门也别靠墙倚。',
  'huazheng-0':'这是在校校园：教学楼、图书馆不要进，遇到上课人流让开通道。',
  'huazheng-1':'河岸步道有人跑步和骑车，拍红砖立面时靠边站，别站在道中间。',
  'huazheng-2':'21:00 关门、20:45 停止进入，晚上拍夜景要算好出校时间。',
  'zhongshand1-0':'路口车流快，拍立面必须站在人行道内侧，斑马线上不能停。',
  'zhongshand1-1':'多数大楼内部不对外开放，门口张望可以，别推门进大堂。',
  'zhongshand1-2':'夜里泛光很亮，直拍容易把天空拍死，压半档曝光、留住那点蓝。',
  'jiujianglu-0':'站路中间拍要等绿灯间隙，九江路有车，拍完立刻回人行道。',
  'jiujianglu-1':'自拍墙凹槽有限，一个人拍完要让位，别一直占着。',
  'jiujianglu-2':'亮灯后街上人多，包背前面；雨天路面湿滑，蹲拍找干的地方。',
  'bund-0':'桥上人行道只有一米多宽，双向都有电动车经过，三脚架别架在桥正中；蓝调期车灯会拖出一条光带，反而是加分的。',
  'bund-1':'桥面是车道加窄人行道，绝不能站车道；阴天桥体发灰，现场看容易误判成「没东西可拍」，回去提一档对比就出来了。',
  'bund-2':'正面仰拍会被路灯杆挡掉铜顶一角，往北侧挪两步就避开；夜景手持必糊，找墙根或栏杆垫手。',
  'bund-3':'江边栏杆是斜拉的，手机贴上去地平线会歪；这里风大，帽子围巾容易被吹进画面。',
  'yuyuan-0':'桥上窄，节假日单向限流不让停；湖心亭亮灯约 18:00，蓝调只剩十来分钟，先站稳再等，别边走边拍。',
  'yuyuan-1':'龙墙前有绿化和围栏，站位被限制在两米外，广角不够就把手机横过来只拍龙首局部。',
  'yuyuan-2':'10 点后旅行团集中涌入，空镜要赶开园第一波；石峰下是水池，蹲低拍倒影注意脚下滑。',
  'yuyuan-3':'老街灯笼是暖光，九曲桥是冷光，混在一起自动白平衡会飘，先锁色温再拍。',
  'wukang-0':'人行道只有两米宽，网红队伍常排到马路牙子，别站进非机动车道；15–17 点西晒，墙面反光很强。',
  'wukang-1':'梧桐叶 10–12 月黄了才好看，夏天全绿反而平淡；阳台在居民楼里，别大声指挥、别正对住户窗户。',
  'wukang-2':'阴天最稳，晴天正午反差太硬；沿街店铺玻璃会把街景反进画面。',
  'wukang-3':'工作日上午人少但很多店没开门，11 点后才陆续营业；周末这里人挤人，基本拍不到干净街景。',
  'tianzifang-0':'白天几乎全是人，9 点前最空；弄堂顶上有晾衣架和电线，抬头拍容易穿帮。',
  'tianzifang-1':'阴天反而好，晴天墙面一半死黑一半过曝；弄堂太窄，广角会把人脸拉变形。',
  'tianzifang-2':'店招大多背光，正对着拍是一片黑，绕到侧后方找顺光角度。',
  'tianzifang-3':'雨后石板反光最漂亮但很滑；积水里常有落叶，下脚前看一眼。',
  'museum-0':'16:30 后天光转蓝，但外墙同时被路灯打黄，冷暖对比就那十几分钟，别提前撤。',
  'museum-1':'光从顶上垂直下来，人脸会出眼下阴影，让人稍微低头或侧站；广角会把天窗拉歪，退到栏杆边。',
  'museum-2':'展柜玻璃反光严重，镜头要贴住玻璃、斜 30 度左右拍，别正对。',
  'museum-3':'坡道是单向人流，别停下来占道；下午人多，开馆后半小时最空。',
  'zhujiajiao-0':'桥上台阶陡，人多时站不住；桥两侧都能拍，西侧光更好，东侧背光。',
  'zhujiajiao-1':'8:30–10:00 店家陆续开门、招牌灯还没亮但人少；10 点后旅行团进来就难拍了。',
  'zhujiajiao-2':'船一直在动，快门要快；河道窄，广角容易把两岸拍歪，往桥头退。',
  'zhujiajiao-3':'门口窄且逆光，站在门外拍门洞是一片黑，走进门内往外拍才通透。',
  'guangfulin-0':'屋顶是斜坡，围栏外不能上，别翻；日落方向偏西北，站位要往东南侧靠。',
  'guangfulin-1':'水面起风就碎，等风停的间隙按快门；塔在画面里偏小，靠长焦压缩才够气势。',
  'guangfulin-2':'牌坊正面对称，站正中才不歪；中轴人多时等一波空隙，别硬挤。',
  'guangfulin-3':'屋檐下是阴影，逆光拍剪影更干净；15 点后光线侧斜，纹理最清楚。',
  'chenshan-0':'崖壁下是栈道，人多时排队过；10–15 点阳光才能打进坑底，早了晚了都是暗的。',
  'chenshan-1':'网壳是斜面，网格会把天空切碎，要找网格整齐的重复区域拍。',
  'chenshan-2':'馆内湿度高，镜头进门就起雾，等几分钟再拍；玻璃顶反光注意角度。',
  'chenshan-3':'水雾会打湿镜头，擦一次拍一张；快门慢水成丝，快门快就冻结水珠，两种效果完全不同。',
  'disney-0':'开园人流都往城堡冲，钟楼前反而空；逆光时做剪影更好看，别硬提亮。',
  'disney-1':'花坛围栏不能进，站位固定；上午光从侧面来，人脸不阴，正午就顶光了。',
  'disney-2':'入夜后穹顶变蓝紫，但园区灯光会污染天空；等灯光秀散场人少了更好拍。',
  'disney-3':'提前 40 分钟占位，城堡正前方 30 米内最佳；烟花瞬间亮度差极大，别用自动曝光。',
  'lujiazui-0':'要退到陆家嘴环路对面才能把三栋收进一张，0.5x 广角更保险；路边车多，别站车道。',
  'lujiazui-1':'天桥玻璃护栏会反光，镜头贴到玻璃外沿再拍；人流单向，站着不动容易被推。',
  'lujiazui-2':'雨天倒影最好，但地滑、伞会挡画面；雨大时给镜头加个遮挡。',
  'lujiazui-3':'对岸灯光 22 点后陆续关，去晚了只剩半截；江风大，长曝要压住三脚架。',
  'nanjinglu-0':'石碑正面全是人，侧 45 度拍能避开；灯箱字入夜才亮，白天就是一排灰字。',
  'nanjinglu-1':'大屏亮度极高，自动曝光会把周围压成黑块，手动减一档。',
  'nanjinglu-2':'路口车流不让人，红灯那几十秒是唯一窗口，提前站好位。',
  'nanjinglu-3':'低机位要蹲在花坛边，别蹲路中间；人流密时拖影才好看，人少反而空。',
  'jingansi-0':'周五、周六才亮灯，平日不亮；天桥上有挡风玻璃，隔着玻璃拍会有反光。',
  'jingansi-1':'嘉里中心一带的高层要消费才能上，别指望免费；蓝调期窗玻璃反光最明显。',
  'jingansi-2':'路口灯光杂，白平衡容易偏；长曝要等红灯，绿灯时车流是一团糊。',
  'jingansi-3':'殿内不许拍佛像特写，注意提示牌；上午光斜射进殿，是层次最好的时候。',
  'tianwenguan-0':'球幕外立面是曲面，正拍会变形，退远用长焦压平。',
  'tianwenguan-1':'开馆后一小时人最少，之后团队涌入；仰拍要贴墙，站中庭正中会把人拍歪。',
  'tianwenguan-2':'只有晴天 11–13 点光斑才落到中庭地面，阴天完全没有，别白等。',
  'tianwenguan-3':'日落前后 30 分钟，水面平静才有倒影；湿地蚊子多，长袖长裤比喷药管用。',
  'kejiguan-0':'球体是玻璃的，正午直射会整片过曝成白块，一定要上午或阴天去；雨篷下有几级台阶，仰拍时别往后退。',
  'kejiguan-1':'草坪边缘是斜坡，坐着容易滑；广场偶尔办活动搭台，去之前看一眼有没有被围起来。',
  'dongfangmingzhu-0':'圆明园路是车行道，别站到路中间；两侧立面的暖光很亮，测光对塔身、人拍成剪影反而稳。',
  'dongfangmingzhu-1':'天桥是通行通道，周末人流不断，别在正中架三脚架；桥面玻璃会反光，靠边站能少一半杂影。',
  'ziranbowuguan-0':'草坪有围挡不能踩进去，站在步道上拍；大晴天绿墙会发灰，阴天的层次更好。',
  'ziranbowuguan-1':'高台有栏杆，别翻越；俯瞰靠焦段不靠腿，超广角会把屋顶拍变形，28–35mm 最准。',
  'qibao-0':'河边有段没有护栏，退着找角度很危险；桥面窄，三脚架会挡人，用桥栏垫手更稳。',
  'qibao-1':'河埠头石阶湿滑，夜里没灯，手机先开手电；蓝光时段桥洞很暗，手持必糊，找石阶坐下架稳。',
  'm50-0':'楼梯是消防通道，有人上下时先让路；金属栏杆冬天冰手，扶之前先试温度。',
  'm50-1':'巷子窄、两头都有人进出，别长时间占道；壁画颜色浓，自动白平衡容易偏，先对白墙拍一张定色。',
  'sinan-0':'书局门口常有人排队进出，别堵住门；拱门内侧很暗，人站进去会黑脸，站到门外侧光位。',
  'sinan-1':'仰拍梧桐注意脚下树池和台阶；逆光对镜头测光会让人全黑，用点测光对人脸再降一档。',
  'shanghaizhongxin-0':'镜头必须贴住玻璃，悬空拍会把你自己和室内灯反进去；玻璃地板区分开拍，别把脚拍进画面。',
  'shanghaizhongxin-1':'外滩方向逆光强，测光对窗外的灯带，人拍成剪影反而干净；别开闪光，玻璃会整片反白。',
  'shanghaizhongxin-2':'白天玻璃反光最重，穿深色衣服、把手机亮度调低能少一半反光；能见度差的日子别买票。',
  'xintiandi-0':'拱门里常有人进出，别堵在门洞正中；砖墙颜色深，测光对墙面容易把人拍黑，对脸降一档。',
  'xintiandi-1':'弄堂窄，两头都有人，拍完就让；夜里地面反光强，注意脚下砖缝。',
  'xintiandi-2':'支弄里店铺门口是私人经营区，别站到人家门槛上；灯笼很亮，人脸容易过曝，侧一点拍。',
  'sihang-0':'这是纪念馆广场，不适合摆夸张姿势或大声指挥；墙前有人献花，绕开不要踩到。',
  'sihang-1':'西藏北路桥上是车道，别站到机动车道；河岸风大，帽子围巾容易被吹走。',
  'sihang-2':'墙面是文物，不要触摸、不要靠；斜角拍注意别把围栏拍进画面正中。',
  'xujiahui-0':'教堂前是马路，别站到车道中间；广场上有围栏，跨过去会被劝。',
  'xujiahui-1':'草坪不能踩，站在石台上拍；教堂正面逆光时天会死白，早上去更稳。',
  'xujiahui-2':'露台位子少、要排，别长时间占着一个位置拍；栏杆外不能探身，掉下去的高度很危险。',
  'zhonghuayishugong-0':'广场地面反光强，正午拍红色会过曝，改到日落或阴天；夜里打灯后手机要稳住。',
  'zhonghuayishugong-1':'檐下仰拍别站在台阶边缘往后退；红色在阴天最准，晴天自动白平衡会偏橙。',
  'zhonghuayishugong-2':'世博源一侧是车行道，别站到路中；花箱边上不能坐。',
  'dongwuyuan-0':'只能在园方开放的投喂点伸手，别翻越围栏；长颈鹿低头时距离很近，别突然伸手吓它。',
  'dongwuyuan-1':'隔着玻璃拍要贴住玻璃，不然全是反光；闪光灯会惊到动物，禁用。',
  'dongwuyuan-2':'围栏不能靠太重，木桩会晃；带孩子的别让孩子把手伸进围栏。',
  'taishixiaozhen-0':'草坪是婚纱团队的场地，踩进去会被劝；教堂正门台阶常有人排队，往侧面挪两步快得多。',
  'taishixiaozhen-1':'石板路是车行道，来车不少，别站在路中间太久；两侧店门口的花箱不能坐。',
  'taishixiaozhen-2':'路牌杆下就是花箱，别挪；树影要下午才好，上午来光太正、影子出不来。',
  'taishixiaozhen-3':'钟书阁里不能用三脚架、不能大声；周末 14 点后进门要排队，先在门口等一波。'
};

const FAV_KEY = 'shspots.fav';
function favList(){
  try{ const a=JSON.parse(Community.storage.getItem(FAV_KEY));return Array.isArray(a)?a.filter(id=>typeof id==="string"):[]; }catch(e){ return []; }
}
function isFav(id){ return favList().indexOf(id) > -1; }
function toggleFav(id){
  const l = favList(), i = l.indexOf(id);
  if(i > -1) l.splice(i, 1); else l.push(id);
  try{ Community.storage.setItem(FAV_KEY, JSON.stringify(l)); }
  catch{alert('无法保存收藏，请检查浏览器是否允许本地存储。');return favList();}
  syncPlanCount();
  return l;
}

const RATE_KEY = 'shspots.rate';
function rateMap(){
  try{ return JSON.parse(Community.storage.getItem(RATE_KEY)) || {}; }catch(e){ return {}; }
}
function saveRate(id, score, text){
  const m = rateMap();
  m[id] = { score: score, text: text, ts: Date.now() };
  try{ Community.storage.setItem(RATE_KEY, JSON.stringify(m)); }catch(e){}
  return m;
}
function delRate(id){
  const m = rateMap();
  delete m[id];
  try{ Community.storage.setItem(RATE_KEY, JSON.stringify(m)); }catch(e){}
  return m;
}
function starStr(n){
  return '\u2605\u2605\u2605\u2605\u2605'.slice(0, n) + '\u2606\u2606\u2606\u2606\u2606'.slice(0, 5 - n);
}
function esc(t){
  return String(t).replace(/[&<>"]/g, function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];
  });
}
function fmtDay(ts){
  const d = new Date(ts);
  return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
}

let rateEditId = null;

function fillRate(id){
  const box = document.getElementById('rateBlock');
  if(!box) return;
  const saved = rateMap()[id];
  const editing = rateEditId === id;

  if(saved && !editing){
    box.innerHTML =
      '<h2>你给这儿打了几分</h2>' +
      '<div class="rate-mine">' +
        '<div class="row1">' +
          '<span class="sc">' + starStr(saved.score) + '<b>' + Number(saved.score).toFixed(1) + '</b></span>' +
          '<span class="t">' + fmtDay(saved.ts) + ' 记下 · 仅自己可见</span>' +
        '</div>' +
        (saved.text
          ? '<p>' + esc(saved.text) + '</p>'
          : '<p style="color:#9a9282">只留了分，没写文字。</p>') +
        '<div class="ops">' +
          '<button class="link-btn" data-act="edit">改一下</button>' +
          '<button class="link-btn" data-act="del">删掉</button>' +
        '</div>' +
      '</div>';
    box.querySelector('[data-act="edit"]').addEventListener('click', function(){
      rateEditId = id;
      fillRate(id);
    });
    box.querySelector('[data-act="del"]').addEventListener('click', function(){
      delRate(id);
      rateEditId = null;
      fillRate(id);
    });
    return;
  }

  let picked = (saved && editing) ? saved.score : 0;
  const seed = (saved && editing) ? (saved.text || '') : '';

  box.innerHTML =
    '<h2>你给这儿打几分</h2>' +
    '<p class="rate-hint">点星星打分，顺手写一句值不值、坑在哪。私人评分不会发布到留言区。</p>' +
    '<form class="rate-form">' +
      '<div class="stars">' +
        [1, 2, 3, 4, 5].map(function(n){
          return '<button type="button" data-s="' + n + '" aria-label="' + n + ' 星">\u2605</button>';
        }).join('') +
      '</div>' +
      '<textarea maxlength="140" placeholder="一句话就够。比如：值得，但别挑周末；机位在对岸，清晨没人。">' + esc(seed) + '</textarea>' +
      '<div class="rate-foot">' +
        '<span class="cnt">' + seed.length + ' / 140</span>' +
        '<button type="submit" class="btn-ghost">' + (editing ? '保存修改' : '提交') + '</button>' +
      '</div>' +
    '</form>';

  const stars = Array.prototype.slice.call(box.querySelectorAll('.stars button'));
  const ta = box.querySelector('textarea');
  const cnt = box.querySelector('.cnt');

  function paint(upTo){
    stars.forEach(function(b, i){ b.classList.toggle('on', i < upTo); });
  }
  paint(picked);

  stars.forEach(function(b, i){
    b.addEventListener('mouseenter', function(){ paint(i + 1); });
    b.addEventListener('click', function(){
      picked = i + 1;
      paint(picked);
      b.classList.remove('pop');
      void b.offsetWidth;
      b.classList.add('pop');
      const e = box.querySelector('.err');
      if(e) e.remove();
    });
  });
  box.querySelector('.stars').addEventListener('mouseleave', function(){ paint(picked); });

  ta.addEventListener('input', function(){
    if(ta.value.length > 140) ta.value = ta.value.slice(0, 140);
    cnt.textContent = ta.value.length + ' / 140';
  });

  box.querySelector('.rate-form').addEventListener('submit', function(ev){
    ev.preventDefault();
    if(!picked){
      if(!box.querySelector('.err')){
        const sp = document.createElement('span');
        sp.className = 'err';
        sp.textContent = '先点个星星再提交';
        box.querySelector('.rate-foot').insertBefore(sp, cnt);
      }
      return;
    }
    saveRate(id, picked, ta.value.trim());
    rateEditId = null;
    fillRate(id);
  });
}

const FIGS = {
  stand:{h:[50,24],l:[[50,31,50,64],[50,64,46,94],[50,64,54,94],[50,34,45,50],[45,50,46,60],[50,34,55,50],[55,50,54,60]]},
  front:{h:[50,24],l:[[50,31,50,64],[50,64,43,94],[50,64,57,94],[50,34,38,52],[38,52,46,60],[50,34,62,52],[62,52,54,60]]},
  walk:{h:[50,25],l:[[52,32,50,64],[50,64,60,94],[50,64,40,94],[52,35,60,50],[60,50,62,58],[52,35,44,50],[44,50,42,58]]},
  turn:{h:[56,25],l:[[54,32,48,64],[48,64,44,94],[48,64,52,94],[54,35,62,48],[62,48,68,58],[54,35,52,52],[52,52,50,60]],p:'<line x1="72" y1="34" x2="72" y2="94" stroke="#bdb29a" stroke-width="1.6"/>'},
  wall:{h:[56,26],l:[[58,33,56,64],[56,64,50,94],[56,64,62,80],[62,80,64,94],[58,36,66,48],[66,48,71,44],[58,36,54,52],[54,52,53,60]],p:'<line x1="72" y1="26" x2="72" y2="94" stroke="#bdb29a" stroke-width="1.6"/>'},
  rail:{h:[50,24],l:[[50,31,50,64],[50,64,46,94],[50,64,54,94],[50,34,60,50],[60,50,64,56],[50,34,44,50],[44,50,43,60]],p:'<path d="M62 58 H96 M66 58 V94 M86 58 V94 M66 76 H86" stroke="#bdb29a" stroke-width="1.7" fill="none"/>'},
  point:{h:[50,23],l:[[50,30,50,64],[50,64,45,94],[50,64,55,94],[52,33,60,26],[60,26,66,18],[48,33,44,50],[44,50,43,60]],a:'<path d="M66 18 L78 9 M78 9 L71 10 M78 9 L77 16" stroke="#a9482b" stroke-width="1.6" fill="none" stroke-linecap="round"/>'},
  raise:{h:[50,24],l:[[50,31,50,64],[50,64,45,94],[50,64,55,94],[52,35,58,24],[58,24,60,18],[48,35,44,50],[44,50,43,60]]},
  arms:{h:[50,22],l:[[50,29,50,64],[50,64,42,94],[50,64,58,94],[50,32,36,40],[36,40,24,34],[50,32,64,40],[64,40,76,34]]},
  sit:{h:[52,30],l:[[52,37,52,68],[52,68,66,70],[66,70,68,94],[52,68,62,72],[62,72,60,94],[52,40,46,56],[46,56,45,66],[52,40,58,54],[58,54,60,64]],p:'<path d="M26 94 V81 H48 V72 H74 V94" stroke="#bdb29a" stroke-width="1.7" fill="none"/>'},
  sitback:{h:[50,30],l:[[50,37,50,68],[50,68,64,70],[64,70,66,94],[50,68,60,74],[60,74,58,94],[50,40,42,58],[42,58,40,70],[50,40,58,58],[58,58,60,70]],p:'<path d="M24 94 V81 H44 V72 H70 V94" stroke="#bdb29a" stroke-width="1.7" fill="none"/>'},
  crouch:{h:[50,46],l:[[50,53,50,79],[50,79,38,87],[38,87,34,94],[50,79,62,87],[62,87,66,94],[50,57,58,71],[58,71,60,79]],p:''},
  lookdown:{h:[50,25],l:[[50,32,50,64],[50,64,46,94],[50,64,54,94],[50,35,58,43],[58,43,54,27],[50,35,45,52],[45,52,44,60]],a:'<path d="M76 40 L68 52 M68 52 L74 50 M68 52 L70 45" stroke="#a9482b" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".75"/>'}
};
function figSvg(code){
  const a = String(code || 'stand|L|mid').split('|');
  const F = FIGS[a[0]] || FIGS.stand;
  const side = a[1] || 'L';
  const high = a[2] || 'mid';
  const cx = side === 'L' ? 14 : 86;
  const cy = high === 'low' ? 87 : (high === 'high' ? 20 : 55);
  let g = '<rect x="0.6" y="0.6" width="98.8" height="110.8" rx="3" fill="#fbf8f0" stroke="#e7ddc9" stroke-width="1.2"/>';
  g += '<line x1="3" y1="94" x2="97" y2="94" stroke="#c9bfa8" stroke-width="1.6"/>';
  g += F.p || '';
  g += '<line x1="' + cx + '" y1="' + cy + '" x2="' + F.h[0] + '" y2="62" stroke="#8d8778" stroke-width="1.1" stroke-dasharray="3 3"/>';
  g += '<circle cx="' + F.h[0] + '" cy="' + F.h[1] + '" r="9" fill="#fbf8f0" stroke="#a9482b" stroke-width="2.9"/>';
  F.l.forEach(function(l){
    g += '<line x1="' + l[0] + '" y1="' + l[1] + '" x2="' + l[2] + '" y2="' + l[3] + '" stroke="#a9482b" stroke-width="2.9" stroke-linecap="round"/>';
  });
  g += F.a || '';
  g += '<rect x="' + (cx - 8) + '" y="' + (cy - 5.5) + '" width="17" height="11" rx="2.4" fill="#fbf8f0" stroke="#8d8778" stroke-width="1.9"/>';
  g += '<circle cx="' + cx + '" cy="' + cy + '" r="2.8" fill="#8d8778"/>';
  return '<svg viewBox="0 0 100 112" aria-label="姿势示意"><g>' + g + '</g></svg>';
}

const FRATE_KEY = 'shspots.ratefood';
let fEdit = null, fPick = 0;

function fMap(){
  try{ return JSON.parse(Community.storage.getItem(FRATE_KEY)) || {}; }catch(e){ return {}; }
}
function fSave(fid, score, text){
  const m = fMap();
  m[fid] = { score: score, text: text || '', ts: Date.now() };
  try{ Community.storage.setItem(FRATE_KEY, JSON.stringify(m)); }catch(e){}
  return m;
}
function fDel(fid){
  const m = fMap();
  delete m[fid];
  try{ Community.storage.setItem(FRATE_KEY, JSON.stringify(m)); }catch(e){}
  return m;
}

function foodRateHTML(fid){
  const r = fMap()[fid];
  if(fEdit === fid){
    const pick = fPick || (r ? r.score : 0);
    return '<div class="frate edit" data-fid="' + fid + '">' +
      '<span class="fsc">' + [1,2,3,4,5].map(function(n){
        return '<button type="button" data-fs="' + n + '" class="' + (n <= pick ? 'on' : '') + '">\u2605</button>';
      }).join('') + '</span>' +
      '<textarea maxlength="80" placeholder="一句就够：值不值、坑在哪">' + (r && r.text ? esc(r.text) : '') + '</textarea>' +
      '<div class="fops"><button type="button" class="fbtn" data-fsave="1">保存</button><button type="button" class="fbtn ghost" data-fcancel="1">取消</button></div>' +
    '</div>';
  }
  if(r){
    return '<div class="frate" data-fid="' + fid + '">' +
      '<span class="fsc txt">' + starStr(r.score) + '<b>' + Number(r.score).toFixed(1) + '</b></span>' +
      (r.text ? '<span class="ftx">' + esc(r.text) + '</span>' : '') +
      '<span class="flinks"><a data-fedit="1">改</a><a data-fdel="1">删</a></span>' +
    '</div>';
  }
  return '<div class="frate" data-fid="' + fid + '">' +
    '<span class="fsc">' + [1,2,3,4,5].map(function(n){
      return '<button type="button" data-fs="' + n + '">\u2605</button>';
    }).join('') + '</span>' +
  '</div>';
}

function refreshFood(fid){
  const el = document.querySelector('.frate[data-fid="' + fid + '"]');
  if(el) el.outerHTML = foodRateHTML(fid);
}

function bindFoodRates(app){
  const box = app.querySelector('.food');
  if(!box) return;
  box.addEventListener('click', function(ev){
    const holder = ev.target.closest('.frate');
    if(!holder) return;
    const fid = holder.getAttribute('data-fid');
    const st = ev.target.closest('[data-fs]');
    if(st){
      const n = Number(st.getAttribute('data-fs'));
      if(fEdit === fid){
        fPick = n;
        Array.prototype.forEach.call(holder.querySelectorAll('[data-fs]'), function(b, i){
          b.classList.toggle('on', i < fPick);
        });
      } else {
        fSave(fid, n, '');
        refreshFood(fid);
      }
      return;
    }
    if(ev.target.closest('[data-fedit]')){
      fEdit = fid;
      const r = fMap()[fid];
      fPick = r ? r.score : 0;
      refreshFood(fid);
      const ta = document.querySelector('.frate[data-fid="' + fid + '"] textarea');
      if(ta) ta.focus();
      return;
    }
    if(ev.target.closest('[data-fdel]')){ fDel(fid); fEdit = null; refreshFood(fid); return; }
    if(ev.target.closest('[data-fcancel]')){ fEdit = null; refreshFood(fid); return; }
    if(ev.target.closest('[data-fsave]')){
      const ta = holder.querySelector('textarea');
      fSave(fid, fPick || 5, ta ? ta.value.trim() : '');
      fEdit = null;
      refreshFood(fid);
    }
  });
}

/* ---------- 订房面板 ---------- */
function bookLinks(name){
  const q = encodeURIComponent('上海 ' + name);
  return {
    ctrip: 'https://m.ctrip.com/webapp/hotel/list?keyword=' + q + '&cityId=2',
    meituan: 'https://i.meituan.com/hotel/?keyword=' + encodeURIComponent(name),
    fliggy: 'https://s.fliggy.com/hotel/list?keyword=' + encodeURIComponent(name)
  };
}
function ensureBookSheet(){
  if(document.getElementById('bookMask')) return;
  const mask = document.createElement('div');
  mask.id = 'bookMask';
  mask.className = 'sheet-mask';
  mask.innerHTML = '<div class="sheet" id="bookSheet"></div>';
  document.body.appendChild(mask);
  document.addEventListener('keydown', function(ev){
    if(ev.key === 'Escape' && mask.classList.contains('on')) closeBook();
  });
  mask.addEventListener('click', function(ev){
    const cp = ev.target.closest('[data-copyname]');
    if(cp){ copyName(cp.getAttribute('data-copyname'), cp); return; }
    if(ev.target === mask || ev.target.closest('[data-close]')) closeBook();
  });
}
function closeBook(){
  const m = document.getElementById('bookMask');
  if(m) m.classList.remove('on');
}
function openBook(name, where, price){
  ensureBookSheet();
  const u = bookLinks(name);
  const sheet = document.getElementById('bookSheet');
  sheet.innerHTML =
    '<div class="sheet-h"><div><b>' + name + '</b><span>' + (where || '') + (price ? ' · ' + price : '') + '</span></div><button type="button" class="sheet-x" data-close="1">✕</button></div>' +
    '<div class="sheet-links">' +
      '<a href="' + u.ctrip + '" target="_blank" rel="noopener"><b>携程</b><span>酒店最多</span></a>' +
      '<a href="' + u.meituan + '" target="_blank" rel="noopener"><b>美团</b><span>常有券</span></a>' +
      '<a href="' + u.fliggy + '" target="_blank" rel="noopener"><b>飞猪</b><span>信用住</span></a>' +
    '</div>' +
    '<button type="button" class="sheet-copy" data-copyname="' + name + '">复制「' + name + '」</button>' +
    '<p class="sheet-note">这个站不存实时房态，也不编价格——三个入口都带着酒店名，点进去就是搜索结果。页面打不开或者想比价，复制名字到 App 里搜最准。</p>';
  document.getElementById('bookMask').classList.add('on');
}
function copyName(text, btn){
  const done = function(){
    if(!btn) return;
    const old = btn.textContent;
    btn.textContent = '已复制 ✓';
    btn.classList.add('done');
    setTimeout(function(){ btn.textContent = old; btn.classList.remove('done'); }, 1600);
  };
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done).catch(function(){ fallbackCopy(text, done); });
  } else {
    fallbackCopy(text, done);
  }
}
function fallbackCopy(text, done){
  try{
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    done();
  }catch(e){}
}
function bindBook(app, s){
  const box = app.querySelector('.stay');
  if(!box) return;
  box.addEventListener('click', function(ev){
    const b = ev.target.closest('[data-book]');
    if(b){
      const it = s.stay[Number(b.getAttribute('data-book'))];
      if(it) openBook(it[0], (it[4] && it[4][0]) || '', it[3]);
      return;
    }
    const c = ev.target.closest('[data-copy]');
    if(c) copyName(c.getAttribute('data-copy'), c);
  });
}

/* 详情页机位按题材筛选（全局委托，只作用于详情页） */
document.addEventListener('click', function(ev){
  const sf = ev.target.closest && ev.target.closest('[data-sf]');
  if(!sf || !document.body.classList.contains('is-detail')) return;
  const f = sf.getAttribute('data-sf');
  Array.prototype.forEach.call(document.querySelectorAll('.shot-f [data-sf]'), function(b){
    b.className = 'fchip' + (b === sf ? ' on' : '');
  });
  Array.prototype.forEach.call(document.querySelectorAll('.shots > li'), function(li){
    const ok = f === 'all' || (li.getAttribute('data-tg') || '').split(' ').indexOf(f) > -1;
    li.style.display = ok ? '' : 'none';
  });
});

function syncPlanCount(){

  const b = document.getElementById('planCount');
  if(b){
    const n=favList().length;
    b.textContent=n;
    b.parentElement.setAttribute('aria-label','我的清单 '+n);
    const dock=document.getElementById('dockCount');
    if(dock)dock.textContent=n;
  }
}
function hitTag(s, t){
  const m = META[s.id];
  if(!m) return false;
  if(t === 'free')    return m.free === 1;
  if(t === 'ticket')  return m.free === 0;
  if(t === 'student') return m.student === 1;
  if(t === 'short')   return m.hrs <= 2.5;
  if(t === 'suburb')  return m.zk === 'sj';
  const shot = SHOT_TAGS[s.id] || [];
  if(t === 'rain')    return shot.indexOf('rain') > -1;
  return shot.indexOf(t) > -1;
}
function passTags(s){
  if(!META[s.id]) return true;
  return state.tags.every(function(t){ return hitTag(s, t); });
}

/* ---------- 全局搜索：景点 / 机位 / 吃的 / 住的 ---------- */
const SEARCH_GROUP = {spot:'景点', shot:'机位', food:'吃的', stay:'住的',event:'演出展览'};
/* ---------- 联网搜索：OpenStreetMap / Photon，免密钥、支持跨域 ---------- */
const WEB_KEY = 'shspots.web';
const OSM_CN = {
  street:'街道', house:'门牌/建筑', locality:'地块', district:'区', city:'城市', county:'区县',
  state:'省', country:'国家', region:'地区', bridge:'桥', attraction:'景点', tourism:'景点',
  museum:'博物馆', park:'公园', garden:'园林', temple:'寺庙', restaurant:'餐厅', hotel:'酒店',
  station:'车站', subway:'地铁站', mall:'商场', school:'学校', hospital:'医院', viewpoint:'观景点',
  water:'水域', wood:'林地', peak:'山丘', square:'广场'
};
function webFavs(){
  try{ const a = JSON.parse(Community.storage.getItem(WEB_KEY) || '[]'); return Array.isArray(a) ? a : []; }
  catch(e){ return []; }
}
function saveWebFavs(a){ Community.storage.setItem(WEB_KEY, JSON.stringify(a)); }

function wgs2gcj(lng, lat){
  const PI = Math.PI, a = 6378245.0, ee = 0.00669342162296594323;
  if(lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271) return [lng, lat];
  function tLat(x, y){
    let r = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
    r += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0;
    r += (20.0 * Math.sin(y * PI) + 40.0 * Math.sin(y / 3.0 * PI)) * 2.0 / 3.0;
    r += (160.0 * Math.sin(y / 12.0 * PI) + 320 * Math.sin(y * PI / 30.0)) * 2.0 / 3.0;
    return r;
  }
  function tLon(x, y){
    let r = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
    r += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0;
    r += (20.0 * Math.sin(x * PI) + 40.0 * Math.sin(x / 3.0 * PI)) * 2.0 / 3.0;
    r += (150.0 * Math.sin(x / 12.0 * PI) + 300.0 * Math.sin(x / 30.0 * PI)) * 2.0 / 3.0;
    return r;
  }
  let dLat = tLat(lng - 105.0, lat - 35.0), dLon = tLon(lng - 105.0, lat - 35.0);
  const radLat = lat / 180.0 * PI;
  let magic = Math.sin(radLat); magic = 1 - ee * magic * magic;
  const sq = Math.sqrt(magic);
  dLat = (dLat * 180.0) / ((a * (1 - ee)) / (magic * sq) * PI);
  dLon = (dLon * 180.0) / (a / sq * Math.cos(radLat) * PI);
  return [lng + dLon, lat + dLat];
}

function amapURI(lng, lat, name){
  const g = wgs2gcj(lng, lat);
  return 'https://uri.amap.com/marker?position=' + g[0].toFixed(6) + ',' + g[1].toFixed(6) +
    '&name=' + encodeURIComponent(name || '位置') + '&src=shspots&coordinate=gaode&callnative=1';
}
function amapSearchURI(q){
  return 'https://uri.amap.com/search?keyword=' + encodeURIComponent(q) + '&city=' + encodeURIComponent('上海');
}

function jsonp(url, timeout){
  return new Promise(function(resolve, reject){
    const name = 'sps_' + Math.random().toString(36).slice(2, 10);
    const sc = document.createElement('script');
    let done = false;
    const timer = setTimeout(function(){ finish(); reject(new Error('timeout')); }, timeout || 7000);
    function finish(){
      if(done) return;
      done = true;
      clearTimeout(timer);
      try{ delete window[name]; }catch(e){ window[name] = undefined; }
      if(sc.parentNode) sc.parentNode.removeChild(sc);
    }
    window[name] = function(d){ finish(); resolve(d); };
    sc.onerror = function(){ finish(); reject(new Error('script error')); };
    sc.src = url + (url.indexOf('?') > -1 ? '&' : '?') + 'callback=' + name;
    document.head.appendChild(sc);
  });
}

function parseSu(str){
  const p = String(str || '').split('$');
  const name = (p[3] || '').replace(/-道路$/, '').trim();
  if(!name) return null;
  return {name:name, type:'百度地图', addr:[p[1], p[0]].filter(Boolean).join(' · '), lng:null, lat:null};
}

function mapUrlFor(it){
  return (it.lat != null) ? amapURI(it.lng, it.lat, it.name) : amapSearchURI(it.name);
}

// The ID carries only public place data, so shared routes also work in a fresh browser.
function onlineStop(id){
  if(typeof id !== 'string' || !/^web_[a-f0-9]{4,640}$/.test(id) || id.length%4) return null;
  const value = id.slice(4).replace(/.{4}/g, function(h){ return String.fromCharCode(parseInt(h,16)); });
  const parts = value.split('|');
  if(parts.length!==2 || !parts[0].trim() || /[<>\x00-\x1f]/.test(value)) return null;
  try{ encodeURIComponent(value); }catch(e){ return null; }
  return {name:parts[0], addr:parts[1]};
}
function tripId(it){
  const known = SPOTS.find(function(s){ return s.name === it.name; });
  if(known) return known.id;
  const value = [it.name, it.addr || ''].join('|');
  const id = 'web_' + value.split('').map(function(c){ return c.charCodeAt(0).toString(16).padStart(4,'0'); }).join('');
  return onlineStop(id) ? id : '';
}
function districtOf(id){
  const place = onlineStop(id) || SPOTS.find(function(s){ return s.id===id; });
  const match = String(place && (place.addr || place.area) || '').match(/黄浦区|徐汇区|长宁区|静安区|普陀区|虹口区|杨浦区|闵行区|宝山区|嘉定区|浦东新区|金山区|松江区|青浦区|奉贤区|崇明区/);
  return match ? match[0] : '';
}
function suggestDay(days,id){
  const area = districtOf(id);
  let choice=0, best=Infinity;
  days.forEach(function(d,i){
    const hours = d.reduce(function(sum,x){ return sum+spotHrs(x); },0);
    const nearby = area && d.some(function(x){ return districtOf(x)===area; });
    const cost = hours + Math.max(0,hours+spotHrs(id)-7)*3 - (nearby ? 6 : 0);
    if(cost<best){ best=cost; choice=i; }
  });
  return choice;
}
function onlineControls(it){
  const id=tripId(it);
  if(!id) return '';
  const st=planState();
  const alloc=favList().length && st.alloc.length ? st.alloc : [[]];
  const current=alloc.findIndex(function(d){ return d.includes(id); });
  if(isFav(id)) return '<a href="#/plan">' + (current<0?'已加入行程':'已加入第 '+(current+1)+' 天') + ' →</a>';
  const choice=suggestDay(alloc,id);
  let options='';
  for(let i=0;i<5;i++) options+='<option value="'+i+'"'+(choice===i?' selected':'')+'>第 '+(i+1)+' 天</option>';
  return '<span class="online-add"><select aria-label="'+esc(it.name)+'加入哪一天">'+options+'</select>'+
    '<button type="button" data-trip-add="'+id+'">加入行程</button></span>';
}
function addTripStop(id,day){
  if(!(onlineStop(id) || SPOTS.some(function(s){ return s.id===id; })) || !Number.isInteger(day) || day<0 || day>4) return;
  if(isFav(id)) return;
  const ids=favList();
  const st=ids.length ? reconcilePlan() : {alloc:[],days:0};
  while(st.alloc.length<=day) st.alloc.push([]);
  st.days=st.alloc.length;
  st.alloc[day].push(id);
  Community.storage.setItem(FAV_KEY,JSON.stringify(ids.concat(id)));
  try{ Community.storage.setItem(PLAN_KEY,JSON.stringify(st)); }
  catch(e){ Community.storage.setItem(FAV_KEY,JSON.stringify(ids)); throw e; }
  syncPlanCount();
}
function tripLink(id){
  const place=onlineStop(id);
  return place ? '<a target="_blank" rel="noopener" href="'+esc(amapSearchURI(place.name))+'">'+esc(place.name)+' ↗</a>' :
    '<a href="#/spot/'+id+'">'+esc(spotName(id))+'</a>';
}
const ONLINE_NOTE='联网地点每处暂留 2 小时，相关路段暂留 30 分钟。其门票和交通费未计入合计，请另查价格、路程与开放时间。';

// Match whole place names only. A gate, station or car park is a separate search result.
const PLACE_READS = [
  ['共青森林公园|共青国家森林公园','杨浦区','森林公园','湖边、草坪和万竹园呈现出不同的林间景色。喜欢看鸟，可以把观察湿地和林地作为这次散步的重点。','只留两小时的话，先选湖边或万竹园其中一处。进园时拍下导览图，按回程方向选出口。','https://www.shanghai.gov.cn/ypwl/20260615/311f83104fb94f08be377409e07eec13.html'],
  ['世纪公园','浦东新区','城市公园','镜天湖、疏林草坪和鸟岛是公园里几处不同的观景点。','先从镜天湖边散步，再找一处草坪休息。和朋友碰面时说好几号门。','https://www.shanghai.gov.cn/pdwl/index.html'],
  ['世博文化公园','浦东新区','城市公园','公园位于浦东滨江，东南侧的双子山是一组人工山体。','想去双子山，先查当天登山安排，再选择入园方向。只想散步也可以把路线缩短到一段滨江。','https://www.shanghai.gov.cn/pdwl/index.html'],
  ['植物园','徐汇区','植物园','兰室和展览温室适合近看植物的生长环境。园内还收集了凤梨科植物、仙人掌和其他多肉植物。','先选一个最想看的专类园，再按花期补一段户外路线。单独核对温室开放安排。','https://english.shanghai.gov.cn/en-Parks/20231220/bfe6a47b21c74edd96d6aa6e547be48c.html'],
  ['海洋水族馆','浦东新区','水族馆','水族馆在陆家嘴，靠近东方明珠。中国展区介绍长江流域的水生动物，海底隧道能从下方观察游过的鱼群。','先在中国展区找一种感兴趣的鱼，再到隧道观察鱼群。拍照时关掉闪光灯。','https://english.shanghai.gov.cn/en-ScenicSpots/20240229/18b2584cb4514c1d953c51c5184825ad.html'],
  ['野生动物园','浦东新区','动物园','园内有乘车和步行两种参观方式。地铁到野生动物园站后，还要换乘前往园门。','建议留出半天以上，抵达时先看乘车安排。行程中默认的两小时可能不够，别把下一站排得太紧。','https://english.shanghai.gov.cn/en-ScenicSpots/20231205/ac82911b43d14df989ef083d558475b9.html']
];
function placeKind(name){
  const rules=[
    [/地铁站|公交站|停车场|出入口|[东西南北正侧]门|号门|售票处|游客中心|服务中心/,'交通或服务点','先确认这里是要去的入口还是换乘站。只把它当作定位点时，不必另外安排游览时间。'],
    [/博物馆|展览馆|美术馆|纪念馆|艺术中心|科技馆/,'展馆','先核对闭馆日、预约和最后入场时间。选一个主展慢慢看，再决定是否加看临展。'],
    [/古镇|老街|历史街区|弄堂/,'街区','选两处想看的建筑串起一条散步路线，在午饭前后给沿街小店留些时间。'],
    [/动物园|水族馆|海洋馆/,'动物观赏','先查当天的展区开放和讲解时间，按场次安排步行顺序。'],
    [/公园|植物园|绿地|湿地|滨江|绿道|花园|森林/,'户外散步','出发前看天气和入口位置。先选一段主路，给休息和走回出口留出时间。'],
    [/寺$|庙$|教堂$|故居$/,'人文参观','先核对可参观的区域和时间，入内留意现场拍照规定。']
  ];
  return rules.find(function(r){ return r[0].test(name); }) || [null,'地图地点','先在地图上核对同名地点、入口和营业状态，再决定停留多久。'];
}
function placeButton(it){
  const id=tripId(it);
  if(!id) return '';
  if(!onlineStop(id)) return '<a href="#/spot/'+id+'">站内攻略</a>';
  return '<button class="place-button" type="button" data-place="'+id+'" aria-haspopup="dialog">查看详情</button>';
}
// Public admission notices are independent of the student-price itinerary budget.
const VISIT_SOURCES = {
  forest:['共青森林公园|共青国家森林公园','杨浦区','免费入园','05:00–18:00，西门至 19:30。18:00 后仅开放西门附近草坪','https://english.shanghai.gov.cn/en-Parks/20231229/bbde50232069456e8fab9f33d36174c7.html'],
  century:['世纪公园','浦东新区','免费入园','全天开放','https://www.shanghai.gov.cn/pdwl/index.html'],
  botanic:['植物园','徐汇区','普通入园免费，展览温室、盆景园另收费','1 号门 07:00，3、4 号门 06:00 开门。11 月至次年 4 月 17:00 闭园，5–10 月 18:00 闭园','https://english.shanghai.gov.cn/en-Parks/20231220/bfe6a47b21c74edd96d6aa6e547be48c.html'],
  aquarium:['海洋水族馆','浦东新区','成人标准票 ¥160','09:00–18:00','https://www.sh-aquarium.com/FrequentlyAskedQuestions/index.aspx?lcid=13'],
  wild:['野生动物园','浦东新区','成人标准日票 ¥190','12 月至次年 1 月 09:00–16:30，15:30 停止入园。其他月份请查当季安排','https://english.shanghai.gov.cn/en-ScenicSpots/20231205/ac82911b43d14df989ef083d558475b9.html']
};
function visitKey(id){
  const n=spotName(id).replace(/^上海市?/,'');
  return Object.keys(VISIT_SOURCES).find(function(k){
    const s=VISIT_SOURCES[k];
    return s[1]===districtOf(id) && s[0].split('|').includes(n);
  });
}
function noticeHtml(key,record){
  const src=VISIT_SOURCES[key], checked=Date.parse(record && record.checked);
  const fresh=checked<=Date.now()+60000 && Date.now()-checked<24*3600000;
  const price=fresh && record.ticket, hours=fresh && record.hours;
  const stamp=fresh ? '读取于 '+new Date(checked).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})+'（上海）' : '备用资料 · 2026-12-29 核对，未获取最近 24 小时更新';
  return '<div class="visit-facts"><div><b>门票</b>'+esc(price || src[2])+(fresh&&!price?'（12 月 29 日参考）':'')+'</div>'+
    '<div><b>开放</b>'+esc(hours || src[3])+(fresh&&!hours?'（12 月 29 日参考）':'')+'</div></div>'+
    '<small>'+esc(stamp)+' · <a target="_blank" rel="noopener noreferrer" href="'+src[4]+'">查看公示 ↗</a><br>公示信息不含实时库存和临时调整，购票请核对日期及票种。</small>';
}
function visitPanel(id){
  const key=visitKey(id);
  return '<div class="visitor-panel" data-visit="'+esc(id)+'">'+
    (key?'<div data-notice aria-live="polite"><b>票价与开放时间</b> · 正在读取最近公示…</div>':'')+
    '<button type="button" data-nearby>'+(key?'查附近餐厅距离':'查地图开放时间、收费和餐厅距离')+'</button>'+
    '<small>按景点中心估算直线距离，不使用你的位置。地图资料可能缺失。</small>'+
    '<div data-near-result aria-live="polite"></div></div>';
}
let visitRead=null;
async function getVisitJSON(url,timeout){
  const controller=new AbortController();
  const timer=setTimeout(function(){controller.abort();},timeout);
  try{
    const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
    if(!response.ok) throw new Error('visitor data unavailable');
    return await response.json();
  }finally{clearTimeout(timer);}
}
async function loadNotice(root){
  const slot=root.querySelector('[data-notice]');
  if(!slot) return;
  const key=visitKey(slot.closest('[data-visit]').dataset.visit);
  if(!key) return;
  if(!visitRead || Date.now()-visitRead.at>300000){
    visitRead={at:Date.now(),promise:getVisitJSON('https://raw.githubusercontent.com/zhu3424858985-oss/shanghai-field-guide/visitor-data/visits.json',5000).catch(function(){visitRead=null;return {};})};
  }
  const data=await visitRead.promise;
  slot.innerHTML=noticeHtml(key,data && data[key]);
}
function distanceM(a,b){
  const rad=Math.PI/180;
  const h=Math.sin((a.lat-b.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;
  return Math.round(12742000*Math.asin(Math.sqrt(Math.min(1,h))));
}
function mapCenter(p){
  const pt=p.center || p;
  if(!Number.isFinite(pt.lat)||!Number.isFinite(pt.lon)||pt.lat<30.65||pt.lat>31.9||pt.lon<120.82||pt.lon>122.1) return null;
  return {lat:pt.lat,lon:pt.lon,tags:p.tags||{},type:p.type,id:p.id};
}
function venueNames(id){
  const k=visitKey(id);
  const names=k?VISIT_SOURCES[k][0].split('|'):[mapSearchName(id)];
  if(k==='botanic')return ['上海植物园'];
  const aliases={guangfulin:'广富林遗址文化公园',qibao:'七宝古镇',xintiandi:'新天地',sihang:'上海四行仓库抗战纪念馆',m50:'M50',binjiang:'滨江森林公园',huazheng:'华东政法大学',dongfangmingzhu:'东方明珠广播电视塔',xujiahui:'徐家汇天主堂',bund:'外滩',yuyuan:'豫园',tianwenguan:'上海天文馆',shanghaizhongxin:'上海中心大厦',disney:'上海迪士尼乐园',museum:'上海博物馆东馆',wukang:'武康路'};
  if(Object.hasOwn(aliases,id)) names.push(aliases[id]);
  if(id==='huazheng')return ['华东政法大学','华东政法大学（长宁校区）'];
  return Array.from(new Set(names.flatMap(function(n){return n.startsWith('上海')?[n]:[n,'上海'+n];})));
}
function pickVenue(elements,names){
  const valid=elements.map(mapCenter).filter(function(p){
    if(!p || ![p.tags.name,p.tags['name:zh']].some(function(n){return names.includes(n);}))return false;
    const t=p.tags;
    if(t.railway || t.public_transport || t.highway==='bus_stop' || t.amenity==='parking' || t.entrance) return false;
    return (t.tourism || t.leisure || t.historic || t.building || t.amenity || t.place || t.highway || t.natural);
  });
  if(!valid.length || valid.some(function(p){return distanceM(p,valid[0])>450;}))return null;
  return valid[0];
}
function nearbyFood(center,elements){
  const rows=[];
  elements.map(mapCenter).filter(Boolean).forEach(function(p){
    const name=p.tags['name:zh']||p.tags.name;
    const meters=distanceM(center,p);
    if(!name || meters>1500 || !['restaurant','cafe','fast_food'].includes(p.tags.amenity))return;
    rows.push({name:name,meters:meters,pt:p});
  });
  return rows.sort(function(a,b){return a.meters-b.meters;}).filter(function(r,i,all){
    return !all.slice(0,i).some(function(x){return x.name===r.name && distanceM(x.pt,r.pt)<40;});
  }).slice(0,6);
}
const nearCache=new Map();
async function overpass(body){
  const url='https://overpass-api.de/api/interpreter?data='+encodeURIComponent('[out:json][timeout:12];'+body);
  const data=await getVisitJSON(url,16000);
  if(!Array.isArray(data.elements)||data.remark) throw new Error('incomplete');
  return data.elements;
}
let diningSnapshot;
function lookupSnapshot(data,id){
  const at=Date.parse(data.at);
  if(!Number.isFinite(at) || at>Date.now()+60000 || Date.now()-at>72*3600000) return null;
  const names=venueNames(id);
  const matches=data.places.filter(function(row){return names.includes(row[0]);}).map(function(row){
    return {lat:row[1],lon:row[2],tags:Object.assign({name:row[0],tourism:'attraction'},row[3])};
  });
  const center=pickVenue(matches,names);
  if(!center)return null;
  const items=data.foods.filter(function(row){
    return Math.abs(row[1]-center.lat)<0.015 && Math.abs(row[2]-center.lon)<0.018;
  }).map(function(row){return {lat:row[1],lon:row[2],tags:{name:row[0],amenity:row[3]}};});
  return {at:Date.now(),snapshot:at,center:center,food:nearbyFood(center,items)};
}
async function nearbyData(id){
  const cached=nearCache.get(id);
  if(cached && Date.now()-cached.at<1800000)return cached;
  if(!diningSnapshot || Date.now()-diningSnapshot.at>1800000){
    diningSnapshot={at:Date.now(),promise:getVisitJSON('https://raw.githubusercontent.com/zhu3424858985-oss/shanghai-field-guide/visitor-data/dining.json',8500).catch(function(){diningSnapshot=null;return {};})};
  }
  const result=lookupSnapshot(await diningSnapshot.promise,id);
  if(result && result.food.length){nearCache.set(id,result);return result;}
  try{return await nearbyLive(id)||result;}catch(e){if(result)return result;throw e;}
}
async function nearbyLive(id){
  const entry=nearCache.get(id);
  if(entry && Date.now()-entry.at<1800000) return entry;
  const names=venueNames(id);
  const query=names.map(function(n){
    return ['name','name:zh'].map(function(tag){return 'nwr["'+tag+'"='+JSON.stringify(n)+'](30.65,120.82,31.9,122.1);';}).join('');
  }).join('');
  const center=pickVenue(await overpass('('+query+');out center 30;'),names);
  if(!center) return null;
  const result={at:Date.now(),center:center,food:null};
  try{
    const items=await overpass('nwr(around:1500,'+center.lat+','+center.lon+')["amenity"~"^(restaurant|fast_food|cafe)$"]["name"];out center;');
    result.food=nearbyFood(center,items);
    nearCache.set(id,result);
  }catch(e){ /* retain venue tags even if restaurant lookup fails */ }
  return result;
}
function nearbyHtml(id,result){
  if(!result)return '未找到唯一匹配的景点，暂不估算距离。请使用地图核对名称和位置。';
  const t=result.center.tags;
  const fee=t.charge || (t.fee==='yes'?'收费，金额待查':t.fee==='no'?'地图标为免费':'待查');
  let html=visitKey(id)?'':'<div class="visit-facts"><div><b>地图收费</b>'+esc(fee)+'</div><div><b>地图开放</b>'+esc(t.opening_hours||'待查')+'</div></div>';
  html+='<strong>距'+esc(spotName(id))+'地图中心 1.5 公里内</strong>';
  if(result.food===null) html+='<p>餐厅查询暂不可用，请稍后重试。</p>';
  else if(!result.food.length) html+='<p>没有查到带名称的餐厅，试试高德地图。</p>';
  else html+=result.food.map(function(r){
    return '<a class="visit-food" target="_blank" rel="noopener noreferrer" href="'+esc(amapURI(r.pt.lon,r.pt.lat,r.name))+'"><span>'+esc(r.name)+' ↗</span><b>直线约 '+r.meters+' 米</b></a>';
  }).join('');
  return html+'<small>'+(result.snapshot?'地图提取于 ':'查询于 ')+esc(new Date(result.snapshot||result.at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}))+'（上海）。直线距离不代表实际步行路程。地图数据可能滞后。<br><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a> · '+(result.snapshot?'<a href="https://download.geofabrik.de/asia/china/shanghai/index.html" target="_blank" rel="noopener noreferrer">Geofabrik</a> · <a href="https://github.com/zhu3424858985-oss/shanghai-field-guide/blob/visitor-data/dining.json" target="_blank" rel="noopener noreferrer">ODbL 数据</a>':'Overpass')+'</small>';
}
app.addEventListener('click',async function(e){
  const button=e.target.closest('[data-nearby]');
  if(!button||button.disabled)return;
  const panel=button.closest('[data-visit]'), id=panel.dataset.visit;
  const slot=panel.querySelector('[data-near-result]');
  button.disabled=true;
  slot.textContent='正在核对景点位置和附近餐厅…';
  try{slot.innerHTML=nearbyHtml(id,await nearbyData(id));}
  catch(err){slot.innerHTML='暂时无法连接地图数据服务。<a target="_blank" rel="noopener noreferrer" href="'+esc(amapSearchURI(spotName(id)+'附近餐厅'))+'">去高德查附近餐厅 ↗</a>';}
  finally{button.disabled=false;}
});

function placeContent(id){
  const it=onlineStop(id);
  if(!it) return '';
  const district=districtOf(id);
  const clean=it.name.replace(/^上海市?/,'');
  const read=PLACE_READS.find(function(row){return row[1]===district && row[0].split('|').includes(clean);});
  const kind=placeKind(it.name);
  const links=['餐厅','小吃','咖啡'].map(function(tag){
    return '<a target="_blank" rel="noopener noreferrer" href="'+esc(amapSearchURI(district+it.name+'附近'+tag))+'">'+tag+' ↗</a>';
  }).join('');
  const picks=SPOTS.filter(function(s){return district && districtOf(s.id)===district && s.food && s.food.length;}).slice(0,2);
  const more=picks.map(function(s){
    return '<a class="place-pick" href="#/spot/'+s.id+'"><b>'+esc(s.food[0][0])+'</b><span>'+esc(s.name)+'攻略 ↗</span></a>';
  }).join('');
  return '<div class="place-top"><span>上海 · '+esc(read?read[2]:kind[1])+'</span><button type="button" data-place-close aria-label="关闭地点详情" autofocus>×</button></div>'+
    '<h2 id="place-title">'+esc(it.name)+'</h2><p class="place-sub">'+esc(it.addr || '区域待核对')+' · 百度地图地点建议</p>'+
    (read ? '<p>'+esc(read[3])+'</p><a class="place-source" target="_blank" rel="noopener noreferrer" href="'+read[5]+'">资料来源 · 上海市人民政府 ↗</a>' :
     '<div class="place-extract" aria-live="polite"><button type="button" data-place-read>查询百科简介</button><small>点击后向中文维基百科查询地点名</small></div>')+
    '<section><h3>'+(read?'怎么玩':'按名称推测的游玩建议')+'</h3><p>'+esc(read?read[4]:kind[2])+'</p><small>票价、预约和开放时间请以场馆当日公告为准。</small></section>'+
    visitPanel(id) + '<h3>周边美食</h3><p class="place-sub">用高德地图搜索附近的店，距离和营业状态以地图为准。</p>'+
    '<div class="place-tags">'+links+'</div>'+
    (more?'<h3>同区攻略里的吃饭选择</h3><small>可能相距较远，出发前请核对路线。</small>'+more:'')+
    '<div class="place-actions"><a href="'+esc(mapUrlFor(it))+'" target="_blank" rel="noopener noreferrer">地图打开 ↗</a>'+onlineControls(it)+'</div>';
}
function wikiMatch(pages,name){
  const names=[name,'上海'+name,'上海市'+name,name+' (上海)',name+'（上海）'];
  return pages.find(function(p){
    return names.includes(p.title) && Number.isInteger(p.pageid) && p.pageid>0 && typeof p.extract==='string' &&
      /上海/.test(p.extract) && !/消歧义|消歧義|可以指|可能指/.test(p.extract);
  });
}
async function loadPlaceRead(dialog){
  const slot=dialog.querySelector('.place-extract');
  const it=onlineStop(dialog.dataset.id);
  if(!slot || !it) return;
  const controller=new AbortController();
  const timer=setTimeout(function(){controller.abort();},6000);
  dialog.addEventListener('close',function(){controller.abort();},{once:true});
  slot.textContent='正在查询百科…';
  try{
    const q=new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',prop:'extracts',
      exintro:'1',explaintext:'1',exchars:'240',exlimit:'5',variant:'zh-cn',
      titles:[it.name,'上海'+it.name,'上海市'+it.name,it.name+' (上海)',it.name+'（上海）'].join('|')});
    const response=await fetch('https://zh.wikipedia.org/w/api.php?'+q,{signal:controller.signal,referrerPolicy:'no-referrer',credentials:'omit'});
    if(!response.ok) throw new Error('offline');
    const result=await response.json();
    const match=wikiMatch(result.query.pages,it.name);
    if(!match){slot.textContent='未匹配到明确的上海条目，请在地图核对地点。';return;}
    slot.innerHTML='<p></p><a target="_blank" rel="noopener noreferrer" href="https://zh.wikipedia.org/?curid='+match.pageid+'">中文维基百科贡献者 · 原文 ↗</a> · <a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>';
    slot.querySelector('p').textContent=match.extract;
  }catch(e){
    slot.innerHTML='暂时无法访问百科。 <button type="button" data-place-read>重试</button>';
  }finally{clearTimeout(timer);}
}
function showPlace(id){
  if(!onlineStop(id)) return;
  const dialog=document.createElement('dialog');
  dialog.className='place-sheet';
  dialog.dataset.id=id;
  dialog.setAttribute('aria-labelledby','place-title');
  dialog.innerHTML=placeContent(id);
  dialog.addEventListener('close',function(){ dialog.remove(); },{once:true});
  dialog.addEventListener('click',function(e){
    if(e.target.closest('[data-place-read]')) loadPlaceRead(dialog);
    if(e.target.closest('[data-place-close],a[href^="#"]')) dialog.close();
  });
  app.appendChild(dialog);
  dialog.showModal();
  loadNotice(dialog);
}

function webBoxHead(title, sub, q){
  return '<div class="web-h"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span>' +
    '<button class="x" type="button" aria-label="收起联网结果">×</button></div>';
}

function renderWebResults(q, items, box){
  window.__webFeats = items;
  if(!items.length){
    box.innerHTML = webBoxHead('联网也没搜到「' + q + '」', '换个说法试试', q) +
      '<p class="web-note">没有匹配到上海的地点。也可以直接在地图上找：' +
      '<a href="' + amapSearchURI(q) + '" target="_blank" rel="noopener">高德搜索「' + esc(q) + '」</a></p>';
    box.querySelector('.x').onclick = function(){ box.hidden = true; };
    return;
  }
  const favs = webFavs();
  let html = webBoxHead('联网搜到 ' + items.length + ' 个「' + q + '」', '百度地图提供地点 · 高德地图查位置');
  html += '<ul class="web-list">';
  items.slice(0, 10).forEach(function(it, i){
    const isFav = favs.some(function(x){ return x.name === it.name; });
    html += '<li class="web-item"><div>' +
      '<h4>' + esc(it.name) + '<i class="wtyp">' + esc(it.type) + '</i></h4>' +
      '<p class="meta">' + esc(it.addr || '百度地图未给出更细地址') + '</p></div>' +
      '<div class="acts">' +
        placeButton(it) + '<a href="' + mapUrlFor(it) + '" target="_blank" rel="noopener">地图打开</a>' +
        '<button type="button" data-wfav="' + i + '">' + (isFav ? '已收藏' : '收藏') + '</button>' +
      onlineControls(it) + '</div></li>';
  });
  html += '</ul><p class="web-note">选好日期后点击「加入行程」，可在「我的清单」调整顺序。只想先存起来，可以点「收藏」。</p>';
  box.innerHTML = html;
  box.querySelector('.x').onclick = function(){ box.hidden = true; };
}

let WEB_REQ = 0;
async function webSearch(q){
  const box = document.getElementById('webBox');
  if(!box || !q) return;
  const my = ++WEB_REQ;
  box.dataset.query=q;
  box.hidden = false;
  box.innerHTML = webBoxHead('联网搜索「' + q + '」', '正在查百度地图…', q);
  box.querySelector('.x').onclick = function(){ box.hidden = true; };
  box.scrollIntoView({behavior:'smooth', block:'center'});
  try{
    const d = await jsonp('https://map.baidu.com/su?wd=' + encodeURIComponent(q) + '&cid=289&type=0');
    if(my !== WEB_REQ) return;
    const seen = {};
    const items = (d.s || []).map(parseSu).filter(function(x){
      if(!x || !/上海/.test(x.addr) || seen[x.name]) return false;
      seen[x.name] = 1;
      return true;
    });
    renderWebResults(q, items, box);
  }catch(e){
    if(my !== WEB_REQ) return;
    box.innerHTML = webBoxHead('联网搜索「' + q + '」', '这次没连上', q) +
      '<p class="web-note">接口超时或被挡了。可以直接在地图上搜：' +
      '<a href="' + amapSearchURI(q) + '" target="_blank" rel="noopener">高德搜索「' + esc(q) + '」</a></p>';
    box.querySelector('.x').onclick = function(){ box.hidden = true; };
  }
}

function toggleWebFav(it){
  const list = webFavs();
  const i = list.findIndex(function(x){ return x.name === it.name; });
  if(i > -1){ list.splice(i, 1); saveWebFavs(list); return false; }
  list.push({name:it.name, type:it.type, addr:it.addr, lng:it.lng, lat:it.lat});
  saveWebFavs(list);
  return true;
}

function webFavBlock(){
  const list = webFavs();
  if(!list.length) return '';
  return '<section class="block webfav"><h2>库外收藏 · ' + list.length + ' 处</h2>' +
    '<p class="food-legend">可把收藏加入指定日期。删除这里的收藏不会移除已安排的行程。</p>' +
    '<ul class="web-list">' + list.map(function(x, i){
      return '<li class="web-item"><div>' +
        '<h4>' + esc(x.name) + '<i class="wtyp">' + esc(x.type || '地点') + '</i></h4>' +
        '<p class="meta">' + esc(x.addr || '') + '</p></div>' +
        '<div class="acts">' + placeButton(x) + '<a href="' + mapUrlFor(x) + '" target="_blank" rel="noopener">地图打开</a>' +
        onlineControls(x) + '<button type="button" data-wdel="' + i + '">删掉</button></div></li>';
    }).join('') + '</ul></section>';
}

const TAG_SYN = {
  free:'免费 不要钱 免票', ticket:'门票 买票 收费 多少钱', student:'学生 半价 学生票',
  short:'半天 两小时 短', suburb:'郊区 远 通勤', night:'夜景 晚上 夜拍 亮灯',
  sunset:'日落 黄昏 蓝调 晚霞', portrait:'人像 拍照 写真', arch:'建筑 楼 天际线',
  rain:'雨天 下雨 雨备 阴天', kid:'亲子 带娃 小孩 儿童', niche:'小众 冷门 人少 清净'
};
const SEARCH_INDEX = (function(){
  const idx = [];
  SPOTS.forEach(function(s){
    const m = META[s.id] || {};
    idx.push({k:'spot', id:s.id, f:'', label:s.name,
      sub:[s.no, m.type, s.area].filter(Boolean).join(' · '),
      hay:[s.name, s.en, s.area, s.tagline, s.intro, (s.keys||[]).join(' '),
        (s.facts||[]).map(function(f){ return f[0] + ' ' + f[1]; }).join(' '),
        (s.tips||[]).join(' '), s.walk||'',
        (s.tags||[]).map(function(t){ return TAG_SYN[t] || t; }).join(' ')].join(' ').toLowerCase()});
    (s.shoot||[]).forEach(function(x, k){
      idx.push({k:'shot', id:s.id, f:'shot' + k, label:x[0],
        sub:s.name + ' · 第 ' + (k + 1) + ' 个机位',
        hay:[x[0], x[1]||'', x[3]||'', x[4]||'', SHOTAVOID[s.id + '-' + k]||''].join(' ').toLowerCase()});
    });
    (s.food||[]).forEach(function(x, k){
      idx.push({k:'food', id:s.id, f:'food' + k, label:x[0],
        sub:s.name + ' · 吃的',
        hay:[x[0], x[1]||'', FOODIS[s.id + '-f' + (x[3]??(k + 1))]||''].join(' ').toLowerCase()});
    });
    (s.stay||[]).forEach(function(x, k){
      idx.push({k:'stay', id:s.id, f:'stay' + k, label:x[0],
        sub:s.name + ' · 住 · ' + (x[1]||''),
        hay:[x[0], x[1]||'', x[2]||'', (x[4]||[]).join(' ')].join(' ').toLowerCase()});
    });
  });
  // 项目自主设计的分类索引。CMS 合并完成后，五类记录分别索引，保留原有景点关联与活动 ID。
  const today=evToday();
  EVENTS.filter(e=>e.to>=today).forEach(e=>idx.push({k:'event',id:e.id,label:e.t,sub:e.v+' · '+evRange(e),
    hay:[e.t,e.v,e.area,e.why,e.price,e.tags,e.time,e.from,e.to].join(' ').toLowerCase()}));
  return idx;
})();

function searchAll(q){
  const keys = String(q||'').trim().toLowerCase().split(/[\s,，、]+/).filter(Boolean);
  if(!keys.length) return [];
  const order = {spot:0, shot:1, food:2, stay:3,event:4};
  const SYN = [
    ['学生票','学生半价'], ['学生','学生半价'], ['门票价格','门票'], ['票价','门票'],
    ['几点关门','开放'], ['关门','开放'], ['闭馆日','闭馆'], ['开放时间','开放'],
    ['下雨','雨天'], ['雨备','雨天'], ['拍照','机位'], ['怎么拍','机位'], ['网红','机位'],
    ['住哪','住'], ['住哪儿','住'], ['吃啥','吃'], ['好吃的','吃'], ['餐厅','吃'],
    ['怎么去','交通'], ['怎么走','交通'], ['停车','交通'], ['地铁站','地铁'],
    ['预约','预约'], ['要预约吗','预约'], ['亲子','亲子'], ['带孩子','亲子']
  ];
  const variants = function(k){
    const out = [k];
    SYN.forEach(function(p){
      if(k.indexOf(p[0]) > -1) out.push(k.split(p[0]).join(p[1]));
    });
    const a = k.replace(/^(地铁|轨交|公交|坐|乘|去)/, '');
    if(a !== k) out.push(a);
    const b = a.replace(/(站|附近|怎么走|在哪|好玩吗|吗|呢)$/, '');
    if(b && b !== a) out.push(b);
    return out;
  };
  const hayHit = function(it, v){
    if(!v) return false;
    const flat = it.hay.replace(/\s+/g, '');
    return it.hay.indexOf(v) > -1 || flat.indexOf(v.replace(/\s+/g, '')) > -1;
  };
  const hits = [];
  SEARCH_INDEX.forEach(function(it){
    let total = 0;
    for(let i = 0; i < keys.length; i++){
      const k = keys[i], vs = variants(k);
      let m = 0;
      vs.forEach(function(v){ if(hayHit(it, v) && v.length > m) m = v.length; });
      if(!m){
        const v = vs[vs.length - 1];
        for(let L = v.length - 1; L >= 2; L--){
          if(hayHit(it, v.slice(0, L))){ m = L; break; }
        }
      }
      if(!m) return;
      total += m;
    }
    const lb = it.label.toLowerCase();
    let rank = 2;
    if(lb === keys[0]) rank = 0;
    else if(lb.indexOf(keys[0]) === 0) rank = 1;
    else if(lb.indexOf(keys[0]) > -1) rank = 1.5;
    hits.push({it:it, rank:rank, len:total});
  });
  hits.sort(function(a, b){
    if(a.rank !== b.rank) return a.rank - b.rank;
    if(b.len !== a.len) return b.len - a.len;
    return order[a.it.k] - order[b.it.k];
  });
  return hits.map(function(o){ return o.it; });
}

function focusEl(f){
  if(!f) return;
  const el = document.getElementById(f);
  if(!el) return;
  const fold=el.closest('details'); if(fold) fold.open=true;
  el.scrollIntoView({behavior:'smooth', block:'center'});
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}

function openResult(it){
  if(!it) return;
  const box = document.getElementById('sug');
  if(box) box.hidden = true;
  if(it.k==='event'){state.ev='all';location.hash='#/events?item='+encodeURIComponent(it.id);return;}
  window.__focusId = it.f || '';
  const want = '#/spot/' + it.id + (it.f ? '?f=' + it.f : '');
  if(location.hash === want){ focusEl(it.f); }
  else location.hash = want;
}

let SUG_AT = -1;
function renderSug(input, box){
  const q = input.value.trim();
  const res = searchAll(q);
  if(!q){
    box.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); box.innerHTML = ''; box.__items = []; SUG_AT = -1;
    return;
  }
  const byKind = {spot:[], shot:[], food:[], stay:[],event:[]};
  res.forEach(function(r){ byKind[r.k].push(r); });
  const shown = [].concat(
    byKind.spot.slice(0, 4), byKind.event.slice(0, 3), byKind.shot.slice(0, 4),
    byKind.food.slice(0, 3), byKind.stay.slice(0, 3)
  ).slice(0, 17);
  let html = '', lastK = '';
  shown.forEach(function(it, i){
    if(it.k !== lastK){ html += '<div class="sg-head">' + SEARCH_GROUP[it.k] + '</div>'; lastK = it.k; }
    html += '<button type="button" class="sg-item" id="sg-option-' + i + '" role="option" aria-selected="false" data-i="' + i + '">' +
      '<span class="sg-l"><b>' + esc(it.label) + '</b><i class="sg-t">' + SEARCH_GROUP[it.k] + '</i></span>' +
      '<span class="sg-s">' + esc(it.sub) + '</span></button>';
  });
  if(res.length > shown.length){
    html += '<div class="sg-more">还有 ' + (res.length - shown.length) + ' 条相关，回车打开第一条</div>';
  }
  html += '<button type="button" class="sg-item sg-web" data-web="1">' +
    '<span class="sg-l"><b>' + (res.length ? '还想去别的地方？联网搜「' + esc(q) + '」' : '站内没收录，联网搜「' + esc(q) + '」') +
    '</b><i class="sg-t">联网</i></span>' +
    '<span class="sg-s">百度地图实时检索 · 一键看位置</span></button>';
  box.innerHTML = html;
  box.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  input.removeAttribute('aria-activedescendant');
  box.__items = shown;
  SUG_AT = -1;
  Array.prototype.forEach.call(box.querySelectorAll('.sg-item[data-i]'), function(b){
    b.addEventListener('mousedown', function(e){
      e.preventDefault();
      openResult(shown[+b.dataset.i]);
    });
  });
  const wb = box.querySelector('[data-web]');
  if(wb) wb.addEventListener('mousedown', function(e){
    e.preventDefault();
    box.hidden = true;
    webSearch(q);
  });
}

function bindSearch(input){
  const box = document.getElementById('sug');
  if(!input || !box) return;
  // 输入法组词期间不重绘，回车、失焦或页面切换不再弹出过期建议。
  let timer;
  input.maxLength=100;
  function queue(e){
    clearTimeout(timer); SUG_AT=-1; box.hidden=true;input.setAttribute('aria-expanded','false');
    if(e.isComposing)return;
    const value=input.value;
    timer=setTimeout(()=>{
      if(!input.isConnected||input.value!==value)return;
      state.q=value; updateGrid();
      if(document.activeElement===input)renderSug(input,box);
    },220);
  }
  input.addEventListener('compositionstart',()=>clearTimeout(timer));
  input.addEventListener('compositionend',queue);
  input.addEventListener('input',queue);
  input.addEventListener('keydown', function(e){
    if(e.isComposing)return;
    if(['Enter','Escape'].includes(e.key)){clearTimeout(timer);state.q=input.value;updateGrid();}
    const items = box.hidden ? [] : box.querySelectorAll('.sg-item');
    if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){
      if(!items.length) return;
      e.preventDefault();
      SUG_AT += (e.key === 'ArrowDown' ? 1 : -1);
      if(SUG_AT < 0) SUG_AT = items.length - 1;
      if(SUG_AT >= items.length) SUG_AT = 0;
      Array.prototype.forEach.call(items, function(b, k){
        const active = k === SUG_AT;
        b.classList.toggle('on', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      const activeItem = items[SUG_AT];
      if(activeItem.id) input.setAttribute('aria-activedescendant', activeItem.id);
      else input.removeAttribute('aria-activedescendant');
      activeItem.scrollIntoView({block:'nearest'});
    } else if(e.key === 'Enter'){
      e.preventDefault();
      const activeItem = (!box.hidden && SUG_AT >= 0) ? items[SUG_AT] : null;
      if(activeItem && activeItem.hasAttribute('data-web')){
        box.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
        webSearch(input.value.trim());
      } else {
        const pick = activeItem ? box.__items[+activeItem.dataset.i] : searchAll(input.value)[0];
        if(pick) openResult(pick);
        else if(input.value.trim()){
          box.hidden = true;
          input.setAttribute('aria-expanded', 'false');
          input.removeAttribute('aria-activedescendant');
          webSearch(input.value.trim());
        }
      }
    } else if(e.key === 'Escape'){
      box.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      input.blur();
    }
  });
  input.addEventListener('blur', function(){
    setTimeout(function(){ box.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }, 140);
  });
}

function hitText(s, q){
  const keys = String(q||'').trim().toLowerCase().split(/[\s,，、]+/).filter(Boolean);
  if(!keys.length) return '';
  const nm = [s.name, s.tagline, (s.keys||[]).join(' '), (s.area||'')].join(' ').toLowerCase();
  if(keys.every(function(k){ return nm.indexOf(k) > -1; })) return '';
  const out = [];
  (s.shoot||[]).forEach(function(x){
    const hay = [x[0], x[1]||'', x[3]||''].join(' ').toLowerCase();
    if(keys.some(function(k){ return hay.indexOf(k) > -1; })) out.push('机位「' + x[0] + '」');
  });
  (s.food||[]).forEach(function(x){
    const hay = [x[0], x[1]||''].join(' ').toLowerCase();
    if(keys.some(function(k){ return hay.indexOf(k) > -1; })) out.push('吃「' + x[0] + '」');
  });
  (s.stay||[]).forEach(function(x){
    const hay = [x[0], x[1]||'', x[2]||''].join(' ').toLowerCase();
    if(keys.some(function(k){ return hay.indexOf(k) > -1; })) out.push('住「' + x[0] + '」');
  });
  return out.slice(0, 2).join(' · ');
}

function spotHay(s){
  return [
    s.name, s.area, s.tagline, s.intro, s.keys.join(' '),
    s.shoot.map(function(x){ return x[0] + ' ' + x[1] + ' ' + x[2]; }).join(' '),
    s.food.map(function(f){ return f[0] + ' ' + f[1]; }).join(' '),
    s.stay.map(function(x){ return x[0] + ' ' + x[1] + ' ' + x[2]; }).join(' ')
  ].join(' ').toLowerCase();
}
function matchSpot(s, q){
  if(!q) return true;
  const hay = spotHay(s);
  return q.trim().split(/[\s,，、]+/).filter(Boolean)
          .every(k => hay.indexOf(k.toLowerCase()) > -1);
}

function tagCount(t){
  const others = state.tags.filter(function(x){ return x !== t[0]; });
  return SPOTS.filter(function(s){
    return hitTag(s, t[0]) && others.every(function(o){ return hitTag(s, o); });
  }).length;
}
function tagHTML(t){
  const on = state.tags.indexOf(t[0]) > -1 ? ' on' : '';
  const n = tagCount(t);
  return '<button class="tag' + on + (n ? '' : ' zero') + '" data-tag="' + t[0] + '">' +
    t[1] + '<i>' + n + '</i></button>';
}
function refreshTags(){
  const box = document.getElementById('tags');
  if(!box) return;
  Array.prototype.forEach.call(box.querySelectorAll('.tag'), function(b){
    const t = TAGS.find(function(x){ return x[0] === b.dataset.tag; });
    if(!t) return;
    const n = tagCount(t);
    b.classList.toggle('on', state.tags.indexOf(t[0]) > -1);
    b.classList.toggle('zero', !n);
    const i = b.querySelector('i');
    if(i) i.textContent = n;
  });
}

function updateGrid(){
  const online=document.getElementById('webBox');
  if(online && online.dataset.query!==state.q.trim()){
    WEB_REQ++;
    online.hidden=true;
  }
  const grid = document.getElementById('grid');
  const count = document.getElementById('count');
  if(!grid) return;
  let list = SPOTS.filter(s => matchSpot(s, state.q) && passTags(s));
  const rateOf = function(id){ const r = rateMap()[id]; return r ? r.score : 0; };
  if(state.sort === 'hrs') list = list.slice().sort(function(a,b){ return META[a.id].hrs - META[b.id].hrs; });
  else if(state.sort === 'price') list = list.slice().sort(function(a,b){ return META[a.id].price - META[b.id].price; });
  else if(state.sort === 'rate') list = list.slice().sort(function(a,b){ return rateOf(b.id) - rateOf(a.id); });

  const stEl = document.getElementById('seasonTip');
  if(stEl) stEl.innerHTML = seasonTipHTML();

  const stat = document.getElementById('ratedStat');
  if(stat){
    const scored = SPOTS.filter(function(sp){ return rateMap()[sp.id]; });
    if(scored.length){
      const avg = scored.reduce(function(a,sp){ return a + rateMap()[sp.id].score; }, 0) / scored.length;
      stat.textContent = '已评 ' + scored.length + ' 处 · 平均 ' + (Math.round(avg * 10) / 10) + ' 分';
    } else {
      stat.textContent = '还没打分——进任意一处详情页可以评';
    }
  }
  const reset=document.getElementById('resetFilters');
  if(reset)reset.hidden=!(state.q || state.tags.length || state.sort!=='def');
  const qq = state.q.trim();
  const matches=qq?searchAll(qq):[];
  const eventHits=matches.filter(i=>i.k==='event');
  if(!list.length&&eventHits.length){count.textContent=eventHits.length+' 项相关活动';grid.innerHTML='';}
  else if(!list.length){
    count.textContent = '没有匹配';
    grid.innerHTML = '<div class="empty"><strong>' + (qq ? '没有找到「' + esc(qq) + '」' : '这个组合下没有地方') + '</strong>' +
      '<span>' + (qq ? '换个词试试：外滩 / 乍浦路桥 / 小笼 / 夜景 / 免费 / 老场坊 —— 或者点搜索框下方的「联网搜」' : '去掉一两个筛选标签，或者换个地名试试') + '</span></div>';
  } else {
    const tagTxt = state.tags.length ? state.tags.map(function(t){ return TAG_NAME[t] || t; }).join(' + ') + ' · ' : '';
    const rel = matches.length-eventHits.length;
    count.textContent = tagTxt + (qq ? '「' + esc(qq) + '」· ' : '') + list.length + ' 处' +
      (rel > list.length ? ' · 另有 ' + (rel - list.length) + ' 条机位/吃的/住的' : '');
    grid.innerHTML = list.map(cardHTML).join('');
  }
  if(eventHits.length)grid.insertAdjacentHTML('afterbegin','<div class="event-hits">'+eventHits.map(i=>'<a href="#/events?item='+encodeURIComponent(i.id)+'">'+esc(i.label)+' · '+esc(i.sub)+' →</a>').join('')+'</div>');
  Array.prototype.forEach.call(grid.querySelectorAll('.card'), function(el){
    el.addEventListener('click', function(e){
      if(e.target.closest('.fav,a')) return;
      location.hash = '#/spot/' + el.dataset.id;
    });
  });
  Array.prototype.forEach.call(grid.querySelectorAll('.fav'), function(el){
    el.addEventListener('click', function(e){
      e.stopPropagation();
      const on = toggleFav(el.dataset.fav);
      const selected = on.includes(el.dataset.fav);
      el.classList.toggle('on',selected);
      el.setAttribute('aria-pressed',String(selected));
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('.chip'), function(c){
    c.classList.toggle('on', c.dataset.name === state.q);
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-sort]'), function(b){
    b.onclick = function(){
      state.sort = b.getAttribute('data-sort');
      document.querySelectorAll('[data-sort]').forEach(x=>x.classList.toggle('on',x===b));
      updateGrid();
    };
    b.setAttribute('aria-pressed',String(b.dataset.sort===state.sort));
  });
  refreshTags();
  Array.prototype.forEach.call(document.querySelectorAll('.tag'), function(c){
    c.classList.toggle('on', state.tags.indexOf(c.dataset.tag) > -1);
    c.setAttribute('aria-pressed',String(c.classList.contains('on')));
  });
}

function dumpData(){
  return {
    v: 1,
    fav: favList(),
    rate: rateMap(),
    ratefood: fMap(),
    plan: planState()
  };
}
function readFavorites(d){
  const offline=d?.version===1 && !('v' in d);
  const ids=offline?d.favorites:d?.fav;
  if((!offline&&d?.v!==1)||!Array.isArray(ids)||new Set(ids).size!==ids.length||
    !ids.every(id=>typeof id==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,650}$/.test(id)))throw Error('format');
  const known=ids.filter(id=>SPOTS.some(s=>s.id===id));
  if(ids.length&&!known.length)throw Error('unknown');
  if(offline&&(!Array.isArray(d.route)||!d.route.every(id=>ids.includes(id))||new Set(d.route).size!==d.route.length))throw Error('route');
  return known;
}
function bindDataTools(){
  const exp = document.getElementById('expData');
  if(exp) exp.addEventListener('click', function(){
    // 部分内嵌浏览器无法下载 Blob。保留本次导出的快照，可手动复制，绝不发送到服务器。
    const data=JSON.stringify(dumpData(),null,2);
    document.getElementById('backup-help')?.remove();
    const help=document.createElement('details');
    help.id='backup-help';
    help.innerHTML='<summary>没收到下载文件？复制本次 JSON 备份</summary><p>备份可能含私人备注，请妥善保管。复制后保存为 .json 文件。</p><textarea readonly rows="5" aria-label="备份内容"></textarea><button type="button">复制备份</button> <span role="status"></span>';
    const area=help.querySelector('textarea');
    area.value=data;
    help.querySelector('button').onclick=async()=>{
      const msg=help.querySelector('[role=status]');
      try{await navigator.clipboard.writeText(data);msg.textContent='已复制';}
      catch{area.focus();area.select();msg.textContent='请长按选中文字或按 Ctrl/Cmd+C 复制。';}
    };
    exp.parentElement.append(help);
    try{
      const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=url;link.download='shanghai-spots-data.json';
      document.body.append(link);
      try{link.click()}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
    }catch{help.open=true}
  });
  const imp = document.getElementById('impData');
  if(imp) imp.addEventListener('change', function(){
    const f = imp.files && imp.files[0];
    if(!f) return;
    imp.value='';
    if(f.size>1024*1024||!f.size)return alert('请选择非空且不超过 1 MB 的 JSON 文件。');
    const rd = new FileReader();
    rd.onerror=()=>alert('读取失败，请重新选择文件。');
    rd.onload = function(){
      try{
        const d = JSON.parse(rd.result);
        // 只允许合并收藏，不把文件中的评论、行程配置或账号权限写入数据库。
        const incoming=readFavorites(d);
        const before=favList(), ids=[...new Set(before.concat(incoming))];
        if(ids.length===before.length)return alert('没有可新增的站内收藏。');
        if(!confirm('将新增 '+(ids.length-before.length)+' 个收藏，保留现有行程和评价。继续吗？'))return;
        Community.storage.setItem(FAV_KEY,JSON.stringify(ids));
        syncPlanCount();renderHome();
        alert('已合并站内景点收藏。');
      }catch(e){ alert('导入失败，请检查 JSON 格式、版本、景点编号或存储空间。'); }
    };
    rd.readAsText(f);
  });
}

function seasonTipHTML(){
  const t = state.tags || [];
  const tip = monthTip();
  const has = function(k){ return t.indexOf(k) > -1; };
  if(has('rain')){
    return '<p class="season-tip">雨天优先看室内的：上海博物馆东馆、上海天文馆、辰山温室；静安寺殿内能避雨，院落露天。今天日落 ' + tip.sunset + '，雨天蓝调会提前十几分钟结束。</p>';
  }
  if(has('night') || has('sunset')){
    return '<p class="season-tip">' + tip.m + ' 月上海日落约 <b>' + tip.sunset + '</b>，蓝调窗口 <b>' + tip.blue + '</b>——亮灯后这 20–30 分钟天空还有蓝，是拍夜景最稳的时段，再晚天就死黑了。</p>';
  }
  return '';
}


/* ===== 演出与展览：演出 / 展览 / 城市活动 ===== */

function evToday(){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
function upcomingCount(){return EVENTS.filter(e=>e.to>=evToday()).length;}
function evDow(iso){
  const p = iso.split('-');
  const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  return ['周日','周一','周二','周三','周四','周五','周六'][d.getDay()];
}
function evShort(iso){ return Number(iso.slice(5, 7)) + '/' + Number(iso.slice(8, 10)); }
function evStatus(e, today){
  if(e.to < today) return { s:'off', txt:'已结束' };
  if(e.from > today){
    const p = e.from.split('-'), q = today.split('-');
    const a = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    const b = new Date(Number(q[0]), Number(q[1]) - 1, Number(q[2]));
    const n = Math.round((a - b) / 86400000);
    return { s:'soon', txt:(n === 1 ? '明天' : n + ' 天后') + '开始' };
  }
  const weekly = /^每(周[一二三四五六日])/.exec(e.time || '');
  if(weekly && weekly[1] !== evDow(today)) return {s:'weekly',txt:'每'+weekly[1]};
  if(e.closed && evDow(today) === e.closed) return { s:'closed', txt:'今天闭馆' };
  return { s:'on', txt:'在档期内' };
}
function evRange(e){
  if(e.from === e.to) return evShort(e.from) + ' ' + evDow(e.from);
  return evShort(e.from) + ' – ' + evShort(e.to);
}
function evItemHtml(e, today){
  const status=evStatus(e,today);
  const tags=[...new Set(e.tags||[])].filter(t=>!e.price.includes(t));
  if(status.s==='closed'||status.s==='soon') tags.unshift(status.txt);
  const price=e.price.length>12 ? (/¥[0-9]+/.test(e.price) ? e.price.match(/¥[0-9]+/)[0]+' 起' : '查看票价') : e.price;
  return `<details class="agenda-row" id="agenda-${esc(e.id)}">
    <summary>
      <span class="agenda-date">${evRange(e)}<small>${esc(e.time||'')}</small></span>
      <span class="agenda-main"><strong>${esc(e.t)}</strong>
        <span class="agenda-place">${esc(e.area.split(' · ')[0])} · ${esc(e.v)}</span>
        ${tags.map(t=>'<span class="agenda-tag">'+esc(t)+'</span>').join('')}
      </span>
      <span class="agenda-price${price.startsWith('免费')?' gratis':''}">${esc(price)}</span>
    </summary>
    <div class="agenda-info"><p>${esc(e.why)}</p>
      <p>${esc(e.area)}${e.closed?' · '+esc(e.closed)+'闭馆':''}${price!==e.price?' · '+esc(e.price):''}</p>
      <small>${e.src[1]?`<a href="${esc(e.src[1])}" target="_blank" rel="noopener">${esc(e.src[0])} ↗</a> · `:''}资料日期 ${e.checked}</small>
    </div></details>`;
}
const EV_FILTERS = [['all','全部'],['on','今日活动'],['show','演出'],['expo','展览'],['city','城市活动'],['free','免费'],['kid','亲子']];
function evFiltered(){
  const f = state.ev || 'all';
  const today = evToday();
  return EVENTS.filter(function(e){
    if(e.to < today) return false;
    if(f === 'all') return true;
    if(f === 'on'){ const st = evStatus(e, today); return st.s === 'on'; }
    if(f === 'free') return e.price.startsWith('免费');
    if(f === 'kid') return (e.tags || []).indexOf('亲子') > -1;
    return e.kind === f;
  });
}
function renderEvents(){
  document.body.classList.remove('is-detail');
  const today = evToday();
  const all = evFiltered();
  const shows = all.filter(function(e){ return e.kind !== 'expo'; })
    .sort(function(a, b){ return a.from < b.from ? -1 : a.from > b.from ? 1 : 0; });
  const expos = all.filter(function(e){ return e.kind === 'expo'; })
    .sort(function(a, b){ return a.to < b.to ? -1 : a.to > b.to ? 1 : 0; });
  const onToday = EVENTS.filter(function(e){ return evStatus(e, today).s === 'on'; }).length;

  const chips = EV_FILTERS.map(function(f){
    return '<button type="button" class="fchip' + ((state.ev || 'all') === f[0] ? ' on' : '') + '" aria-pressed="'+((state.ev || 'all')===f[0])+'" data-ev="' + f[0] + '">' + f[1] + '</button>';
  }).join('');
  const grp = function(title, note, list){
    if(!list.length) return '';
    return '<section class="ev-grp"><h2>' + title + '<span>' + note + '</span></h2>' +
      list.map(function(e){ return evItemHtml(e, today); }).join('') + '</section>';
  };
  app.innerHTML =
    '<div class="ev-wrap">' +
      '<div class="ev-head">' +
        '<p class="eyebrow">Shanghai Calendar</p>' +
        '<h1>演出与展览</h1>' +
        '<p class="sub">'+today+' '+evDow(today)+' · 今日 '+onToday+' 项 · 点开查看详情</p>' +
        (!all.length ? '<p role="status">暂无匹配活动，可到下方平台查询。</p>' : '') +
        '<div class="ev-filters">' + chips + '</div>' +
      '</div>' +
      grp('演出与活动', shows.length + ' 项', shows) +
      grp('展览', expos.length + ' 项 · 按闭幕日期排', expos) +
      '<div class="ev-links"><h2>联网查今天的场次</h2><div class="row">' +
        '<a href="https://search.damai.cn/search.htm?keyword=%E4%B8%8A%E6%B5%B7" target="_blank" rel="noopener">大麦 · 上海演出</a>' +
        '<a href="https://www.maoyan.com/" target="_blank" rel="noopener">猫眼 · 演出票</a>' +
        '<a href="https://whlyj.sh.gov.cn/" target="_blank" rel="noopener">上海市文旅局</a>' +
        '<a href="https://www.shanghai.gov.cn/" target="_blank" rel="noopener">上海市政府 · 活动发布</a>' +
        '<a href="https://www.timeoutshanghai.com/" target="_blank" rel="noopener">Time Out Shanghai</a>' +
      '</div>' +
      '<p class="ev-note">票价和预约要求以主办方公告为准。</p></div>' +
    '</div>';

  Array.prototype.forEach.call(app.querySelectorAll('[data-ev]'), function(b){
    b.addEventListener('click', function(){
      state.ev = b.getAttribute('data-ev');
      renderEvents();
      app.querySelector('[aria-pressed=true][data-ev]').focus({preventScroll:true});
    });
  });
}
function evStrip(){
  const n=upcomingCount();
  return n ? '<a class="calendar-link" href="#/events"><svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h3m3 0h2"/></svg><strong>演出与展览</strong><small>'+n+' 项</small><span>查看日历 →</span></a>' : '';
}
const ZONES = [
  ['px', '浦西市区', '人民广场、外滩、南京路、静安寺都在 2 号线一条线上，一天两到三个比较舒服。'],
  ['pd', '浦东 · 陆家嘴', '陆家嘴和东馆隔一条江，2 号线两站。登塔和逛馆都费时间，别和远郊排一天。'],
  ['cs', '浦东 · 川沙', '迪士尼一个点就是一整天，市区过去 11 号线约 50 分钟，来回两小时。'],
  ['lg', '浦东 · 临港', '天文馆在 16 号线尽头，单程一个半小时。来一趟就按一整天算，别硬塞。'],
  ['sj', '松江 · 青浦', '都在外环以外，彼此车程 20–30 分钟。一天最多塞两个，早出门。'],
  ['nq', '浦东 · 新场', '16 号线沿线的古镇带，离市区约 70 分钟，反倒离临港很近。'],
  ['bs', '宝山 · 吴淞口', '长江与黄浦江交汇的江岸，从市区过去 45–60 分钟，适合和炮台湾、长滩排半天。'],
  ['qb', '闵行 · 七宝', '七宝老街是离市区最近的水乡老街，9 号线直达；单点两小时够，别和松江、青浦排一天。'],
  ['fx', '奉贤 · 南桥', '8 号线沈杜公路换奉浦快线过去 60–90 分钟；目前只有民防遗址公园一处，和市区别的点不好同日排。'],
  ['cm', '崇明 · 长兴', '长江隧桥进岛单程 1.5–2 小时，岛上景点彼此 30–50 分钟，一天最多三个点。'],
  ['gq', '浦东 · 高桥', '外环隧道外的长江口一角，从陆家嘴过去 40 分钟，和吴淞口炮台湾只隔一条江。'],
];

/* 片区之间的移动估算：分钟 / 地铁票 / 说明。基于平峰地铁，早晚高峰要加 10–20 分钟 */
const TRAVEL_RAW = {
  'px|px': [20, 4, '地铁 2–3 站'],
  'px|pd': [42, 4, '2 号线过江'],
  'px|cs': [55, 6, '2 号线转 11 号线'],
  'px|lg': [95, 12, '2 号线转 16 号线'],
  'px|sj': [80, 7, '9 号线 + 换乘'],
  'pd|pd': [26, 4, '2 号线沿线'],
  'pd|cs': [40, 5, '2 号线转 11 号线'],
  'pd|lg': [80, 10, '2 号线转 16 号线'],
  'pd|sj': [95, 8, '2 号线转 9 号线'],
  'cs|cs': [15, 3, '打车或接驳'],
  'cs|lg': [75, 10, '11 号线转 16 号线'],
  'cs|sj': [85, 8, '打车约 60 分钟'],
  'lg|lg': [12, 3, '打车'],
  'lg|sj': [120, 14, '16 号线转 9 号线'],
  'sj|sj': [38, 5, '打车或 9 号线'],
  'nq|nq': [25, 3, '公交或打车'],
  'nq|px': [70, 6, '16 号线转 2 号线'],
  'nq|pd': [65, 6, '16 号线转 2 号线'],
  'nq|cs': [60, 6, '16 号线转 11 号线'],
  'nq|lg': [40, 4, '16 号线两站'],
  'nq|sj': [95, 10, '16 号线转 9 号线'],
  'qb|qb': [15, 3, '步行或打车'],
  'qb|px': [28, 4, '9 号线到徐家汇'],
  'qb|pd': [50, 5, '9 号线转 2 号线'],
  'qb|cs': [65, 7, '9 号线转 11 号线'],
  'qb|lg': [95, 11, '9 号线转 16 号线'],
  'qb|sj': [45, 5, '9 号线直达'],
  'qb|nq': [75, 7, '9 号线转 16 号线'],
  'bs|bs': [20, 3, '沿江步行或打车'],
  'bs|px': [55, 6, '3 号线宝杨路转公交'],
  'bs|pd': [70, 7, '3 号线转 2 号线'],
  'bs|sj': [110, 9, '3 号线转 9 号线'],
  'bs|cs': [95, 10, '3 号线转 11 号线'],
  'bs|lg': [130, 13, '3 号线转 16 号线'],
  'bs|nq': [120, 12, '3 号线转 16 号线'],
  'bs|qb': [90, 8, '3 号线转 9 号线'],
  'bs|fx': [110, 9, '3 号线转 8 号线'],
  'bs|cm': [85, 8, '长江隧桥接外环'],
  'bs|gq': [40, 5, '过黄浦江即到吴淞口'],
  'fx|fx': [20, 5, '奉贤区内打车'],
  'fx|px': [80, 6, '8 号线转奉浦快线'],
  'fx|pd': [95, 7, '8 号线转 2 号线'],
  'fx|sj': [55, 6, 'S2 转 9 号线'],
  'fx|cs': [95, 9, '8 号线转 11 号线'],
  'fx|lg': [70, 7, 'S2 转 16 号线'],
  'fx|nq': [45, 5, 'S2 转 16 号线'],
  'fx|qb': [60, 6, '8 号线转 9 号线'],
  'fx|cm': [160, 15, '经市区转申崇专线'],
  'cm|cm': [30, 5, '岛内自驾或公交'],
  'cm|px': [115, 12, '申崇专线'],
  'cm|pd': [125, 12, '申崇专线转 2 号线'],
  'cm|sj': [145, 14, '申崇专线转 9 号线'],
  'cm|cs': [125, 12, '申崇专线转 11 号线'],
  'cm|lg': [155, 15, '申崇专线转 16 号线'],
  'cm|nq': [125, 12, '申崇专线转 16 号线'],
  'cm|qb': [135, 13, '申崇专线转 9 号线'],
  'gq|gq': [15, 3, '园区内步行'],
  'gq|px': [60, 7, '6 号线转 2 号线'],
  'gq|pd': [42, 5, '6 号线'],
  'gq|cs': [60, 6, '6 号线转 11 号线'],
  'gq|lg': [115, 11, '6 号线转 16 号线'],
  'gq|sj': [105, 10, '6 号线转 9 号线'],
  'gq|nq': [95, 9, '6 号线转 16 号线'],
  'gq|qb': [85, 8, '6 号线转 9 号线'],
  'gq|fx': [105, 9, '6 号线转 8 号线']
};
const TRAVEL = {};
Object.keys(TRAVEL_RAW).forEach(function(k){
  TRAVEL[k] = TRAVEL_RAW[k];
  const p = k.split('|');
  TRAVEL[p[1] + '|' + p[0]] = TRAVEL_RAW[k];
});
/* 显示的分钟用区间，累加用基准值：真实路况有波动，给区间比给定值诚实 */
function mrange(n){ return n + '–' + (n + 8); }

function travelLeg(a, b){
  if(onlineStop(a) || onlineStop(b)) return [30,0,'预留时间，车费待查'];
  const x = META[a], y = META[b];
  if(!x || !y) return [30, 4, ''];
  const k = x.zk + '|' + y.zk;
  return TRAVEL[k] || [45, 6, '换乘'];
}
function zoneName(zk){
  for(let i = 0; i < ZONES.length; i++) if(ZONES[i][0] === zk) return ZONES[i][1];
  return zk;
}

const PLAN_KEY = 'shspots.plan';
/* 餐饮按“每人每天”的经验餐标，不含大餐；住宿按晚数 */
const MEAL = { low: 80, mid: 150, high: 260 };
/* 上海各月日落与蓝调窗口（月中经验值，误差 ±10 分钟） */
const SUNSET = {
  1:['17:10','17:35'], 2:['17:40','18:05'], 3:['18:05','18:30'], 4:['18:30','18:55'],
  5:['18:50','19:15'], 6:['19:05','19:30'], 7:['19:00','19:25'], 8:['18:35','19:00'],
  9:['18:05','18:30'], 10:['17:30','17:55'], 11:['16:55','17:20'], 12:['16:50','17:15']
};
function toMin(t){ const p = t.split(':'); return Number(p[0]) * 60 + Number(p[1]); }
function fmtMin(m){
  m = ((Math.round(m) % 1440) + 1440) % 1440;
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}
function monthTip(){
  const m = new Date().getMonth() + 1;
  const v = SUNSET[m] || SUNSET[1];
  const ls = (typeof liveSunset === 'function') ? liveSunset() : null;
  const s0 = ls || v[0];
  const sm = toMin(s0);
  return {
    m: m, sunset: s0, blue: s0 + '–' + (ls ? fmtMin(sm + 25) : v[1]),
    light: fmtMin(sm + 28), night: fmtMin(sm + 50),
    isWinter: (m <= 2 || m >= 11), live: !!ls
  };
}
function timeFmt(str){
  if(!str) return '';
  const t = monthTip();
  const base = { sunset: toMin(t.sunset), light: toMin(t.light), night: toMin(t.night) };
  return str.replace(/\{(sunset|light|night|blue)([+-]\d+)?\}/g, function(_, k, off){
    if(k === 'blue') return t.blue;
    return fmtMin(base[k] + (off ? parseInt(off, 10) : 0));
  });
}
function winterTip(){
  const t = monthTip();
  if(!t.isWinter) return '';
  return '<p class="winter-tip"><b>冬天的两处光线是错开的</b>：' + t.m + ' 月蓝调在 ' + t.blue + ' 就结束，楼体全亮约 ' + t.light +
    '，两者只重叠几分钟——所以冬天拍不到「楼亮 + 天蓝」同框：要么 17:00 前后拍蓝调（楼还偏暗），要么等亮灯（天已黑）。想两者兼得选 3–4 月和 9–10 月，那时蓝调 18:30 前后，灯已经开了。</p>';
}
function alertHTML(s){
  if(!s.alert) return '';
  const a = s.alert;
  const rows = [];
  if(a.book) rows.push(['需预约', a.book]);
  if(a.closed) rows.push(['闭馆 / 时限', a.closed]);
  if(a.crowd) rows.push(['拥挤', a.crowd]);
  if(a.rain) rows.push(['雨天', a.rain]);
  return '<div class="spot-alert">' + rows.map(function(r){
    return '<div><b>' + r[0] + '</b><span>' + r[1] + '</span></div>';
  }).join('') + '</div>';
}
const MEAL_LABEL = { low: '经济', mid: '中等', high: '宽松' };
const TRIP_INTERESTS = [['classic','经典景点'],['history','历史文化'],['architecture','建筑与摄影'],['food','美食与咖啡'],['nature','自然与公园'],['niche','小众探索']];
// Primary themes take precedence over incidental mentions in descriptions.
const PRIMARY_THEMES = {
  classic: ['bund','yuyuan','wukang','museum','lujiazui','dongfangmingzhu','nanjinglu','disney','shanghaizhongxin'],
  nature: ['chenshan','binjiang','chongming','baoshanbinjiang','xuhuibinjiang','yangpubinjiang','hanghaigongyuan','lvdao','dongwuyuan','zuibaichi'],
  food: ['yuyuan','nanjinglu','tianzifang','sinan','xintiandi','shiyigongyuan','qibao','wukang','xinchang','zhujiajiao'],
  history: ['museum','guangfulin','yuyuan','sihang','jingansi','zhujiajiao','xinchang','zuibaichi','sinan','xintiandi','minfang'],
  architecture: ['bund','wukang','laochangfang','huazheng','xujiahui','sinan','lujiazui','shanghaizhongxin','zhongshand1','dongfangmingzhu'],
  niche: ['m50','lvdao','feiyueli','minfang','shiyigongyuan','yangpubinjiang','jiujianglu','huazheng','laochangfang']
};
function interestScore(id, prefs){
  const sp = SPOTS.find(function(x){ return x.id === id; }), m = META[id] || {};
  if(!sp || !prefs || !prefs.interests || !prefs.interests.length) return 0;
  const blob = [sp.name, sp.area, sp.keys || [], sp.tagline, sp.intro, m.type, (sp.food || []).map(function(x){ return x[0] + ' ' + x[1]; })].join(' ').toLowerCase();
  const patterns = {classic:/外滩|豫园|东方明珠|迪士尼|博物馆|天际线|地标|经典|热门|城隍庙/,history:/历史|老建筑|古建筑|遗址|博物馆|纪念馆|古镇|老街|园林|古寺|石库门|名人/,architecture:/建筑|摄影|机位|天际线|桥|立面|街区|弄堂|洋房|工业遗产|城市景观/,food:/美食|咖啡|餐饮|小吃|糕团|菜馆|餐厅|茶馆|甜品|咖啡馆/,nature:/自然|公园|湿地|森林|湖|海岸|江岸|滨江|花园|绿地|岛|滩涂|植物园/,niche:/小众|冷门|人少|创意园|工业|旧厂房|支路|社区|市集|独立|隐藏/};
  return prefs.interests.reduce(function(score,key){ return patterns[key] && patterns[key].test(blob) ? score+1 : score; },0);
}

function planState(){
  let st = null;
  try{ st = JSON.parse(Community.storage.getItem(PLAN_KEY)); }catch(e){}
  if(!st || !Array.isArray(st.alloc)||!st.alloc.every(d=>Array.isArray(d)&&d.every(x=>typeof x==="string"))||!Number.isInteger(st.days)||st.days<0||st.days>5) st = { days: 0, alloc: [] };
  return st;
}
function savePlan(st){ try{ Community.storage.setItem(PLAN_KEY, JSON.stringify(st)); }catch(e){} }

/* Small sightseeing clusters refine the broader transit zones. */
const WALK_GROUPS = [
  ['外滩与老城厢','bund','yuyuan','nanjinglu','zhongshand1','jiujianglu'],
  ['北外滩与杨浦','hanghaigongyuan','laochangfang','yangpubinjiang'],
  ['苏州河沿岸','sihang','ziranbowuguan','m50'],
  ['衡复与徐家汇','wukang','xujiahui','xuhuibinjiang'],
  ['思南路与新天地','sinan','tianzifang','xintiandi'],
  ['长宁与静安','huazheng','feiyueli','jingansi'],
  ['虹桥与长宁西部','shiyigongyuan','dongwuyuan','lvdao'],
  ['陆家嘴','lujiazui','dongfangmingzhu','shanghaizhongxin'],
  ['世纪大道','museum','kejiguan'],
  ['松江','guangfulin','chenshan','taishixiaozhen','zuibaichi']
];
function neighborhood(id){
  if(onlineStop(id)) return districtOf(id) || "联网地点";
  const group = WALK_GROUPS.find(function(row){ return row.indexOf(id) > 0; });
  return group ? group[0] : spotName(id);
}
function mapSearchName(id){
  const names = {museum:'上海博物馆东馆',shanghaizhongxin:'上海中心大厦',huazheng:'华东政法大学长宁校区',xujiahui:'徐家汇天主堂',xintiandi:'上海新天地',xuhuibinjiang:'徐汇滨江',disney:'上海迪士尼乐园'};
  return names[id] || spotName(id);
}
function dayMapLinks(items){
  if(!items.length) return '';
  const areas = Array.from(new Set(items.map(neighborhood)));
  return '<div class="day-map"><strong>' + areas.map(esc).join(' · ') + '</strong>' +
    '<div class="map-stops">' + items.map(function(id,i){
      const name = mapSearchName(id);
      return '<a target="_blank" rel="noopener noreferrer" href="' + esc(amapSearchURI(name)) + '">' +
        (i+1) + '　' + esc(name) + ' ↗</a>';
    }).join('') + '</div><small>点选站点，在高德地图搜索位置。请核对具体入口。</small></div>';
}

function optimizeDayOrder(items){
  const ids = items.slice();
  if(ids.length < 3) return ids;
  const originalIndex = {};
  ids.forEach(function(id, i){ originalIndex[id] = i; });
  function routeCost(route){
    let total = 0;
    for(let i = 1; i < route.length; i++) total += travelLeg(route[i - 1], route[i])[0];
    return total;
  }
  let best = ids.slice();
  let bestCost = routeCost(best);
  ids.forEach(function(start){
    const left = ids.filter(function(id){ return id !== start; });
    const route = [start];
    while(left.length){
      const last = route[route.length - 1];
      left.sort(function(a, b){
        return travelLeg(last, a)[0] - travelLeg(last, b)[0] ||
          originalIndex[a] - originalIndex[b];
      });
      route.push(left.shift());
    }
    const cost = routeCost(route);
    if(cost < bestCost){ best = route; bestCost = cost; }
  });
  let improved = true, rounds = 0;
  while(improved && rounds < 12){
    improved = false;
    rounds++;
    for(let i = 0; i < best.length - 1; i++){
      for(let k = i + 1; k < best.length; k++){
        const candidate = best.slice();
        const segment = candidate.slice(i, k + 1).reverse();
        for(let j = 0; j < segment.length; j++) candidate[i + j] = segment[j];
        const cost = routeCost(candidate);
        if(cost < bestCost){
          best = candidate;
          bestCost = cost;
          improved = true;
        }
      }
    }
  }
  return best;
}

function autoAlloc(ids, days, prefs){
  prefs = prefs || {};
  const paceHours = { relaxed: 5.5, balanced: 7, packed: 8.5 };
  const companionFactor = (prefs.companion === 'family' || prefs.companion === 'senior') ? 0.9 : 1;
  const dailyTarget = (paceHours[prefs.pace] || paceHours.balanced) * companionFactor;
  const byZone = {};
  ids.forEach(function(id){
    const m = META[id];
    if(!m) return;
    (byZone[m.zk] = byZone[m.zk] || []).push(id);
  });
  const bins = [];
  for(let i = 0; i < days; i++) bins.push({ items: [], hrs: 0 });
  ZONES.map(function(z){ return z[0]; }).forEach(function(z){
    (byZone[z] || []).slice().sort(function(x, y){ return neighborhood(x).localeCompare(neighborhood(y),'zh') || interestScore(y, prefs) - interestScore(x, prefs) || META[y].hrs - META[x].hrs; }).forEach(function(id){
      const h = META[id].hrs;
      let close = null, same = null, best = null;
      bins.forEach(function(b){
        if(b.hrs + h > dailyTarget) return;
        /* 只和“路上 45 分钟以内”的已排项同组，远郊不硬塞 */
        const near = b.items.every(function(x){ return travelLeg(x, id)[0] <= 45; });
        if(near && b.items.some(function(x){ return neighborhood(x) === neighborhood(id); })) close = b;
        if(near && b.items.some(function(x){ return META[x].zk === z; })){
          if(!same || b.hrs < same.hrs) same = b;
        }
        if(near && (!best || b.hrs < best.hrs)) best = b;
      });
      let empty = null;
      bins.forEach(function(b){ if(!b.items.length && (!empty || b.hrs < empty.hrs)) empty = b; });
      let t = close || empty || same || best;
      /* 偏好时长是目标而非硬限制：景点无法拆分时仍留在用户选定的天数内。 */
      if(!t){ t = bins.reduce(function(a, b){ return !a || b.hrs < a.hrs ? b : a; }, null); }
      t.items.push(id);
      t.hrs += h;
    });
  });
  const scheduled=bins.map(function(b){ return b.items; });
  ids.filter(onlineStop).forEach(function(id){
    scheduled[suggestDay(scheduled,id)].push(id);
  });
  const filled = bins.filter(function(b){ return b.items.length; });
  while(filled.length < days) filled.push({ items: [], hrs: 0 });
  return filled.map(function(b, i){
    return optimizeDayOrder(b.items.slice().sort(function(x, y){
      return interestScore(y, prefs) - interestScore(x, prefs) || SPOTS.findIndex(function(s){ return s.id === x; }) - SPOTS.findIndex(function(s){ return s.id === y; });
    }));
  });
}

function reconcilePlan(){
  const st = planState();
  const ids = favList().filter(id=>META[id]||onlineStop(id));
  if(!ids.length) return st;
  if(!st.days || st.days < 1){
    const t = ids.reduce(function(x, id){ return x + (META[id] ? META[id].hrs : 2); }, 0);
    st.days = Math.max(1, Math.min(5, Math.ceil(t / 7)));
    st.prefs = st.prefs || { pace: 'balanced' };
    st.alloc = autoAlloc(ids, st.days, st.prefs);
    if(st.alloc.length > st.days && st.alloc.length <= 5){ st.days = st.alloc.length; }
    savePlan(st);
    return st;
  }
  const seen = {};
  let alloc = (st.alloc || []).map(function(d){
    return d.filter(function(id){
      if(ids.indexOf(id) < 0 || seen[id]) return false;
      seen[id] = 1; return true;
    });
  });
  while(alloc.length < st.days) alloc.push([]);
  alloc = alloc.slice(0, st.days);
  ids.forEach(function(id){
    if(seen[id]) return;
    let bi = 0;
    alloc.forEach(function(d, i){ if(d.length < alloc[bi].length) bi = i; });
    alloc[bi].push(id);
  });
  st.alloc = alloc;
  savePlan(st);
  return st;
}

function dayStats(items){
  let hrs = 0, price = 0, move = 0, fee = 0;
  const legs = [];
  items.forEach(function(id){
    const m = META[id];
    if(!m){ if(onlineStop(id)) hrs+=spotHrs(id); return; }
    hrs += m.hrs; price += m.price;
  });
  for(let i = 1; i < items.length; i++){
    const a = items[i - 1], b = items[i];
    const lg = travelLeg(a, b);
    move += lg[0]; fee += lg[1];
    legs.push({ from: a, to: b, mins: lg[0], fee: lg[1], note: lg[2] });
  }
  return { hrs: hrs, price: price, move: move, fee: fee, legs: legs };
}

function spotName(id){ const s = onlineStop(id) || SPOTS.find(function(x){ return x.id === id; }); return s ? s.name : id; }
function spotHrs(id){ const m = META[id]; return m ? m.hrs : 2; }
function spotPrice(id){ const m = META[id]; return m ? m.price : 0; }

function planShareHash(st){
  const n = st.alloc.reduce(function(a, d){ return a + d.length; }, 0);
  const rm = rateMap();
  const rated = [];
  return '#/plan?d=' + st.days + '&a=' + st.alloc.map(function(d){
    return encodeURIComponent(d.join(','));
  }).join('%7C') + '&t=' + encodeURIComponent('上海 ' + st.days + ' 天 · ' + n + ' 处') +
    (rated.length ? '&r=' + encodeURIComponent(rated.join(',')).replace(/%2C/g, ',') : '');
}

function parseSharePlan(){
  const h = location.hash;
  const i = h.indexOf('?');
  if(i < 0) return null;
  const p = {};
  h.slice(i + 1).split('&').forEach(function(kv){
    const k = kv.split('=');
    try{ p[k[0]] = decodeURIComponent(k[1] || ''); }catch(e){ return null; }
  });
  if(!p.a) return null;
  const alloc = p.a.split('%7C').join('|').split('|').map(function(d){
    return d ? d.split(',').filter(function(id){
      return onlineStop(id) || SPOTS.some(function(s){ return s.id === id; });
    }) : [];
  });
  const days = Math.max(1, Math.min(5, parseInt(p.d || alloc.length, 10) || alloc.length));
  const ids = [];
  alloc.forEach(function(d){ d.forEach(function(id){ if(ids.indexOf(id) < 0) ids.push(id); }); });
  if(!ids.length) return null;
  const rates = {};
  if(p.r){
    p.r.split(',').forEach(function(kv){
      const q = kv.split(':');
      if(q.length === 2 && SPOTS.some(function(sp){ return sp.id === q[0]; })){
        const sc = parseInt(q[1], 10);
        if(sc >= 1 && sc <= 5) rates[q[0]] = sc;
      }
    });
  }
  return { days: days, alloc: alloc, ids: ids, title: p.t || '', rates: rates };
}

function applyShared(sh, keepOld){
  if(keepOld){
    try{
      Community.storage.setItem('shspots.planPrev', Community.storage.getItem(PLAN_KEY) || '');
      Community.storage.setItem('shspots.favPrev', Community.storage.getItem(FAV_KEY) || '');
    }catch(e){}
  }
  try{ Community.storage.setItem(FAV_KEY, JSON.stringify(sh.ids)); }catch(e){}
  if(sh.rates && Object.keys(sh.rates).length){
    try{
      const rm = rateMap();
      Object.keys(sh.rates).forEach(function(k){
        if(!rm[k]) rm[k] = { score: sh.rates[k], text: '（随分享链接带过来）', ts: Date.now() };
      });
      Community.storage.setItem(RATE_KEY, JSON.stringify(rm));
    }catch(e){}
  }
  savePlan({ days: sh.days, alloc: sh.alloc, notes: [] });
  window.__shared = null;
  syncPlanCount();
}

function knownCost(ids,value){
  if(!ids.some(onlineStop)) return '¥'+value;
  return value ? '¥'+value+' 起（部分待查）' : '待查';
}
function planBudget(st){
  const ids = [];
  st.alloc.forEach(function(d){ d.forEach(function(id){ ids.push(id); }); });
  const ticket = ids.reduce(function(a, id){ return a + spotPrice(id); }, 0);
  const fee = st.alloc.reduce(function(a, d){ return a + dayStats(d).fee; }, 0);
  const rate = MEAL[st.meal] || MEAL.low;
  const days = st.days || st.alloc.length || 1;
  const meal = days * rate;
  const nights = Math.max(0, days - 1);
  let hotel = null;
  if(st.hotel){
    const all = stayList();
    hotel = all.find(function(h){ return h.key === st.hotel; }) || null;
  }
  const stay = hotel ? nights * hotel.price : 0;
  return {
    ticket: ticket, fee: fee, hard: ticket + fee,
    rate: rate, mealDays: days, meal: meal,
    nights: nights, hotel: hotel, stay: stay,
    total: ticket + fee + meal + stay
  };
}

function planText(st){
  const lines = [];
  const ids = [];
  st.alloc.forEach(function(d){ d.forEach(function(id){ ids.push(id); }); });
  const hrs = ids.reduce(function(a, id){ return a + spotHrs(id); }, 0);
  const price = ids.reduce(function(a, id){ return a + spotPrice(id); }, 0);
  const fee = st.alloc.reduce(function(a, d){ return a + dayStats(d).fee; }, 0);
  lines.push('上海 ' + st.days + ' 天 · ' + ids.length + ' 处');
  st.alloc.forEach(function(d, i){
    if(!d.length){ lines.push('Day ' + (i + 1) + '｜（空）'); return; }
    const t = dayStats(d);
    lines.push('Day ' + (i + 1) + '｜' + d.map(function(id){
      return spotName(id) + ' ' + spotHrs(id) + 'h';
    }).join(' → ') + '（约 ' + t.hrs + ' 小时 · 门票 ' + knownCost(d,t.price) + ' · 路上 ' + mrange(t.move) + ' 分钟）');
  });
  if(st.notes){
    st.alloc.forEach(function(_, i){
      if(st.notes[i] && st.notes[i].trim()) lines.push('　Day ' + (i + 1) + ' 备注：' + st.notes[i].trim());
    });
  }
  if(ids.some(onlineStop)) lines.push(ONLINE_NOTE);
  lines.push('合计：' + ids.length + ' 处，约 ' + hrs + ' 小时，学生票 ' + knownCost(ids,price) + '，地铁约 ' + knownCost(ids,fee));
  return lines.join('\n');
}

function budgetBlock(st){
  const b = planBudget(st);
  const stops=st.alloc.flat();
  const hotels = stayList();
  const opts = ['<option value="">不住店（住家里 / 当天往返）</option>'].concat(hotels.map(function(h){
    return '<option value="' + h.key + '"' + (st.hotel === h.key ? ' selected' : '') + '>' +
      h.name + '　' + h.priceStr + '　（' + h.sno + ' ' + h.sname + '）</option>';
  })).join('');
  return '<div class="budget">' +
    '<div class="bg-h"><h2>预算</h2>' +
      '<div class="meal-sw">' +
        ['low','mid','high'].map(function(k){
          return '<button type="button" data-meal="' + k + '" class="' + (st.meal === k || (!st.meal && k === 'low') ? 'on' : '') + '">' + MEAL_LABEL[k] + ' ¥' + MEAL[k] + '/天</button>';
        }).join('') +
      '</div>' +
    '</div>' +
    '<ul class="bg-list">' +
      '<li><span>门票</span><b>' + knownCost(stops,b.ticket) + '</b></li>' +
      '<li><span>市内交通</span><b>' + knownCost(stops,b.fee) + '</b></li>' +
      '<li><span>餐饮</span><b>¥' + b.meal + '</b><em>' + b.mealDays + ' 天 × ¥' + b.rate + '</em></li>' +
      '<li><span>住宿</span><b>' + (b.hotel ? '¥' + b.stay : '—') + '</b><em>' + (b.hotel ? b.nights + ' 晚 × ¥' + b.hotel.price : '未选') + '</em></li>' +
    '</ul>' +
    '<div class="bg-line"><span>门票 + 市内交通</span><b>' + knownCost(stops,b.hard) + '</b></div>' +
    '<div class="bg-total"><span>全程人均估算</span><b>' + knownCost(stops,b.total) + '</b></div>' +
    '<label class="bg-hotel"><span>住哪儿</span><select id="hotelSel">' + opts + '</select></label>' +
    '<p class="bg-note">餐饮和住宿是经验值，不是报价：餐标按一天三顿的普通吃法，住宿按所选那家的起步价乘晚数。门票用的是学生价或最低档。</p>' +
  '</div>';
}


/* ===== 攻略路线：按收藏自动生成一份能拎着走的走法 ===== */
function gdFoodPer(id){
  const v = FOODIS[id + '-f0'] || '';
  const m = v.match(/人均 ¥(\d+)/);
  return m ? '¥' + m[1] : '';
}
function gdShotTime(x){
  if(!x) return '';
  if(typeof x === 'string') return timeFmt(x);
  return timeFmt(x[2] || '');
}
function gdPickShots(id, arr, dep){
  const s = SPOTS.find(function(x){ return x.id === id; });
  if(!s || !s.shoot || !s.shoot.length) return [];
  const mt = monthTip();
  const setM = toMin(mt.sunset);
  const blueEnd = toMin((mt.blue.split('–')[1] || mt.blue));
  const lightM = toMin(mt.light);
  const night = dep > lightM;
  const golden = !night && dep > setM - 50 && arr < blueEnd + 40;
  const scored = s.shoot.map(function(x, k){
    const blob = gdShotTime(x) + ' ' + x[0] + ' ' + (x[1] || '');
    let sc = 0;
    const ts = gdShotTime(x);
    if(night && /入夜|夜景|夜拍|亮灯|蓝调/.test(blob)) sc += 3;
    if(golden && /日落|蓝调|黄昏|晚霞/.test(blob)) sc += 3;
    if(!night && /入夜|亮灯|夜景|夜拍/.test(ts)) sc -= 2;
    if(!golden && /日落|日落后|蓝调|黄昏|晚霞/.test(ts)) sc -= 1;
    if(!night && !golden && /上午|白天|开门|人少|顺光|正午|早|全天/.test(ts)) sc += 2;
    if(/上午/.test(ts) && arr > 13 * 60 && !/全天/.test(ts)) sc -= 1;
    return { x:x, k:k, sc:sc };
  });
  scored.sort(function(a, b){ return b.sc - a.sc || a.k - b.k; });
  const want = (dep - arr) >= 180 ? 3 : 2;
  return scored.slice(0, Math.min(want, scored.length)).map(function(o){
    let d = String(o.x[1] || '').split(/[。；]/)[0];
    if(d.length > 44) d = d.slice(0, 44) + '…';
    return { no:o.k + 1, name:o.x[0], time:gdShotTime(o.x), desc:d,
      avoid:(typeof SHOTAVOID !== 'undefined' ? (SHOTAVOID[id + '-' + o.k] || '') : '') };
  });
}
function gdStayFor(zk, lastId){
  const list = stayList();
  const same = list.filter(function(h){ return h.zk === zk; });
  if(!same.length) return null;
  same.sort(function(a, b){
    const ma = a.sid === lastId ? 0 : travelLeg(lastId, a.sid)[0];
    const mb = b.sid === lastId ? 0 : travelLeg(lastId, b.sid)[0];
    return ma - mb || a.price - b.price;
  });
  return { name:same[0].name, price:same[0].priceStr, sid:same[0].sid };
}
function buildGuide(st){
  const out = [];
  st.alloc.forEach(function(d, di){
    if(!d.length) return;
    let t = 9 * 60, lunchDone = false;
    const rows = [];
    if(d.length === 1 && !onlineStop(d[0])){
      const id = d[0];
      (PLANS[id] || []).forEach(function(r){
        rows.push({ plan:true, t:r[0], h:r[1], d:r[2] });
      });
      const mt = monthTip();
      out.push({ di:di, zone:zoneName(META[id].zk), ids:d, single:true, rows:rows,
        start:9 * 60, end:0, lastId:id, stay:gdStayFor(META[id].zk, id), sun:mt,
        hrs:spotHrs(id), price:spotPrice(id), fee:0 });
      return;
    }
    d.forEach(function(id, i){
      if(i > 0){
        const lg = travelLeg(d[i - 1], id);
        t += lg[0] + 4;
        rows.push({ move:true, mins:lg[0], fee:lg[1], note:lg[2] || '', to:spotName(id) });
      }
      const sp = SPOTS.find(function(x){ return x.id === id; });
      const f = (sp && sp.food || [])[0];
      if(!lunchDone && t >= 11 * 60 && t <= 13 * 60 + 30){
        rows.push({ lunch:true, at:t, name:f ? f[0] : '就近吃', per:gdFoodPer(id), near:spotName(id) });
        lunchDone = true;
        t += 45;
      }
      const arr = t, dwell = Math.round(spotHrs(id) * 60), dep = arr + dwell;
      rows.push({ id:id, name:spotName(id), arr:arr, dep:dep, hrs:spotHrs(id),
        price:spotPrice(id), shots:gdPickShots(id, arr, dep) });
      t = dep;
      if(!lunchDone && t >= 11 * 60 + 30 && t <= 14 * 60){
        rows.push({ lunch:true, at:t, name:f ? f[0] : '就近吃', per:gdFoodPer(id), near:spotName(id) });
        lunchDone = true;
        t += 45;
      }
    });
    out.push({ di:di, zone:onlineStop(d[0]) ? neighborhood(d[0]) : zoneName(META[d[0]].zk), ids:d, single:false, rows:rows,
      start:9 * 60, end:t, lastId:d[d.length - 1], stay:onlineStop(d[d.length-1]) ? null : gdStayFor(META[d[d.length - 1]].zk, d[d.length - 1]),
      sun:monthTip(), hrs:d.reduce(function(a, id){ return a + spotHrs(id); }, 0),
      price:d.reduce(function(a, id){ return a + spotPrice(id); }, 0),
      fee:dayStats(d).fee });
  });
  return out;
}
function gdEnd(st, g){
  const all = [];
  st.alloc.forEach(function(d){ d.forEach(function(id){ all.push(id); }); });
  return {
    ids:all,
    hrs:Math.round(all.reduce(function(a, id){ return a + spotHrs(id); }, 0) * 10) / 10,
    price:all.reduce(function(a, id){ return a + spotPrice(id); }, 0),
    fee:st.alloc.reduce(function(a, d){ return a + dayStats(d).fee; }, 0),
    days:(g || buildGuide(st)).length
  };
}
function guideBlock(st){
  const g = buildGuide(st);
  if(!g.length) return '';
  const e = gdEnd(st, g);
  const mt = monthTip();
  const head = '<section class="guide" id="guide">' +
    '<p class="eyebrow">Route Guide</p>' +
    '<h2>攻略路线</h2>' + (e.ids.some(onlineStop) ? '<p class="online-note">'+ONLINE_NOTE+'</p>' : '') +
    '<p class="gd-sub">照你收藏的 <b>' + e.ids.length + '</b> 处排成 <b>' + e.days + '</b> 天：每段写清几点到、先拍哪两个机位、在哪儿吃饭、晚上住哪。' +
      '时刻按 9:00 出发、平峰交通算，' + mt.m + ' 月的天光按日落 ' + mt.sunset + '、蓝调 ' + mt.blue + ' 走。</p>' +
    '<div class="gd-actions">' +
      '<button class="btn-ghost" id="copyGuide">复制攻略全文</button>' +
      '<button class="btn-ghost" id="printGuide">打印这份攻略</button>' +
    '</div>';

  const body = g.map(function(d){
    const rows = d.rows.map(function(r){
      if(r.move){
        return '<li class="gd-move">↓ 地铁 / 步行 ' + mrange(r.mins) + ' 分钟' + (r.fee ? ' · ¥'+r.fee : '') +
          (r.note ? '（' + r.note + '）' : '') + ' → ' + r.to + '</li>';
      }
      if(r.lunch){
        return '<li class="gd-lunch"><time>' + fmtMin(r.at) + '</time><b>午饭 · ' + r.name + '</b>' +
          (r.near ? '<span>' + r.near + ' 附近</span>' : '') +
          (r.per ? '<span>人均 ' + r.per + ' 起</span>' : '') + '</li>';
      }
      if(r.plan){
        return '<li class="gd-stop gd-plan"><time>' + r.t + '</time><div class="gd-b"><b>' + r.h + '</b><p>' + r.d + '</p></div></li>';
      }
      const shots = r.shots.map(function(x){
        return '<p class="gd-shot"><i>机位 ' + x.no + '</i><em>' + x.name + '</em>' +
          '<span>' + x.desc + (x.time ? ' · ' + x.time : '') + '</span></p>';
      }).join('');
      const avoid = r.shots.length && r.shots[0].avoid ? '<p class="gd-avoid">避坑：' + r.shots[0].avoid + '</p>' : '';
      const allNight = r.shots.length && r.shots.every(function(x){ return /入夜|亮灯|夜景|夜拍|蓝调|日落|黄昏|晚霞/.test(x.time || ''); });
      const nightNote = (allNight && r.arr < toMin(monthTip().light))
        ? '<p class="gd-avoid">这处好机位都在入夜后出片：白天先踩点记站位，蓝调前后回来补一张。</p>' : '';
      return '<li class="gd-stop"><time>' + fmtMin(r.arr) + '–' + fmtMin(r.dep) + '</time>' +
        '<div class="gd-b"><b>' + tripLink(r.id) + '</b>' +
        '<span class="gd-m">' + r.hrs + ' 小时 · ' + (onlineStop(r.id) ? '票价待查' : r.price ? '学生票 ¥' + r.price : '免费') + '</span>' +
        shots + avoid + nightNote + '</div></li>';
    }).join('');

    const head2 = '<div class="gd-dayh"><b>Day ' + (d.di + 1) + '</b><span>' + d.zone + ' · ' + d.ids.length + ' 处 · ' +
      (d.single ? '按它自己的时间轴走' : fmtMin(d.start) + '–' + fmtMin(d.end) + ' · 约 ' + d.hrs + ' 小时') +
      ' · 门票 ' + knownCost(d.ids,d.price) + (d.fee ? ' · 地铁 ¥' + d.fee : '') + '</span></div>';

    const sun = d.sun
      ? '<p class="gd-sun">' + d.sun.m + ' 月天光：日落 ' + d.sun.sunset + ' · 蓝调 ' + d.sun.blue + ' · 亮灯约 ' + d.sun.light +
        (d.single ? '　这一处只有一站，下面就是它自己的时间轴。' : (d.di === 0 ? '　想拍夜景就把这天的顺序往后挪，或者晚上回来补一张。' : '')) + '</p>'
      : '';

    const endBits = [];
    if(!d.single){
      endBits.push('Day ' + (d.di + 1) + ' 收在 <b>' + spotName(d.lastId) + '</b>（' + fmtMin(d.end) + '）');
    }
    if(!d.single && d.end >= 17 * 60){
      const sp0 = SPOTS.find(function(x){ return x.id === d.lastId; });
      const f0 = (sp0 && sp0.food || [])[0];
      if(f0) endBits.push('晚饭就在「' + spotName(d.lastId) + '」附近吃 <b>' + f0[0] + '</b>');
    }
    if(!d.single && d.end < 17 * 60 && (SHOT_TAGS[d.lastId] || []).indexOf('night') > -1){
      endBits.push('想拍夜景可以在 <b>' + d.sun.blue + '</b> 蓝调时回「' + spotName(d.lastId) + '」补一张');
    }
    if(d.stay){
      endBits.push('就近住 <b>' + d.stay.name + '</b> ' + d.stay.price + '（<a href="#/stay">住宿库</a>里可换）');
    }
    const end = endBits.length ? '<p class="gd-end">' + endBits.join(' · ') + '</p>' : '';

    return '<div class="gd-day">' + head2 + sun + '<ol class="gd-rows">' + rows + '</ol>' + end + '</div>';
  }).join('');

  return head + body +
    '<p class="gd-end">全部 ' + e.ids.length + ' 处 · 约 ' + e.hrs + ' 小时 · 门票 ' + knownCost(e.ids,e.price) + ' · 地铁 ' + knownCost(e.ids,e.fee) +
    '。时刻是平峰估算，早晚高峰各加 10–20 分钟；闭馆日、预约和票价出发前再核一遍官方公告。</p>' +
    '</section>';
}
function guideText(st){
  const g = buildGuide(st);
  if(!g.length) return '';
  const e = gdEnd(st, g);
  const L = [];
  L.push('上海 ' + e.days + ' 天 · ' + e.ids.length + ' 处 · 攻略路线');
  if(e.ids.some(onlineStop)) L.push(ONLINE_NOTE);
  L.push('合计约 ' + e.hrs + ' 小时 · 门票 ' + knownCost(e.ids,e.price) + ' · 地铁 ' + knownCost(e.ids,e.fee));
  L.push('');
  g.forEach(function(d){
    L.push('Day ' + (d.di + 1) + '｜' + d.zone + ' · ' + d.ids.length + ' 处' +
      (d.single ? '' : ' · ' + fmtMin(d.start) + '–' + fmtMin(d.end)));
    L.push('　天光：日落 ' + d.sun.sunset + ' · 蓝调 ' + d.sun.blue + ' · 亮灯 ' + d.sun.light);
    d.rows.forEach(function(r){
      if(r.move){
        L.push('　　↓ ' + mrange(r.mins) + ' 分钟' + (r.fee ? ' ¥'+r.fee : '') + (r.note ? '（' + r.note + '）' : '') + ' → ' + r.to);
        return;
      }
      if(r.lunch){ L.push('　' + fmtMin(r.at) + ' 午饭 · ' + r.name + (r.near ? '（' + r.near + ' 附近' : '（') + (r.per ? '人均 ' + r.per + ' 起）' : '）')); return; }
      if(r.plan){ L.push('　' + r.t + ' ' + r.h + '：' + r.d); return; }
      L.push('　' + fmtMin(r.arr) + '–' + fmtMin(r.dep) + ' ' + r.name + '（' + r.hrs + 'h · ' + (onlineStop(r.id) ? '票价待查' : r.price ? '¥' + r.price : '免费') + '）');
      r.shots.forEach(function(x){
        L.push('　　机位' + String(x.no).padStart(2, '0') + '｜' + x.name + '：' + x.desc + (x.time ? ' · ' + x.time : ''));
      });
      if(r.shots.length && r.shots[0].avoid) L.push('　　避坑：' + r.shots[0].avoid);
      if(r.shots.length && r.shots.every(function(x){ return /入夜|亮灯|夜景|夜拍|蓝调|日落|黄昏|晚霞/.test(x.time || ''); }) &&
         r.arr < toMin(monthTip().light)) L.push('　　（这处好机位都在入夜后，白天先踩点记站位，蓝调前后回来补）');
    });
    if(d.stay) L.push('　住：' + d.stay.name + ' ' + d.stay.price);
    L.push('');
  });
  return L.join('\n');
}

function buildStarterPlan(prefs){
  const days = Math.max(1, Math.min(5, Number(prefs.days) || 3));
  const paceHours = { relaxed: 5.5, balanced: 7, packed: 8.5 };
  const companionFactor = (prefs.companion === 'family' || prefs.companion === 'senior') ? 0.9 : 1;
  const dailyTarget = (paceHours[prefs.pace] || 7) * companionFactor;
  const budgetCap = { low: 180, mid: 360, high: 700 }[prefs.meal] || 360;
  const ranked = SPOTS.map(function(sp, index){
    const m = META[sp.id] || {};
    const interest = interestScore(sp.id, prefs);
    const fee = Number(m.price) || 0;
    const budgetPenalty = fee > budgetCap ? 1 : 0;
    return { id: sp.id, index: index, hrs: Number(m.hrs) || 2, fee: fee,
      score: interest * 10 - budgetPenalty * 3 - fee / Math.max(1, budgetCap) };
  }).sort(function(a,b){ return b.score - a.score || a.index - b.index; });
  // Compare complete days, so a leftover hour never pulls in a distant stop.
  const groups = new Map(), picked = [], itinerary = [];
  ranked.forEach(function(x){
    if(x.hrs > dailyTarget || x.fee > budgetCap) return;
    const area = neighborhood(x.id);
    if(!groups.has(area)) groups.set(area, []);
    groups.get(area).push(x);
  });
  const interests = prefs.interests || [];
  function relevance(x){
    const matches = interests.filter(function(key){ return PRIMARY_THEMES[key] && PRIMARY_THEMES[key].includes(x.id); });
    return x.score * 0.45 + 18*matches.length / Math.max(1,interests.length) +
      (matches.includes('classic') && interests.length > 1 ? 7 : 0);
  }
  groups.forEach(function(list){ list.sort(function(a,b){ return relevance(b)-relevance(a); }); });
  const visited = new Set();
  while(itinerary.length < days){
    let best = null;
    groups.forEach(function(list, area){
      const stops = [];
      let hours = 0, fees = 0, score = 0;
      list.forEach(function(x){
        if(picked.includes(x.id) || stops.length >= 4 || hours+x.hrs > dailyTarget || fees+x.fee > budgetCap) return;
        if(interests.length === 1 && stops.length && relevance(x) < 18) return;
        if((x.id === 'bund' && picked.concat(stops).includes('zhongshand1')) ||
           (x.id === 'zhongshand1' && picked.concat(stops).includes('bund'))) return;
        stops.push(x.id);
        hours += x.hrs; fees += x.fee; score += relevance(x);
      });
      if(!stops.length) return;
      const shortVisit = hours < dailyTarget*0.55 ? 8 : 0;
      const value = score/stops.length - shortVisit + 5*hours/dailyTarget + (stops.length>1 ? 4 : 0) - (visited.has(area) ? 15 : 0);
      if(!best || value > best.value) best = {area:area, stops:stops, value:value};
    });
    if(!best) break;
    visited.add(best.area);
    picked.push.apply(picked,best.stops);
    itinerary.push(optimizeDayOrder(best.stops));
  }
  while(itinerary.length < days) itinerary.push([]);
  const st = planState();
  st.days = days;
  st.prefs = { pace: prefs.pace, interests: prefs.interests, companion: prefs.companion };
  st.meal = prefs.meal;
  st.alloc = itinerary;
  savePlan(st);
  try{ Community.storage.setItem(FAV_KEY, JSON.stringify(picked)); }catch(e){}
  syncPlanCount();
  return picked.length;
}

function bindShared(){
  Array.prototype.forEach.call(app.querySelectorAll('[data-share]'), function(b){
    b.addEventListener('click', function(){
      const act = b.getAttribute('data-share');
      if(act === 'skip'){ window.__shared = null; window.__shareChecked = 1; renderPlan(); return; }
      applyShared(window.__shared, act === 'keep');
      renderPlan();
    });
  });
}
function renderPlan(){
  document.body.classList.remove('is-detail');

  /* 拿到分享链接里的行程：本机是空的就直接用，本机已有数据先问一句 */
  const inc = parseSharePlan();
  if(inc && !window.__shareChecked){
    window.__shareChecked = 1;
    if(!favList().length && !Community.member()){ applyShared(inc, false); }
    else { window.__shared = inc; }
  }
  const shared = window.__shared;

  const st = reconcilePlan();
  const ids = favList().filter(id=>META[id]||onlineStop(id));

  const banner = shared ? (
    '<div class="share-banner">' +
      '<p>这是' + (shared.title ? '<b>「' + esc(shared.title) + '」</b> ' : '') + '分享来的一份行程（' + shared.days + ' 天 · ' + shared.ids.length + ' 处）。你本机已经有自己的清单，所以先没动它。</p>' +
      '<div class="sb-btns">' +
        '<button type="button" data-share="use">用这份覆盖我的</button>' +
        '<button type="button" data-share="keep">另存为新行程（保留旧的）</button>' +
        '<button type="button" data-share="skip">看我的</button>' +
      '</div>' +
    '</div>'
  ) : '';

  if(!ids.length){
    app.innerHTML = banner +
      '<section class="plan-head">' +
        '<p class="eyebrow">Start Planning / Shanghai</p>' +
        '<h1>从零开始，规划一趟上海</h1>' +
        '<p class="plan-intro">还没有收藏和路线。可以先收藏喜欢的景点，也可以直接按偏好生成行程。</p>' +
        '<div class="starter-form">' +
          '<div class="starter-row"><label for="starterDays">旅行天数</label><select id="starterDays"><option value="1">1 天</option><option value="2">2 天</option><option value="3" selected>3 天</option><option value="4">4 天</option><option value="5">5 天</option></select>' +
          '<label for="starterPace">旅行节奏</label><select id="starterPace"><option value="relaxed" selected>舒适慢游</option><option value="balanced">均衡安排</option><option value="packed">紧凑高效</option></select></div>' +
          '<fieldset class="starter-interests"><legend>你对什么感兴趣？（可多选）</legend>' +
            TRIP_INTERESTS.map(function(x){ return '<label><input type="checkbox" data-starter-interest="' + x[0] + '"' + (['classic','history','architecture','food','nature','niche'].indexOf(x[0]) > -1 ? ' checked' : '') + '> ' + x[1] + '</label>'; }).join('') +
          '</fieldset>' +
          '<div class="starter-row"><label for="starterMeal">预算</label><select id="starterMeal"><option value="low">经济</option><option value="mid" selected>中等</option><option value="high">宽松</option></select>' +
          '<label for="starterCompanion">同行人群</label><select id="starterCompanion"><option value="solo">独自旅行</option><option value="couple">情侣</option><option value="friends">朋友</option><option value="family">亲子家庭</option><option value="senior">带长辈</option></select></div>' +
          '<button type="button" class="starter-submit" id="buildStarterPlan">生成我的上海行程 →</button>' +
          '<p class="starter-note">每天优先游览一个片区，少走回头路。生成后可逐站打开高德地图。营业时间、实时交通、预约情况仍需出发前核实。</p>' +
        '</div>' +
      '</section>' + webFavBlock();
    bindShared();
    return;
  }

  const all = [];
  st.alloc.forEach(function(d){ d.forEach(function(id){ all.push(id); }); });
  const totHrs = all.reduce(function(a, id){ return a + spotHrs(id); }, 0);
  const totPrice = all.reduce(function(a, id){ return a + spotPrice(id); }, 0);
  const totFee = st.alloc.reduce(function(a, d){ return a + dayStats(d).fee; }, 0);
  const totMove = st.alloc.reduce(function(a, d){ return a + dayStats(d).move; }, 0);

  const dayBtns = [1,2,3,4,5].map(function(n){
    return '<button type="button" class="daybtn' + (n === st.days ? ' on' : '') + '" data-days="' + n + '">' + n + ' 天</button>';
  }).join('');

  const days = st.alloc.map(function(d, di){
    const t = dayStats(d);
    const rows = d.length ? d.map(function(id, ri){
      return '<li data-row="' + id + '">' +
        '<span class="idx">' + (ri + 1) + '</span>' +
        tripLink(id) +
        (onlineStop(id) ? '<span class="m">联网地点 · ' + esc(onlineStop(id).addr) + '</span>' + placeButton(onlineStop(id)) + '<button class="remove-online" type="button" data-trip-remove="'+id+'">移出行程</button>' : '') +
        '<span class="m">' + spotHrs(id) + ' 小时 · ' + (onlineStop(id) ? '票价待查' : spotPrice(id) ? '学生票 ¥' + spotPrice(id) : '免费') + '</span>' +
        (rateMap()[id] ? '<span class="score">' + starStr(rateMap()[id].score) + '</span>' : '') +
        '<input class="row-note" aria-label="地点备注" data-rnote="' + id + '" placeholder="备注：预约时段 / 集合点 / 雨天备选" value="' + ((st.itemNotes && st.itemNotes[id]) || '').replace(/"/g,'&quot;') + '">' +
        '<span class="mv">' +
          '<button type="button" data-up="' + id + '"' + (ri === 0 ? ' disabled' : '') + ' aria-label="上移">↑</button>' +
          '<button type="button" data-down="' + id + '"' + (ri === d.length - 1 ? ' disabled' : '') + ' aria-label="下移">↓</button>' +
          '<select data-move="' + id + '" aria-label="换到第几天">' +
            st.alloc.map(function(_, k){ return '<option value="' + k + '"' + (k === di ? ' selected' : '') + '>第 ' + (k + 1) + ' 天</option>'; }).join('') +
          '</select>' +
        '</span>' +
      '</li>';
    }).join('') : '<li class="blank">这天空着——从别的天拖一个过来，或者少排一天。</li>';
    const dep = (st.hotel && d.length) ? (function(){
      const h = stayList().find(function(x){ return x.key === st.hotel; });
      if(!h) return '';
      const same = h.sid === d[0];
      const mins = same ? 10 : travelLeg(h.sid, d[0])[0];
      return '<p class="dep-line">从 <b>' + h.name + '</b> 出发到「' + spotName(d[0]) + '」' +
        (same ? '步行约 10 分钟' : '约 ' + mrange(mins) + ' 分钟') + '</p>';
    })() : '';
    return '<div class="day">' +
      '<div class="day-h"><h2>Day ' + (di + 1) + '</h2>' + wxDay(di) +
        '<span>' + (d.length ? d.length + ' 处 · 约 ' + t.hrs + ' 小时 · 门票 ' + knownCost(d,t.price) + ' · 路上 ' + mrange(t.move) + ' 分钟 · 地铁 ' + knownCost(d,t.fee) : '空') + '</span>' +
      '</div>' +
      dep + dayMapLinks(d) +
      (t.legs.length ? '<p class="legs">' + t.legs.map(function(g){
        return spotName(g.from) + '→' + spotName(g.to) + '：' + mrange(g.mins) + ' 分钟' + (g.fee ? ' ¥'+g.fee : '') + (g.note ? '（' + g.note + '）' : '');
      }).join(' · ') + '</p>' : '') +
      '<ul class="day-list">' + rows + '</ul>' +
      '<textarea class="day-note" aria-label="每日备注" data-note="' + di + '" rows="1" placeholder="Day ' + (di + 1) + ' 备注：几点出发、想吃什么、和谁约了…">' + esc((st.notes && st.notes[di]) || '') + '</textarea>' +
    '</div>';
  }).join('');

  app.innerHTML = banner +
    '<section class="plan-head">' +
      '<p class="eyebrow">My Trip</p>' +
      '<h1>我的行程</h1>' +
      '<div class="plan-days"><span>排几天</span>' + dayBtns + '</div>' +
      '<div class="plan-prefs">' +
        '<label for="tripPace">每天的旅行节奏</label>' +
        '<select id="tripPace" aria-label="每天的旅行节奏">' +
          '<option value="relaxed"' + ((st.prefs && st.prefs.pace === 'relaxed') ? ' selected' : '') + '>舒适慢游 · 约 5.5 小时景点</option>' +
          '<option value="balanced"' + ((!st.prefs || !st.prefs.pace || st.prefs.pace === 'balanced') ? ' selected' : '') + '>均衡安排 · 约 7 小时景点</option>' +
          '<option value="packed"' + ((st.prefs && st.prefs.pace === 'packed') ? ' selected' : '') + '>紧凑高效 · 约 8.5 小时景点</option>' +
        '</select>' +
        '<button type="button" id="rebuildPlan">按节奏重新安排</button>' +
        '<small>这是每日景点游览时长目标，不含交通和用餐；景点不可拆分时可能略超。</small>' +
      '</div>' + 
      '<fieldset class="plan-interest"><legend>旅行兴趣（可多选）</legend>' + TRIP_INTERESTS.map(function(x){ return '<label><input type="checkbox" data-interest="' + x[0] + '"' + ((st.prefs && st.prefs.interests || []).indexOf(x[0]) > -1 ? ' checked' : '') + '> ' + x[1] + '</label>'; }).join('') + '</fieldset>' +
      '<div class="plan-companion"><label for="tripCompanion">同行人群</label><select id="tripCompanion">' + [['solo','独自旅行'],['couple','情侣'],['friends','朋友'],['family','亲子家庭'],['senior','带长辈']].map(function(x){ return '<option value="' + x[0] + '"' + ((st.prefs && st.prefs.companion || 'solo') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select><small>亲子 / 带长辈会采用更保守的每日游览时长目标；具体无障碍、儿童设施仍需逐地点核实。</small></div>' +
      '<div class="plan-stat">' +
        '<div>地方<b>' + all.length + '<small> 处</small></b></div>' +
        '<div>走完大约<b>' + Math.round(totHrs * 10) / 10 + '<small> 小时</small></b></div>' +
        '<div>学生票<b>' + knownCost(all,totPrice) + '</b></div>' +
        '<div>地铁 + 路上<b>' + knownCost(all,totFee) + '<small> · ' + mrange(totMove) + ' 分钟</small></b></div>' +
      '</div>' +
      (all.some(onlineStop) ? '<p class="online-note">'+ONLINE_NOTE+'</p>' : '') + budgetBlock(st) +
      '<details class="more-help"><summary>时间和费用怎么算？</summary><p class="gnote">时长按每个地方的“建议时长”累加，不含吃饭。路上按片区对片区的距离估（同片区 20 分钟上下、市区跨江 40 分钟、去川沙 55 分钟、去临港 95 分钟），显示的是区间，地铁票按实际线路估——都是平峰估算，早晚高峰要再加 10–20 分钟。</p></details>' +
    '</section>' +
    days +
    '<details class="plan-fold"><summary>展开逐时攻略与拍照建议</summary>'+guideBlock(st)+'</details>' +
    '<div class="plan-actions">' +
      '<a class="btn-ghost" href="#/">继续加地方</a>' +
      '<button class="btn-ghost" id="copyPlan">复制行程文本</button>' +
      '<button class="btn-ghost" id="sharePlan">复制分享链接</button>' +
      (Community.storage.getItem('shspots.planPrev') ? '<button class="btn-ghost" id="restorePrev">恢复覆盖前的清单</button>' : '') +
      '<button class="btn-ghost" id="printPlan">打印 / 存 PDF</button>' +
      '<button class="btn-ghost" id="clearFav">清空</button>' +
    '</div>' +
    '<p class="plan-hint" id="planHint" aria-live="polite"></p>' +
    webFavBlock();

  TripTools.mount(app,st);
  function findDay(id){
    for(let i = 0; i < st.alloc.length; i++) if(st.alloc[i].indexOf(id) > -1) return i;
    return -1;
  }
  function moveWithin(id, dir){
    const di = findDay(id);
    if(di < 0) return;
    const d = st.alloc[di], i = d.indexOf(id), j = i + dir;
    if(j < 0 || j >= d.length) return;
    d[i] = d[j]; d[j] = id;
    savePlan(st); renderPlan();
  }
  function moveDay(id, to){
    const from = findDay(id);
    if(from < 0 || from === to || !Array.isArray(st.alloc[to])) return;
    st.alloc[from].splice(st.alloc[from].indexOf(id), 1);
    st.alloc[to].push(id);
    savePlan(st); renderPlan();
  }

  Array.prototype.forEach.call(app.querySelectorAll('[data-days]'), function(b){
    b.addEventListener('click', function(){
      const n = Number(b.getAttribute('data-days'));
      st.days = n;
      st.alloc = autoAlloc(all, n, st.prefs);
      savePlan(st);
      renderPlan();
    });
  });
  const paceSel = document.getElementById('tripPace');
  if(paceSel) paceSel.addEventListener('change', function(){
    st.prefs = st.prefs || {};
    st.prefs.pace = paceSel.value;
    savePlan(st);
  });
  Array.prototype.forEach.call(app.querySelectorAll('[data-interest]'), function(cb){ cb.addEventListener('change', function(){ st.prefs = st.prefs || {}; st.prefs.interests = Array.prototype.slice.call(app.querySelectorAll('[data-interest]:checked')).map(function(x){ return x.getAttribute('data-interest'); }); savePlan(st); }); });
  const companionSel = document.getElementById('tripCompanion');
  if(companionSel) companionSel.addEventListener('change', function(){ st.prefs = st.prefs || {}; st.prefs.companion = companionSel.value; savePlan(st); });
  const rebuild = document.getElementById('rebuildPlan');
  if(rebuild) rebuild.addEventListener('click', function(){
    st.prefs = st.prefs || {};
    st.prefs.pace = paceSel ? paceSel.value : 'balanced';
    st.prefs.companion = companionSel ? companionSel.value : 'solo';
    st.prefs.interests = Array.prototype.slice.call(app.querySelectorAll('[data-interest]:checked')).map(function(x){ return x.getAttribute('data-interest'); });
    st.alloc = autoAlloc(all, st.days, st.prefs);
    savePlan(st);
    renderPlan();
  });

  Array.prototype.forEach.call(app.querySelectorAll('[data-up]'), function(b){
    b.addEventListener('click', function(){ moveWithin(b.getAttribute('data-up'), -1); });
  });
  Array.prototype.forEach.call(app.querySelectorAll('[data-down]'), function(b){
    b.addEventListener('click', function(){ moveWithin(b.getAttribute('data-down'), 1); });
  });
  Array.prototype.forEach.call(app.querySelectorAll('[data-move]'), function(sel){
    sel.addEventListener('change', function(){ moveDay(sel.getAttribute('data-move'), Number(sel.value)); });
  });

  bindShared();
  Array.prototype.forEach.call(app.querySelectorAll('[data-rnote]'), function(inp){
    inp.addEventListener('change', function(){
      if(!st.itemNotes) st.itemNotes = {};
      st.itemNotes[inp.getAttribute('data-rnote')] = inp.value;
      savePlan(st);
    });
  });
  Array.prototype.forEach.call(app.querySelectorAll('[data-note]'), function(ta){
    ta.addEventListener('input', function(){
      if(!st.notes) st.notes = [];
      st.notes[Number(ta.getAttribute('data-note'))] = ta.value;
      savePlan(st);
    });
  });

  Array.prototype.forEach.call(app.querySelectorAll('[data-meal]'), function(b){
    b.addEventListener('click', function(){ st.meal = b.getAttribute('data-meal'); savePlan(st); renderPlan(); });
  });
  const hs = document.getElementById('hotelSel');
  if(hs) hs.addEventListener('change', function(){ st.hotel = hs.value || null; savePlan(st); renderPlan(); });

  const hint = document.getElementById('planHint');
  const rp = document.getElementById('restorePrev');
  if(rp) rp.addEventListener('click', function(){
    try{
      const p = Community.storage.getItem('shspots.planPrev'), f = Community.storage.getItem('shspots.favPrev');
      if(f) Community.storage.setItem(FAV_KEY, f);
      if(p) Community.storage.setItem(PLAN_KEY, p);
      Community.storage.removeItem('shspots.planPrev');
      Community.storage.removeItem('shspots.favPrev');
    }catch(e){}
    window.__shared = null;
    syncPlanCount();
    renderPlan();
  });
  const pr = document.getElementById('printPlan');
  if(pr) pr.addEventListener('click', function(){ window.print(); });
  const cgd = document.getElementById('copyGuide');
  if(cgd) cgd.addEventListener('click', function(){
    copyName(guideText(st), cgd);
  });
  const pgd = document.getElementById('printGuide');
  if(pgd) pgd.addEventListener('click', function(){
    document.body.classList.add('print-guide');
    const off = function(){ document.body.classList.remove('print-guide'); window.removeEventListener('afterprint', off); };
    window.addEventListener('afterprint', off);
    window.print();
    setTimeout(off, 1200);
  });
  const cp = document.getElementById('copyPlan');
  if(cp) cp.addEventListener('click', function(){
    const txt = planText(st);
    copyName(txt, hint);
    if(hint && hint.textContent.indexOf('已复制') < 0){
      hint.textContent = '已复制到剪贴板';
      setTimeout(function(){ hint.textContent = ''; }, 2200);
    }
  });
  const sh = document.getElementById('sharePlan');
  if(sh) sh.addEventListener('click', function(){
    const url = location.origin + location.pathname + planShareHash(st);
    copyName(url, hint);
    hint.innerHTML = '链接已复制：打开这个链接的人会看到同一份行程（<a href="' + planShareHash(st) + '">本地预览</a>）';
    setTimeout(function(){ hint.textContent = ''; }, 6000);
  });
  const clr = document.getElementById('clearFav');
  if(clr) clr.addEventListener('click', function(){
    try{ Community.storage.setItem(FAV_KEY, '[]'); }catch(e){}
    try{ Community.storage.removeItem(PLAN_KEY); }catch(e){}
    syncPlanCount();
    renderPlan();
  });
}

/* ===== 住宿独立库 ===== */
const STAY_KIND = { budget:'学生友好', resort:'园区内', lux:'地标 / 高空', mid:'常规酒店' };
const stayState = { q:'', price:'all', kind:'all', cmp:[], view:false, hist:false };

function stayList(){
  const out = [];
  SPOTS.forEach(function(sp){
    const m = META[sp.id];
    if(!m) return;
    (sp.stay || []).forEach(function(h, i){
      const digits = (h[3] || '').match(/\d+/);
      const num = digits ? parseInt(digits[0], 10) : 0;
      const t = h[1] || '';
      let kind = 'mid';
      if(t.indexOf('学生') > -1) kind = 'budget';
      else if(t.indexOf('园区') > -1) kind = 'resort';
      else if(t.indexOf('地标') > -1 || t.indexOf('高空') > -1) kind = 'lux';
      const txt = t + ' ' + (h[2] || '') + ' ' + (h[4] || []).join(' ');
      const htags = [];
      if(/江景|黄浦江|外滩|临水|江边/.test(txt)) htags.push('view');
      if(/1929|老楼|老饭店|历史|石库门|铜顶/.test(txt)) htags.push('history');
      out.push({
        key: sp.id + '#' + (h[5]??i), sid: sp.id, sname: sp.name, no: sp.no, sno: sp.no,
        name: h[0], kind: kind, type: t, desc: h[2], priceStr: h[3],
        price: num, cond: h[4] || [], zone: m.zone, zk: m.zk, htags: htags
      });
    });
  });
  return out.sort(function(a, b){ return a.price - b.price; });
}

function stayHit(h){
  if(stayState.price === 'low' && h.price > 500) return false;
  if(stayState.price === 'mid' && (h.price <= 500 || h.price > 1000)) return false;
  if(stayState.price === 'high' && h.price <= 1000) return false;
  if(stayState.kind !== 'all' && h.kind !== stayState.kind) return false;
  if(stayState.view && h.htags.indexOf('view') < 0) return false;
  if(stayState.hist && h.htags.indexOf('history') < 0) return false;
  if(stayState.q){
    const hay = (h.name + h.sname + h.zone + h.type + h.desc).toLowerCase();
    if(hay.indexOf(stayState.q.toLowerCase()) < 0) return false;
  }
  return true;
}

function renderStay(){
  document.body.classList.remove('is-detail');
  const all = stayList();
  const hits = all.filter(stayHit);

  const priceBtns = [['all','全部价位'],['low','¥500 以下'],['mid','¥500–1000'],['high','¥1000 以上']].map(function(p){
    return '<button type="button" class="fchip' + (stayState.price === p[0] ? ' on' : '') + '" data-price="' + p[0] + '">' + p[1] + '</button>';
  }).join('');
  const kindBtns = [['all','全部类型'],['budget','学生友好'],['resort','园区内'],['lux','地标 / 高空']].map(function(p){
    return '<button type="button" class="fchip' + (stayState.kind === p[0] ? ' on' : '') + '" data-kind="' + p[0] + '">' + p[1] + '</button>';
  }).join('');
  const featBtns = '<button type="button" class="fchip' + (stayState.view ? ' on' : '') + '" data-feat="view">能看江</button>' +
    '<button type="button" class="fchip' + (stayState.hist ? ' on' : '') + '" data-feat="history">历史建筑</button>';

  const rows = hits.map(function(h){
    const on = stayState.cmp.indexOf(h.key) > -1;
    return '<article class="stay-item">' +
      '<div class="si-h"><h3>' + h.name + '</h3><span class="si-price">' + h.priceStr + '</span></div>' +
      '<p class="si-meta">' + STAY_KIND[h.kind] + ' · <a href="#/spot/' + h.sid + '">' + h.no + ' ' + h.sname + '</a> · ' + h.zone + '</p>' +
      '<p class="si-desc">' + h.desc + '</p>' +
      '<ul class="si-cond">' + h.cond.map(function(c){ return '<li>' + c + '</li>'; }).join('') + '</ul>' +
      '<div class="si-act">' +
        '<label class="si-cmp"><input type="checkbox" data-cmp="' + h.key + '"' + (on ? ' checked' : '') + '> 加入对比</label>' +
        '<button type="button" class="book" data-bk="' + h.key + '">订房 ▸</button>' +
      '</div>' +
    '</article>';
  }).join('') || '<p class="empty-hit">这个条件下没有住的地方，放宽一点试试。</p>';

  const picked = stayState.cmp.map(function(k){ return all.find(function(h){ return h.key === k; }); }).filter(Boolean);
  const cmp = picked.length >= 2 ? (
    '<div class="cmp-box"><h2>并排对比</h2>' +
      '<div class="cmp-grid">' + picked.map(function(h){
        return '<div class="cmp-col">' +
          '<h3>' + h.name + '</h3>' +
          '<dl>' +
            '<dt>所属景点</dt><dd>' + h.no + ' ' + h.sname + '</dd>' +
            '<dt>片区</dt><dd>' + h.zone + '</dd>' +
            '<dt>价位</dt><dd>' + h.priceStr + '</dd>' +
            '<dt>类型</dt><dd>' + STAY_KIND[h.kind] + '</dd>' +
            '<dt>条件</dt><dd>' + h.cond.join('<br>') + '</dd>' +
          '</dl>' +
          '<button type="button" class="book" data-bk="' + h.key + '">订房 ▸</button>' +
        '</div>';
      }).join('') + '</div></div>'
  ) : '';

  app.innerHTML =
    '<section class="plan-head">' +
      '<p class="eyebrow">Lodging</p>' +
      '<h1>住哪儿</h1>' +
      '<p class="gnote" style="margin-top:10px">把 ' + SPOTS.length + ' 个地方周边的住处抽出来单独查：按价位和类型筛，勾两条以上并排比。房源和房价不由本站提供，点「订房」去平台查实时房态。</p>' +
    '</section>' +
    '<div class="stay-filters">' +
      '<input id="sq" type="text" placeholder="搜酒店名、景点、区域…" value="' + stayState.q + '" aria-label="搜索住宿">' +
      '<div class="frow">' + priceBtns + '</div>' +
      '<div class="frow">' + kindBtns + '</div>' +
      '<div class="frow">' + featBtns + '</div>' +
    '</div>' +
    '<p class="stay-count">' + hits.length + ' / ' + all.length + ' 家</p>' +
    '<div class="stay-list">' + rows + '</div>' +
    cmp;

  const sq = document.getElementById('sq');
  if(sq) sq.addEventListener('input', function(){
    stayState.q = sq.value;
    const pos = sq.selectionStart;
    renderStay();
    const el = document.getElementById('sq'); el.focus(); try{ el.setSelectionRange(pos, pos); }catch(e){}
  });
  Array.prototype.forEach.call(app.querySelectorAll('[data-price]'), function(b){
    b.addEventListener('click', function(){ stayState.price = b.getAttribute('data-price'); renderStay(); });
  });
  Array.prototype.forEach.call(app.querySelectorAll('[data-kind]'), function(b){
    b.addEventListener('click', function(){ stayState.kind = b.getAttribute('data-kind'); renderStay(); });
  });
  Array.prototype.forEach.call(app.querySelectorAll('[data-feat]'), function(b){
    b.addEventListener('click', function(){
      const f = b.getAttribute('data-feat');
      if(f === 'view') stayState.view = !stayState.view;
      else stayState.hist = !stayState.hist;
      renderStay();
    });
  });
  Array.prototype.forEach.call(app.querySelectorAll('[data-cmp]'), function(cb){
    cb.addEventListener('change', function(){
      const k = cb.getAttribute('data-cmp');
      const i = stayState.cmp.indexOf(k);
      if(cb.checked){
        if(i < 0) stayState.cmp.push(k);
        if(stayState.cmp.length > 3){ stayState.cmp.shift(); }
      } else if(i > -1){ stayState.cmp.splice(i, 1); }
      renderStay();
    });
  });
  Array.prototype.forEach.call(app.querySelectorAll('[data-bk]'), function(b){
    b.addEventListener('click', function(){
      const h = all.find(function(x){ return x.key === b.getAttribute('data-bk'); });
      if(h) openBook(h.name, h.no + ' ' + h.sname + ' · ' + h.zone, h.priceStr);
    });
  });
}

/* 每处景点一份「照着走的一天」：时间轴节点，黄昏段用 {sunset-XX}/{blue}/{light}/{night} 按真实日落换算 */
const PLANS = {
  lifemystery: [
    ['10:00','开馆就进','10 / 12 号线天潼路站出，星荟中心下 B2。开馆第一波人最少，暗厅里能拍到空场。'],
    ['10:15','脊椎王国','骆驼、棕熊、长颈鹿按进化线索排开，先看清楚塑化到底是什么。'],
    ['11:00','跟一场整点讲解','免费人工讲解约 40 分钟，零医学基础也能跟下来，比自己看强得多。'],
    ['11:50','病例标本区','健康肺与吸烟肺并排摆着，旁边是各类癌变标本和剖面结构。'],
    ['12:30','人体展厅与胚胎序列','全身肌肉标本、从受精卵到足月的完整序列，这一段最花时间。'],
    ['13:00','出馆吃饭','楼下 B1/B2 就是餐饮，人均 ¥50–120；想看江就往外滩方向走 10 分钟。']
  ],
  minfang: [
    ['13:30','到沈家花园旁','自驾导航园名，附近有免费地面停车场；公共交通走 8 号线沈杜公路换奉浦快线再转奉贤 2 路。'],
    ['13:40','下到 B1 入口','从沈家花园主楼后方的红色楼梯下去，圆拱门洞就是防空洞原貌，红砖切面直接露在外面。'],
    ['13:50','拱形通道','环形灯带贴着拱脚延伸，水磨石地面反出一串倒影，走进深处城市的声音就没了。'],
    ['14:20','地下大世界','长方体段复原了 1982 年的人防俱乐部：牌匾、售票窗、哈哈镜，都是 70 后 80 后的童年。'],
    ['14:50','手摇警报器 + 集章','自己摇一次防空警报，声音在拱形通道里回荡；文创店可以盖免费纪念章。'],
    ['15:20','红砖下沉广场','出洞上到地面，红砖广场和复古楼梯是室外最出片的一段。'],
    ['15:40','沈家花园','上海市郊唯一保存完整的海派花园别墅，就在广场旁边，顺路逛 30 分钟。'],
    ['16:30','南桥镇吃饭','往东 15 分钟到解放中路一带，本帮小馆人均 ¥30–60。']
  ],
  chongming: [
    ['07:20','1 号线汶水路坐申崇专线','过长江隧桥约 1.5 小时进岛。末班车偏早，回程时间先查好；自驾走隧桥更自由。'],
    ['09:00','到东滩湿地','周二至周日 8:30 开园，周一闭园；平日 50 元、节假日 80 元。'],
    ['09:20','木栈道与观鸟屋','芦苇两米多高，栈道伸进湿地，观鸟屋架在水面上；清晨雾气未散时最好。'],
    ['11:30','堡镇吃农家菜','白斩鸡、红烧羊肉、蟹炒年糕、崇明糕，人均 ¥60–100。'],
    ['13:00','转场西沙明珠湖','从东部横穿到西南角，车程约 50 分钟；免费但需实名预约。'],
    ['13:50','潮汐水森林栈道','落羽杉池杉长在水里，涨潮时水贴着栈道走，退潮后滩涂潮沟全露出来。'],
    ['15:00','芦苇栈道与木亭','木桥跨过水面，尽头小亭，两侧芦苇齐腰。'],
    ['16:00','返程或住一晚','要赶末班车就早点走；住一晚可以第二天去东平国家森林公园。']
  ],
  binjiang: [
    ['08:30','6/10 号线港城路站','换外高桥 1 路到公园门口；自驾走外环隧道江东路出口，1 号门 300 个车位。'],
    ['09:00','进园先看导览图','241 公顷、岸线 2 公里，别想着走全程；定三个点就够。'],
    ['09:20','杜鹃园','4 月花展期必看，50668 平方米、华东最大的杜鹃专类园，蹲在花前拍最好。'],
    ['10:20','湖面栈桥','水杉落羽杉两岸转红，游船从桥下过，水里有完整倒影。'],
    ['11:00','环湖苇岸','一条芦苇带，后面是黄橙相间的树林，风停时倒影最整。'],
    ['11:40','江堤看船','走到防汛墙内侧，吴淞口灯塔在右手边，货轮一条接一条进出长江口。'],
    ['12:30','高桥镇吃饭','高桥松饼必买，本帮小馆人均 ¥50–90；出园十分钟就到。']
  ],
  zuibaichi: [
    ['06:40','赶开园第一波','10 号线醉白池站 3 号口出，走几分钟到西门。早场几乎只有晨练的本地人，这是最安静的一小时。'],
    ['07:00','荷花池 · 长廊转角','夏天满池荷叶，顺光下水面的光斑最好；沿长廊慢慢绕，找柱子当前景。'],
    ['08:10','砖刻照壁','侧光把雕花打出层次，前面缸栽荷花也在光里；正午来会拍平。'],
    ['08:40','碑廊 · 廊柱透光','柱影一道一道落在地上，赵孟頫《前后赤壁赋》石刻就在墙上，别开闪光灯。'],
    ['09:20','董其昌书画艺术博物馆','在园内，2018 年开馆，看完能明白这座园子和松江画派的关系。'],
    ['10:30','出园 · 庙前街','往北走十几分钟到庙前街，梅花糕、海棠糕这些老式点心当早饭。'],
    ['11:20','回西门前的沿街面馆','浇头面、生煎，人均 ¥20–35，本地价；吃完正好赶 9 号线回市区。']
  ],
  baoshanbinjiang: [
    ['13:40','3 号线宝杨路站换公交','116 路 / 宝山 8 路到吴淞口路一带，从市区出发预留 60 分钟。'],
    ['14:20','大草坪','开阔草坪一路铺到江边，帐篷、风筝、野餐垫，风稳的时候风筝一放就上。'],
    ['15:20','江堤看货轮','主航道就在外面，船一条接一条进出吴淞口，这是这一带最好看的动态。'],
    ['16:10','往南走到长滩观光塔','沿江步道 20 分钟，塔、音乐厅和水岸一起收进画面。'],
    ['{sunset-25}','等日落','长江口的日落方向偏西，江面开阔，云一散就是整片橙色。'],
    ['{blue}','蓝调拍塔','塔身灯一层层亮起来，此时天还有蓝，是这一天最好的一张。'],
    ['18:20','上海 · 海上世界吃饭','吴淞口路 60 号，室内暖和，吃完坐地铁回市区。']
  ],
  hanghaigongyuan: [
    ['16:20','12 号线国际客运中心站','3 号口出，沿东大名路走 8 分钟到主入口，进门先看《梦舟》雕塑。'],
    ['16:40','世界航海图地雕','白天最后一段好光，圆形地雕的弧线清楚；孩子在上面跳格子。'],
    ['17:00','上彩虹桥','五色栏杆随角度变色，桥上正面就是陆家嘴，白天先拍一张形体。'],
    ['{sunset-15}','桥上等亮灯','楼先亮、天未黑，桥上人最少，站位靠栏杆一侧。'],
    ['{blue}','下桥拍灯带曲径','蓝色灯带贴着地面弯过去，蹲低拍，尽头兜住彩虹桥和东方明珠。'],
    ['18:40','白玉兰广场吃饭','公园正对面，人均 ¥80–150；吃完可以沿江往西再走一段。']
  ],
  shiyigongyuan: [
    ['15:20','10 号线龙柏新村站','3 号口出，沿虹井路走 10 分钟到吴中路路口。'],
    ['15:40','球形塔雕塑','正对万象城的橙色立面，色块对比最直接，先拍这一组。'],
    ['16:00','面条雕塑拱门','侧光把不锈钢管壁打出立体感，从拱门里穿过去回头拍。'],
    ['16:40','草坡树下坐着','金属种子散在草坡上，树影拉长，适合坐着拍一组安静的。'],
    ['17:10','金色时分收尾','光打到草尖上，整个街心公园只属于你。'],
    ['18:00','万象城吃饭','过马路就是，人均 ¥80–200；想换口味就走去虹泉路韩国街。']
  ],
  lvdao: [
    ['07:30','淞虹路站租共享单车','沿广顺北路往北骑 10 分钟到主入口，早场车少、光斜。'],
    ['07:45','林荫直道','两侧树挤成隧道，光斑落在地上，先骑一遍熟悉路线再回来拍。'],
    ['08:30','驿站补给','采绿庭一带，自动售货机买水；四座驿站都按《诗经》取名。'],
    ['09:00','落叶段慢骑','秋天路面铺叶子，逆光下车轮和叶子一起被照透。'],
    ['09:40','红跑道与绿道并行','红色跑道和深灰骑行道并排，颜色对比最上相。'],
    ['10:10','仙霞西路出口','从这头出来，骑 10 分钟就到百联西郊。'],
    ['10:30','百联西郊早午餐','仙霞西路 88 号，B1 小吃和咖啡都有，人均 ¥50–120。']
  ],
  feiyueli: [
    ['10:00','江苏路站走过来','2/11 号线江苏路站步行 8 分钟，沿武夷路看两侧老洋房。'],
    ['10:10','大草坪 · 174 号洋房','上午顺光，砖色最暖；两根水杉当前景，洋房占画面中间。'],
    ['10:50','红砖拱廊','白天拍结构，晚上再回来一次拍灯——两次是两张完全不同的片子。'],
    ['11:20','昭化路一侧庭院','从这面看洋房山墙和老虎窗，角度比正面更有层次。'],
    ['12:00','街区里吃饭','劳瑞斯人均 ¥300+，想省就买 FOURNIL 的面包和咖啡。'],
    ['14:00','沿武夷路往东走','1.5 公里的散步线：武夷 MIX320、新象限·武夷，一路都是老厂房改造。'],
    ['{light}','回翡悦里看夜景','拱廊和屋顶露台亮灯，草坪上人少了，是这一带最安静的时刻。']
  ],
  huazheng: [
    ['09:30','中山公园站 7 号口','穿中山公园往南走 10 分钟，到万航渡路 1575 号校门。'],
    ['09:45','进校 · 大草坪','左手边一大片草坪，悬铃木撑开树冠，先看韬奋楼的整体。'],
    ['10:00','韬奋楼','清水红砖、连续拱券、三层钟楼，一楼假期会向公众开放；整点听钟声。'],
    ['10:40','交谊楼与红楼','交谊楼被叫「华政小故宫」，每栋楼前都有铭牌和二维码。'],
    ['11:00','苏州河步道','从校园直接走上步道，红砖立面配远处的环球港双塔。'],
    ['11:40','华政桥','桥上回看红墙绿瓦与远处的摩天楼群，是最经典的一张。'],
    ['12:10','出校吃饭','往中山公园走 15 分钟到龙之梦，人均 ¥60–120；或去定西路小吃街。']
  ],
  zhongshand1: [
    ['09:30','南京东路站 7 号口','往东 5 分钟到中山东一路，从 1 号亚细亚大楼这头开始往南走。'],
    ['09:40','亚细亚大楼','「外滩第一楼」，石材立面正对街口，路牌可以当定位锚点。'],
    ['10:20','沿街往南','和平饭店南楼、汇丰银行、海关大楼一栋接一栋，上午东侧顺光。'],
    ['11:00','海关大楼钟楼','整点报时，声音能盖过车流；仰拍要把钟面留在画面上半。'],
    ['11:40','福州路午饭','沈大成、泰康汤包、老正兴都在 10 分钟内，人均 ¥20–130。'],
    ['{light}','回来拍夜景','泛光照明亮起，绿色铜顶是外滩最好认的剪影。'],
    ['19:30','江边观景平台','从街里拐到江边，对岸陆家嘴全亮，收尾正好。']
  ],
  jiujianglu: [
    ['15:20','南京东路站 7 号口','往东走 6 分钟到九江路，从四川中路口这头进。'],
    ['15:30','九江路 × 四川中路','站路中间偏一侧，东方明珠正落在街道尽头；等绿灯间隙拍。'],
    ['16:00','礼和洋行拱门','走到江西中路口，往门洞里看才看得到塔，站着不动看不出效果。'],
    ['16:30','中山东一路口自拍墙','招商银行外墙的凹槽能卡住手机，一个人也能拍；拍完让位。'],
    ['{sunset-30}','街道金色时分','西边的光斜切进来，两侧楼体被照成金色，明珠在中间。'],
    ['{blue}','亮灯后再拍一次','楼亮、天还留蓝，是这条街最出片的三十分钟。'],
    ['18:40','南京东路吃饭','沈大成、老正兴都在 10 分钟内，人均 ¥20–130。']
  ],
  bund: [
    ['09:30','地铁到南京东路，先走到最北','2 / 10 号线南京东路站 7 号口出，沿江西路往北走 10 分钟到乍浦路桥。先把最远的一段用掉，后面的路都是往回走。'],
    ['09:50','乍浦路桥 拍 15 分钟','白天先踩一次点：苏州河、陆家嘴、桥的斜拉索能同框，水面有倒影。记下站位，晚上蓝调还要回来。'],
    ['10:20','外白渡桥 拍 20 分钟','上午逆光，钢桁架会变成剪影，只留结构，桥上几乎没人。阴天反而更适合拍线条。'],
    ['11:00','泰康食品补给','南京东路 766 号，鲜肉月饼现烤现卖，人均 ¥20，买两个边走边吃。'],
    ['12:00','老正兴午饭','福州路 556 号，油爆虾、红烧肉，人均 ¥90–130。11:30 前入座，12 点后要等位。'],
    ['14:00','和平饭店 看结构','白天拍绿色铜顶的形体，被路灯杆挡角就往北挪两步。晚上还要再来拍一次亮灯的翠绿。'],
    ['{sunset-45}','回江边占位','蓝调只有 25 分钟，站位必须先定死。北外滩滨江人比观景平台少一半，愿意走就过去。'],
    ['{blue}','蓝调窗口 拍人像','背后是亮面，不补光就干脆拍剪影，别硬提亮——一提亮天空就死。'],
    ['{light}','亮灯后拍铜顶','从江边往南走 5 分钟到和平饭店，此时铜顶被灯打成翠绿，是外滩最有辨识度的一个尖。'],
    ['20:00','北外滩滨江收尾','对岸天际线更完整，不用和人群抢栏杆。冷，江风比市区低三到五度，穿够再出门。'],
  ],
  yuyuan: [
    ['08:45','赶开园第一波','10 号线豫园站 1 号口出，走 5 分钟。9 点后旅行团集中涌入，空镜只有开园这一波。'],
    ['09:00','穿云龙墙 拍 15 分钟','上午顺光，墙面纹理最清楚。龙墙前有绿化和围栏，站位被限制在两米外，广角不够就横过来拍龙首。'],
    ['09:40','玉玲珑','10 点前几乎没人。石峰下是水池，蹲低拍倒影注意脚下滑。'],
    ['10:20','九曲桥与湖心亭','桥上窄，节假日单向限流不让停。白天拍湖心亭的形，晚上还要回来等亮灯。'],
    ['11:00','南翔馒头店','就在九曲桥边，人均 ¥40–60。10:30 开门就排队，2 楼堂食比 1 楼外卖快。'],
    ['13:00','豫园老街逛店','宁波汤团店人均 ¥25，下午人少。老街灯笼是暖光，和九曲桥的冷光混在一起，先锁色温再拍。'],
    ['{sunset-50}','回九曲桥等亮灯','湖心亭亮灯约 {light}，蓝调只剩十几分钟，先站稳位置再等，别边走边拍。'],
    ['{light}','亮灯后拍九曲桥','灯亮起来水面才有那条金线。拍完出园，步行 20 分钟到外滩，或地铁一站。'],
  ],
  wukang: [
    ['09:30','地铁到交通大学','10 / 11 号线交通大学站，走 10 分钟到武康大楼。'],
    ['10:00','武康大楼船头转角 拍 20 分钟','上午人少；15:00 后是网红高峰，人行道只有两米宽，队伍常排到马路牙子。'],
    ['10:40','罗密欧阳台','梧桐叶 10–12 月黄了才好看，夏天全绿反而平淡。阳台在居民楼里，别大声指挥、别正对住户窗户。'],
    ['11:30','红砖墙与铁艺门','阴天最稳，晴天正午反差太硬。沿街店铺玻璃会把街景反进画面，注意角度。'],
    ['12:30','老麦咖啡馆 或 Baker&Spice','老麦在武康大楼对面，人均 ¥45，正对机位；Baker&Spice 在武康路 113 号，面包 ¥50，上午 9–11 点最全。'],
    ['14:00','安福路街景','工作日 11 点后店铺才开全。周末这里人挤人，基本拍不到干净街景。'],
    ['15:30','% Arabica（武康路 374 号）','人均 ¥40，工作日不排队。'],
    ['16:30','五原路 / 湖南路梧桐道收尾','这一段梧桐更密、人更少，适合拍空镜。走完回地铁 10 号线。'],
  ],
  tianzifang: [
    ['09:00','地铁到打浦桥','9 号线打浦桥站 1 号口出，走 5 分钟进弄堂。'],
    ['09:10','弄堂纵深 拍 20 分钟','9 点前最空，10 点后基本拍不到净街。弄堂顶上有晾衣架和电线，抬头拍容易穿帮。'],
    ['09:50','红砖墙与铁艺阳台','阴天反而好，晴天墙面一半死黑一半过曝。弄堂太窄，广角会把人脸拉变形。'],
    ['10:40','店招与绿植','店招大多背光，正对着拍一片黑，绕到侧后方找顺光角度。'],
    ['11:30','泰康路小吃垫一口','人均 ¥25，弄堂口。12–13 点最挤。'],
    ['13:00','石板路与树影','午后光斜，树影落在地上。雨后石板反光最漂亮但很滑。'],
    ['15:00','弄堂咖啡坐一会儿','人均 ¥45，下午 3 点后有位。等 16 点后人散，再补几张空镜。'],
    ['17:30','日式居酒屋晚饭','人均 ¥120，274 弄内，18:00 后满座，要提前订位。'],
  ],
  museum: [
    ['09:00','开馆前到','2 号线上海科技馆站或 6 号线花木路站。热门展要预约，按预约时段进，别卡点。'],
    ['09:30','一楼青铜光幕','开馆半小时最空。展柜玻璃反光严重，镜头贴住玻璃、斜 30 度左右拍。'],
    ['10:30','中庭天光','光从顶上垂直下来，人脸会出眼下阴影，让人稍微低头或侧站。'],
    ['12:00','B1 咖啡与简餐','人均 ¥40–60。11:30 后排队，14 点后宽松。'],
    ['13:30','楼层坡道','坡道是单向人流，别停下来占道；下午人多。'],
    ['15:30','重点展厅二刷','上午没看够的回来补，这时段团队多已离场。'],
    ['{sunset-30}','东馆外立面','16:30 后天光转蓝，外墙同时被路灯打黄，冷暖对比就那十几分钟，别提前撤。'],
    ['17:00','出馆去陆家嘴','地铁 2 号线约 20 分钟，接着拍陆家嘴的蓝调。'],
  ],
  zhujiajiao: [
    ['08:00','早点出门','9 号线转 17 号线到朱家角站，出站换公交或打车 15 分钟。单程约 90 分钟，晚到就全是人。'],
    ['08:40','北大街','店家陆续开门、招牌灯没亮但人少，这一段街道最干净。'],
    ['09:20','大清邮局','门口窄且逆光，站在门外拍门洞是一片黑，走进门内往外拍才通透。'],
    ['10:00','放生桥 拍 20 分钟','上午桥上人少。台阶陡，人多时基本站不住；桥两侧都能拍，西侧光更好。'],
    ['11:00','摇橹船','船一直在动，快门要快；河道窄，广角容易把两岸拍歪。'],
    ['11:40','肉粽 + 扎肉当午饭','肉粽人均 ¥15、扎肉 ¥30，都在北大街。节假日排到桥头。'],
    ['13:30','涵大隆酱园','北大街 287 号，买酱菜带走，人均 ¥20，不排队。'],
    ['14:30','漕河街 海棠糕、油墩子','人均 ¥10，现做现卖等 5 分钟。'],
    ['{sunset-40}','回放生桥等日落','西侧光更好，日落前后水面转暖。'],
    ['{light}','亮灯后拍桥与水巷','灯笼亮起来，桥洞下会有一条金线，这是朱家角最出片的一张。'],
  ],
  guangfulin: [
    ['09:30','地铁到松江大学城','9 号线松江大学城站，换公交松江 15 路或打车 15 分钟。'],
    ['10:00','中轴牌坊与水池','上午对称好拍，站正中才不歪；人多时等一波空隙。'],
    ['10:40','知也禅寺','素面 11:00 开始供应，人均 ¥25，11:00–13:00 才有。'],
    ['11:30','徽派水街午饭','人均 ¥50–80，11:30 后人增多。'],
    ['13:00','水下博物馆 看展','正午强光时进馆，避开室外最硬的光。'],
    ['15:00','屋檐与石桥局部','15 点后光线侧斜，纹理最清楚；屋檐下是阴影，逆光拍剪影更干净。'],
    ['{sunset-30}','水下博物馆屋顶','日落方向偏西北，站位往东南侧靠；屋顶是斜坡，围栏外不能上。'],
    ['{sunset+20}','富林塔与倒影','蓝调期水面最静，等风停的间隙按快门。'],
  ],
  chenshan: [
    ['08:30','地铁到洞泾','9 号线洞泾站，换松江 19 路或打车 10 分钟。园区大，进门先看导览图。'],
    ['09:00','温室网壳','上午光斜，网格最整齐。网壳是斜面，会切碎天空，要找网格整齐的重复区域。'],
    ['10:00','矿坑花园崖壁','10–15 点阳光才能打进坑底，早了晚了都是暗的；栈道人多时排队过。'],
    ['11:30','温室旁草坪野餐','园内餐饮少且贵，自己带最划算（人均 ¥0–30）。'],
    ['13:00','珍奇植物馆','馆内湿度高，镜头进门就起雾，等几分钟再拍。'],
    ['14:00','温室瀑布','水雾会打湿镜头，擦一次拍一张；快门慢水成丝，快则冻结水珠。'],
    ['15:30','月季园与药用植物园','这段是露天免费区域，下午光软，适合拍花和大景。'],
    ['16:30','出园回市区','9 号线回市区约 60 分钟，别拖到天黑，园区周边晚上很空。'],
  ],
  disney: [
    ['08:00','地铁到迪士尼站','11 号线迪士尼站，出站步行 10 分钟。开园前 30 分钟到，早进园能省一小时排队。'],
    ['08:30','米奇大街钟楼','开园人流都往城堡冲，钟楼前反而空；逆光时做剪影更好看。'],
    ['09:00','奇想花园正面','上午光从侧面来，人脸不阴；花坛围栏不能进，站位固定。'],
    ['10:00','抢热门项目','创极速光轮、加勒比海盗优先，中午之后排队时长翻倍。'],
    ['12:00','星露台（明日世界二楼）','人均 ¥90–120。12–13 点排队，14 点后有位。'],
    ['14:00','花车巡游占位','提前 20 分钟到主街两侧，靠树荫一侧不逆光。'],
    ['{sunset-60}','城堡前占烟花位','提前 40 分钟，城堡正前方 30 米内最佳。烟花瞬间亮度差极大，别用自动曝光。'],
    ['{light}','创极速光轮穹顶夜景','入夜后穹顶变蓝紫，等灯光秀散场人少了更好拍。'],
    ['21:00','烟花结束出园','11 号线末班约 22:30，别在园内拖太久。'],
  ],
  lujiazui: [
    ['09:30','地铁到陆家嘴','2 号线陆家嘴站 1 号口出，上环形天桥。'],
    ['10:00','三件套仰拍','要退到陆家嘴环路对面才能把三栋收进一张，0.5x 广角更保险；路边车多，别站车道。'],
    ['11:00','东方明珠（可选登塔）','二球 ¥199、三球 ¥299，08:00–22:00，21:00 停止入场。不登塔就在环岛拍外观。'],
    ['12:30','正大广场午饭','陆家嘴西路 168 号，人均 ¥60–150。12–13 点等位 20 分钟；想省就下 B2 吃快餐。'],
    ['14:00','滨江大道散步','对岸就是外滩，白天可以先看一遍构图，晚上再来一次。'],
    ['{sunset-30}','三件套蓝调','日落前后 30 分钟，玻璃幕墙会反出暖色，是陆家嘴最好看的时候。'],
    ['{night}','环形天桥拍车流','镜头贴到玻璃外沿再拍，否则反光。人流单向，站着不动容易被推。'],
    ['20:00','北外滩滨江收尾','2 号线一站到国际客运中心，对岸灯光 22 点后陆续关，别太晚。'],
  ],
  nanjinglu: [
    ['15:00','从人民广场往东走','1 / 2 / 8 号线人民广场站，顺着步行街自西向东，不走回头路。'],
    ['15:20','步行街石碑','西藏中路口。石碑正面全是人，侧 45 度拍能避开；灯箱字入夜才亮。'],
    ['16:00','世纪广场大屏','大屏亮度极高，自动曝光会把周围压成黑块，手动减一档。'],
    ['16:40','泰康食品 鲜肉月饼','南京东路 766 号，人均 ¥20，15–17 点出炉，趁热吃。'],
    ['17:30','沈大成 条头糕','南京东路 636 号，人均 ¥20–30，窗口打包带走最方便。'],
    ['{blue}','和平饭店路口','红灯那几十秒是唯一窗口，提前站好位；蓝调期铜顶和天空亮度刚好平衡。'],
    ['{night}','金带长曝低机位','蹲在花坛边别蹲路中间；人流密时拖影才好看，人少反而空。'],
    ['19:30','走到外滩','往东 5 分钟就是江边，接着拍夜景。'],
  ],
  jingansi: [
    ['13:00','地铁到静安寺','2 / 7 号线静安寺站 1 号口，出站就是寺门。香花券 ¥50，07:30–17:00，16:30 停止入场。'],
    ['13:10','香积斋素面','寺内二楼，人均 ¥20–35，11:00–13:30 供应，12 点排队，赶最后一批。'],
    ['14:00','大雄宝殿','殿内不许拍佛像特写，注意提示牌；上午光斜射进殿最好，下午靠窗一侧还有光。'],
    ['15:30','华山路口车流','路口灯光杂，白平衡容易偏；长曝要等红灯，绿灯时车流是一团糊。'],
    ['16:30','嘉里中心一带','高层要消费才能上，别指望免费；蓝调期窗玻璃反光最明显。'],
    ['{light}','延安西路天桥','周五、周六才亮灯，平日不亮；天桥上有挡风玻璃，隔着玻璃拍会有反光。'],
    ['19:00','南京西路晚饭','选择多、价位跨度大，从 ¥50 到 ¥300 都有。'],
  ],
  tianwenguan: [
    ['09:00','地铁到滴水湖','16 号线滴水湖站，换公交 1043 路或打车 10 分钟。单程约 90 分钟，必须早出门。'],
    ['09:30','开馆入馆','09:30–17:00，周一闭馆；提前 7 天 9:30 放票，成人 ¥30、学生 ¥15。'],
    ['10:00','中庭倒穹顶','开馆后一小时人最少，之后团队涌入；仰拍要贴墙，站中庭正中会把人拍歪。'],
    ['11:00','圆洞天窗光斑','只有晴天 11–13 点光斑才落到中庭地面，阴天完全没有，别白等。'],
    ['12:00','银河补给站（B1）','人均 ¥45–70，12–13 点排队 15 分钟。'],
    ['13:00','球幕电影','¥40，需要单独买票，场次有限，进馆时先看时刻表。'],
    ['15:00','各展厅二刷','下午人少一些，重点展项补拍。'],
    ['{sunset-20}','主入口广场 球幕外','曲面正拍会变形，退远用长焦；此时天光转蓝，球体金属反光最好看。'],
    ['{sunset}','星空之境湿地','日落前后水面平静才有倒影；湿地蚊子多，长袖长裤比喷药管用。'],
  ],

  kejiguan: [
    ['09:00', '地铁直达馆门口', '2 号线上海科技馆站 7 号口出，站厅直通地面，抬头就是那颗玻璃球。'],
    ['09:10', '主入口拍球体', '上午顺光，玻璃反出天空的蓝。拍完再进馆——下午出来是逆光，球体会糊成一片白。'],
    ['09:40', '进馆先冲机器人展区', '开馆后一小时人最少，机器人世界在地下一层，先看完再往上走。'],
    ['12:00', '世纪汇 B1 吃饭', '出馆往地铁站方向走，商场就在站厅上盖，人均 ¥40–70。'],
    ['13:30', '回馆看地壳探秘', '下午馆内人多，挑排队短的先看；带孩子留够两小时。'],
    ['{sunset-40}', '世纪广场草坪', '出馆往南走到草坪，日落前玻璃幕墙会反一层金，这里没人抢位。'],
    ['17:30', '往世纪公园或陆家嘴', '往南 10 分钟到世纪公园 7 号门；或地铁一站去陆家嘴看夜景。']
  ],
  dongfangmingzhu: [
    ['15:30', '地铁到陆家嘴', '2 号线陆家嘴站 1 号口出。白天光线拍不出塔的好，先别急着上塔。'],
    ['15:45', '环形天桥踩点', '看一眼天桥弧线的走向，记下站位，晚上蓝调还要回来。'],
    ['16:20', '上塔（想上就上）', '线上买的时段票按点进，安检加排队预留 40 分钟；263 米主观光层绕一圈 20 分钟够。'],
    ['{sunset-30}', '过江到外滩源', '地铁 2 号线一站到南京东路，圆明园路就在外滩后面一条街。'],
    ['{blue}', '外滩源拍塔', '蓝调只有二十分钟，先把站位定死：人站路中偏西，两侧立面当画框。'],
    ['{light}', '亮灯后补一张', '对岸楼体亮灯、塔身球体变色，这时拍「老建筑夹新塔」对比最强。'],
    ['19:30', '回陆家嘴天桥', '地铁一站回来，天桥上俯拍车流加塔，收工。']
  ],
  ziranbowuguan: [
    ['09:00', '地铁到山海关路', '13 号线自然博物馆站 1 号口，出站抬头就是绿墙。'],
    ['09:10', '草坪拍建筑', '上午光线软，先在外围拍完再进馆，进馆后不方便再出来。'],
    ['09:40', '进馆从 B1 往上', '先看 B1 的恐龙骨架和生命长河，再一层层往上，顺着演化线索不容易乱。'],
    ['12:00', 'B1 简餐', '人均 ¥40–60，11:30 前入座不用等；展厅里不能吃东西。'],
    ['13:00', '演化之道 / 大地探珍', '下午重点看这两块，孩子最感兴趣的是化石和矿石。'],
    ['15:00', '静安雕塑公园', '出馆往北穿到公园，高台上俯瞰鹦鹉螺屋顶，下午侧光最好。'],
    ['16:30', '往南京西路', '步行 15 分钟到嘉里中心，或坐 13 号线两站。']
  ],
  qibao: [
    ['09:00', '9 号线到七宝', '2 号口出，沿民主路往西走 10 分钟，牌楼就是老街入口。'],
    ['09:20', '南大街走到河湾', '店铺刚开门人最少；先看清水和桥的位置，晚上还要回来拍灯。'],
    ['09:40', '河湾拍白墙与桥', '白天拍形，白墙黑瓦在顺光下层次最清楚。'],
    ['10:20', '七宝老街汤团店', '人均 ¥15–25，早上这一锅最软。'],
    ['11:00', '七宝寺 / 老街中段', '寺庙单独收费十几块；中段有老行当的展示。'],
    ['18:00', '回河湾等亮灯', '亮灯约 {light}，蓝调窗口很短，先站好位再等。'],
    ['{light}', '桥洞与蓝光', '桥身投蓝光、水面跟着变蓝；桥下河埠头低角度仰拍最出片。']
  ],
  m50: [
    ['10:00', '13 号线到江宁路', '3 号口出，沿莫干山路往北 10 分钟，看到烟囱和锯齿屋顶就是。'],
    ['10:15', '旋转楼梯', '上午侧光，铁艺线条最清楚；工作日几乎没人，可以慢慢等光。'],
    ['10:40', '巷子壁画', '阴天或上午光比小，壁画的颜色最准。'],
    ['11:20', '逛画廊', '4 号楼、6 号楼最集中，多数免费；看到「正在布展」就别进。'],
    ['12:30', '园区咖啡', '人均 ¥30–45，坐一会儿再走。'],
    ['13:30', '苏州河步道', '出园往南上河岸，往东能一直走到外白渡桥方向，20 分钟到长寿路桥。']
  ],
  sinan: [
    ['10:00', '地铁到淮海中路', '13 号线 1 号口出，往南 10 分钟到复兴中路，从思南路 51 号进街区。'],
    ['10:20', '思南书局', '刚开门人少，先在拱门前拍，再进去看书。'],
    ['11:00', '中心草坪与洋房', '顺着街区往北走，鹅卵石墙在侧光下最有质感。'],
    ['11:40', '周公馆', '免费参观，需要登记；室内不能开闪光。'],
    ['12:30', '街区里吃午饭', '人均 ¥100–200，午市比晚市便宜。'],
    ['15:00', '梧桐光影', '下午三四点逆光，叶子透光最好看，机位在思南路东侧树下。'],
    ['16:30', '复兴公园收尾', '从街区北口出来就是复兴公园，免费，坐一会儿再走。']
  ]
,
  shanghaizhongxin: [
    ['15:40', '地铁到陆家嘴', '2 号线陆家嘴站 6 号口出，走 8 分钟到上海中心西门，B1 安检。'],
    ['16:00', '上 118 层', '高速电梯 55 秒；先找一个靠西的窗位，日落方向就在那儿。'],
    ['{sunset-20}', '白天转夜景', '日落前 20 分钟是最值钱的窗口：天还没黑、楼已经亮灯。'],
    ['{blue}', '拍外滩灯带', '蓝调只有二十分钟，先把机位定死：窗边、镜头贴玻璃。'],
    ['{light}', '亮灯后再拍一次灯带', '入夜后灯带最满，这时候窗边几乎没人抢位，慢慢拍。'],
    ['19:30', '下楼吃饭', 'L+Mall 人均 ¥60–150；想省钱就 B2 快餐。'],
    ['20:30', '陆家嘴地面 · 仰拍三件套', '出塔往北 5 分钟到三件套之间的街口，蹲到地面抬头拍；和塔上完全两个味道。']
  ],
  xintiandi: [
    ['15:30', '地铁到新天地', '10 / 13 号线新天地站 6 号口出，往北 5 分钟进太仓路。'],
    ['15:50', '砖拱门', '阴天或傍晚光比小，砖墙的质感最准；门洞有人进出就等一下。'],
    ['16:20', '主弄堂纵深', '白天先拍形，晚上还要回来拍灯。'],
    ['17:00', '一大会址', '兴业路 76 号，免费但要预约，17:00 闭馆前留 40 分钟。'],
    ['18:00', '南里吃晚饭', '南里 B2 人均 ¥50–80；18:30 后选择变少。'],
    ['{light}', '弄堂灯亮起来', '壁灯是暖黄，砖墙在灯下有层次；21 点后人少，最出片。'],
    ['21:30', '支弄灯笼巷', '抬头看灯笼，别站到店铺门槛上。']
  ],
  sihang: [
    ['09:30', '地铁到曲阜路', '8 / 12 号线曲阜路站 2 号口出，往北 8 分钟过西藏北路桥。'],
    ['09:50', '西墙正面 · 晋元纪念广场', '上午侧光会把弹孔打出来；墙前地面嵌着「晋元纪念广场」石碑，碑、墙、天可以叠成一张。墙前有人献花，绕开。'],
    ['10:20', '进纪念馆', '要预约、周一闭馆；馆内一层有一封谢晋元的家书，值得看。'],
    ['11:30', '西墙斜角近拍', '贴着墙斜拍，弹孔的高低层次才出来。'],
    ['12:00', '过桥看整体', '西藏北路桥上回看，仓库、河、背后的高楼在一个画面。'],
    ['12:30', '大悦城吃饭', '往南步行 12 分钟，人均 ¥60–120。']
  ],
  xujiahui: [
    ['09:30', '地铁到徐家汇', '1 / 9 / 11 号线徐家汇站 10 号口，往西 5 分钟到蒲西路。'],
    ['09:45', '教堂正面', '上午顺光，红砖最准；教堂 09:00 开门，先在外面拍再进去。'],
    ['10:30', '教堂内部', '弥撒时段不对游客开放；进堂要安静、关闪光。'],
    ['11:20', '徐家汇公园草坪', '从公园看教堂和背后的新楼，草坪不能踩，站石台上拍。'],
    ['12:00', '书院咖啡 / 美罗城', '书院咖啡人均 ¥40–60；想多吃就去美罗城 B1。'],
    ['15:00', '书院三楼露台', '下午侧光，红砖双塔 + 玻璃双塔同框；位子少要等。'],
    ['16:00', '书院一楼中庭', '从三楼下来，中庭长桌通到底，回廊俯拍最稳；馆内要安静、别摆大动作。'],
    ['17:00', '往衡山路', '出书院往东到衡山路，梧桐道走一段收尾。']
  ],
  zhonghuayishugong: [
    ['10:00', '地铁到中华艺术宫', '8 号线 3 号口出，正对世博轴广场。'],
    ['10:10', '广场正视斗拱', '上午光比小，红色最准；蹲低仰拍一点，斗拱层数才压得住。'],
    ['10:40', '进馆看常设展', '49 米层和 0 米层最值得看；0 米层大厅灰墙配红展墙、地面反光，是馆内最好拍的机位。常设展免费，扫码登记。'],
    ['12:00', '世博源吃饭', '往南 10 分钟，人均 ¥60–120。'],
    ['13:30', '檐下拍特写', '贴着建筑仰拍横梁，阴天或散射光最稳。'],
    ['16:30', '世博源一侧街景', '下午四点侧光，建筑和街道一起入画。'],
    ['{light}', '亮灯后再拍一张', '夜里中国红更沉，广场上人少。']
  ],
  dongwuyuan: [
    ['08:30', '地铁到上海动物园', '10 号线 1 号口出，出站就是大门；开园后半小时人最少。'],
    ['09:00', '大熊猫馆', '上午熊猫最活跃，隔着玻璃拍要贴住玻璃。'],
    ['09:40', '食草区', '长颈鹿和羚羊在一片围场，围栏木桩可以当前景。'],
    ['10:30', '长颈鹿投喂台', '投喂时段最有戏，一家三口同框就看这几分钟。'],
    ['12:00', '园内快餐 / 自带干粮', '园内人均 ¥40–60、选择少；带孩子的建议自带。'],
    ['13:30', '灵长类与鸟区', '沿环形主路走，树荫最密的一段在这里。'],
    ['15:00', '火烈鸟池', '园里颜色最跳的一块，水里还有倒影；围栏外靠边站，长焦从侧面拍。'],
    ['16:00', '主路收尾', '老梧桐这条路是园里最好看的一段，出园就是地铁。']
  ],
  taishixiaozhen: [
    ['09:30', '9 号线到松江大学城', '1 号口出，往北 100 米坐有轨电车 T2（仓华路方向），泰晤士小镇西站下车，站对面就是入口。'],
    ['10:00', '南门白钟楼', '门口「I ❤ THAMES」立体字，这时候几乎没人，先拍一张。'],
    ['10:20', '天主堂草坪', '上午顺光，尖顶和十字架最清楚；草坪不能踩，站步道上拍。'],
    ['11:00', '石板商业街', '尽头正对尖顶，斜光时石板纹理最好看；走中间回头拍。'],
    ['11:40', '街角路牌', '树影落在红砖墙上，抬头指一下牌子上的街名。'],
    ['12:10', '商业街午饭', '意面、披萨、咖啡，人均 ¥60–100；12 点后要等位，早点进去。'],
    ['14:00', '钟书阁', '二楼镜面天花 + 白书架，刚过午最空；店内不能大声、不能架三脚架。'],
    ['15:30', '往水边收尾', '往北走到水边回看整片红屋顶；16:30 前坐电车回地铁。']
  ]
};


Object.assign(PLANS, {
  "laochangfang": [
    [
      "09:30",
      "地铁到海伦路",
      "4 / 10 号线海伦路站 2 号口出，沿沙泾路往北走 10 分钟。工作日上午人最少。"
    ],
    [
      "10:00",
      "外立面绕一圈",
      "从街角看整个方盒子，镂空花格窗是最容易忽略的细节。绕到西侧坡道入口进去。"
    ],
    [
      "10:20",
      "中心圆中庭",
      "上午光从天窗斜射下来，正落在伞形柱上。这一张是这栋楼的招牌，先拍。"
    ],
    [
      "11:00",
      "廊桥交叠",
      "西北角的上下两层桥，侧光时结构最清楚；人少，可以慢慢等空镜。"
    ],
    [
      "11:40",
      "四川北路吃生煎",
      "出园区往南 15 分钟，老式生煎铺子扎堆，人均二十出头。"
    ],
    [
      "13:00",
      "伞形柱列",
      "下午侧逆光，每根柱帽都有一道亮边。沿着柱列走一遍。"
    ],
    [
      "14:30",
      "四楼空中舞台",
      "玻璃舞台和圆形钢架穹顶，建筑结构控会在这里待很久。"
    ],
    [
      "15:30",
      "园区咖啡",
      "楼里坐一会儿，等下午的拍摄团队散场。"
    ],
    [
      "16:30",
      "出园",
      "离海伦路站步行 10 分钟，还能接一个晚上市区景点。"
    ]
  ],
  "yangpubinjiang": [
    [
      "09:30",
      "地铁到杨树浦路",
      "4 号线杨树浦路站 2 号口，走到江边 15 分钟。"
    ],
    [
      "10:00",
      "毛麻仓库",
      "红砖老厂房，这一段工业遗存的起点，先建立尺度感。"
    ],
    [
      "10:40",
      "绿之丘正面",
      "上午顺光，整栋楼的横向楼层线和顶上环形步道最清楚。"
    ],
    [
      "11:30",
      "螺旋坡道上去",
      "绕到顶层，环形步道悬在江面上，正对杨浦大桥。"
    ],
    [
      "12:30",
      "渔人码头午饭",
      "杨树浦路 1088 号，江边一排餐厅，人均 50–120。"
    ],
    [
      "14:00",
      "滨江步道",
      "往东走或骑车，一路是系缆桩、输煤栈桥和旧码头。"
    ],
    [
      "15:30",
      "杨浦大桥下",
      "桥墩的尺度最适合拍人小景大的一张。"
    ],
    [
      "{sunset-40}",
      "回绿之丘占位",
      "对岸灯光开始亮，环形步道是最佳机位，去晚了没位置。"
    ],
    [
      "{blue}",
      "蓝调拍楼体",
      "楼层灯一层层亮起，长曝能把灯线拉成暖色。"
    ]
  ],
  "xuhuibinjiang": [
    [
      "10:00",
      "地铁到云锦路",
      "11 号线云锦路站 2 号口出，走 15 分钟到龙美术馆。"
    ],
    [
      "10:20",
      "龙美术馆伞拱",
      "上午顺光，伞拱的阴影和旁边锈掉的煤漏斗同框，是西岸最经典的一张。"
    ],
    [
      "11:00",
      "煤漏斗卸载桥",
      "走到桥下仰头看钢架，1950 年代的运煤设施原样保留。"
    ],
    [
      "11:40",
      "馆内看展（可选）",
      "展览约 ¥100，学生凭证有优惠；不看展就在门前碎拼绿地拍。"
    ],
    [
      "13:00",
      "西岸凤巢午饭",
      "传媒港一带的商场 B1，人均 40–80，比江边餐厅便宜。"
    ],
    [
      "14:30",
      "油罐艺术中心",
      "五个白罐子立在草坡上，罐体的圆窗排成斜线。"
    ],
    [
      "15:30",
      "江边跑道",
      "两公里跑道和骑行道，傍晚跑步的人比游客多。"
    ],
    [
      "{sunset-30}",
      "草坡拍油罐日落",
      "压低机位，让白罐体占满上半张，人只占右下角。"
    ],
    [
      "18:00",
      "% Arabica 收尾",
      "江边咖啡，落地窗正对江面，人均 40 左右。"
    ]
  ],
  "xinchang": [
    [
      "08:00",
      "早点出门",
      "16 号线新场站，单程约 70 分钟；出站坐公交 2 站或打车十几块到古镇。"
    ],
    [
      "09:00",
      "牌楼进老街",
      "从海泉街牌楼往里走，早上有人洗菜晒被子，这才是活着的古镇。"
    ],
    [
      "09:10",
      "洪福桥",
      "上午人最少，桥洞和水里的倒影能拼成整圆。"
    ],
    [
      "10:00",
      "老街中段 吃豆腐花",
      "豆张记鸡汤豆腐花，一碗十来块，配一副烧卖正好。"
    ],
    [
      "11:00",
      "千秋桥",
      "浦东现存最古老单孔石拱桥，白天看桥联和石刻。"
    ],
    [
      "11:40",
      "海棠糕",
      "老街现做，豆沙馅、表面焦糖芝麻，趁热吃。"
    ],
    [
      "13:00",
      "南山桥水弄堂",
      "两条水道夹一排白墙，巷子窄得只能过一个人。"
    ],
    [
      "14:30",
      "张宅、郑宅",
      "单独收费十几块，木雕值得进去看一眼。"
    ],
    [
      "{sunset-60}",
      "河湾垂柳",
      "镇南河道拐弯处，垂柳压到水面，傍晚光最暖。"
    ],
    [
      "{light}",
      "千秋桥夜景",
      "灯笼亮起，下到桥下水埠仰拍，桥拱和红灯笼一起收。"
    ]
  ]
});

function planDayHTML(s){
  const arr = PLANS[s.id];
  if(!arr) return '<p>加入清单后，可自行安排游览时间。</p>';
  const items = arr.map(function(x){
    const t = x[0].indexOf('{') > -1 ? timeFmt(x[0]) : x[0];
    return '<li><time>' + t + '</time><div><h5>' + x[1] + '</h5><p>' + x[2] + '</p></div></li>';
  }).join('');
  const m = s.meta;
  const t0 = arr[0][0].indexOf('{') > -1 ? timeFmt(arr[0][0]) : arr[0][0];
  const tl = arr[arr.length - 1][0].indexOf('{') > -1 ? timeFmt(arr[arr.length - 1][0]) : arr[arr.length - 1][0];
  const span = Math.round((toMin(tl.split('–')[0]) - toMin(t0.split('–')[0])) / 6) / 10;
  const sum = '从 ' + t0 + ' 到 ' + tl + '，约 ' + span + ' 小时（含吃饭和赶路，可自行压缩）· 门票 ¥' + m.price + ' · 餐费按人均 ¥' + MEAL.mid + ' 估 · 市内地铁约 ¥8–12';
  return '<p class="tl-sum">' + sum + '</p><ol class="tl">' + items + '</ol>';
}

const SHOT_TG_LABEL = { night:'夜景', sunset:'日落', arch:'建筑', rain:'雨天可拍' };
function srcHTML(s){
  const ref=s.reference, link=ref.source;
  return '<p class="source-note">门票、开放与交通 · '+esc(ref.period)+' 攻略资料 · '+(link?'<a href="'+esc(link[1])+'" target="_blank" rel="noopener noreferrer">'+esc(link[0])+' ↗</a>':'原始出处待补，请核对场馆公告')+'</p>';
}

const WX_KEY = 'shspots.wx';
const WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=31.233&longitude=121.475' +
  '&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,' +
  'precipitation_probability_max,sunrise,sunset&timezone=Asia%2FShanghai&forecast_days=7';
const WMO = {
  0:['晴','☀','sun'], 1:['少云','☀','sun'], 2:['多云','⛅','cloud'], 3:['阴','☁','overcast'],
  45:['雾','≡','overcast'], 48:['雾凇','≡','overcast'],
  51:['毛毛雨','☂','rain'], 53:['毛毛雨','☂','rain'], 55:['毛毛雨','☂','rain'],
  61:['小雨','☂','rain'], 63:['中雨','☂','rain'], 65:['大雨','☂','rain'],
  66:['冻雨','☂','rain'], 67:['冻雨','☂','rain'],
  71:['小雪','❄','snow'], 73:['中雪','❄','snow'], 75:['大雪','❄','snow'], 77:['雪粒','❄','snow'],
  80:['阵雨','☂','rain'], 81:['阵雨','☂','rain'], 82:['强阵雨','☂','rain'],
  95:['雷雨','⚡','storm'], 96:['雷雨','⚡','storm'], 99:['雷雨','⚡','storm']
};
const WX_ADVICE = {
  sun: '日落和蓝调都稳，外滩、陆家嘴、广富林屋顶这类对着天的地方最值得去。',
  cloud: '云把光散开，拍立面、街景、人像都不刺眼；晚霞要看云缝运气。',
  overcast: '阴天柔光，砖墙、梧桐、石库门的细节最清楚；天空发白，别指望晚霞。',
  rain: '雨天出倒影——陆家嘴环岛、田子坊石板路都靠这个；露天机位带伞，地面滑。',
  snow: '雪后的梧桐和石库门少见，值得跑一趟；路面滑，别穿平底皮鞋。',
  storm: '别去露天机位，改室内：上海博物馆、天文馆、辰山温室。'
};
const INDOOR = { museum: 1, tianwenguan: 1 };

function wmoOf(code){
  const v = WMO[code] || ['未知', '·', 'cloud'];
  return { label: v[0], sym: v[1], kind: v[2] };
}
function wxKind(code){ return wmoOf(code).kind; }
function todayStr(){return evToday();}
function wxData(){
  try{
    const c = JSON.parse(localStorage.getItem(WX_KEY) || 'null');
    if(!c || !validForecast(c.daily) || Date.now() - c.ts > 30 * 60 * 1000) return null;
    return c;
  }catch(e){ return null; }
}
function liveSunset(){
  const d = wxData();
  if(!d) return null;
  const i = d.daily.time.indexOf(todayStr());
  if(i < 0) return null;
  const t = d.daily.sunset[i];
  return t && t.length > 11 ? t.slice(11, 16) : null;
}
function dayLabel(k){
  return ['日', '一', '二', '三', '四', '五', '六'][k];
}
function wxBarInner(){
  const d = wxData();
  const t = monthTip();
  if(!d) return '<p class="wx-empty">天气暂不可用，日落按月份估算。 <button type="button" id="wxReload">重试</button></p>';
  const i = d.daily.time.indexOf(todayStr());
  const cells = d.daily.time.map(function(dt, k){
    const w = wmoOf(d.daily.weather_code[k]);
    const dow = dayLabel(new Date(dt + 'T00:00:00').getDay());
    return '<div class="wx-c' + (k === i ? ' today' : '') + '">' +
      '<span class="wx-d">' + (k === i ? '今天' : dt.slice(5).replace('-', '/')) + ' 周' + dow + '</span>' +
      '<span class="wx-i">' + w.sym + '<em>' + w.label + '</em></span>' +
      '<span class="wx-t"><b>' + Math.round(d.daily.temperature_2m_max[k]) + '°</b> / ' + Math.round(d.daily.temperature_2m_min[k]) + '°</span>' +
      '<span class="wx-p">雨 ' + d.daily.precipitation_probability_max[k] + '%</span>' +
      '<span class="wx-s">日落 ' + d.daily.sunset[k].slice(11, 16) + '</span>' +
    '</div>';
  }).join('');
  const cur = d.current ? ('现在 ' + Math.round(d.current.temperature_2m) + '°C · ' + wmoOf(d.current.weather_code).label) : '';
  const adv = i > -1 ? WX_ADVICE[wxKind(d.daily.weather_code[i])] : '';
  return '<div class="wx-h"><b>上海未来 ' + d.daily.time.length + ' 天</b><span>' + cur + '</span></div>' +
    '<div class="wx-row">' + cells + '</div>' +
    (adv ? '<p class="wx-adv"><b>今天适合</b>' + adv + '</p>' : '') +
    '<p class="wx-src"><a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> · 预报缓存 30 分钟 <button type="button" class="wx-reload" id="wxReload">刷新</button></p>';
}
function wxSpotInner(sid){
  const s = SPOTS.find(function(x){ return x.id === sid; });
  const d = wxData();
  if(!s || !d) return '';
  const i = d.daily.time.indexOf(todayStr());
  if(i < 0) return '';
  const kind = wxKind(d.daily.weather_code[i]);
  const rain = d.daily.precipitation_probability_max[i];
  const indoor = !!INDOOR[sid];
  let msg = '';
  if(indoor){
    msg = kind === 'rain' || kind === 'storm'
      ? '今天有雨（' + rain + '%），室内场馆不受影响，人还会少一些，正合适。'
      : '室内场馆：外头越阴越暗，里面反而越好拍；晴天的强光会让展柜玻璃反光更重。';
  } else if(kind === 'rain' || kind === 'storm'){
    msg = '今天降雨概率 ' + rain + '%，这处是露天机位，台阶和栏杆会湿滑。小雨可拍倒影，中雨以上建议改到室内景点。';
  } else if(kind === 'sun'){
    msg = '今天晴，日落 ' + d.daily.sunset[i].slice(11, 16) + '，蓝调 ' + monthTip().blue + '——正是这处最好的时段。';
  } else {
    msg = '今天' + wmoOf(d.daily.weather_code[i]).label + '，柔光拍细节稳，天空层次弱；想拍晚霞得等云缝。';
  }
  const w = wmoOf(d.daily.weather_code[i]);
  return '<div class="wx-spot-in"><span class="wx-i">' + w.sym + '</span><div><b>今天 ' + w.label +
    ' · ' + Math.round(d.daily.temperature_2m_max[i]) + '° / ' + Math.round(d.daily.temperature_2m_min[i]) + '° · 雨 ' + rain + '%</b>' +
    '<span>' + msg + '</span></div></div>';
}
function wxDay(di,date){
  const d = wxData();
  if(!d) return '';
  const key = date || TripTools.dateAt(evToday(),di);
  const i = d.daily.time.indexOf(key);
  if(i < 0) return '';
  const w = wmoOf(d.daily.weather_code[i]);
  const bad = w.kind === 'rain' || w.kind === 'storm';
  return '<span class="wx-mini' + (bad ? ' bad' : '') + '">' + w.sym + ' ' + w.label + ' ' +
    Math.round(d.daily.temperature_2m_max[i]) + '° · 雨 ' + d.daily.precipitation_probability_max[i] + '%</span>';
}
let wxPending=false;
function validForecast(d){
  const keys=['weather_code','temperature_2m_max','temperature_2m_min','precipitation_probability_max'];
  return !!d && Array.isArray(d.time) && d.time.includes(todayStr()) &&
    d.time.every((v,i)=>typeof v==='string' && typeof d.sunset?.[i]==='string' && keys.every(k=>Number.isFinite(d[k]?.[i])));
}
async function fetchWx(force=false){
  if(wxPending || (!force && wxData()))return;
  wxPending=true;
  const bar=document.getElementById('wxBar');
  if(bar)bar.textContent='正在读取上海天气…';
  try{
    const j=await getVisitJSON(WX_URL,6000);
    if(validForecast(j.daily))localStorage.setItem(WX_KEY, JSON.stringify({ts:Date.now(),daily:j.daily,current:j.current}));
  }catch(e){ /* Monthly sunset estimates remain usable. */ }
  finally{
    wxPending=false;
    const now=document.getElementById('wxBar');
    if(now)now.innerHTML=wxBarInner();
    const sp=document.getElementById('wxSpot');
    if(sp)sp.innerHTML=wxSpotInner(sp.dataset.sid);
  }
}
document.addEventListener('click',e=>{if(e.target.closest('#wxReload'))fetchWx(true);});
document.addEventListener('toggle',e=>{if(e.target.id==='forecast' && e.target.open)fetchWx();},true);

Object.assign(SHOTAVOID, {
  "laochangfang-0": "正午光斑最硬、反差大，阴天反而均匀更适合拍结构；中心圆四周都是坡道，站位只有中间一小块地。",
  "laochangfang-1": "廊桥是通道，一直有人过，等空镜要有耐心；桥面窄，别架三脚架挡路。",
  "laochangfang-2": "外圈地面是水磨石，反光会带进画面；下午屋里比屋外暗三档，别把柱子拍成黑块。",
  "laochangfang-3": "舞台台面是透明玻璃，穿裙子站上去要留神；有时被活动包场，上不去就改拍三楼廊桥。",
  "yangpubinjiang-0": "草坪有围栏不能踩，只能站步道上拍；周末坡道排队，正面反而没人。",
  "yangpubinjiang-1": "环形走道窄，只容两人并行，长焦要贴边站；江风大，帽子容易被吹进江里。",
  "yangpubinjiang-2": "楼层灯不是每天都全开，有活动才亮全；蓝调只有二十多分钟，提前到位别迟到。",
  "xuhuibinjiang-0": "广场是浅色混凝土，正午反光刺眼，人像容易过曝；伞拱下是阴影，测光要对着人。",
  "xuhuibinjiang-1": "桥下是泥地和碎石，别穿白鞋；仰拍时电线会进画面，蹲低一点能避开。",
  "xuhuibinjiang-2": "碎拼绿地不能踩，只能站在小径上；广场本身是平的，俯拍得找台阶或花坛边。",
  "xuhuibinjiang-3": "草坡坡度大，站不稳别穿高跟鞋；罐体是白色，晴天会把脸反得更白，补一档曝光。",
  "xinchang-0": "桥上一直有人过，节假日基本等不到空镜；对岸河埠头只有两级台阶，退的时候别掉水里。",
  "xinchang-1": "对岸是民居，别对着人家窗户拍；柳枝近景容易挡脸，往左偏半步就避开。",
  "xinchang-2": "灯笼不是每天都亮，节假日前才开；桥下水埠湿滑，晚上没有护栏。",
  "xinchang-3": "巷子里住着人，别大声喧哗；长焦压缩要退到巷口，退不出就改竖构图。"
});

function shotTags(sp, x){
  const txt = x[0] + ' ' + x[1] + ' ' + x[2];
  const t = [];
  if(/夜|亮灯|入夜|灯|\{night\}|\{light\}/.test(txt)) t.push('night');
  if(/日落|蓝调|傍晚|\{sunset\}|\{blue\}/.test(txt)) t.push('sunset');
  if(/建筑|楼|墙|立面|桁架|穹顶|塔|牌坊|网壳|殿|屋顶|结构|门|桥|石库/.test(txt)) t.push('arch');
  if(/馆内|中庭|室内|殿|温室|厅|廊|大堂/.test(txt)) t.push('rain');
  return t;
}

function renderDetail(id, focus){
  document.body.classList.add('is-detail');
  const i = SPOTS.findIndex(s => s.id === id);
  if(i < 0){ location.hash = '#/'; return; }
  const s = SPOTS[i];
  window.__curId = id;
  const prev = SPOTS[(i - 1 + SPOTS.length) % SPOTS.length];
  const next = SPOTS[(i + 1) % SPOTS.length];

  const facts = s.facts.map(f => '<div><dt>' + f[0] + '</dt><dd>' + f[1] + '</dd></div>').join('');

  const shots = s.shoot.map(function(x, k){
    const tg = shotTags(s, x);
    const av = SHOTAVOID[s.id + '-' + k];
    return '<li id="shot' + k + '" data-tg="' + tg.join(' ') + '">' +
      '<div class="shot-body">' +
        '<span class="priority '+(k===0?'must':'')+'">'+(k===0?'必拍机位':'备选机位')+'</span>' +
        '<span class="n">LOCATION ' + String(k + 1).padStart(2, '0') +
          (tg.length ? ' <em class="tg">' + tg.map(function(t){ return SHOT_TG_LABEL[t]; }).filter(Boolean).join(' · ') + '</em>' : '') + '</span>' +
        '<h3>' + x[0] + '</h3>' +
        '<p>' + x[1] + '</p>' +
        '<span class="time">' + timeFmt(x[2]) + '</span>' +
        '<div class="pose">' + figSvg(x[4]) +
          '<div class="pose-txt"><b>怎么摆</b>' + x[3] + '</div>' +
        '</div>' +
        (av ? '<div class="shot-avoid"><b>避坑</b>' + av + '</div>' : '') +
      '</div>' +
    '</li>';
  }).join('');
  const shotBar = '<div class="shot-f" role="group" aria-label="按拍摄题材筛选机位">' +
    [['all','全部机位'],['night','夜景'],['sunset','日落'],['arch','建筑'],['rain','雨天可拍']].map(function(p){
      return '<button type="button" class="fchip' + (p[0] === 'all' ? ' on' : '') + '" data-sf="' + p[0] + '">' + p[1] + '</button>';
    }).join('') + '</div>';

  const food = s.food.map(function(f, k){
    const fid = s.id + '-f' + (f[3]??(k + 1));
    return '<li id="food' + k + '"' + (f[2] ? '' : ' class="no-img"') + '>' +
      (f[2] ? '<div class="fimg">' + imgTag(f[2], s.name + ' · ' + f[0]) + '</div>' : '') +
      '<div><b>' + f[0] + '</b><span>' + f[1] + '</span>' +
        (FOODIS[fid] ? '<em class="fmeta">' + FOODIS[fid] + '</em>' : '') +
        foodRateHTML(fid) + '</div>' +
    '</li>';
  }).join('');
  const foodNote = s.foodNote ? '<p class="food-note">' + s.foodNote + '</p>' : '';
  const stay = s.stay.map(function(x, k){
    return '<li id="stay' + k + '">' +
      '<div class="stay-top"><b>' + x[0] + '</b><span class="lv">' + x[1] + '</span><em>' + x[3] + '</em></div>' +
      '<p>' + x[2] + '</p>' +
      '<div class="stay-cond">' + (x[4] || []).map(function(t){ return '<span>' + t + '</span>'; }).join('') + '</div>' +
      '<div class="stay-act">' +
        '<button type="button" class="book" data-book="' + k + '">订房 ▸</button>' +
        '<button type="button" class="copy" data-copy="' + x[0] + '">复制名称</button>' +
      '</div>' +
    '</li>';
  }).join('');
  const tips = s.tips.map(t => '<li>' + t + '</li>').join('');

  const credit = s.customCover ? '站点上传图片' : s.photo ? '<a href="credits.html#'+s.id+'">摄影 · '+esc(s.photo.artist)+' / '+esc(s.photo.license)+'</a>' : '主题插画 · 非实景';
  app.innerHTML =
    '<article class="detail">' +
      '<a class="back" href="#/">← 返回全部</a>' +
      '<figure class="hero-img">' +
        '<div class="g-track">' + imgTag(s.img,s.name+(s.customCover?'':s.photo?' · '+s.photo.title:' · 主题插画'),true) + '</div></figure>' +
      '<p class="cover-credit">'+credit+'</p>'+
      '<div class="spot-head">' +
        '<div class="sh-top">' +
          '<h1>' + s.name + '</h1>' +
          '<button class="fav-btn' + (isFav(s.id) ? ' on' : '') + '" data-fav="' + s.id + '">' +
            '<i>★</i><span>' + (isFav(s.id) ? '已在清单' : '加入清单') + '</span>' +
          '</button>' +
        '</div>' +
        '<div class="area">' + s.area + '</div>' +
        '<p class="tagline">' + s.tagline + '</p>' +
      '</div>' +
      '<dl class="facts">' + facts + '</dl>' + visitPanel(id) +
      '<div id="wxSpot" data-sid="' + s.id + '">' + wxSpotInner(s.id) + '</div>' +
      srcHTML(s) +
      alertHTML(s) +
      '<section class="block"><h2>这是什么地方</h2><p>' + s.intro + '</p></section>' +
      '<section class="block"><h2>照着走的一天</h2>' +
        '<p class="food-legend">日落为参考时间，括号内为人均费用。</p>' +
        planDayHTML(s) + '</section>' +
      '<section class="block"><h2>出片机位 · ' + s.shoot.length + ' 个</h2>' +
        (s.walk ? '<p class="walk-line"><b>怎么串起来走</b>' + s.walk + '</p>' : '') +
        winterTip() +
        '<p class="sun-tip">' + monthTip().m + ' 月：日落约 <b>' + monthTip().sunset + '</b>，蓝调窗口 <b>' + monthTip().blue + '</b>。文中「日落后 20 分钟」「蓝调」这类时段按这个月换算，其它月份按同样逻辑前后平移。</p>' +
        '<p class="fig-legend">每处配一张示意图：<b>方块</b>是摄影师站的位置和举机高度，<b>虚线</b>是镜头朝向；人形只表示站位和手腿动作，不是照片里的人。</p>' +
        (shots?shotBar + '<ol class="shots">' + shots + '</ol>':'<p>本站还未收录此处机位，欢迎在评价中分享拍摄建议。</p>')+'</section>' +
      '<section class="block"><h2>附近吃什么</h2>' +
        '<p class="food-legend">每条都能点星星打分，打过分的会留在这里（仅自己可见）；想补一句话点“改”。</p>' +
        foodNote + '<ul class="food">' + food + '</ul></section>' +
      '<section class="block"><h2>可以住哪儿</h2>' +
        '<p class="food-note">价位是平日参考，随季节、房型和平台浮动，以实时价格为准。</p>' +
        '<p class="stay-legend">点「订房」给出携程 / 美团 / 飞猪三个入口，都带着酒店名直达搜索结果；本站不存库存、不编价格，房态以平台页面为准。</p>' +
        '<ul class="stay">' + stay + '</ul></section>' +
      '<section class="block warn"><h2>先知道这些</h2><ul>' + tips + '</ul></section>' +
      '<section class="block rate" id="rateBlock"></section>' +
      '<nav class="pager">' +
        '<a href="#/spot/' + prev.id + '"><span class="k">上一处</span><span class="v">' + prev.name + '</span></a>' +
        '<a href="#/spot/' + next.id + '"><span class="k">下一处</span><span class="v">' + next.name + '</span></a>' +
      '</nav>' +
    '</article>';

  fillRate(s.id);
  Community.reviews(s.id);
  bindFoodRates(app);
  bindBook(app, s);

  const fb = app.querySelector('.fav-btn');
  if(fb) fb.setAttribute('aria-pressed',String(isFav(id)));
  if(fb) fb.addEventListener('click', function(){
    const on = toggleFav(fb.dataset.fav);
    const now = on.indexOf(fb.dataset.fav) > -1;
    fb.setAttribute('aria-pressed',String(now));
    fb.classList.toggle('on', now);
    fb.querySelector('span').textContent = now ? '已在清单' : '加入清单';
  });

  loadNotice(app);
  window.scrollTo(0, 0);
  if(focus) window.__focusId = focus;
  const wantFocus = focus || window.__focusId || '';
  if(wantFocus) setTimeout(function(){
    focusEl(wantFocus);
    setTimeout(function(){ if(window.__focusId === wantFocus) window.__focusId = ''; }, 1400);
  }, 180);
}

function route(){
  const m = location.hash.match(/^#\/spot\/([a-zA-Z][a-zA-Z0-9]*)(?:\?f=([a-zA-Z0-9]+))?/);
  if(m){ window.__focusId = m[2] || ''; renderDetail(m[1], m[2] || ''); }
  else if(location.hash.indexOf('#/plan') === 0){ renderPlan(); }
  else if(location.hash.indexOf('#/stay') === 0){ renderStay(); }
  else if(location.hash.indexOf('#/events') === 0){
    const id=new URLSearchParams(location.hash.split('?')[1]||'').get('item');
    if(id)state.ev='all';
    renderEvents();
    const item=id&&document.getElementById('agenda-'+id);
    if(item){item.open=true;requestAnimationFrame(()=>item.scrollIntoView({block:'center'}));}
  }
  else { renderHome(); }
  syncPlanCount();
}

(function(){
  const mq = document.getElementById('mq');
  mq.addEventListener('input', function(){ state.q = mq.value; });
  mq.addEventListener('keydown', function(e){
    if(e.key !== 'Enter'||e.isComposing) return;
    const q = mq.value.trim();
    state.q = q;
    if(location.hash !== '#/' && location.hash !== ''){ location.hash = '#/'; }
    setTimeout(function(){
      const i = document.getElementById('q');
      if(i){ i.value = q; i.focus(); i.dispatchEvent(new Event('input')); }
    }, 80);
  });
})();

document.getElementById('app').addEventListener('click', function(e){
  const starter = e.target.closest('#buildStarterPlan');
  if(starter){
    const interests = Array.prototype.slice.call(document.querySelectorAll('[data-starter-interest]:checked')).map(function(x){ return x.getAttribute('data-starter-interest'); });
    if(!interests.length){ alert('请至少选择一种旅行兴趣。'); return; }
    const count = buildStarterPlan({
      days: document.getElementById('starterDays').value,
      pace: document.getElementById('starterPace').value,
      meal: document.getElementById('starterMeal').value,
      companion: document.getElementById('starterCompanion').value,
      interests: interests
    });
    renderPlan();
    return;
  }
  const info=e.target.closest('[data-place]');
  if(info){ showPlace(info.dataset.place); return; }
  const add=e.target.closest('[data-trip-add]');
  if(add){
    const day=Number(add.parentNode.querySelector('select').value);
    try{ addTripStop(add.dataset.tripAdd,day); }
    catch(err){ alert('未能保存，请检查浏览器的本地存储设置。'); return; }
    if(add.closest('dialog')){
      add.closest('dialog').close();
      if(location.hash.indexOf('#/plan')===0) renderPlan();
      else location.hash='#/plan';
      return;
    }
    if(location.hash.indexOf('#/plan')===0) renderPlan();
    else {
      const link=document.createElement('a');
      link.href='#/plan';
      link.textContent='已加入第 '+(day+1)+' 天 · 查看行程 →';
      add.parentNode.replaceWith(link);
      link.focus();
    }
    return;
  }
  const remove=e.target.closest('[data-trip-remove]');
  if(remove){
    const id=remove.dataset.tripRemove;
    if(onlineStop(id) && isFav(id)){
      toggleFav(id);
      const st=planState();
      st.alloc=st.alloc.map(function(d){ return d.filter(function(x){ return x!==id; }); });
      if(st.itemNotes) delete st.itemNotes[id];
      savePlan(st);
      renderPlan();
    }
    return;
  }
  const wf = e.target.closest('[data-wfav]');
  if(wf){
    const it = (window.__webFeats || [])[+wf.dataset.wfav];
    if(it){ wf.textContent = toggleWebFav(it) ? '已收藏' : '收藏'; }
    return;
  }
  const wd = e.target.closest('[data-wdel]');
  if(wd){
    const list = webFavs();
    list.splice(+wd.dataset.wdel, 1);
    saveWebFavs(list);
    renderPlan();
  }
});
window.addEventListener('hashchange', route);
document.getElementById('footStat').textContent = SPOTS.length + ' 处 · ' +
  SPOTS.reduce(function(a,x){ return a + x.shoot.length; }, 0) + ' 个机位 · 上海';


window.addEventListener('beforeprint',()=>{
  document.querySelectorAll('.spot-fold:not([open]),.plan-fold:not([open])').forEach(d=>{d.dataset.forPrint='1';d.open=true;});
});
window.addEventListener('afterprint',()=>{
  document.querySelectorAll('[data-for-print]').forEach(d=>{d.open=false;delete d.dataset.forPrint;});
});
