# Velox protocol research (APK v3.3)

This document records facts extracted from `assets/bin/Data/Managed/Metadata/global-metadata.dat` in `Veloxsp_v3.3.apk`. It is a reverse-engineering notebook, not a claim of protocol compatibility.

## Confirmed Top Run API route names

The APK metadata contains these route constants:

- `/tournaments/gettournamentbyid`
- `/tournaments/findmatchedplayers`
- `/tournaments/findmatchedplayersbycurrentscore`
- `/tournaments/getlatesttournamentidbycountry`
- `/players/createplayer`
- `/facebook/getplayersbyfacebookids`
- `/tournaments/getprevioustournamentresultsforplayers`
- `/facebook/login`
- `/facebook/register`
- `/players/getcountrychangedate`
- `/scores/submitscore`

The API base string found in the APK is `https://subwaysurfers.kiloo-games.com/api/v3`. The effective base URL is configurable: metadata includes `toprun_base_url`, `DEFAULT_BASE_URL`, and `ONLINESETTINGS_KEY_BASE_URL`. Therefore, changing the embedded base URL alone is not proof that runtime requests will use the Xcrix host.

## Confirmed Top Run model and method identifiers

The metadata contains these Top Run types:

- `TopRun.Internal.ManagerData`
- `TopRun.Internal.PlayerIdData`
- `TopRun.Internal.PlayerIdsData`
- `TopRun.Internal.Rank`
- `TopRun.Internal.Tournament`
- `TopRun.Internal.TournamentData`
- `TopRun.Internal.Tournament.Participant`
- Interfaces `IPlayer`, `IRank`, and `ITournament`

Relevant member identifiers include:

- `localPlayerPrivateKey`, `localPlayerPublicKey`, `localPlayerFacebookId`
- `currentTournament`, `previousTournament`
- `lastSubmittedScoreCountry`, `lastSubmittedScoreStartTime`, `lastSubmittedScoreEndTime`
- `unsubmittedScore`, `unsubmittedScoreNoTournament`, `submittedScore`
- `participantsTimeStamp`, `scoreMatchedParticipantsTimeStamp`
- `currentTournamentId`, `keysToGetRanksFor`
- `publicKey`, `score`, `isFriend`, `facebookProfile`
- `sequenceId`, `hasResult`, `startTimeUTC`, `officialEndTimeUTC`, `endTimeUTC`, `nextTournamentTimeUTC`
- `rankData`, `playerIdData`, `participants`, `ranks`, `numberOfPlayers`

Relevant method identifiers include:

- `MakeApiURL`
- `RequestTournamentData`
- `RequestFindMatchedPlayers`
- `RequestFindMatchedPlayersByCurrentScore`
- `RequestPlayersByFacebookIds`
- `RequestRanksForPlayers`
- `RequestSubmitScoreCoroutine`
- `RequestCreatePlayer`
- `RequestFacebookLogin`
- `RequestFacebookRegister`
- `HandleFindMatchedPlayersResponse`

These names establish the client-side concepts and flow, but do not by themselves establish serialized JSON field names, HTTP verbs, status handling, or response envelopes.

## Additional confirmed URL format templates

The metadata contains these literal format templates (extracted from the APK string pool):

- `{0}?Country={1}`
- `{0}?PrivateKey={1}&ToCountry={2}`
- `{0}?TournamentId={1}&Score={2}&Multiplier={3}&Amount={4}`

The placeholders indicate that the client builds query-string URLs using country, private-key, destination-country, tournament ID, score, multiplier, and amount values. The metadata alone does not conclusively map each template to a specific route or establish whether the corresponding request uses GET or another transport. Do not assume that these query parameters are the full request contract.

The member names `localPlayerPrivateKey`, `localPlayerPublicKey`, `currentTournamentId`, and `unsubmittedScore` align with those query-template concepts, but their serialization and server-side validation still need to be confirmed.


## Confirmed OnlineSettings controls

The APK exposes these OnlineSettings keys:

- `toprun_base_url`
- `toprun_request_timeout`
- `toprun_request_image_timeout`
- `toprun_request_min_back_off_time`
- `toprun_request_max_back_off_time`
- `toprun_challengers_amount`
- `toprun_challengers_placement_requirement`
- `toprun_challengers_period_normalized_start`
- `toprun_challengers_period_normalized_end`
- `toprun_scorematch_amount_retry_interval`
- `toprun_facebook_friend_public_key_expiry_min`
- `toprun_facebook_friend_public_key_expiry_max`
- `toprun_max_facebook_public_key_requests`

The Top Run manager also exposes retry/backoff and tournament refresh behavior.

## Legacy endpoint strings

The metadata additionally contains an older endpoint set ending in:

- `/unregisterdevice.php?android`
- `/register2.php?android`
- `/report2.php?android`
- `/friends2.php?android`
- `/scores2.php?android`
- `/poke.php?android`
- `/brag.php?android`
- `/announce.php?android`

These are recorded for investigation only; do not assume the current Top Run client uses them.

## Compatibility status

Still unknown and must be decoded or captured from a legitimate client request before implementation:

1. HTTP method and exact path construction for every operation.
2. JSON/form serialization and exact request property names.
3. Response DTOs, nullability, error codes, and pagination.
4. Player key creation/registration and public/private key lifecycle.
5. Tournament ID, score submission signature/validation, and rank retrieval.
6. Whether OnlineSettings overrides the embedded API base URL.
7. Which Top Run features require Facebook/Game Center identity versus the Xcrix Discord identity.

The current `/api/v3` diagnostic middleware intentionally returns HTTP 501 for discovered game routes. This avoids falsely reporting successful game operations with fabricated payloads. Discord OAuth and guild membership verification remain separate from the legacy game identity protocol.


## Decoded IL2CPP type definitions and method signatures

The APK metadata header is version 31. I parsed the version-31 type-definition, method-definition, field-definition, and parameter-definition tables. This confirms the following C#-level members and argument names.

### Serialized data candidates

- `TopRun.Internal.ManagerData`: `country`, `currentTournament`, `localPlayerPrivateKey`, `localPlayerPublicKey`, `localPlayerFacebookId`, `lastSubmittedScoreCountry`, `lastSubmittedScoreStartTime`, `lastSubmittedScoreEndTime`, `nextTournamentTime`, `previousTournament`, `unsubmittedScoreNoTournament`, `unsubmittedScoreNoTournamentTime`.
- `TopRun.Internal.Player`: `publicKey`, `score`, `isFriend`, `facebookProfile`.
- `TopRun.Internal.PlayerIdData`: `publicKey`, `name`, `expiry`.
- `TopRun.Internal.PlayerIdsData`: `players`.
- `TopRun.Internal.Rank`: `rank`, `country`.
- `TopRun.Internal.RanksData`: `tournamentId`, `ranks`.
- `TopRun.Internal.TournamentData`: `id`, `country`, `participants`, `scoreMatchedParticipants`, `participantsTimeStamp`, `scoreMatchedParticipantsTimeStamp`, `startTime`, `endTime`, `nextStartTime`, `sequenceId`, `unsubmittedScore`, `submittedScore`, `closed`, `rank`.
- `TopRun.Internal.Tournament` contains properties/backing fields for `id`, `sequenceId`, `hasResult`, `country`, `startTimeUTC`, `endTimeUTC`, and `nextTournamentTimeUTC`, plus internal participant/rank collections.

### Decoded method argument names

- `Manager.SubmitScore(scoreToSubmit, gameStartedTime)`
- `Manager.MakeApiURL(apiResource)`
- `Manager.HandleFindMatchedPlayersResponse(request, participantSelector, participantSetter, timestampSetter)`
- `Manager.RequestRanksForPlayers()`
- `Manager.RequestSubmitScoreCoroutine(scoreToSubmit, isRetry, previouslySavedScore)`
- `Manager.RequestFacebookLogin(onComplete)`
- `Manager.RequestCreatePlayer()`
- `Manager.RequestFacebookRegister()`
- `Tournament.GetRankForScore(score)`
- `Tournament.FindParticipantScoreByPublicKey(publicKey)`
- `Tournament` constructor: `json, clientTimeOffset, country, tournamentPlayerManager`
- `Rank` constructor: `country, rank`

### What this establishes—and what it does not

These are confirmed managed field/property and method-parameter identifiers recovered from the APK's IL2CPP metadata. They are strong clues for the data model, but field identifiers are not guaranteed to be the exact wire-format JSON names: the client may use custom converters, field-name attributes, wrapper DTOs, or query/form serialization. Likewise, this table does not prove HTTP verbs, authentication headers, or success/error envelopes. Server handlers must remain unimplemented until those wire details are verified.


## Serialization subsystem evidence

The APK includes its own `Kiloo.Common.JsonObject` abstraction with managed methods `Deserialize(json)`, `Serialize()`, `get_Item(key)`, `set_Item(key, value)`, `Get(key, provider)`, `TryGet(key, result, provider)`, and `HasKey(jsonObject, key)`. It also contains `Kiloo.Common.Serialization.Parsing.KilooJson` with `Deserialize(reader, ignoreCase)`, `Deserialize(json, ignoreCase)`, and `Serialize(obj, writer, mapping, indent)` overloads.

This confirms the client has a custom JSON serialization layer. The Top Run models expose JSON-like property names in metadata, but the presence of a custom serializer means those names must still be checked against the actual mapping/reader logic before using them as an exact wire contract. No server DTO or fake-success response has been added based on names alone.


## 1v1 / Duel investigation (priority path)

The APK contains a separate ARM64 native library: `lib/arm64-v8a/libveloxduel.so` (13,992 bytes). Its exported/imported symbol strings include a JNI bridge named `Java_com_unity3d_player_RaceEngine_step`, plus `RaceEngine_telemetry`, `RaceEngine_signature`, and `RaceEngine_segments`. The library also resolves IL2CPP runtime APIs and references game types/members including `SYBO.Subway.Routes.Seed`, `RouteSeed`, `SetSessionSeed`, `ClearSessionSeed`, `SetTrainingMode`, `StartNewGame`, `GetElapsedRunDuration`, `GetMetersInCurrentGame`, `GetCoinsCollectedRun`, `get_TrackIndexCurrent`, and `get_CurrentRoute`.

This is strong evidence that the APK has a native race/duel integration which observes run state and can set/clear a route seed. It suggests that deterministic course seeding and race telemetry are important to the friend-duel flow. It does not yet reveal the network transport, invite code format, server packet schema, or whether the native signature is a cryptographic anti-cheat signature. Do not treat these symbols as a complete multiplayer protocol.

### Implementation focus

For the first playable milestone, prioritize private friend rooms and a 1v1 result flow. Top Run tournaments, global ranks, and Facebook friend lookup are explicitly out of scope until the duel loop works. The next reverse-engineering target is the managed/native call path around `RaceEngine` and the code that consumes `telemetry`, `signature`, and `segments`, then the exact invite/match handshake.


## Native Duel bridge: ARM64 disassembly findings (2026-12-21)

The APK's `libveloxduel.so` was extracted and inspected as an AArch64 ELF. Its dynamic imports are limited to IL2CPP runtime/reflection APIs (domain/thread lookup, class and method lookup, field access, runtime invocation, type/object conversion, and string creation). The ELF has no imported socket, HTTP, TLS, or WebSocket API. This is evidence that this library itself is not the network transport; it is a native bridge into the Unity/IL2CPP game runtime.

The exported JNI surface is:
- `Java_com_unity3d_player_RaceEngine_step` (4,044-byte function)
- `Java_com_unity3d_player_RaceEngine_telemetry`
- `Java_com_unity3d_player_RaceEngine_signature`
- `Java_com_unity3d_player_RaceEngine_segments`

The `step` routine resolves Unity/game classes and methods at runtime, then reads live state through IL2CPP reflection/runtime invocation. Resolved game members include route seed and route builder state, track index/current route, elapsed run duration, meters, coins collected, current speed, pause/death/stumble/jump/roll/track-change states, jetpack/invincibility state, and game-state/UI methods. It also invokes `SetSessionSeed`, `ClearSessionSeed`, `StartNewGame`, `SetTrainingMode`, and related controls. This confirms that the native bridge can observe and influence the local run, including its deterministic route seed.

The three small JNI accessors read native global state maintained by the bridge: `telemetry` packs several counters/flags into a 64-bit return value, `signature` returns a pointer-sized stored value, and `segments` returns a stored integer. The function `routeSignature` additionally derives/stores a value from route-manager/seed-related runtime objects. The precise semantic encoding and cryptographic properties are not established yet; in particular, the name `signature` is not proof of a cryptographic anti-cheat signature.

### Consequence for X1 implementation

The Duel library is a local gameplay telemetry/control bridge, not a ready-made multiplayer client. The Xcrix network layer must be found elsewhere in managed code or implemented as a separate client integration. The useful next target is the Java/Unity caller of the four `RaceEngine` JNI methods and the managed code that consumes their returned telemetry/signature/segment values. A first X1 design can use a shared route seed plus periodic run-state snapshots and final score, but the exact snapshot fields, cadence, and validation must be established from the caller before defining the wire protocol.


## Android-side race orchestration discovered in DEX (2026-12-21)

The APK also contains non-Unity Java classes in `classes8.dex` and `classes9.dex` that were not represented by the IL2CPP metadata inventory. DEX class-data parsing confirms a distinct Android-side race stack:

- `com.unity3d.player.RaceEngine`: `prepare(Spec, Observer)`, `begin(Spec)`, `finish(Spec)`, `finishReset(Spec)`, `freeze()`, `green(long)`, `clock(String)`, `alignClock(long)`, `remaining()`, `afterFrame()`, `reset()`.
- `RaceEngine.Spec` constructor: `(String, int, boolean, boolean)`.
- `RaceEngine.Observer.reading`: `(Spec, int, long, long, int, long)`.
- `PilotService`: Android Service exposing `step(int,int,int,int,int)`, `telemetry()`, `signature()`, and `segments()`, with `frame()`, `send(int,int,long[])`, and a worker/delivery loop. These methods call the native `RaceEngine` JNI bridge described above.
- `PilotLink`: binds to `PilotService`, receives/transmits Android messages, and handles a remote visual feed. It includes `send(int,int,int,int,int,long)`, `latest()`, `frameTime()`, and image/surface lifecycle methods.
- `ArenaMedia`: encodes, decodes, queues, and sends image frames; its methods include `send(int,long)`, `accept(byte[])`, `pulse()`, `drain()`, and `stop()`.
- `Duel`, `DuelPanel`, `RaceHud`, and `Trial` classes also exist in the DEX.

This is a much clearer architectural split: Unity gameplay state is sampled by native `RaceEngine`; Android `PilotService`/ `PilotLink` bridge the sampled state and visual feed; and the app has a separate arena/duel UI layer. The presence of a `PilotLink`/service message path and `ArenaSocket` type references is evidence of an Android transport integration, but the exact socket class implementation and packet contract are not yet recovered. No request/response packet schema has been inferred from method names alone.

The DEX also contains the literal host `veloxon-brasil.hyzecloud.app` and a JSON text prefix `{"op":"video","seed":`. These are valuable leads, but they do not prove that this host is the live server used by the current app, nor that the video operation is the race-control protocol. The active network URL, socket handshake, operation names, and packet fields still need to be traced through the DEX code before wiring Xcrix.

### Revised next target

Prioritize decompiling the Java DEX methods for `Duel`, `RaceEngine`, `PilotService`, `PilotLink`, and the referenced `ArenaSocket` type. This is now a more direct path to the actual 1v1 flow than continuing to reverse-engineer Top Run. The existing Xcrix WebSocket server is only a generic authenticated socket and is not yet compatible with this discovered Android race stack.


## ArenaSocket and X1Link wire protocol (DEX classes7.dex, 2026-12-21)

The Android DEX implementation of `com.unity3d.player.ArenaSocket` is present in `classes7.dex` (it is not merely a type reference). It implements a raw TCP + TLS WebSocket client rather than using OkHttp or a third-party WebSocket package. The code:
- Opens a TCP socket to the supplied host and port, enables TCP_NODELAY, and performs a TLS handshake with hostname verification (`HTTPS` endpoint identification).
- Constructs and sends a standard RFC 6455 HTTP Upgrade request and validates the server's `101` response, `Upgrade: websocket`, `Connection: Upgrade`, and `Sec-WebSocket-Accept` value.
- Uses SHA-1 plus the RFC 6455 GUID `258EAFA5-E914-47DA-95CA-C5AB0DC85B11` to compute/validate the WebSocket accept key.
- Includes these client request headers: `Sec-WebSocket-Version: 13`, `X-Velox-Build: 200014`, `X-Chrono-Version: 8.0.0`, and `Authorization: Bearer <token>`.
- The two request targets embedded in the client are `GET /arena/v1?build=200014&version=8.0.0` and `GET /arena/v1/media?build=200014&version=8.0.0`. The latter is the media channel.
- Runs an outbound writer thread and a receive loop after the WebSocket handshake. It has a separate binary image/frame path (`image(byte[])` -> `putFrame(byte[])`).

The `Duel` class obtains its bearer credential from `AccountStore.read()`, builds the arena host from the literal base URL `https://veloxon-brasil.hyzecloud.app`, and invokes `ArenaSocket.run(host, port, path, token, receiver)`. This establishes the original host and the token's source in the Android app, but not the token issuer, exact token contents, or whether the production host still serves this APK version.

### Confirmed application-level JSON vocabulary

The DEX shows a JSON envelope builder using keys `op`, `round`, `seed`, and `mid`. The Duel client also contains these operation/state strings: `hello`, `room`, `notice`, `update`, `queue`, `invite`, `social`, `history`, `ping`, `sent`, `rtt`, `hold`, `phase`, `run`, `me_out`, `other_out`, `result`, `abort`, `leave`, `cancel`, `load`, `ready`, `count`, `armed`, and `start`. Run telemetry keys include `coin`, `death`, `collision`, `sample`, `out`, `t`, `cm`, `speed`, `lane`, `pose`, and `why`. Video/media keys include `x1_media`, `side_video`, and `seed`.

The client has a `choose(mode)` flow which constructs a queue action with values including `uid`, `mode`, `pace`, `map`, `barcelona`, and `build`. The app also has distinct invite, social/friends, and history actions. Incoming `hello`/room messages are processed by `X1Link.accept(JSONObject)`; the duel's reading callback reacts to server phases including `load`, `ready`, `run`, `count`, and `result`. During a run it samples route/game telemetry and emits JSON envelopes. These strings identify protocol vocabulary and state transitions, but the full branch-by-branch field requirements and operation payload schemas are not yet completely decoded.

### Xcrix compatibility implications

The previous Xcrix WebSocket implementation is not compatible as written: it sends an unsolicited `auth_required` JSON message, then expects an `{"type":"auth","session":...}` message, while the APK performs HTTP Upgrade with a Bearer token header and expects the server's RFC 6455 handshake. The server also needs to expose the exact `/arena/v1` and `/arena/v1/media` targets, not just a generic `/arena` prefix. Do not deploy a guessed adapter: next decode `AccountStore.read()`, `X1Link.accept/run`, `Duel.activate/roomUpdate`, and the complete `ArenaSocket` frame parser/writer to establish token validation, server-first messages, ping/pong, JSON operations, and media framing.

This is the first confirmed client-side network contract for the actual 1v1 system. It supersedes the earlier assumption that the X1 protocol might be discoverable only through the IL2CPP `libveloxduel.so` bridge.


## Credential storage and X1Link server-message handling (additional DEX pass)

The X1 bearer token is not a hardcoded string. `Duel` reads it through `AccountStore.read()`. That store uses Android `AtomicFile` plus Android Keystore aliases under `Chrono.Barcelona.Discord.v8`; the stored JSON contains encrypted fields named `wrap`, `iv`, and `data`. The implementation unwraps an AES key using `RSA/ECB/PKCS1Padding`, then decrypts the data with `AES/GCM/NoPadding`. This means the server credential is account/device state protected by Android Keystore, not something that should be guessed or copied into Xcrix configuration. The account store's crypto should not be weakened; Xcrix should issue and validate its own scoped bearer tokens through a compatible login flow.

The decoded `X1Link.accept(JSONObject)` dispatches incoming `op` values including `hello`, `room`, `notice`, and `update`. It inspects `build`, `protocol`, `profile`, and nested profile `id`, plus a server time value `now`; it can fail the connection/session when these compatibility checks do not pass. The app's connection badge states include verification, update required, no connection, and connecting/retry states. The client therefore performs an application-level compatibility/profile handshake after the WebSocket upgrade; a successful TCP/WebSocket connection alone is insufficient.

Still not established: the exact `hello` response JSON fields/values, token issuance endpoint, room lifecycle payloads, error-code mapping, WebSocket frame masking/fragment handling, and media frame envelope. Do not accept or log bearer tokens in diagnostics. The next implementation step must be a deliberate Xcrix-compatible login/credential design and a complete decoder of `X1Link.accept` and `Duel.activate/roomUpdate`, not merely changing the host string.


## X1 DEX control-flow pass: login gate, queue, and run messages (2026-12-21)

A second DEX pass decoded additional control-flow evidence in `X1Link`, `Duel`, and `AccountStore`. This narrows the integration boundary without inventing the server's missing packet schema.

### Login and account gate

- `X1Link.run()` checks the app's `BotMatch.owns(Duel)` state and a retry/cooldown condition before proceeding.
- The connection path invokes `BarcelonaHost.x1Login()` before `Duel.open(...)`. This confirms there is an app-level X1 login gate ahead of opening the arena socket; it is not safe to assume Discord OAuth alone automatically creates the stored arena credential.
- `Duel.activate(JSONObject)` reads a string field named `id`; on the invalid/empty path it logs out and opens the duel flow with a failure/status code. A separate string prefix `receipt.` is present in this method. The precise receipt format and its relationship to the arena bearer token remain unresolved.
- The bearer token is read from `AccountStore.read()`, and the account store persists a JSON object protected with Android Keystore. The DEX pass confirms encrypted storage keys `wrap`, `iv`, and `data`, RSA key unwrap, and AES-GCM data encryption. No token contents were extracted.

### Client-originated queue and action shapes

- `Duel.choose(mode)` sends operation `queue` with the following named values: `uid`, `mode`, `pace`, `map`, `barcelona`, and `build`.
- `Duel.friends()` sends `social`; `Duel.history()` sends `history`.
- Generic `Duel.action(op, ...)` adds an `op` property and sends the JSON object.
- `Duel.envelope(op, ...)` adds the current `round`, `seed`, `mid`, and `op` fields. This is the common envelope used by match-related messages.
- `Duel.leave()` emits a match `leave`, then a `cancel` action, and returns to the menu.
- The notification handler recognizes invitation/friend status codes including `invite_closed`, `declined`, `reject_friend`, `slow`, `sent`, `left`, `busy`, `add`, `unknown`, `update`, `already`, `remove`, `bad_id`, and `accept_friend`. These are response/status vocabulary, not sufficient evidence for the full invite request schema.

### Run-phase messages

- The run-reading callback reacts to server phases `load`, `ready`, `run`, `count`, and `result`; it can send `abort` when local synchronization fails.
- During `run`, the callback builds telemetry containing `coin`, `death`, `collision`, `sample`, `out`, `t`, and other observed state. Additional DEX string constants in the same callback include `cm`, `speed`, `lane`, `pose`, and `why`.
- The callback reads a `hash` value and an `n` value in the match state. Their exact semantics and validation algorithm are not established.
- The client has a periodic ping message containing `op`, `ping`, `sent`, and `rtt`.

### Server implementation boundary

The client-side facts now establish a practical integration outline: Discord-verified Xcrix identity must be linked to a server-issued arena bearer credential; the Android client must persist that credential through its existing supported account/login path; then the server must implement the RFC 6455 upgrade, initial `hello`/profile compatibility exchange, private-room/invite operations, and deterministic race phases.

Still unknown are the exact `hello` response values, the complete `receipt`/login contract, room and invite payloads, all required `round/seed/mid` values, the telemetry hash algorithm, and WebSocket media framing. Those unknowns block a truthful playable server implementation. In particular, do not emit a guessed `hello` or accept a made-up token schema just to make the socket appear connected.


## X1 preflight HTTP endpoints discovered in X1Link (2026-12-21)

A corrected DEX method-index decoder exposed two HTTP checks that run before the arena WebSocket flow. This is a significant integration dependency that was not visible in the earlier string-only pass.

### `/arena/version` preflight

- `X1Link.diagnose(...)` performs an HTTPS request to `/arena/version`.
- The response is read as JSON.
- The client checks for a `build` property and reads it as an integer.
- It also reads `version` as a string and compares it with the literal `8.0.0`.
- It reads `protocol` as an integer and checks for `x1_media` as an integer field.
- It reads `barcelona` and `map` values; the latter is read as a string and compared by the client.
- Exact required values, fallback behavior, and the full response schema are not yet fully reconstructed. Do not fill in guessed values.

### `/me` authenticated preflight

- The same diagnostic path requests `/me`.
- It sends `Authorization: Bearer <token>` using the credential obtained from the app's existing account state.
- The response path reads a string field `s` and validates it against the pattern `[a-zA-Z0-9_-]{8,256}`.
- This confirms a second authenticated identity/session check before arena use. The meaning of `s` (server session identifier, account identifier, or another value) is not conclusively established.

### Shared HTTP behavior

The X1Link HTTPS helper builds URLs from the original base `https://veloxon-brasil.hyzecloud.app` plus the supplied path. It configures JSON Accept headers, `Cache-Control: no-store`, and `X-Chrono-Version: 8.0.0`, with explicit connect/read timeouts and redirects disabled. The `/me` request adds the Bearer authorization header.

### Consequence for Xcrix

The server needs real handlers for `GET /arena/version` and authenticated `GET /me` in addition to `/arena/v1` and `/arena/v1/media`. These routes must return values consistent with the actual client checks and with Xcrix's own Discord-verified identity/session system. Until the remaining response fields and compatibility constants are fully confirmed, do not invent a response and call it compatible. This also means the existing generic WebSocket-only server is missing at least two preflight endpoints, so merely adding the arena socket route would still fail before matchmaking.


## Discord login/session contract decoded from Android DEX (2026-12-21)

The Android account flow was traced through `MemberWindow`, `DiscordApi`, and `BarcelonaHost`. This confirms that the current Xcrix OAuth endpoints are not yet wire-compatible with the app's existing Discord bridge.

### Authorization URL validation

The client parses the `authorization_url` returned by the begin-login response and validates:
- HTTPS scheme and host `discord.com`
- path `/oauth2/authorize`
- a specific Discord `client_id` value embedded in this APK
- redirect URI `https://veloxon-brasil.hyzecloud.app/auth/callback`
- `response_type=code`
- a state query parameter

The client therefore will reject an arbitrary OAuth URL or a redirect URI that does not match the one compiled into this APK. This is an integration constraint for any APK-side reconfiguration; it is not a reason to expose or reuse the original provider's credentials.

### Poll response contract

- `MemberWindow.poll(...)` calls `DiscordApi.request` for `/auth/poll`.
- It checks `status` and expects the success literal `ok`.
- On success it reads a nested `profile` JSON object.
- The existing Xcrix server currently returns `status: "authorized"` and a `user` object, so that response is incompatible with the observed client parser.
- The client-side `consent(JSONObject)` method requires the `authorization_url` property and validates the URL as described above.

### Authenticated account/session

- The account store contains an `s` string field. The client validates it against `[a-zA-Z0-9_-]{8,256}`.
- A stored `verifiedMemberV1` object records the membership-verification window and timing metadata (`membership_valid_for_ms`, `vxAt`, `vxMono`, and `vxBoot`).
- `MemberWindow.verify(...)` calls `/me` with the stored session credential and checks the returned identity/profile. It detects an account ID change and a session change.
- `MemberWindow.login(...)` writes the session string and `verifiedMemberV1` data into the encrypted account store.
- The `DiscordApi.request(path, body, token)` helper sends HTTPS JSON requests with `Authorization: Bearer ...`, `X-Velox-Window: 1`, and `X-Chrono-Version: 8.0.0`. It uses POST with a JSON body.

### Implications for Xcrix

The existing Xcrix OAuth flow must be adapted to the client's actual parser, or the APK must be intentionally modified to use a new documented contract. In particular, the current `authorized/user` poll response is not accepted by the inspected client flow, and the original hardcoded OAuth client ID/redirect URI validation means the existing APK cannot simply consume an arbitrary Xcrix OAuth URL unchanged.

The correct integration must preserve Discord identity and guild-membership verification, issue a scoped Xcrix session credential, return the exact client-expected profile/session structure, and persist it through the app's supported login path. Do not reuse the original app's embedded client ID or redirect URI as Xcrix-owned configuration, and do not bypass the client's URL validation by weakening security. The precise `/me` request body and response fields still need a register-level decode before implementation.


## Login flow: POST methods, pairing proof, and profile validation (2026-12-21)

A further pass through `BarcelonaHost` call sites and `MemberWindow` confirms additional exact client requirements:

- `/auth/begin` is called through `DiscordApi.request`, whose implementation always uses HTTP **POST** with a JSON body. It is not a GET endpoint in this APK.
- The begin body includes fields named `proof`, `pairing`, `version` (literal `8.0.0`), and `velox_variant` (literal `vx3`). The `proof` and `pairing` values are read from local app/account state; their derivation and lifecycle still need decoding.
- The poll request is also a POST and sends `proof` and `pairing` in its JSON body. The app polls using the state/pairing data persisted during begin; it does not simply GET `/auth/poll?state=...`.
- The poll handler recognizes `pending`, `ok`, and `join_required`. For `ok`, it reads `profile`, validates that profile with `BarcelonaHost.member(JSONObject)`, reads `session`, and writes the session/profile-derived membership window into the encrypted account store.
- The profile validator requires `id` to match `[0-9]{1,22}`, a non-empty trimmed `name`, and a non-empty `avatar_url`. The game UI consumes those three fields.
- The `join_required` path stores a `join` flag and prompts the user to join the Discord server. This is a distinct client-visible outcome from a generic authorization failure.
- The login URL validator still hardcodes the original Discord application ID and original callback host/path. A server-side response alone cannot change those constants; an APK patch is required if Xcrix uses its own Discord OAuth application and callback.

### Immediate incompatibilities in the current Xcrix backend

The current backend exposes `GET /auth/begin` and `GET /auth/poll?state=...`, whereas this APK sends POST JSON requests with proof/pairing. Its poll result currently uses `authorized` and `user`, while the client requires `ok` and `profile` (or the other recognized statuses). The current flow therefore cannot work with this APK as-is. Do not paper over this by changing only the response status: the proof/pairing challenge, callback binding, profile shape, and APK's hardcoded OAuth URL validation must be addressed together.

The observed profile shape and request method are now confirmed. The exact derivation of `proof`/`pairing`, the contents of the `/me` request body, and the complete `/me` response/membership-window schema remain open items.


## Follow-up: exact login state and /me refresh semantics (DEX method trace)

The full call-site trace clarifies how the proof/pairing values and membership cache are used.

### Begin/poll pairing state

- Before POST `/auth/begin`, the client reads `proof` and `pairing` from its local account-state JSON and copies them into the request body.
- The same values are retained in the local state used for POST `/auth/poll`; the poll body is built with both `proof` and `pairing`.
- The `/auth/begin` request also includes `version: "8.0.0"` and `velox_variant: "vx3"`.
- After receiving an acceptable authorization URL, the client persists the returned `proof`, `pairing`, and an `until` timestamp before opening the browser. This confirms they are server-issued pairing/challenge state, not Discord OAuth access tokens and not values that should be generated by the Xcrix server independently of a challenge.
- The DEX evidence establishes persistence and round-trip use, but not the cryptographic derivation or validation algorithm for `proof`. Do not treat these fields as interchangeable with the Bearer session token.

### Poll outcomes and account persistence

- The client recognizes `pending` as a continue-polling state.
- The `ok` outcome must contain a valid `profile` object and a `session` string. The client copies that session into the account-store field `s` and passes the profile plus membership metadata to `MemberWindow.login`.
- `join_required` is handled separately by persisting a local `join: true` flag and showing the join-server flow.
- On a malformed/expired response or incompatible state, the client may clear its encrypted account store. Therefore returning partial/malformed success objects risks forcing a fresh login.

### /me request and refresh behavior

- `MemberWindow.verify(host, session)` performs POST `/me` using the supplied Bearer session. The request body is a JSON object; the DEX call trace shows the request path and response reads, but does not yet establish any required request-body properties.
- The response must contain a valid `profile` object. The client compares `profile.id` against the currently stored account identity and rejects an account change.
- The client recognizes an optional `session_update` response value. When supplied, it replaces the stored session; when absent, the existing session is retained.
- Successful verification refreshes the local `verifiedMemberV1` window. Its timing state includes `membership_valid_for_ms`, wall-clock timestamp `vxAt`, monotonic timestamp `vxMono`, and boot counter `vxBoot`. The app's unavailable/offline path allows a previously verified membership window for up to 48 hours, subject to the recorded timing checks.
- The app's X1 login path separately uses the stored session as the Bearer credential for `/arena/version`, `/me`, and arena WebSocket authentication. Keep these credentials scoped and server-issued; never log them.

### Practical implementation conclusion

The correct Xcrix login adapter must be challenge-based: issue/persist a short-lived `proof` + `pairing` pair at begin, bind the browser OAuth callback to that pending pair, then return `pending`, `ok` with `profile` + `session`, or `join_required` exactly as the client expects. The `/me` endpoint must validate the Bearer session, return the same stable Discord profile, and optionally rotate the session through `session_update`. The actual challenge proof algorithm and any anti-replay requirements still need further decoding before a compatible implementation can safely be claimed.


## ArenaSocket binary framing: receive/write path (2026-12-21)

A focused trace of `ArenaSocket.receive`, `ArenaSocket.write`, `queue`, and `putFrame` confirms that the arena transport is not just newline-delimited JSON:

- `send(String)` encodes the JSON text as UTF-8 and queues it with packet kind `1`.
- `image(byte[])` routes media bytes through `putFrame(byte[])`; that method wraps the byte array in an internal `Packet` with packet kind `2`.
- The writer thread drains an `ArrayBlockingQueue` and serializes packet metadata and payload to the socket's `DataOutputStream`. The write path uses byte, short, and long writes before writing payload bytes; the exact field meanings/order still require a correct instruction-level decode.
- The receive loop reads a structured binary header (at minimum two unsigned bytes, an unsigned short, and a long are read in the frame path), then reads payload bytes and dispatches text to `Receiver.text(String)` and media to `Receiver.image(byte[])`. It also handles a continuation condition and validates unsupported opcode/frame conditions.
- This is a custom framing layer implemented by `ArenaSocket` around the TLS socket. It must not be replaced by a generic WebSocket library without reproducing the client's actual framing behavior. Although the connection performs an RFC 6455 HTTP Upgrade, the application data path shown here uses its own packet writer/reader.

### Implementation boundary

The packet kinds `1` (UTF-8 JSON) and `2` (binary media) are directly supported by the call sites. The exact binary header layout, masking rules, length encoding, continuation semantics, and close/ping handling are not yet fully resolved. Do not implement a guessed frame codec or claim interoperability until those fields are decoded and tested against the APK.
