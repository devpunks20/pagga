#!/bin/bash

# Test script to directly call the Pagga API for contract creation

echo "=== Testing Direct API Call to Create Contract ==="
echo ""

# You need to provide your access token
# Get it from browser localStorage: pagga_access_token
echo "Please provide your access token from localStorage:"
echo "(Open browser DevTools -> Console -> Run: localStorage.getItem('pagga_access_token'))"
echo ""
read -p "Access Token: " ACCESS_TOKEN

if [ -z "$ACCESS_TOKEN" ]; then
  echo "Error: Access token is required"
  exit 1
fi

# API endpoint
API_URL="https://pagga.stage.rpine.xyz/api/v1/contracts"

# Request payload (same as what frontend is sending)
PAYLOAD='{
  "templateId": "8",
  "parameters": {
    "title": "Direct API Test",
    "jurisdiction": "Delaware",
    "contractType": "CONSULTING"
  },
  "parties": [
    {
      "partyId": "gp@geeked.ventures",
      "roleName": "COMPANY",
      "role": 0,
      "type": "company",
      "parameters": {
        "name": "Test Party",
        "email": "gp@geeked.ventures",
        "entity_name": "Test Company",
        "signature_order": 1,
        "is_required": true
      }
    }
  ],
  "signatoriesIds": ["gp@geeked.ventures"]
}'

echo "Sending request to: $API_URL"
echo ""
echo "Payload:"
echo "$PAYLOAD" | python3 -m json.tool
echo ""
echo "=== Response ==="
echo ""

# Make the API call
curl -X POST "$API_URL" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -d "$PAYLOAD" \
  -w "\n\nHTTP Status: %{http_code}\n" \
  -v

echo ""
echo "=== Test Complete ==="
