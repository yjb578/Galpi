function organize(raw) {
  const labels = ['결정 사항','할 일','아이디어','확인 필요','기타 메모'];
  const groups = labels.map(() => []);
  const seen = new Set(), rows = [], freq = new Map();
  const sentences = raw.normalize('NFC').split(/\r?\n|[;；]|(?<=[.!?。])\s+/u);
  for (let s of sentences) {
    s = s.replace(/^\s*(?:[-*•]+|\d+[.)])\s+/, '').trim().replace(/\s+/g,' ');
    const key = s.toLowerCase().replace(/[.!]+$/,'');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    let i = 4;
    if (/미정|미확정|확정 아님|결정 아님|확정되지 않음|확정은 아님|미결|불확실|보류|결정 안|확정 안|취소 여부|아직 모|확정되지|결정되지|논의 필요|확인 필요/.test(s)) i = 3;
    else if (/아이디어|어떨까|어때|하면 좋|해보자|해 보자|제안|어보면|건의|추천/.test(s)) i = 2;
    else if (/[?？]|여부|가능할지|확인해야 할지/.test(s)) i = 3;
    else if (/^할 일|^TODO|맡기로|담당|까지.{0,80}(?:제출|정리|제작|공유|완료|보내|예약|조사|작성|준비|연락|확인|전달|업로드)/i.test(s)) i = 1;
    else if (/확정|결정|합의|채택|통과|취소하기로|하기로|진행키로|최종 선정/.test(s)) i = 0;
    else if (/해야|필요|부탁|예정|하기[.!]?$|(?:준비|확인|공유|조사|문의|예약|제출|작성|연락|전달|제작|정리|업로드)[.!]?$/.test(s)) i = 1;
    groups[i].push(s);
    const words = [...new Set(s.toLowerCase().match(/[가-힣a-z0-9]{2,}/g)||[])];
    words.forEach(w => freq.set(w,(freq.get(w)||0)+1));
    rows.push({s,i,words});
  }
  for (const r of rows) {
    const relevance = r.words.reduce((a,w)=>a+Math.log(freq.get(w)),0)/Math.max(1,r.words.length);
    r.score = [5,4,2,3,0][r.i]+Math.min(1,relevance)+(/중요|핵심|목표|필수/.test(r.s)?4:0)+(r.s.length>=9?0.5:0);
  }
  rows.sort((a,b)=>b.score-a.score);
  const picks = [], types = new Set();
  for(const r of rows) {
    if(!types.has(r.i) && r.i!==4) {picks.push(r);types.add(r.i)}
    if(picks.length===3) break;
  }
  for(const r of rows) {
    if(picks.length===3) break;
    if(!picks.includes(r)) picks.push(r);
  }
  return [['핵심 요약',picks.sort((a,b)=>b.score-a.score).map(r=>r.s)],...labels.map((l,i)=>[l,groups[i]])];
}
if(typeof module !== 'undefined') module.exports = organize;

