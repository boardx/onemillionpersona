import assert from 'node:assert/strict'
import test from 'node:test'
import { cnFollow } from '../server/follow-cn.mjs'
import { personas } from '../server/personas.mjs'

const experts = personas.filter(p => p.region === 'cn' && p.expert)

test('每位中国合成专家有一条可单独选用的追问，不复用旧问题或核实提示', () => {
  assert.equal(experts.length, 20)
  assert.deepEqual(Object.keys(cnFollow).sort(), experts.map(p => p.id).sort())
  const seen = new Set(experts.flatMap(({ expert, expertCheck }) => [
    expert.probe, expert.limit, expert.screening?.question, expertCheck.ask, expertCheck.verify,
  ]))
  for (const [id, follow] of Object.entries(cnFollow)) {
    assert.deepEqual(Object.keys(follow).sort(), ['question', 'when'], id)
    assert.match(follow.when, /^[^。？！]{1,31}。$/u, id)
    assert.match(follow.question, /^[^。？！]{1,45}？$/u, id)
    for (const line of Object.values(follow)) {
      assert.doesNotMatch(line, /[<>@\s]|难道|显然|肯定|保证|调研显示|真实案例|受访者表示|上传/u, id)
      assert.ok(!seen.has(line), id)
      seen.add(line)
    }
  }
})

test('同业的管理与创新视角各自保留原任务中的冲突和待选方案', () => {
  const checks = {
    'CN-0030': [/重复催问.*漏看/, /原联系人.*换人/],
    'CN-0031': [/重约.*同时选中/, /开放自选.*人工安排/],
    'CN-0033': [/净成交额.*重复投诉/, /奖金.*照发.*暂缓/],
    'CN-0035': [/首次付款.*退款/, /导出前.*导出后/],
    'CN-0037': [/盲尝.*拖慢/, /全天供应.*分时供应/],
    'CN-0038': [/带位员.*首道菜/, /前厅.*后厨/],
    'CN-0052': [/单价低.*剩料/, /按箱.*按千枚/],
    'CN-0054': [/少漏步骤.*收卡/, /班级人数.*纸卡.*投屏/],
    'CN-0061': [/拍板更快.*借别组/, /撤回.*自行决定/],
    'CN-0071': [/板材.*工钱/, /扣回.*已完工/],
    'CN-0083': [/肩宽图.*修身款.*宽松款/, /全店用.*分款用.*撤下/],
    'CN-0089': [/留货到期.*扑了空/, /延长留货.*恢复线上可售/],
    'CN-0092': [/复购率.*净收入/, /次数包.*月订阅/],
    'CN-0113': [/带错滚轮.*出发/, /等照片.*两款滚轮/],
    'CN-0162': [/补货更快.*报表/, /补信息.*两种工具/],
    'CN-0185': [/定稿.*改了/, /重发任务卡.*下次课/],
    'CN-0196': [/重复排查.*无人接手/, /另发提醒.*交接记录/],
    'CN-0209': [/单层.*跨层管线/, /局部图.*整套图/],
    'CN-0344': [/绕行.*原定车次/, /临时调位.*原排班/],
    'CN-0700': [/站点.*旧消息.*新时间/, /自动回填.*调度员复核/],
  }
  assert.deepEqual(Object.keys(checks).sort(), Object.keys(cnFollow).sort())
  for (const [id, [conflict, choice]] of Object.entries(checks)) {
    assert.match(cnFollow[id].when, conflict, id)
    assert.match(cnFollow[id].question, choice, id)
  }
})
