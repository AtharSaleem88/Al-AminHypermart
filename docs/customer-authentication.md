# Customer authentication API

The customer app now authenticates against the .NET backend. No browser account database, demo login, or browser password hashing is used. Legacy preview credentials are removed when the customer app starts.

## Local startup

1. In `Al-Amin.Backend`, start the API using the `http` launch profile (port 5099): `dotnet run --project SparedyAPI --launch-profile http`.
2. In `Al-Amin App`, run `npm start` and open `http://localhost:4200`. The development proxy sends `/api/**` to `http://localhost:5099`. Restart an existing Angular development server once after these proxy changes.
3. Keep the existing database and `AlAminSmtpSettings` configured on the backend. Email delivery uses those settings; the frontend contains no SMTP credentials. For authentication-only development, set `PushCampaigns__EnableWorker=false` before starting the API.

The verification session started during implementation uses API port 5099 and frontend port 4201 so the existing admin/frontend sessions can stay running.

## API contracts

All routes below are relative to `/api`, use JSON, and select the Al-Amin store server-side. The backend's `docs/api-endpoints.md` lists every endpoint.

| Method | Route | Request | Result |
| --- | --- | --- | --- |
| POST | customers/auth/send-otp | name, email, password | expiresAt, serverTime, expiresInSeconds |
| POST | customers/auth/register | name, email, password, otp | user, accessToken, expires, refreshToken, refreshTokenExpires |
| POST | customers/auth/login | email, password | user, accessToken, expires, refreshToken, refreshTokenExpires |
| POST | customers/auth/refresh | refreshToken | same as login; the old refresh token stops working |
| POST | customers/auth/logout | refreshToken | ends this device's session |
| GET | customers/me | Bearer token | current customer profile |
| PUT | customers/me | Bearer token; name, email, phone, address, city | saved customer profile |
| POST | customers/me/password/send-otp | Bearer token; no body | code to the account email; expiresAt, serverTime, expiresInSeconds |
| PUT | customers/me/password | Bearer token; newPassword, otp | same as login: a new session for this device |
| POST | customers/me/email/send-otp | Bearer token; email (the new one), currentPassword | code to the new email; expiresAt, serverTime, expiresInSeconds |
| PUT | customers/me/email | Bearer token; email (the new one), otp | same as login: a new session for this device |
| POST | customers/auth/forgot-password | email | generic reset-email confirmation |
| POST | customers/auth/reset-password | email, token, newPassword | reset confirmation |

SendOtp validates the registration details against the backend password policy before sending a code. OTPs expire exactly 60 seconds after issuance, allow five incorrect attempts, cannot be reused, and have a 60-second resend cooldown. OTP challenges are hashed and scoped by store and email. Register consumes the code directly and creates only a customer account. Legacy two-step OTP callers remain supported.

The popup uses the returned server deadline, so an email taking time to send does not gain another minute in the browser. Canceling or leaving the page clears the pending registration password from component memory. Passwords/codes are never persisted. The access token, refresh token, their expiry times and the customer ID are kept in local storage, so the customer stays signed in after closing the browser. The account service renews the session when a request needs it, one tab at a time, and signs out in every tab together. If the backend returns no refresh token, the session stays in session storage and ends after an hour, as before. A page load checks the session with the server before displaying account content. See the backend's `docs/customer-refresh-tokens.md`.

Profile updates derive ownership from the JWT. Address and city use the existing Identity claims table, so no database migration is required. This call cannot change the email. A password change needs a code sent to the account email. An email change needs the current password and a code sent to the new address. Codes belong to one customer and one purpose. Both changes end the customer's other sessions and return a new one for the current device. The website has no city field: a city saved earlier is shown as part of the address and saved there. The legacy UpdateUser endpoint is admin-only because its DTO can change passwords and activation flags. Account deletion is restricted to the owner or an admin.

## Deployment

Deploy the backend changes before the customer app. In the backend, set `CustomerAuth:ResetPasswordUrl` to the customer reset page for the deployed environment. Defaults: `http://localhost:4200/reset-password` in Development and `https://al-aminhypermart.com/reset-password` otherwise. The emailed link URL-encodes the email and Identity reset token.

The Angular app uses same-origin `/api`, matching the portal. The SSR server forwards the customer, checkout, catalogue and landing section routes to `CUSTOMER_API_ORIGIN` (default `https://api.al-aminhmb.com`). Set that environment variable to the deployed API origin if different. A static/IIS deployment must route `/api/*` to the backend before its SPA fallback. Proxying preserves JSON errors and does not forward browser cookies.

OTPs currently use the backend's shared in-process memory cache. Deploy to one API process, use sticky routing, or replace that cache with a distributed challenge store before load-balancing across API instances. Codes are lost on API restart; requesting a new code recovers the flow.

Authentication, catalogue, checkout and order history now use the backend. The basket remains local until the customer reviews and places an order.

## Validation

Frontend tests cover credential rejection, token storage/restoration/expiry, OTP expiry and resending, registration submission, password-reset tokens, and profile authorization failures. Backend tests cover exact OTP expiry, replay rejection, store isolation, five-attempt limits, and delivery failure recovery. Local HTTP smoke checks cover API health, invalid requests, unauthorized profile access, and the frontend proxy. Actual customer email delivery requires a recipient and the configured SMTP service; no customer emails were sent during these checks.

## Live customer categories

Customer category navigation now loads `GET /api/categories/tree`. The home category section, category popup, header menu, categories page and shop rail share this request. Names, images, counts and child departments come from the backend; failed requests show retry states instead of sample categories.

Category links use backend GUIDs. Child links use `category` and `subcategory` query parameters. The shop calls the paged `GET /api/products/search` endpoint (its filters are named `categoryId`, `departmentId`, `query`, `minPrice` and `maxPrice`) with category, child department, brand, price, search, offers, sorting and pagination. Product detail uses `GET /api/products/{productId}/details`. These read endpoints return active, priced products and active categories/departments only.

The development proxy forwards `/api` to port 5099. Production SSR forwards the customer and catalogue routes to `CUSTOMER_API_ORIGIN`; deploy the updated backend with the frontend. Existing promotional landing product collections remain separate from this category integration.

## Homepage collections

The homepage preserves the original banner sequence and two fixed collections, **Price Drops** and **Al-Amin Own Products**. Admin-configured product sections retain their API order within that layout: the first two occupy the earlier product-row positions, and remaining rows follow the Al-Amin poster collection. The fixed collections request `/api/products/search` with `offers=true` and `brand=AL AMIN`, respectively, limited to ten products. Configured collections use the existing public `/api/landing-page/sections?productsPerSection=10` endpoint. Names, selected categories/departments, product order, prices, promotional prices, images and inventory come from the API. Each collection contains up to ten available records in a horizontal product row; desktop shows six cards at once and smaller screens retain responsive sizing. Empty or failed collections remain honest empty/retry states rather than substituting demo products.

Static demo product rows were replaced by live collections. The hero, live category navigation, four-card promotional collection stack, bakery/baby banners, offer banners, Al-Amin poster, brand rail and app banner are preserved in their previous sequence. The own-products rail displays five desktop product cards beside its poster; full-width product rows display six. The SSR proxy now forwards the public landing sections route as well. Deploy the frontend and updated Storefront controller together; the discount query aggregates promotions once before joining products to avoid repeated per-product aggregate subqueries. Product images remain backend-provided and have not been edited.

## Customer checkout

Signup now requires a mobile number in both SendOtp and Register. The confirmed profile returns the saved number through Me; checkout fills email, phone, address and city from that customer profile. Sign in preserves a safe internal return URL and resets scroll to the top. Checkout sign-in returns directly to /checkout at the top, with the basket drawer closed. Guest choice stays on checkout and remembers the choice. The drawer cannot reopen on a checkout return, even when an older URL contains a basket flag. Ordinary routing closes the drawer.

Checkout uses these endpoints under `/api`:

- POST `checkout/send-otp`: guest email + phone; returns the server expiry deadline (60 seconds).
- POST `checkout/verify`: email + phone + six-digit code. Returns a protected, purpose-specific guest checkout token valid for 30 minutes. A guest contact has no login and cannot access registered account history. Changing email/phone requires verification again. Guest OTPs are isolated from signup OTPs.
- POST `checkout/review`: authenticated customer token or verified guest token, delivery contact, product IDs + quantities. Server validates active inventory, stock, the Rs. 3,000 minimum, current promotions, the configured delivery fee and the bag fee (Rs. 55 unless `Checkout:BagFee` overrides it; the storefront shows the same amount from `BAG_FEE` in `order.service.ts` before the quote arrives). No prices from the client are used. An optional `couponCode` is validated and its saving returned as `discountAmount`; a rejected code returns 400 with code `coupon_invalid`.
- POST `checkout/place`: same contact/items and `couponCode`, the guest's `name`, stable UUID checkout key and reviewed expected total. Revalidates availability and prices; creates the order using the existing idempotent OrderService. Only a successful server receipt clears the basket. Cash on delivery only.
- GET `customers/me/orders`: authenticated customer history, scoped to the JWT owner; no browser demo receipts. Reorder reloads current prices/availability before adding products.

No migrations are needed: guest contacts use the existing Customer table with null UserId. Order creation uses the existing Order, OrderLine and DeliveryConfirmation tables. Deploy the backend before the frontend. Guest grants require a consistent ASP.NET Data Protection key ring across API instances; OTP cache limitations above still apply.

Sample cart items, local sample inventory, quick-top-up sample items, preview receipt storage, invented price conversion and demo product routes have been removed from the customer flow. Existing stored non-GUID sample basket items are discarded; real basket items remain. Test fixtures are confined to test imports. Guest verification and order placement have automated coverage; no actual emails or customer orders were submitted during verification.
Checkout uses a single delivery/payment page with a Place order action; there is no separate review screen. For guests, a correct email code places the order immediately; it stops at the form instead if the promo code is rejected, the total went up and was not accepted, or a product is unavailable. The server review endpoint still validates prices/stock in the background. Changed totals and fees use a branded SweetAlert confirmation; accepting it places the order immediately. Errors and warnings also use SweetAlert dialogs. Successful receipts trigger change detection immediately. An uncertain placement retries the same checkout key without first reviewing potentially depleted stock. Order creation queues best-effort email/push delivery in a scoped background worker rather than holding the checkout response open. Customer order history has scoped caching, coalesced requests, loading/error/retry states, and refreshes on entry. The backend history query fetches the selected customer orders and lines together instead of querying each order separately.

New orders receive a public OrderNo in AL-yyMMdd-NNNN format, allocated in the checkout transaction under a SQL application lock. Receipt/history return orderNo (reference remains a compatibility alias). Customer pages and portal notifications never fall back to displaying internal IDs. Previously saved order numbers are retained.

Product imagery: storefront, checkout quotes, placed receipts, order history and portal order lines share ProductImageResolver. Primary media/CDN paths are preferred when enabled, followed by the stored product URL and legacy code-based files. Customer product cards, details, basket, checkout, alternatives and history share a one-time broken-image fallback. Saved basket image URLs refresh in one batched `POST /api/products/images` request; quantities and pricing remain unchanged.
