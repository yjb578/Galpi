const test=require('node:test');
const assert=require('node:assert/strict');
const {summarize,parse}=require('../summary');
const main=text=>summarize(text).split('## 핵심 요약')[1].split('\n##')[0];
test('날짜 변경은 같은 대상의 이전 안에만 적용',()=>{
  const input='회의록\n일정은 3월 4일로 확정\n일정은 3월 7일로 변경\n예산은 35,000원 확정';
  assert.match(main(input),/3월 7일/);
  assert.doesNotMatch(main(input),/3월 4일/);
  assert.match(summarize(input),/이전 안[\s\S]*3월 4일/);
  assert.doesNotMatch(summarize('입학식 일정은 금요일\n졸업식 일정은 일요일로 변경'),/이전 안/);
});
test('대조와 수정, 원문에서 언급되지 않은 항목 생성 금지',()=>{
  const text='원래 목요일에 하려고 했는데 결국 토요일로 하기로 함';
  assert.match(main(text),/토요일/);
  assert.doesNotMatch(main(text),/목요일/);
  assert.doesNotMatch(summarize('안건 1: 필수 기능은 아직 미정\n안건 3: 홍보물은 선택 가능'),/안건 2|결정 사항|검증 제안/);
});
test('숫자·수식·조건·예시와 후속 설명 유지',()=>{
  const input='실험 노트\n문제 1-2: x = 3.14, 오차 0.5m 이내\n예시: y = −2.8\n문제 4: 지도 확대 가능\n입력은 자유\n추가/\n비용은 미정';
  const result=summarize(input);
  assert.match(result,/## 문제 1-2[\s\S]*3\.14[\s\S]*0\.5m[\s\S]*예시[\s\S]*−2\.8[\s\S]*## 문제 4/);
  assert.match(result,/## 추가 사항[\s\S]*비용은 미정/);
});
test('담당·마감 후속 줄 연결과 중복 근거 유지',()=>{
  const r=parse('홍보물 제작\n담당: 민수\n기한: 5/18\n대관 예약\n대관 예약');
  assert.equal(r.rows.length,2);
  assert.deepEqual(r.rows[0].ids,[1,2,3]);
  assert.match(r.rows[0].text,/민수.*5\/18/);
  assert.deepEqual(r.rows[1].ids,[4,5]);
});
test('비교 개념 쌍과 시험 범위',()=>{
  const s='자료구조 수업\n스택은 마지막에 온 항목을 먼저 꺼내는 구조. LIFO라고 함.\n큐는 먼저 온 항목을 먼저 꺼내는 구조. FIFO라고 함.\n시험은 두 구조 모두 중요';
  assert.match(main(s),/스택.*LIFO[\s\S]*큐.*FIFO/);
});
test('숫자와 부정, 대소문자가 다른 코드 중복 처리 방지',()=>{
  const r=parse('지원 안 됨\n지원 가능\nx=3\nx=4\nX=4');
  assert.equal(r.rows.length,5);
  assert.notEqual(r.rows[0].k,r.rows[1].k);
});
test('한 줄 메모를 나눠서 축약하고 미정은 사실로 확정하지 않음',()=>{
  const r=parse('세미나 일정 확정 그리고 예산은 미정 장소는 추후 결정');
  assert.ok(r.rows.length>=3);
  assert.ok(r.rows.slice(1).every(row=>row.k==='확인 필요'));
});
test('공백, 한 문장, 여러 항목과 짧은 요약',()=>{
  assert.equal(summarize('   '),'');
  assert.match(summarize('보고서는 내일 제출'),/내일/);
  const many=Array.from({length:50},(_,i)=>'항목 '+i+': 항목별 수치 '+i+'개').join('\n');
  assert.ok(summarize(many,'short').length<summarize(many).length);
});

test('같은 항목의 조건과 작업을 핵심 요약에 함께 반영',()=>{
  const text='문제 1: 파일 크기 제한 / 확장자 검사 및 결과 표시\n문제 2: 일정 확정\n문제 3: 발표 자료 준비\n문제 4: 연구 결과 기록';
  assert.match(main(text),/파일 크기 제한.*확장자/);
});
