const test = require('node:test');
const assert = require('node:assert/strict');
const organize = require('../organize');
test('결정과 미확정, 제안, 질문 구분',()=>{
  const g=organize('장소 확정\n예산 미확정\n간식은 어떨까?\n가능할지?');
  assert.deepEqual(g[1][1],['장소 확정']);
  assert.deepEqual(g[3][1],['간식은 어떨까?']);
  assert.deepEqual(g[4][1],['예산 미확정','가능할지?']);
  assert.equal(g[0][1].length,3);
});
test('중복 및 목록 기호 제거, 담당자와 기한 보존',()=>{
  const s='지민이 금요일까지 강의실 예약';
  assert.deepEqual(organize('- '+s+'\r\n1. '+s)[2][1],[s]);
});
test('빈 메모와 일반 문장',()=>{
  assert.ok(organize('  \n').every(g=>!g[1].length));
  assert.deepEqual(organize('참석자 12명')[5][1],['참석자 12명']);
});
test('같은 줄의 여러 문장과 쉼표가 있는 금액 보존',()=>{
  const g=organize('예산 30,000원 확정. 지민이 안내문 작성');
  assert.deepEqual(g[1][1],['예산 30,000원 확정.']);
  assert.deepEqual(g[2][1],['지민이 안내문 작성']);
});
