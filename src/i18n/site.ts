import { baseFor, guideLink, localeOf, translator, type sections } from './locale';

export const repository = 'https://github.com/lazyclash/lazyclash';

// Server-rendered copy. The Chinese strings also serve as type-checked keys.
const en = {
  'lazyclash 是 Linux 上的 Mihomo 终端客户端。在本机或 SSH 会话里管理订阅、切换节点和设置代理。':
    'lazyclash is a Mihomo terminal client for Linux. Manage profiles, switch nodes and configure proxies locally or over SSH.',
  'lazyclash 睡猫字标和 Mihomo 终端概览': 'The lazyclash sleeping cat logo and Mihomo terminal overview',
  '跳到正文': 'Skip to content',
  '主导航': 'Main navigation',
  '立即安装': 'Install now',
  '计划支持': 'Planned',
  '体验演示': 'Try the demo',
  '文档': 'Docs',
  '搜索…': 'Search…',
  'GitHub 仓库（新标签页）': 'GitHub repository (opens in a new tab)',
  '产品介绍': 'About lazyclash',
  '终端里的 Mihomo 客户端': 'A terminal client for Mihomo',
  '将熟悉的 GUI 操作体验带入终端。': 'Desktop-style controls in your terminal.',
  '整组测速': 'Test a group',
  'MIT 许可证': 'MIT license',
  '快捷键速查': 'Keyboard shortcuts',
  '演示使用示例数据，不会改动本机网络。': 'The demo uses sample data and leaves your network untouched.',
  '快速开始': 'Get started',
  '命令行': 'CLI',
  '常见问题': 'FAQ',
  '发行版本': 'Releases',
  '安装 lazyclash': 'Install lazyclash',
  '更多链接': 'More links',
  '使用指南': 'Guides',
  '返回顶部': 'Back to top',
  '反馈问题': 'Report an issue',
  '排查连接': 'Troubleshoot connections',
  '选择示例站点': 'Choose a sample site',
  '请求域名': 'Domain',
  '命中规则': 'Matching rule',
  '实际出口': 'Exit',
  '手动选择': 'Manual selection',
  '自动选择': 'Automatic selection',
  '直接连接目标': 'Direct connection',
  '使用方式': 'How it works',
  '通过 SSH 使用': 'Using SSH',
  '一个 SSH 窗口就够了': 'Manage over SSH',
  '登录服务器就能切换节点、查看连接，无需另开 Web 面板或管理端口。':
    'Switch nodes and inspect connections over SSH. No web dashboard or extra port needed.',
  '订阅': 'Profiles',
  '覆写': 'Overrides',
  '更新订阅，保留自己的规则': 'Keep rules across updates',
  '在演示中为指定域名添加直连规则，保存前查看差异。更新订阅后，规则依然保留。':
    'Try adding a direct route for a domain in the demo. Review the diff before saving. The rule survives profile updates.',
  '添加规则并检查差异': 'Add a rule and review the diff',
  '退出界面，内核继续运行': 'Leave Mihomo running',
  '按 q 退出界面，Mihomo 继续运行。可随时查看状态，也能输出 JSON 供脚本读取。':
    'Press q to leave the UI while Mihomo keeps running. Check its status anytime or get JSON for scripts.',
  '后台运行': 'Background services',
  '看完整演示': 'Watch the full demo',
  '通过 SSH 使用时，请在远端安装。': 'Using SSH? Install on the remote host.',
  '推荐使用 Nerd Fonts': 'Nerd Fonts recommended',
  '让客户端显示与演示相同的图标。': 'Get the same icons you see in the demo.',
  '配置本地终端字体': 'Set up your terminal font',
  '安装后的步骤': 'After installation',
  '安装客户端': 'Install the client',
  '验证请求': 'Verify a request',
  '安装内核': 'Install the core',
  '导入订阅': 'Import a profile',
  '启动并选节点': 'Select a node',
  '在线安装': 'Online install',
  '下载慢或失败时使用': 'For slow or failed downloads',
  '加速安装': 'mirror installation',
  '候选镜像地址': 'Mirror URLs',
  '在客户端选择「GitHub 加速」，将复制的地址粘贴到「加速地址」。':
    'In lazyclash, choose “GitHub acceleration” and paste a URL below into “Acceleration URL”.',
  '镜像由第三方运营，可用性因网络而异。请只使用你信任的镜像。':
    'These third-party mirrors may be unavailable on your network. Only use mirrors you trust.',
  '在终端中运行': 'Run in your terminal',
  '安装位置与 PATH': 'Install location and PATH',
  '启动': 'launch',
  '安装后运行': 'After installation, run',
  '源码': 'Source',
  '使用 Git、Go 1.26 或更高版本、Python 3 和 Make 构建。下次可直接运行 ./bin/lazyclash。':
    'Build with Git, Go 1.26 or later, Python 3 and Make. Next time, run ./bin/lazyclash directly.',
  '安装命令': 'Installation commands',
  '安装方式': 'Installation methods',
  '查看安装脚本': 'View install script',
  '下载发行包': 'Download a release',
  '发行包': 'Releases',
  '复制命令': 'Copy command',
  '切换配色': 'Switch theme',
  '湖边昼夜切换': 'Switch day and night by the lake',
  '摸摸它': 'Pet the cat',
  '轻拍睡猫': 'Pat the sleeping cat',
};

export function siteText(url: URL) {
  const lang = localeOf(url);
  return {
    lang, cliLang: lang === 'en' ? 'en' : 'zh-Hans', base: baseFor(lang), t: translator(en, lang),
    guide: (page = '', section?: keyof typeof sections) => guideLink(lang, page, section),
  };
}
