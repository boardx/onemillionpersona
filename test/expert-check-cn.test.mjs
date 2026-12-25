import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { cases } from '../public/expert-library.js'
import { cnExpertChecks } from '../server/expert-check-cn.mjs'
import { personas } from '../server/personas.mjs'

const experts = personas.filter(p => p.region === 'cn' && p.expert)

test('中文对照逐一覆盖原有合成专家，问题与核实建议各一句', () => {
  assert.equal(experts.length, 20)
  assert.deepEqual(Object.keys(cnExpertChecks).sort(), experts.map(p => p.id).sort())
  const seen = new Set()
  for (const { id, expert, expertCheck } of experts) {
    const check = cnExpertChecks[id]
    assert.deepEqual(expertCheck, check, id)
    assert.deepEqual(Object.keys(check).sort(), ['ask', 'verify'], id)
    assert.match(check.ask, /^[^。？！]+？$/u, id)
    assert.match(check.verify, /^请[^。？！]+核对[^。？！]+。$/u, id)
    for (const line of Object.values(check)) {
      assert.ok([...line].length <= 38, id)
      assert.doesNotMatch(line, /[<>@\s]|认证|亲历证明|权威|调研显示|受访者表示|真实案例|保证|上传|联系方式/u, id)
      assert.ok(!seen.has(line), id)
      seen.add(line)
      for (const prior of [expert.probe, expert.limit, expert.screening?.question].filter(Boolean)) {
        assert.notEqual(line, prior, id)
      }
    }
  }
})

test('八组免费提纲与下载内容保留各自的提问与补访对象，物流示例允许另找门岗', () => {
  const guide = readFileSync('public/cn/experts/index.html', 'utf8')
  const download = readFileSync('public/cn/experts/outlines.txt', 'utf8')
  assert.match(guide, /id="choose-expert".*管理视角.*创新视角.*反例.*门岗/su)
  for (const [index, [, manager, innovator, question]] of cases.entries()) {
    const section = guide.split(`id="sector-${index}"`)[1].split('</section>')[0]
    const text = download.split(question)[1].split('在线预演')[0]
    for (const id of [manager, innovator]) {
      for (const [field, value] of Object.entries(cnExpertChecks[id])) {
        assert.ok(section.includes(`data-check="${field}">${value}</p>`), id)
        assert.ok(text.includes(value), id)
      }
    }
  }
  assert.match(download, /合成.*无真人履历或资质认证/u)
})

test('同业对照保留各自的决策问题和一线核对依据', () => {
  const expected = {
    'CN-0030': [/分工.*催/, /招聘助理.*几次提醒/],
    'CN-0031': [/自选时段.*人工邀约.*重约用时/, /候选人.*新邀请/],
    'CN-0033': [/退货.*原订单.*达标/, /售后专员.*结单.*投诉/],
    'CN-0035': [/升级提示.*导出.*付费率/, /试用者.*退出/],
    'CN-0037': [/盲尝.*糖浆.*用量/, /晚班咖啡师.*批号/],
    'CN-0038': [/桌型.*等位.*等菜/, /传菜员.*出锅.*上桌/],
    'CN-0052': [/按箱.*千枚.*运费/, /收货员.*实收枚数/],
    'CN-0054': [/纸卡.*投屏.*配对/, /听课的老师.*漏/],
    'CN-0061': [/项目组.*拍板.*撤回/, /发布工程师.*主管批准/],
    'CN-0071': [/柜门.*抽屉.*差价/, /木工.*下料/],
    'CN-0083': [/肩宽.*访客.*订单数/, /退货客服.*肩紧/],
    'CN-0089': [/留货区.*线上可售/, /柜台店员.*取货单/],
    'CN-0092': [/次数包.*首次购买.*再买/, /复购用户.*使用.*下单/],
    'CN-0113': [/铭牌.*滚轮.*错选/, /维修工.*零件号/],
    'CN-0162': [/报表.*补货单.*漏订/, /补货店员.*缺货清单.*订单/],
    'CN-0185': [/发布.*试开.*旧版/, /代课老师.*页数和日期/],
    'CN-0196': [/同步提醒.*复查/, /接班工程师.*任务编号/],
    'CN-0209': [/局部图.*定位.*耗时/, /制图员.*楼层和轴线/],
    'CN-0344': [/改道.*确认.*改派卸货位/, /站点排班员.*回执时间.*改派记录/],
    'CN-0700': [/加站.*自动回填.*同名站/, /线路调度员.*站点编号.*三张表/],
  }
  assert.deepEqual(Object.keys(expected).sort(), Object.keys(cnExpertChecks).sort())
  for (const [id, [question, evidence]] of Object.entries(expected)) {
    assert.match(cnExpertChecks[id].ask, question, id)
    assert.match(cnExpertChecks[id].verify, evidence, id)
  }
})
