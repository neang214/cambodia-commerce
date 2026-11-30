import { client, pngFile, startServer } from './helpers';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { io as connect, type Socket } from 'socket.io-client';

let app: Awaited<ReturnType<typeof startServer>>;
let call: ReturnType<typeof client>;
let outbox: Map<string, string>;

type Person = { token: string; refresh: string; id: string; phone: string };
let admin: Person, mod: Person, owner: Person, rival: Person, buyer: Person, buyer2: Person, staff: Person;
const ids: Record<string, string> = {};

before(async () => {
  app = await startServer();
  call = client(app.base);
  outbox = (await import('../src/lib/providers')).testOutbox;
});
after(async () => app.stop());

let phoneCounter = 100000;
async function register(name: string): Promise<Person> {
  const phone = `+85512${++phoneCounter}`;
  await call(202, 'POST', '/auth/otp/request', { body: { phone, purpose: 'SIGN_UP' } });
  const r = await call(201, 'POST', '/auth/register', {
    body: { phone, code: outbox.get(phone), displayName: name, password: 'password123' },
  });
  return { token: r.accessToken, refresh: r.refreshToken, id: r.user.id, phone };
}
const upload = async (p: Person, visibility: 'PUBLIC' | 'PRIVATE') =>
  (await call(201, 'POST', '/media', { token: p.token, form: pngFile(visibility) })).id as string;
const notificationsFor = async (p: Person) => (await call(200, 'GET', '/me/notifications?limit=100', { token: p.token })).data as any[];

test('auth: OTP sign-up, attempt limit, login, refresh rotation, logout', async () => {
  const phone = '012 345 678';
  await call(202, 'POST', '/auth/otp/request', { body: { phone, purpose: 'SIGN_UP' } });
  const code = outbox.get('+85512345678')!;
  assert.ok(code, 'local number is normalised to +855');
  const wrong = code === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) await call(400, 'POST', '/auth/register', { body: { phone, code: wrong, displayName: 'x' } });
  await call(400, 'POST', '/auth/register', { body: { phone, code, displayName: 'x' } }); // locked after 5 tries

  buyer = await register('Buyer');
  buyer2 = await register('Buyer Two');
  owner = await register('Owner');
  rival = await register('Rival');
  staff = await register('Staff');
  admin = await register('Admin');
  mod = await register('Mod');
  await app.prisma.user.update({ where: { id: admin.id }, data: { role: 'ADMIN' } });
  await app.prisma.user.update({ where: { id: mod.id }, data: { role: 'MODERATOR' } });

  await call(401, 'POST', '/auth/login', { body: { phone: buyer.phone, password: 'nope-nope' } });
  const login = await call(200, 'POST', '/auth/login', { body: { phone: buyer.phone, password: 'password123' } });
  const next = await call(200, 'POST', '/auth/refresh', { body: { refreshToken: login.refreshToken } });
  await call(401, 'GET', '/me', { token: login.accessToken }); // old session ended
  await call(200, 'GET', '/me', { token: next.accessToken });
  await call(401, 'POST', '/auth/refresh', { body: { refreshToken: login.refreshToken } }); // reuse
  await call(401, 'GET', '/me', { token: next.accessToken }); // everything revoked
  await call(401, 'GET', '/me', { token: buyer.token });
  const again = await call(200, 'POST', '/auth/login', { body: { phone: buyer.phone, password: 'password123' } });
  buyer.token = again.accessToken;

  const temp = await call(200, 'POST', '/auth/login', { body: { phone: buyer2.phone, password: 'password123' } });
  await call(204, 'POST', '/auth/logout', { token: temp.accessToken });
  await call(401, 'GET', '/me', { token: temp.accessToken });
  await call(401, 'GET', '/me');
  await call(403, 'GET', '/admin/users', { token: buyer.token });
});

test('auth: web clients get the refresh token only as an httpOnly cookie', async () => {
  const web = await register('Web User');
  const post = (url: string, headers: Record<string, string>, body: unknown = {}) =>
    fetch(`${app.base}/api/v1${url}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });

  const login = await post('/auth/login', { 'x-client': 'web' }, { phone: web.phone, password: 'password123' });
  assert.equal(login.status, 200);
  const body = await login.json();
  assert.ok(body.refreshToken, 'refresh token is returned for cross-origin web clients');
  const setCookie = login.headers.get('set-cookie') ?? '';
  assert.match(setCookie, /cc_rt=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /Path=\/api\/v1\/auth/);
  const cookie = setCookie.split(';')[0]!;

  // Without the custom header (e.g. a cross-site form post) the cookie is ignored.
  assert.equal((await post('/auth/refresh', { cookie })).status, 401);

  const refreshed = await post('/auth/refresh', { cookie, 'x-client': 'web' });
  assert.equal(refreshed.status, 200);
  const next = await refreshed.json();
  assert.ok(next.accessToken);
  const rotated = (refreshed.headers.get('set-cookie') ?? '').split(';')[0]!;
  assert.notEqual(rotated, cookie, 'refresh rotates the cookie');

  // Replaying the old cookie revokes every session.
  assert.equal((await post('/auth/refresh', { cookie, 'x-client': 'web' })).status, 401);
  await call(401, 'GET', '/me', { token: next.accessToken });

  const again = await (await post('/auth/login', { 'x-client': 'web' }, { phone: web.phone, password: 'password123' })).json();
  const logout = await post('/auth/logout', { 'x-client': 'web', authorization: `Bearer ${again.accessToken}` });
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie') ?? '', /cc_rt=;/);
});

test('profile, saved locations and device tokens', async () => {
  const a = await call(201, 'POST', '/me/locations', {
    token: buyer.token,
    body: { label: 'Home', latitude: 11.55, longitude: 104.92, isDefault: true },
  });
  await call(201, 'POST', '/me/locations', {
    token: buyer.token,
    body: { label: 'Work', latitude: 11.57, longitude: 104.9, isDefault: true },
  });
  const list = await call(200, 'GET', '/me/locations', { token: buyer.token });
  assert.equal(list.data.filter((l: any) => l.isDefault).length, 1);
  ids.home = a.id;
  const patched = await call(200, 'PATCH', `/me/locations/${a.id}`, { token: buyer.token, body: { label: 'My home' } });
  assert.equal(patched.isDefault, false);
  await call(404, 'DELETE', `/me/locations/${a.id}`, { token: buyer2.token });
  await call(201, 'POST', '/me/devices', { token: buyer.token, body: { token: 'device-token-0001', platform: 'ANDROID' } });
  const me = await call(200, 'PATCH', '/me', { token: buyer.token, body: { locale: 'EN' } });
  assert.equal(me.locale, 'EN');
});

test('catalog set-up and exchange rate', async () => {
  await call(503, 'GET', '/exchange-rates/current');
  await call(201, 'POST', '/admin/exchange-rates', { token: admin.token, body: { khrPerUsd: 4000 } });
  await call(400, 'POST', '/admin/exchange-rates', { token: admin.token, body: { khrPerUsd: 41 } });
  await call(200, 'POST', '/admin/zones', {
    token: admin.token,
    body: {
      zones: [
        { code: '12', level: 'PROVINCE', type: 'CAPITAL', nameKm: 'ភ្នំពេញ', nameEn: 'Phnom Penh' },
        { code: '1201', parentCode: '12', level: 'DISTRICT', type: 'KHAN', nameKm: 'ចំការមន', nameEn: 'Chamkar Mon' },
        { code: '17', level: 'PROVINCE', type: 'PROVINCE', nameKm: 'សៀមរាប', nameEn: 'Siem Reap' },
      ],
    },
  });
  const provinces = (await call(200, 'GET', '/zones')).data;
  ids.province = provinces.find((z: any) => z.code === '12').id;
  ids.otherProvince = provinces.find((z: any) => z.code === '17').id;
  ids.district = (await call(200, 'GET', `/zones?parentId=${ids.province}`)).data[0].id;

  const root = await call(201, 'POST', '/admin/categories', {
    token: admin.token,
    body: { nameEn: 'Beauty', nameKm: 'សម្រស់', slug: 'beauty' },
  });
  const child = await call(201, 'POST', '/admin/categories', {
    token: admin.token,
    body: { nameEn: 'Skincare', nameKm: 'ថែស្បែក', slug: 'skincare', parentId: root.id, requiresAuthenticityCheck: true },
  });
  ids.root = root.id;
  ids.category = child.id;
  await call(200, 'PUT', `/admin/categories/${root.id}/attributes`, {
    token: admin.token,
    body: { key: 'skinType', labelEn: 'Skin type', dataType: 'SELECT', options: ['oily', 'dry'], isRequired: true },
  });
  const attrs = await call(200, 'GET', `/categories/${child.id}/attributes`);
  assert.equal(attrs.data[0].key, 'skinType', 'inherited');
  const tree = await call(200, 'GET', '/categories');
  assert.equal(tree.data[0].children[0].slug, 'skincare');
});

test('merchant, branch, verification and map discovery', async () => {
  const merchant = await call(201, 'POST', '/merchants', { token: owner.token, body: { businessName: 'Lotus Beauty' } });
  ids.merchant = merchant.id;
  ids.rivalMerchant = (await call(201, 'POST', '/merchants', { token: rival.token, body: { businessName: 'Other Shop' } })).id;
  const branchBody = {
    name: 'Lotus BKK',
    provinceId: ids.province,
    districtId: ids.district,
    addressLine: 'Street 278',
    latitude: 11.55,
    longitude: 104.925,
    telegramHandle: '@lotus_shop',
  };
  await call(400, 'POST', `/merchants/${ids.merchant}/branches`, {
    token: owner.token,
    body: { ...branchBody, provinceId: ids.otherProvince },
  });
  await call(403, 'POST', `/merchants/${ids.merchant}/branches`, { token: rival.token, body: branchBody });
  ids.branch = (await call(201, 'POST', `/merchants/${ids.merchant}/branches`, { token: owner.token, body: branchBody })).id;
  ids.rivalBranch = (
    await call(201, 'POST', `/merchants/${ids.rivalMerchant}/branches`, {
      token: rival.token,
      body: { ...branchBody, name: 'Other', latitude: 11.58, longitude: 104.9 },
    })
  ).id;
  await call(200, 'PATCH', `/branches/${ids.branch}`, { token: owner.token, body: { status: 'ACTIVE' } });
  await call(200, 'PATCH', `/branches/${ids.rivalBranch}`, { token: rival.token, body: { status: 'ACTIVE' } });

  const nearby = '/branches/nearby?lat=11.5501&lng=104.9251&radiusM=10000';
  assert.equal((await call(200, 'GET', nearby)).data.length, 0, 'hidden until the business is approved');
  await call(404, 'GET', `/branches/${ids.branch}`);
  await call(200, 'GET', `/branches/${ids.branch}`, { token: owner.token });

  const doc = await upload(owner, 'PRIVATE');
  const publicDoc = await upload(owner, 'PUBLIC');
  const request = {
    type: 'BUSINESS_LICENSE',
    merchantId: ids.merchant,
    documents: [{ mediaId: publicDoc, type: 'BUSINESS_REGISTRATION' }],
  };
  await call(400, 'POST', '/verifications', { token: owner.token, body: request });
  request.documents[0]!.mediaId = doc;
  const verification = await call(201, 'POST', '/verifications', { token: owner.token, body: request });
  await call(409, 'POST', '/verifications', { token: owner.token, body: request });
  await call(403, 'GET', `/media/${doc}/url`, { token: buyer.token });
  const signed = await call(200, 'GET', `/media/${doc}/url`, { token: mod.token });
  const file = await fetch(signed.url.replace('http://localhost:4000', app.base));
  assert.equal(file.status, 200);
  assert.equal(file.headers.get('content-type'), 'image/png');
  assert.equal((await fetch(`${app.base}/api/v1/media/${doc}/file?token=bad`)).status, 401);
  assert.equal((await call(200, 'GET', '/moderation/verifications', { token: mod.token })).data.length, 1);
  await call(204, 'POST', `/moderation/verifications/${verification.id}/decide`, { token: mod.token, body: { status: 'APPROVED' } });
  await call(409, 'POST', `/moderation/verifications/${verification.id}/decide`, { token: mod.token, body: { status: 'REJECTED' } });
  await call(204, 'PATCH', `/moderation/merchants/${ids.rivalMerchant}`, { token: mod.token, body: { status: 'ACTIVE' } });

  const found = await call(200, 'GET', nearby);
  assert.deepEqual(
    found.data.map((b: any) => b.id),
    [ids.branch, ids.rivalBranch],
  );
  assert.ok(found.data[0].distanceM < 30);
  assert.equal((await call(200, 'GET', '/branches/nearby?lat=11.55&lng=104.925&radiusM=500')).data.length, 1);

  const allWeek = [1, 2, 3, 4, 5, 6, 7].map((dayOfWeek) => ({ dayOfWeek, openMinute: 0, closeMinute: 1440 }));
  await call(204, 'PUT', `/branches/${ids.branch}/hours`, { token: owner.token, body: { hours: allWeek } });
  const open = await call(200, 'GET', `${nearby}&openNow=true`);
  assert.deepEqual(
    open.data.map((b: any) => b.id),
    [ids.branch],
  );
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  await call(204, 'PUT', `/branches/${ids.branch}/special-hours`, { token: owner.token, body: { date: today, isClosed: true } });
  assert.equal((await call(200, 'GET', `/branches/${ids.branch}`)).isOpenNow, false);
  await call(204, 'DELETE', `/branches/${ids.branch}/special-hours/${today}`, { token: owner.token });
  const detail = await call(200, 'GET', `/branches/${ids.branch}`);
  assert.equal(detail.isOpenNow, true);
  assert.equal(detail.telegramUrl, 'https://t.me/lotus_shop');

  const pins = await call(200, 'GET', '/branches/map?minLat=11.5&minLng=104.8&maxLat=11.6&maxLng=105');
  assert.equal(pins.data.length, 2);
  await call(400, 'GET', '/branches/map?minLat=0&minLng=0&maxLat=20&maxLng=120');
  const media = await upload(owner, 'PUBLIC');
  await call(204, 'PUT', `/branches/${ids.branch}/media`, { token: owner.token, body: { mediaIds: [media] } });
  const shown = (await call(200, 'GET', `/branches/${ids.branch}`)).media[0].media.url as string;
  assert.equal((await fetch(shown.replace('http://localhost:4000', app.base))).status, 200, 'public file is served');
});

test('products: validation, review and search', async () => {
  const base = { categoryId: ids.category, nameEn: 'Rice Water Toner', nameKm: 'ទឹកថែស្បែក', attributes: { skinType: 'oily' } };
  await call(403, 'POST', '/products', { token: buyer.token, body: base });
  await call(400, 'POST', '/products', { token: owner.token, body: { ...base, attributes: {} } });
  await call(400, 'POST', '/products', { token: owner.token, body: { ...base, attributes: { skinType: 'x' } } });
  await call(400, 'POST', '/products', { token: owner.token, body: { ...base, barcode: '8850000000001' } });
  const product = await call(201, 'POST', '/products', { token: owner.token, body: { ...base, barcode: '4006381333931' } });
  assert.equal(product.status, 'PENDING_REVIEW');
  assert.equal(product.authenticityRisk, 'MEDIUM');
  ids.product = product.id;
  await call(409, 'POST', '/products', { token: owner.token, body: { ...base, barcode: '4006381333931' } });
  await call(404, 'GET', `/products/${product.id}`);
  const media = await upload(owner, 'PUBLIC');
  await call(204, 'PUT', `/products/${product.id}/media`, { token: owner.token, body: { mediaIds: [media] } });
  await call(200, 'POST', `/moderation/products/${product.id}/decide`, { token: mod.token, body: { decision: 'APPROVE' } });
  assert.equal((await call(200, 'GET', '/products/barcode/4006381333931')).id, product.id);
  await call(200, 'GET', `/products/${product.slug}`);
});

test('listings, comparison, promotions, history and exchange-rate sync', async () => {
  const l1 = await call(201, 'POST', `/branches/${ids.branch}/listings`, {
    token: owner.token,
    body: { productId: ids.product, currency: 'USD', price: 10 },
  });
  assert.equal(l1.priceKhr, 40000);
  const l2 = await call(201, 'POST', `/branches/${ids.rivalBranch}/listings`, {
    token: rival.token,
    body: { productId: ids.product, currency: 'KHR', price: 38000 },
  });
  assert.equal(l2.priceUsd, '9.5');
  ids.listing = l1.id;
  ids.rivalListing = l2.id;
  await call(409, 'POST', `/branches/${ids.branch}/listings`, {
    token: owner.token,
    body: { productId: ids.product, currency: 'USD', price: 1 },
  });
  await call(403, 'PATCH', `/listings/${l1.id}/price`, { token: rival.token, body: { currency: 'USD', price: 1 } });

  const search = await call(
    200,
    'GET',
    `/products/search?q=toner&lat=11.55&lng=104.92&radiusM=10000&attrs=${encodeURIComponent('{"skinType":"oily"}')}&categoryId=${ids.root}`,
  );
  assert.equal(search.total, 1);
  assert.equal(search.data[0].shopCount, 2);
  assert.equal(search.data[0].minPriceUsd, '9.5');
  assert.ok(search.searchId);
  ids.search = search.searchId;
  assert.equal((await call(200, 'GET', `/products/search?q=${encodeURIComponent('ថែស្បែក')}`)).total, 1);
  assert.equal((await call(200, 'GET', '/products/search?q=tonner&sort=price')).total, 1, 'typo tolerance');
  assert.equal((await call(200, 'GET', `/products/search?attrs=${encodeURIComponent('{"skinType":"dry"}')}`)).total, 0);
  assert.equal((await call(200, 'GET', `/products/search?q=toner&zoneId=${ids.otherProvince}`)).total, 0);

  const promoBody = {
    title: '20% off',
    type: 'PERCENTAGE',
    percentOff: 20,
    items: [{ listingId: l1.id }],
    startsAt: new Date(Date.now() - 1000).toISOString(),
    endsAt: new Date(Date.now() + 86_400_000).toISOString(),
  };
  await call(400, 'POST', `/merchants/${ids.merchant}/promotions`, {
    token: owner.token,
    body: { ...promoBody, items: [{ listingId: l2.id }] },
  });
  const promo = await call(201, 'POST', `/merchants/${ids.merchant}/promotions`, { token: owner.token, body: promoBody });
  let compare = await call(200, 'GET', `/products/${ids.product}/prices?lat=11.55&lng=104.925`);
  assert.equal(compare.data[0].listingId, l2.id);
  await call(200, 'POST', `/promotions/${promo.id}/publish`, { token: owner.token });
  compare = await call(200, 'GET', `/products/${ids.product}/prices?lat=11.55&lng=104.925`);
  assert.equal(compare.data[0].listingId, l1.id);
  assert.equal(compare.data[0].finalPriceUsd, '8');
  assert.equal(compare.data[0].finalPriceKhr, 32000);
  const byDistance = await call(200, 'GET', `/products/${ids.product}/prices?lat=11.58&lng=104.9&sort=distance`);
  assert.equal(byDistance.data[0].listingId, l2.id);
  assert.equal((await call(200, 'GET', `/branches/${ids.branch}/promotions`)).data.length, 1);
  assert.equal((await call(200, 'GET', `/branches/${ids.branch}/listings?q=toner&categoryId=${ids.root}`)).data[0].finalPriceUsd, '8');
  await call(409, 'PUT', `/promotions/${promo.id}`, { token: owner.token, body: promoBody });
  await call(200, 'POST', `/promotions/${promo.id}/cancel`, { token: owner.token });

  await call(409, 'PATCH', `/listings/${l1.id}/price`, { token: owner.token, body: { currency: 'USD', price: 10 } });
  await call(429, 'POST', `/listings/${l1.id}/confirm-price`, { token: owner.token });
  const rate = await call(201, 'POST', '/admin/exchange-rates', { token: admin.token, body: { khrPerUsd: 4123.45 } });
  assert.equal(rate.updatedListings, 2);
  const rows = await app.prisma.branchListing.findMany({ orderBy: { createdAt: 'asc' } });
  assert.equal(rows[0]!.priceKhr, 41200); // 10 * 4123.45 rounded to 100 riel
  assert.equal(rows[1]!.priceUsd.toString(), '9.22'); // 38000 / 4123.45
  assert.equal(rows[0]!.priceSource, 'FX_SYNC');
  const history = await call(200, 'GET', `/listings/${l1.id}/price-history`);
  assert.deepEqual(
    history.data.map((h: any) => h.source),
    ['MERCHANT', 'FX_SYNC'],
  );
});

test('alerts and notifications', async () => {
  const base = { productId: ids.product };
  await call(400, 'POST', '/me/alerts', { token: buyer.token, body: { ...base, type: 'TARGET_PRICE' } });
  await call(201, 'POST', '/me/alerts', {
    token: buyer.token,
    body: { ...base, type: 'TARGET_PRICE', targetCurrency: 'USD', targetPrice: 8.5 },
  });
  const drop = await call(201, 'POST', '/me/alerts', { token: buyer.token, body: { ...base, type: 'PRICE_DROP', listingId: ids.listing } });
  assert.equal(drop.baselineUsd, '10');
  await call(201, 'POST', '/me/alerts', { token: buyer.token, body: { ...base, type: 'RESTOCK', listingId: ids.listing } });
  await call(200, 'POST', '/me/alerts', { token: buyer.token, body: { ...base, type: 'RESTOCK', listingId: ids.listing } }); // same alert

  await call(200, 'PATCH', `/listings/${ids.listing}/stock`, { token: owner.token, body: { stockStatus: 'IN_STOCK', stockQuantity: 0 } });
  assert.equal((await notificationsFor(buyer)).length, 0);
  await call(200, 'PATCH', `/listings/${ids.listing}/stock`, { token: owner.token, body: { stockStatus: 'IN_STOCK', stockQuantity: 5 } });
  assert.deepEqual(
    (await notificationsFor(buyer)).map((n) => n.type),
    ['RESTOCK'],
  );
  await call(200, 'PATCH', `/listings/${ids.listing}/price`, { token: owner.token, body: { currency: 'USD', price: 8 } });
  assert.equal((await notificationsFor(buyer)).filter((n) => n.type === 'PRICE_DROP').length, 2); // target + drop
  await call(200, 'POST', `/branches/${ids.branch}/listings/bulk-prices`, {
    token: owner.token,
    body: { items: [{ listingId: ids.listing, currency: 'USD', price: 9 }] },
  });
  assert.equal((await notificationsFor(buyer)).length, 3, 'a price rise sends nothing');
  await call(400, 'POST', `/branches/${ids.branch}/listings/bulk-prices`, {
    token: owner.token,
    body: { items: [{ listingId: ids.rivalListing, currency: 'USD', price: 1 }] },
  });
  await call(204, 'POST', '/me/notifications/read', { token: buyer.token, body: {} });
  assert.equal((await call(200, 'GET', '/me/notifications', { token: buyer.token })).unreadCount, 0);
});

test('staff permissions and branch scope', async () => {
  const invite = await call(201, 'POST', `/merchants/${ids.merchant}/staff`, {
    token: owner.token,
    body: {
      phone: staff.phone,
      role: 'MANAGER',
      permissions: ['MANAGE_STAFF', 'UPDATE_STOCK', 'REPLY_CHAT'],
      allBranches: false,
      branchIds: [ids.branch],
    },
  });
  ids.staffRow = invite.id;
  await call(400, 'POST', `/merchants/${ids.merchant}/staff`, {
    token: owner.token,
    body: { phone: buyer2.phone, role: 'STAFF', permissions: [], allBranches: false, branchIds: [ids.rivalBranch] },
  });
  await call(403, 'PATCH', `/listings/${ids.listing}/stock`, { token: staff.token, body: { stockStatus: 'LOW_STOCK' } });
  await call(204, 'POST', `/staff-invites/${invite.id}/accept`, { token: staff.token });
  await call(200, 'PATCH', `/listings/${ids.listing}/stock`, { token: staff.token, body: { stockStatus: 'LOW_STOCK' } });
  await call(403, 'PATCH', `/listings/${ids.listing}/price`, { token: staff.token, body: { currency: 'USD', price: 1 } });
  const escalate = { phone: buyer2.phone, role: 'STAFF', permissions: ['UPDATE_PRICES'], allBranches: false, branchIds: [ids.branch] };
  await call(403, 'POST', `/merchants/${ids.merchant}/staff`, { token: staff.token, body: escalate });
  await call(403, 'POST', `/merchants/${ids.merchant}/staff`, {
    token: staff.token,
    body: { ...escalate, permissions: [], allBranches: true },
  });
  await call(403, 'PATCH', `/merchants/${ids.merchant}/staff/${invite.id}`, { token: staff.token, body: { permissions: [] } });
  const ownerRow = await app.prisma.merchantStaff.findFirstOrThrow({ where: { userId: owner.id } });
  await call(403, 'DELETE', `/merchants/${ids.merchant}/staff/${ownerRow.id}`, { token: staff.token });
  const mine = await call(200, 'GET', '/me', { token: staff.token });
  assert.equal(mine.role, 'MERCHANT');
});

test('price votes', async () => {
  await call(403, 'POST', `/listings/${ids.listing}/votes`, { token: owner.token, body: { type: 'VERIFIED' } });
  await call(201, 'POST', `/listings/${ids.listing}/votes`, { token: buyer.token, body: { type: 'VERIFIED' } });
  await call(409, 'POST', `/listings/${ids.listing}/votes`, { token: buyer.token, body: { type: 'OUTDATED' } });
  const photo = await upload(buyer2, 'PUBLIC');
  const vote = await call(201, 'POST', `/listings/${ids.listing}/votes`, {
    token: buyer2.token,
    body: { type: 'OUTDATED', mediaId: photo },
  });
  assert.ok(vote.imageUrl);
  let l = await app.prisma.branchListing.findUniqueOrThrow({ where: { id: ids.listing } });
  assert.deepEqual([l.verifiedVotes, l.disputedVotes], [1, 1]);
  assert.equal((await call(200, 'GET', '/moderation/price-votes', { token: mod.token })).data.length, 1);
  await call(204, 'POST', `/moderation/price-votes/${vote.id}`, { token: mod.token, body: { decision: 'REJECTED' } });
  await call(409, 'POST', `/moderation/price-votes/${vote.id}`, { token: mod.token, body: { decision: 'ACCEPTED' } });
  l = await app.prisma.branchListing.findUniqueOrThrow({ where: { id: ids.listing } });
  assert.deepEqual([l.verifiedVotes, l.disputedVotes], [1, 0]);
  await call(200, 'PATCH', `/listings/${ids.listing}/price`, { token: owner.token, body: { currency: 'USD', price: 9.25 } });
  l = await app.prisma.branchListing.findUniqueOrThrow({ where: { id: ids.listing } });
  assert.equal(l.verifiedVotes, 0);
  await call(201, 'POST', `/listings/${ids.listing}/votes`, { token: buyer.token, body: { type: 'VERIFIED' } });
});

test('reviews and moderation actions', async () => {
  const photo = await upload(buyer, 'PUBLIC');
  const receipt = await upload(buyer, 'PRIVATE');
  await call(403, 'POST', `/branches/${ids.branch}/reviews`, { token: owner.token, body: { rating: 5 } });
  const review = await call(201, 'POST', `/branches/${ids.branch}/reviews`, {
    token: buyer.token,
    body: { rating: 4, body: 'Good', mediaIds: [photo], receiptMediaIds: [receipt] },
  });
  await call(409, 'POST', `/branches/${ids.branch}/reviews`, { token: buyer.token, body: { rating: 1 } });
  await call(201, 'POST', `/branches/${ids.branch}/reviews`, { token: buyer.token, body: { rating: 5, productId: ids.product } });
  await call(204, 'PUT', `/reviews/${review.id}/reply`, { token: owner.token, body: { reply: 'Thank you' } });
  const list = await call(200, 'GET', `/branches/${ids.branch}/reviews`);
  const shown = list.data.find((r: any) => r.id === review.id);
  assert.equal(shown.media.length, 1, 'receipt is hidden');
  assert.equal(shown.authenticityBadge, 'PHOTO_PROOF');
  await call(204, 'PATCH', `/moderation/reviews/${review.id}`, { token: mod.token, body: { authenticityBadge: 'RECEIPT_VERIFIED' } });
  await call(204, 'PUT', `/reviews/${review.id}`, {
    token: buyer.token,
    body: { rating: 3, mediaIds: [photo], receiptMediaIds: [receipt] },
  });
  assert.equal((await call(200, 'GET', `/branches/${ids.branch}`)).ratingAvg, '4');

  const report = await call(201, 'POST', '/reports', {
    token: buyer2.token,
    body: { targetType: 'REVIEW', targetId: review.id, reason: 'SPAM' },
  });
  await call(409, 'POST', '/reports', { token: buyer2.token, body: { targetType: 'REVIEW', targetId: review.id, reason: 'SPAM' } });
  await call(400, 'POST', `/moderation/reports/${report.id}/resolve`, { token: mod.token, body: { action: 'SUSPEND_BRANCH' } });
  await call(204, 'POST', `/moderation/reports/${report.id}/claim`, { token: mod.token });
  await call(204, 'POST', `/moderation/reports/${report.id}/resolve`, { token: mod.token, body: { action: 'HIDE_REVIEW' } });
  await call(403, 'PUT', `/reviews/${review.id}`, { token: buyer.token, body: { rating: 5 } });
  await call(403, 'DELETE', `/reviews/${review.id}`, { token: buyer.token });
  assert.equal((await call(200, 'GET', `/branches/${ids.branch}`)).ratingCount, 1);

  const bad = await call(201, 'POST', '/reports', {
    token: buyer.token,
    body: { targetType: 'LISTING', targetId: ids.listing, reason: 'COUNTERFEIT' },
  });
  await call(204, 'POST', `/moderation/reports/${bad.id}/resolve`, { token: mod.token, body: { action: 'DEACTIVATE_LISTING' } });
  await call(404, 'GET', `/listings/${ids.listing}`);
  await call(403, 'PATCH', `/listings/${ids.listing}`, { token: owner.token, body: { isActive: true } });
  await call(204, 'POST', `/moderation/listings/${ids.listing}/restore`, { token: mod.token });
  await call(200, 'GET', `/listings/${ids.listing}?source=SEARCH&searchId=${ids.search}`, {
    headers: { 'x-session-id': 'guest-session-1' },
  });

  const user = await call(201, 'POST', '/reports', {
    token: buyer.token,
    body: { targetType: 'USER', targetId: buyer2.id, reason: 'SCAM' },
  });
  await call(403, 'POST', `/moderation/reports/${user.id}/resolve`, { token: mod.token, body: { action: 'SUSPEND_USER' } });
});

const open = (token: string) =>
  new Promise<Socket>((resolve, reject) => {
    const socket = connect(app.base, { auth: { token }, transports: ['websocket'], reconnection: false });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
const next = <T = any>(socket: Socket, event: string) =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out waiting for ${event}`)), 3000);
    socket.once(event, (v: T) => {
      clearTimeout(timer);
      resolve(v);
    });
  });
const emit = (socket: Socket, event: string, payload: unknown) => socket.timeout(3000).emitWithAck(event, payload);

test('real-time chat', async () => {
  await call(400, 'POST', '/chat/rooms', { token: owner.token, body: { branchId: ids.branch } });
  const room = await call(201, 'POST', '/chat/rooms', { token: buyer.token, body: { branchId: ids.branch } });
  assert.equal((await call(201, 'POST', '/chat/rooms', { token: buyer.token, body: { branchId: ids.branch } })).id, room.id);
  await call(404, 'GET', `/chat/rooms/${room.id}/messages`, { token: buyer2.token });
  await assert.rejects(open('bad-token'));

  const [b, s, outsider] = await Promise.all([open(buyer.token), open(staff.token), open(buyer2.token)]);
  let leaked = 0;
  outsider.on('message:new', () => leaked++);
  const clientMessageId = randomUUID();
  const received = next(s, 'message:new');
  const sent = await emit(b, 'message:send', { roomId: room.id, clientMessageId, type: 'LISTING_CARD', listingId: ids.listing });
  assert.equal(sent.ok, true, JSON.stringify(sent));
  const got = await received;
  assert.equal(got.listingSnapshot.priceUsd, '9.25');
  const retry = await call(201, 'POST', `/chat/rooms/${room.id}/messages`, {
    token: buyer.token,
    body: { clientMessageId, type: 'LISTING_CARD', listingId: ids.listing },
  });
  assert.equal(retry.id, got.id, 'retry is idempotent');

  // Parallel sends keep the unread counter exact.
  await Promise.all(
    [1, 2, 3, 4].map((i) =>
      call(201, 'POST', `/chat/rooms/${room.id}/messages`, { token: buyer.token, body: { clientMessageId: randomUUID(), body: `m${i}` } }),
    ),
  );
  let inbox = await call(200, 'GET', `/chat/rooms?branchId=${ids.branch}`, { token: staff.token });
  assert.equal(inbox.data[0].merchantUnreadCount, 5);
  assert.equal((await emit(s, 'message:delivered', { roomId: room.id, messageIds: [got.id] })).ok, true);
  const readEvent = next(b, 'message:read');
  assert.equal((await emit(s, 'message:read', { roomId: room.id })).data.unread, 0);
  await readEvent;

  const receipt = await upload(staff, 'PRIVATE');
  const reply = await emit(s, 'message:send', {
    roomId: room.id,
    clientMessageId: randomUUID(),
    type: 'RECEIPT',
    mediaIds: [receipt],
    replyToId: got.id,
  });
  assert.equal(reply.ok, true, JSON.stringify(reply));
  assert.equal(reply.data.replyTo.id, got.id);
  assert.equal(reply.data.attachments[0].kind, 'RECEIPT');
  await call(200, 'GET', `/media/${receipt}/url`, { token: buyer.token });
  await call(403, 'GET', `/media/${receipt}/url`, { token: buyer2.token });
  await call(403, 'GET', `/media/${receipt}/url`, { token: mod.token });

  const other = await call(201, 'POST', '/chat/rooms', { token: buyer2.token, body: { branchId: ids.branch } });
  await call(404, 'POST', `/chat/rooms/${other.id}/messages`, {
    token: buyer2.token,
    body: { clientMessageId: randomUUID(), body: 'x', replyToId: got.id },
  });
  leaked = 0;

  const updated = next(s, 'message:updated');
  assert.equal((await emit(b, 'reaction:set', { messageId: reply.data.id, emoji: '👍' })).ok, true);
  assert.equal((await updated).reactions[0].emoji, '👍');
  const text = await call(201, 'POST', `/chat/rooms/${room.id}/messages`, {
    token: buyer.token,
    body: { clientMessageId: randomUUID(), body: 'secret' },
  });
  await call(403, 'DELETE', `/chat/messages/${text.id}`, { token: staff.token });
  assert.equal((await call(200, 'PATCH', `/chat/messages/${text.id}`, { token: buyer.token, body: { body: 'edited' } })).body, 'edited');
  await call(200, 'DELETE', `/chat/messages/${text.id}`, { token: buyer.token });
  const messages = await call(200, 'GET', `/chat/rooms/${room.id}/messages?limit=3`, { token: buyer.token });
  assert.equal(messages.data[0].body, null);
  assert.ok(messages.nextCursor);
  const page2 = await call(200, 'GET', `/chat/rooms/${room.id}/messages?limit=100&cursor=${messages.nextCursor}`, { token: buyer.token });
  assert.equal(new Set([...messages.data, ...page2.data].map((m: any) => m.id)).size, 7);
  inbox = await call(200, 'GET', '/chat/rooms', { token: buyer.token });
  assert.equal(inbox.data[0].lastMessagePreview, 'Message deleted');
  const unifiedStaffInbox = await call(200, 'GET', '/chat/rooms?scope=all', { token: staff.token });
  assert.ok(unifiedStaffInbox.data.some((r: any) => r.id === room.id && r.viewerSide === 'MERCHANT'));
  assert.equal((await call(200, 'GET', '/chat/rooms?scope=shop', { token: buyer.token })).data.length, 0);

  const muted = await call(200, 'PATCH', `/chat/rooms/${room.id}`, { token: staff.token, body: { muted: true } });
  assert.equal(muted.merchantMuted, true);
  const asBuyer = await call(200, 'GET', '/chat/rooms', { token: buyer.token });
  assert.equal('merchantMuted' in asBuyer.data[0], false);
  await call(200, 'PATCH', `/chat/rooms/${room.id}`, { token: staff.token, body: { blocked: true } });
  const blocked = await emit(b, 'message:send', { roomId: room.id, clientMessageId: randomUUID(), body: 'hello?' });
  assert.equal(blocked.error.code, 'FORBIDDEN');
  await call(200, 'PATCH', `/chat/rooms/${room.id}`, { token: staff.token, body: { blocked: false } });
  const invalid = await emit(b, 'message:send', { roomId: 'nope' });
  assert.equal(invalid.error.code, 'BAD_REQUEST');

  // Revoked staff lose access immediately, even with an open socket.
  await call(204, 'DELETE', `/merchants/${ids.merchant}/staff/${ids.staffRow}`, { token: owner.token });
  let afterRevoke = 0;
  s.on('message:new', () => afterRevoke++);
  const o = await open(owner.token);
  const toOwner = next(o, 'message:new');
  await emit(b, 'message:send', { roomId: room.id, clientMessageId: randomUUID(), body: 'after' });
  await toOwner;
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(afterRevoke, 0);
  assert.equal(leaked, 0);
  await call(404, 'GET', `/chat/rooms/${room.id}/messages`, { token: staff.token });

  const dropped = next(outsider, 'disconnect');
  await call(204, 'PATCH', `/admin/users/${buyer2.id}`, { token: admin.token, body: { status: 'SUSPENDED' } });
  await dropped;
  await call(401, 'GET', '/me', { token: buyer2.token });
  [b, s, o].forEach((x) => x.disconnect());
});

test('jobs: promotion schedule, push delivery and cleanup', async () => {
  const jobs = await import('../src/jobs');
  const promo = await call(201, 'POST', `/merchants/${ids.merchant}/promotions`, {
    token: owner.token,
    body: {
      title: 'Soon',
      type: 'FIXED_KHR',
      amountOffKhr: 4000,
      items: [{ listingId: ids.listing }],
      startsAt: new Date(Date.now() + 3600_000).toISOString(),
      endsAt: new Date(Date.now() + 7200_000).toISOString(),
    },
  });
  assert.equal((await call(200, 'POST', `/promotions/${promo.id}/publish`, { token: owner.token })).status, 'SCHEDULED');
  await app.prisma.promotion.update({ where: { id: promo.id }, data: { startsAt: new Date(Date.now() - 1000) } });
  await jobs.updatePromotions();
  assert.equal((await app.prisma.promotion.findUniqueOrThrow({ where: { id: promo.id } })).status, 'ACTIVE');
  await app.prisma.promotion.update({
    where: { id: promo.id },
    data: { startsAt: new Date(Date.now() - 5000), endsAt: new Date(Date.now() - 1000) },
  });
  await jobs.updatePromotions();
  assert.equal((await app.prisma.promotion.findUniqueOrThrow({ where: { id: promo.id } })).status, 'ENDED');
  await jobs.dispatchPushes();
  assert.equal(await app.prisma.notification.count({ where: { sentAt: null } }), 0);
  await jobs.cleanup();
});

test('analytics', async () => {
  const { rollupDailyStats } = await import('../src/modules/analytics');
  for (const s of ['visitor-aaaa', 'visitor-bbbb', 'visitor-cccc']) {
    await call(200, 'GET', `/listings/${ids.listing}`, { headers: { 'x-session-id': s } });
    await call(200, 'GET', '/products/search?q=Toner', { headers: { 'x-session-id': s } });
    await call(200, 'GET', `/products/search?q=sunscreen&zoneId=${ids.district}`, { headers: { 'x-session-id': s } });
  }
  await rollupDailyStats();
  await rollupDailyStats(); // safe to repeat
  const trending = await call(200, 'GET', '/trending/products');
  assert.equal(trending.data[0].id, ids.product);
  assert.equal(trending.data[0].chatShares, 1);
  await call(200, 'GET', `/trending/products?categoryId=${ids.root}&zoneId=${ids.district}`);
  const searches = await call(200, 'GET', '/trending/searches');
  assert.ok(searches.data.some((s: any) => s.query === 'toner'));
  const insights = await call(200, 'GET', `/merchants/${ids.merchant}/insights`, { token: owner.token });
  assert.ok(insights.daily[0].views >= 4);
  assert.equal(insights.topListings[0].listingId, ids.listing);
  assert.equal(insights.aboveMarket[0].marketLowUsd, '9.22');
  assert.equal(insights.unmetSearches[0].query, 'sunscreen');
  await call(200, 'GET', `/merchants/${ids.merchant}/insights?branchId=${ids.branch}`, { token: owner.token });
  await call(403, 'GET', `/merchants/${ids.merchant}/insights`, { token: rival.token });

  await call(204, 'PUT', `/me/favorites/products/${ids.product}`, { token: buyer.token, body: {} });
  await call(204, 'PUT', `/me/favorites/branches/${ids.branch}`, { token: buyer.token, body: {} });
  const favs = await call(200, 'GET', '/me/favorites', { token: buyer.token });
  assert.equal(favs.products[0].id, ids.product);
  assert.equal(favs.branches[0].id, ids.branch);
  await call(204, 'DELETE', `/me/favorites/products/${ids.product}`, { token: buyer.token });

  const merchantReviews = await call(200, 'GET', `/merchants/${ids.merchant}/reviews`, { token: owner.token });
  assert.ok(Array.isArray(merchantReviews.data));
  const submitted = await call(200, 'GET', `/merchants/${ids.merchant}/products`, { token: owner.token });
  assert.ok(Array.isArray(submitted.data));

  const modOverview = await call(200, 'GET', '/moderation/overview', { token: mod.token });
  assert.equal('totalUsers' in modOverview, false);
  const adminOverview = await call(200, 'GET', '/moderation/overview', { token: admin.token });
  assert.ok(adminOverview.totalUsers >= 1);
});

test('product merge, account deletion, business closure and audit', async () => {
  const dup = await call(201, 'POST', '/products', {
    token: mod.token,
    body: { categoryId: ids.category, nameEn: 'Rice Toner copy', attributes: { skinType: 'oily' } },
  });
  const extra = await call(201, 'POST', `/branches/${ids.branch}/listings`, {
    token: owner.token,
    body: { productId: dup.id, currency: 'USD', price: 3 },
  });
  await call(201, 'POST', '/me/alerts', { token: buyer.token, body: { productId: dup.id, listingId: extra.id, type: 'PRICE_DROP' } });
  await call(201, 'POST', '/me/alerts', { token: buyer.token, body: { productId: dup.id, type: 'RESTOCK' } });
  await call(204, 'POST', `/moderation/products/${dup.id}/merge`, { token: mod.token, body: { targetId: ids.product } });
  assert.equal((await call(200, 'GET', `/products/${dup.id}`)).id, ids.product);
  assert.equal((await app.prisma.branchListing.findUniqueOrThrow({ where: { id: extra.id } })).isActive, false);

  await call(409, 'DELETE', '/me', { token: owner.token });
  await call(204, 'POST', `/merchants/${ids.merchant}/close`, { token: owner.token });
  await call(404, 'GET', `/branches/${ids.branch}`);
  await call(204, 'DELETE', '/me', { token: buyer.token });
  const gone = await app.prisma.user.findUniqueOrThrow({ where: { id: buyer.id } });
  assert.deepEqual([gone.phone, gone.status], [null, 'DELETED']);
  await call(401, 'GET', '/me', { token: buyer.token });
  assert.ok((await call(200, 'GET', '/admin/audit-logs?limit=100', { token: admin.token })).data.length > 5);
  await call(404, 'GET', '/nope');
  const bad = await fetch(`${app.base}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' });
  assert.equal(bad.status, 400);
});
