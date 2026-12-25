import type { ParentProps } from 'solid-js';
import { HydrationScript } from '@solidjs/web';

import appCss from './App.css?raw';

// The document shell (the index.html replacement), picked up by the
// src/Document.* convention; it must render the full <html> and ships no
// inline dehydration script — QueryClientProvider streams its entries
// through Solid's hydration serializer. The global stylesheet is inlined
// once in <head> so the first paint has no render-blocking CSS request.
export default function Document(props: ParentProps) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="dark" />
        <meta name="theme-color" content="#000000" />
        <meta
          name="description"
          content="A heavily opinionated website template built to allow design innovation in an environment made for AI model usage and optimized for NixOS."
        />
        <link rel="icon" href="/favicon.ico" />
        <title>Solid App</title>
        <style data-app-css="true" innerHTML={appCss} />
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
