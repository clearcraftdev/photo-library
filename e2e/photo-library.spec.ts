import { expect, test, Page } from '@playwright/test';
const photo = (id: number) => ({
  id: String(id),
  author: `Author ${id}`,
  width: 1200,
  height: 900,
  url: 'https://example.com',
  download_url: `https://picsum.photos/id/${id}/1200/900`,
});
const pageData = (page: number) => Array.from({ length: 12 }, (_, i) => photo((page - 1) * 12 + i));
const illustration =
  '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450"><rect width="600" height="450" fill="#c9d9cf"/><circle cx="460" cy="110" r="55" fill="#eee4c5"/><path d="M0 450 200 100 400 450M200 450 470 220 600 450" fill="#638b77"/></svg>';
async function images(page: Page) {
  await page.route('https://picsum.photos/id/**', (route) =>
    route.request().url().endsWith('/info')
      ? route.fulfill({ json: photo(Number(route.request().url().split('/')[4])) })
      : route.fulfill({ contentType: 'image/svg+xml', body: illustration }),
  );
}
test.beforeEach(async ({ page }) => {
  // Deterministic stream start (page 1) and 200 ms latency for the paged fixtures below.
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await images(page);
  await page.route('https://picsum.photos/v2/list?**', (route) => {
    const n = Number(new URL(route.request().url()).searchParams.get('page'));
    return route.fulfill({ json: n < 4 ? pageData(n) : [] });
  });
});
test('saves, persists, opens and removes a favorite with the shared header', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Add photo 0 by Author 0 to favorites', exact: true })
    .click();
  const saved = page.getByRole('button', {
    name: 'Photo 0 by Author 0, saved to favorites',
    exact: true,
  });
  await saved.click();
  await expect(saved).not.toHaveAttribute('aria-pressed');
  await page.getByRole('navigation').getByRole('link', { name: 'Favorites', exact: true }).click();
  await expect(page.locator('app-photo-card')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('app-photo-card')).toHaveCount(1);
  await page.getByRole('link', { name: 'View photo 0 by Author 0', exact: true }).click();
  await expect(page).toHaveURL(/\/photos\/0$/);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Remove from favorites' })).toBeVisible();
  await expect(page.locator('app-header a.active')).toHaveText('Favorites');
  await expect(page.locator('app-photo-details-page img')).toBeVisible();
  await page.getByRole('button', { name: 'Remove from favorites' }).click();
  await expect(page).toHaveURL(/\/favorites$/);
  await expect(page.getByRole('heading', { name: 'No favorites yet' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'No favorites yet' })).toBeVisible();
});
test('loads next pages on scrolling, keeps header visible and avoids duplicates', async ({
  page,
}) => {
  const requests: number[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/v2/list'))
      requests.push(Number(new URL(r.url()).searchParams.get('page')));
  });
  await page.goto('/');
  await expect(page.locator('app-photo-card')).toHaveCount(12);
  await page
    .getByRole('button', { name: 'Load more photos', exact: true })
    .scrollIntoViewIfNeeded();
  await expect(page.locator('app-photo-card')).toHaveCount(24);
  await expect(page.locator('app-header')).toBeInViewport();
  expect(requests).toEqual([1, 2]);
  const names = await page
    .locator('app-photo-card button')
    .evaluateAll((elements) => elements.map((e) => e.getAttribute('aria-label')));
  expect(new Set(names).size).toBe(24);
});
test('shows loading, retains existing photos after an error and retries the same page', async ({
  page,
}) => {
  let failures = 3; // the request and both automatic retries fail
  await page.route('https://picsum.photos/v2/list?**', async (route) => {
    const n = Number(new URL(route.request().url()).searchParams.get('page'));
    if (n === 2 && failures-- > 0) return route.fulfill({ status: 503, body: 'Unavailable' });
    return route.fulfill({ json: pageData(n) });
  });
  await page.goto('/');
  await expect(page.getByText('Loading photos…', { exact: true })).toBeVisible();
  await expect(page.locator('app-photo-card')).toHaveCount(12);
  await page
    .getByRole('button', { name: 'Load more photos', exact: true })
    .scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.locator('app-photo-card')).toHaveCount(12);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('app-photo-card')).toHaveCount(24);
});
test('handles invalid storage, an empty catalogue and an unknown deep link', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('photo-library.favorites.v1', '{broken'));
  await page.route('https://picsum.photos/v2/list?**', (route) => route.fulfill({ json: [] }));
  await page.goto('/');
  await expect(page.getByText('No photos available')).toBeVisible();
  await expect(
    page.getByText('Saved favorites could not be read.', { exact: false }),
  ).toBeVisible();
  await page.goto('/photos/not-a-photo');
  await expect(page.getByRole('heading', { name: 'Photo not found' })).toBeVisible();
});
test('supports keyboard saving and has no horizontal overflow', async ({ page }) => {
  await page.goto('/');
  const button = page.getByRole('button', {
    name: 'Add photo 0 by Author 0 to favorites',
    exact: true,
  });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Photo 0 by Author 0, saved to favorites', exact: true }),
  ).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/photos-${test.info().project.name}.png` });
});

test('automatically fills an underfilled viewport without scrolling', async ({ page }) => {
  const requests: number[] = [];
  await page.route('https://picsum.photos/v2/list?**', (route) => {
    const n = Number(new URL(route.request().url()).searchParams.get('page'));
    requests.push(n);
    return route.fulfill({ json: n === 1 ? [photo(0)] : n === 2 ? pageData(2) : [] });
  });
  await page.goto('/');
  await expect(page.locator('app-photo-card')).toHaveCount(13);
  expect(requests).toEqual([1, 2]);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('keeps a favorite usable when the image CDN fails', async ({ page }) => {
  await page.route('https://picsum.photos/id/**', (route) => route.abort());
  await page.goto('/');
  const card = page.getByRole('button', {
    name: 'Add photo 0 by Author 0 to favorites',
    exact: true,
  });
  await expect(card.getByText('Image unavailable')).toBeVisible();
  await card.click();
  await page.getByRole('navigation').getByRole('link', { name: 'Favorites', exact: true }).click();
  await page.getByRole('link', { name: 'View photo 0 by Author 0', exact: true }).click();
  await expect(page.getByText('Image unavailable')).toBeVisible();
  await page.getByRole('button', { name: 'Remove from favorites' }).click();
  await expect(page.getByRole('heading', { name: 'No favorites yet' })).toBeVisible();
});

test('shows a visible focus indicator on header navigation', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const photos = page.getByRole('navigation').getByRole('link', { name: 'Photos', exact: true });
  await expect(photos).toBeFocused();
  await expect(photos).toHaveCSS('outline-style', 'solid');
  await expect(photos).toHaveCSS('outline-width', '3px');
});
