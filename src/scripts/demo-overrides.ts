import { t } from '../i18n/client';
import { demo, notify, showSheet } from './demo-ui';

// Only the two built-in examples can change. No user configuration is loaded.
const prepend = 'DOMAIN-SUFFIX,cloudflare.com,DIRECT';
const original = 'DOMAIN-SUFFIX,cloudflare.com,PROXY';

export function initOverrides(active: () => HTMLButtonElement, refresh: () => void) {
  function configuration(card: HTMLButtonElement, source = false) {
    const rules = [
      ...(!source && card.hasAttribute('data-direct') ? [prepend] : []),
      'RULE-SET,private_ip,DIRECT', 'RULE-SET,private_domain,DIRECT',
      'DOMAIN-SUFFIX,github.com,PROXY', 'DOMAIN-SUFFIX,example.com,DIRECT',
      'RULE-SET,google_domain,AUTO', 'DOMAIN,office.example.org,' + t('办公'), original,
      '…', 'MATCH,PROXY',
    ];
    const ipv6 = source || !demo.hasAttribute('data-dns-override');
    return [
      '# ' + card.getAttribute('aria-label') + ' · ' + t('示例片段'),
      'dns:', '  ipv6: ' + ipv6, 'rules:',
      ...rules.map(rule => rule === '…' ? '  # …' : '  - ' + rule),
    ].join('\n');
  }

  function runtime() {
    showSheet(t('运行时订阅'), configuration(active()));
  }

  function open(card?: HTMLButtonElement) {
    const owner = card ?? demo;
    const attribute = card ? 'data-direct' : 'data-dns-override';
    const enabled = owner.hasAttribute(attribute);
    const title = card ? t('覆写') + ' · ' + card.getAttribute('aria-label') : t('全局覆写');
    const scope = card ? t('仅此订阅') : t('所有订阅');
    const change = card ? (enabled ? t('移除前置规则') : t('添加前置规则')) :
      (enabled ? t('停用覆写') : t('启用覆写'));

    function preview() {
      const target = card ?? active();
      const diff = card ? [
        (enabled ? '- ' : '+ ') + prepend,
        '  …',
        '  ' + original,
      ] : [
        '  dns:',
        '-   ipv6: ' + !enabled,
        '+   ipv6: ' + enabled,
      ];
      showSheet(t('配置预览') + ' · ' + t('差异'), [
        scope + ' · ' + target.getAttribute('aria-label'), '', ...diff, '',
        card ? t('规则模式下，先匹配的规则生效。') : t('此示例使用全局 DNS 覆写。'),
      ].join('\n'), [
        { label: t('返回'), run: () => open(card) },
        { label: t('保存'), run: () => {
          owner.toggleAttribute(attribute, !enabled);
          refresh();
          if (card && card !== active()) notify(t('已保存，选用此订阅后生效'));
          else notify(demo.dataset.running === 'true' ? t('已保存并生效') : t('已保存，下次启动时生效'));
        } },
      ]);
    }

    showSheet(title, [
      [t('适用范围'), scope],
      [card ? t('规则') : t('全局 YAML 覆写'), card ? prepend : 'dns:\n  ipv6: false', true],
      [t('状态'), enabled ? t('已开启') : t('已关闭')],
      [t('说明'), card ? t('让 cloudflare.com 及其子域名直连。更新订阅后仍保留此规则。') :
        t('关闭 DNS 的 IPv6 地址解析。订阅覆写和实例设置优先。')],
    ], [{ label: t('返回') }, { label: change, run: preview }]);
  }

  return { open, runtime, source: (card: HTMLButtonElement) => showSheet(t('订阅原文'), configuration(card, true)) };
}
