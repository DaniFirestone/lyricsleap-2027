# Spanish Verb Engine API

This document describes the REST API endpoints available in the Spanish Verb Engine.

## Base URL

When running locally:
```
http://localhost:9002
```

When deployed:
```
https://verbs.lyricsleap.com/
```

## Endpoints

### GET /api/verb

Look up a Spanish verb by infinitive, conjugation, or verbal form (gerund/participle).

#### Query Parameters

| Parameter | Type   | Required | Description                                    |
|-----------|--------|----------|------------------------------------------------|
| `word`    | string | Yes      | The Spanish word to search for (infinitive, conjugation, gerund, or participle) |

#### Response Format

**Success Response (200 OK):**

```json
{
  "success": true,
  "verb": "hablar",
  "definition": "to speak",
  "verbData": {
    "verb": "hablar",
    "definition": "to speak",
    "verbals": {
      "infinitive": "hablar",
      "gerund": "hablando",
      "participle": "hablado"
    },
    "moods": {
      "Indicative": {
        "tenses": {
          "Present": {
            "conjugations": {
              "yo": "hablo",
              "tú": "hablas",
              "él/ella/Ud.": "habla",
              "nosotros/as": "hablamos",
              "vosotros/as": "habláis",
              "ellos/ellas/Uds.": "hablan"
            },
            "translation": "I speak, am speaking"
          },
          // ... more tenses
        }
      },
      "Subjunctive": { /* ... */ },
      "Imperative": { /* ... */ }
    },
    "conjugations": ["hablo", "hablas", "habla", "..."],
    "verbalsList": ["hablar", "hablando", "hablado"]
  },
  "match": {
    "type": "conjugation",
    "mood": "Indicative",
    "tense": "Present",
    "person": "yo",
    "value": "hablo",
    "translation": "I speak, am speaking"
  }
}
```

**Match Object Types:**

The `match` object indicates what type of form was matched:

1. **Infinitive:**
```json
{
  "type": "infinitive",
  "value": "hablar",
  "translation": "to hablar"
}
```

2. **Gerund:**
```json
{
  "type": "gerund",
  "value": "hablando",
  "translation": "hablaring"
}
```

3. **Participle:**
```json
{
  "type": "participle",
  "value": "hablado",
  "translation": "hablared"
}
```

4. **Conjugation:**
```json
{
  "type": "conjugation",
  "mood": "Indicative",
  "tense": "Present",
  "person": "yo",
  "value": "hablo",
  "translation": "I speak, am speaking"
}
```

**Error Response (404 Not Found):**

```json
{
  "error": "Verb not found",
  "word": "notaverb"
}
```

**Error Response (400 Bad Request):**

```json
{
  "error": "Missing required parameter: word"
}
```

**Error Response (500 Internal Server Error):**

```json
{
  "error": "Internal server error",
  "message": "Detailed error message"
}
```

## Example Usage

### cURL

```bash
# Look up by infinitive
curl "http://localhost:9002/api/verb?word=hablar"

# Look up by conjugation
curl "http://localhost:9002/api/verb?word=hablo"

# Look up by gerund
curl "http://localhost:9002/api/verb?word=hablando"

# Look up by participle
curl "http://localhost:9002/api/verb?word=hablado"
```

### JavaScript/TypeScript (fetch)

```typescript
async function lookupVerb(word: string) {
  const response = await fetch(
    `http://localhost:9002/api/verb?word=${encodeURIComponent(word)}`
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to fetch verb');
  }

  const data = await response.json();
  return data;
}

// Usage
const result = await lookupVerb('hablo');
console.log(result.verb); // "hablar"
console.log(result.match.mood); // "Indicative"
console.log(result.match.tense); // "Present"
```

### JavaScript (from another Next.js app)

```typescript
// Service file example
export async function fetchVerbData(word: string) {
  const verbEngineUrl = process.env.VERB_ENGINE_API_URL || 'http://localhost:9002';

  const response = await fetch(
    `${verbEngineUrl}/api/verb?word=${encodeURIComponent(word)}`
  );

  if (!response.ok) {
    if (response.status === 404) {
      return null; // Verb not found
    }
    throw new Error('Failed to fetch verb data');
  }

  return response.json();
}
```

## CORS

The API includes CORS headers to allow cross-origin requests:

```
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, OPTIONS
Access-Control-Allow-Headers: Content-Type
```

## Data Structure

### VerbData Type

The complete verb data structure:

```typescript
type VerbData = {
  verb: string;                    // Infinitive form
  definition: string;              // English definition
  verbals: {
    infinitive: string;
    gerund: string;
    participle: string;
  };
  moods: {
    [moodName: string]: {
      tenses: {
        [tenseName: string]: {
          conjugations: {
            [person: string]: string;
          };
          translation: string;
        };
      };
    };
  };
  conjugations?: string[];         // Flat array of all conjugations
  verbalsList?: string[];          // Array of verbals for querying
};
```

## Implementation Details

- The API searches Firestore for verbs using three strategies:
  1. Direct infinitive match (`verb` field)
  2. Conjugation array search (`conjugations` field)
  3. Verbals array search (`verbalsList` field)

- Search is case-insensitive and accent-insensitive (normalizes Spanish characters)

- Returns the first match found, prioritizing infinitive matches

- The `match` object provides context about which form was matched and where it appears in the conjugation table
