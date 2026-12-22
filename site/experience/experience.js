const topics = [
  {
    name: 'Digital manufacturing', question: 'What makes a plant ready to go live?',
    copy: 'I start with one production run. I ask the local team what they expect to see, then compare the platform records with what happened on the line.',
    middle: ['factory', 'Pilot plant'], end: ['check', 'Go-live review'], issue: 'Trial run', result: 'The recorded count matches the line.'
  },
  {
    name: 'Enterprise integration', question: 'Did both systems record the same order?',
    copy: 'I follow an order from the shop floor through MES to ERP. A successful transfer only tells me it arrived. I also check the order number, quantity and unit.',
    middle: ['gateway', 'MES'], end: ['order', 'ERP'], issue: 'Unit mismatch', result: 'Both systems now count individual parts.'
  },
  {
    name: 'Industrial IoT', question: 'What counts as one finished part?',
    copy: 'A machine can send several signals for one cycle. I work with the plant team to identify which signal means a part is complete and check it against a physical count.',
    middle: ['sensor', 'Sensor'], end: ['gateway', 'Edge gateway'], issue: 'Duplicate pulse', result: 'Two pulses resolve to one completed part.'
  },
  {
    name: 'Cloud and edge', question: 'Where did the signal stop?',
    copy: 'When a reading goes missing, I follow it from the line to the cloud. I compare timestamps to find the last place the event was recorded.',
    middle: ['gateway', 'Edge gateway'], end: ['cloud', 'Cloud platform'], issue: 'Missing event', result: 'The queued reading reaches the cloud.'
  },
  {
    name: 'Service delivery', question: 'Is the plant back to normal?',
    copy: 'A healthy service can still leave a team waiting for data. I check the backlog and ask the next shift to confirm that fresh production records are coming through.',
    middle: ['cloud', 'Service'], end: ['factory', 'Next shift'], issue: 'Delayed records', result: 'The next shift sees current readings.'
  },
  {
    name: 'Engineering automation', question: 'Which checks are worth automating?',
    copy: 'I look for checks that people repeat on every shift. I test the rule against a known failure before trusting it to flag a problem on its own.',
    middle: ['order', 'Test case'], end: ['check', 'Validation'], issue: 'Test failure', result: 'The check flags the missing record.'
  }
];
const chineseTopics = [
  { name: '数字化制造', question: '工厂准备好上线了吗？',
    copy: '试生产前，我先和现场团队确认预期产量。结束后，再核对平台记录和实际产量。',
    middle: '试点工厂', end: '上线评审', issue: '试生产', result: '平台记录与实际产量一致。' },
  { name: '企业系统集成', question: '同一张工单，两个系统的记录一致吗？',
    copy: '工单从车间经 MES 传到 ERP 后，我还会核对工单号、数量和计量单位。',
    middle: 'MES', end: 'ERP', issue: '单位不一致', result: '两个系统都按件计数。' },
  { name: '工业物联网', question: '哪个信号代表一件产品完工？',
    copy: '设备每个周期可能发出多个信号。我和现场团队先确认完工信号，再核对系统计数和实物数量。',
    middle: '传感器', end: '边缘网关', issue: '重复脉冲', result: '两个脉冲只计一件。' },
  { name: '云与边缘计算', question: '信号在哪里中断了？',
    copy: '读数缺失时，我从产线查到云端，逐一比对时间戳，找出最后收到数据的环节。',
    middle: '边缘网关', end: '云平台', issue: '事件缺失', result: '积压的读数已传到云端。' },
  { name: '服务交付', question: '服务恢复了，现场数据跟上了吗？',
    copy: '即使服务正常，数据也可能延迟。我会检查是否有积压，再请下一班同事确认能否及时看到生产记录。',
    middle: '平台服务', end: '下一班', issue: '记录延迟', result: '下一班能看到最新读数。' },
  { name: '工程自动化', question: '哪些检查值得自动化？',
    copy: '我从每班都要做的检查入手。先用已知故障验证规则，确认能查出问题，再让程序自动执行。',
    middle: '测试用例', end: '验证', issue: '测试失败', result: '程序发现一条记录缺失。' }
];
const get = id => document.getElementById(id);
const menu = document.querySelector('select');
const scene = document.querySelector('.scene');
const buttons = topics.map((topic, index) => {
  const button = document.createElement('button');
  button.onclick = () => show(index);
  get('topics').append(button);
  menu.add(new Option());
  return button;
});
let timer, chinese = false, state = 'idle';
function render() {
  const index = menu.selectedIndex;
  const list = chinese ? chineseTopics : topics;
  const topic = list[index];
  get('midLabel').textContent = chinese ? topic.middle : topic.middle[1];
  get('endLabel').textContent = chinese ? topic.end : topic.end[1];
  document.querySelector('h2').textContent = topic.question;
  get('copy').textContent = topic.copy;
  get('event').textContent = state === 'done' ? '' : topic.issue;
  get('result').textContent = state === 'done' ? (chinese ? '示例：' : 'Example: ') + topic.result
    : state === 'tracing' ? (chinese ? '追踪中…' : 'Tracing…') : (chinese ? '模拟场景' : 'Illustrative scenario');
  get('trace').textContent = state === 'done' ? (chinese ? '重播' : 'Replay') : (chinese ? '追踪路径' : 'Trace the path');
  get('next').textContent = (chinese ? '下一项：' : 'Next: ') + list[(index + 1) % topics.length].name;
}
function show(index) {
  clearTimeout(timer);
  state = 'idle';
  scene.classList.remove('tracing');
  menu.selectedIndex = index;
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  get('middle').setAttribute('href', '#' + topics[index].middle[0]);
  get('end').setAttribute('href', '#' + topics[index].end[0]);
  render();
}
menu.onchange = () => show(menu.selectedIndex);
get('next').onclick = () => show((menu.selectedIndex + 1) % topics.length);
get('trace').onclick = () => {
  clearTimeout(timer);
  scene.classList.remove('tracing');
  state = 'tracing';
  render();
  void scene.offsetWidth;
  scene.classList.add('tracing');
  timer = setTimeout(() => {
    state = 'done';
    render();
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1450);
};
console.assert(topics.every(t => get(t.middle[0]) && get(t.end[0])), 'Missing illustration');
console.assert(topics.length === chineseTopics.length, 'Each topic needs a translation');
show(0);
setupLanguage({
  title: '我的工作 — Crixs', h1: '我如何与', 'h1 em': '工厂协作',
  'main > p': '从平台上线到日常运营，和现场团队一起改进生产。',
  '#journey': '交互式 3D 演示：一包数据的旅程',
  section: '了解我的工作', '#topics': '工作领域', select: '工作领域', '.scene span': '生产线'
}, zh => {
  chinese = zh;
  buttons.forEach((button, i) => {
    const name = (zh ? chineseTopics : topics)[i].name;
    button.textContent = name;
    menu.options[i].text = name;
  });
  render();
});
