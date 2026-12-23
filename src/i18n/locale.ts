export type Locale = 'zh-CN' | 'en';

export function localeOf(url: URL): Locale {
  return url.pathname.startsWith(baseFor('en')) ? 'en' : 'zh-CN';
}

export function baseFor(lang: Locale) {
  return import.meta.env.BASE_URL + (lang === 'en' ? 'en/' : '');
}

export function translator<T extends Record<string, string>>(messages: T, lang: Locale) {
  return (source: keyof T & string, ...values: (string | number)[]): string => {
    const text = lang === 'en' ? messages[source] : source;
    let index = 0;
    return values.length ? text.replaceAll('%s', () => String(values[index++])) : text;
  };
}

// Stable address fragments for the same sections in both editions of the guides.
export const sections = {
  '初次使用': 'first-steps',
  '日常操作': 'everyday-tasks',
  '服务与权限': 'services-and-permissions',
  '查阅与排障': 'reference-and-help',
  '先看路由模式': 'check-the-routing-mode',
  '找到可手动选择的组': 'find-a-manual-selector',
  '测速并切换': 'test-and-switch',
  '核对实际出口': 'verify-the-actual-exit',
  '打开远端界面': 'open-the-remote-interface',
  '在远端验证代理': 'verify-the-remote-proxy',
  '断开后检查服务': 'check-the-service-after-disconnecting',
  '适配远端终端': 'adapt-to-the-remote-terminal',
  '什么时候使用覆写': 'when-to-use-overrides',
  '选择修改范围': 'choose-the-scope',
  '覆写生效顺序': 'override-order',
  '让一个域名直连': 'route-a-domain-directly',
  '使用-yaml-覆写': 'use-a-yaml-override',
  '检查差异和生效状态': 'review-the-diff-and-check-the-result',
  '订阅更新后会怎样': 'after-a-profile-update',
  '撤销或修正': 'undo-or-fix-a-change',
  '检查两个版本': 'check-both-versions',
  '按安装渠道更新客户端': 'update-the-client-by-channel',
  '更新或更换内核': 'upgrade-or-replace-the-core',
  '卸载前的检查': 'before-removing-the-core',
  '卸载客户端': 'uninstall-the-client',
  '安装后找不到命令': 'command-not-found-after-installation',
  '启动后为什么没有节点': 'why-are-there-no-nodes',
  '为什么应用仍然直连': 'why-does-my-app-still-connect-directly',
  '退出后代理还在运行吗': 'does-the-proxy-keep-running-after-i-quit',
  '图标显示为方框': 'icons-appear-as-boxes',
  '如何反馈问题': 'how-to-report-a-problem',
  '概览': 'overview',
  '代理': 'proxies',
  '订阅': 'profiles',
  '连接': 'connections',
  '规则': 'rules',
  '日志': 'logs',
  '设置': 'settings',
  '通用偏好': 'general-preferences',
  '内核配置': 'core-configuration',
  '端口与访问': 'ports-and-access',
  '连接与-dns': 'connections-and-dns',
  '运行与资源': 'runtime-and-resources',
  '代理集成': 'proxy-integration',
  '下载与更新': 'downloads-and-updates',
  '用户实例与系统实例': 'user-and-system-instances',
  '适合自动化的命令': 'automation-commands',
  '终端代理': 'terminal-proxy',
  '内核管理': 'core-management',
  '安装与升级': 'installation-and-updates',
  '状态与诊断': 'status-and-diagnostics',
  '非交互使用': 'non-interactive-use',
  'nerd-fonts': 'nerd-fonts',
  '安装-lazyclash': 'install-lazyclash',
  '安装位置与-path': 'install-location-and-path',
  '升级客户端': 'update-the-client',
  '离线安装': 'offline-installation',
  '安装内核': 'install-the-core',
  '候选镜像地址': 'mirror-urls',
  '导入订阅': 'import-a-profile',
  '启动并选择节点': 'start-and-select-a-node',
  '验证代理是否生效': 'verify-the-proxy',
  '安装补充说明': 'installation-notes',
  '当前终端': 'current-shell',
  '关闭当前终端代理': 'turn-off-the-shell-proxy',
  '验证请求': 'verify-a-request',
  '桌面应用': 'desktop-apps',
  '常见问题': 'common-questions',
  '终端代理不生效curl-仍显示远端地址': 'why-does-curl-still-connect-directly',
  '端口被占用怎么办': 'what-if-the-port-is-in-use',
  '虚拟网卡会影响其他账号吗': 'does-tun-affect-other-users',
  '添加订阅': 'add-a-profile',
  '选用更新和删除': 'select-update-or-delete-a-profile',
  '订阅地址默认隐藏': 'hidden-subscription-urls',
  '用覆写调整配置': 'customize-a-profile-with-overrides',
  '直接编辑原文': 'edit-the-source',
  '网站连不上怎么办': 'cannot-reach-a-site',
  '站点多久能响应': 'check-site-latency',
  '查看规则和代理链': 'trace-a-connection',
  '规则为什么这样匹配': 'check-the-matching-rule',
  '节点本身通不通': 'test-a-node',
  '查看日志': 'read-the-logs',
  '安装或授权失败': 'installation-or-authorization-fails',
  '内核启动不了': 'the-core-will-not-start',
  '内核由谁托管': 'who-runs-the-core',
  '注销后继续运行': 'keep-running-after-logout',
  '停止重启和自启': 'stop-restart-and-autostart',
  '查看状态': 'check-status',
  '卸载内核': 'uninstall-the-core',
  '用户实例': 'user-instance',
  '系统实例': 'system-instance',
  '虚拟网卡': 'tun',
  '用户首次开启': 'enable-user-tun',
  'root-开启整机-tun': 'enable-host-tun-as-root',
  '生效与排查': 'verify-and-troubleshoot',
  '页面速查': 'page-reference',
  '按延迟选择节点': 'choose-a-node-by-latency',
  '查看状态与诊断': 'status-and-diagnostics',
  '启停内核': 'start-and-stop-the-core',
};

export function guideLink(lang: Locale, guide: string, section?: keyof typeof sections) {
  const slug = section && (lang === 'en' ? sections[section] : section);
  return baseFor(lang) + 'guide/' + (guide ? guide + '/' : '') + (slug ? '#' + slug : '');
}
