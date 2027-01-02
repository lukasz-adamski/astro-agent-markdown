export const EXAMPLE = `<!doctype html>
<html lang="en">
  <head>
    <title>Installation | Acme Docs</title>
    <meta name="description" content="How to install Acme.">
    <style>.tabs { display: flex }</style>
  </head>
  <body>
    <header>
      <nav><a href="/">Acme</a> <a href="/docs/">Docs</a> <a href="/blog/">Blog</a></nav>
    </header>
    <main>
      <h1>Installation</h1>
      <div role="tablist">
        <button role="tab" id="tab-npm" aria-selected="true">npm</button>
        <button role="tab" id="tab-pnpm">pnpm</button>
      </div>
      <div role="tabpanel" aria-labelledby="tab-npm">
        <pre><code class="language-sh">npm install acme</code></pre>
      </div>
      <div role="tabpanel" aria-labelledby="tab-pnpm" hidden>
        <pre><code class="language-sh">pnpm add acme</code></pre>
      </div>
      <aside aria-label="Tip"><p>Requires Node.js 22.</p></aside>
      <table>
        <thead><tr><th>Option</th><th>Default</th></tr></thead>
        <tbody>
          <tr><td><code>cache</code></td><td>on</td></tr>
          <tr><td><code>dir</code></td><td>.acme</td></tr>
        </tbody>
      </table>
      <h2><button aria-expanded="false" aria-controls="answer">Does it work offline?</button></h2>
      <div id="answer" hidden><p>Yes, once <a href="../config/">configured</a>.</p></div>
      <form><label>Newsletter <input type="email"></label><button>Subscribe</button></form>
    </main>
    <footer>© Acme</footer>
    <script>window.analytics = []</script>
  </body>
</html>
`;
