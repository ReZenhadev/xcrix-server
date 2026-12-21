# Velox v3 protocol notes (APK reverse engineering)

This document records facts recovered from the supplied Velox v3.3 APK's IL2CPP metadata. It is deliberately not a claim of wire compatibility.

## Confirmed API base and resources

The client contains the default base URL:

`https://subwaysurfers.kiloo-games.com/api/v3`

The Top Run manager constructs API URLs through `MakeApiURL(apiResource)`; the base URL is configurable through OnlineSettings key `toprun_base_url`. Therefore changing only the compiled default URL is not sufficient if remote OnlineSettings supplies another value.

Resources present in the client:

| Managed constant | Resource |
|---|---|
| API_GET_TOURNAMENT_BY_ID | `/tournaments/gettournamentbyid` |
| API_FIND_MATCHED_PLAYERS | `/tournaments/findmatchedplayers` |
| API_FIND_MATCHED_PLAYERS_BY_CURRENT_SCORE | `/tournaments/findmatchedplayersbycurrentscore` |
| API_GET_LATEST_TOURNAMENT_ID_BY_COUNTRY | `/tournaments/getlatesttournamentidbycountry` |
| API_CREATE_PLAYER | `/players/createplayer` |
| API_GET_PLAYERS_BY_FACEBOOK_IDS | `/facebook/getplayersbyfacebookids` |
| API_GET_PREVIOUS_TOURNAMENT_RESULTS_FOR_PLAYERS | `/tournaments/getprevioustournamentresultsforplayers` |
| API_FACEBOOK_LOGIN | `/facebook/login` |
| API_FACEBOOK_REGISTER | `/facebook/register` |
| API_GET_COUNTRY_CHANGE_DATE | `/players/getcountrychangedate` |
| API_SUBMIT_SCORE | `/scores/submitscore` |

The manager methods include `RequestTournamentData`, `RequestNextTournamentFetchTime`, `RequestFindMatchedPlayers`, `RequestFindMatchedPlayersByCurrentScore`, `RequestPlayersByFacebookIds`, `RequestRanksForPlayers`, `RequestSubmitScoreCoroutine`, `RequestFacebookLogin`, `RequestCreatePlayer`, and `RequestFacebookRegister`.

## Managed data structures discovered

These are managed field/property names found in IL2CPP metadata. They are strong leads for serialized payloads, but the exact serializer behavior, HTTP method, query/body placement, and response envelope still need to be confirmed from method bodies or runtime traffic.

### ManagerData
- `country`
- `currentTournament`
- `localPlayerPrivateKey`
- `localPlayerPublicKey`
- `localPlayerFacebookId`
- `lastSubmittedScoreCountry`
- `lastSubmittedScoreStartTime`
- `lastSubmittedScoreEndTime`
- `nextTournamentTime`
- `previousTournament`
- `unsubmittedScoreNoTournament`
- `unsubmittedScoreNoTournamentTime`

### TournamentData
- `id`
- `country`
- `participants`
- `scoreMatchedParticipants`
- `participantsTimeStamp`
- `scoreMatchedParticipantsTimeStamp`
- `startTime`
- `endTime`
- `nextStartTime`
- `sequenceId`
- `unsubmittedScore`
- `submittedScore`
- `closed`
- `rank`

### Player / participant data
- `publicKey`
- `score`
- `isFriend`
- `facebookProfile`

### PlayerIdData
- `publicKey`
- `name`
- `expiry`

### Rank
- `rank`
- `country`

### RanksData
- `tournamentId`
- `ranks`

### PlayerIdsData
- `players`

## Authentication and request headers

The APK contains the following header names:
- `Kiloo-App-Identifier`
- `Kiloo-App-Version`
- `Kiloo-Build-Identifier`
- `Kiloo-Debug`
- `Kiloo-Device-Country`
- `Kiloo-Device-Id`
- `Kiloo-Device-Language`
- `Kiloo-Device-Model`
- `Kiloo-Device-Time`
- `Kiloo-Device-Time-Zone`
- `Kiloo-Os-Identifier`
- `Kiloo-Os-Version`
- `Kiloo-Platform-Identifier`
- `Kiloo-Tags`

The metadata also contains the `KilooAuth AccessToken="{0}"` format and a requirement that KilooAuth only be used over HTTPS. Do not assume that the Xcrix Discord session token is interchangeable with KilooAuth.

## Server implementation rules

1. Preserve Discord OAuth and Guild membership verification independently of the legacy game-account API.
2. Do not return HTTP 200 or fabricated empty objects for game endpoints.
3. Implement each endpoint only after its HTTP verb, required headers, request schema, response schema, and error behavior are verified.
4. Do not declare multiplayer compatible until its actual WebSocket path, handshake, packet types, and lifecycle are known.
5. Verify the deployed Render service after each backend commit; a GitHub commit alone does not prove deployment.
