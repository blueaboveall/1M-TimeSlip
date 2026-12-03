import pandas as pd, json
exec(open('/home/claude/build/prices.py').read().split("SC={")[0])  # reuse loaders
SC={'S1':{'A반도체':'samsung','B자동차':'hyundai','C인터넷':'solborn','D포털':'kakao'},
    'S2':{'A반도체':'samsung','B자동차':'hyundai','E조선':'hhi','F태양광':'oci'},
    'S3':{'A반도체':'samsung','G플랫폼':'kakao','H제약':'shinpoong','I배터리':'ecopro','J해운':'hmm'}}
CORE={'S1':[('1999-12-15','S1-07','up'),('2000-03-10','S1-08','up'),('2001-09-12','S1-13','down'),('2005-02-25','S1-18','up'),('2006-05-09','S1-90','up'),('2007-08-16','S1-20','down')],
      'S2':[('2007-07-25','S2-05','up'),('2007-10-31','S2-07','up'),('2008-09-16','S2-09','down'),('2011-04-29','S2-17','up'),('2012-10-17','S2-21b','down'),('2013-06-24','S2-22','down')],
      'S3':[('2020-09-18','S3-13','up'),('2021-01-07','S3-15','up'),('2023-07-26','S3-21','both'),('2024-08-05','S3-22','down'),('2025-10-27','S3-25','up')]}
stages=json.load(open('/home/claude/build/stages.json'))
M=json.load(open('/home/claude/site/data/months.json'))
def r(v,n=2): return None if v is None or pd.isna(v) else round(float(v),n)
def weeks_of(ym):
    y,m=map(int,ym.split('-'))
    days=kospi[(kospi.index.year==y)&(kospi.index.month==m)].index
    wk={}
    for d in days: wk.setdefault(d.isocalendar()[:2],[]).append(d)
    return [v[-1] for k,v in sorted(wk.items())]
out={}
for sc,names in SC.items():
    mo={x['ym']:x for x in M[sc]['months']}
    peaks={}  # running peak at each month start (month-end basis)
    peak=None
    for x in M[sc]['months']:
        peaks[x['ym']]=peak
        if peak is None or x['kospi']>peak: peak=x['kospi']
    pauses=[]
    for ym,levels,dd,_ in stages[sc]:
        pauses.append({'ym':ym,'kind':'drop','levels':levels,'peak':peaks[ym]})
    for date,eid,dirn in CORE[sc]:
        pauses.append({'ym':date[:7],'kind':'event','event':eid,'dir':dirn,'date':date})
    pauses.sort(key=lambda p:p['ym'])
    yms=sorted(set(p['ym'] for p in pauses))
    weekly={}
    for ym in yms:
        ws=[]
        for i,d in enumerate(weeks_of(ym)):
            row={'w':i+1,'date':d.strftime('%Y-%m-%d'),'kospi':r(kospi[d]),'kosdaq':r(kosdaq[kosdaq.index<=d].iloc[-1]),
                 'k200':r(k200[k200.index<=d].iloc[-1]) ,'kodex200':r(kodex[kodex.index<=d].iloc[-1],0) if d>=kodex.index[0] else None,
                 'lev':r(lev[lev.index<=d].iloc[-1],0) if d>=lev.index[0] else None,'stocks':{}}
            for nm,code in names.items():
                s=stk[code]; row['stocks'][nm]=None if d<s.index[0] else r(s[s.index<=d].iloc[-1],0)
            ws.append(row)
        weekly[ym]=ws
    # locate pause week
    for p in pauses:
        ws=weekly[p['ym']]
        if p['kind']=='event':
            p['week']=next(w['w'] for w in ws if w['date']>=p['date'])
        else:
            thr=min(p['levels'])  # deepest level hit this month
            first=min(p['levels'],key=abs)
            p['week']=next((w['w'] for w in ws if (w['kospi']/p['peak']-1)*100<=first),len(ws))
    out[sc]={'pauses':pauses,'weekly':weekly}
    print(sc,len(pauses),'pauses; weekly months',len(weekly))
    for p in pauses: print('  ',p['ym'],p['kind'],p.get('levels',p.get('event')),'week',p['week'],'/',len(weekly[p['ym']]))
json.dump(out,open('/home/claude/site/data/pauses.json','w'),ensure_ascii=False,separators=(',',':'))
