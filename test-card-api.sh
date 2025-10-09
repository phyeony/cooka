#!/bin/bash
# Test script for the Card API

API_URL="http://localhost:3000/api/v1"

echo "Testing Card API..."

# Test getting all cards
echo "GET $API_URL/cards"
curl -s "$API_URL/cards" | head -n 20
echo -e "\n"

# Test getting card stats
echo "GET $API_URL/cards/stats"
curl -s "$API_URL/cards/stats"
echo -e "\n"

# Test refreshing cards
echo "POST $API_URL/cards/refresh"
curl -s -X POST "$API_URL/cards/hard-refresh"
echo -e "\n"

echo "Test completed!"
