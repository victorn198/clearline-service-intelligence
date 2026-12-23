"""Independent complaint-level reference: no application SQL or production metric constants."""
from __future__ import annotations
from collections import Counter
from datetime import date,datetime,timedelta
import argparse,csv,gzip,hashlib,importlib.util,json,math,sqlite3,subprocess,sys
from pathlib import Path
from tempfile import TemporaryDirectory
import duckdb
ROOT=Path(__file__).resolve().parents[1];AUD=ROOT/'audit';DATA=ROOT/'public/data'
RULES=json.loads((AUD/'stakeholder_rules.v1.json').read_text())
CASES=[('all','','',''),('3','','',''),('1','','',''),('3','','','CA'),('all','','','XX'),('1','Not a product','','')]

class Drift(ValueError):pass

def eq(key,got,want):
    ok=(isinstance(got,(int,float)) and math.isclose(got,want,rel_tol=1e-12,abs_tol=1e-12)) if isinstance(want,float) else got==want
    if not ok:raise Drift(f'{key}: observed {got!r}, expected {want!r}')

def ratio(a,b):return a/b if b else None

def summary(rows):
    n=len(rows); known=sum(x[5] in (0,1) for x in rows);yes=sum(x[5]==1 for x in rows)
    money=sum((x[4] or '').strip().casefold()==RULES['monetary']['match_after_trim_and_casefold'] for x in rows)
    stats={'complaints':n,'timely_known':known,'timely_unknown':n-known,'untimely':known-yes,'timely':ratio(yes,known),'relief_count':money,'relief':ratio(money,n),'narratives':ratio(sum(x[6] for x in rows),n)}
    pairs=Counter((x[2],x[1]) for x in rows); ctx={'company_product_pairs':len(pairs)}
    for cutoff in (25,50,100,250,1000):
        accepted=[v for v in pairs.values() if v>=cutoff]
        ctx[f'sample_pairs_{cutoff}']=len(accepted);ctx[f'sample_rows_{cutoff}']=sum(accepted)
    return stats,ctx

def oracle(rows,scopes):
    lo=min(x[0] for x in rows);hi=max(x[0] for x in rows);result=[]
    for period,product,company,state in scopes:
        k=(hi-lo).days+1 if period=='all' else int(period)
        scoped=[r for r in rows if (not product or r[1]==product) and (not company or r[2]==company) and (not state or r[3]==state)]
        now,ctx=summary([r for r in scoped if 0<=(hi-r[0]).days<k])
        avail=period!='all' and hi-timedelta(days=2*k-1)>=lo
        prior=summary([r for r in scoped if k<=(hi-r[0]).days<2*k])[0] if avail else {}
        result.append((now,prior,ctx,avail))
    return result

def observe(module,db,scopes):
    p=subprocess.run(['node',str(AUD/'query-ui.mjs'),str(module),str(db),json.dumps(scopes)],capture_output=True,text=True,check=True)
    return json.loads(p.stdout)

def reconcile(got,want):
    eq('SCOPES',len(got),len(want))
    for i,(entry,(now,prior,ctx,avail)) in enumerate(zip(got,want,strict=True)):
        eq(f'SCOPE/{i}/prior available',entry['canCompare'],avail)
        for name,expected in [('now',now),('prior',prior),('ctx',ctx)]:
            for field,v in expected.items():eq(f'C-RELIEF/C-TIME/C-COVER scope={i}/{name}.{field}',entry[name].get(field),v)

def unpack(data,tmp):
    p=tmp/'ui.sqlite';p.write_bytes(gzip.decompress((data/'complaints-browser.bin').read_bytes()));return p

def released(tmp):
    for filename,digest in RULES['hashes'].items():eq('SOURCE '+filename,hashlib.sha256((DATA/filename).read_bytes()).hexdigest(),digest)
    # Read base label and flag, not prepared monetary_relief values, rates or numerators.
    con=duckdb.connect(); rows=con.read_parquet(str(DATA/'mart_complaints.parquet')).project('received_date,product,company,state,company_response,timely,has_narrative').fetchall()
    db=unpack(DATA,tmp);scopes=CASES[:]
    # A real company/product combination, tested after both filters instead of relying on display rank.
    first=next(r for r in rows if r[1] and r[2] and r[3]=='CA')
    scopes.append(('3',first[1],first[2],'CA'))
    want=oracle(rows,scopes);reconcile(observe(ROOT/'src/martQuery.ts',db,scopes),want)
    # Every classified source row and all 103 company-product rates must match independent label sums.
    labels=RULES['monetary']['match_after_trim_and_casefold']
    classes=con.read_parquet(str(DATA/'mart_complaints.parquet')).project('company_response,monetary_relief').fetchall()
    eq('C-RELIEF row mismatches',sum(((v or '').strip().casefold()==labels)!=bool(m) for v,m in classes),0)
    source_groups={}
    for row in rows: source_groups.setdefault((row[2],row[1]),[]).append(row)
    mart=con.read_parquet(str(DATA/'mart_response_performance.parquet')).project('company,product,complaints,timely_rate,monetary_relief_rate,narrative_count').fetchall()
    expected={k:v for k,v in source_groups.items() if len(v)>=25}; eq('C-COVER pair set',{(r[0],r[1]) for r in mart},set(expected))
    for c,p,n,tr,mr,nn in mart:
        grp=expected[c,p];stats,_=summary(grp)
        for fld,b,a in [('complaints',n,len(grp)),('timely',tr,stats['timely']),('relief',mr,stats['relief']),('narratives',nn,sum(x[6] for x in grp))]:eq('PAIR '+fld,b,a)
    return db,want[:1]

def synth(tmp):
    # Reuse one established fixture at source. Its test's expected aggregates are NOT used.
    spec=importlib.util.spec_from_file_location('raw_fixture',ROOT/'tests/test_operational_snapshot.py');mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);csvfile=mod.source_file(tmp/'fixture.csv')
    eq('FIXTURE SHA-256',hashlib.sha256(csvfile.read_bytes()).hexdigest(),RULES['synthetic_csv_sha256'])
    rows=[]
    with csvfile.open() as f:
        for r in csv.DictReader(f):
            t=r['Date received'];day=datetime.strptime(t,'%m/%d/%Y').date() if '/' in t else date.fromisoformat(t)
            flag={'yes':1,'no':0,'':None}[r['Timely response?'].strip().lower()]
            rows.append((day,r['Product'],r['Company'],r['State'],r['Company response to consumer'],flag,int(bool(r['Consumer complaint narrative'].strip()))))
    built=tmp/'built';data=built/'public/data'
    subprocess.run([sys.executable,'-m','pipeline','build','--source',str(csvfile),'--workspace',str(built)],cwd=ROOT,check=True,capture_output=True)
    subprocess.run([sys.executable,str(ROOT/'tools/build_operational_index.py'),'--write','--data-dir',str(data)],cwd=ROOT,check=True,capture_output=True)
    db=unpack(data,tmp);scopes=[('all','','',''),('1','Fixture product','Sample B','XX'),('1','Fixture product','Sample A','XX')]
    want=oracle(rows,scopes);reconcile(observe(ROOT/'src/martQuery.ts',db,scopes),want)
    return db,scopes,want

def prove(db,full,synthetic_db,cases,expected,tmp):
    def killed(label,run):
        try:run()
        except Drift as e:print(f'REJECTED {label}: {e}');return
        raise Drift('MUTANT SURVIVED '+label)
    # Real pre-fix substring classification over every real response label, in a throwaway browser DB.
    mutant=tmp/'substring.sqlite';mutant.write_bytes(db.read_bytes())
    with sqlite3.connect(mutant) as con:
        con.execute("update complaints set monetary_relief=case when lower(trim(company_response)) like '%monetary relief%' then 1 else 0 end")
    killed('non-monetary counted as monetary',lambda:reconcile(observe(ROOT/'src/martQuery.ts',mutant,CASES[:1]),full))
    origin=(ROOT/'src/martQuery.ts').read_text()
    for label,old,new,dataset,scopes,oracle_ in [
      ('late text instead of flag','count(*) filter(where timely=0) untimely', "count(*) filter(where lower(trim(company_response))='untimely response') untimely", db,CASES[:1],full),
      ('unknown counted as No','avg(case when timely in (0,1) then timely end) timely','avg(case when timely=1 then 1.0 else 0.0 end) timely', synthetic_db,cases,expected)]:
        if old not in origin:raise Drift('Mutation point changed; inspect classification and preserve the negative proof: '+label)
        m=tmp/(label.replace(' ','-')+'.ts');replacement=new.replace("'", chr(92)+"'") if label.startswith('late text') else new
        m.write_text(origin.replace(old,replacement))
        killed(label,lambda:reconcile(observe(m,dataset,scopes),oracle_))

if __name__=='__main__':
    sys.path.insert(0,str(ROOT));p=argparse.ArgumentParser();p.add_argument('--prove-mutants',action='store_true');args=p.parse_args()
    with TemporaryDirectory() as a,TemporaryDirectory() as b:
        tmp=Path(a);db,ex=released(tmp);f,scopes,want=synth(Path(b))
        if args.prove_mutants:prove(db,ex,f,scopes,want,tmp)
    print('PASS: 74,076 classifications, 103 pairs, seven released scopes and three raw-fixture scopes checked through actual browser queries.')
