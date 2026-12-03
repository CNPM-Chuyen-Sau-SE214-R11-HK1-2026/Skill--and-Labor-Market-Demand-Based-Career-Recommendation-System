/** Render-error probes in a dev browser. Deliberate probe errors are expected. */
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const web = process.env.E2E_FRONTEND_URL || 'http://localhost:3000';

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  try {
    for (const probe of ['global-render-error', 'route-render-error', 'route-404']) {
      const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
      await page.goto(`${web}/login`);
      await page.getByRole('button', { name: 'Đăng nhập', exact: true }).waitFor();
      await page.evaluate(async probeName => {
        const boundarySource = await (await fetch('/src/routes/GlobalErrorBoundary.tsx')).text();
        const mainSource = await (await fetch('/src/main.tsx')).text();
        // Preserve Vite's version query so hooks use the application's actual router context.
        const reactUrl = boundarySource.match(/"([^"]*\/react\.js[^\"]*)"/)[1];
        const routerUrl = boundarySource.match(/"([^"]*\/react-router-dom\.js[^\"]*)"/)[1];
        const domUrl = mainSource.match(/"([^"]*\/react-dom_client\.js[^\"]*)"/)[1];
        const reactModule = await import(reactUrl);
        const React = reactModule.default ?? reactModule;
        const domModule = await import(domUrl);
        const { createRoot } = domModule.default ?? domModule;
        const { GlobalErrorBoundary, RouteErrorPage } = await import('/src/routes/GlobalErrorBoundary.tsx');
        const mount = document.createElement('div');
        document.getElementById('root').remove();
        document.body.appendChild(mount);
        const root = createRoot(mount);
        const Broken = () => { throw new Error('W5_PROBE_PRIVATE_ERROR_DETAIL'); };
        if (probeName === 'global-render-error') {
          root.render(React.createElement(GlobalErrorBoundary, null, React.createElement(Broken)));
        } else {
          const { createMemoryRouter, RouterProvider } = await import(routerUrl);
          const route = { path: '/', element: React.createElement(Broken), errorElement: React.createElement(RouteErrorPage) };
          if (probeName === 'route-404') route.loader = () => { throw new Response('W5_PROBE_PRIVATE_ERROR_DETAIL', { status: 404 }); };
          const router = createMemoryRouter([route]);
          root.render(React.createElement(RouterProvider, { router, future: { v7_startTransition: true } }));
        }
      }, probe);
      const heading = probe === 'route-404' ? 'Không tìm thấy trang bạn cần' : 'Trang đang gặp sự cố';
      await page.getByRole('heading', { name: heading, exact: true }).waitFor();
      assert.ok(!(await page.locator('body').innerText()).includes('W5_PROBE_PRIVATE_ERROR_DETAIL'));
      const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      assert.ok(widths[0] <= widths[1]);
      console.log(`PASS: ${probe}: friendly recovery screen, no internal error details, fits 375px`);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
