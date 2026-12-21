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
