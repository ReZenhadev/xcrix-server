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
