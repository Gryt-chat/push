<div align="center">
  <img src="https://raw.githubusercontent.com/Gryt-chat/client/main/public/logo.svg" width="80" alt="Gryt logo" />
  <h1>Gryt push relay</h1>
  <p>
    <a href="https://github.com/Gryt-chat/push/releases/latest"><img src="https://img.shields.io/github/v/release/Gryt-chat/push?style=flat-square&label=release&color=968FF8&cacheSeconds=3600" alt="GitHub Release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-PolyForm%20Noncommercial-968FF8?style=flat-square" alt="License: PolyForm Noncommercial 1.0.0" /></a>
    <a href="https://docs.gryt.chat"><img src="https://img.shields.io/badge/docs-docs.gryt.chat-968FF8?style=flat-square" alt="Docs" /></a>
    <a href="https://ghcr.io/gryt-chat/push"><img src="https://img.shields.io/badge/docker-ghcr.io-968FF8?style=flat-square&logo=docker&logoColor=white" alt="Docker" /></a>
  </p>
</div>

<br />

Gryt servers are self-hosted, but Apple and Google only deliver pushes for an app
from whoever holds that app's keys. This runs in the middle, at `push.gryt.chat`, and all it knows is which
phone each random ID belongs to.

## How it works

1. The phone gets a device token from iOS or Android and sends it here.
2. The relay hands back a capability, a random string like `p_8f23…`. The phone asks
   for a new one for every server it uses.
3. The phone gives that capability to the server. The server never sees the device token.
4. When the server wants to wake the phone, it posts the capability and a kind
   (`mention`, `dm`, `message`, `approve` or `friend`). The relay looks up the token and asks APNs or FCM
   to deliver it.

The relay doesn't know who you are, which servers you use, or what anybody wrote.
The text the relay writes is fixed: "Someone mentioned you", "New direct message",
"New message" or "New friend request". A server can add a preview, but it's sealed to the phone, so only the
phone can read it and the relay just passes it along.
Tapping it opens that server in the app, and the messages load from there.

Capabilities are stored as SHA-256 hashes. A copy of the database has device tokens
in it but nothing that can make a phone ring.

## API

```
POST   /v1/devices   {"platform": "ios"|"android", "token": "...", "env": "production"|"sandbox"}
                     → 201 {"capability": "p_..."}
POST   /v1/push      Authorization: Bearer p_...   {"kind": "mention"|"dm"|"message"|"approve"|"friend", "preview"?: "..."}
                     → 202, or 404 unknown, 410 the phone is gone, 429, 502
DELETE /v1/push      Authorization: Bearer p_...   → 204 or 404
GET    /healthz
```

A push can also carry `"preview"`: who wrote, where and the first line, sealed by the
server to a key only the phone has (AES-256-GCM, base64url). The relay checks its shape,
passes it on unread, and still sends its own fixed text. On iOS a notification extension
in the app opens the preview and shows it instead. If it can't, the fixed text stays.

A 410 means Apple or Google said the token is dead. The relay has already forgotten
it, and the server should forget the capability too.

## Limits

20 pushes a minute per capability, so a leaked one can't flood a phone. 1,200 a
minute per server address, and 60 registrations an hour per address. A capability
nobody has pushed to in 120 days is dropped. All of these are in `.env.example`.

## Counting

The relay keeps a count per UTC day of pushes sent, by platform and kind, and of
registrations and dead tokens. Nothing in it is per device or per server, so it can
say "4,210 pushes on Tuesday" and nothing about who got them. The counts sit in their
own table and stay when the devices that made them are forgotten.

Set `METRICS_PORT` and the relay serves them on a second port:

```
GET /metrics          Prometheus counters, plus how many devices it holds now
GET /stats?days=30    the daily counts as JSON
```

Don't publish that port. It's for your Prometheus and for you.

## Running it

```bash
yarn install
cp .env.example .env   # add an APNs key and/or a Firebase service account
yarn dev
```

A platform with no credentials refuses registrations with a 503 rather than
pretending to work.

Released as `ghcr.io/gryt-chat/push` by the Release Push workflow.
