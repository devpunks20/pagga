#!/bin/bash
cd "$(dirname "$0")"

if ! command -v swag &> /dev/null; then
    echo "swag not found, installing..."
    go install github.com/swaggo/swag/cmd/swag@latest
    export PATH=$PATH:$(go env GOPATH)/bin
fi

swag init -g app/cmd/main/main.go -o app/docs

# Remove LeftDelim/RightDelim for compatibility with swag v1.8.12
sed -i '/LeftDelim:/d; /RightDelim:/d' app/docs/docs.go 2>/dev/null || true

echo "Swagger documentation generated successfully!"
