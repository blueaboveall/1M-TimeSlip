import json
M=json.load(open('/home/claude/site/data/months.json'))
res={}
for sc,d in M.items():
    peak=None; hit=set(); ev=[]
    for r in d['months']:
        k=r['kospi']
        if peak is None or k>peak: peak=k; hit=set(); continue
        dd=(k/peak-1)*100
        lv=[l for l in range(10,100,10) if dd<=-l and l not in hit]
        if lv:
            for l in lv: hit.add(l)
            ev.append((r['ym'],[-l for l in lv],round(dd,1),r['date']))
    res[sc]=ev
    print(sc,' / '.join(f"{e[0][2:].replace('-','.')} {'·'.join(str(x) for x in e[1])} ({e[2]}%)" for e in ev))
json.dump(res,open('/home/claude/build/stages.json','w'))
