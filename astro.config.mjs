import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import { guideTables } from './src/guide-tables';

const site = 'https://lazyclash.github.io';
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
      sidebar: [
        {
          label: 'Guides',
          translations: { 'zh-CN': '使用指南' },
          items: ['guide/start', 'guide/pages', 'guide/settings', 'guide/proxy', 'guide/subscriptions', 'guide/cli',
            'guide/troubleshoot', 'guide/background', 'guide/permissions', 'guide/shortcuts'],
        },
      ],
      customCss: ['./src/styles/docs.css'],
      components: {
        Head: './src/components/DocsHead.astro',
        Header: './src/components/SiteNav.astro',
        MarkdownContent: './src/components/GuideContent.astro',
        MobileMenuFooter: './src/components/MobileMenuFooter.astro',
        ThemeProvider: './src/components/ThemeProvider.astro',
      },
    }),
  ],
});
