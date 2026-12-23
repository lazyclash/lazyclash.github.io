import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import { guideTables } from './src/guide-tables';

const site = 'https://lazyclash.pages.dev';
const base = '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  markdown: { processor: satteri({ hastPlugins: guideTables }) },
  // Reuse the README screenshot without exposing the rest of the repository.
  vite: { server: { fs: { allow: ['.', 'docs/images/overview.png'] } } },
  integrations: [
    sitemap({
      i18n: { defaultLocale: 'zh', locales: { en: 'en', zh: 'zh-CN' } },
      filter: (url) => !new URL(url).pathname.startsWith('/zh/'),
    }),
    starlight({
      title: 'lazyclash',
      disable404Route: true,
      locales: { root: { label: '简体中文', lang: 'zh-CN' }, en: { label: 'English', lang: 'en' } },
      favicon: '/icon.png',
      expressiveCode: { defaultProps: { wrap: true } },
      editLink: { baseUrl: 'https://github.com/lazyclash/lazyclash.github.io/edit/master/' },
      sidebar: [
        {
          label: 'First steps', translations: { 'zh-CN': '初次使用' },
          items: ['guide', 'guide/start', 'guide/pages'],
        },
        {
          label: 'Everyday tasks', translations: { 'zh-CN': '日常操作' },
          items: ['guide/subscriptions', 'guide/nodes', 'guide/proxy', 'guide/overrides'],
        },
        {
          label: 'Services and permissions', translations: { 'zh-CN': '服务与权限' },
          items: ['guide/ssh', 'guide/background', 'guide/permissions', 'guide/updates'],
        },
        {
          label: 'Reference', translations: { 'zh-CN': '参考手册' },
          items: ['guide/shortcuts', 'guide/cli', 'guide/settings'],
        },
        {
          label: 'Help', translations: { 'zh-CN': '帮助' },
          items: ['guide/troubleshoot', 'guide/faq'],
        },
      ],
      customCss: ['./src/styles/docs.css'],
      components: {
        Head: './src/components/DocsHead.astro',
        Header: './src/components/SiteNav.astro',
        PageTitle: './src/components/GuideTitle.astro',
        MarkdownContent: './src/components/GuideContent.astro',
        MobileMenuFooter: './src/components/MobileMenuFooter.astro',
        ThemeProvider: './src/components/ThemeProvider.astro',
      },
    }),
  ],
});
