import { baseFor, guideLink, localeOf, translator, type sections } from './locale';

export const repository = 'https://github.com/lazyclash/lazyclash';

// Server-rendered copy. The Chinese strings also serve as type-checked keys.
const en = {
  'lazyclash · Linux 上的 Mihomo 终端客户端': 'lazyclash · A terminal client for Mihomo on Linux',
  'lazyclash 是一款轻量的 Mihomo 终端客户端（TUI）。在 Linux 本机或 SSH 会话中，用鼠标切换节点，用快捷键整组测速，按域名查看规则和代理链。':
    'lazyclash is a lightweight Mihomo TUI for Linux. Switch nodes with a click, test a group with a shortcut and trace connections by domain, locally or over SSH.',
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
  '将熟悉的 GUI 操作体验带入终端。': 'Bring a familiar GUI experience to your terminal.',
  '发行版本': 'Releases',
  '安装 lazyclash': 'Install lazyclash',
  '更多链接': 'More links',
  '使用指南': 'Guides',
  '返回顶部': 'Back to top',
  '反馈问题': 'Report an issue',
  '使用方式': 'How it works',
  '本地、远程一样顺手': 'Local or over SSH',
  '在 Linux 桌面或 SSH 会话中管理代理，': 'Manage proxies on Linux, locally or over SSH. ',
  '日常使用无需 root。': 'No root needed for everyday use.',
  '权限与系统实例': 'Permissions and instances',
  '退出': 'Quit',
  '退出界面，代理照常运行': 'Keep your proxy running',
  'Mihomo 在后台持续运行，随时打开终端继续管理。': 'Press q to leave Mihomo running. Reopen the interface anytime.',
  '后台运行': 'Background services',
  '轻松接入自动化': 'Ready for automation',
  '用命令行查询状态、诊断连接，让脚本直接读取 JSON 输出。':
    'Check status and diagnose connections from the CLI. Read the JSON output in your scripts.',
  '命令行与诊断': 'CLI and diagnostics',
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
    guide: (page: string, section?: keyof typeof sections) => guideLink(lang, page, section),
  };
}
