import pandas as pd, json, os
R='/home/claude/data_raw/'
def daily(f):
    d=pd.read_csv(R+f,encoding='utf-8-sig'); d['날짜']=pd.to_datetime(d['날짜']); return d.set_index('날짜')['종가']
def monthly(f,col):
    d=pd.read_csv(R+f,encoding='utf-8-sig'); d['날짜']=d['날짜'].astype(str); return d.set_index('날짜')[col]
kospi=daily('10_코스피_1998-2026.csv'); kosdaq=daily('28_코스닥_1998-2026.csv')
k200=daily('26_코스피200_1998-2025.csv'); kodex=daily('27_KODEX200_2002-2025.csv'); lev=daily('17_KODEX레버리지_2010-2025.csv')
ST={'samsung':'01_삼성전자_1998-2025.csv','hyundai':'02_현대차_1998-2013.csv','kakao':'03_카카오_1999-2025.csv','solborn':'04_솔본_1999-2007.csv',
    'hhi':'05_HD한국조선해양_2004-2013.csv','oci':'06_OCI홀딩스_2004-2013.csv','shinpoong':'07_신풍제약_2016-2025.csv','ecopro':'08_에코프로_2016-2025.csv','hmm':'09_HMM_2016-2025.csv'}
stk={k:daily(v) for k,v in ST.items()}
dep=monthly('11_예금금리_1998-2026.csv','정기예금(연%)'); sav=monthly('25_적금금리_1998-2026.csv','정기적금(연%)')
loan=monthly('12_가계대출금리_1998-2026.csv','가계대출(연%)'); cpi=monthly('13_소비자물가지수_1998-2026.csv','총지수(2020=100)')
fx=monthly('16_원달러환율_1998-2026.csv','원/달러 월평균(원)'); gold=monthly('18_국제금가격_1998-2026.csv','금(원/g)')
bd=pd.read_csv(R+'24_채권금리4종_1998-2026.csv',encoding='utf-8-sig'); bd['날짜']=bd['날짜'].astype(str); bd=bd.set_index('날짜')
# salary (net, Notion 1-2 table)
NET={1998:898393,1999:930778,2000:1000065,2001:1044397,2002:1166774,2003:1240395,2004:1302152,2005:1408058,2006:1492308,2007:1577949,2008:1662754,2009:1705190,2010:1750529,2011:1845630,2012:1913015,2013:1962006,2014:2094503,2015:2060224,2016:2113949,2017:2159546,2018:2263918,2019:2349579,2020:2389575,2021:2436890,2022:2577313,2023:2745978,2024:2808413,2025:2919642}
one=pd.read_csv(R+'23_1인가구생활비_2006-2025.csv',encoding='utf-8-sig').set_index('연도')['1인가구 소비지출(원)'].to_dict()
young=pd.read_csv(R+'23_젊은가구생활비_1998-2025.csv',encoding='utf-8-sig').set_index('연도')['39세이하 소비지출(원)'].to_dict()
cpiy={}
for k,v in cpi.items(): cpiy.setdefault(int(k[:4]),[]).append(v)
cpiy={y:sum(v)/len(v) for y,v in cpiy.items()}
LIV=dict(one)
LIV[2017]=one[2016]+(one[2019]-one[2016])/3; LIV[2018]=one[2016]+2*(one[2019]-one[2016])/3
L05=one[2006]*cpiy[2005]/cpiy[2006]; LIV[2005]=L05
for y in range(1998,2005): LIV[y]=L05*young[y]/young[2005]
LIV={y:round(v) for y,v in sorted(LIV.items())}
SC={'S1':(1998,2007,{'A반도체':'samsung','B자동차':'hyundai','C인터넷':'solborn','D포털':'kakao'}),
    'S2':(2004,2013,{'A반도체':'samsung','B자동차':'hyundai','E조선':'hhi','F태양광':'oci'}),
    'S3':(2016,2025,{'A반도체':'samsung','G플랫폼':'kakao','H제약':'shinpoong','I배터리':'ecopro','J해운':'hmm'})}
def last_on_or_before(s,ts):
    s2=s[s.index<=ts]; return (None if s2.empty else s2.iloc[-1])
def nz(v,nd=2):
    if v is None or pd.isna(v): return None
    return round(float(v),nd)
out={}
for sc,(y0,y1,names) in SC.items():
    months=[]
    for y in range(y0,y1+1):
        for m in range(1,13):
            key=f'{y}-{m:02d}'
            kd=kospi[(kospi.index.year==y)&(kospi.index.month==m)]
            last=kd.index[-1]
            row={'ym':key,'date':last.strftime('%Y-%m-%d'),'kospi':nz(kd.iloc[-1]),
                 'kosdaq':nz(kosdaq[(kosdaq.index.year==y)&(kosdaq.index.month==m)].iloc[-1]),
                 'k200':nz(last_on_or_before(k200,last)),
                 'kodex200':nz(kodex[(kodex.index<=last)].iloc[-1],0) if last>=kodex.index[0] else None,
                 'lev':nz(lev[(lev.index<=last)].iloc[-1],0) if last>=lev.index[0] else None,
                 'stocks':{},
                 'gold_g':nz(gold.get(key),0),'fx':nz(fx.get(key)),
                 'dep':nz(dep.get(key)),'sav':nz(sav.get(key)),'loan':nz(loan.get(key)),'cpi':nz(cpi.get(key),3),
                 'bond':{'gov3':nz(bd.loc[key,'국고채3년(연%)']),'gov10':nz(bd.loc[key,'국고채10년(연%)']),'aa3':nz(bd.loc[key,'회사채3년AA-(연%)']),'bbb3':nz(bd.loc[key,'회사채3년BBB-(연%)'])},
                 'salary':NET[y],'living':LIV[y]}
            for nm,code in names.items():
                s=stk[code]
                if last<s.index[0] or last>s.index[-1]+pd.Timedelta(days=10): row['stocks'][nm]=None
                else: row['stocks'][nm]=nz(s[s.index<=last].iloc[-1],0)
            months.append(row)
    out[sc]={'start':y0,'end':y1,'stocks':names,'months':months}
json.dump(out,open('/home/claude/site/data/months.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump({'salary_net':NET,'living':LIV},open('/home/claude/build/income.json','w'),ensure_ascii=False,indent=1)
print({y:LIV[y] for y in (1998,2005,2006,2016,2017,2018,2019,2025)})
for sc in out: print(sc,len(out[sc]['months']),out[sc]['months'][0]['date'],out[sc]['months'][-1]['date'])
