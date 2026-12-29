const test=require('node:test');
const assert=require('node:assert/strict');
const history=require('../feedback');
const summary=require('../summary');
const plan=require('../plan');
const example=(extra={})=>({...history.make({input:'회의 자료 준비',result:'자료 준비',engine:'기본',mode:'summary',depth:'normal'}),...extra});
test('자동 줄 번호 표시 제거와 실제 문제 번호 보존',()=>{
  const note='문제 1-2: 경로 충돌 검사\n문제 4: 센서 가정\n제출물: 최종 보고서';
  for(const text of [summary.summarize(note),summary.summarize(note,'short'),plan.build(note),plan.request(note),plan.handoff(plan.build(note),note,true)]){
    assert.doesNotMatch(text,/\[L\d+\]|원문 근거/);
  }
  assert.match(summary.summarize(note),/문제 1-2/);
  assert.match(plan.build(note),/문제 4/);
});
test('미평가와 다른 모드 제외, 점수별 공통 단어 반영, 수정본 유출 방지',()=>{
  const r=example({rating:5,tone:'brief',focus:'예산',correction:'비공개 문구'});
  const choose=items=>history.preferences(items,'다음 회의 자료', 'normal',summary.words);
  const p=choose([r]);
  assert.equal(p.tone,'brief');
  assert.ok(p.terms.get('자료')>0);
  assert.ok(p.boost['예산']>0);
  assert.ok(choose([{...r,rating:1}]).terms.get('자료')<0);
  assert.equal(choose([{...r,rating:0}]).adapted,false);
  assert.equal(choose([{...r,mode:'project'}]).adapted,false);
  assert.equal(history.preferences([r],r.input,'normal').exact,r.correction);
  assert.equal(choose([r]).exact,undefined);
  assert.doesNotMatch(summary.summarize('다음 회의 자료','normal',p),/비공개/);
});
test('선호 항목으로 실제 요약 우선순위 조정',()=>{
  const note='장소 확정\n공연 취소\n이벤트 예산 미정';
  const pick=summary.summarize(note,'short',{boost:{'확인 필요':3}});
  assert.match(pick,/예산 미정/);
});
test('저장소 접근 오류, 용량 초과, 잘못된 백업과 충돌 방지',()=>{
  assert.equal(history.store(null).blocked,true);
  let data=null,fail=false;
  const storage={getItem:()=>data,setItem(k,v){if(fail)throw Error('quota');data=v}};
  const a=history.store(storage),b=history.store(storage);
  a.save(example());
  assert.throws(()=>b.save(example()),/다른 탭/);
  assert.throws(()=>history.unpack('{"schema":"galpi-feedback-v1","entries":[{}]}'));
  assert.throws(()=>a.merge([example({rating:6})]));
  fail=true;assert.throws(()=>a.clear());assert.equal(a.rows.length,1);
  assert.equal(history.store(storage).rows.length,1);
});
