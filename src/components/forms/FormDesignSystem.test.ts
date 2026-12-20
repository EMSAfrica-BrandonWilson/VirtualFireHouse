import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ServerStyleSheet } from 'styled-components';

const requireModule = createRequire(import.meta.url);
const { FormGlobalStyles } = requireModule('./FormDesignSystem.tsx') as typeof import('./FormDesignSystem');

test('form typography matches the page paragraph and covers unwrapped controls', () => {
  const sheet = new ServerStyleSheet();
  try {
    renderToStaticMarkup(sheet.collectStyles(React.createElement(FormGlobalStyles)));
    const css = sheet.getStyleTags();
    assert.match(css, /label,legend,input[^{}]+select,textarea,form p,\.form-design p\{/);
    assert.match(css, /font-family:'Segoe UI Variable Display','Poppins',Arial,sans-serif!important/);
    assert.match(css, /font-size:1\.40625rem!important/);
    assert.match(css, /letter-spacing:1\.25px!important/);
    assert.match(css, /line-height:25px!important/);
    assert.match(css, /label\{font-weight:normal!important;/);
  } finally {
    sheet.seal();
  }
});
