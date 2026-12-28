const topics = [
  {
    name: 'Digital manufacturing', question: 'Is the plant ready to go live?',
    copy: 'Before go-live, I run a readiness assessment with the site team — checking edge hosts, firewall rules, and collection setup, then verifying live signals actually reach the cloud.',
    middle: ['factory', 'Pilot plant'], end: ['check', 'Go-live review'], issue: 'Readiness check', result: 'Edge, network, and cloud data flow verified.'
  },
  {
    name: 'Enterprise integration', question: 'Are the connected systems talking cleanly?',
    copy: 'Integrating plant applications takes more than a working endpoint. I verify API registrations, credentials, and payload flow across systems so data keeps moving without silent drops.',
    middle: ['gateway', 'Platform API'], end: ['order', 'Plant systems'], issue: 'Auth expired', result: 'Credentials renewed and data flow verified.'
  },
  {
    name: 'Industrial IoT', question: 'Can the PLC and gateway handle the collection load?',
    copy: 'Industrial controllers share limited resources with real-time control. I check OPC UA connections, certificates, and sampling intervals so signal collection stays stable without overloading the PLC.',
    middle: ['sensor', 'PLC / OPC UA'], end: ['gateway', 'Edge gateway'], issue: 'High browse load', result: 'On-demand access restores steady collection.'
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
    copy: '上线前，我会逐项评估工厂的技术就绪条件——从边缘服务器、网络防火墙到数据采集链路，确认真实信号能稳定抵达云端后才放行。',
    middle: '试点工厂', end: '上线评审', issue: '上线前评估', result: '网络、边缘与云端链路全部验证通过。' },
  { name: '企业系统集成', question: '接入的业务系统真的跑通了吗？',
    copy: '系统集成不只是把接口连上。我会核对 API 注册、凭据有效期和跨系统数据流，确保生产数据持续送达、不会静默中断。',
    middle: '平台接口', end: '工厂系统', issue: '凭据过期', result: '凭据已更新，跨系统数据流恢复正常。' },
  { name: '工业物联网', question: 'PLC 和网关扛得住当前的采集负载吗？',
    copy: '工业控制器的通信资源有限。我会排查 OPC UA 连通性、证书和采样频率，确保信号稳定采集，同时不给产线 PLC 带来额外负担。',
    middle: 'PLC / OPC UA', end: '边缘网关', issue: '采集过载', result: '调整访问方式后，信号采集恢复平稳。' },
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
