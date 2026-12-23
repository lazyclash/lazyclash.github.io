import type { SatteriProcessorOptions } from '@astrojs/markdown-satteri';

// GFM tables have one header row and no nested tables or spanning cells.
// Copy the translated headers into wide tables for the narrow reading layout.
export const guideTables: SatteriProcessorOptions['hastPlugins'] = [() => {
  let columns: string[] = [];
  let index = 0;
  return {
    name: 'guide-table-labels',
    element: {
      filter: ['table', 'tr', 'th', 'td'],
      visit(node, ctx) {
        switch (node.tagName) {
          case 'table':
            columns = [];
            break;
          case 'tr':
            index = 0;
            break;
          case 'th':
            columns.push(ctx.textContent(node));
            ctx.setProperty(node, 'scope', 'col');
            break;
          case 'td':
            if (columns.length > 2) ctx.setProperty(node, 'data-column', columns[index++]);
        }
      },
    },
  };
}];
