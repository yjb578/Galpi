// Personal examples stay on this device. No network requests, HTML rendering or background training.
const GalpiHistory=(()=>{
  const key='galpi.feedback.v1',schema='galpi-feedback-v1';
  const modes={summary:'메모 요약',meeting:'간단 회의록',project:'실행 계획'};
  const focuses=['','결정','할 일','조건','확인 필요','일정·장소','예산','예시','결과물'];
  function check(row){
    const {id,created,updated,mode,depth,engine,input,context,result,rating,tone,focus,comment,correction}=row||{};
    const strings=[id,created,updated,mode,depth,engine,input,context,result,tone,focus,comment,correction];
    if(!strings.every(v=>typeof v==='string')||!/^[\w-]{4,100}$/.test(id)||
      !Number.isFinite(Date.parse(created))||!Number.isFinite(Date.parse(updated))||
      !Object.hasOwn(modes,mode)||!['short','normal','long',''].includes(depth)||
      !input.trim()||input.length>50000||!result.trim()||!['','brief','sentence'].includes(tone)||
      !focuses.includes(focus)||!Number.isInteger(rating)||rating<0||rating>5)
      throw Error('기록 형식이 올바르지 않습니다.');
    return {id,created,updated,mode,depth,engine,input,context,result,rating,tone,focus,comment,correction};
  }
  function make({mode,depth='',engine,input,context='',result}){
    const now=new Date().toISOString();
    const id=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    return check({id,created:now,updated:now,mode,depth,engine,input,context,result,
      rating:0,tone:'',focus:'',comment:'',correction:''});
  }
  function unpack(data){
    const parsed=JSON.parse(data.replace(/^\uFEFF/,''));
    if(parsed.schema!==schema||!Array.isArray(parsed.entries))throw Error('갈피 JSON 백업을 선택하세요.');
    const records=parsed.entries.map(check);
    if(new Set(records.map(x=>x.id)).size!==records.length)throw Error('백업에 중복된 ID가 있습니다.');
    return records;
  }
  const pack=entries=>JSON.stringify({schema,entries});
  function store(storage){
    let snapshot=null,rows=[],loadFailed=false;
    try{snapshot=storage.getItem(key);if(snapshot!==null)rows=unpack(snapshot)}
    catch{loadFailed=true}
    const set=next=>{
      if(loadFailed||!storage)throw Error('이 브라우저에서 보관함을 열 수 없습니다.');
      if(storage.getItem(key)!==snapshot)throw Error('다른 탭에서 보관함이 바뀌었습니다. 새로고침 후 다시 시도하세요.');
      const data=pack(next);
      try{storage.setItem(key,data)}catch{throw Error('저장할 수 없습니다. 브라우저 저장 권한을 확인하거나 기존 기록을 백업하고 공간을 확보하세요.')}
      snapshot=data;rows=next;
    };
    return {
      get rows(){return rows}, get blocked(){return loadFailed},
      save(record){
        const row=check(record);
        set([row,...rows.filter(x=>x.id!==row.id)]);
      },
      remove(id){set(rows.filter(r=>r.id!==id))},
      clear(){set([])},
      merge(entries){
        const next=new Map(rows.map(r=>[r.id,r]));
        for(const row of entries.map(check)){
          const prev=next.get(row.id);
          if(!prev||Date.parse(row.updated)>Date.parse(prev.updated))next.set(row.id,row);
        }
        set([...next.values()].sort((a,b)=>Date.parse(b.updated)-Date.parse(a.updated)));
      },
      backup:()=>pack(rows),
      rated:()=>rows.filter(x=>x.rating>0).map(r=>JSON.stringify(r)).join('\n')
    };
  }
  function preferences(rows,input,depth,tokenize){
    const valid=rows.filter(r=>r.mode==='summary'&&r.rating>0);
    const same=valid.find(r=>r.input===input&&r.depth===depth);
    if(same?.correction.trim())return {exact:same.correction};
    const boost={},seen=new Set(), terms=new Map();
    const present=new Set(tokenize?tokenize(input):[]);
    let brief=0,sentence=0;
    for(const r of valid){
      if(seen.has(r.input))continue;
      seen.add(r.input);
      const weight=(r.rating>=4?1.5:1)/Math.sqrt(seen.size);
      if(r.tone==='brief')brief+=weight;
      if(r.tone==='sentence')sentence+=weight;
      if(r.focus)boost[r.focus]=Math.min(3,(boost[r.focus]||0)+weight);
      // Use bounded feedback only on words also found in the current memo.
      if(tokenize){
        const headline=r.result.split('## 핵심 요약').at(-1).split(/\n## /)[0].slice(0,2000);
        const add=(text,value)=>{
          for(const token of tokenize(text)){
            if(!present.has(token)||/\d/.test(token))continue;
            terms.set(token,(terms.get(token)||0)+value/Math.sqrt(seen.size));
          }
        };
        add(headline,(r.rating-3)*0.25);
        if(r.correction.trim())add(r.correction.split('## 핵심 요약').at(-1).split(/\n## /)[0].slice(0,2000),0.65);
      }
      if(seen.size>=100)break;
    }
    for(const [k,v] of terms)if(v===0)terms.delete(k);
    return {tone:brief>sentence?'brief':sentence>brief?'sentence':'',boost,terms,
      adapted:!!(brief||sentence||Object.keys(boost).length||terms.size)};
  }
  return {store,make,preferences,modes,unpack};
})();
if(typeof module!=='undefined')module.exports=GalpiHistory;
