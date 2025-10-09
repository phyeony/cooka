# Cookie Run Braverse Card API

This service provides a MongoDB-backed API for Cookie Run Braverse card data. It fetches and stores the latest card information from the official Cookie Run API.

## Features

- Refreshes card data from the official API
- Stores data in MongoDB for efficient querying
- Provides endpoints to access card information

## API Endpoints

### Card Endpoints

- `GET /api/v1/cards` - Get all cards
- `GET /api/v1/cards/:id` - Get a specific card by ID
- `GET /api/v1/cards/stats` - Get card statistics (counts by type, color, rarity)
- `POST /api/v1/cards/refresh` - Refresh cards from the official API
- `POST /api/v1/cards/hard-refresh` - Hard refresh cards from the official API

### Example API Usage

```bash
# Get all cards
curl http://localhost:3000/api/v1/cards

# Get card statistics
curl http://localhost:3000/api/v1/cards/stats

# Refresh cards from the official API
curl -X POST http://localhost:3000/api/v1/cards/refresh
```

You can also use the provided test script:
```bash
./test-card-api.sh
```

## Setup

1. Install dependencies:
   ```bash
   ./install-dependencies.sh
   ```

2. Create a `.env` file in the `apps/cb-server` directory with the following:
   ```
   MONGODB_URI=mongodb://localhost:27017/cooka
   PORT=3000
   ```

3. Start the server:
   ```bash
   nx serve cbs
   ```

## Implementation Details

- The service connects to MongoDB using Mongoose
- Card data is transformed to match the rulebook specifications
- Each card refresh operation includes a timestamp to track when data was last updated

## Data Schema

The card schema includes:
- Basic card information (name, type, color)
- Game properties (HP, cost, level)
- Metadata from the original API
- Tracking information (last updated timestamp)

## Official API Reference

Cards are fetched from: `https://cookierunbraverse.com/cardList/card.json`
