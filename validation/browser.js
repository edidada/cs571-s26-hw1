async (page) => {
  const checks = [];
  const assert = (condition, label) => {
    if (!condition) throw new Error(label);
    checks.push(label);
  };
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://cs571api.cs.wisc.edu/**', async route => {
    if (route.request().url().endsWith('badgerguard.js')) {
      await route.fulfill({contentType: 'application/javascript', body: 'window.CS571 = {getBadgerId: () => "fixture-only"};'});
    } else {
      assert(route.request().headers()['x-cs571-id'] === 'fixture-only', 'API request includes fixture ID');
      await route.fulfill({contentType: 'application/json', body: JSON.stringify({name: 'Fixture Bagel', price: '1.25'})});
    }
  });
  const root = '__ROOT__';
  for (const name of ['index', 'about-us', 'order', 'jobs', 'contact']) {
    await page.goto(`${root}/${name}.html`);
    const links = await page.locator('nav a').allTextContents();
    assert(links.join('|') === 'Home|About Us|Order|Jobs|Contact', `${name}: navigation order`);
    if (name === 'index') {
      await page.waitForFunction(() => document.getElementById('feature').innerText.includes('Fixture Bagel'));
      assert((await page.locator('#feature').innerText()).includes('$1.25'), 'featured fixture displays');
    }
  }
  await page.goto(`${root}/about-us.html`);
  assert(await page.locator('main h2').count() > 0 && await page.locator('main h3').count() > 0, 'multiple heading levels');
  assert(await page.locator('main strong').count() > 0 && await page.locator('main em').count() > 0, 'bold and italic semantics');
  assert(await page.locator('main img').evaluate(img => img.complete && img.naturalWidth > 0 && img.alt.length > 0), 'accessible loaded bagel image');
  await page.screenshot({path: 'output/playwright/about.png', fullPage: true});
  await page.goto(`${root}/order.html`);
  await page.evaluate(() => {
    window.__testAlerts = [];
    window.alert = message => window.__testAlerts.push(String(message));
  });
  const dialog = async (selector, expected) => {
    await page.locator(selector).click();
    const actual = await page.evaluate(() => window.__testAlerts.pop());
    assert(actual === expected, `${selector}: ${expected}`);
  };
  for (const [id, quantity] of [['apple', '2'], ['bagel', '3'], ['coconut', '1']]) await page.locator(`#${id}-quantity`).fill(quantity);
  await dialog('#btn-subtotal', 'Your subtotal is: $5.50');
  await page.locator('#state-tax').selectOption('AL');
  await dialog('#btn-sales-tax', 'Your sales tax is: $0.22');
  await dialog('#btn-checkout', 'Your total bill is: $5.72');
  await page.locator('#state-tax').selectOption('FL');
  await dialog('#btn-sales-tax', 'Your sales tax is: $0.33');
  await dialog('#btn-checkout', 'Your total bill is: $5.83');
  await dialog('#btn-what-is-my-sales-tax', 'The sales tax rate for FL is 6.00%');
  await page.locator('#state-tax').selectOption('AK');
  await dialog('#btn-sales-tax', 'Your sales tax is: $0.00');
  // Add an item only in the independent test to detect hardcoded product names.
  await page.evaluate(() => {
    ITEMS.push('fixture-item');
    const holder = document.createElement('div');
    holder.innerHTML = '<span id="fixture-item-price">1.23</span><input id="fixture-item-quantity" value="2">';
    document.body.append(holder);
  });
  await dialog('#btn-subtotal', 'Your subtotal is: $7.96');
  await page.screenshot({path: 'output/playwright/order.png', fullPage: true});
  await page.goto(`${root}/jobs.html`);
  await page.evaluate(() => {
    window.__testAlerts = [];
    window.alert = message => window.__testAlerts.push(String(message));
  });
  await dialog('input[type=submit]', 'Please select a job!');
  for (const job of ['cashier', 'stocker', 'janitor']) {
    await page.locator(`#${job}`).check();
    const value = await page.locator(`#${job}`).inputValue();
    await dialog('input[type=submit]', `Thank you for applying to be a ${value}!`);
  }
  await page.locator('#janitor').evaluate(input => input.value = 'Fixture role');
  await dialog('input[type=submit]', 'Thank you for applying to be a Fixture role!');
  const styles = await page.evaluate(() => {
    const button = document.querySelector('input[type=submit]');
    const primary = getComputedStyle(button);
    const other = document.createElement('button');
    other.className = 'secondary-button';
    document.body.append(other);
    const secondary = getComputedStyle(other);
    return [primary.backgroundColor, secondary.backgroundColor, primary.padding, secondary.padding, primary.borderWidth, secondary.borderWidth];
  });
  assert(styles[0] !== styles[1] && styles[2] !== styles[3] && styles[4] !== styles[5], 'three distinct button styles');
  await page.screenshot({path: 'output/playwright/jobs.png', fullPage: true});
  assert(errors.length === 0, `no page errors: ${errors.join(', ')}`);
  return {marker: 'HW1_BROWSER_CHECKS_PASSED', checks: checks.length, api: 'explicit intercepted fixture; real provider NOT validated'};
}
