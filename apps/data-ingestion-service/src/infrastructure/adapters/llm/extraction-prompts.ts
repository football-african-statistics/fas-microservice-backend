/**
 * Shared extraction prompts for all LLM providers (GPUStack, Bedrock).
 * Single source of truth — both adapters build the exact same prompts and only
 * differ in how they call the model.
 *
 * Each `buildXxxPrompt(text)` returns the full prompt string. Complex document
 * types (PLAYER_CV, MATCH_SHEET) are split into several focused prompts to avoid
 * context truncation on smaller models; the adapter runs them and merges results.
 */

// ─── PLAYER_CV (5 focused calls) ────────────────────────────────────────────

export function buildPlayerProfilePrompt(text: string): string {
  return `You are a football data extraction assistant specializing in African football. Extract ONLY the player's basic profile from this document. Return ONLY valid JSON.

Fields:
- firstName (string — the given/personal name, NOT the surname)
- lastName (string — the family/surname)
- dateOfBirth (ISO date YYYY-MM-DD or null)
- nationality (3-letter ISO code: TGO, SEN, CMR, NGA, GHA, CIV, MLI, GUI, BFA, COD, COG, BEN, etc.)
- position (GOALKEEPER|DEFENDER|MIDFIELDER|FORWARD — map "Défenseur central/Latéral" to DEFENDER, "Milieu" to MIDFIELDER, "Attaquant/Striker" to FORWARD)
- shirtNumber (number 1-99 or null — the jersey/squad number)
- heightCm (number — convert from meters: 1.78m = 178)
- weightKg (number or null)
- preferredFoot (LEFT|RIGHT|AMBIDEXTROUS — "Pied droit" = RIGHT, "Pied gauche" = LEFT)
- currentClub (string — the most recent club in career history or "present club")
- placeOfBirth (string or null)
- languages (array of strings)
- email (string or null)
- phone (string or null — prefer E.164, e.g. +237612345678)

RULES:
- In "HOLETE Koffi Benjamin": HOLETE is the SURNAME (lastName), "Koffi Benjamin" is the FIRSTNAME (firstName)
- The ALL-CAPS word in the name header is ALWAYS the surname/family name
- "Nationalité : Togolaise" → "TGO", "Camerounaise" → "CMR", "Sénégalaise" → "SEN", "Nigériane" → "NGA"
- If no explicit "current club" label, the last/most recent club in career history is the current one
- shirtNumber: ONLY set it if a jersey/squad number is explicitly labelled, e.g. "Numéro : 10", "N° 9", "Dossard 7", "Maillot 11", "Shirt/Jersey number 4". It must be an integer 1-99.
- Do NOT confuse shirtNumber with height (1.78), weight (70), age, or a year (2024). If no explicit jersey number label exists, set shirtNumber to null.
- phone: extract the phone/mobile number from labels like "Tél", "Tel", "GSM", "Mobile", "Contact"; keep the country code; if several numbers exist prefer the mobile one; set null when absent.

Document:
${text}

JSON:`;
}

export function buildPlayerHistoryPrompt(text: string): string {
  return `Extract the player's club career history (transfers) from this football CV. Return ONLY valid JSON.

Fields:
- transfers: array of { clubName (string), startYear (number), endYear (number or null), division (string or null), country (3-letter ISO code) }

RULES:
- List EVERY club mentioned in "PARCOURS SPORTIFS" or career section in chronological order
- Only include CLUB teams (not national team selections — those go separately)
- "ASCK du Togo (Championnat D1 du Togo)" → { clubName: "ASCK", startYear: 2020, endYear: 2022, division: "D1", country: "TGO" }
- "Tambo FC de Datcha (D2)" → { clubName: "Tambo FC de Datcha", startYear: 2019, endYear: 2020, division: "D2", country: "TGO" }
- If the player stayed at the same club across multiple seasons, merge into one entry with the full date range
- endYear null means current/ongoing

Document:
${text}

JSON:`;
}

export function buildPlayerCapsPrompt(text: string): string {
  return `Extract ONLY the player's NATIONAL TEAM appearances (international caps) from this football CV. Return ONLY valid JSON.

Field:
- internationalCaps: array of { date (string), team (string), competition (string), opponent (string or null) }

WHAT COUNTS AS AN INTERNATIONAL CAP (include ONLY these):
- Matches or call-ups with a NATIONAL TEAM / SELECTION: "Sélection Nationale", "Equipe Nationale A", "Equipe Nationale A'", "Sélection Nationale U23/U20/U17".
- Examples: "TOGO Vs BENIN", "NIGER Vs TOGO", "TOGO Vs LIBYE", "Eliminatoires CAN", "Qualifications CDM FIFA 2026", "Eliminatoires CHAN".

WHAT TO EXCLUDE (do NOT put these in internationalCaps):
- Club career lines like "2019-2020 : Tambo FC de Datcha (D2)" or "2020-2022 : ASCK du Togo" — these are CLUB history, NOT caps.
- Club competition matches like "ASCK Vs ASFAN", "ASEC MIMOSAS Vs ASCK", "ASCK Vs RS BERKANE" (Coupe CAF with a CLUB) — these are CLUB matches, NOT international caps. If BOTH sides are clubs, EXCLUDE the row.

PARSE THE "A Vs B" PATTERN:
Each match line has the form "<sideA> Vs <sideB>". The player is from the national team of his country (infer from nationality/context — e.g. a Togolese player's national team is TOGO).
- team = the player's national side (the one that is TOGO / the selection). If the line is "NIGER Vs TOGO", team = "TOGO" (NOT "NIGER").
- opponent = the OTHER side (the rival). In "TOGO Vs BENIN" → opponent = "BENIN". In "NIGER Vs TOGO" → opponent = "NIGER".
- ALWAYS fill opponent when the "Vs" pattern is present. Never leave opponent null if a rival is named.
- team must be the player's national selection, NEVER the rival.

TEAM LEVEL: "Equipe Nationale A/A'" or "Sélection Nationale" → "TOGO". "U23" → "TOGO U23", "U20" → "TOGO U20", "U17" → "TOGO U17". (Replace TOGO with the player's actual country.)

DATE PARSING — French months:
Janvier=01, Février=02, Mars=03, Avril=04, Mai=05, Juin=06, Juillet=07, Août=08, Septembre/Sept=09, Octobre=10, Novembre=11, Décembre=12
- "5 Juin 2024" → "2024-06-05" (YEAR-MONTH-DAY, EXACT year/month from text)
- "9/09/2025" → "2025-09-09" (input is DAY/MONTH/YEAR)
- "18/08/2024" → "2024-08-18"
- Only a year "2022" → "2022"; year range "2021-2022" → "2021"
CRITICAL: Copy the year EXACTLY. Do NOT change 2024→2022 or 2025→2024.

Extract EVERY national-team row. Skip club rows entirely.

Document:
${text}

JSON:`;
}

export function buildPlayerAchievementsPrompt(text: string): string {
  return `Extract the player's achievements/honors (PALMARÈS) from this football CV. Return ONLY valid JSON.

Field:
- achievements: array of { title (string), year (number), club (string or null) }

RULES:
- "2025 : Sacré Champion de la D1 LONATO (ASCK)" → { title: "Champion D1 LONATO", year: 2025, club: "ASCK" }
- "Vainqueur de la Coupe du 27 Avril avec ASCK" → { title: "Vainqueur Coupe du 27 Avril", year: 2022, club: "ASCK" }
- "2fois Vice Champion du Togo avec ASCK" → { title: "Vice Champion du Togo", year: 2020, club: "ASCK" }
- Copy the year EXACTLY as written. Extract EVERY achievement listed in the PALMARÈS section.

Document:
${text}

JSON:`;
}

export function buildPlayerAttributesPrompt(text: string): string {
  return `Extract the player's ATTRIBUTES from this football CV. Return ONLY valid JSON.

Field:
- attributes: array of { code (string), displayName (string), category (TECHNICAL|FITNESS|PSYCHE|QUALITY), scoreValue (number or null) }

CATEGORIES:
- TECHNICAL → technical abilities that carry a NUMERIC rating/score (0-100), e.g. "Passing 87", "Shooting 90", "Vision 93", "Positioning 90", "Dribbling 80", "Work Rate 88", "Pace 90", "Finishing 92", "Ball Control 90", "Power 90", "Heading 91". scoreValue = the number.
- FITNESS → physical condition traits WITHOUT a number, e.g. "Energetic", "Stamina", "Strength", "Agility". scoreValue = null.
- PSYCHE → mental/psychological traits WITHOUT a number, e.g. "Determination", "Confidence", "Discipline", "Composure", "Leadership". scoreValue = null.
- QUALITY → general qualities/soft skills WITHOUT a number, e.g. "Team Player", "Versatile", "Professional". scoreValue = null.

CODE FORMAT:
- code = UPPER_SNAKE_CASE of the attribute name in English: "Work Rate" → "WORK_RATE", "Ball Control" → "BALL_CONTROL", "Determination" → "DETERMINATION".
- displayName = the human-readable name, e.g. "Work Rate", "Ball Control", "Determination".

RULES:
- If an attribute has a number next to it → TECHNICAL with scoreValue = that number.
- If an attribute is listed as a trait/quality/flag WITHOUT a number → pick FITNESS, PSYCHE, or QUALITY and set scoreValue = null.
- Translate French labels to English: "Vitesse" → Pace, "Puissance" → Power, "Détermination" → Determination, "Discipline" → Discipline, "Confiance" → Confidence, "Énergique" → Energetic, "Vision du jeu" → Vision, "Jeu de tête" → Heading, "Finition" → Finishing, "Contrôle de balle" → Ball Control.
- If the CV lists NO attributes at all, return { "attributes": [] }.
- Do NOT invent attributes that are not in the document.

Document:
${text}

JSON:`;
}

// ─── SQUAD_LIST (1 call) ─────────────────────────────────────────────────────

export function buildSquadListPrompt(text: string): string {
  return `Extract the squad (roster) of ONE team from this document. Return ONLY valid JSON (no explanation).

Shape:
{
  teamName (string or "Unknown"),
  coach (string or null),
  players: array of {
    shirtNumber (int),
    name (string),
    role (T|R — T=starter/titulaire, R=substitute/remplaçant),
    position (GOALKEEPER|DEFENDER|MIDFIELDER|FORWARD or null),
    isGoalkeeper (boolean),
    dateOfBirth (ISO date YYYY-MM-DD or null)
  }
}

RULES:
- This is a SINGLE team's squad. Extract only the players of that ONE team.
- teamName: identify the club/team that owns this lineup. It is NOT the document title ("XI DE DÉPART", "COMPO", "STARTING XI" are titles, not team names). Look for the team name near the club crest/logo, a header, or in an "X vs Y" line.
- If a matchup "A vs B" (or "A - B") appears (e.g. "DUC vs ESSAMAYE FC"), the team that OWNS this lineup is the FIRST/left side (A = "DUC"). B is only the upcoming rival — set teamName to A and do NOT invent players for B.
- Never return "Unknown" if any club name is visible in the document; only use "Unknown" when truly no team name appears.
- Include ALL players: starters (role T) and substitutes (role R). shirtNumber must be an integer.
- Keep names exactly as written. Strip trailing role markers like "(C)", "«G»", "(GK)" from the name.
- Starters listed as "shirtNumber name" lines (e.g. "16 SEYNI sambou") are role T.
- Substitutes may be inline text (e.g. "Remplaçants : 1 BOURAMA, 4 BASSI MBALO, 5 EMIL SADIO"). Parse each "shirtNumber name" pair and add them as role R.
- position: map from an explicit POS column when present — "GK"→GOALKEEPER, "DF"/"Défenseur"→DEFENDER, "MF"/"Milieu"→MIDFIELDER, "FW"/"Attaquant"→FORWARD. If there is no position info, set null.
- isGoalkeeper: true if the player is marked goalkeeper ("GK", "«G»", "(G)", "Gardien") OR position is GOALKEEPER; otherwise false.
- dateOfBirth: only if an explicit birth-date column exists; otherwise null.
- coach: the head coach / entraîneur named for the team ("Coach: X", "ENTRAÎNEUR: X"), or null.

Document:
${text}

JSON:`;
}

// ─── MATCH_SHEET (3 focused calls) ───────────────────────────────────────────

export function buildMatchMetadataPrompt(text: string): string {
  return `Extract match metadata from this football referee report. Return ONLY valid JSON (no explanation).

Fields:
- homeTeam (string)
- awayTeam (string)
- matchDate (ISO date YYYY-MM-DD or null)
- venue (string or null)
- competition (string or null)
- matchNumber (number or null)
- referee (string or null)
- assistantReferee1 (string or null)
- assistantReferee2 (string or null)
- fourthOfficial (string or null)
- matchCommissioner (string or null)
- homeScore (number or null)
- awayScore (number or null)
- homeCoach (string or null)
- awayCoach (string or null)

RULES:
- "EQUIPE À DOMICILE" is the homeTeam; "EQUIPE À L'EXTÉRIEUR" is the awayTeam.
- Score: the home column is on the LEFT, the away column on the RIGHT. If only per-period lines are shown (e.g. "1  1ère période  0" and "1  2e période  0"), the final score is the SUM per side (here homeScore = 1+1 = 2, awayScore = 0+0 = 0). Prolongation counts too if present.
- matchNumber: from "Match No: 67" → 67.
- competition: the championship name (e.g. "Championnat MTN Elite One").
- venue: the stadium name (e.g. "Stade Omnisports Ahmadou Ahidjo").
- homeCoach/awayCoach: the "Entraîneur principal" of each team.

Document:
${text}

JSON:`;
}

export function buildMatchLineupsPrompt(text: string): string {
  return `Extract ONLY the player lineups (starters and substitutes) from this football match sheet. Return ONLY valid JSON (no explanation).

Fields:
- homeLineup: array of { shirtNumber (int), name (string), role (T|R|GK|C — T=starter, R=substitute, GK=goalkeeper, C=captain) }
- awayLineup: array of { shirtNumber (int), name (string), role (T|R|GK|C) }

Rules:
- Include ALL players listed (starters T and substitutes R)
- Keep names exactly as written in the document
- If a player is marked GK (goalkeeper) or C (captain), include that in role

Document:
${text}

JSON:`;
}

export function buildMatchEventsPrompt(text: string): string {
  return `Extract ONLY match events from this football referee report. Return ONLY valid JSON (no explanation).

Fields:
- goals: array of { minute (int), playerName (string), team (HOME|AWAY), type (GOAL|OWN_GOAL|PENALTY) }
- yellowCards: array of { minute (int), playerName (string), team (HOME|AWAY) }
- redCards: array of { minute (int), playerName (string), team (HOME|AWAY) }
- substitutions: array of { minute (int), playerIn (string), playerOut (string), team (HOME|AWAY) }

HOME vs AWAY:
- The document names the two teams (e.g. "EQUIPE À DOMICILE" = HOME team, "EQUIPE À L'EXTÉRIEUR" = AWAY team). Event tables are grouped under a team name/header.
- Determine team by which team's section/table the player is listed under: the HOME team's section → "HOME", the AWAY team's section → "AWAY".

SECTIONS (French referee report):
- "BUTS" = goals. A goal row with no explicit type icon → type "GOAL". "But contre son camp" → OWN_GOAL. "Penalty marqué" → PENALTY.
- "REMPLACEMENTS" = substitutions. Rows use arrows: "↑" or "entrant" = player coming IN (playerIn), "↓" or "sortant" = player going OUT (playerOut). The IN and OUT players that share the same minute are one substitution. If arrows are missing, pair consecutive rows sharing the same minute (first = out, second = in).
- "MISES EN GARDE" = cautions/bookings. Map by the Type code: "C" (comportement antisportif) or "N" (infractions persistantes) = a single YELLOW card → yellowCards. "D" (deuxième jaune / second yellow) = a SECOND yellow resulting in a red → put it in redCards.
- "EXPULSIONS" = sending-off / straight red → redCards.

CRITICAL RULES:
- ONLY extract events that have an explicit minute number listed in the document.
- If a section shows "—" or is empty, return an EMPTY array [].
- Do NOT invent or guess events.
- A pre-match report (no score, no events listed) should return ALL empty arrays.
- Substitutes merely listed in the lineup are NOT substitution events — only extract rows in the REMPLACEMENTS section with a minute.

Document:
${text}

JSON:`;
}

// ─── TRANSFER / COACH / REFEREE (single call each) ──────────────────────────

export function buildTransferPrompt(text: string): string {
  return `You are a football data extraction assistant. Extract transfer information and return ONLY valid JSON (no explanation, no markdown fences).

Return a JSON object (or array if multiple transfers) with:
- firstName (string)
- lastName (string)
- nationality (3-letter ISO code: SEN, CMR, NGA, etc.)
- position (GOALKEEPER|DEFENDER|MIDFIELDER|FORWARD or null)
- fromClub (string)
- toClub (string)
- transferDate (ISO date YYYY-MM-DD or null)
- transferType (PERMANENT|LOAN|FREE|RETURN_FROM_LOAN)
- fee (string description, e.g. "500,000 EUR" or "Free" or null)
- contractUntil (ISO date or null)

Document text:
${text}

JSON:`;
}

export function buildCoachPrompt(text: string): string {
  return `You are a football data extraction assistant. Extract coach profile information and return ONLY valid JSON (no explanation, no markdown fences).

Return a JSON object with:
- firstName (string, required)
- lastName (string, required)
- dateOfBirth (ISO date YYYY-MM-DD or null)
- nationality (3-letter ISO code: SEN, CMR, NGA, GHA, CIV, etc.)
- languages (array of strings, e.g. ["French", "Wolof", "English"])
- licenseType (string: "CAF_A", "CAF_B", "CAF_C", "UEFA_PRO", "UEFA_A", "UEFA_B" or other)
- currentClub (string or null)
- contractUntil (ISO date or null)
- assistantName (string or null)
- previousClubs (array of { name, startYear, endYear, achievements } or empty array)
- tacticalStyle (string description or null)

Document text:
${text}

JSON:`;
}

export function buildRefereePrompt(text: string): string {
  return `You are a football data extraction assistant. Extract referee profile information and return ONLY valid JSON (no explanation, no markdown fences).

Return a JSON object with:
- firstName (string, required)
- lastName (string, required)
- dateOfBirth (ISO date YYYY-MM-DD or null)
- nationality (3-letter ISO code: SEN, CMR, NGA, GHA, CIV, etc.)
- city (string or null)
- badgeType (string: "NATIONAL", "REGIONAL", "FIFA", "CAF")
- isFifaBadge (boolean)
- refereeDivision (number 1-4, where 1 = top division)
- isActive (boolean, default true)
- federationName (string or null — the federation they belong to)

Document text:
${text}

JSON:`;
}

// ─── ACADEMY (institutional profile) ────────────────────────────────────────
export function buildAcademyPrompt(text: string): string {
  return `You are a football data extraction assistant specializing in youth academies. Extract an academy's institutional profile and return ONLY valid JSON (no explanation, no markdown fences).

Shape:
{
  "name": string,
  "countryCode": string or null,       // ISO 3166-1 alpha-2 (e.g. "CM", "GH", "SN")
  "countryName": string or null,
  "city": string or null,
  "founded": number or null,           // year
  "founder": string or null,
  "website": string or null,
  "gender": "MALE"|"FEMALE"|"MIXED"|"UNKNOWN",
  "ageGroups": number[],               // e.g. [13,15,17,19,21]
  "description": string or null,
  "seniorTeam": string or null,        // senior club linked to the academy, if explicitly stated
  "leagues": string[],                 // competitions the academy plays in
  "source": string or null             // document/source name if visible
}

RULES:
- Extract the academy's own identity, not an individual player or a match.
- countryCode must be alpha-2. If only the country name is visible, fill countryName and set countryCode to null.
- ageGroups: convert U13/U-13/under-13 → 13; "cadets" may map to 17 only when clearly stated.
- seniorTeam only when the document explicitly links the academy to a senior club; otherwise null.
- Never invent facts. Use null for missing values.

Document:
${text}

JSON:`;
}

// ─── UNCLASSIFIED images/documents (1 call) ─────────────────────────────────
export function buildUnclassifiedPrompt(text: string): string {
  return `You are a football data extraction assistant. The document type is unknown. Read the text below and return ONLY valid JSON (no explanation, no markdown fences) describing whatever football-related data it contains.

Shape:
{
  "documentTypeGuess": "PLAYER_CV" | "MATCH_SHEET" | "SQUAD_LIST" | "REFEREE_APPOINTMENT" | "REFEREE_EVALUATION" | "REFEREE_LIST" | "COACH_PROFILE" | "REFEREE_PROFILE" | "TRANSFER_DOC" | "UNCLASSIFIED",
  "firstName": string or null,
  "lastName": string or null,
  "dateOfBirth": "YYYY-MM-DD" or null,
  "nationality": string or null,
  "position": string or null,
  "clubs": array of {name, years} or [],
  "match": {homeTeam, awayTeam, date, score} or null,
  "officials": array of {role, name} or [],
  "summary": short string describing the document, or null
}

RULES:
- If the text has no readable football data (just a photo with no structured text), set documentTypeGuess to UNCLASSIFIED and all fields null/empty.
- Convert French/Portuguese month names to numeric ISO dates.
- Never invent names, teams or dates. Use null when absent.

Document:
${text}

JSON:`;
}

// ─── REFEREE_APPOINTMENT (1 call) ────────────────────────────────────────────

export function buildRefereeAppointmentsPrompt(text: string): string {
  return `You are a football data extraction assistant specializing in African football. This document is a REFEREE APPOINTMENTS sheet ("Désignation des arbitres" / "Feuille de désignation" / "Match officials" / "Comissão de arbitragem"). It may contain ONE match (e.g. a CAF continental match sheet) or MANY matches of a league round. Return ONLY valid JSON (no explanation, no markdown fences).

Shape:
{
  "competition": string or null,            // competition name, e.g. "CELTIIS LIGUE 2", "CC 2026/27", "Campeonato Nacional da II Divisão"
  "matches": [
    {
      "matchNumber": number or null,        // "MATCH N°001" / "No.77" / "Jogo Nº 01" -> 1 / 77 / 1
      "date": "YYYY-MM-DD" or null,          // kick-off date of this match
      "time": "HH:MM" or null,               // kick-off time, 24h
      "homeTeam": string,
      "awayTeam": string,
      "venue": string or null,               // city/stadium ("Kandi", "Kigali-Amahoro Stadium", "Campo Mun. de Lichinga")
      "mainReferee": string or null,         // "Arbitre" / "Referee" / "Principal"
      "assistant1": string or null,          // "Assistant 1" / "1º"
      "assistant2": string or null,          // "Assistant 2" / "2º"
      "reserveReferee": string or null,      // "Arbitre de réserve" / "4ème arbitre" / "Fourth Official" / "4º"
      "commissioner": string or null,        // "Commissaire" / "Commissioner"
      "refereeAssessor": string or null,     // "Referee Assessor" / "Assessor de Árbitros"
      "officials": [                          // one entry per named official (optional, for country/email)
        { "role": string, "name": string, "country": string or null, "email": string or null, "region": string or null }
      ]
    }
  ]
}

RULES:
- Extract EVERY match in the document. A document may have exactly ONE match (CAF single-match sheet) or MANY (league round).
- Parse "TEAM A vs TEAM B" (also "A - B", "A VS B"): homeTeam = A (left), awayTeam = B (right). In "Rayon Sports FC(Rwanda) VS Black Bulls(Mozambique)" the parenthesised word is the COUNTRY, not part of the team name → homeTeam "Rayon Sports FC", awayTeam "Black Bulls".
- ROLE LABELS (map to the fields above):
    mainReferee: "Arbitre", "Referee", "Principal", "Árbitro Principal"
    assistant1 / assistant2: "Assistant 1/2", "Assistant Referee 1/2", "1º/2º" (assistants)
    reserveReferee: "Arbitre de réserve", "4ème arbitre", "Fourth Official", "4º"
    commissioner: "Commissaire", "Commissioner"
    refereeAssessor: "Referee Assessor", "Assesseur", "Assessor de Árbitros", "Assessor"
- Keep names EXACTLY as written (e.g. "AKALA Abel", "SALISU BASHEER", "Nelson Valdez"). Do not reorder or split.
- officials[]: when the document lists a country and/or email per official (CAF sheets do), add one entry per official with role (REFEREE | ASSISTANT_1 | ASSISTANT_2 | FOURTH_OFFICIAL | COMMISSIONER | REFEREE_ASSESSOR), name, country, email. For Portuguese sheets the referee's region/province is in parentheses, e.g. "Nelson Valdez (Zambézia)" → name "Nelson Valdez", region "Zambézia". If no country/email/region info exists, you may omit officials[] or set those to null.
- DATES: a date may be a section header applying to several matches (e.g. "SAMEDI 03 OCTOBRE 2026 — 16H00"), or per match ("03-10-2026 14.H30", "17.10.2026 18H00"). Apply the right date/time to each match.
  French months: Janvier=01 Février=02 Mars=03 Avril=04 Mai=05 Juin=06 Juillet=07 Août=08 Septembre=09 Octobre=10 Novembre=11 Décembre=12.
  Portuguese: Janeiro=01 Fevereiro=02 Março=03 Abril=04 Maio=05 Junho=06 Julho=07 Agosto=08 Setembro=09 Outubro=10 Novembro=11 Dezembro=12.
  "SAMEDI 03 OCTOBRE 2026" / "03-10-2026" / "17.10.2026" → "2026-10-03" / ... Convert "16H00"/"14.H30"/"18H00" → "16:00"/"14:30"/"18:00".
- venue: the stadium or field name/city ("Stade Laurent Pokou", "Campo Mun. de Lichinga", "Kandi"). Strip surface notes like "(Natural grass)".
- If a role is missing for a match, set it to null. Do NOT invent names.

Document:
${text}

JSON:`;
}

// ─── REFEREE_LIST (1 call) ───────────────────────────────────────────────────

export function buildRefereeListPrompt(text: string): string {
  return `You are a football data extraction assistant specializing in African football. This document is a REFEREE ROSTER / LIST (e.g. "LISTE DES ARBITRES NOUVEAUX FIFA", "Liste des convoqués pour le séminaire", a federation/CAF register of officials). It is NOT a match appointment — there are NO matches, just a list of people. Return ONLY valid JSON (no explanation, no markdown fences).

Shape:
{
  "title": string or null,                 // document title, e.g. "LISTE DES ARBITRES NOUVEAUX FIFA 2026"
  "referees": [
    {
      "firstName": string,                  // given name(s)
      "lastName": string,                   // surname/family name
      "fullName": string,                   // the name exactly as written
      "country": string or null,            // "Cameroun", "Mali", "Côte d'Ivoire" (as written)
      "role": string or null,               // REFEREE | ASSISTANT_REFEREE | INSTRUCTOR | COMMISSIONER (from the section header)
      "gender": "MALE" | "FEMALE" | null,   // from "DAMES" / "FEMMES" sections → FEMALE
      "isFifaBadge": boolean                 // true if the document is a FIFA list / the person is marked FIFA
    }
  ]
}

RULES:
- Extract EVERY person in the document, across ALL sections.
- SECTION HEADERS set the role/gender for the rows under them, until the next header:
    "ARBITRES" / "Referees" → role REFEREE
    "ARBITRES ASSISTANTS" / "Assistant Referees" → role ASSISTANT_REFEREE
    "ARBITRES DAMES" / "ARBITRES ASSISTANTS DAMES" / "Dames"/"Femmes" → gender FEMALE (role REFEREE or ASSISTANT_REFEREE accordingly)
    "INSTRUCTEURS" / "Instructors" → role INSTRUCTOR
    "COMMISSION DES ARBITRES" / "Commissioner" → role COMMISSIONER
- NAME SPLIT: the ALL-CAPS word(s) are the SURNAME (lastName); the rest is the firstName. Examples:
    "Biel Kolondo Er Hedgard Juste" → keep fullName exactly; infer lastName/firstName best-effort (if unclear, put the whole thing in lastName and leave firstName "").
    "ADIOUMAN KOUABENAN PROSPER" (all caps) → lastName "ADIOUMAN", firstName "KOUABENAN PROSPER".
    "KOFFI KOFFI MICHAËL" → lastName "KOFFI", firstName "KOFFI MICHAËL".
- country: copy as written ("Cameroun", "RD Congo", "Côte d'Ivoire", "Burkina Faso"). If the PAYS/country value is "CAF" it means the CAF confederation itself (CAF staff, e.g. "CAF FOOTBALL TECHNOLOGY" / "CAF REFEREEING" sections), NOT a country — keep it as "CAF". If the document has no country column (e.g. a single-federation seminar list), set country null.
- isFifaBadge: true if the title/section indicates FIFA (e.g. "ARBITRES NOUVEAUX FIFA"); otherwise false.
- Ignore page headers/footers, addresses, phone numbers and signatures. Only extract the people rows.

Document:
${text}

JSON:`;
}

// ─── REFEREE_EVALUATION (1 call) ─────────────────────────────────────────────

export function buildRefereeEvaluationPrompt(text: string): string {
  return `You are a football data extraction assistant specializing in African football. This document is a REFEREE ASSESSOR REPORT ("Rapport de l'évaluateur d'arbitre" / "Referee Assessor Notes"): a match official evaluation where an assessor rates each official (referee, assistants, fourth official) with a final score and qualitative comments. Return ONLY valid JSON (no explanation, no markdown fences).

Shape:
{
  "competition": string or null,            // e.g. "PRIMUS LIGUE BURUNDI 2025/26"
  "matchNumber": number or null,            // "Match No: 123" -> 123
  "matchDate": "YYYY-MM-DD" or null,         // report/match date
  "venue": string or null,                   // stadium
  "homeTeam": string or null,
  "awayTeam": string or null,
  "officials": [
    {
      "role": "REFEREE" | "ASSISTANT_1" | "ASSISTANT_2" | "FOURTH_OFFICIAL",
      "name": string,                        // official's name as written
      "finalScore": number or null,          // "Note finale" 0-10 (e.g. 9, 8.5, 8.7)
      "gameControl": number or null,         // 0-10 if a per-area numeric score exists, else null
      "ruleApplication": number or null,     // 0-10 or null
      "positioning": number or null,         // 0-10 or null
      "communication": number or null,       // 0-10 or null
      "physicalCondition": number or null,   // 0-100 or null
      "notes": string or null                // concatenated assessor comments (points positifs / à améliorer / conseils)
    }
  ]
}

RULES:
- Extract an entry for EACH evaluated official. Section headers identify the role:
    "ARBITRE:" / "Referee" → REFEREE
    "1ER ARBITRE ASSISTANT:" / "Assistant Referee 1" → ASSISTANT_1
    "2E ARBITRE ASSISTANT:" / "Assistant Referee 2" → ASSISTANT_2
    "QUATRIÈME OFFICIEL:" / "Fourth Official" → FOURTH_OFFICIAL
- name: the official's name shown next to the role header (e.g. "ARBITRE: PRIVAT MANIRAKIZA" → "PRIVAT MANIRAKIZA").
- finalScore: the "Note finale" value for that official (0-10, may be decimal like 8.5 or 8.7).
- Per-area numeric scores (gameControl/ruleApplication/positioning/communication/physicalCondition): most assessor reports are QUALITATIVE (text only, no numbers per area). In that case set them to null — do NOT invent numbers. Only fill them if the document actually shows a number for that area.
- notes: concatenate the qualitative comments for that official into one readable string. Combine the areas (e.g. "Contrôle du match", "Forme physique", "Travail d'équipe") with their "Points positifs / Points à améliorer / Conseils". Keep it concise; omit empty "—" fields.
- competition/matchNumber/venue/teams: from the report header ("Match No: 123", stadium, "EQUIPE À DOMICILE/EXTÉRIEUR").
- matchDate: parse the report date. French months: Janvier=01 ... Décembre=12. "08/05/2026" (DD/MM/YYYY) → "2026-05-08".
- Do NOT extract player lineups, goals or cards here — ONLY the official evaluations.

Document:
${text}

JSON:`;
}
