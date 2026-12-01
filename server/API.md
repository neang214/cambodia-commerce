# API reference

All paths start with `/api/v1`. Access: **public**, **optional** (guest or signed in), **user** (signed in; shop routes also check staff permissions), **moderator** (moderator or admin), **admin**.

Send `Authorization: Bearer <accessToken>`. Errors look like `{ "error": { "code", "message", "details" } }`. Money in USD and ratings are returned as strings; KHR is a whole number. Lists take `limit` and `cursor` and return `nextCursor` (search, nearby and comparison differ). Request fields are defined by the Zod schema next to each route.

## Auth

| Method | Path                   | Access |
| ------ | ---------------------- | ------ |
| POST   | `/auth/otp/request`    | public |
| POST   | `/auth/register`       | public |
| POST   | `/auth/login/otp`      | public |
| POST   | `/auth/login`          | public |
| POST   | `/auth/password/reset` | public |
| POST   | `/auth/refresh`        | public |
| POST   | `/auth/logout`         | user   |

## Profile, saved places, devices

| Method | Path                  | Access |
| ------ | --------------------- | ------ |
| GET    | `/me`                 | user   |
| PATCH  | `/me`                 | user   |
| POST   | `/me/password`        | user   |
| POST   | `/me/contact/request` | user   |
| POST   | `/me/contact/verify`  | user   |
| DELETE | `/me`                 | user   |
| GET    | `/me/locations`       | user   |
| POST   | `/me/locations`       | user   |
| PATCH  | `/me/locations/:id`   | user   |
| DELETE | `/me/locations/:id`   | user   |
| POST   | `/me/devices`         | user   |
| DELETE | `/me/devices`         | user   |

## Files

| Method | Path              | Access      |
| ------ | ----------------- | ----------- |
| POST   | `/media`          | user        |
| GET    | `/media/:id/url`  | user        |
| GET    | `/media/:id/file` | signed link |

## Zones, categories, brands

| Method | Path                               | Access    |
| ------ | ---------------------------------- | --------- |
| GET    | `/zones`                           | public    |
| POST   | `/admin/zones`                     | admin     |
| GET    | `/categories`                      | public    |
| GET    | `/categories/:id/attributes`       | public    |
| POST   | `/admin/categories`                | admin     |
| PATCH  | `/admin/categories/:id`            | admin     |
| PUT    | `/admin/categories/:id/attributes` | admin     |
| DELETE | `/admin/attributes/:id`            | admin     |
| GET    | `/brands`                          | public    |
| POST   | `/moderation/brands`               | moderator |

## Products and price comparison

| Method | Path                              | Access    |
| ------ | --------------------------------- | --------- |
| GET    | `/products/search`                | optional  |
| GET    | `/products/barcode/:code`         | optional  |
| GET    | `/products/:idOrSlug`             | optional  |
| GET    | `/products/:id/prices`            | public    |
| GET    | `/products/:idOrSlug/similar`     | public    |
| POST   | `/products`                       | user      |
| PATCH  | `/products/:id`                   | user      |
| PUT    | `/products/:id/media`             | user      |
| GET    | `/moderation/products`            | moderator |
| POST   | `/moderation/products/:id/decide` | moderator |
| POST   | `/moderation/products/:id/merge`  | moderator |

## Businesses and staff

| Method | Path                            | Access |
| ------ | ------------------------------- | ------ |
| POST   | `/merchants`                    | user   |
| GET    | `/merchants/mine`               | user   |
| GET    | `/merchants/:id`                | user   |
| PATCH  | `/merchants/:id`                | user   |
| POST   | `/merchants/:id/close`          | user   |
| GET    | `/merchants/:id/staff`          | user   |
| POST   | `/merchants/:id/staff`          | user   |
| PATCH  | `/merchants/:id/staff/:staffId` | user   |
| DELETE | `/merchants/:id/staff/:staffId` | user   |
| POST   | `/staff-invites/:id/:answer`    | user   |

## Shops and map

| Method | Path                                | Access   |
| ------ | ----------------------------------- | -------- |
| GET    | `/branches/nearby`                  | public   |
| GET    | `/branches/map`                     | public   |
| GET    | `/branches/:idOrSlug`               | optional |
| GET    | `/branches/:id/promotions`          | public   |
| GET    | `/merchants/:id/branches`           | user     |
| POST   | `/merchants/:id/branches`           | user     |
| PATCH  | `/branches/:id`                     | user     |
| DELETE | `/branches/:id`                     | user     |
| PUT    | `/branches/:id/hours`               | user     |
| PUT    | `/branches/:id/special-hours`       | user     |
| DELETE | `/branches/:id/special-hours/:date` | user     |
| PUT    | `/branches/:id/media`               | user     |

## Listings, prices, stock

| Method | Path                                 | Access   |
| ------ | ------------------------------------ | -------- |
| GET    | `/branches/:id/listings`             | public   |
| GET    | `/branches/:id/listings/manage`      | user     |
| GET    | `/listings/:id`                      | optional |
| GET    | `/listings/:id/price-history`        | public   |
| POST   | `/branches/:id/listings`             | user     |
| PATCH  | `/listings/:id/price`                | user     |
| POST   | `/listings/:id/confirm-price`        | user     |
| POST   | `/branches/:id/listings/bulk-prices` | user     |
| PATCH  | `/listings/:id/stock`                | user     |
| PATCH  | `/listings/:id`                      | user     |

## Exchange rate

| Method | Path                      | Access |
| ------ | ------------------------- | ------ |
| GET    | `/exchange-rates/current` | public |
| GET    | `/exchange-rates`         | public |
| POST   | `/admin/exchange-rates`   | admin  |

## Promotions

| Method | Path                        | Access |
| ------ | --------------------------- | ------ |
| GET    | `/merchants/:id/promotions` | user   |
| POST   | `/merchants/:id/promotions` | user   |
| PUT    | `/promotions/:id`           | user   |
| POST   | `/promotions/:id/:action`   | user   |

## Alerts and notifications

| Method | Path                     | Access |
| ------ | ------------------------ | ------ |
| GET    | `/me/alerts`             | user   |
| POST   | `/me/alerts`             | user   |
| PATCH  | `/me/alerts/:id`         | user   |
| DELETE | `/me/alerts/:id`         | user   |
| GET    | `/me/notifications`      | user   |
| POST   | `/me/notifications/read` | user   |

## Votes, reviews, verification

| Method | Path                                   | Access    |
| ------ | -------------------------------------- | --------- |
| POST   | `/listings/:id/votes`                  | user      |
| GET    | `/moderation/price-votes`              | moderator |
| POST   | `/moderation/price-votes/:id`          | moderator |
| GET    | `/branches/:id/reviews`                | public    |
| POST   | `/branches/:id/reviews`                | user      |
| PUT    | `/reviews/:id`                         | user      |
| DELETE | `/reviews/:id`                         | user      |
| PUT    | `/reviews/:id/reply`                   | user      |
| GET    | `/moderation/reviews/:id`              | moderator |
| PATCH  | `/moderation/reviews/:id`              | moderator |
| POST   | `/verifications`                       | user      |
| GET    | `/merchants/:id/verifications`         | user      |
| POST   | `/verifications/:id/documents`         | user      |
| GET    | `/moderation/verifications`            | moderator |
| POST   | `/moderation/verifications/:id/decide` | moderator |

## Reports

| Method | Path                               | Access    |
| ------ | ---------------------------------- | --------- |
| POST   | `/reports`                         | user      |
| GET    | `/moderation/reports`              | moderator |
| POST   | `/moderation/reports/:id/claim`    | moderator |
| POST   | `/moderation/reports/:id/resolve`  | moderator |
| POST   | `/moderation/listings/:id/restore` | moderator |

## Chat

| Method | Path                           | Access |
| ------ | ------------------------------ | ------ |
| POST   | `/chat/rooms`                  | user   |
| GET    | `/chat/rooms`                  | user   |
| GET    | `/chat/rooms/:id/messages`     | user   |
| POST   | `/chat/rooms/:id/messages`     | user   |
| POST   | `/chat/rooms/:id/read`         | user   |
| PATCH  | `/chat/rooms/:id`              | user   |
| PATCH  | `/chat/messages/:id`           | user   |
| DELETE | `/chat/messages/:id`           | user   |
| PUT    | `/chat/messages/:id/reactions` | user   |
| DELETE | `/chat/messages/:id/reactions` | user   |

## Analytics

| Method | Path                      | Access |
| ------ | ------------------------- | ------ |
| GET    | `/trending/products`      | public |
| GET    | `/trending/searches`      | public |
| GET    | `/merchants/:id/insights` | user   |

## Admin

| Method | Path                        | Access    |
| ------ | --------------------------- | --------- |
| GET    | `/admin/users`              | admin     |
| PATCH  | `/admin/users/:id`          | admin     |
| GET    | `/moderation/merchants`     | moderator |
| PATCH  | `/moderation/merchants/:id` | moderator |
| PATCH  | `/moderation/branches/:id`  | moderator |
| GET    | `/admin/audit-logs`         | admin     |
